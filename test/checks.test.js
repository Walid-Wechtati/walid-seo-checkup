const test = require('node:test');
const assert = require('node:assert/strict');
const cheerio = require('cheerio');

const { CHECKS } = require('../src/services/checks');

function context(html, extra = {}) {
  return {
    $: cheerio.load(html),
    html,
    text: 'Page text',
    finalUrl: 'https://example.com/',
    statusCode: 200,
    redirects: [],
    bytes: 200 * 1024,
    responseTimeMs: 400,
    wordCount: 400,
    externalLinks: 3,
    genericAnchors: 0,
    linksWithText: 5,
    linkReport: { checked: 0, failed: [] },
    site: {
      robots: { found: true, url: 'https://example.com/robots.txt', sitemapUrls: [] },
      sitemap: { found: true, url: 'https://example.com/sitemap.xml', urlCount: 12 },
      aiBots: [],
    },
    ...extra,
  };
}

function run(id, html, extra = {}) {
  const check = CHECKS.find((item) => item.id === id);
  assert.ok(check, `check "${id}" must exist`);
  return check.run(context(html, extra));
}

test('there are 30 checks and the weights add up to 100', () => {
  assert.equal(CHECKS.length, 30);
  assert.equal(CHECKS.reduce((sum, check) => sum + check.weight, 0), 100);
});

test('title: pass, warn and fail', () => {
  assert.equal(run('title', '<head><title>Good title for the page</title></head>').status, 'pass');
  assert.equal(run('title', '<head><title>Hi</title></head>').status, 'warn');
  assert.equal(run('title', `<head><title>${'x'.repeat(70)}</title></head>`).status, 'warn');
  assert.equal(run('title', '<head></head>').status, 'fail');
});

test('meta-description: pass, warn and fail', () => {
  const good = 'A'.repeat(60);
  assert.equal(run('meta-description', `<meta name="description" content="${good}">`).status, 'pass');
  assert.equal(run('meta-description', '<meta name="description" content="Too short">').status, 'warn');
  assert.equal(run('meta-description', '<head></head>').status, 'fail');
});

test('viewport: pass, warn and fail', () => {
  assert.equal(
    run('viewport', '<meta name="viewport" content="width=device-width, initial-scale=1">').status,
    'pass',
  );
  assert.equal(run('viewport', '<meta name="viewport" content="width=1024">').status, 'warn');
  assert.equal(run('viewport', '<head></head>').status, 'fail');
});

test('lang: pass and fail', () => {
  assert.equal(run('lang', '<html lang="fr"><body></body></html>').status, 'pass');
  assert.equal(run('lang', '<html><body></body></html>').status, 'fail');
});

test('h1: pass, warn on many and fail on none', () => {
  assert.equal(run('h1', '<h1>One</h1>').status, 'pass');
  assert.equal(run('h1', '<h1>One</h1><h1>Two</h1>').status, 'warn');
  assert.equal(run('h1', '<h2>Only a subheading</h2>').status, 'fail');
});

test('heading-order: pass, warn on a jump and warn on no headings', () => {
  assert.equal(run('heading-order', '<h1>A</h1><h2>B</h2><h3>C</h3>').status, 'pass');
  assert.equal(run('heading-order', '<h1>A</h1><h3>C</h3>').status, 'warn');
  assert.equal(run('heading-order', '<p>No headings</p>').status, 'warn');
});

test('image-alt: pass, warn, fail and pass with no images', () => {
  assert.equal(run('image-alt', '<img src="a.png" alt="A"><img src="b.png" alt="B">').status, 'pass');

  const oneMissing =
    '<img src="a.png" alt="A"><img src="b.png" alt="B"><img src="c.png" alt=""><img src="d.png" alt="D">';
  assert.equal(run('image-alt', oneMissing).status, 'warn');

  const mostMissing = '<img src="a.png"><img src="b.png"><img src="c.png"><img src="d.png" alt="D">';
  assert.equal(run('image-alt', mostMissing).status, 'fail');

  assert.equal(run('image-alt', '<p>No images</p>').status, 'pass');
});

test('word-count: pass, warn and fail', () => {
  assert.equal(run('word-count', '<p></p>', { wordCount: 320 }).status, 'pass');
  assert.equal(run('word-count', '<p></p>', { wordCount: 200 }).status, 'warn');
  assert.equal(run('word-count', '<p></p>', { wordCount: 40 }).status, 'fail');
});

test('http-status: pass on 200 and fail on an error code', () => {
  assert.equal(run('http-status', '', { statusCode: 200 }).status, 'pass');
  assert.equal(run('http-status', '', { statusCode: 204 }).status, 'pass');
  assert.equal(run('http-status', '', { statusCode: 404 }).status, 'fail');
});

