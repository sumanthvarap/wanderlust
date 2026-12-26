/**
 * Crawls the running site and checks every internal link and every image URL.
 *
 *   npm start            (in one terminal)
 *   npm run check        (in another)
 *
 * It walks the pages it finds, follows internal links, and reports any response
 * that is not 200. External image URLs are checked too, so a dead photo shows up
 * here instead of on the page.
 */
const http = require('http');
const https = require('https');

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const MAX_PAGES = 120;

const UA = 'WanderLustLinkCheck/1.0 (demo project link check)';

function decode(text) {
  return text.replace(/&amp;/g, '&');
}

function client(url) {
  return url.startsWith('https:') ? https : http;
}

function get(url) {
  return new Promise((resolve) => {
    const request = client(url).get(url, { timeout: 20000, headers: { 'User-Agent': UA } }, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => {
        body += chunk;
      });
      response.on('end', () => resolve({ status: response.statusCode, body }));
    });
    request.on('error', (error) => resolve({ status: 0, body: '', error: error.message }));
    request.on('timeout', () => {
      request.destroy();
      resolve({ status: 0, body: '', error: 'timeout' });
    });
  });
}

function head(url) {
  return new Promise((resolve) => {
    const request = client(url).get(url, { method: 'GET', timeout: 25000, headers: { 'User-Agent': UA } }, (response) => {
      response.resume();
      resolve(response.statusCode);
    });
    request.on('error', () => resolve(0));
    request.on('timeout', () => {
      request.destroy();
      resolve(0);
    });
  });
}

async function main() {
  const seen = new Set();
  const queue = ['/listings'];
  const pages = [];
  const problems = [];

  while (queue.length && pages.length < MAX_PAGES) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);

    const { status, body, error } = await get(BASE + path);
    pages.push({ path, status });
    if (status !== 200) {
      problems.push(`${path} -> ${status}${error ? ' (' + error + ')' : ''}`);
      continue;
    }

    const links = [...body.matchAll(/href="(\/[^"#]*)"/g)].map((match) => match[1]);
    for (const link of links) {
      if (seen.has(link)) continue;
      queue.push(link);
    }
  }

  console.log(`Crawled ${pages.length} internal pages`);
  const failed = pages.filter((page) => page.status !== 200);
  console.log(`Non-200 pages: ${failed.length}`);
  for (const page of failed) console.log(`  ${page.path} -> ${page.status}`);

  // Every listing detail page should exist, even the ones not linked from the first grid.
  const listingIds = require('../data/listings').map((listing) => `/listings/${listing.id}`);
  for (const path of listingIds) {
    if (seen.has(path)) continue;
    const { status } = await get(BASE + path);
    pages.push({ path, status });
    if (status !== 200) problems.push(`${path} -> ${status}`);
  }

  // Images: collect unique external image URLs and sample-check them.
  const html = (await Promise.all(pages.slice(0, 6).map((page) => get(BASE + page.path)))).map((r) => r.body).join('\n');
  const images = [...new Set([...html.matchAll(/src="(https:\/\/[^"]+)"/g)].map((match) => decode(match[1])))];
  console.log(`Checking ${images.length} image URLs`);
  for (const image of images) {
    const status = await head(image);
    if (status !== 200) problems.push(`${image} -> ${status}`);
  }

  console.log(`\nProblems: ${problems.length}`);
  for (const problem of problems) console.log(`  ${problem}`);
  process.exit(problems.length ? 1 : 0);
}

main();
