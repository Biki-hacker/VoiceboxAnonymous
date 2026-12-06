import express, { type NextFunction, type Request, type Response } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { z } from 'zod';
import User from '../models/User';
import { authMiddleware, authLimiter, speedLimiter } from '../middleware/auth';
import { validateBody, emailSchema } from '../middleware/validation';
import * as authController from '../controllers/authController';
import {
  hashToken,
  getRefreshSecret,
  getRefreshCookieOptions,
  getClearCookieOptions,
  issueTokensForUser,
  verifySupabaseAccessToken,
} from '../utils/authTokens';

const router = express.Router();

const loginSchema = z.object({
  email: emailSchema,
  supabaseToken: z.string().min(1, 'Supabase token is required'),
});

interface RefreshTokenPayload extends JwtPayload {
  userId?: string;
}

const asyncHandler =
  (fn: (req: Request, res: Response, next: NextFunction) => Promise<Response | void>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    void fn(req, res, next).catch(next);
  };

router.post('/login', authLimiter, speedLimiter, validateBody(loginSchema), async (req, res) => {
  try {
    const { email, supabaseToken } = req.body as z.infer<typeof loginSchema>;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    let supabaseUser = null;
    try {
      supabaseUser = await verifySupabaseAccessToken(supabaseToken);
    } catch (supabaseError) {
      console.error(
        'Supabase token verification failed:',
        supabaseError instanceof Error ? supabaseError.message : supabaseError
      );
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired Supabase token',
      });
    }

    if (!supabaseUser || supabaseUser.email?.toLowerCase() !== email) {
      return res.status(401).json({
        success: false,
        message: 'Authentication failed',
      });
    }

    const { accessToken, refreshToken } = await issueTokensForUser(user);
    await user.updateLastLogin();

    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    const response: {
      success: boolean;
      token: string;
      role: string;
      verified: boolean;
      orgId?: string;
    } = {
      success: true,
      token: accessToken,
      role: user.role,
      verified: user.verified,
    };

    if (user.organizationId) {
      response.orgId = user.organizationId.toString();
    }

    return res.json(response);
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' && error instanceof Error ? error.message : undefined,
    });
  }
});

router.post('/refresh-token', authLimiter, speedLimiter, async (req, res) => {
  try {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const refreshToken = cookies?.refreshToken;
    if (!refreshToken || typeof refreshToken !== 'string') {
      return res.status(401).json({
        success: false,
        message: 'No refresh token provided',
      });
    }

    const verified = jwt.verify(refreshToken, getRefreshSecret(), {
      algorithms: ['HS256'],
    });
    if (typeof verified === 'string') {
      res.clearCookie('refreshToken', getClearCookieOptions());
      return res.status(401).json({ success: false, message: 'Invalid token' });
    }
    const decoded = verified as RefreshTokenPayload;

    const user = await User.findById(decoded.userId).select('+refreshTokenHash +lastPasswordChange');
    if (!user) {
      res.clearCookie('refreshToken', getClearCookieOptions());
      return res.status(401).json({
        success: false,
        message: 'User not found',
      });
    }

    if (
      user.lastPasswordChange &&
      typeof decoded.iat === 'number' &&
      decoded.iat < Math.floor(user.lastPasswordChange.getTime() / 1000)
    ) {
      res.clearCookie('refreshToken', getClearCookieOptions());
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    if (!user.refreshTokenHash || user.refreshTokenHash !== hashToken(refreshToken)) {
      await User.updateOne({ _id: user._id }, { $set: { refreshTokenHash: null } }).exec();
      res.clearCookie('refreshToken', getClearCookieOptions());
      return res.status(401).json({
        success: false,
        message: 'Refresh token revoked or reused',
      });
    }

    const { accessToken, refreshToken: newRefreshToken } = await issueTokensForUser(user);
    res.cookie('refreshToken', newRefreshToken, getRefreshCookieOptions());

    return res.json({
      success: true,
      token: accessToken,
    });
  } catch (error) {
    console.error('Refresh token error:', error instanceof Error ? error.message : error);
    res.clearCookie('refreshToken', getClearCookieOptions());

    const message =
      error instanceof Error && error.name === 'JsonWebTokenError'
        ? 'Invalid token'
        : 'Failed to refresh token';
    return res.status(401).json({
      success: false,
      message,
    });
  }
});

router.post('/logout', async (req, res) => {
  try {
    const cookies = req.cookies as Record<string, unknown> | undefined;
    const refreshToken = cookies?.refreshToken;
    if (refreshToken && typeof refreshToken === 'string') {
      try {
        const verified = jwt.verify(refreshToken, getRefreshSecret(), { algorithms: ['HS256'] });
        const decoded = typeof verified === 'string' ? null : (verified as RefreshTokenPayload);
        if (decoded?.userId) {
          await User.updateOne({ _id: decoded.userId }, { $set: { refreshTokenHash: null } }).exec();
        }
      } catch {
        // Ignore invalid cookie on logout
      }
    }
  } finally {
    res.clearCookie('refreshToken', getClearCookieOptions());
  }
  return res.json({ success: true, message: 'Logged out successfully' });
});

router.get('/me', authMiddleware, asyncHandler(authController.getCurrentUser));
router.post('/register', authLimiter, speedLimiter, asyncHandler(authController.registerUser));
router.post('/verify', authLimiter, authMiddleware, asyncHandler(authController.verifyEmployee));
router.get('/verify-status', authMiddleware, asyncHandler(authController.checkVerificationStatus));
router.post(
  '/verify-email',
  authLimiter,
  authMiddleware,
  asyncHandler(authController.verifyEmployeeEmail)
);

export default router;
