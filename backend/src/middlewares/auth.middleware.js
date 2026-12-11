import jwt from 'jsonwebtoken';
import { verifyToken } from '../utils/token.js';
import { User } from '../models/user.model.js';
import { ApiResponse } from '../utils/api-response.js';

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
    const user = await User.findById(decoded.id);
    if (
      user &&
      user.isActive &&
      !user.deletedAt &&
      !(typeof user.hasTokenBeenRevoked === 'function' && user.hasTokenBeenRevoked(decoded))
    ) {
      req.user = user;
    }
  } catch {
    // Public routes continue anonymously if optional token is expired or invalid
  }

  return next();
}
