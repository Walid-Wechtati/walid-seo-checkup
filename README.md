# Walid SEO Checkup

**Walid SEO Checkup** is a free page SEO checker by **Walid Ouechtati**. It checks the SEO health of any page. You enter a URL, the tool reads the page, and it gives you a score out of 100 with a list of clear fixes.

Built as a portfolio project by **Walid Ouechtati**, full-stack web developer.

**Live demo:** **[seo-audit-dashboard-7tuq.onrender.com](https://seo-audit-dashboard-7tuq.onrender.com)**

> The demo runs on Render's free plan. It sleeps after 15 minutes without traffic, so the first load can take up to a minute.

## Screenshots

Home page:

![Home page](docs/screenshots/home.png)

Report page:

![Report page](docs/screenshots/report.png)

## Why this project

Webmasters and shop owners need to know why a page ranks low. Most free tools are heavy or full of ads. This tool gives a short, honest report on the points that matter most: meta tags, heading structure, images, links, indexing and speed hints.

## What it checks

29 scored checks in 6 groups, plus 1 informational check:

| Group | Checks |
| --- | --- |
| Meta tags | Title length, meta description, mobile viewport, `lang` attribute |
| Content structure | One H1, heading order, image alt text, word count |
| Technical and indexing | HTTP status, redirect chain, canonical link, favicon, charset, robots.txt, sitemap.xml |
| Links health | Internal links return a valid status, external link count, generic anchor text |
| Media and performance | HTTPS, server response time, HTML size, WebP / AVIF images, image size and lazy loading |
| AI and social | Open Graph tags, Twitter / X card tags, `noindex` check, JSON-LD, AI bot access, keyword consistency |

Each scored check has a weight. The weights add up to 100.

**Core Web Vitals (LCP, CLS, INP)** are listed in the report but not scored. Real field values need a browser or the PageSpeed Insights API, so the tool does not make up a number.

## Stack

- **Node.js** and **Express** for the server
- **EJS** for server-side templates
- **Tailwind CSS** for styling
- **pdfkit** for the PDF report
- No database: one request in, one report out
- Deployed on **Render** (free plan) with a `render.yaml` blueprint

## Project structure

```
.
├── server.js                 # Entry point, starts the server
├── src/
│   ├── app.js                # Express setup, middleware, error pages
│   ├── config/
│   │   └── site.js           # Tool name, author links and text for the page and PDF
│   ├── routes/
│   │   └── index.js          # GET /, POST /audit, /robots.txt, /sitemap.xml
│   ├── services/
│   │   ├── audit.js          # Audit engine
│   │   ├── checks/
│   │   │   └── index.js      # Check list, groups and weights
│   │   ├── fetcher.js        # Fetch the page and follow redirects
│   │   ├── links.js          # Internal link checker
│   │   ├── pdf.js            # PDF report
│   │   └── site.js           # Read robots.txt and sitemap.xml
│   ├── styles/
│   │   └── tailwind.css      # Tailwind source
│   └── views/
│       ├── index.ejs         # Home page and URL form
│       ├── report.ejs        # Audit report page
│       ├── error.ejs         # Error page
│       └── partials/         # Shared head, top bar and footer
├── public/
│   └── css/                  # Built Tailwind CSS (committed for deploy)
├── .env.example
└── package.json
```

## Run it locally

Requirements: Node.js 20 or newer.

```bash
npm install
cp .env.example .env
npm run build:css
npm start
```

Open <http://localhost:3000>.

Run the tests (49 tests, Node.js built-in test runner):

```bash
npm test
```

For development, run the CSS watcher in a second terminal:

```bash
npm run watch:css
npm run dev
```

## Deploy on Render

Render free plan is enough. The file `render.yaml` holds the settings.

**1. Put the code on GitHub**

```bash
git checkout -b main
git add -A
git commit -m "Walid SEO Checkup: 30 checks, PDF report, 49 tests"
git remote add origin https://github.com/WalidOuechtati/walid-seo-checkup.git
git push -u origin main
```

**2. Create the service on Render**

- Sign up at <https://render.com> with your GitHub account.
- Click **New** then **Blueprint**.
- Choose the `walid-seo-checkup` repository. Render reads `render.yaml`.
- Click **Apply**. The free plan and the Frankfurt region are already set.

If Blueprint does not work, use **New** then **Web Service** with these values:

| Field | Value |
| --- | --- |
| Runtime | Node |
| Build command | `npm install && npm run build:css` |
| Start command | `npm start` |
| Instance type | Free |

You do not need to add environment variables. The app uses the defaults in `.env.example`. Render sets `PORT` itself, so do not set it.

**3. Wait for the build**

The first build takes about 2 minutes. When the log says `Walid SEO Checkup is running`, the URL is ready, for example `https://seo-audit-dashboard.onrender.com`.

**4. Test the live site**

- Open the URL. The home page must load with the neon style.
- Run an audit on `nodejs.org`. The score must appear.
- Click **Download PDF**. A PDF file must download.

**5. Add the link to your CV**

Copy the Render URL and replace the line at the top of this file.

**Free plan limits**

- The service sleeps after 15 minutes without traffic. The next visit needs about 50 seconds to wake it.
- Open the link once before a job interview, so the first click is fast.
- 512 MB memory. This is enough for one audit at a time.

## Configuration

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Server port |
| `SITE_URL` | `https://seo-audit-dashboard-7tuq.onrender.com` | Public address used in the canonical link, the sitemap and `robots.txt` |
| `FETCH_TIMEOUT_MS` | `10000` | Timeout for one page request |
| `MAX_LINKS_TO_CHECK` | `20` | Maximum internal links checked per audit |
| `MAX_REDIRECTS` | `5` | Maximum redirects the audit follows |
| `ALLOW_PRIVATE_HOSTS` | `false` | Allow local and private addresses (useful for local tests only) |

## Roadmap

- [x] **Step 1** Project structure, home page with the URL form, README
- [x] **Step 2** Audit engine: fetch the page, parse the HTML, run the 30 checks
- [x] **Step 3** Report page: score circle, grouped results, pass / warn / fail states
- [x] **Step 4** Internal link checker with a time limit
- [x] **Step 5** PDF export of the report
- [x] **Step 6** Tests for the 30 checks, the score engine, the PDF and URL validation
- [x] **Step 7** Deploy on Render with a `render.yaml` blueprint

## Status

Steps 1 to 7 are done. The form runs a real audit and shows a dark neon report: score out of 100, grouped results and a message for each check. The report page also has a **Download PDF** button.

The audit also reads `robots.txt` and the sitemap, follows the redirect chain and checks how `robots.txt` treats AI crawlers (GPTBot, Google-Extended, CCBot and others).

Safety limits: private hosts are blocked, a page request stops after 10 seconds, the HTML must be under 2 MB, and the tool checks at most 20 internal links.

## License

MIT

## Notes

- The audit runs on the server. No API key is needed.
- `robots.txt` and the sitemap are read from the site's own origin.
- The tool does not store reports. Nothing is saved between requests.
