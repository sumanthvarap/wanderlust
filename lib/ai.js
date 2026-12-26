/**
 * The AI half of search.
 *
 * The user's sentence goes to a language model together with the catalogue of
 * stays. The model answers with structured filters and a short list of stay ids
 * plus a one-line reason for each. The server then checks every id against the
 * real data before anything reaches the page: the model never decides what exists,
 * it only chooses among stays that are already there.
 *
 * Provider order: OpenAI (OPENAI_API_KEY) -> Gemini (GEMINI_API_KEY) -> keyword
 * matching in lib/keyword-search.js. The site works with no key at all.
 */
const keyword = require('./keyword-search');
const places = require('./places');
const categories = require('../data/categories');

const REQUEST_TIMEOUT_MS = 15000;
const MAX_PICKS = 8;

const SYSTEM_PROMPT = [
  'You are the search engine for WanderLust, a stays website.',
  'You get one request written in plain language and a catalogue of stays.',
  'Pick the stays that best fit the request, best match first, at most 6.',
  'Only use ids that appear in the catalogue. Never invent a stay or an amenity.',
  'For each pick write one short sentence, at most 20 words, addressed to the guest,',
  'explaining why that stay suits their request. Use only facts from its catalogue line.',
  'Also return the filters you read from the request.',
  'Answer with JSON only, no markdown, in exactly this shape:',
  '{"filters":{"category":string|null,"minPrice":number|null,"maxPrice":number|null,"guests":number|null,"amenities":string[]},',
  '"picks":[{"id":string,"why":string}],"summary":string}',
  'category must be one of: ' + categories.map((category) => category.slug).join(', ') + ', or null.',
  'Prices are in Indian rupees per night. summary is one sentence describing what you looked for, in second person.',
  'If nothing fits every detail, pick the closest stays and say so in the summary.'
].join('\n');

function provider() {
  if (process.env.OPENAI_API_KEY) {
    return { name: 'openai', model: process.env.OPENAI_MODEL || 'gpt-6-luna' };
  }
  if (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY) {
    return { name: 'gemini', model: process.env.GEMINI_MODEL || 'gemini-2.5-flash' };
  }
  return { name: 'none', model: null };
}

function catalogue(listings) {
  return listings
    .map(
      (listing) =>
        `${listing.id} | ${listing.title} | ${listing.category} | ${listing.city}, ${listing.country} | INR ${listing.price}/night | sleeps ${listing.guests} | ${listing.amenities.join(', ')}`
    )
    .join('\n');
}

function userPrompt(query, listings) {
  return `Request: ${query}\n\nCatalogue:\n${catalogue(listings)}`;
}

function sanitize(message) {
  let text = String(message || 'unknown error');
  for (const secret of [process.env.OPENAI_API_KEY, process.env.GEMINI_API_KEY, process.env.GOOGLE_API_KEY]) {
    if (secret && secret.length > 6) text = text.split(secret).join('***');
  }
  return text.slice(0, 200);
}

function readChatCompletion(data) {
  const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
  if (!content) throw new Error('OpenAI returned an empty answer');
  return JSON.parse(content);
}

function readResponsesAnswer(data) {
  if (data && typeof data.output_text === 'string' && data.output_text.trim()) {
    return JSON.parse(data.output_text);
  }
  const blocks = (data && data.output) || [];
  for (const block of blocks) {
    for (const part of block.content || []) {
      if (part.type === 'output_text' && part.text) return JSON.parse(part.text);
    }
  }
  throw new Error('OpenAI returned an empty answer');
}

async function callOpenAI(providerInfo, query, listings) {
  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    { role: 'user', content: userPrompt(query, listings) }
  ];

  const chat = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: providerInfo.model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  if (chat.ok) return readChatCompletion(await chat.json());

  const chatError = await chat.text();

  // Newer models are served by the Responses API. If the chat endpoint rejects
  // the model, try the same request there once before giving up.
  if (chat.status === 400 || chat.status === 404) {
    const responses = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify({
        model: providerInfo.model,
        input: messages,
        text: { format: { type: 'json_object' } }
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (responses.ok) return readResponsesAnswer(await responses.json());
    const responsesError = await responses.text();
    throw new Error(`OpenAI replied ${chat.status} then ${responses.status}: ${responsesError.slice(0, 140)}`);
  }

  throw new Error(`OpenAI replied ${chat.status}: ${chatError.slice(0, 160)}`);
}

async function callGemini(providerInfo, query, listings) {
  const key = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${providerInfo.model}:generateContent?key=${key}`;
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt(query, listings) }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Gemini replied ${response.status}: ${body.slice(0, 160)}`);
  }
  const data = await response.json();
  const content =
    data && data.candidates && data.candidates[0] && data.candidates[0].content &&
    data.candidates[0].content.parts && data.candidates[0].content.parts[0] &&
    data.candidates[0].content.parts[0].text;
  if (!content) throw new Error('Gemini returned an empty answer');
  return JSON.parse(content);
}

