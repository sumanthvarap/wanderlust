/**
 * Page routes: the home/listing grid, category pages and the stay detail page.
 */
const express = require('express');
const store = require('../lib/store');

const router = express.Router();

function filtersFromQuery(query) {
  return {
    minPrice: query.minPrice || '',
    maxPrice: query.maxPrice || '',
    guests: query.guests || '',
    sort: query.sort || 'recommended'
  };
}

function countLabel(count) {
  return count === 1 ? '1 stay' : `${count} stays`;
}

// The home page is the listings page: hero, categories, filters, grid.
router.get('/', (req, res) => res.redirect('/listings'));

router.get('/listings', (req, res) => {
  const filters = filtersFromQuery(req.query);
  const listings = store.applyFilters(store.all(), filters);
  res.render('listings', {
    pageTitle: 'Stays',
    showHero: true,
    showCategories: true,
    heading: 'All stays',
    subheading: 'Every place on WanderLust, newest first.',
    activeCategory: null,
    basePath: '/listings',
    filters,
    listings,
    countLabel: countLabel(listings.length),
    totalCount: store.all().length
  });
});

router.get('/category/:slug', (req, res, next) => {
  const category = store.category(req.params.slug);
  if (!category) return next();

  const filters = filtersFromQuery(req.query);
  const listings = store.applyFilters(store.inCategory(category.slug), filters);

  res.render('listings', {
    pageTitle: category.name,
    showHero: false,
    showCategories: false,
    heading: category.name,
    subheading: category.blurb,
    activeCategory: category,
    basePath: `/category/${category.slug}`,
    filters,
    listings,
    countLabel: countLabel(listings.length),
    totalCount: store.inCategory(category.slug).length
  });
});

router.get('/listings/:id', (req, res, next) => {
  const listing = store.get(req.params.id);
  if (!listing) return next();

  res.render('listing', {
    pageTitle: listing.title,
    listing,
    category: store.category(listing.category),
    similar: store.similarTo(listing, 3)
  });
});

router.get('/api/listings', (req, res) => {
  const filters = filtersFromQuery(req.query);
  const items = store.applyFilters(store.all(), filters);
  res.json({ count: items.length, listings: items });
});

module.exports = router;
