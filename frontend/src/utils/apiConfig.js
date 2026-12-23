const LOOPBACK_URL_REGEX = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;
const LOCALHOST_HOST_REGEX = /^(localhost|127\.0\.0\.1|\[::1\])$/i;

/**
 * Normalizes a backend API URL to always end with `/api` and no trailing slash.
 * Preserves relative `/api` paths cleanly.
 */
export function normalizeApiBaseUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed === '/api' || /\/api$/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed}/api`;
}

/**
 * Resolves the API base URL safely across local development and deployed environments.
 * - Uses NEXT_PUBLIC_API_URL when configured.
 * - Prevents non-local browser sessions (e.g. vibemeet.cv) from ever calling localhost if
 *   NEXT_PUBLIC_API_URL is omitted or misconfigured, falling back to same-origin `/api`.
 * - Falls back to `/api` (handled by Next.js rewrites) or localhost in server/dev contexts.
 */
export function resolveApiBaseUrl() {
  const configured = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);

  if (typeof window !== 'undefined') {
    const isBrowserLocal = LOCALHOST_HOST_REGEX.test(window.location.hostname);

    if (configured) {
      if (!isBrowserLocal && LOOPBACK_URL_REGEX.test(configured)) {
        return '/api';
      }
      return configured;
    }

    return '/api';
  }

  return configured || 'http://localhost:5000/api';
}

/**
 * Resolves the Socket.io server origin corresponding to the active API configuration.
 */
export function resolveSocketUrl() {
  const apiBase = resolveApiBaseUrl();
  if (apiBase === '/api' && typeof window !== 'undefined') {
    return window.location.origin;
  }
  return apiBase.replace(/\/+$/, '').replace(/\/api$/i, '');
}
