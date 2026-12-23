import api from './api.js';

export const authService = {
  /**
   * Registers a new user.
   */
  async register(userData) {
    return api.post('/auth/register', userData);
  },

  /**
   * Authenticates user with email and password.
   */
  async login(credentials) {
    return api.post('/auth/login', credentials);
  },

  /**
   * Completes administrator two-factor login using TOTP or recovery code.
   */
  async verifyAdminTwoFactorLogin(payload) {
    return api.post('/auth/admin/2fa/verify-login', payload);
  },

  /**
   * Logs out user by clearing server cookies.
   */
  async logout() {
    return api.post('/auth/logout');
  },

  /**
   * Fetches the current authenticated user's details.
   */
  async getCurrentUser(config = {}) {
    return api.get('/auth/me', config);
  },

  /**
   * Updates the authenticated user's password.
   */
  async changePassword(payload) {
    return api.patch('/auth/password', payload);
  },

  /**
   * Requests a password reset link for an account email.
   */
  async forgotPassword(email) {
    return api.post('/auth/forgot-password', { email });
  },

  /**
   * Completes password reset using reset token and new password.
   */
  async resetPassword(payload) {
    return api.post('/auth/reset-password', payload);
  },

  /**
   * Verifies a user's email address using a single-use verification token.
   */
  async verifyEmail(token) {
    return api.post('/auth/verify-email', { token });
  },

  /**
   * Re-sends an email verification link for the authenticated or specified unverified account.
   */
  async resendVerification(email) {
    const trimmedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const payload = trimmedEmail ? { email: trimmedEmail } : {};
    return api.post('/auth/resend-verification', payload);
  },
};

export default authService;
