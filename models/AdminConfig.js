const mongoose = require('mongoose');

/** Stores the admin password hash once it has been changed from the panel. */
const adminConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'admin', unique: true },
    passwordHash: { type: String, default: '' },
    salt: { type: String, default: '' },
    secret: { type: String, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.AdminConfig || mongoose.model('AdminConfig', adminConfigSchema);