test('redirects: none, one, two and three', () => {
  const hops = (count) =>
    Array.from({ length: count }, (unused, index) => ({
      from: `https://example.com/${index}`,
      to: `https://example.com/${index + 1}`,
      status: 301,
    }));

  assert.equal(run('redirects', '', { redirects: hops(0) }).status, 'pass');
  assert.equal(run('redirects', '', { redirects: hops(1) }).status, 'pass');
  assert.equal(run('redirects', '', { redirects: hops(2) }).status, 'warn');
  assert.equal(run('redirects', '', { redirects: hops(3) }).status, 'fail');
});

test('canonical: pass and warn', () => {
  assert.equal(run('canonical', '<link rel="canonical" href="https://example.com/page">').status, 'pass');
  assert.equal(run('canonical', '<head></head>').status, 'warn');
});

test('favicon: pass and warn', () => {
  assert.equal(run('favicon', '<link rel="icon" href="/favicon.ico">').status, 'pass');
  assert.equal(run('favicon', '<link rel="apple-touch-icon" href="/icon.png">').status, 'pass');
  assert.equal(run('favicon', '<head></head>').status, 'warn');
});

test('charset: pass from meta and from Content-Type, warn when missing', () => {
  assert.equal(run('charset', '<meta charset="utf-8">').status, 'pass');
  assert.equal(
    run('charset', '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">').status,
    'pass',
  );
  assert.equal(run('charset', '<head></head>').status, 'warn');
});

test('robots-txt: pass and warn', () => {
  const withRobots = { site: { robots: { found: true, url: 'https://example.com/robots.txt' }, sitemap: { found: true, urlCount: 1 }, aiBots: [] } };
  const withoutRobots = { site: { robots: { found: false, url: 'https://example.com/robots.txt' }, sitemap: { found: true, urlCount: 1 }, aiBots: [] } };

  assert.equal(run('robots-txt', '', withRobots).status, 'pass');
  assert.equal(run('robots-txt', '', withoutRobots).status, 'warn');
});

test('sitemap: pass and warn', () => {
  const found = { site: { robots: { found: true }, sitemap: { found: true, url: 'https://example.com/sitemap.xml', urlCount: 20 }, aiBots: [] } };
  const missing = { site: { robots: { found: true }, sitemap: { found: false, urlCount: 0 }, aiBots: [] } };

  assert.equal(run('sitemap', '', found).status, 'pass');
  assert.equal(run('sitemap', '', missing).status, 'warn');
});

test('broken-links: pass, warn, fail and warn when there is nothing to check', () => {
  const report = (checked, failedCount) => ({
    checked,
    failed: Array.from({ length: failedCount }, (unused, index) => ({
      url: `https://example.com/page-${index}`,
      status: 404,
    })),
  });

  assert.equal(run('broken-links', '', { linkReport: report(5, 0) }).status, 'pass');
  assert.equal(run('broken-links', '', { linkReport: report(5, 1) }).status, 'warn');
  assert.equal(run('broken-links', '', { linkReport: report(5, 4) }).status, 'fail');
  assert.equal(run('broken-links', '', { linkReport: report(0, 0) }).status, 'warn');
});

test('external-links: pass and warn', () => {
  assert.equal(run('external-links', '', { externalLinks: 4 }).status, 'pass');
  assert.equal(run('external-links', '', { externalLinks: 0 }).status, 'warn');
});

test('anchor-text: pass, warn, fail and warn with no links', () => {
  assert.equal(run('anchor-text', '', { genericAnchors: 0, linksWithText: 10 }).status, 'pass');
  assert.equal(run('anchor-text', '', { genericAnchors: 1, linksWithText: 10 }).status, 'warn');
  assert.equal(run('anchor-text', '', { genericAnchors: 5, linksWithText: 10 }).status, 'fail');
  assert.equal(run('anchor-text', '', { genericAnchors: 0, linksWithText: 0 }).status, 'warn');
});

test('https: pass and fail', () => {
  assert.equal(run('https', '', { finalUrl: 'https://example.com/' }).status, 'pass');
  assert.equal(run('https', '', { finalUrl: 'http://example.com/' }).status, 'fail');
});

test('response-time: pass, warn and fail', () => {
  assert.equal(run('response-time', '', { responseTimeMs: 600 }).status, 'pass');
  assert.equal(run('response-time', '', { responseTimeMs: 2000 }).status, 'warn');
  assert.equal(run('response-time', '', { responseTimeMs: 4000 }).status, 'fail');
});

