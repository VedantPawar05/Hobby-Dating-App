const TECHNICAL_ERROR_PATTERN =
  /(TypeError|ReferenceError|SyntaxError|AxiosError|ECONNREFUSED|ERR_NETWORK|ETIMEDOUT|status code \d{3}|\bat\s+\S+\s*\(|stack)/i;

/**
 * Extracts a safe, user-friendly error message from API or runtime errors.
 */
export function getFriendlyErrorMessage(
  err,
  fallback = 'Something went wrong. Please try again in a moment.'
) {
  if (!err) return fallback;
  const raw =
    typeof err === 'string'
      ? err
      : err?.errors?.[0]?.message || err?.message || '';
  const text = String(raw || '').trim();
  if (!text || TECHNICAL_ERROR_PATTERN.test(text) || text.length > 220) {
    return fallback;
  }
  return text;
}
