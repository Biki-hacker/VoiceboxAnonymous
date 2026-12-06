import type { Request } from 'express';
import type { Types } from 'mongoose';
import Organization, { type IOrganization } from '../models/Organization';
import type { UserDocument } from '../models/User';
import { getSupabaseAdminClient } from '../utils/authTokens';
import { extractValidatedMediaPath } from './postSanitizer';
import type { WsBroadcastEvent } from '../../shared/contracts';

export type BroadcastFn = (event: WsBroadcastEvent) => void;

export interface OrgAccessResult {
  hasAccess: boolean;
  isOrgAdmin: boolean;
  isCoAdmin: boolean;
  isOrgModerator: boolean;
  organization?: IOrganization & { _id: Types.ObjectId };
  message?: string;
}

export interface ModeratorFlags {
  isOrgAdmin: boolean;
  isCoAdmin: boolean;
  isOrgModerator: boolean;
}

/** Determine whether a user is the primary admin or a designated co-admin of an organization. */
export const isOrgModerator = (
  organization: Pick<IOrganization, 'adminId' | 'adminEmail' | 'coAdminEmails'>,
  user: Pick<UserDocument, '_id' | 'email'>
): ModeratorFlags => {
  const userEmail = user.email.toLowerCase().trim();
  const adminEmail = organization.adminEmail.toLowerCase().trim();

  const isOrgAdmin =
    organization.adminId.toString() === user._id.toString() || adminEmail === userEmail;

  const isCoAdmin = organization.coAdminEmails.some(
    (entry) => (entry.normalizedEmail || entry.email.toLowerCase().trim()) === userEmail
  );

  return {
    isOrgAdmin,
    isCoAdmin,
    isOrgModerator: isOrgAdmin || isCoAdmin,
  };
};

const deniedResult = (message: string): OrgAccessResult => ({
  hasAccess: false,
  isOrgAdmin: false,
  isCoAdmin: false,
  isOrgModerator: false,
  message,
});

/** Check whether the authenticated request user has access and moderation privileges for `orgId`. */
export const checkOrgAccess = async (req: Request, orgId: string): Promise<OrgAccessResult> => {
  try {
    if (!req.user || !orgId) {
      return deniedResult('Access denied');
    }

    const organization = await Organization.findById(orgId).lean();
    if (!organization) {
      return deniedResult('Organization not found');
    }

    const flags = isOrgModerator(organization, req.user);
    if (flags.isOrgModerator) {
      return {
        hasAccess: true,
        ...flags,
        organization,
      };
    }

    if (req.user.organizationId && req.user.organizationId.toString() === orgId.toString()) {
      return {
        hasAccess: true,
        isOrgAdmin: false,
        isCoAdmin: false,
        isOrgModerator: false,
        organization,
      };
    }

    return deniedResult('Access denied: Not a member of this organization');
  } catch (error) {
    console.error('Error in checkOrgAccess:', error instanceof Error ? error.message : error);
    return deniedResult('Error checking organization access');
  }
};

/** Remove validated post media files from Supabase storage when a post is deleted. */
export const cleanupSupabaseMedia = async (mediaUrls: string[]): Promise<void> => {
  if (!Array.isArray(mediaUrls) || mediaUrls.length === 0) {
    return;
  }
  const supabaseAdmin = getSupabaseAdminClient();
  if (!supabaseAdmin) {
    return;
  }

  const pathsToRemove = mediaUrls
    .map(extractValidatedMediaPath)
    .filter((p): p is string => Boolean(p));

  if (pathsToRemove.length === 0) {
    return;
  }

  const { error } = await supabaseAdmin.storage.from('media').remove(pathsToRemove);
  if (error) {
    console.error('Error deleting media files:', error.message);
  }
};

/** Extract a single string route parameter from `req.params`. */
export const getParam = (req: Request, key: string): string => {
  const val = req.params[key];
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
};

/** Retrieve the WebSocket broadcast callback registered on the Express app. */
export const getBroadcaster = (req: Request): BroadcastFn | undefined =>
  req.app.get('broadcastMessage') as BroadcastFn | undefined;
