/**
 * Keyword search: the fallback that keeps the site working with no API key.
 *
 * It reads the same kind of sentence the AI reads ("quiet place in the mountains
 * with a pool for two") and turns it into a category, a price range, a guest count
 * and a few amenities, then ranks the stays by how much of that they match.
 */
const categories = require('../data/categories');

const CATEGORY_SYNONYMS = {
  mountains: [
    'mountain', 'mountains', 'hill', 'hills', 'hilly', 'snow', 'snowy', 'alps', 'alpine',
    'himalaya', 'himalayan', 'valley', 'trek', 'trekking', 'peak', 'peaks', 'cabin', 'chalet',
    'ridge', 'misty', 'cloud', 'clouds', 'cold'
  ],
  castles: [
    'castle', 'castles', 'fort', 'palace', 'chateau', 'tower', 'medieval', 'knight',
    'heritage', 'royal', 'mahal', 'haveli', 'historic'
  ],
  'iconic-cities': [
    'city', 'cities', 'skyline', 'urban', 'downtown', 'street', 'streets', 'nightlife',
    'rooftop', 'metro', 'metropolitan', 'shopping', 'museum'
  ],
  camping: [
    'camp', 'camping', 'tent', 'tents', 'glamping', 'dome', 'campfire', 'bonfire',
    'outdoor', 'stargazing', 'stars', 'wilderness'
  ],
  'amazing-pools': ['pool', 'pools', 'swimming', 'swim', 'infinity', 'plunge', 'dip'],
  farm: [
    'farm', 'farms', 'farmhouse', 'barn', 'orchard', 'vineyard', 'village', 'countryside',
    'rural', 'organic', 'cows', 'fields', 'plantation', 'estate'
  ],
  'attic-rooms': ['attic', 'loft', 'eaves', 'garret', 'roof', 'skylight', 'cozy', 'small'],
  houseboats: [
    'houseboat', 'houseboats', 'boat', 'boats', 'backwater', 'backwaters', 'canal', 'canals',
    'float', 'cruise', 'shikara', 'lake'
  ]
};

const AMENITY_WORDS = [
  { words: ['pool', 'swim', 'swimming', 'infinity', 'plunge'], amenity: 'Pool' },
  { words: ['fireplace', 'fire', 'wood stove'], amenity: 'Fireplace' },
  { words: ['beach', 'sea', 'ocean', 'coast', 'coastal'], amenity: 'Beach access' },
  { words: ['lake', 'backwater', 'canal'], amenity: 'Lake view' },
  { words: ['mountain view', 'view of the mountains', 'himalaya view'], amenity: 'Mountain view' },
  { words: ['wifi', 'wi-fi', 'work', 'laptop', 'remote'], amenity: 'Wi-Fi' },
  { words: ['pet', 'pets', 'dog', 'dogs'], amenity: 'Pet friendly' },
  { words: ['breakfast', 'food', 'meals'], amenity: 'Breakfast' },
  { words: ['ac', 'air conditioning', 'aircon'], amenity: 'Air conditioning' },
  { words: ['bonfire', 'campfire', 'fire pit'], amenity: 'Bonfire' },
  { words: ['garden', 'lawn'], amenity: 'Garden' },
  { words: ['parking', 'car', 'drive'], amenity: 'Free parking' }
];

const NUMBER_WORDS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10
};

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function clean(text) {
  return String(text || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function toAmount(raw, multiplier) {
  const value = Number(String(raw).replace(/[^\d.]/g, ''));
  if (!Number.isFinite(value)) return null;
  return Math.round(value * (multiplier ? 1000 : 1));
}

/**
 * Reads a sentence and returns the filters it implies.
 */
function parse(query) {
  const text = clean(query);
  const filters = { category: null, minPrice: null, maxPrice: null, guests: null, amenities: [] };

  // category
  for (const category of categories) {
    const words = CATEGORY_SYNONYMS[category.slug] || [];
    if (words.some((word) => new RegExp(`\\b${word}\\b`).test(text))) {
      filters.category = category.slug;
      break;
    }
  }

  // price: "under 8000", "below 8k", "less than 10,000", "over 15000"
  const under = text.match(/(?:under|below|less than|upto|up to|within|max|budget of)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)\s*(k)?/);
  if (under) filters.maxPrice = toAmount(under[1], under[2]);
  const over = text.match(/(?:over|above|more than|at least|starting at)\s*(?:rs\.?|inr|₹)?\s*([\d,]+)\s*(k)?/);
  if (over) filters.minPrice = toAmount(over[1], over[2]);

  if (/\b(cheap|budget|affordable|inexpensive|low cost)\b/.test(text) && filters.maxPrice === null) {
    filters.maxPrice = 6000;
  }
  if (/\b(luxury|premium|high end|splurge)\b/.test(text) && filters.minPrice === null) {
    filters.minPrice = 15000;
  }

  // guests
  if (/\b(solo|alone|just me|by myself)\b/.test(text)) filters.guests = 1;
  else if (/\b(couple|two of us|just the two|romantic|honeymoon|for two)\b/.test(text)) filters.guests = 2;
  else if (/\b(family|families|with kids|children)\b/.test(text)) filters.guests = 4;

  const guestsNumber =
    text.match(/(?:for|party of|group of|sleeps?)\s*(\d{1,2})/) ||
    text.match(/(\d{1,2})\s*(?:people|persons|guests|friends|adults|of us)/);
  if (guestsNumber) filters.guests = Math.max(filters.guests || 0, Number(guestsNumber[1]));

  const guestsWord = text.match(/(?:for|party of|group of)\s*(one|two|three|four|five|six|seven|eight|nine|ten)\b/);
  if (guestsWord) filters.guests = Math.max(filters.guests || 0, NUMBER_WORDS[guestsWord[1]]);

  // amenities
  for (const rule of AMENITY_WORDS) {
    const pattern = new RegExp(`\\b(?:${rule.words.map(escapeRegExp).join('|')})\\b`);
    if (pattern.test(text) && !filters.amenities.includes(rule.amenity)) {
      filters.amenities.push(rule.amenity);
    }
  }

  return filters;
}

function tokens(text) {
  return clean(text)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2 && !['the', 'and', 'for', 'with', 'place', 'stay', 'somewhere', 'want', 'need', 'near', 'that', 'this', 'have'].includes(token));
}

