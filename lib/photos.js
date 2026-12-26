/**
 * Turns the short photo references stored in data/listings.js into real image URLs.
 * 'u:<id>' -> Unsplash CDN. Anything starting with http is used unchanged.
 */
const UNSPLASH_BASE = 'https://images.unsplash.com/photo-';

function photoUrl(ref, width = 1600) {
  if (!ref) return '';
  if (ref.startsWith('http')) return ref;
  if (ref.startsWith('u:')) {
    return `${UNSPLASH_BASE}${ref.slice(2)}?auto=format&fit=crop&w=${width}&q=80`;
  }
  return ref;
}

function photosFor(listing, width = 1200) {
  return (listing.photos || []).map((ref) => photoUrl(ref, width));
}

module.exports = { photoUrl, photosFor };
