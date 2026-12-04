const mongoose = require('mongoose');

/** Uploaded images stored inside MongoDB (used when Vercel Blob is not set up). */
const assetSchema = new mongoose.Schema(
  {
    filename: { type: String, default: '' },
    contentType: { type: String, required: true },
    size: { type: Number, default: 0 },
    data: { type: Buffer, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Asset || mongoose.model('Asset', assetSchema);
