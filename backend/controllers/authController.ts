import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import User from '../models/User';
import { emailSchema, objectIdSchema } from '../middleware/validation';
import {
  getRefreshCookieOptions,
  issueTokensForUser,
  verifyPendingSupabaseUser,
  verifySupabaseAccessToken,
} from '../utils/authTokens';

export {
  verifyEmployee,
  checkVerificationStatus,
  verifyEmployeeEmail,
} from './verificationController';

const registerSchema = z.object({
  email: emailSchema,
  password: z.string().min(6).optional(),
  role: z.enum(['admin', 'employee']),
  organizationId: objectIdSchema.nullable().optional(),
  isOAuth: z.boolean().optional(),
  supabaseToken: z.string().min(1).optional(),
  supabaseUserId: z.string().min(1).optional(),
});

/** Return the authenticated user's basic profile and verification status. */
export const getCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Not authenticated',
        code: 'NOT_AUTHENTICATED',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: user._id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        isVerified: user.verified,
      },
    });
  } catch (error) {
    console.error('Error getting current user:', error);
    return next(error);
  }
};

/** Register a new user after validating a Supabase session or pending signup user. */
export const registerUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Validation error',
        code: 'VALIDATION_ERROR',
      });
    }

    const { email, password, role, organizationId, isOAuth, supabaseToken, supabaseUserId } =
      parsed.data;

    if (!isOAuth && !password && !supabaseToken) {
      return res.status(400).json({
        success: false,
        message: 'Password is required',
        code: 'PASSWORD_REQUIRED',
      });
    }

    let hasVerifiedSession = false;
    if (supabaseToken) {
      let supabaseUser = null;
      try {
        supabaseUser = await verifySupabaseAccessToken(supabaseToken);
      } catch {
        supabaseUser = null;
      }
      if (!supabaseUser || supabaseUser.email?.toLowerCase() !== email) {
        return res.status(401).json({
          success: false,
          message: 'Invalid or mismatched Supabase authentication token',
          code: 'INVALID_SUPABASE_TOKEN',
        });
      }
      hasVerifiedSession = true;
    } else {
      const pendingUser = await verifyPendingSupabaseUser({ email, supabaseUserId });
      if (!pendingUser) {
        return res.status(401).json({
          success: false,
          message: 'Supabase signup verification required before registration',
          code: 'SUPABASE_VERIFICATION_REQUIRED',
        });
      }
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'Email already registered',
        code: 'EMAIL_EXISTS',
      });
    }

    const user = new User({
      email,
      password,
      role,
      organizationId: organizationId || null,
      isOAuth: Boolean(isOAuth),
      verified: role === 'admin' ? hasVerifiedSession : false,
    });

    await user.save();

    if (!hasVerifiedSession) {
      return res.status(201).json({
        success: true,
        requiresEmailConfirmation: true,
        data: {
          id: user._id,
          email: user.email,
          role: user.role,
          organizationId: user.organizationId,
        },
      });
    }

    const { accessToken, refreshToken } = await issueTokensForUser(user);
    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    return res.status(201).json({
      success: true,
      token: accessToken,
      role: user.role,
      verified: user.verified,
      data: {
        id: user._id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        accessToken,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    return next(error);
  }
};
