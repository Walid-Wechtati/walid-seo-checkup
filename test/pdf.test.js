const test = require('node:test');
const assert = require('node:assert/strict');

const { buildPdf } = require('../src/services/pdf');
const { CHECKS, CHECK_GROUPS } = require('../src/services/checks');

function fakeReport() {
  return {
    url: 'https://example.com/',
    finalUrl: 'https://example.com/',
    host: 'example.com',
    statusCode: 200,
    redirects: [],
    responseTimeMs: 320,
    bytes: 64000,
    wordCount: 420,
    externalLinks: 3,
    linksChecked: 7,
    sitemapUrlCount: 12,
    score: 78,
    grade: { label: 'Good', tone: 'indigo' },
    counts: { pass: 20, warn: 6, fail: 4 },
    groups: CHECK_GROUPS,
    results: CHECKS.map((check) => ({
      id: check.id,
      group: check.group,
      label: check.label,
      weight: check.weight,
      status: 'pass',
      message: 'Everything looks fine on this point.',
    })),
    checkedAt: new Date('2026-01-01T10:00:00Z'),
  };
}

test('buildPdf returns a PDF file', async () => {
  const pdf = await buildPdf(fakeReport());

  assert.ok(Buffer.isBuffer(pdf));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 5000, `the PDF is too small: ${pdf.length} bytes`);
});

test('buildPdf handles a report with a long redirect chain and many warnings', async () => {
  const report = fakeReport();
  report.redirects = [
    { from: 'http://example.com/', to: 'https://example.com/', status: 301 },
    { from: 'https://example.com/', to: 'https://www.example.com/', status: 301 },
  ];
  report.results = report.results.map((item) => ({ ...item, status: 'warn' }));

  const pdf = await buildPdf(report);

  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});
