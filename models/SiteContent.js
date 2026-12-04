const mongoose = require('mongoose');

/**
 * One document holds every editable piece of text, image and setting on
 * the public site (hero, about, services, process, publications, contact,
 * footer, SEO, colours...). The admin panel loads it, edits it and saves
 * it back. Projects and inquiries live in their own collections.
 */
const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'main', unique: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true, minimize: false }
);

module.exports = mongoose.models.SiteContent || mongoose.model('SiteContent', siteContentSchema);
