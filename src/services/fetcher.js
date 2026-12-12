// Fetch a page for the audit: no private hosts, a timeout, a size limit,
// and a manual redirect chain so the report can show every hop.

const USER_AGENT =
  'SEO-Audit-Dashboard/0.1 (+https://github.com/ouechtati-walid/seo-audit-dashboard)';

const PRIVATE_HOST_PATTERN =
  /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/i;

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

const FETCH_TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS) || 10000;
const MAX_REDIRECTS = Number(process.env.MAX_REDIRECTS) || 5;
const MAX_HTML_BYTES = 2 * 1024 * 1024;

class AuditError extends Error {}

function assertPublicHost(url) {
  const allowPrivate = process.env.ALLOW_PRIVATE_HOSTS === 'true';
  if (!allowPrivate && PRIVATE_HOST_PATTERN.test(url.hostname)) {
    throw new AuditError('Local and private addresses are blocked.');
  }
}

function normalizeUrl(rawUrl) {
  let value = String(rawUrl || '').trim();

  if (!value) {
    throw new AuditError('Enter a URL to check.');
  }

  // Add https:// only when the value has no scheme of its own.
  const scheme = value.match(/^([a-z][a-z0-9+.-]*):\/\//i);
  if (scheme) {
    if (!/^https?$/i.test(scheme[1])) {
      throw new AuditError('Only http and https links are supported.');
    }
  } else {
    value = `https://${value}`;
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new AuditError('This is not a valid URL. Example: https://example.com/page');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new AuditError('Only http and https links are supported.');
  }

  assertPublicHost(url);
  return url;
}

async function requestOnce(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    return await fetch(url.href, {
      redirect: 'manual',
      signal: controller.signal,
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en,fr;q=0.8,ar;q=0.7',
      },
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new AuditError(
        `The page did not answer in ${Math.round(FETCH_TIMEOUT_MS / 1000)} seconds.`,
      );
    }
    throw new AuditError('The page could not be reached. Check the URL and try again.');
  } finally {
    clearTimeout(timer);
  }
}

async function fetchPage(url) {
  const startedAt = Date.now();
  const redirects = [];
  let current = url;
  let response;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    response = await requestOnce(current);

    const location = response.headers.get('location');
    if (!REDIRECT_STATUSES.has(response.status) || !location) {
      break;
    }

    if (hop === MAX_REDIRECTS) {
      throw new AuditError(`The page redirected more than ${MAX_REDIRECTS} times.`);
    }

    let next;
    try {
      next = new URL(location, current.href);
    } catch {
      throw new AuditError('The page redirects to an invalid address.');
    }

    assertPublicHost(next);
    redirects.push({ from: current.href, to: next.href, status: response.status });
    current = next;
  }

  const responseTimeMs = Math.max(Date.now() - startedAt, 1);

  if (!response.ok) {
    throw new AuditError(`The page answered with status ${response.status}.`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('html')) {
    throw new AuditError('This link does not return an HTML page.');
  }

  const declaredSize = Number(response.headers.get('content-length')) || 0;
  if (declaredSize > MAX_HTML_BYTES) {
    throw new AuditError('The page HTML is larger than 2 MB. This audit cannot read it.');
  }

  const html = await response.text();
  const bytes = Buffer.byteLength(html, 'utf8');

  if (bytes > MAX_HTML_BYTES) {
    throw new AuditError('The page HTML is larger than 2 MB. This audit cannot read it.');
  }

  return {
    finalUrl: current.href,
    statusCode: response.status,
    html,
    bytes,
    responseTimeMs,
    redirects,
  };
}

module.exports = {
  AuditError,
  normalizeUrl,
  fetchPage,
  USER_AGENT,
  assertPublicHost,
};
