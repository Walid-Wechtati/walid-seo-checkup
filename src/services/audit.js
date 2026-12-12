// The audit engine: fetch the page, parse it, run the checks, compute the score.

const cheerio = require('cheerio');

const { fetchPage, normalizeUrl } = require('./fetcher');
const { checkLinks } = require('./links');
const { readSiteInfo } = require('./site');
const { CHECKS, CHECK_GROUPS, totalWeight } = require('./checks');

const GENERIC_ANCHORS = new Set([
  'click here',
  'here',
  'read more',
  'more',
  'this link',
  'learn more',
  'link',
  'اضغط هنا',
  'هنا',
  'المزيد',
  'اقرأ المزيد',
]);

function countWords(text) {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function scoreOf(results) {
  const earned = results.reduce((sum, item) => {
    if (item.status === 'pass') return sum + item.weight;
    if (item.status === 'warn') return sum + item.weight * 0.5;
    return sum;
  }, 0);
  return Math.round((earned / totalWeight) * 100);
}

function gradeOf(score) {
  if (score >= 90) return { label: 'Excellent', tone: 'cyan' };
  if (score >= 75) return { label: 'Good', tone: 'indigo' };
  if (score >= 50) return { label: 'Needs work', tone: 'amber' };
  return { label: 'Poor', tone: 'rose' };
}

function countExternalLinks(hrefs, finalUrl) {
  const baseHost = new URL(finalUrl).hostname;
  const seen = new Set();

  for (const href of hrefs) {
    let url;
    try {
      url = new URL(href, finalUrl);
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    if (url.hostname === baseHost) continue;
    seen.add(url.href);
  }

  return seen.size;
}

async function runAudit(rawUrl) {
  const url = normalizeUrl(rawUrl);
  const page = await fetchPage(url);

  const $ = cheerio.load(page.html);

  // Plain text without scripts, styles and noscript blocks.
  const textOnly = cheerio.load(page.html);
  textOnly('script, style, noscript, template').remove();
  const text = textOnly('body').text().replace(/\s+/g, ' ').trim();

  const anchors = $('a[href]').toArray();
  const hrefs = anchors.map((element) => $(element).attr('href'));
  const linksWithText = anchors.filter((element) => $(element).text().trim() !== '').length;
  const genericAnchors = anchors.filter((element) =>
    GENERIC_ANCHORS.has($(element).text().trim().toLowerCase()),
  ).length;

  const [linkReport, site] = await Promise.all([
    checkLinks(page.finalUrl, hrefs),
    readSiteInfo(page.finalUrl),
  ]);

  const externalLinks = countExternalLinks(hrefs, page.finalUrl);

  const context = {
    url: url.href,
    finalUrl: page.finalUrl,
    statusCode: page.statusCode,
    redirects: page.redirects,
    html: page.html,
    bytes: page.bytes,
    responseTimeMs: page.responseTimeMs,
    $,
    text,
    wordCount: countWords(text),
    linkReport,
    externalLinks,
    genericAnchors,
    linksWithText,
    site,
  };

  const results = CHECKS.map((check) => {
    let outcome;
    try {
      outcome = check.run(context);
    } catch (error) {
      outcome = { status: 'warn', message: `The check could not run: ${error.message}` };
    }

    return {
      id: check.id,
      group: check.group,
      label: check.label,
      weight: check.weight,
      status: outcome.status,
      message: outcome.message,
    };
  });

  const score = scoreOf(results);
  const counts = {
    pass: results.filter((item) => item.status === 'pass').length,
    warn: results.filter((item) => item.status === 'warn').length,
    fail: results.filter((item) => item.status === 'fail').length,
  };

  return {
    url: url.href,
    finalUrl: page.finalUrl,
    host: new URL(page.finalUrl).hostname,
    statusCode: page.statusCode,
    redirects: page.redirects,
    responseTimeMs: page.responseTimeMs,
    bytes: page.bytes,
    wordCount: context.wordCount,
    externalLinks,
    linksChecked: linkReport.checked,
    sitemapUrlCount: site.sitemap.urlCount,
    score,
    grade: gradeOf(score),
    counts,
    groups: CHECK_GROUPS,
    results,
    checkedAt: new Date(),
  };
}

module.exports = { runAudit, scoreOf, gradeOf, countWords };
