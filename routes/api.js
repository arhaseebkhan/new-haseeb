const crypto = require('crypto');
const path = require('path');
const express = require('express');
const multer = require('multer');
const mongoose = require('mongoose');

const Project = require('../models/Project');
const Inquiry = require('../models/Inquiry');
const Asset = require('../models/Asset');
const { getContent, saveContent } = require('../lib/content');
const auth = require('../middleware/auth');

const router = express.Router();
const { requireAdmin } = auth;

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const isId = (id) => mongoose.Types.ObjectId.isValid(id);

/* ---------------------------------------------------------------- Admin */

router.post('/admin/login', auth.loginLimiter, wrap(async (req, res) => {
  if (!(await auth.checkPassword(req.body && req.body.password))) {
    return res.status(401).json({ success: false, message: 'Incorrect password' });
  }
  return res.json({ success: true, token: await auth.issueToken() });
}));

router.get('/admin/verify', wrap(async (req, res) => {
  const ok = await auth.isValidToken(auth.readToken(req));
  if (!ok) return res.status(401).json({ success: false });
  return res.json({
    success: true,
    passwordSource: await auth.passwordSource(),
    uploads: process.env.BLOB_READ_WRITE_TOKEN ? 'blob' : 'database',
  });
}));

router.post('/admin/password', requireAdmin, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!(await auth.checkPassword(currentPassword))) {
    return res.status(400).json({ success: false, message: 'Current password is incorrect' });
  }
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
  }
  await auth.setPassword(newPassword);
  return res.json({ success: true, token: await auth.issueToken() });
}));

router.get('/admin/stats', requireAdmin, wrap(async (req, res) => {
  const [projects, inquiries, newInquiries] = await Promise.all([
    Project.countDocuments(),
    Inquiry.countDocuments(),
    Inquiry.countDocuments({ status: 'new' }),
  ]);
  return res.json({ success: true, data: { projects, inquiries, newInquiries } });
}));

/* -------------------------------------------------------------- Content */

router.get('/content', wrap(async (req, res) => {
  const content = await getContent();
  res.set('Cache-Control', 'no-store');
  return res.json({ success: true, ...content });
}));

router.put('/content', requireAdmin, wrap(async (req, res) => {
  const content = await saveContent(req.body && req.body.data);
  return res.json({ success: true, ...content });
}));

/* ------------------------------------------------------------- Projects */

const PROJECT_FIELDS = [
  'title', 'category', 'client', 'location', 'year', 'status', 'area',
  'desc', 'details', 'image', 'gallery', 'featured', 'published', 'order',
];

function pickProject(body = {}) {
  const out = {};
  for (const f of PROJECT_FIELDS) if (body[f] !== undefined) out[f] = body[f];
  if (out.gallery !== undefined) {
    out.gallery = (Array.isArray(out.gallery) ? out.gallery : [])
      .map((g) => String(g || '').trim())
      .filter(Boolean)
      .slice(0, 40);
  }
  if (out.featured !== undefined) out.featured = out.featured === true || out.featured === 'true';
  if (out.published !== undefined) out.published = out.published === true || out.published === 'true';
  if (out.order !== undefined) out.order = Number(out.order) || 0;
  return out;
}

const validationError = (res, err) =>
  res.status(400).json({
    success: false,
    message: Object.values(err.errors || {}).map((e) => e.message).join(', ') || err.message,
  });

router.get('/projects', wrap(async (req, res) => {
  const isAdmin = await auth.isValidToken(auth.readToken(req));
  const filter = isAdmin && req.query.all === '1' ? {} : { published: { $ne: false } };
  const projects = await Project.find(filter).sort({ order: 1, createdAt: -1 }).lean();
  res.set('Cache-Control', 'no-store');
  return res.json({ success: true, count: projects.length, data: projects });
}));

router.get('/projects/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Project not found' });
  const project = await Project.findById(req.params.id).lean();
  if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
  return res.json({ success: true, data: project });
}));

router.post('/projects', requireAdmin, wrap(async (req, res) => {
  try {
    const data = pickProject(req.body);
    if (data.order === undefined) {
      const last = await Project.findOne().sort({ order: -1 }).lean();
      data.order = last ? (last.order || 0) + 1 : 1;
    }
    const project = await Project.create(data);
    return res.status(201).json({ success: true, data: project });
  } catch (err) {
    if (err.name === 'ValidationError') return validationError(res, err);
    throw err;
  }
}));

