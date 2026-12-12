import { AuthService } from '../services/auth.service.js';
import { ApiResponse } from '../utils/api-response.js';
import { getAuthCookieOptions, getClearCookieOptions } from '../utils/token.js';

export class AuthController {
  /**
   * Handles user registration.
   */
  static async register(req, res, next) {
    try {
      const { user, token } = await AuthService.register(req.body);

      res.cookie('access_token', token, getAuthCookieOptions());

      return ApiResponse.success(res, {
        statusCode: 201,
        message: 'User registered successfully',
        data: {
          user,
          token,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles user login. If administrator has 2FA enabled, returns a short-lived challenge token
   * without setting session cookies until 2FA verification completes.
   */
  static async login(req, res, next) {
    try {
      const result = await AuthService.login(req.body);

      if (result.requiresTwoFactor) {
        return ApiResponse.success(res, {
          statusCode: 200,
          message: 'Two-factor authentication required',
          data: {
            requiresTwoFactor: true,
            challengeToken: result.challengeToken,
            twoFactorMethods: result.twoFactorMethods,
          },
        });
      }

      res.cookie('access_token', result.token, getAuthCookieOptions());

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Login successful',
        data: {
          user: result.user,
          token: result.token,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Verifies administrator TOTP or recovery code and grants a full admin session.
   */
  static async verifyAdminTwoFactorLogin(req, res, next) {
    try {
      const result = await AuthService.verifyAdminTwoFactorLogin(req.body);

      res.cookie('access_token', result.token, getAuthCookieOptions());

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Two-factor authentication verified successfully',
        data: {
          user: result.user,
          token: result.token,
          twoFactorVerified: result.twoFactorVerified,
          recoveryCodesRemaining: result.recoveryCodesRemaining,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles user logout by clearing the authentication cookie, revoking active JWT version,
   * and disconnecting live authenticated Socket.io connections.
   */
  static async logout(req, res, next) {
    try {
      await AuthService.logout(req.user?._id || null);
      res.clearCookie('access_token', getClearCookieOptions());

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Retrieves authenticated user details.
   */
  static async getMe(req, res, next) {
    try {
      const user = await AuthService.getCurrentUser(req.user._id);

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Current user retrieved successfully',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Changes the authenticated user's password and revokes prior JWT sessions.
   */
  static async changePassword(req, res, next) {
    try {
      const user = await AuthService.changePassword(req.user._id, req.body);
      res.clearCookie('access_token', getClearCookieOptions());

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Password updated successfully. Please log in again.',
        data: { user },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Initiates a password reset email without disclosing account existence.
   */
  static async forgotPassword(req, res, next) {
    try {
      const result = await AuthService.forgotPassword(req.body);

      return ApiResponse.success(res, {
        statusCode: 200,
        message: result.message,
        data: { sent: result.sent },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Resets user password using a valid reset token and invalidates prior JWTs/cookies/sockets.
   */
  static async resetPassword(req, res, next) {
    try {
      const result = await AuthService.resetPassword(req.body);
      res.clearCookie('access_token', getClearCookieOptions());

      return ApiResponse.success(res, {
        statusCode: 200,
        message: result.message,
        data: { reset: result.reset },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Verifies email ownership using a single-use verification token.
   */
  static async verifyEmail(req, res, next) {
    try {
      const result = await AuthService.verifyEmail(req.body);

      return ApiResponse.success(res, {
        statusCode: 200,
        message: 'Email verified successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Re-sends email verification link for unverified accounts.
   */
  static async resendVerification(req, res, next) {
    try {
      const result = await AuthService.resendVerificationEmail({
        userId: req.user?._id || null,
        email: req.body?.email || null,
      });

      return ApiResponse.success(res, {
        statusCode: 200,
        message: result.message,
        data: { sent: result.sent },
      });
    } catch (error) {
      next(error);
    }
  }
}

export default AuthController;
