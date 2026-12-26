# WanderLust

A stays site built around one idea: you describe the trip you want in a sentence, and the
search reads it, picks the stays, and tells you why each one fits.

![Listings page](docs/listings.jpg)

Every trending category on the home page is a real page: Mountains, Castles, Iconic Cities,
Camping, Amazing Pools, Farm, Attic Rooms and Houseboats. Each one opens a page of stays with
a count, and each stay has its own page.

## What it does

- **Eight category pages** that actually open, with a live count of the stays in each.
- **Natural-language search**: "quiet place in the mountains with a pool for two" returns
  matching stays, plus a one-line reason for each result written by the model.
- **Filters** by minimum price, maximum price and guest count, with sorting by price or rating.
- **A detail page for every stay**: photo gallery, description, amenities, host, similar stays.
- **Runs with no API key.** Without a key the search uses the matching built into the site and
  the page shows "Smart matching". With a key it uses OpenAI (or Gemini) and names the model.
- **Place-aware results.** A place in the sentence decides the answer: search "Ooty" and you get
  the stays in Ooty, not a castle in Germany. 117 stays cover 102 cities across India and a few
  places abroad. If a place has no stay yet, the page says so and shows the closest stays by state
  or country, never an unrelated one from somewhere else. Alternate names work: Bengaluru,
  Bombay, Kodagu, Benares, Puducherry, Udhagamandalam, Vizag.
- **Responsive**: the same pages work on a phone.

## Stack

Node.js + Express, EJS templates, plain CSS on top of Bootstrap 5's grid, and the built-in
`fetch` for the model calls. Two dependencies: `express` and `ejs`.

## Run it

```bash
npm install
npm start
```

Open http://localhost:3000. That is all: no database, no build step, no key needed.

To use the AI search, copy `.env.example` to `.env` and paste a key in (see below).

## The AI search

The search has three modes and picks the best one available at startup:

| Mode | When | What happens |
| --- | --- | --- |
| OpenAI | `OPENAI_API_KEY` is set | The sentence and the catalogue go to the model. It returns filters and stay ids. |
| Gemini | no OpenAI key, `GEMINI_API_KEY` is set | Same request, Gemini's endpoint. |
| Keyword | no key at all | `lib/keyword-search.js` parses the sentence and scores the stays. |

### Where to paste the OpenAI key

1. Copy the example file:

   ```bash
   cp .env.example .env
   ```

2. Open `.env` and put your key on the `OPENAI_API_KEY` line:

   ```
   OPENAI_API_KEY=sk-...
   ```

3. Restart with `npm start`. The home page now says "Search is running on OpenAI ..." and the
   results page names the model instead of saying "Smart matching".

`OPENAI_MODEL` sets the model (default `gpt-6-luna`, the cheapest current model at the time of
writing). Any model your account has works; if one is rejected, the request is retried once on
the Responses API before falling back to keyword search. Gemini works the same way with
`GEMINI_API_KEY` and `GEMINI_MODEL`.

Keys are read on the server only. Nothing about the key reaches the browser, and error
messages are scrubbed of it before they are shown.

### What it costs to leave the key blank

Nothing. With no key there are no API calls and no bill: the site runs on keyword matching,
which is fast and free but only understands words it knows. What you lose is the part that
makes the search feel smart: a real reading of the sentence, and the written reason under each
result.

With a key, each search sends the catalogue (about 5,100 tokens for 117 stays) and asks for a
short JSON answer (about 350 tokens). At the current list price for `gpt-6-luna`
($0.10 per million input tokens, $0.50 per million output tokens) that is roughly $0.0004 per
search, so a few hundred searches cost a few cents. Prices are on
[OpenAI's pricing page](https://platform.openai.com/docs/pricing) and change; check it before
relying on a number.

### How the AI is kept honest

The model never decides what exists. The server sends it the real catalogue, and when the
answer comes back every id is checked against `data/listings.js`:

- ids that are not in the catalogue are dropped;
- filters are validated: the category must be one of the eight, prices and guest counts must be
  numbers;
- the reason line is trimmed to one sentence;
- if the model returns nothing usable, or the call fails or times out (15 s), the same search
  runs on keyword matching and the page says that happened.

So a bad model day degrades the search. It cannot produce a stay that does not exist.

## Project structure

```
wanderlust/
  app.js                  express app: view engine, static files, routes, 404 and error handlers
  routes/
    listings.js           /listings, /category/:slug, /listings/:id, /api/listings
    search.js             /search and /api/search
  lib/
    ai.js                 provider selection, prompts, model calls, validation of the answer
    keyword-search.js     the no-key fallback: parse the sentence, score the stays
    store.js              in-memory data access, filtering and sorting
    photos.js             turns 'u:<id>' photo references into image URLs
    env.js                a 20-line .env reader (keeps dependencies at two)
  data/
    listings.js           the 117 stays
    categories.js         the eight categories
  views/
    listings.ejs          home and listings grid
    listing.ejs           stay detail page
    search.ejs            search results
    error.ejs             404 and 500
    partials/             head, footer, card, categories, filters
  public/
    css/style.css         all of the styling
    js/app.js             small enhancements ("/" focuses search, min/max swap)
  scripts/
    check-links.js        crawls the site and checks every link and image URL
```

## Routes

| Route | What it returns |
| --- | --- |
| `GET /` | redirects to `/listings` |
| `GET /listings` | all stays, with `minPrice`, `maxPrice`, `guests`, `sort` |
| `GET /category/:slug` | the stays in one category, same filters |
| `GET /listings/:id` | one stay |
| `GET /search?q=...` | natural-language search, rendered |
| `GET /api/search?q=...` | the same search as JSON |
| `GET /api/listings` | the catalogue as JSON |

## Adding a stay or a category

A stay is one object in `data/listings.js`:

```js
{
  id: 'ridge-house-manali',       // used in the URL: /listings/ridge-house-manali
  title: 'Ridge House',
  category: 'mountains',          // must match a slug in data/categories.js
  city: 'Manali', region: 'Himachal Pradesh', country: 'India',
  price: 6800,                    // per night, INR
  guests: 4, bedrooms: 2, beds: 2, baths: 1,
  rating: 4.92, reviews: 148,
  host: 'Aarav', hostSince: 2019,
  description: '...',
  amenities: ['Mountain view', 'Fireplace'],
  photos: ['u:1449158743715-0a90ebb6d2d8', 'https://...']
}
```

`u:` is a shorthand for an Unsplash photo id; a full URL is used as it is. A new category is an
object in `data/categories.js` with a `slug`, a `name`, a Bootstrap Icons class and a one-line
blurb. The home page, the nav menu, the footer and the filters all pick it up automatically,
because they all read the same two files.

The data lives in memory on purpose: it keeps the project to two dependencies and makes the
search code the interesting part. `lib/store.js` is the only place that reads the data, so
swapping in a database means rewriting that one file.

## Checks

With the site running:

```bash
npm run check
```

It crawls every internal page, follows every link, and checks that the image URLs return 200.
The last run: 58 pages, 42 image URLs, 0 problems.

## Deploying

Any Node host works; Render's free tier is enough:

- Build command: `npm install`
- Start command: `npm start`
- Environment: add `OPENAI_API_KEY` if you want the AI search in production

## Credits

Photos come from Unsplash and Wikimedia Commons. See [CREDITS.md](CREDITS.md) for the full
list with authors and licenses.

The stays, prices and reviews are demo data. The places are real.
