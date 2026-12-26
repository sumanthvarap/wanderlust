/**
 * Search routes. Both the page and the JSON endpoint run the same function:
 * lib/ai.js tries the configured model first and falls back to keyword matching.
 */
const express = require('express');
const store = require('../lib/store');
const ai = require('../lib/ai');

const router = express.Router();

const EXAMPLES = [
  'quiet place in the mountains for two',
  'castle stay under 12000 for a family of four',
  'houseboat in kerala with a deck',
  'attic room in paris for a couple',
  'farm stay with a pool for six friends'
];

router.get('/search', async (req, res, next) => {
  const query = String(req.query.q || '').trim().slice(0, 300);

  if (!query) {
    return res.render('search', {
      pageTitle: 'Search',
      query: '',
      empty: true,
      examples: EXAMPLES,
      results: [],
      filters: null,
      mode: null,
      provider: ai.provider()
    });
  }

  try {
    const outcome = await ai.search(query, store.all());
    res.render('search', {
      pageTitle: `Search: ${query}`,
      query,
      empty: false,
      examples: EXAMPLES,
      results: outcome.results,
      filters: outcome.filters,
      place: outcome.place || null,
      placeNotice: outcome.placeNotice || null,
      summary: outcome.summary || '',
      note: outcome.note || null,
      error: outcome.error || null,
      mode: outcome.mode,
      provider: { name: outcome.provider, model: outcome.model }
    });
  } catch (error) {
    next(error);
  }
});

router.get('/api/search', async (req, res, next) => {
  const query = String(req.query.q || '').trim().slice(0, 300);
  if (!query) return res.status(400).json({ error: 'Pass a sentence in ?q=' });

  try {
    const outcome = await ai.search(query, store.all());
    res.json({
      query,
      mode: outcome.mode,
      provider: outcome.provider,
      model: outcome.model,
      filters: outcome.filters,
      place: outcome.place || null,
      placeNotice: outcome.placeNotice || null,
      summary: outcome.summary || '',
      note: outcome.note || null,
      error: outcome.error || null,
      results: outcome.results.map((item) => ({
        id: item.listing.id,
        title: item.listing.title,
        category: item.listing.category,
        city: item.listing.city,
        country: item.listing.country,
        price: item.listing.price,
        guests: item.listing.guests,
        rating: item.listing.rating,
        why: item.why
      }))
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
module.exports.EXAMPLES = EXAMPLES;
