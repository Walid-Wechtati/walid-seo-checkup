// Contact details and tool facts. One place for the report page, the PDF and the footer.

const AUTHOR = {
  name: 'Walid Ouechtati',
  initials: 'WO',
  email: 'walid.infowork@gmail.com',
  github: 'https://github.com/walid-ouechtati',
  linkedin: 'https://www.linkedin.com/in/ouechtati-walid-5916a3180',
  // Short text for the long LinkedIn address.
  linkedinShort: 'linkedin.com/in/ouechtati-walid',
};

const SITE = {
  name: 'Walid SEO Checkup',
  url: (process.env.SITE_URL || 'https://seo-audit-dashboard-7tuq.onrender.com').replace(/\/$/, ''),
  description:
    'Walid SEO Checkup is a free page SEO checker by Walid Ouechtati. It scans any web page and gives a clear SEO report with a score out of 100, a list of fixes, and a PDF export.',
};

const TOOL = {
  version: '1.0',
  about:
    'Walid SEO Checkup is a tool I built. It scans one web page and gives a score from 0 to 100 with a list of fixes.',
  contactNote: 'Need a full SEO audit or a fix for a problem? Send me an email.',
  scoreNote:
    'Each check has a weight. A pass earns the full weight, a warning earns half, and a fail earns zero. The score is the total earned out of 100. Core Web Vitals need a real browser, so they do not change the score.',
};

// A short reference the client can quote in an email, for example AUD-2026-12-12-7F3A.
function referenceId(url) {
  const source = String(url || '');
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  const date = new Date().toISOString().slice(0, 10);
  return `AUD-${date}-${hash.toString(16).toUpperCase().padStart(4, '0').slice(-4)}`;
}

module.exports = { AUTHOR, SITE, TOOL, referenceId };
