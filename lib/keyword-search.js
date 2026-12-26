/**
 * Keyword search: the matcher that keeps the site working with no API key.
 *
 * It reads the same kind of sentence the AI reads ("quiet place in the mountains
 * with a pool for two") and turns it into a category, a price range, a guest count
 * and a few amenities, then ranks the stays by how much of that they match.
 *
 * It also reads the place. A city, state or country in the sentence decides the
 * answer: stays there come first. When the catalogue has nothing in that place,
 * search says so and shows the closest stays by state or country, never a
 * high-rated stay from somewhere unrelated.
 */
const categories = require('../data/categories');
const places = require('./places');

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
    .filter((token) => token.length > 2 && ![
      'the', 'and', 'for', 'with', 'place', 'places', 'stay', 'stays', 'somewhere', 'anywhere', 'want',
      'need', 'near', 'that', 'this', 'have', 'show', 'find', 'looking', 'please', 'book', 'available', 'give'
    ].includes(token));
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

/**
 * Scores one listing against the parsed filters, the raw words of the query and
 * the place the query named. `relevant` records whether anything at all in the
 * sentence pointed at this stay, so the caller can tell a real match from a stay
 * that only scored because of its rating.
 */
function scoreListing(listing, filters, words, place) {
  let score = 0;
  let relevant = false;
  const reasons = [];

  if (filters.category) {
    if (listing.category === filters.category) {
      score += 40;
      relevant = true;
    } else {
      score -= 100;
    }
  }

  const matchedAmenities = filters.amenities.filter((amenity) =>
    listing.amenities.some((item) => item.toLowerCase().includes(amenity.toLowerCase()))
  );
  score += matchedAmenities.length * 9;
  if (matchedAmenities.length) {
    relevant = true;
    reasons.push(`it has ${listAmenities(matchedAmenities)}`);
  }

  if (place) {
    const sameCountry = clean(listing.country) === clean(place.country);
    const sameCity = place.city && sameCountry && clean(listing.city) === clean(place.city);
    const sameRegion = place.region && sameCountry && clean(listing.region) === clean(place.region);

    if (sameCity) {
      score += 500;
      relevant = true;
    } else if (sameRegion) {
      score += 140;
      relevant = true;
    } else if (sameCountry) {
      score += 45;
    } else {
      score -= 200;
    }
    if (sameCity || sameRegion) reasons.push(`it is in ${listing.city}`);
  } else {
    const where = `${listing.city} ${listing.region} ${listing.country}`.toLowerCase();
    if (words.some((word) => where.includes(word))) {
      score += 22;
      relevant = true;
      reasons.push(`it is in ${listing.city}`);
    }
  }

  const haystack = `${listing.title} ${listing.city} ${listing.region} ${listing.description} ${listing.amenities.join(' ')}`.toLowerCase();
  const hits = words.filter((word) => haystack.includes(word));
  if (hits.length) relevant = true;
  score += Math.min(hits.length, 5) * 5;

  if (filters.maxPrice !== null) {
    relevant = true;
    if (listing.price <= filters.maxPrice) score += 12;
    else score -= 60 + (listing.price - filters.maxPrice) / 400;
  }
  if (filters.minPrice !== null) {
    relevant = true;
    if (listing.price >= filters.minPrice) score += 8;
    else score -= 12;
  }
  if (filters.guests !== null) {
    relevant = true;
    if (listing.guests >= filters.guests) score += 12;
    else score -= 45;
  }

  score += (listing.rating - 4.5) * 8;

  return { score, reasons, matchedAmenities, relevant };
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

function ranked(listings, filters, words, place) {
  return listings
    .map((listing) => ({ listing, ...scoreListing(listing, filters, words, place) }))
    .sort((a, b) => b.score - a.score);
}

function resultsFrom(scored, filters, limit) {
  return scored.slice(0, limit).map((item) => ({
    listing: item.listing,
    why: whyLine(item.listing, filters, item)
  }));
}

function placeFilterNote(scored, filters, place) {
  if (filters.maxPrice !== null && scored.length && scored.every((item) => item.listing.price > filters.maxPrice)) {
    return `Nothing in ${place.name} is under ₹${filters.maxPrice.toLocaleString('en-IN')} a night, so these are all the stays we have there.`;
  }
  if (filters.guests !== null && scored.length && scored.every((item) => item.listing.guests < filters.guests)) {
    return `No stay in ${place.name} sleeps ${filters.guests} yet, so these are all the stays we have there.`;
  }
  return null;
}

/**
 * The answer when the sentence names a place: stays in that place, or an honest
 * "not there yet" with the closest stays by state, then by country.
 */
function searchPlace(listings, filters, words, place, limit) {
  const sameCountry = listings.filter((listing) => clean(listing.country) === clean(place.country));
  const sameRegion = place.region
    ? sameCountry.filter((listing) => clean(listing.region) === clean(place.region))
    : [];
  const sameCity = place.city ? sameRegion.filter((listing) => clean(listing.city) === clean(place.city)) : [];

  let pool = [];
  let placeNotice = null;

  if (place.kind === 'city' && sameCity.length) {
    pool = sameCity;
  } else if (place.kind === 'city' && sameRegion.length) {
    pool = sameRegion;
    placeNotice = {
      title: `No stays in ${place.name} yet`,
      text: `${place.name} is in ${place.region}. We do not have a stay there yet, so these are the closest ones, all in ${place.region}.`
    };
  } else if (place.kind === 'city' && sameCountry.length) {
    pool = sameCountry;
    placeNotice = {
      title: `No stays in ${place.name} yet`,
      text: `${place.name} is in ${place.region && place.region !== place.name ? place.region : place.country}. We do not have a stay there yet, so these are the closest ones, all in ${place.country}.`
    };
  } else if (place.kind === 'region' && sameRegion.length) {
    pool = sameRegion;
  } else if (place.kind === 'region' && sameCountry.length) {
    pool = sameCountry;
    placeNotice = {
      title: `No stays in ${place.name} yet`,
      text: `${place.name} is in ${place.country}. We do not have a stay there yet, so these are the closest ones, all in ${place.country}.`
    };
  } else if (place.kind === 'country' && sameCountry.length) {
    pool = sameCountry;
  } else {
    return {
      mode: 'keyword',
      filters,
      place,
      placeNotice: {
        title: `No stays in ${place.name} yet`,
        text: `We do not have a single stay in ${place.country} yet. Try a place we do cover, or browse a category.`
      },
      results: [],
      note: null
    };
  }

  const scored = ranked(pool, filters, words, place);
  const results = resultsFrom(scored, filters, limit);
  const note = placeNotice ? null : placeFilterNote(scored, filters, place);

  return { mode: 'keyword', filters, place, placeNotice, results, note };
}

/**
 * @returns {{mode: string, filters: object, place: object|null,
 *   placeNotice: {title: string, text: string}|null,
 *   results: Array<{listing: object, why: string}>, note: string|null}}
 */
function search(query, listings, limit = 8) {
  const filters = parse(query);
  const words = tokens(query);
  const place = places.detect(query);

  if (place) return searchPlace(listings, filters, words, place, limit);

  const scored = ranked(listings, filters, words, null);
  const matches = scored.filter((item) => item.relevant && item.score > 0);

  if (!matches.length) {
    return {
      mode: 'keyword',
      filters,
      place: null,
      placeNotice: null,
      results: [],
      note: 'Nothing in the catalogue matches that yet. Try a place we cover, a category, or fewer details.'
    };
  }

  const note = matches.length < 4 ? 'Only these stays come close to what you described, so these are all of them.' : null;

  return {
    mode: 'keyword',
    filters,
    place: null,
    placeNotice: null,
    results: resultsFrom(matches, filters, limit),
    note
  };
}

module.exports = { parse, search, whyLine };
