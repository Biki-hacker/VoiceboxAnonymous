import type { Request, Response } from 'express';
import { z } from 'zod';
import Organization from '../models/Organization';
import { getParam } from '../services/orgAccessService';
import {
  type EmailPoolType,
  fetchOrgsByAdminId,
  fetchOrgsByCoAdminEmail,
  findPublicOrganizationByQuery,
  getDevErrorMessage,
  isOrgAdminUser,
  isOrgCoAdminUser,
  loadOrgForEmailPoolView,
  lookupOrgEmailVerification,
  parseVerificationFieldsInput,
  replaceOrgEmailPool,
} from '../services/orgMembershipService';

const createOrgSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
});

const updateOrgSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  verificationFields: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  verificationSchema: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
});

const serverError = (res: Response, message: string, error: unknown): Response =>
  res.status(500).json({
    success: false,
    message,
    code: 'SERVER_ERROR',
    error: getDevErrorMessage(error),
  });

/** Fetch organizations administered by the authenticated user. */
export const getOrgByAdminId = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const adminEmailParam = getParam(req, 'adminEmail');
    if (adminEmailParam && adminEmailParam.toLowerCase() !== req.user.email.toLowerCase()) {
      return res.status(403).json({ success: false, message: 'Access denied', code: 'UNAUTHORIZED_ACCESS' });
    }

    const orgs = await fetchOrgsByAdminId(req.user._id);
    return res.status(200).json({ success: true, data: Array.isArray(orgs) ? orgs : [] });
  } catch (error) {
    console.error('Error fetching organizations by admin ID:', error);
    return serverError(res, 'Failed to fetch organizations', error);
  }
};

const handleUpdateEmailPool = async (
  req: Request,
  res: Response,
  pool: EmailPoolType
): Promise<Response> => {
  const isEmployee = pool === 'employeeEmails';
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const result = await replaceOrgEmailPool(getParam(req, 'orgId'), req.user, pool, req.validatedEmails);
    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message, code: result.code });
    }
    return res.status(200).json({
      success: true,
      message: isEmployee ? 'Employee emails updated successfully' : 'Co-admin emails updated successfully',
      data: result.data,
    });
  } catch (error) {
    console.error(isEmployee ? 'Error updating employee emails:' : 'Error updating co-admin emails:', error);
    return serverError(res, isEmployee ? 'Failed to update employee emails' : 'Failed to update co-admin emails', error);
  }
};

/** Replace the employee email whitelist for an organization (admin only). */
export const updateEmployeeEmails = (req: Request, res: Response): Promise<Response> =>
  handleUpdateEmailPool(req, res, 'employeeEmails');

/** Retrieve employee email whitelist entries for an organization (admin only). */
export const getEmployeeEmails = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const org = await loadOrgForEmailPoolView(getParam(req, 'orgId'), 'adminId adminEmail employeeEmails name');
    if (!org) {
      return res.status(404).json({ success: false, message: 'Organization not found', code: 'ORGANIZATION_NOT_FOUND' });
    }
    if (!isOrgAdminUser(org, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this information',
        code: 'UNAUTHORIZED_ACCESS',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        organization: { id: org._id, name: org.name, emailCount: org.employeeEmails.length },
        emails: org.employeeEmails.map((email) => ({
          email: email.email,
          addedAt: email.addedAt,
          isVerified: email.isVerified,
        })),
      },
    });
  } catch (error) {
    console.error('Error fetching employee emails:', error);
    return serverError(res, 'Failed to fetch employee emails', error);
  }
};

/** Check whether an email address is whitelisted in an organization. */
export const checkEmailVerification = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const rawEmail = req.validatedQuery?.email ?? req.query.email;
    const result = await lookupOrgEmailVerification(getParam(req, 'orgId'), req.user, rawEmail);
    if (!result.ok) {
      return res.status(result.status).json({ success: false, message: result.message, code: result.code });
    }
    return res.status(200).json({ success: true, data: result.data });
  } catch (error) {
    console.error('Error checking email verification:', error);
    return serverError(res, 'Failed to check email verification status', error);
  }
};

/** Create a new organization owned by an admin user. */
export const createOrganization = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only administrators can create organizations', code: 'FORBIDDEN' });
    }

    const parsed = createOrgSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Organization name is required',
        code: 'MISSING_NAME',
      });
    }

    const savedOrg = await new Organization({
      name: parsed.data.name,
      adminId: req.user._id,
      adminEmail: req.user.email,
      verificationFields: [],
    }).save();
    const orgData = savedOrg.toObject() as unknown as Record<string, unknown>;
    delete orgData.__v;

    return res.status(201).json({ success: true, message: 'Organization created successfully', data: orgData });
  } catch (err) {
    console.error('Error creating organization:', err);
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'An organization with this name already exists',
        code: 'DUPLICATE_ORGANIZATION',
      });
    }
    return serverError(res, 'Error creating organization', err);
  }
};

