const test = require('node:test');
const assert = require('node:assert/strict');

const {
  readSiteInfo,
  aiBotAccess,
  parseSitemaps,
  countSitemapEntries,
  looksLikeXml,
} = require('../src/services/site');

const XML_SITEMAP = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://example.com/</loc></url>
  <url><loc>https://example.com/about</loc></url>
</urlset>`;

const HTML_PAGE = '<!DOCTYPE html><html><body>Page not found</body></html>';

function stubFetch(routes, t) {
  const original = global.fetch;
  global.fetch = async (url) => {
    const key = String(url);
    const match = Object.keys(routes).find((part) => key.endsWith(part));
    if (!match) return new Response('missing', { status: 404 });

    const route = routes[match];
    return new Response(route.body, {
      status: route.status || 200,
      headers: { 'content-type': route.type || 'text/plain' },
    });
  };
  t.after(() => {
    global.fetch = original;
  });
}

test('looksLikeXml finds XML, not HTML', () => {
  assert.equal(looksLikeXml(XML_SITEMAP), true);
  assert.equal(looksLikeXml('<?xml version="1.0"?><urlset></urlset>'), true);
  assert.equal(looksLikeXml('<sitemapindex></sitemapindex>'), true);
  assert.equal(looksLikeXml(HTML_PAGE), false);
  assert.equal(looksLikeXml('User-agent: *'), false);
});

test('parseSitemaps reads Sitemap lines', () => {
  const robots = 'User-agent: *\nAllow: /\nSitemap: https://example.com/sitemap.xml\n';
  assert.deepEqual(parseSitemaps(robots), ['https://example.com/sitemap.xml']);
  assert.deepEqual(parseSitemaps('User-agent: *'), []);
});

test('countSitemapEntries counts urls and nested sitemaps', () => {
  assert.equal(countSitemapEntries(XML_SITEMAP), 2);
  assert.equal(
    countSitemapEntries('<sitemapindex><sitemap><loc>a.xml</loc></sitemap></sitemapindex>'),
    1,
  );
  assert.equal(countSitemapEntries('nothing here'), 0);
});

test('readSiteInfo finds a sitemap declared in robots.txt', async (t) => {
  stubFetch(
    {
      '/robots.txt': { body: 'User-agent: *\nSitemap: https://example.com/sitemap.xml' },
      '/sitemap.xml': { body: XML_SITEMAP, type: 'application/xml' },
    },
    t,
  );

  const site = await readSiteInfo('https://example.com/page');

  assert.equal(site.robots.found, true);
  assert.equal(site.sitemap.found, true);
  assert.equal(site.sitemap.url, 'https://example.com/sitemap.xml');
  assert.equal(site.sitemap.urlCount, 2);
});

test('readSiteInfo finds /sitemap.xml when robots.txt names no sitemap', async (t) => {
  stubFetch(
    {
      '/robots.txt': { body: 'User-agent: *\nAllow: /' },
      '/sitemap.xml': { body: XML_SITEMAP, type: 'application/xml' },
    },
    t,
  );

  const site = await readSiteInfo('https://example.com/');

  assert.equal(site.sitemap.found, true);
  assert.equal(site.sitemap.urlCount, 2);
});

test('readSiteInfo rejects an HTML page served at /sitemap.xml', async (t) => {
  stubFetch(
    {
      '/robots.txt': { body: 'User-agent: *' },
      '/sitemap.xml': { body: HTML_PAGE, type: 'text/html' },
      '/sitemap_index.xml': { body: HTML_PAGE, type: 'text/html' },
    },
    t,
  );

  const site = await readSiteInfo('https://example.com/');

  assert.equal(site.sitemap.found, false);
  assert.equal(site.robots.found, true);
});

test('readSiteInfo rejects an HTML page served as robots.txt', async (t) => {
  stubFetch(
    {
      '/robots.txt': { body: HTML_PAGE, type: 'text/html' },
      '/sitemap.xml': { body: XML_SITEMAP, type: 'application/xml' },
    },
    t,
  );

  const site = await readSiteInfo('https://example.com/');

  assert.equal(site.robots.found, false);
  assert.equal(site.sitemap.found, true);
});

test('aiBotAccess: blocking one bot keeps the others open', () => {
  const robots = 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nAllow: /\n';
  const bots = aiBotAccess(robots);
  const gpt = bots.find((bot) => bot.name === 'gptbot');
  const cc = bots.find((bot) => bot.name === 'ccbot');

  assert.equal(gpt.blocked, true);
  assert.equal(cc.blocked, false);
});

test('aiBotAccess: a wildcard block closes every bot', () => {
  const bots = aiBotAccess('User-agent: *\nDisallow: /\n');
  assert.ok(bots.every((bot) => bot.blocked));
});

test('aiBotAccess: no robots.txt means no block', () => {
  const bots = aiBotAccess('');
  assert.ok(bots.every((bot) => bot.blocked === false));
});
