import { env } from '../config/env.js';

const LOCALHOST_ORIGIN_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * Parses configured CLIENT_URL origins into normalized origin strings.
 * @param {string} [rawClientUrl=env.CLIENT_URL]
 * @returns {string[]}
 */
export function getAllowedOrigins(rawClientUrl = env.CLIENT_URL) {
  return String(rawClientUrl || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

/**
 * Builds a consistent CORS origin validator shared across Express HTTP and Socket.io.
 * - Production: strictly enforces configured CLIENT_URL origins (no wildcards).
 * - Test: strictly matches configured CLIENT_URL origins (or '*' if explicitly configured).
 * - Development: allows configured origins plus any localhost / 127.0.0.1 dev port.
 */
export function createCorsOriginValidator() {
  const allowedOrigins = getAllowedOrigins();

  return function validateCorsOrigin(origin, callback) {
    // Allow requests without an Origin header (curl, server-to-server, health probes)
    if (!origin) {
      return callback(null, true);
    }

    const normalizedOrigin = origin.trim().replace(/\/+$/, '');
    const isWildcardAllowed = env.NODE_ENV !== 'production' && allowedOrigins.includes('*');
    const isDevelopmentLoopback =
      env.NODE_ENV === 'development' && LOCALHOST_ORIGIN_REGEX.test(normalizedOrigin);

    if (
      allowedOrigins.includes(normalizedOrigin) ||
      isWildcardAllowed ||
      isDevelopmentLoopback
    ) {
      return callback(null, true);
    }

    const corsError = new Error(`Origin ${origin} is not allowed by CORS`);
    corsError.statusCode = 403;
    return callback(corsError);
  };
}

export default createCorsOriginValidator;
