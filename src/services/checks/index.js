// Every check the audit runs.
// Each check gets the page context and returns { status, message }.
// status is 'pass', 'warn' or 'fail'. Weights add up to 100.

const CHECK_GROUPS = [
  { id: 'meta', label: 'Meta tags' },
  { id: 'content', label: 'Content structure' },
  { id: 'technical', label: 'Technical and indexing' },
  { id: 'links', label: 'Links health' },
  { id: 'media', label: 'Media and performance' },
  { id: 'ai', label: 'AI and social' },
];

const result = (status, message) => ({ status, message });

const GENERIC_ANCHORS = [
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
];

const STOP_WORDS = new Set(
  `the a an and or of to in for on with as by at from is are was were be been this that these those
  it its you your we our they their he she his her not no but if then than so such can will would
  should may might do does did have has had there here what which who whom how when where why all
  any each other some more most only own same too very just about into over after before between
  les des du de la le et ou en un une est sont pour par avec sur dans au aux ce cette ces qui que
  ne pas plus il elle nous vous ils elles son sa ses leur leurs`
    .split(/\s+/)
    .filter(Boolean),
);

function topTerms(text, limit = 3) {
  const counts = new Map();
  for (const rawWord of text.toLowerCase().split(/[^\p{L}\p{N}'-]+/u)) {
    const word = rawWord.replace(/^['-]+|['-]+$/g, '');
    if (word.length < 3 || STOP_WORDS.has(word) || /^\d+$/.test(word)) continue;
    counts.set(word, (counts.get(word) || 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([term, count]) => ({ term, count }));
}

function imageSources($) {
  return $('img')
    .toArray()
    .map((element) => $(element).attr('src') || '')
    .filter(Boolean);
}

const CHECKS = [
  // ---------- Meta tags ----------
  {
    id: 'title',
    group: 'meta',
    label: 'Page title',
    weight: 8,
    run({ $ }) {
      const title = $('head title').first().text().replace(/\s+/g, ' ').trim();
      if (!title) return result('fail', 'The page has no title tag.');
      if (title.length < 10) {
        return result('warn', `The title is short (${title.length} characters). Aim for 10 to 60.`);
      }
      if (title.length > 60) {
        return result('warn', `The title is long (${title.length} characters). It may be cut in search results.`);
      }
      return result('pass', `The title has ${title.length} characters: "${title}".`);
    },
  },
  {
    id: 'meta-description',
    group: 'meta',
    label: 'Meta description',
    weight: 8,
    run({ $ }) {
      const content = ($('meta[name="description"]').first().attr('content') || '').trim();
      if (!content) return result('fail', 'The page has no meta description.');
      if (content.length < 50) {
        return result('warn', `The description is short (${content.length} characters). Aim for 50 to 160.`);
      }
      if (content.length > 160) {
        return result('warn', `The description is long (${content.length} characters). It may be cut in search results.`);
      }
      return result('pass', `The description has ${content.length} characters.`);
    },
  },
  {
    id: 'viewport',
    group: 'meta',
    label: 'Mobile viewport',
    weight: 4,
    run({ $ }) {
      const content = ($('meta[name="viewport"]').first().attr('content') || '').trim();
      if (!content) return result('fail', 'No viewport tag. The page may look wrong on phones.');
      if (!content.includes('width=device-width')) {
        return result('warn', 'The viewport tag does not set width=device-width.');
      }
      return result('pass', 'The viewport tag is set for mobile screens.');
    },
  },
  {
    id: 'lang',
    group: 'meta',
    label: 'Page language',
    weight: 2,
    run({ $ }) {
      const lang = ($('html').attr('lang') || '').trim();
      if (!lang) return result('fail', 'The html tag has no lang attribute.');
      return result('pass', `The page language is set to "${lang}".`);
    },
  },

  // ---------- Content structure ----------
  {
    id: 'h1',
    group: 'content',
    label: 'Main heading (H1)',
    weight: 8,
    run({ $ }) {
      const count = $('h1').length;
      if (count === 1) return result('pass', 'The page has exactly one H1.');
      if (count === 0) return result('fail', 'The page has no H1 heading.');
      return result('warn', `The page has ${count} H1 headings. Use one main heading.`);
    },
  },
  {
    id: 'heading-order',
    group: 'content',
    label: 'Heading order',
    weight: 4,
    run({ $ }) {
      const levels = $('h1, h2, h3, h4, h5, h6')
        .toArray()
        .map((element) => Number(element.tagName.replace(/\D/g, '')));

      if (!levels.length) return result('warn', 'The page has no headings.');

      const jumps = [];
      let previous = 0;
      for (const level of levels) {
        if (previous && level - previous > 1) jumps.push(`H${previous} then H${level}`);
        previous = level;
      }

      if (jumps.length) {
        return result('warn', `${jumps.length} heading level jump(s): ${jumps.slice(0, 3).join(', ')}.`);
      }
      return result('pass', 'Heading levels go down one step at a time.');
    },
  },
  {
    id: 'image-alt',
    group: 'content',
    label: 'Image alt text',
    weight: 6,
    run({ $ }) {
      const images = $('img').toArray();
      if (!images.length) return result('pass', 'The page has no images, so nothing is missing.');

      const missing = images.filter((element) => {
        const alt = $(element).attr('alt');
        return alt === undefined || alt.trim() === '';
      }).length;

      if (missing === 0) return result('pass', `All ${images.length} images have alt text.`);
      if (missing <= images.length / 2) {
        return result('warn', `${missing} of ${images.length} images have no alt text.`);
      }
      return result('fail', `${missing} of ${images.length} images have no alt text.`);
    },
  },
  {
    id: 'word-count',
    group: 'content',
    label: 'Text length',
    weight: 3,
    run({ wordCount }) {
      if (wordCount >= 300) return result('pass', `The page has ${wordCount} words.`);
      if (wordCount >= 150) {
        return result('warn', `The page has ${wordCount} words. Aim for 300 or more.`);
      }
      return result('fail', `The page has only ${wordCount} words. Search engines need more text.`);
    },
  },

  // ---------- Technical and indexing ----------
  {
    id: 'http-status',
    group: 'technical',
    label: 'HTTP status code',
    weight: 3,
    run({ statusCode }) {
      if (statusCode === 200) return result('pass', 'The page answers with status 200.');
      if (statusCode >= 200 && statusCode < 300) {
        return result('pass', `The page answers with status ${statusCode}.`);
      }
      return result('fail', `The page answers with status ${statusCode}.`);
    },
  },
  {
    id: 'redirects',
    group: 'technical',
    label: 'Redirect chain',
    weight: 2,
    run({ redirects }) {
      if (!redirects.length) return result('pass', 'The page loads with no redirect.');
      const chain = redirects
        .map((hop) => `${hop.status} to ${hop.to}`)
        .slice(0, 3)
        .join(', ');
      if (redirects.length === 1) {
        return result('pass', `One redirect: ${chain}.`);
      }
      if (redirects.length <= 2) {
        return result('warn', `${redirects.length} redirects: ${chain}. Each one adds delay.`);
      }
      return result('fail', `${redirects.length} redirects: ${chain}. Shorten the chain.`);
    },
  },
  {
    id: 'canonical',
    group: 'technical',
    label: 'Canonical link',
    weight: 6,
    run({ $ }) {
      const href = ($('link[rel="canonical"]').first().attr('href') || '').trim();
      if (!href) return result('warn', 'No canonical link. Duplicate pages may compete in search.');
      return result('pass', `The canonical link is set to ${href}.`);
    },
  },
  {
    id: 'favicon',
    group: 'technical',
    label: 'Favicon',
    weight: 2,
    run({ $ }) {
      const icons = $('link[rel~="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]').length;
      if (!icons) return result('warn', 'No favicon link found. Browsers show a default icon.');
      return result('pass', `${icons} favicon link(s) found.`);
    },
  },
  {
    id: 'charset',
    group: 'technical',
    label: 'Character set',
    weight: 2,
    run({ $ }) {
      const metaCharset = ($('meta[charset]').first().attr('charset') || '').trim();
      if (metaCharset) return result('pass', `The page declares the charset "${metaCharset}".`);

      const httpEquiv = ($('meta[http-equiv="Content-Type"]').first().attr('content') || '').toLowerCase();
      if (httpEquiv.includes('charset')) return result('pass', 'The page declares the charset in a Content-Type tag.');

      return result('warn', 'No charset declared. Some characters may show wrong.');
    },
  },
  {
    id: 'robots-txt',
    group: 'technical',
    label: 'robots.txt',
    weight: 2,
    run({ site }) {
      if (!site.robots.found) return result('warn', `No robots.txt at ${site.robots.url}.`);
      return result('pass', `robots.txt found at ${site.robots.url}.`);
    },
  },
  {
    id: 'sitemap',
    group: 'technical',
    label: 'sitemap.xml',
    weight: 2,
    run({ site }) {
      if (!site.sitemap.found) {
        return result('warn', 'No sitemap found. Search engines discover pages slower.');
      }
      return result('pass', `Sitemap found at ${site.sitemap.url} with ${site.sitemap.urlCount} entries.`);
    },
  },

  // ---------- Links health ----------
  {
    id: 'broken-links',
    group: 'links',
    label: 'Internal links',
    weight: 6,
    run({ linkReport }) {
      if (!linkReport.checked) return result('warn', 'The page has no internal links to check.');
      if (!linkReport.failed.length) {
        return result('pass', `All ${linkReport.checked} checked internal links answer correctly.`);
      }
      const sample = linkReport.failed
        .slice(0, 3)
        .map((item) => `${item.url} (${item.status || 'no answer'})`)
        .join(', ');
      const status = linkReport.failed.length > linkReport.checked / 2 ? 'fail' : 'warn';
      return result(
        status,
        `${linkReport.failed.length} of ${linkReport.checked} checked links fail: ${sample}.`,
      );
    },
  },
  {
    id: 'external-links',
    group: 'links',
    label: 'External links',
    weight: 2,
    run({ externalLinks }) {
      if (!externalLinks) return result('warn', 'The page links to no other site.');
      return result('pass', `The page links to ${externalLinks} external page(s).`);
    },
  },
  {
    id: 'anchor-text',
    group: 'links',
    label: 'Anchor text',
    weight: 2,
    run({ genericAnchors, linksWithText }) {
      if (!linksWithText) return result('warn', 'The page has no links with text.');
      if (!genericAnchors) return result('pass', 'No generic anchor text found.');
      const ratio = genericAnchors / linksWithText;
      if (ratio <= 0.2) {
        return result('warn', `${genericAnchors} link(s) use text like "click here" or "read more".`);
      }
      return result('fail', `${genericAnchors} of ${linksWithText} links use generic text. Make them descriptive.`);
    },
  },

  // ---------- Media and performance ----------
  {
    id: 'https',
    group: 'media',
    label: 'HTTPS',
    weight: 3,
    run({ finalUrl }) {
      if (finalUrl.startsWith('https://')) return result('pass', 'The page is served over HTTPS.');
      return result('fail', 'The page is not served over HTTPS.');
    },
  },
  {
    id: 'response-time',
    group: 'media',
    label: 'Server response time',
    weight: 4,
    run({ responseTimeMs }) {
      const seconds = (responseTimeMs / 1000).toFixed(2);
      if (responseTimeMs < 1500) return result('pass', `The server answered in ${seconds} seconds.`);
      if (responseTimeMs < 3000) {
        return result('warn', `The server answered in ${seconds} seconds. Aim for under 1.5.`);
      }
      return result('fail', `The server answered in ${seconds} seconds. This is slow.`);
    },
  },
  {
    id: 'page-weight',
    group: 'media',
    label: 'HTML size',
    weight: 2,
    run({ bytes }) {
      const kb = Math.round(bytes / 1024);
      if (bytes < 512000) return result('pass', `The HTML is ${kb} KB.`);
      if (bytes < 1024000) return result('warn', `The HTML is ${kb} KB. Aim for under 500 KB.`);
      return result('fail', `The HTML is ${kb} KB. This is heavy.`);
    },
  },
  {
    id: 'image-formats',
    group: 'media',
    label: 'Modern image formats',
    weight: 3,
    run({ $ }) {
      const sources = imageSources($);
      if (!sources.length) return result('pass', 'The page has no images.');

      const modern = sources.filter((src) => /\.(webp|avif)(\?|#|$)/i.test(src)).length;
      const ratio = modern / sources.length;

      if (ratio >= 0.8) return result('pass', `${modern} of ${sources.length} images use WebP or AVIF.`);
      if (ratio >= 0.5) {
        return result('warn', `${modern} of ${sources.length} images use WebP or AVIF. Aim for all of them.`);
      }
      return result('fail', `${modern} of ${sources.length} images use WebP or AVIF. Convert the rest.`);
    },
  },
  {
    id: 'image-loading',
    group: 'media',
    label: 'Image size and lazy loading',
    weight: 3,
    run({ $ }) {
      const images = $('img').toArray();
      if (!images.length) return result('pass', 'The page has no images.');

      const sized = images.filter(
        (element) => $(element).attr('width') && $(element).attr('height'),
      ).length;
      const lazy = images.filter(
        (element) => ($(element).attr('loading') || '').toLowerCase() === 'lazy',
      ).length;

      const message = `${sized} of ${images.length} images set width and height; ${lazy} use lazy loading.`;
      if (sized === images.length) return result('pass', message);
      if (sized / images.length >= 0.5) return result('warn', message);
      return result('fail', message);
    },
  },
  {
    id: 'core-web-vitals',
    group: 'media',
    label: 'Core Web Vitals (LCP, CLS, INP)',
    weight: 0,
    run() {
      return result(
        'warn',
        'Not measured. Real LCP, CLS and INP need a browser or the PageSpeed Insights API. This check does not change the score.',
      );
    },
  },

  // ---------- AI and social ----------
  {
    id: 'og-tags',
    group: 'ai',
    label: 'Open Graph tags',
    weight: 4,
    run({ $ }) {
      const required = ['og:title', 'og:description', 'og:image'];
      const present = required.filter(
        (name) => ($(`meta[property="${name}"]`).attr('content') || '').trim() !== '',
      );
      if (present.length === required.length) return result('pass', 'All Open Graph tags are present.');
      if (present.length === 0) return result('fail', 'No Open Graph tags. Shared links look plain.');
      return result(
        'warn',
        `Missing Open Graph tags: ${required.filter((name) => !present.includes(name)).join(', ')}.`,
      );
    },
  },
  {
    id: 'twitter-card',
    group: 'ai',
    label: 'Twitter / X card tags',
    weight: 2,
    run({ $ }) {
      const names = ['twitter:card', 'twitter:title', 'twitter:image'];
      const present = names.filter(
        (name) => ($(`meta[name="${name}"], meta[property="${name}"]`).attr('content') || '').trim() !== '',
      );
      if (present.length === names.length) return result('pass', 'All Twitter / X card tags are present.');
      if (present.length === 0) return result('fail', 'No Twitter / X card tags. Shared posts look plain.');
      return result(
        'warn',
        `Missing Twitter / X tags: ${names.filter((name) => !present.includes(name)).join(', ')}.`,
      );
    },
  },
  {
    id: 'robots',
    group: 'ai',
    label: 'Robots meta tag',
    weight: 2,
    run({ $ }) {
      const content = ($('meta[name="robots"]').attr('content') || '').toLowerCase();
      if (content.includes('noindex') || content.includes('none')) {
        return result('fail', 'The page tells search engines not to index it.');
      }
      return result('pass', 'The page allows search engines to index it.');
    },
  },
  {
    id: 'structured-data',
    group: 'ai',
    label: 'Structured data (JSON-LD)',
    weight: 1,
    run({ $ }) {
      const blocks = $('script[type="application/ld+json"]').length;
      if (!blocks) return result('warn', 'No JSON-LD structured data found.');
      return result('pass', `${blocks} JSON-LD block(s) found.`);
    },
  },
  {
    id: 'ai-bots',
    group: 'ai',
    label: 'AI bot access',
    weight: 2,
    run({ site }) {
      const bots = site.aiBots || [];
      if (!bots.length) return result('warn', 'Could not read the AI bot rules.');

      const blocked = bots.filter((bot) => bot.blocked).map((bot) => bot.name);
      if (!blocked.length) {
        return result('pass', `robots.txt lets the checked AI bots in: ${bots.map((bot) => bot.name).join(', ')}.`);
      }
      if (blocked.length === bots.length) {
        return result('warn', `robots.txt blocks every checked AI bot: ${blocked.join(', ')}.`);
      }
      return result('warn', `robots.txt blocks ${blocked.join(', ')}. The other AI bots are allowed.`);
    },
  },
  {
    id: 'keyword-consistency',
    group: 'ai',
    label: 'Keyword consistency',
    weight: 2,
    run({ text, $ }) {
      const terms = topTerms(text, 3);
      if (!terms.length) return result('warn', 'The page has too little text to find key terms.');

      const title = $('head title').first().text().toLowerCase();
      const description = ($('meta[name="description"]').first().attr('content') || '').toLowerCase();
      const h1 = $('h1').first().text().toLowerCase();

      const main = terms[0];
      const inTitle = title.includes(main.term);
      const inDescription = description.includes(main.term);
      const inH1 = h1.includes(main.term);
      const listed = terms.map((item) => `${item.term} (${item.count})`).join(', ');

      if (inTitle && inH1) {
        return result('pass', `Top terms: ${listed}. "${main.term}" is in the title and the H1.`);
      }
      if (inTitle || inH1 || inDescription) {
        const places = [inTitle && 'title', inDescription && 'description', inH1 && 'H1'].filter(Boolean);
        return result('warn', `Top terms: ${listed}. "${main.term}" is only in the ${places.join(' and ')}.`);
      }
      return result('fail', `Top terms: ${listed}. "${main.term}" is not in the title, description or H1.`);
    },
  },
];

module.exports = {
  CHECK_GROUPS,
  CHECKS,
  totalWeight: CHECKS.reduce((sum, check) => sum + check.weight, 0),
  topTerms,
};
