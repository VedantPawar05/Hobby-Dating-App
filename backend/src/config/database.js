import mongoose from 'mongoose';
import { env } from './env.js';

/**
 * Sanitizes a MongoDB connection URI to mask credentials in log outputs.
 * @param {string} uri - The raw connection string
 * @returns {string} Sanitized connection string safe for logging
 */
export function sanitizeMongoUri(uri) {
  if (!uri) return '';
  return uri.replace(/\/\/(.*?):(.*?)@/, '//$1:******@');
}

/**
 * Returns a human-readable representation of Mongoose connection state.
 * @returns {'connected' | 'connecting' | 'disconnecting' | 'disconnected'}
 */
export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  return states[mongoose.connection.readyState] || 'unknown';
}

let listenersRegistered = false;

function registerConnectionListeners() {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (err) => {
    console.error('[Database] MongoDB connection error:', err.message);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[Database] MongoDB disconnected');
  });

  mongoose.connection.on('reconnected', () => {
    console.log('[Database] MongoDB reconnected');
  });
}

function formatDbDiagnostic(error) {
  const code = error?.code ? ` (${error.code})` : '';
  const name = error?.name || 'Error';
  const msg = error?.message || 'Unknown connection error';
  let hint = '';

  if (/ENOTFOUND|EAI_AGAIN|querySrv/i.test(msg)) {
    hint = ' — DNS/SRV lookup failed; check internet connection and MONGODB_URI host.';
  } else if (/timed out|Server selection timed out/i.test(msg)) {
    hint = ' — Connection timed out; check MongoDB Atlas IP allowlist or local MongoDB service.';
  } else if (/Authentication failed|bad auth/i.test(msg)) {
    hint = ' — Authentication failed; verify MONGODB_URI username and password.';
  }

  return `${name}${code}: ${msg}${hint}`;
}

/**
 * Establishes a connection to MongoDB using Mongoose with bounded retry/backoff
 * for transient startup failures.
 * @param {string} [uri] - Optional MongoDB URI (defaults to env.MONGODB_URI)
 * @param {{ maxAttempts?: number, baseDelayMs?: number }} [options]
 * @returns {Promise<typeof mongoose>}
 */
export async function connectDatabase(uri = env.MONGODB_URI, options = {}) {
  const safeUri = sanitizeMongoUri(uri);
  const maxAttempts = options.maxAttempts ?? (env.NODE_ENV === 'test' ? 1 : 3);
  const baseDelayMs = options.baseDelayMs ?? (env.NODE_ENV === 'test' ? 0 : 1500);

  registerConnectionListeners();

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const connection = await mongoose.connect(uri, {
        serverSelectionTimeoutMS: env.NODE_ENV === 'test' ? 2000 : 10000,
        maxPoolSize: env.NODE_ENV === 'test' ? 5 : 50,
        minPoolSize: env.NODE_ENV === 'test' ? 1 : 5,
        socketTimeoutMS: 45000,
        family: 4,
        autoIndex: env.NODE_ENV !== 'production',
      });

      console.log(`[Database] MongoDB successfully connected to ${safeUri}`);
      return connection;
    } catch (error) {
      lastError = error;
      console.error(
        `[Database] Connection attempt ${attempt}/${maxAttempts} failed (${safeUri}): ${formatDbDiagnostic(error)}`
      );

      if (attempt < maxAttempts) {
        const delayMs = baseDelayMs * Math.pow(2, attempt - 1);
        console.log(`[Database] Retrying MongoDB connection in ${delayMs}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError;
}

/**
 * Closes the active MongoDB connection.
 * @returns {Promise<void>}
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[Database] MongoDB connection closed');
  }
}

