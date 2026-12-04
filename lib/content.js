const SiteContent = require('../models/SiteContent');
const defaults = require('./defaultContent');

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Stored values win; objects are merged so newly added default fields still appear. */
function merge(base, stored) {
  if (stored === undefined) return clone(base);
  if (isPlainObject(base) && isPlainObject(stored)) {
    const out = {};
    for (const key of new Set([...Object.keys(base), ...Object.keys(stored)])) {
      out[key] = merge(base[key], stored[key]);
    }
    return out;
  }
  return clone(stored);
}

function clone(v) {
  return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
}

/** Removes anything MongoDB can't store safely and trims very long strings. */
function clean(value, depth = 0) {
  if (depth > 12) return undefined;
  if (Array.isArray(value)) return value.slice(0, 200).map((v) => clean(v, depth + 1)).filter((v) => v !== undefined);
  if (isPlainObject(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (!k || k.startsWith('$') || k.includes('.')) continue;
      const c = clean(v, depth + 1);
      if (c !== undefined) out[k] = c;
    }
    return out;
  }
  if (typeof value === 'string') return value.slice(0, 20000);
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return value;
  return undefined;
}

async function getContent() {
  let doc = await SiteContent.findOne({ key: 'main' }).lean();
  if (!doc) {
    try {
      doc = (await SiteContent.create({ key: 'main', data: clone(defaults) })).toObject();
    } catch (err) {
      // Another request may have created it at the same moment.
      doc = await SiteContent.findOne({ key: 'main' }).lean();
    }
  }
  return { data: merge(defaults, doc ? doc.data : {}), updatedAt: doc ? doc.updatedAt : null };
}

async function saveContent(data) {
  if (!isPlainObject(data)) throw Object.assign(new Error('Content must be an object'), { status: 400 });
  const cleaned = clean(data);
  if (JSON.stringify(cleaned).length > 2_000_000) {
    throw Object.assign(new Error('Content is too large'), { status: 413 });
  }
  const doc = await SiteContent.findOneAndUpdate(
    { key: 'main' },
    { $set: { data: cleaned } },
    { new: true, upsert: true }
  ).lean();
  return { data: merge(defaults, doc.data), updatedAt: doc.updatedAt };
}

module.exports = { getContent, saveContent, defaults };
