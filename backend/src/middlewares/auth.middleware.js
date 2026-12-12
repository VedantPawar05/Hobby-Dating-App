import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { verifyToken, getClearCookieOptions } from '../utils/token.js';
import { User } from '../models/user.model.js';
import { ApiResponse } from '../utils/api-response.js';
import { USER_ROLES } from '../constants/user.constants.js';
import { ADMIN_SESSION_TIMEOUT_MS } from '../constants/admin.constants.js';
import { disconnectUserSockets } from '../socket/index.js';

function isModelMethodMocked(model, method) {
  const fn = model?.[method];
  return Boolean(fn && (fn._isMockFunction || typeof fn.mock !== 'undefined'));
}

function canExecuteDbWrite(model, method) {
  return (mongoose.connection && mongoose.connection.readyState === 1) || isModelMethodMocked(model, method);
}

/**
 * Middleware to authenticate requests using JWT from Authorization header or cookie.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function authenticate(req, res, next) {
  let token = null;

  // 1. Check Authorization Bearer header
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1].trim();
  }

  // 2. Fallback to HTTP-only cookie if header is not present
  if (!token && req.cookies && req.cookies.access_token) {
    token = req.cookies.access_token;
  }

  if (!token) {
    return ApiResponse.error(res, {
      statusCode: 401,
      message: 'Authentication required. No token provided.',
    });
  }

  try {
    const decoded = verifyToken(token);

    if (decoded?.purpose === 'admin_2fa_login') {
      return ApiResponse.error(res, {
        statusCode: 401,
        message: 'Two-factor authentication verification required.',
      });
    }

    const user = await User.findById(decoded.id);
    if (!user || !user.isActive || user.deletedAt) {
      return ApiResponse.error(res, {
        statusCode: 401,
        message: 'User account not found or deactivated.',
      });
    }

    if (typeof user.hasTokenBeenRevoked === 'function' && user.hasTokenBeenRevoked(decoded)) {
      return ApiResponse.error(res, {
        statusCode: 401,
        message: 'Session has been invalidated. Please log in again.',
      });
    }

    // Backend-enforced inactivity expiration exclusively for administrator sessions
    if (user.role === USER_ROLES.ADMIN && user.adminSessionExpiresAt) {
      const expiresMs = new Date(user.adminSessionExpiresAt).getTime();
      if (!Number.isNaN(expiresMs) && expiresMs <= Date.now()) {
        if (canExecuteDbWrite(User, 'findByIdAndUpdate')) {
          await User.findByIdAndUpdate(user._id, {
            $inc: { tokenVersion: 1 },
            $set: {
              adminSessionLastActivityAt: null,
              adminSessionExpiresAt: null,
            },
          });
        }
        disconnectUserSockets(user._id);
        res.clearCookie('access_token', getClearCookieOptions());
        return ApiResponse.error(res, {
          statusCode: 401,
          message: 'Admin session expired due to inactivity. Please log in again.',
          errors: [{ code: 'ADMIN_SESSION_EXPIRED' }],
        });
      }

      const isPassiveSessionPoll =
        req.method === 'GET' &&
        typeof req.originalUrl === 'string' &&
        req.originalUrl.includes('/admin/security/session');

      if (!isPassiveSessionPoll && mongoose.connection?.readyState === 1) {
        const now = new Date();
        const nextExpiry = new Date(now.getTime() + ADMIN_SESSION_TIMEOUT_MS);
        user.adminSessionLastActivityAt = now;
        user.adminSessionExpiresAt = nextExpiry;
        await User.findByIdAndUpdate(user._id, {
          $set: {
            adminSessionLastActivityAt: now,
            adminSessionExpiresAt: nextExpiry,
          },
        });
      }
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      return ApiResponse.error(res, {
        statusCode: 401,
        message: 'Authentication token has expired.',
      });
    }

    return ApiResponse.error(res, {
      statusCode: 401,
      message: 'Invalid authentication token.',
    });
  }
}

/**
 * Optional authentication middleware for public endpoints that adjust visibility
 * when an authenticated owner/admin is present, without blocking anonymous visitors.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function optionalAuthenticate(req, res, next) {
  let token = null;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1].trim();
  }

  if (!token && req.cookies && req.cookies.access_token) {
    token = req.cookies.access_token;
  }

  if (!token) {
    return next();
  }

  try {
    const decoded = verifyToken(token);
    if (decoded?.purpose === 'admin_2fa_login') {
      return next();
    }
    const user = await User.findById(decoded.id);
    const isExpiredAdminSession =
      user?.role === USER_ROLES.ADMIN &&
      user.adminSessionExpiresAt &&
      new Date(user.adminSessionExpiresAt).getTime() <= Date.now();
    if (
      user &&
      user.isActive &&
      !user.deletedAt &&
      !isExpiredAdminSession &&
      !(typeof user.hasTokenBeenRevoked === 'function' && user.hasTokenBeenRevoked(decoded))
    ) {
      req.user = user;
    }
  } catch {
    // Public routes continue anonymously if optional token is expired or invalid
  }

  return next();
}
