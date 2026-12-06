import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import Organization, {
  type IOrgEmailEntry,
  type IOrganization,
  type OrganizationDocument,
} from '../models/Organization';
import type { UserDocument } from '../models/User';
import type { ValidatedEmailEntry } from '../types/express';
import { escapeRegExp } from '../middleware/validation';

export interface EmailVerificationLookup {
  isVerified: boolean;
  organization: { id: Types.ObjectId; name: string };
  email: string;
  verificationDetails?: { addedAt: Date; isVerified: boolean };
}

export type EmailPoolType = 'employeeEmails' | 'coAdminEmails';

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; message: string; code: string };

/** Return error message details outside production, or undefined in production. */
export const getDevErrorMessage = (error: unknown): string | undefined =>
  process.env.NODE_ENV === 'production' || !(error instanceof Error) ? undefined : error.message;

/** Check whether the user is the primary administrator of an organization. */
export const isOrgAdminUser = (
  org: Pick<IOrganization, 'adminId' | 'adminEmail'>,
  user: Pick<UserDocument, '_id' | 'email'>
): boolean =>
  org.adminId.toString() === user._id.toString() ||
  org.adminEmail.toLowerCase() === user.email.toLowerCase();

/** Check whether the user is listed as a co-admin of an organization. */
export const isOrgCoAdminUser = (
  org: Pick<IOrganization, 'coAdminEmails'>,
  user: Pick<UserDocument, 'email'>
): boolean => {
  const email = user.email.toLowerCase();
  return org.coAdminEmails.some(
    (entry) => (entry.normalizedEmail || entry.email.toLowerCase()) === email
  );
};

/** Normalize validated email middleware entries into organization email subdocuments. */
export const buildOrgEmailEntries = (
  validatedEmails: ValidatedEmailEntry[] | undefined
): IOrgEmailEntry[] =>
  (validatedEmails || []).map((email) => ({
    email: email.email,
    normalizedEmail: email.normalizedEmail || email.email.toLowerCase(),
    verificationToken: email.verificationToken || crypto.randomUUID(),
    isVerified: Boolean(email.isVerified),
    addedAt: email.addedAt || new Date(),
  }));

/** Find an organization email entry across employee and co-admin whitelists. */
export const findMemberEmailRecord = (
  org: Pick<IOrganization, 'employeeEmails' | 'coAdminEmails'>,
  normalizedEmail: string
): IOrgEmailEntry | undefined =>
  org.employeeEmails.find(
    (emp) => (emp.normalizedEmail || emp.email.toLowerCase()) === normalizedEmail
  ) ||
  org.coAdminEmails.find(
    (ca) => (ca.normalizedEmail || ca.email.toLowerCase()) === normalizedEmail
  );

/** Build the email verification lookup payload for an organization member check. */
export const buildEmailVerificationLookup = (
  org: Pick<IOrganization, 'name' | 'employeeEmails' | 'coAdminEmails'> & { _id: Types.ObjectId },
  emailStr: string,
  normalizedEmail: string
): EmailVerificationLookup => {
  const emailRecord = findMemberEmailRecord(org, normalizedEmail);
  const result: EmailVerificationLookup = {
    isVerified: Boolean(emailRecord),
    organization: { id: org._id, name: org.name },
    email: emailRecord?.email || emailStr,
  };

  if (emailRecord) {
    result.verificationDetails = {
      addedAt: emailRecord.addedAt,
      isVerified: Boolean(emailRecord.isVerified),
    };
  }

  return result;
};

