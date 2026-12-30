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

const DEFAULT_STATUS_MESSAGES = {
  401: 'Your session has expired or you are not authorized. Please log in again.',
  403: 'You do not have permission to perform this action.',
  404: 'The requested resource could not be found.',
  500: 'An unexpected server error occurred. Please try again later.',
  502: 'The backend service is temporarily unavailable (502). Please try again in a moment.',
  503: 'The service is temporarily unavailable (503). Please try again in a moment.',
  504: 'The server gateway timed out (504). Please try again in a moment.',
};

function getHttpErrorType(status) {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 403) return 'FORBIDDEN';
  if (status === 404) return 'NOT_FOUND';
  if (TRANSIENT_GATEWAY_STATUSES.has(status)) return 'BACKEND_UNAVAILABLE';
  if (status >= 500) return 'SERVER_ERROR';
  return 'CLIENT_ERROR';
}

export function classifyApiError(error) {
  if (axios.isCancel(error) || error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError') {
    return {
      success: false,
      status: 0,
      isCanceled: true,
      isNetworkError: false,
      isTimeout: false,
      isBackendUnavailable: false,
      code: 'ERR_CANCELED',
      errorType: 'CANCELED',
      message: 'Request was canceled.',
    };
  }

  const status = error?.response?.status || 0;

  if (error?.response) {
    const data = error.response.data;
    const isObjectBody = data && typeof data === 'object';
    const isBackendUnavailable = TRANSIENT_GATEWAY_STATUSES.has(status);
    const errorType = getHttpErrorType(status);
    const fallbackMessage =
      DEFAULT_STATUS_MESSAGES[status] ||
      (status >= 500
        ? DEFAULT_STATUS_MESSAGES[500]
        : 'The request could not be completed.');

    return {
      ...(isObjectBody ? data : {}),
      success: false,
      status,
      isCanceled: false,
      isNetworkError: false,
      isTimeout: false,
      isBackendUnavailable,
      errorType,
      message: (isObjectBody && data.message) || fallbackMessage,
    };
  }

  const code = error?.code || 'ERR_NETWORK';
  const isTimeout =
    code === 'ECONNABORTED' ||
    code === 'ETIMEDOUT' ||
    /timeout/i.test(String(error?.message || ''));

  if (isTimeout) {
    return {
      success: false,
      status: 0,
      isCanceled: false,
      isNetworkError: true,
      isTimeout: true,
      isBackendUnavailable: false,
      code,
      errorType: 'TIMEOUT',
      message:
        'The server took too long to respond (it may be waking up). Please try again in a moment.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      status: 0,
      isCanceled: false,
      isNetworkError: true,
      isTimeout: false,
      isBackendUnavailable: false,
      code: 'ERR_OFFLINE',
      errorType: 'OFFLINE',
      message: 'You appear to be offline. Please check your internet connection and try again.',
    };
  }

  const isConnectionRefused =
    code === 'ECONNREFUSED' || code === 'ERR_CONNECTION_REFUSED';

  return {
    success: false,
    status: 0,
    isCanceled: false,
    isNetworkError: true,
    isTimeout: false,
    isBackendUnavailable: true,
    code,
    errorType: isConnectionRefused ? 'CONNECTION_REFUSED' : 'NETWORK_OR_CORS_ERROR',
    message:
      'Unable to reach the server. Please check your connection or verify the backend service is running, then try again.',
  };
}

// Response interceptor to retry transient GET cold-starts, format errors, and handle auth expiration
api.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    const isCanceled =
      axios.isCancel(error) || error?.code === 'ERR_CANCELED' || error?.name === 'CanceledError';

    const config = error?.config;
    const method = String(config?.method || '').toLowerCase();
    const status = error?.response?.status;
    const isTransientFailure =
      !isCanceled && (!error?.response || TRANSIENT_GATEWAY_STATUSES.has(status));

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

    const errorResponse = classifyApiError(error);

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
