import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { z, type ZodError, type ZodType } from 'zod';
import type { ValidatedEmailEntry } from '../types/express';

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

export const objectIdSchema = z.string().regex(OBJECT_ID_REGEX, 'Invalid ID format');
export const emailSchema = z
  .string()
  .trim()
  .email('Please provide a valid email address')
  .transform((v) => v.toLowerCase());

export const escapeRegExp = (str: string): string =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const formatZodError = (error: ZodError) => ({
  success: false,
  message: error.issues[0]?.message || 'Validation failed',
  code: 'VALIDATION_ERROR',
  errors: error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  })),
});

export const validateBody = <T>(schema: ZodType<T>) => {
  return (req: Request, res: Response, next: NextFunction): Response | void => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json(formatZodError(parsed.error));
    }
    req.body = parsed.data;
    return next();
  };
};

export const validateParams = <T extends Record<string, string>>(schema: ZodType<T>) => {
  return (req: Request, res: Response, next: NextFunction): Response | void => {
    const parsed = schema.safeParse(req.params);
    if (!parsed.success) {
      return res.status(400).json(formatZodError(parsed.error));
    }
    req.params = parsed.data;
    return next();
  };
};

export const validateQuery = <T extends Record<string, string>>(schema: ZodType<T>) => {
  return (req: Request, res: Response, next: NextFunction): Response | void => {
    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json(formatZodError(parsed.error));
    }
    req.validatedQuery = parsed.data;
    return next();
  };
};

interface EmailArrayValidationResult {
  valid: boolean;
  validatedEmails?: ValidatedEmailEntry[];
  error?: {
    success: false;
    message: string;
    code: string;
    invalidEmails?: string[];
  };
}

export const validateEmailArray = (
  emails: unknown,
  maxEmails: number,
  type: 'employee' | 'co-admin' = 'employee'
): EmailArrayValidationResult => {
  if (!emails || !Array.isArray(emails)) {
    return {
      valid: false,
      error: {
        success: false,
        message: 'Emails must be provided as an array',
        code: 'INVALID_INPUT',
      },
    };
  }

  if (emails.length > maxEmails) {
    return {
      valid: false,
      error: {
        success: false,
        message: `Maximum ${maxEmails} ${type} emails allowed per organization`,
        code: 'EMAIL_LIMIT_EXCEEDED',
      },
    };
  }

  const validatedEmails: ValidatedEmailEntry[] = [];
  const seenEmails = new Set<string>();
  const invalidEmails: string[] = [];

  for (const email of emails) {
    if (typeof email !== 'string') {
      invalidEmails.push(String(email));
      continue;
    }

    const emailStr = email.trim();
    if (!EMAIL_REGEX.test(emailStr)) {
      invalidEmails.push(emailStr);
      continue;
    }

    const normalized = emailStr.toLowerCase();
    if (!seenEmails.has(normalized)) {
      seenEmails.add(normalized);
      validatedEmails.push({
        email: emailStr,
        normalizedEmail: normalized,
        verificationToken: crypto.randomUUID(),
        isVerified: false,
        addedAt: new Date(),
      });
    }
  }

  if (invalidEmails.length > 0) {
    return {
      valid: false,
      error: {
        success: false,
        message: 'One or more email addresses are invalid',
        code: 'INVALID_EMAILS',
        invalidEmails,
      },
    };
  }

  return { valid: true, validatedEmails };
};

export const validateCoAdminEmails = (
  req: Request,
  res: Response,
  next: NextFunction
): Response | void => {
  const emails = (req.body as { emails?: unknown } | undefined)?.emails;
  const result = validateEmailArray(emails, 5, 'co-admin');

  if (!result.valid) {
    return res.status(400).json(result.error);
  }

  req.validatedEmails = result.validatedEmails;
  return next();
};

export const validateEmployeeEmails = (
  req: Request,
  res: Response,
  next: NextFunction
): Response | void => {
  const emails = (req.body as { emails?: unknown } | undefined)?.emails;
  const result = validateEmailArray(emails, 25, 'employee');

  if (!result.valid) {
    return res.status(400).json(result.error);
  }

  req.validatedEmails = result.validatedEmails;
  return next();
};

export const validateOrgId = (
  req: Request,
  res: Response,
  next: NextFunction
): Response | void => {
  const rawOrgId = req.params.orgId;
  const orgId = Array.isArray(rawOrgId) ? rawOrgId[0] : rawOrgId;

  if (!orgId || !OBJECT_ID_REGEX.test(orgId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid organization ID format',
      code: 'INVALID_ORG_ID',
    });
  }

  return next();
};

export const validateEmailParam = (
  req: Request,
  res: Response,
  next: NextFunction
): Response | void => {
  const rawEmail = req.params.email;
  const email = Array.isArray(rawEmail) ? rawEmail[0] : rawEmail;

  if (!email || !EMAIL_REGEX.test(email)) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required',
      code: 'INVALID_EMAIL',
    });
  }

  req.params.email = email.trim().toLowerCase();
  return next();
};
