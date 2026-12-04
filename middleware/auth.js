const crypto = require('crypto');
const AdminConfig = require('../models/AdminConfig');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const DEFAULT_PASSWORD = 'haseeb2026';

async function getConfig() {
  let cfg = await AdminConfig.findOne({ key: 'admin' });
  if (!cfg) {
    try {
      cfg = await AdminConfig.create({ key: 'admin', secret: crypto.randomBytes(32).toString('hex') });
    } catch (err) {
      // Created by a parallel request a moment ago.
      cfg = await AdminConfig.findOne({ key: 'admin' });
      if (!cfg) throw err;
    }
  } else if (!cfg.secret) {
    cfg.secret = crypto.randomBytes(32).toString('hex');
    await cfg.save();
  }
  return cfg;
}

async function getSecret() {
  if (process.env.ADMIN_SECRET) return process.env.ADMIN_SECRET;
  const cfg = await getConfig();
  return cfg.secret;
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Where the current password comes from: 'panel', 'env' or 'default'. */
async function passwordSource() {
  const cfg = await getConfig();
  if (cfg.passwordHash) return 'panel';
  if (process.env.ADMIN_PASSWORD) return 'env';
  return 'default';
}

async function checkPassword(password) {
  const cfg = await getConfig();
  if (cfg.passwordHash && cfg.salt) {
    return safeEqual(hashPassword(password, cfg.salt), cfg.passwordHash);
  }
  return safeEqual(password || '', process.env.ADMIN_PASSWORD || DEFAULT_PASSWORD);
}

async function setPassword(newPassword) {
  const cfg = await getConfig();
  cfg.salt = crypto.randomBytes(16).toString('hex');
  cfg.passwordHash = hashPassword(newPassword, cfg.salt);
  // A new secret signs out every other open admin session.
  cfg.secret = crypto.randomBytes(32).toString('hex');
  await cfg.save();
}

async function sign(payload) {
  return crypto.createHmac('sha256', await getSecret()).update(payload).digest('hex');
}

async function issueToken() {
  const expires = String(Date.now() + TOKEN_TTL_MS);
  return `${expires}.${await sign(expires)}`;
}

async function isValidToken(token) {
  if (!token || typeof token !== 'string') return false;
  const [expires, sig] = token.split('.');
  if (!expires || !sig) return false;
  if (!safeEqual(sig, await sign(expires))) return false;
  return Number(expires) > Date.now();
}

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

/** Blocks the request unless it carries a valid admin token. */
const requireAdmin = async (req, res, next) => {
  try {
    if (await isValidToken(readToken(req))) return next();
    return res.status(401).json({ success: false, message: 'Admin login required' });
  } catch (err) {
    return next(err);
  }
};

/** Simple per-instance limit on login attempts. */
const attempts = new Map();
const loginLimiter = (req, res, next) => {
  const ip = (req.headers['x-forwarded-for'] || req.ip || '').toString().split(',')[0].trim();
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = attempts.get(ip) || { count: 0, start: now };
  if (now - entry.start > windowMs) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  attempts.set(ip, entry);
  if (entry.count > 10) {
    return res.status(429).json({ success: false, message: 'Too many attempts. Try again in 15 minutes.' });
  }
  return next();
};

module.exports = {
  checkPassword,
  setPassword,
  passwordSource,
  issueToken,
  isValidToken,
  readToken,
  requireAdmin,
  loginLimiter,
};
