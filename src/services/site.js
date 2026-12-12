// Read robots.txt and sitemap.xml, and check how robots.txt treats AI crawlers.

const { USER_AGENT } = require('./fetcher');

const TIMEOUT_MS = 6000;
const MAX_TEXT_BYTES = 512 * 1024;

const AI_BOTS = [
  'gptbot',
  'google-extended',
  'ccbot',
  'claudebot',
  'perplexitybot',
  'applebot-extended',
  'bytespider',
];

// A sitemap starts with an XML declaration or an XML root tag.
function looksLikeXml(text) {
  return /^\s*(<\?xml|<(urlset|sitemapindex|rss|feed)\b)/i.test(text);
}

async function fetchText(url, expect = 'text') {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: { 'user-agent': USER_AGENT, accept: 'text/plain,text/xml,application/xml,*/*' },
    });

    if (!response.ok) return { ok: false, status: response.status, text: '' };

    const text = await response.text();
    const capped = text.length > MAX_TEXT_BYTES ? text.slice(0, MAX_TEXT_BYTES) : text;

    if (expect === 'xml') {
      // Many sites answer 404 pages with status 200. Only accept real XML.
      if (!looksLikeXml(capped)) {
        return { ok: false, status: response.status, text: '' };
      }
    } else if (!looksLikeXml(capped) && /^\s*</.test(capped)) {
      // robots.txt is plain text. An HTML page means the file does not exist.
      return { ok: false, status: response.status, text: '' };
    }

    return { ok: true, status: response.status, text: capped };
  } catch {
    return { ok: false, status: 0, text: '' };
  } finally {
    clearTimeout(timer);
  }
}

function parseSitemaps(robotsText) {
  return robotsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^sitemap\s*:/i.test(line))
    .map((line) => line.replace(/^sitemap\s*:/i, '').trim())
    .filter(Boolean);
}

function aiBotAccess(robotsText) {
  if (!robotsText) {
    return AI_BOTS.map((name) => ({ name, blocked: false }));
  }

  const blocked = new Set();
  let agents = [];
  let inRules = false;

  for (const rawLine of robotsText.split(/\r?\n/)) {
    const line = rawLine.split('#')[0].trim();
    if (!line) continue;

    const separator = line.indexOf(':');
    if (separator === -1) continue;

    const key = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();

    if (key === 'user-agent') {
      if (inRules) {
        agents = [];
        inRules = false;
      }
      agents.push(value.toLowerCase());
      continue;
    }

    if (key === 'disallow' || key === 'allow') {
      inRules = true;
      if (key === 'disallow' && (value === '/' || value === '*')) {
        agents.forEach((agent) => blocked.add(agent));
      }
    }
  }

  return AI_BOTS.map((name) => ({
    name,
    blocked: blocked.has(name) || blocked.has('*'),
  }));
}

function countSitemapEntries(xml) {
  const urls = (xml.match(/<url>/gi) || []).length;
  const sitemaps = (xml.match(/<sitemap>/gi) || []).length;
  return urls + sitemaps;
}

async function readSiteInfo(finalUrl) {
  const origin = new URL(finalUrl).origin;
  const robotsUrl = `${origin}/robots.txt`;

  const robotsResponse = await fetchText(robotsUrl, 'text');
  const robotsText = robotsResponse.ok ? robotsResponse.text : '';
  const declaredSitemaps = parseSitemaps(robotsText);

  const sitemapCandidates = declaredSitemaps.length
    ? declaredSitemaps.slice(0, 1)
    : [`${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`];

  let sitemap = { found: false, url: sitemapCandidates[0], urlCount: 0 };
  for (const candidate of sitemapCandidates) {
    const response = await fetchText(candidate, 'xml');
    if (response.ok) {
      sitemap = { found: true, url: candidate, urlCount: countSitemapEntries(response.text) };
      break;
    }
  }

  return {
    robots: {
      found: robotsResponse.ok,
      url: robotsUrl,
      sitemapUrls: declaredSitemaps,
    },
    sitemap,
    aiBots: aiBotAccess(robotsText),
  };
}

module.exports = {
  readSiteInfo,
  aiBotAccess,
  parseSitemaps,
  countSitemapEntries,
  looksLikeXml,
};
