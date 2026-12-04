const mongoose = require('mongoose');

/**
 * Connects to MongoDB once and reuses the connection.
 *
 * On Vercel each request can start a fresh function instance, so the
 * connection promise is cached on the global object and shared.
 *
 * Locally, if no MONGODB_URI is set (or USE_DUMMY_DB=true), a temporary
 * in-memory database is started so the site can run without setup.
 * That fallback never runs on Vercel or in production: there a missing
 * or broken MONGODB_URI is reported as an error instead of silently
 * showing an empty site.
 */
const cache = global.__mongoCache || (global.__mongoCache = { conn: null, promise: null });

const isServerless = !!process.env.VERCEL;
const isProduction = process.env.NODE_ENV === 'production' || isServerless;

async function startMemoryServer() {
  const { MongoMemoryServer } = require('mongodb-memory-server');
  const mongod = await MongoMemoryServer.create();
  console.log('[MongoDB] Using a temporary in-memory database (data is lost on restart).');
  return mongod.getUri();
}

async function resolveUri() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (uri && process.env.USE_DUMMY_DB !== 'true') return uri;
  if (isProduction) {
    throw new Error('MONGODB_URI is not set. Add it in your hosting environment variables.');
  }
  return startMemoryServer();
}

const connectDB = async () => {
  if (cache.conn) return cache.conn;

  if (!cache.promise) {
    mongoose.set('strictQuery', true);
    cache.promise = (async () => {
      const uri = await resolveUri();
      const conn = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: 5,
      });
      console.log(`[MongoDB] Connected to ${conn.connection.host}`);
      return conn;
    })().catch((err) => {
      cache.promise = null; // allow the next request to retry
      throw err;
    });
  }

  cache.conn = await cache.promise;
  return cache.conn;
};

module.exports = connectDB;
