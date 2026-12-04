const mongoose = require('mongoose');

const inquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Your name is required'], trim: true, maxlength: 120 },
    email: { type: String, required: [true, 'Your email is required'], trim: true, maxlength: 200 },
    phone: { type: String, trim: true, maxlength: 60, default: '' },
    typology: { type: String, trim: true, maxlength: 120, default: '' },
    message: { type: String, required: [true, 'Please describe your project'], trim: true, maxlength: 5000 },
    status: { type: String, enum: ['new', 'contacted', 'scheduled', 'archived'], default: 'new' },
    notes: { type: String, trim: true, maxlength: 5000, default: '' },
  },
  { timestamps: true }
);

module.exports = mongoose.models.Inquiry || mongoose.model('Inquiry', inquirySchema);
