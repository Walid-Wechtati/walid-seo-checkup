// Check internal links: same host, no fragments, a limit and a time limit.

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: { accept: 'text/html,application/xhtml+xml' },
    });
    if (response.body) {
      await response.body.cancel();
    }
    return { ok: response.status < 400, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

function toInternalUrls(baseUrl, hrefs) {
  const base = new URL(baseUrl);
  const seen = new Set();
  const urls = [];

  for (const href of hrefs) {
    let url;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;
    if (url.hostname !== base.hostname) continue;

    url.hash = '';
    const key = url.href;
    if (seen.has(key)) continue;

    seen.add(key);
    urls.push(key);
  }

  return urls;
}

async function checkLinks(baseUrl, hrefs, options = {}) {
  const limit = Number(options.limit ?? process.env.MAX_LINKS_TO_CHECK) || 20;
  const timeoutMs = Number(options.timeoutMs) || 5000;
  const concurrency = Number(options.concurrency) || 5;

  const urls = toInternalUrls(baseUrl, hrefs).slice(0, limit);
  const failed = [];

  for (let index = 0; index < urls.length; index += concurrency) {
    const batch = urls.slice(index, index + concurrency);
    const results = await Promise.all(
      batch.map(async (url) => ({ url, ...(await fetchWithTimeout(url, timeoutMs)) })),
    );
    results.forEach((item) => {
      if (!item.ok) failed.push(item);
    });
  }

  return { checked: urls.length, failed };
}

module.exports = { checkLinks, toInternalUrls };
