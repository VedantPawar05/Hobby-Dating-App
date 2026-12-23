import axios from 'axios';
import { resolveApiBaseUrl } from '../utils/apiConfig.js';

const API_BASE_URL = resolveApiBaseUrl();
const SAFE_RETRY_METHODS = new Set(['get', 'head']);
const TRANSIENT_GATEWAY_STATUSES = new Set([502, 503, 504]);

let warmUpPromise = null;
let lastWarmUpAt = 0;
const WARM_UP_COOLDOWN_MS = 60 * 1000;

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Sends HTTP-only cookies across requests
});

/**
 * Triggers a non-blocking /health check to wake sleeping backend instances
 * (e.g. Render free tier) before the user submits login, signup, or callback forms.
 */
export function warmUpBackend() {
  if (typeof window === 'undefined') return Promise.resolve(null);
  const now = Date.now();
  if (warmUpPromise) return warmUpPromise;
  if (now - lastWarmUpAt < WARM_UP_COOLDOWN_MS) return Promise.resolve(null);

  lastWarmUpAt = now;
  warmUpPromise = api
    .get('/health', { timeout: 45000, _skipRetry: true })
    .catch(() => null)
    .finally(() => {
      warmUpPromise = null;
    });

  return warmUpPromise;
}

// Request interceptor to attach JWT token if present in localStorage
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to retry transient GET cold-starts, format errors, and handle auth expiration
api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const config = error?.config;
    const method = String(config?.method || '').toLowerCase();
    const status = error.response?.status;
    const isTransientFailure =
      !error.response || TRANSIENT_GATEWAY_STATUSES.has(status);

    if (
      config &&
      !config._retried &&
      !config._skipRetry &&
      SAFE_RETRY_METHODS.has(method) &&
      isTransientFailure
    ) {
      config._retried = true;
      await new Promise((resolve) => setTimeout(resolve, 1200));
      return api.request(config);
    }

    const isNetworkError = !error.response;
    const isTimeout = error.code === 'ECONNABORTED';
    const errorResponse = error.response?.data
      ? {
          ...error.response.data,
          status,
        }
      : {
          success: false,
          status: status || 0,
          isNetworkError,
          isTimeout,
          code: error.code || 'ERR_NETWORK',
          message: isTimeout
            ? 'The server took too long to respond (it may be waking up). Please try again in a moment.'
            : 'Unable to reach the server. Please check your connection or verify the backend service is running, then try again.',
        };

    if (status === 401 && typeof window !== 'undefined') {
      // Clear client storage if unauthorized
      localStorage.removeItem('token');
      localStorage.removeItem('user');

      const requestUrl = String(error.config?.url || '');
      if (!/\/auth\/(login|register|forgot-password|reset-password|verify-email)/i.test(requestUrl)) {
        window.dispatchEvent(new CustomEvent('vibemeet:unauthorized'));
      }

      if (
        Array.isArray(errorResponse?.errors) &&
        errorResponse.errors.some((entry) => entry?.code === 'ADMIN_SESSION_EXPIRED')
      ) {
        window.dispatchEvent(new CustomEvent('vibemeet:admin-session-expired'));
      }
    }

    return Promise.reject(errorResponse);
  }
);

export default api;
