require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');

const connectDB = require('./config/db');
const { ensureSeed } = require('./lib/seed');
const { getContent } = require('./lib/content');
const apiRoutes = require('./routes/api');

const app = express();
const PUBLIC_DIR = path.join(__dirname, 'public');
// Changes on every deploy, so browsers always load the newest CSS/JS.
const ASSET_VERSION = (process.env.VERCEL_GIT_COMMIT_SHA || Date.now().toString(36)).slice(0, 8);

app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '3mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check (does not touch the database)
app.get('/health', (req, res) => res.json({ status: 'OK' }));

// Every API call makes sure the database is connected and seeded first.
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    await ensureSeed();
    next();
  } catch (err) {
    console.error('[MongoDB] Connection error:', err.message);
    res.status(503).json({ success: false, message: 'Database unavailable. Check MONGODB_URI.' });
  }
});
app.use('/api', apiRoutes);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: `API route not found: ${req.originalUrl}` }));

/* ------------------------------------------------------------------
 * Home page: the HTML is filled with the saved SEO title, description,
 * favicon, theme and accent colour before it is sent, so search engines
 * and link previews see the real values.
 * ---------------------------------------------------------------- */
const escapeAttr = (s) =>
  String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let indexTemplate = null;
const readIndex = () => indexTemplate || (indexTemplate = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8'));

async function renderIndex(req, res, next) {
  try {
    let html = readIndex();
    let site = {};
    try {
      await connectDB();
      await ensureSeed();
      site = (await getContent()).data.site || {};
    } catch (err) {
      console.error('[Index] Using defaults:', err.message);
      site = require('./lib/defaultContent').site;
    }
    const accent = /^#[0-9a-fA-F]{3,8}$/.test(site.accent || '') ? site.accent : '#c9a46a';
    const theme = site.theme === 'light' ? 'light' : 'dark';
    html = html
      .replace(/{{seoTitle}}/g, escapeAttr(site.seoTitle || site.name))
      .replace(/{{seoDescription}}/g, escapeAttr(site.seoDescription))
      .replace(/{{ogImage}}/g, escapeAttr(site.ogImage))
      .replace(/{{favicon}}/g, escapeAttr(site.favicon || '/assets/img/favicon.svg'))
      .replace(/{{theme}}/g, theme)
      .replace(/{{accent}}/g, accent)
      .replace(/{{v}}/g, ASSET_VERSION);
    res.set('Cache-Control', 'no-store');
    res.type('html').send(html);
  } catch (err) {
    next(err);
  }
}

app.get(['/', '/index.html'], renderIndex);
let adminTemplate = null;
app.get(['/admin', '/admin/', '/admin.html'], (req, res) => {
  adminTemplate = adminTemplate || fs.readFileSync(path.join(PUBLIC_DIR, 'admin.html'), 'utf8');
  res.set('Cache-Control', 'no-store');
  res.type('html').send(adminTemplate.replace(/{{v}}/g, ASSET_VERSION));
});

app.use(express.static(PUBLIC_DIR, { index: false, maxAge: '1h' }));

// Anything else that isn't a file goes to the home page.
app.get('*', renderIndex);

// Error handler
app.use((err, req, res, next) => {
  console.error('[Error]', err.stack || err);
  res.status(err.status || 500).json({ success: false, message: err.status ? err.message : 'Internal server error' });
});

// Start a normal server locally. On Vercel the exported app is used instead.
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`Site:  http://localhost:${PORT}`);
    console.log(`Admin: http://localhost:${PORT}/admin`);
  });
}

module.exports = app;