/** Update organization name or verification fields (admin only). */
export const updateOrganization = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const parsed = updateOrgSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues[0]?.message || 'Invalid update payload',
        code: 'VALIDATION_ERROR',
      });
    }

    const organization = await Organization.findById(getParam(req, 'orgId'));
    if (!organization) return res.status(404).json({ message: 'Organization not found' });
    if (!isOrgAdminUser(organization, req.user)) {
      return res.status(403).json({ message: 'Access denied: You are not authorized to update this organization.' });
    }

    const { name, verificationFields, verificationSchema } = parsed.data;
    if (name !== undefined) organization.name = name;
    if (verificationFields !== undefined) organization.verificationFields = verificationFields;
    if (verificationSchema !== undefined) organization.verificationSchema = verificationSchema;

    return res.json(await organization.save());
  } catch (err) {
    console.error('Error updating organization:', err);
    return res.status(500).json({ message: 'Error updating organization' });
  }
};

/** Delete an organization (admin only). */
export const deleteOrganization = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const orgId = getParam(req, 'orgId');
    const organization = await Organization.findById(orgId);
    if (!organization) return res.status(404).json({ message: 'Organization not found' });
    if (!isOrgAdminUser(organization, req.user)) {
      return res.status(403).json({ message: 'Access denied: You are not authorized to delete this organization.' });
    }

    await Organization.findByIdAndDelete(orgId);
    return res.json({ message: 'Organization deleted successfully' });
  } catch (err) {
    console.error('Error deleting organization:', err);
    return res.status(500).json({ message: 'Error deleting organization' });
  }
};

/** Fetch organization details (full details for moderators, summary for non-moderators). */
export const getOrganizationById = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const org = await Organization.findById(getParam(req, 'orgId')).select('-adminEmail');
    if (!org) return res.status(404).json({ message: 'Organization not found' });

    const isMod = isOrgAdminUser(org, req.user) || isOrgCoAdminUser(org, req.user);
    return res.json(isMod ? org : { _id: org._id, name: org.name });
  } catch (err) {
    console.error('Error fetching organization:', err);
    return res.status(500).json({ message: 'Error fetching organization' });
  }
};

/** Search organizations by exact ID or case-insensitive name without exposing PII. */
export const searchOrganization = async (req: Request, res: Response): Promise<Response> => {
  try {
    const rawQuery = req.validatedQuery?.query ?? req.query.query;
    if (!rawQuery || typeof rawQuery !== 'string' || rawQuery.trim() === '') {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const org = await findPublicOrganizationByQuery(rawQuery.trim());
    if (!org) return res.status(404).json({ message: 'No organization found matching your search' });
    return res.json(org);
  } catch (err) {
    console.error('Error searching organization:', err);
    return res.status(500).json({ message: 'Error searching organization' });
  }
};

/** Update required verification fields schema for an organization (admin only). */
export const updateVerificationParams = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const body = req.body as { verificationSchema?: unknown; params?: unknown } | undefined;
    const fields = parseVerificationFieldsInput(body?.verificationSchema ?? body?.params);

    const org = await Organization.findById(getParam(req, 'orgId'));
    if (!org) {
      return res.status(404).json({ success: false, message: 'Organization not found', code: 'ORGANIZATION_NOT_FOUND' });
    }
    if (!isOrgAdminUser(org, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only update verification parameters for your own organization.',
      });
    }
    if (!fields) {
      return res.status(400).json({ success: false, message: 'Verification parameters are required', code: 'INVALID_INPUT' });
    }

    org.verificationFields = fields;
    await org.save();

    return res.status(200).json({
      success: true,
      message: 'Verification parameters updated successfully',
      data: { id: org._id, paramCount: org.verificationFields.length },
    });
  } catch (err) {
    console.error('Error updating verification schema:', err);
    return res.status(500).json({ message: 'Error updating verification schema' });
  }
};

/** Replace the co-admin email whitelist for an organization (admin only). */
export const updateCoAdminEmails = (req: Request, res: Response): Promise<Response> =>
  handleUpdateEmailPool(req, res, 'coAdminEmails');

/** Retrieve co-admin email whitelist entries for an organization (admin or co-admin). */
export const getCoAdminEmails = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const org = await loadOrgForEmailPoolView(getParam(req, 'orgId'));
    if (!org) {
      return res.status(404).json({ success: false, message: 'Organization not found', code: 'ORGANIZATION_NOT_FOUND' });
    }

    const isAdmin = isOrgAdminUser(org, req.user);
    const isCoAdmin = isOrgCoAdminUser(org, req.user);
    if (!isAdmin && !isCoAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view co-admin emails for this organization',
        code: 'UNAUTHORIZED_ACCESS',
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        coAdminEmails: org.coAdminEmails.map((email) => ({
          email: email.email,
          isVerified: email.isVerified,
          addedAt: email.addedAt,
        })),
        isAdmin,
      },
    });
  } catch (error) {
    console.error('Error fetching co-admin emails:', error);
    return serverError(res, 'Failed to fetch co-admin emails', error);
  }
};

/** List organizations where the authenticated user is designated as a co-admin. */
export const getOrgsByCoAdmin = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const orgs = await fetchOrgsByCoAdminEmail(req.user.email.toLowerCase());
    return res.status(200).json({ success: true, count: orgs.length, data: orgs });
  } catch (error) {
    console.error('Error fetching co-admin organizations:', error);
    return serverError(res, 'Failed to fetch co-admin organizations', error);
  }
};
