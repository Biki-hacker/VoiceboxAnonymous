import axios from 'axios';
import type { ReactionUpdatePayload } from '../../common/ReactionButton';
import type { CommentItem } from '../../common/CommentSection';
import type { DashboardPost } from '../../../types/dashboard';
import type { CommentDto, OrganizationItem, PostDto, PostType } from '../../../types/models';
import {
  applyReactionUpdateToPost,
  deduplicateComments,
  isRecord,
} from '../../../utils/dashboardPostHelpers';

export type AdminViewMode = 'dashboard' | 'createPost' | 'polls';

export interface AdminUserData {
  email: string;
  role: string;
}

export interface AdminLoadingState {
  orgList: boolean;
  orgDetails: boolean;
  modal: boolean;
  deleteOrg: Record<string, boolean>;
}

export interface AdminErrorState {
  page: string | null;
  modal: string | null;
  coAdminOrgs: string | null;
}

export interface AdminViewingMediaState {
  isOpen: boolean;
  url: string;
  type: 'image' | 'video';
}

export interface PostCreationMediaItem {
  file: File;
  preview: string;
  type: 'image' | 'video';
  name: string;
  size: number;
}

export interface PostCreationSubmitData {
  content: string;
  media?: PostCreationMediaItem[];
  postType: PostType | string;
  region?: string;
  department?: string;
}

export type MemberEmailPoolMode = 'employee' | 'co-admin';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isOrganizationItem(value: unknown): value is OrganizationItem {
  return isRecord(value) && typeof value._id === 'string' && typeof value.name === 'string';
}

export function extractApiMessage(err: unknown): string | undefined {
  if (axios.isAxiosError(err)) {
    const data: unknown = err.response?.data;
    if (isRecord(data)) {
      if (typeof data.message === 'string') return data.message;
      if (typeof data.error === 'string') return data.error;
    }
  }
  return undefined;
}

export function getErrorMessage(err: unknown, fallback: string): string {
  const apiMessage = extractApiMessage(err);
  if (apiMessage) return apiMessage;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function getAxiosPageError(
  err: unknown,
  fallback: string,
  forbiddenMessage: string
): string {
  if (axios.isAxiosError(err)) {
    if (err.response) {
      if (err.response.status === 401) return 'Your session has expired. Please log in again.';
      if (err.response.status === 403) return forbiddenMessage;
      const apiMsg = extractApiMessage(err);
      if (apiMsg) return apiMsg;
    } else if (err.request) {
      return 'Unable to connect to the server. Please check your internet connection.';
    } else if (err.message) {
      return err.message;
    }
  } else if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export function parseAndValidateEmails(
  rawInput: string,
  maxCount: number,
  roleLabel: string
): { emails: string[]; error: string | null } {
  const emails = rawInput
    .split(/[,\n]/)
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);

  const invalidEmails = emails.filter((email) => !EMAIL_REGEX.test(email));
  if (invalidEmails.length > 0) {
    return { emails: [], error: `Invalid email format: ${invalidEmails.join(', ')}` };
  }

  if (emails.length > maxCount) {
    return { emails: [], error: `Maximum ${maxCount} ${roleLabel} emails allowed` };
  }

  return { emails, error: null };
}

export function mergeUpdatedPost(posts: DashboardPost[], updatedPost: PostDto): DashboardPost[] {
  return posts.map((p) =>
    p._id === updatedPost._id ? { ...p, ...updatedPost, comments: p.comments || [], author: p.author } : p
  );
}

export function applyPostReaction(
  posts: DashboardPost[],
  postId: string,
  payload: ReactionUpdatePayload,
  currentUserId: string | null
): DashboardPost[] {
  return posts.map((p) => (p._id === postId ? applyReactionUpdateToPost(p, payload, currentUserId) : p));
}

export function prependPostComment(
  posts: DashboardPost[],
  postId: string,
  newComment: CommentDto
): DashboardPost[] {
  return posts.map((p) =>
    p._id === postId
      ? {
          ...p,
          comments: deduplicateComments([newComment, ...(p.comments || [])]),
          commentCount: (p.commentCount || 0) + 1,
        }
      : p
  );
}

export function replacePostComment(
  posts: DashboardPost[],
  postId: string,
  updatedComment: CommentDto
): DashboardPost[] {
  return posts.map((p) =>
    p._id === postId
      ? { ...p, comments: (p.comments || []).map((c) => (c._id === updatedComment._id ? updatedComment : c)) }
      : p
  );
}

export function removePostComment(
  posts: DashboardPost[],
  postId: string,
  deletedComment: CommentItem
): DashboardPost[] {
  return posts.map((p) =>
    p._id === postId
      ? {
          ...p,
          comments: (p.comments || []).filter((c) => c._id !== deletedComment._id),
          commentCount: Math.max(0, (p.commentCount || 0) - 1),
        }
      : p
  );
}
