/**
 * WanderLust - a stays site with natural-language search.
 *
 * Run it:  npm install && npm start   ->  http://localhost:3000
 * The AI search needs an API key (see README.md). Without one the site still
 * works, on keyword matching.
 */
const path = require('path');
const express = require('express');

require('./lib/env').load();

const store = require('./lib/store');
const photos = require('./lib/photos');
const ai = require('./lib/ai');
const listingsRouter = require('./routes/listings');
const searchRouter = require('./routes/search');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1h' }));
app.use(express.urlencoded({ extended: false }));

// Tiny request log, so `npm start` shows what the site is doing.
app.use((req, res, next) => {
  const started = Date.now();
  res.on('finish', () => {
    if (req.path.startsWith('/css') || req.path.startsWith('/js')) return;
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started} ms)`);
  });
  next();
});

// Values every template can use.
app.use((req, res, next) => {
  const categories = store.allCategories();
  res.locals.categories = categories;
  res.locals.categoryNames = Object.fromEntries(categories.map((category) => [category.slug, category.name]));
  res.locals.categoryCounts = store.countByCategory();
  res.locals.priceBounds = store.priceBounds();
  res.locals.aiProvider = ai.provider();
  res.locals.inr = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;
  res.locals.photo = (ref, width) => photos.photoUrl(ref, width);
  res.locals.currentPath = req.path;
  next();
});

app.use('/', listingsRouter);
app.use('/', searchRouter);

// 404
app.use((req, res) => {
  res.status(404).render('error', {
    pageTitle: 'Page not found',
    status: 404,
    message: 'That page does not exist. The stays are all on the listings page.'
  });
});

// 500
app.use((error, req, res, next) => {
  console.error(error);
  res.status(500).render('error', {
    pageTitle: 'Something broke',
    status: 500,
    message: 'The server hit an error while rendering that page.'
  });
});

app.listen(PORT, () => {
  const providerInfo = ai.provider();
  const searchMode =
    providerInfo.name === 'none'
      ? 'keyword matching (no API key set)'
      : `${providerInfo.name} ${providerInfo.model}`;
  console.log(`WanderLust running on http://localhost:${PORT}`);
  console.log(`Search mode: ${searchMode}`);
});