/**
 * Scores one listing against the parsed filters and the raw words of the query.
 */
function scoreListing(listing, filters, words) {
  let score = 0;
  const reasons = [];

  if (filters.category) {
    if (listing.category === filters.category) {
      score += 40;
    } else {
      score -= 100;
    }
  }

  const matchedAmenities = filters.amenities.filter((amenity) =>
    listing.amenities.some((item) => item.toLowerCase().includes(amenity.toLowerCase()))
  );
  score += matchedAmenities.length * 9;
  if (matchedAmenities.length) {
    reasons.push(`it has ${listAmenities(matchedAmenities)}`);
  }

  const place = `${listing.city} ${listing.region} ${listing.country}`.toLowerCase();
  if (words.some((word) => place.includes(word))) {
    score += 22;
    reasons.push(`it is in ${listing.city}`);
  }

  const haystack = `${listing.title} ${listing.city} ${listing.region} ${listing.description} ${listing.amenities.join(' ')}`.toLowerCase();
  const hits = words.filter((word) => haystack.includes(word));
  score += Math.min(hits.length, 5) * 5;

  if (filters.maxPrice !== null) {
    if (listing.price <= filters.maxPrice) score += 12;
    else score -= 60 + (listing.price - filters.maxPrice) / 400;
  }
  if (filters.minPrice !== null) {
    if (listing.price >= filters.minPrice) score += 8;
    else score -= 12;
  }
  if (filters.guests !== null) {
    if (listing.guests >= filters.guests) score += 12;
    else score -= 45;
  }

  score += (listing.rating - 4.5) * 8;

  return { score, reasons, matchedAmenities };
}

function listAmenities(amenities) {
  const phrases = amenities.map((amenity) => {
    const lower = amenity.toLowerCase();
    if (['pool', 'fireplace', 'garden', 'bonfire', 'washer', 'elevator', 'balcony', 'terrace'].includes(lower)) {
      return `a ${lower}`;
    }
    return lower;
  });
  if (phrases.length === 1) return phrases[0];
  return `${phrases.slice(0, -1).join(', ')} and ${phrases[phrases.length - 1]}`;
}

function whyLine(listing, filters, parts) {
  const bits = [`Sleeps ${listing.guests} in ${listing.city}`];
  const reasons = parts.reasons.filter((reason) => reason !== `it is in ${listing.city}`);
  if (reasons.length) {
    bits.push(reasons.join(' and '));
  }
  if (filters.maxPrice !== null && listing.price <= filters.maxPrice) {
    bits.push(`₹${listing.price.toLocaleString('en-IN')} a night, inside your ₹${filters.maxPrice.toLocaleString('en-IN')} cap`);
  } else {
    bits.push(`₹${listing.price.toLocaleString('en-IN')} a night`);
  }
  return bits.join(', ') + '.';
}

/**
 * @returns {{mode: string, filters: object, results: Array<{listing: object, why: string}>}}
 */
function search(query, listings, limit = 8) {
  const filters = parse(query);
  const words = tokens(query);
  const scored = listings
    .map((listing) => ({ listing, ...scoreListing(listing, filters, words) }))
    .sort((a, b) => b.score - a.score);

  let matches = scored.filter((item) => item.score > 0);
  let note = null;

  if (matches.length < 4) {
    matches = scored.slice(0, 4);
    note = 'No stay fits every filter exactly, so these are the closest matches.';
  }

  const results = matches.slice(0, limit).map((item) => ({
    listing: item.listing,
    why: whyLine(item.listing, filters, item)
  }));

  if (!note && filters.amenities.length && results.length) {
    const missing = filters.amenities.filter(
      (amenity) => !results[0].listing.amenities.some((item) => item.toLowerCase().includes(amenity.toLowerCase()))
    );
    if (missing.length) {
      note = `No stay in this set has ${missing.join(' or ').toLowerCase()}, so these are the closest matches on everything else.`;
    }
  }

  return { mode: 'keyword', filters, results, note };
}

module.exports = { parse, search, whyLine };
