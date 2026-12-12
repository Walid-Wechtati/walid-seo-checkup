const express = require('express');

const { CHECKS, CHECK_GROUPS } = require('../services/checks');
const { runAudit } = require('../services/audit');
const { buildPdf } = require('../services/pdf');
const { AuditError } = require('../services/fetcher');
const { AUTHOR, TOOL, referenceId } = require('../config/site');

const router = express.Router();

function renderHome(req, res, status, extra = {}) {
  res.status(status).render('index', {
    title: 'SEO Audit Dashboard',
    groups: CHECK_GROUPS,
    checks: CHECKS,
    error: null,
    url: '',
    ...extra,
  });
}

// Home page: the URL form.
router.get('/', (req, res) => renderHome(req, res, 200));

// Run the audit and show the report.
router.post('/audit', async (req, res, next) => {
  const rawUrl = (req.body.url || '').toString().trim();

  try {
    const report = await runAudit(rawUrl);
    res.render('report', {
      title: `${report.host} SEO audit`,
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
      renderHome(req, res, 400, { error: error.message, url: rawUrl });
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
