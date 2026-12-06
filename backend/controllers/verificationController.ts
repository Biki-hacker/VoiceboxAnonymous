import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import User from '../models/User';
import Organization, { type IOrganization } from '../models/Organization';
import { emailSchema, objectIdSchema } from '../middleware/validation';
import { getRefreshCookieOptions, issueTokensForUser } from '../utils/authTokens';

const verifyEmployeeSchema = z.object({
  email: emailSchema,
  organizationId: objectIdSchema,
  verificationParams: z.record(z.string(), z.unknown()).optional(),
});

const verifyEmailSchema = z.object({
  email: emailSchema,
  organizationId: objectIdSchema,
});

const isEmailWhitelistedInOrg = (
  organization: Pick<IOrganization, 'employeeEmails' | 'coAdminEmails'>,
  normalizedEmail: string
): boolean =>
  organization.employeeEmails.some((emp) => emp.email.toLowerCase() === normalizedEmail) ||
  organization.coAdminEmails.some((ca) => ca.email.toLowerCase() === normalizedEmail);

/** Verify an employee against an organization's whitelist and required verification parameters. */
export const verifyEmployee = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const parsed = verifyEmployeeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Missing email or organization ID',
        code: 'VALIDATION_ERROR',
      });
    }

    const { email, organizationId, verificationParams } = parsed.data;

    if (!req.user || req.user.email.toLowerCase() !== email) {
      return res.status(403).json({
        success: false,
        message: 'Cannot verify another user account',
        code: 'FORBIDDEN',
      });
    }

    const user = await User.findById(req.user._id);
    const organization = await Organization.findById(organizationId).select('+verificationFields');

    if (!user || !organization) {
      return res.status(404).json({
        success: false,
        message: 'User or organization not found',
        code: 'USER_OR_ORGANIZATION_NOT_FOUND',
      });
    }

    if (!isEmailWhitelistedInOrg(organization, email)) {
      return res.status(403).json({
        success: false,
        message: 'Your email is not authorized for this organization',
        code: 'UNAUTHORIZED_EMAIL',
      });
    }

    if (organization.verificationFields.length > 0) {
      const missingFields = organization.verificationFields.filter(
        (field) => !verificationParams?.[field]
      );
      if (missingFields.length > 0) {
        return res.status(400).json({
          success: false,
          message: `Missing verification fields: ${missingFields.join(', ')}`,
        });
      }
    }

    user.organizationId = organization._id;
    user.verificationParams = verificationParams || {};
    user.verified = true;
    await user.save();

    const { accessToken, refreshToken } = await issueTokensForUser(user);
    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    return res.json({
      success: true,
      data: {
        id: user._id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        verified: user.verified,
        accessToken,
      },
    });
  } catch (error) {
    console.error('Verification error:', error);
    return next(error);
  }
};

/** Check and auto-reconcile the authenticated user's organization verification status. */
export const checkVerificationStatus = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required',
        code: 'UNAUTHORIZED',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        verified: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND',
      });
    }

    const email = user.email.toLowerCase();

    if (user.verified) {
      return res.json({
        success: true,
        verified: true,
        message: 'User is already verified',
        data: {
          role: user.role,
          organizationId: user.organizationId,
          email: user.email,
          verified: user.verified,
        },
      });
    }

    if (user.organizationId) {
      const org = await Organization.findById(user.organizationId);
      if (org) {
        if (isEmailWhitelistedInOrg(org, email)) {
          user.verified = true;
          await user.save();

          return res.json({
            success: true,
            verified: true,
            message: 'Email verified successfully',
            data: {
              role: user.role,
              organizationId: user.organizationId,
              email: user.email,
              verified: true,
            },
          });
        }

        return res.status(403).json({
          success: false,
          verified: false,
          message: 'Your email is not authorized for this organization',
          code: 'UNAUTHORIZED_EMAIL',
        });
      }
    }

    if (!user.organizationId && user.role === 'admin') {
      user.verified = true;
      await user.save();

      return res.json({
        success: true,
        verified: true,
        message: 'User verified successfully',
        requiresVerification: false,
        data: {
          role: user.role,
          organizationId: user.organizationId,
          email: user.email,
          verified: true,
        },
      });
    }

    return res.json({
      success: true,
      verified: false,
      message: 'Email verification required',
      requiresVerification: true,
      data: {
        role: user.role,
        organizationId: user.organizationId,
        email: user.email,
        verified: false,
      },
    });
  } catch (error) {
    console.error('Error checking verification status:', error);
    return next(error);
  }
};

/** Verify the authenticated user's email against an organization's employee/co-admin whitelist. */
export const verifyEmployeeEmail = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const parsed = verifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Email and organization ID are required',
        code: 'VALIDATION_ERROR',
      });
    }

    const { email, organizationId } = parsed.data;

    if (!req.user || req.user.email.toLowerCase() !== email) {
      return res.status(403).json({
        success: false,
        verified: false,
        message: 'You can only verify your own account email',
        code: 'FORBIDDEN',
      });
    }

    const organization = await Organization.findById(organizationId);
    if (!organization) {
      return res.status(404).json({
        success: false,
        message: 'Organization not found',
        code: 'ORGANIZATION_NOT_FOUND',
      });
    }

    const empMatch = organization.employeeEmails.find((emp) => emp.email.toLowerCase() === email);
    const coAdminMatch = organization.coAdminEmails.find((ca) => ca.email.toLowerCase() === email);

    if (!empMatch && !coAdminMatch) {
      return res.status(403).json({
        success: false,
        verified: false,
        message: 'Your email is not authorized for this organization',
        code: 'UNAUTHORIZED_EMAIL',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
        code: 'USER_NOT_FOUND',
      });
    }

    user.organizationId = organization._id;
    user.verified = true;
    await user.save();

    if (empMatch && !empMatch.isVerified) {
      empMatch.isVerified = true;
      await organization.save();
    } else if (coAdminMatch && !coAdminMatch.isVerified) {
      coAdminMatch.isVerified = true;
      await organization.save();
    }

    const { accessToken, refreshToken } = await issueTokensForUser(user);
    res.cookie('refreshToken', refreshToken, getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      verified: true,
      token: accessToken,
      isNewUser: false,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        organizationId: user.organizationId,
        isVerified: user.verified,
      },
      organization: {
        id: organization._id,
        name: organization.name,
      },
    });
  } catch (error) {
    console.error('Error verifying employee email:', error);
    return next(error);
  }
};
