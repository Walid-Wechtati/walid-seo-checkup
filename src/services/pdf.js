// Build a PDF file from an audit report.

const PDFDocument = require('pdfkit');

const { AUTHOR, TOOL, referenceId } = require('../config/site');

const STATUS_COLORS = {
  pass: '#059669',
  warn: '#b45309',
  fail: '#e11d48',
};

const INK = '#0f172a';
const MUTED = '#64748b';

function buildPdf(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      bufferPages: true,
      margins: { top: 48, bottom: 48, left: 48, right: 48 },
      info: {
        Title: `SEO audit - ${report.host}`,
        Author: AUTHOR.name,
        Subject: report.finalUrl,
        Keywords: `SEO audit, ${report.host}, ${AUTHOR.email}`,
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const reference = referenceId(report.finalUrl);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;
    const bottom = doc.page.height - doc.page.margins.bottom;

    function ensureSpace(height) {
      if (doc.y + height > bottom) doc.addPage();
    }

    // Header
    doc.font('Helvetica-Bold').fontSize(22).fillColor(INK).text('Walid SEO Checkup Report');
    doc.moveDown(0.2);
    doc.font('Helvetica').fontSize(10).fillColor(MUTED).text(report.finalUrl, { width });
    doc.fontSize(9).text(
      `Checked on ${new Date(report.checkedAt).toISOString().slice(0, 16).replace('T', ' ')} UTC`,
      { width },
    );
    doc.fontSize(9).text(`Reference ${reference}  |  Tool version ${TOOL.version}`, { width });
    doc.moveDown(1);

    // Score block
    doc.font('Helvetica-Bold').fontSize(34).fillColor('#4f46e5').text(`${report.score} / 100`);
    doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(report.grade.label);
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(10).fillColor(MUTED).text(
      `${report.counts.pass} pass  |  ${report.counts.warn} warn  |  ${report.counts.fail} fail`,
      { width },
    );
    doc.moveDown(0.8);

    // Metrics
    const metrics = [
      ['HTTP status', String(report.statusCode)],
      ['Response time', `${report.responseTimeMs} ms`],
      ['HTML size', `${Math.round(report.bytes / 1024)} KB`],
      ['Words', String(report.wordCount)],
      ['Internal links checked', String(report.linksChecked)],
      ['External links', String(report.externalLinks)],
      ['Redirects', String(report.redirects.length)],
      ['Sitemap entries', String(report.sitemapUrlCount)],
    ];

    metrics.forEach(([label, value], index) => {
      if (index % 2 === 0) ensureSpace(16);
      doc.font('Helvetica').fontSize(9).fillColor(MUTED).text(`${label}: `, { continued: true });
      doc.font('Helvetica-Bold').fillColor(INK).text(value);
    });

    // Results per group
    report.groups.forEach((group) => {
      const items = report.results.filter((item) => item.group === group.id);
      if (!items.length) return;

      ensureSpace(60);
      doc.moveDown(1);
      doc.font('Helvetica-Bold').fontSize(12).fillColor(INK).text(group.label.toUpperCase());
      doc.moveDown(0.3);

      items.forEach((item) => {
        ensureSpace(52);
        doc
          .font('Helvetica-Bold')
          .fontSize(9)
          .fillColor(STATUS_COLORS[item.status] || MUTED)
          .text(`${item.status.toUpperCase()}  `, { continued: true });
        doc.font('Helvetica-Bold').fillColor(INK).text(`${item.label}  `, { continued: true });
        doc.font('Helvetica').fillColor(MUTED).text(`(weight ${item.weight})`);
        doc.font('Helvetica').fontSize(9).fillColor('#475569').text(item.message, { width });
        doc.moveDown(0.4);
      });
    });

    // About the tool and how to get in touch.
    ensureSpace(110);
    doc.moveDown(1);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text('ABOUT THIS REPORT');
    doc.moveDown(0.3);
    doc.font('Helvetica').fontSize(9).fillColor('#475569').text(TOOL.about, { width });
    doc.moveDown(0.3);
    doc.text(TOOL.scoreNote, { width });
    doc.moveDown(0.4);
    doc.font('Helvetica-Bold').fillColor(INK).text(TOOL.contactNote, { width });
    doc.font('Helvetica').fillColor(MUTED).text(`Name: ${AUTHOR.name}`, { width });
    doc.text(`Email: ${AUTHOR.email}`, { width });
    doc.text(`GitHub: ${AUTHOR.github}`, { width });
    doc.text(`LinkedIn: ${AUTHOR.linkedin}`, { width });
    doc.text(`Reference: ${reference}  |  Tool version ${TOOL.version}`, { width });

    // Footer on every page
    const range = doc.bufferedPageRange();
    for (let index = range.start; index < range.start + range.count; index += 1) {
      doc.switchToPage(index);
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#94a3b8')
        .text(
          `${AUTHOR.name}  |  ${AUTHOR.email}  |  ${AUTHOR.github}`,
          left,
          doc.page.height - 72,
          { width, align: 'center', lineBreak: false },
        );
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#94a3b8')
        .text(
          `Walid SEO Checkup v${TOOL.version}  |  ${report.host}  |  ${reference}  |  page ${index + 1} of ${range.count}`,
          left,
          doc.page.height - 60,
          { width, align: 'center', lineBreak: false },
        );
    }

    doc.end();
  });
}

module.exports = { buildPdf };