function normaliseFilters(raw) {
  const filters = { category: null, minPrice: null, maxPrice: null, guests: null, amenities: [] };
  if (!raw || typeof raw !== 'object') return filters;

  const slug = String(raw.category || '').toLowerCase().trim();
  if (categories.some((category) => category.slug === slug)) filters.category = slug;

  const amount = (value) => {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
  };
  filters.minPrice = amount(raw.minPrice);
  filters.maxPrice = amount(raw.maxPrice);
  filters.guests = amount(raw.guests);

  if (Array.isArray(raw.amenities)) {
    filters.amenities = raw.amenities
      .filter((item) => typeof item === 'string' && item.trim())
      .slice(0, 5)
      .map((item) => item.trim().slice(0, 40));
  }
  return filters;
}

/**
 * Keeps only picks that exist in the catalogue, and fills in a reason line when
 * the model left one out.
 */
function interpret(answer, listings) {
  const byId = new Map(listings.map((listing) => [listing.id, listing]));
  const seen = new Set();
  const picks = [];

  for (const pick of Array.isArray(answer && answer.picks) ? answer.picks : []) {
    if (!pick || typeof pick.id !== 'string') continue;
    const listing = byId.get(pick.id.trim());
    if (!listing || seen.has(listing.id)) continue;
    seen.add(listing.id);

    let why = typeof pick.why === 'string' ? pick.why.replace(/\s+/g, ' ').trim() : '';
    if (why.length > 190) why = why.slice(0, 187).trimEnd() + '...';
    if (!why) why = keyword.whyLine(listing, normaliseFilters(answer.filters), { reasons: [] });

    picks.push({ listing, why });
    if (picks.length >= MAX_PICKS) break;
  }

  const summary =
    typeof (answer && answer.summary) === 'string' ? answer.summary.replace(/\s+/g, ' ').trim().slice(0, 240) : '';

  return { filters: normaliseFilters(answer && answer.filters), picks, summary };
}

/**
 * @returns {Promise<{mode: 'ai'|'keyword', provider: string, model: string|null,
 *   filters: object, results: Array<{listing: object, why: string}>,
 *   summary?: string, note?: string|null, error?: string}>}
 */
async function search(query, listings) {
  const providerInfo = provider();

  if (providerInfo.name === 'none') {
    const fallback = keyword.search(query, listings);
    return { ...fallback, provider: 'none', model: null };
  }

  try {
    const answer =
      providerInfo.name === 'openai'
        ? await callOpenAI(providerInfo, query, listings)
        : await callGemini(providerInfo, query, listings);

    const { filters, picks, summary } = interpret(answer, listings);

    if (!picks.length) {
      const fallback = keyword.search(query, listings);
      return {
        ...fallback,
        provider: providerInfo.name,
        model: providerInfo.model,
        error: 'The model did not return a usable match, so keyword search ran instead.'
      };
    }

    // If the request named a place, the answer has to stay inside it. When the
    // model wanders off to another city or country, the place-aware matcher
    // answers instead, so a named place never returns an unrelated stay.
    const named = places.detect(query);
    if (named && !picks.some((pick) => places.isIn(pick.listing, named))) {
      const fallback = keyword.search(query, listings);
      return { ...fallback, provider: providerInfo.name, model: providerInfo.model };
    }

    return {
      mode: 'ai',
      provider: providerInfo.name,
      model: providerInfo.model,
      filters,
      results: picks,
      summary,
      note: null
    };
  } catch (error) {
    const fallback = keyword.search(query, listings);
    return {
      ...fallback,
      provider: providerInfo.name,
      model: providerInfo.model,
      error: `${providerInfo.name} call failed (${sanitize(error.message)}), so keyword search ran instead.`
    };
  }
}

module.exports = { search, provider, normaliseFilters };
