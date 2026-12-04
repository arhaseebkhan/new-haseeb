const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Project title is required'], trim: true, maxlength: 200 },
    category: { type: String, trim: true, default: 'Residential', maxlength: 60 },
    client: { type: String, trim: true, default: '' },
    location: { type: String, trim: true, default: '' },
    year: { type: String, trim: true, default: () => new Date().getFullYear().toString() },
    status: { type: String, trim: true, default: 'Completed' },
    area: { type: String, trim: true, default: '' },
    desc: { type: String, trim: true, default: '' },
    details: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    gallery: { type: [String], default: [] },
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

projectSchema.index({ order: 1, createdAt: -1 });

module.exports = mongoose.models.Project || mongoose.model('Project', projectSchema);
