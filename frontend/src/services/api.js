import axios from 'axios';

function normalizeApiBaseUrl(rawUrl) {
  const cleaned = (rawUrl || 'http://localhost:5000/api').trim().replace(/\/+$/, '');
  return /\/api$/i.test(cleaned) ? cleaned : `${cleaned}/api`;
}

const API_BASE_URL = normalizeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Sends HTTP-only cookies across requests
});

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

// Response interceptor to format errors and handle authorization expiration
api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response?.status;
    const isNetworkError = !error.response;
    const errorResponse = error.response?.data
      ? {
          ...error.response.data,
          status,
        }
      : {
          success: false,
          status: 0,
          isNetworkError,
          code: error.code || 'ERR_NETWORK',
          message:
            error.code === 'ECONNABORTED'
              ? 'Server request timed out. Please try again in a moment.'
              : 'Unable to reach the server. Please check your connection or try again in a moment.',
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
