/**
 * In-memory data access. Everything the app knows about stays lives in
 * data/listings.js and data/categories.js, so this module is the single place
 * that reads them and the single place to swap for a database later.
 */
const listings = require('../data/listings');
const categories = require('../data/categories');

const byId = new Map(listings.map((listing) => [listing.id, listing]));
const categoryBySlug = new Map(categories.map((category) => [category.slug, category]));

function all() {
  return listings;
}

function allCategories() {
  return categories;
}

function category(slug) {
  return categoryBySlug.get(slug) || null;
}

function get(id) {
  return byId.get(id) || null;
}

function inCategory(slug) {
  return listings.filter((listing) => listing.category === slug);
}

function countByCategory() {
  const counts = {};
  for (const listing of listings) {
    counts[listing.category] = (counts[listing.category] || 0) + 1;
  }
  return counts;
}

function priceBounds() {
  const prices = listings.map((listing) => listing.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

function toNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(String(value).replace(/[^\d.]/g, ''));
  return Number.isFinite(number) ? number : null;
}

/**
 * The filter bar on the listings and category pages: price range, guest count, sort.
 */
function applyFilters(items, filters = {}) {
  const minPrice = toNumber(filters.minPrice);
  const maxPrice = toNumber(filters.maxPrice);
  const guests = toNumber(filters.guests);
  let result = items.slice();

  if (minPrice !== null) result = result.filter((l) => l.price >= minPrice);
  if (maxPrice !== null) result = result.filter((l) => l.price <= maxPrice);
  if (guests !== null) result = result.filter((l) => l.guests >= guests);

  switch (filters.sort) {
    case 'price-asc':
      result.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      result.sort((a, b) => b.price - a.price);
      break;
    case 'rating':
      result.sort((a, b) => b.rating - a.rating);
      break;
    case 'guests':
      result.sort((a, b) => b.guests - a.guests);
      break;
    default:
      result.sort((a, b) => b.rating * Math.log(b.reviews + 2) - a.rating * Math.log(a.reviews + 2));
  }
  return result;
}

function similarTo(listing, limit = 3) {
  const sameCategory = inCategory(listing.category).filter((item) => item.id !== listing.id);
  if (sameCategory.length >= limit) return sameCategory.slice(0, limit);
  const others = listings.filter(
    (item) => item.id !== listing.id && !sameCategory.some((same) => same.id === item.id)
  );
  return sameCategory.concat(others).slice(0, limit);
}

module.exports = {
  all,
  allCategories,
  category,
  get,
  inCategory,
  countByCategory,
  priceBounds,
  applyFilters,
  similarTo
};