router.put('/projects/reorder', requireAdmin, wrap(async (req, res) => {
  const ids = Array.isArray(req.body && req.body.ids) ? req.body.ids.filter(isId) : [];
  await Promise.all(ids.map((id, i) => Project.updateOne({ _id: id }, { $set: { order: i + 1 } })));
  return res.json({ success: true });
}));

router.put('/projects/:id', requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Project not found' });
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { $set: pickProject(req.body) }, {
      new: true,
      runValidators: true,
    });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    return res.json({ success: true, data: project });
  } catch (err) {
    if (err.name === 'ValidationError') return validationError(res, err);
    throw err;
  }
}));

router.delete('/projects/:id', requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Project not found' });
  await Project.findByIdAndDelete(req.params.id);
  return res.json({ success: true });
}));

/* ------------------------------------------------------------ Inquiries */

router.post('/inquiries', wrap(async (req, res) => {
  const body = req.body || {};
  // Hidden "website" field: real visitors leave it empty, bots fill it in.
  if (body.website) return res.status(201).json({ success: true });
  try {
    const inquiry = await Inquiry.create({
      name: body.name,
      email: body.email,
      phone: body.phone,
      typology: body.typology,
      message: body.message,
    });
    return res.status(201).json({ success: true, data: { _id: inquiry._id } });
  } catch (err) {
    if (err.name === 'ValidationError') return validationError(res, err);
    throw err;
  }
}));

router.get('/inquiries', requireAdmin, wrap(async (req, res) => {
  const inquiries = await Inquiry.find().sort({ createdAt: -1 }).lean();
  return res.json({ success: true, count: inquiries.length, data: inquiries });
}));

router.put('/inquiries/:id', requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Inquiry not found' });
  const update = {};
  if (req.body.status !== undefined) update.status = req.body.status;
  if (req.body.notes !== undefined) update.notes = req.body.notes;
  try {
    const inquiry = await Inquiry.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true });
    if (!inquiry) return res.status(404).json({ success: false, message: 'Inquiry not found' });
    return res.json({ success: true, data: inquiry });
  } catch (err) {
    if (err.name === 'ValidationError') return validationError(res, err);
    throw err;
  }
}));

router.delete('/inquiries/:id', requireAdmin, wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).json({ success: false, message: 'Inquiry not found' });
  await Inquiry.findByIdAndDelete(req.params.id);
  return res.json({ success: true });
}));

/* -------------------------------------------------------------- Uploads */

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    ALLOWED_TYPES.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only image files are allowed')),
});

router.post('/uploads', requireAdmin, (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    try {
      if (err) return res.status(400).json({ success: false, message: err.message });
      if (!req.file) return res.status(400).json({ success: false, message: 'No file received' });

      const ext = path.extname(req.file.originalname || '').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.jpg';
      const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;

      if (process.env.BLOB_READ_WRITE_TOKEN) {
        const { put } = require('@vercel/blob');
        const blob = await put(`uploads/${name}`, req.file.buffer, {
          access: 'public',
          contentType: req.file.mimetype,
        });
        return res.status(201).json({ success: true, url: blob.url });
      }

      const asset = await Asset.create({
        filename: name,
        contentType: req.file.mimetype,
        size: req.file.size,
        data: req.file.buffer,
      });
      return res.status(201).json({ success: true, url: `/api/assets/${asset._id}` });
    } catch (e) {
      return next(e);
    }
  });
});

router.get('/assets/:id', wrap(async (req, res) => {
  if (!isId(req.params.id)) return res.status(404).end();
  const asset = await Asset.findById(req.params.id).lean();
  if (!asset) return res.status(404).end();
  res.set('Content-Type', asset.contentType);
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('X-Content-Type-Options', 'nosniff');
  if (asset.contentType === 'image/svg+xml') res.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  const data = asset.data && asset.data.buffer ? Buffer.from(asset.data.buffer) : asset.data;
  return res.send(data);
}));

module.exports = router;