/** Replace employee or co-admin email whitelist for an organization after admin verification. */
export const replaceOrgEmailPool = async (
  orgId: string,
  user: UserDocument,
  pool: EmailPoolType,
  validatedEmails: ValidatedEmailEntry[] | undefined
): Promise<ServiceResult<Record<string, unknown>>> => {
  const isEmployeePool = pool === 'employeeEmails';
  const org = await Organization.findById(orgId);
  if (!org) {
    return {
      ok: false,
      status: 404,
      message: 'Organization not found',
      code: 'ORGANIZATION_NOT_FOUND',
    };
  }

  if (!isOrgAdminUser(org, user)) {
    return {
      ok: false,
      status: 403,
      message: isEmployeePool
        ? 'You are not authorized to update this organization'
        : 'You are not authorized to update co-admin emails for this organization',
      code: 'UNAUTHORIZED_ACCESS',
    };
  }

  const entries = buildOrgEmailEntries(validatedEmails);
  if (isEmployeePool) {
    org.employeeEmails = entries;
  } else {
    org.coAdminEmails = entries;
  }

  org.updatedAt = new Date();
  await org.save();

  return {
    ok: true,
    data: {
      id: org._id,
      name: org.name,
      ...(isEmployeePool
        ? { emailCount: org.employeeEmails.length }
        : { coAdminCount: org.coAdminEmails.length }),
      updatedAt: org.updatedAt,
    },
  };
};

/** Parse verification schema input (array or object keys) into trimmed non-empty field names. */
export const parseVerificationFieldsInput = (schemaInput: unknown): string[] | null => {
  if (Array.isArray(schemaInput)) {
    return schemaInput.map((item) => String(item).trim()).filter(Boolean);
  }
  if (schemaInput && typeof schemaInput === 'object') {
    return Object.keys(schemaInput).map((k) => String(k).trim()).filter(Boolean);
  }
  return null;
};

/** Look up an organization by ID or name without exposing email or admin PII. */
export const findPublicOrganizationByQuery = async (query: string) => {
  if (/^[0-9a-fA-F]{24}$/.test(query)) {
    const byId = await Organization.findById(query).select('_id name').lean();
    if (byId) return byId;
  }

  return Organization.findOne({
    name: { $regex: new RegExp(escapeRegExp(query), 'i') },
  })
    .select('_id name')
    .lean();
};

/** Fetch organizations owned by a given primary admin user ID. */
export const fetchOrgsByAdminId = async (adminId: Types.ObjectId) =>
  Organization.find({ adminId })
    .select('-__v -employeeEmails._id -coAdminEmails._id')
    .sort({ createdAt: -1 })
    .lean();

/** Fetch organizations where the given normalized email is listed as a co-admin. */
export const fetchOrgsByCoAdminEmail = async (normalizedEmail: string) =>
  Organization.find({
    coAdminEmails: { $elemMatch: { normalizedEmail } },
  })
    .select('name adminEmail createdAt')
    .lean();

/** Check email verification membership for a specific organization. */
export const lookupOrgEmailVerification = async (
  orgId: string,
  user: UserDocument,
  rawEmail: unknown
): Promise<ServiceResult<EmailVerificationLookup>> => {
  if (!rawEmail || typeof rawEmail !== 'string' || !rawEmail.includes('@')) {
    return {
      ok: false,
      status: 400,
      message: 'A valid email address is required',
      code: 'INVALID_EMAIL',
    };
  }

  const emailStr = rawEmail.trim();
  const normalizedEmail = emailStr.toLowerCase();

  const org = await Organization.findById(orgId)
    .select('name adminId adminEmail employeeEmails coAdminEmails')
    .lean();

  if (!org) {
    return {
      ok: false,
      status: 404,
      message: 'Organization not found',
      code: 'ORGANIZATION_NOT_FOUND',
    };
  }

  const isSelf = user.email.toLowerCase() === normalizedEmail;
  const isMod = isOrgAdminUser(org, user) || isOrgCoAdminUser(org, user);
  if (!isSelf && !isMod) {
    return {
      ok: false,
      status: 403,
      message: 'Access denied',
      code: 'UNAUTHORIZED_ACCESS',
    };
  }

  return { ok: true, data: buildEmailVerificationLookup(org, emailStr, normalizedEmail) };
};

/** Load an organization for employee or co-admin email pool inspection. */
export const loadOrgForEmailPoolView = async (
  orgId: string,
  selectFields?: string
): Promise<OrganizationDocument | null> =>
  selectFields ? Organization.findById(orgId).select(selectFields) : Organization.findById(orgId);