test('page-weight: pass, warn and fail', () => {
  assert.equal(run('page-weight', '', { bytes: 100 * 1024 }).status, 'pass');
  assert.equal(run('page-weight', '', { bytes: 700 * 1024 }).status, 'warn');
  assert.equal(run('page-weight', '', { bytes: 1200 * 1024 }).status, 'fail');
});

test('image-formats: pass, warn, fail and pass with no images', () => {
  const images = (list) => list.map((src) => `<img src="${src}" alt="a">`).join('');

  assert.equal(
    run('image-formats', images(['a.webp', 'b.avif', 'c.webp', 'd.webp', 'e.webp'])).status,
    'pass',
  );
  assert.equal(run('image-formats', images(['a.webp', 'b.jpg', 'c.png', 'd.webp'])).status, 'warn');
  assert.equal(run('image-formats', images(['a.jpg', 'b.png', 'c.jpg'])).status, 'fail');
  assert.equal(run('image-formats', '<p>No images</p>').status, 'pass');
});

test('image-loading: pass, warn and fail', () => {
  const sized = (list) =>
    list.map((item) => `<img src="a.png" alt="a" ${item}>`).join('');

  assert.equal(
    run('image-loading', sized(['width="10" height="10" loading="lazy"', 'width="10" height="10"']))
      .status,
    'pass',
  );
  assert.equal(
    run('image-loading', sized(['width="10" height="10"', 'width="10" height="10"', 'src="c.png"']))
      .status,
    'warn',
  );
  assert.equal(
    run('image-loading', sized(['src="b.png"', 'src="c.png"', 'src="d.png"'])).status,
    'fail',
  );
});

test('core-web-vitals: warns, does not score and says why', () => {
  const check = CHECKS.find((item) => item.id === 'core-web-vitals');
  assert.equal(check.weight, 0);
  assert.equal(run('core-web-vitals', '').status, 'warn');
});

test('og-tags: pass, warn and fail', () => {
  const all = `
    <meta property="og:title" content="Title">
    <meta property="og:description" content="Description">
    <meta property="og:image" content="https://example.com/a.png">
  `;
  assert.equal(run('og-tags', all).status, 'pass');
  assert.equal(run('og-tags', '<meta property="og:title" content="Title">').status, 'warn');
  assert.equal(run('og-tags', '<head></head>').status, 'fail');
});

test('twitter-card: pass, warn and fail', () => {
  const all = `
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="Title">
    <meta name="twitter:image" content="https://example.com/a.png">
  `;
  assert.equal(run('twitter-card', all).status, 'pass');
  assert.equal(run('twitter-card', '<meta name="twitter:card" content="summary">').status, 'warn');
  assert.equal(run('twitter-card', '<head></head>').status, 'fail');
});

test('robots: pass and fail', () => {
  assert.equal(run('robots', '<meta name="robots" content="index, follow">').status, 'pass');
  assert.equal(run('robots', '<meta name="robots" content="noindex">').status, 'fail');
  assert.equal(run('robots', '<meta name="robots" content="none">').status, 'fail');
});

test('structured-data: pass and warn', () => {
  assert.equal(run('structured-data', '<script type="application/ld+json">{}</script>').status, 'pass');
  assert.equal(run('structured-data', '<head></head>').status, 'warn');
});

test('ai-bots: pass when all are allowed, warn when some or all are blocked', () => {
  const bots = (blockedCount) => ({
    site: {
      robots: { found: true },
      sitemap: { found: true, urlCount: 1 },
      aiBots: ['gptbot', 'ccbot', 'claudebot'].map((name, index) => ({
        name,
        blocked: index < blockedCount,
      })),
    },
  });

  assert.equal(run('ai-bots', '', bots(0)).status, 'pass');
  assert.equal(run('ai-bots', '', bots(1)).status, 'warn');
  assert.equal(run('ai-bots', '', bots(3)).status, 'warn');
});

test('keyword-consistency: pass, warn and fail', () => {
  const text = 'shoes shoes shoes running running';
  const all = `
    <head>
      <title>Shoes for every runner</title>
      <meta name="description" content="Buy shoes online with fast delivery.">
    </head>
    <body><h1>Shoes online</h1></body>
  `;
  assert.equal(run('keyword-consistency', all, { text }).status, 'pass');

  const titleOnly = '<head><title>Shoes for every runner</title></head><body><h1>Welcome</h1></body>';
  assert.equal(run('keyword-consistency', titleOnly, { text }).status, 'warn');

  const none = '<head><title>Welcome</title></head><body><h1>Home</h1></body>';
  assert.equal(run('keyword-consistency', none, { text }).status, 'fail');
});
