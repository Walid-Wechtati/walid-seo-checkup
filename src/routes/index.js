const express = require('express');

const { CHECKS, CHECK_GROUPS } = require('../services/checks');
const { runAudit } = require('../services/audit');
const { buildPdf } = require('../services/pdf');
const { AuditError } = require('../services/fetcher');
const { AUTHOR, SITE, TOOL, referenceId } = require('../config/site');

const router = express.Router();

function homeJsonLd() {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE.name,
    url: `${SITE.url}/`,
    description: SITE.description,
    applicationCategory: 'SEO Tool',
    operatingSystem: 'Any',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    author: {
      '@type': 'Person',
      name: AUTHOR.name,
      url: AUTHOR.github,
      sameAs: [AUTHOR.github, AUTHOR.linkedin],
    },
  });
}

function renderHome(req, res, status, extra = {}) {
  res.status(status).render('index', {
    title: SITE.name,
    description: SITE.description,
    canonicalPath: '/',
    jsonLd: homeJsonLd(),
    groups: CHECK_GROUPS,
    checks: CHECKS,
    error: null,
    url: '',
    ...extra,
  });
}

// Tell search engines what they can read and where the sitemap is.
router.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`);
});

// One public page: the home page. The report is a POST result, not a page to index.
router.get('/sitemap.xml', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      `  <url>\n    <loc>${SITE.url}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n` +
      `</urlset>\n`,
  );
});

// Home page: the URL form.
router.get('/', (req, res) => renderHome(req, res, 200));

// Run the audit and show the report.
router.post('/audit', async (req, res, next) => {
  const rawUrl = (req.body.url || '').toString().trim();

  try {
    const report = await runAudit(rawUrl);
    res.render('report', {
      title: `${report.host} SEO audit`,
      noindex: true,
      report,
      author: AUTHOR,
      tool: TOOL,
      referenceId: referenceId(report.finalUrl),
      badge: {
        pass: 'bg-emerald-500/10 text-emerald-300 ring-emerald-400/30',
        warn: 'bg-amber-500/10 text-amber-300 ring-amber-400/30',
        fail: 'bg-rose-500/10 text-rose-300 ring-rose-400/30',
      },
    });
  } catch (error) {
    if (error instanceof AuditError) {
      renderHome(req, res, 400, { error: error.message, url: rawUrl, noindex: true });
      return;
    }
    next(error);
  }
});

// Run the audit again and send the report as a PDF file.
router.post('/audit/pdf', async (req, res, next) => {
  const rawUrl = (req.body.url || '').toString().trim();

  try {
    const report = await runAudit(rawUrl);
    const pdf = await buildPdf(report);
    const fileName = `seo-audit-${report.host.replace(/[^a-z0-9.-]/gi, '_')}.pdf`;

    res.set({
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${fileName}"`,
      'content-length': pdf.length,
    });
    res.send(pdf);
  } catch (error) {
    if (error instanceof AuditError) {
      renderHome(req, res, 400, { error: error.message, url: rawUrl });
      return;
    }
    next(error);
  }
});

module.exports = router;
