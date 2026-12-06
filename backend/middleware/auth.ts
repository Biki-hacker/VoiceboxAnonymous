import type { NextFunction, Request, Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import slowDown from 'express-slow-down';
import User from '../models/User';
import type { UserRole } from '../../shared/contracts';

interface AccessTokenPayload extends JwtPayload {
  userId?: string;
  role?: UserRole;
}

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later',
    code: 'RATE_LIMIT_EXCEEDED',
  },
  skipSuccessfulRequests: true,
});

export const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000,
  delayAfter: 20,
  delayMs: (used, req) => {
    const limit = req.slowDown?.limit ?? 20;
    return (used - limit) * 100;
  },
  maxDelayMs: 1000,
});

const LAST_LOGIN_THROTTLE_MS = 5 * 60 * 1000;

export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const fullPath = `${req.baseUrl || ''}${req.path || ''}`;
    if (
      req.path === '/health' ||
      fullPath === '/api/health' ||
      fullPath === '/api/auth/refresh-token'
    ) {
      return next();
    }

    const authHeader = req.header('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'UNAUTHORIZED',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'UNAUTHORIZED',
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        success: false,
        message: 'Server authentication configuration error',
        code: 'AUTH_CONFIG_ERROR',
      });
    }

    let decoded: AccessTokenPayload;
    try {
      const verified = jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ['HS256'],
        ignoreExpiration: false,
        maxAge: '30d',
      });
      if (typeof verified === 'string') {
        return res.status(401).json({
          success: false,
          message: 'Invalid token',
          code: 'INVALID_TOKEN',
        });
      }
      decoded = verified;
    } catch (error) {
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Session expired. Please log in again.',
          code: 'TOKEN_EXPIRED',
        });
      }
      if (error instanceof Error && error.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          message: 'Invalid token',
          code: 'INVALID_TOKEN',
        });
      }
      throw error;
    }

    if (!decoded.userId) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token',
        code: 'INVALID_TOKEN',
      });
    }

    const user = await User.findById(decoded.userId).select('+verified +lastPasswordChange');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND',
      });
    }

    if (
      user.lastPasswordChange &&
      typeof decoded.iat === 'number' &&
      decoded.iat < Math.floor(user.lastPasswordChange.getTime() / 1000)
    ) {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
        code: 'TOKEN_EXPIRED',
      });
    }

    const allowUnverifiedVerificationRoute =
      (req.baseUrl === '/api/auth' &&
        (req.path === '/me' ||
          req.path === '/verify' ||
          req.path === '/verify-status' ||
          req.path === '/verify-email')) ||
      (req.baseUrl === '/api/organizations' &&
        (req.path === '/search' ||
          req.path.endsWith('/verify-email') ||
          (req.method === 'GET' && /^\/[0-9a-fA-F]{24}$/.test(req.path))));

    if (user.organizationId && !user.verified && !allowUnverifiedVerificationRoute) {
      return res.status(403).json({
        success: false,
        message: 'Email verification required',
        code: 'VERIFICATION_REQUIRED',
        requiresVerification: true,
      });
    }

    if (!user.lastLogin || Date.now() - new Date(user.lastLogin).getTime() > LAST_LOGIN_THROTTLE_MS) {
      user.updateLastLogin().catch((err: unknown) => {
        console.error('Failed to update lastLogin:', err instanceof Error ? err.message : err);
      });
    }

    req.user = user;
    req.token = token;

    res.locals.userId = user._id;
    res.locals.role = user.role;
    res.locals.organizationId = user.organizationId;

    return next();
  } catch (error) {
    console.error('Authentication error:', error);
    return res.status(500).json({
      success: false,
      message:
        process.env.NODE_ENV === 'development' && error instanceof Error
          ? error.message
          : 'Authentication failed',
      code: 'AUTH_ERROR',
    });
  }
};

export const requireRole = (...roles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): Response | void => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'UNAUTHORIZED',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Insufficient permissions',
        code: 'FORBIDDEN',
      });
    }

    return next();
  };
};
