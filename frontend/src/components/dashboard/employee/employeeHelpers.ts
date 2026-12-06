import axios from 'axios';
import type { PostCreationData } from '../../PostCreation';
import type { CommentItem } from '../../common/CommentSection';
import type { DashboardPost } from '../../../types/dashboard';
import type { CommentDto, OrganizationItem, PostType } from '../../../types/models';
import { api } from '../../../utils/axios';
import {
  applyWsFeedEvent,
  deduplicateComments,
  isRecord,
} from '../../../utils/dashboardPostHelpers';
import { uploadMedia } from '../../../utils/uploadMedia';

export type AllowedPostType = Exclude<PostType, 'poll'>;

export const ORG_VERIFICATION_ERROR_MSG =
  'Probably the admin edited the employee email list or deleted the organization';

const ALLOWED_POST_TYPES: readonly AllowedPostType[] = [
  'feedback',
  'complaint',
  'suggestion',
  'public',
];

export const isAllowedPostType = (value: string): value is AllowedPostType =>
  (ALLOWED_POST_TYPES as readonly string[]).includes(value);

export const extractApiMessage = (err: unknown): string | undefined => {
  if (axios.isAxiosError(err)) {
    const data: unknown = err.response?.data;
    if (isRecord(data) && typeof data.message === 'string') {
      return data.message;
    }
  }
  return undefined;
};

export const getErrorMessage = (err: unknown, fallback: string): string => {
  const apiMessage = extractApiMessage(err);
  if (apiMessage) return apiMessage;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
};

export async function verifyOrgEmailAccess(email: string, orgId: string): Promise<boolean> {
  try {
    const res = await api.get<{ success?: boolean; data?: { isVerified?: boolean } }>(
      `/organizations/${orgId}/verify-email`,
      { params: { email } }
    );
    return Boolean(res.data?.success && res.data?.data?.isVerified);
  } catch (err: unknown) {
    console.error('Error verifying email with organization:', err);
    return false;
  }
}

export async function fetchOrgName(orgId: string): Promise<string> {
  try {
    const res = await api.get<OrganizationItem>(`/organizations/${orgId}`);
    if (res.data?.name) {
      localStorage.setItem('organizationName', res.data.name);
      return res.data.name;
    }
    return '';
  } catch (err: unknown) {
    console.error('Error fetching organization details:', err);
    return ORG_VERIFICATION_ERROR_MSG;
  }
}

export async function fetchOrgPosts(orgId: string, token: string): Promise<DashboardPost[]> {
  const response = await api.get<DashboardPost[] | { posts?: DashboardPost[]; data?: DashboardPost[] }>(
    `/posts/org/${orgId}`,
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    }
  );

  let postsData: DashboardPost[] = [];
  if (Array.isArray(response.data)) {
    postsData = response.data;
  } else if (response.data && Array.isArray(response.data.posts)) {
    postsData = response.data.posts;
  } else if (response.data && Array.isArray(response.data.data)) {
    postsData = response.data.data;
  }

  return [...postsData].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );
}

export async function createEmployeePost(
  postData: PostCreationData,
  organizationId: string
): Promise<DashboardPost> {
  const mediaUrls: string[] = [];
  if (postData.media && postData.media.length > 0) {
    for (const mediaItem of postData.media) {
      const fileUrl = await uploadMedia(mediaItem.file);
      if (fileUrl) mediaUrls.push(fileUrl);
    }
  }

  const response = await api.post<DashboardPost>('/posts', {
    content: postData.content.trim(),
    postType: postData.postType,
    mediaUrls,
    region: postData.region || '',
    department: postData.department || '',
    orgId: organizationId.trim(),
    isAnonymous: true,
  });

  postData.media?.forEach((media) => {
    if (media.preview) URL.revokeObjectURL(media.preview);
  });

  return response.data;
}

export function addCommentToPostList(
  posts: DashboardPost[],
  postId: string,
  newComment: CommentDto
): DashboardPost[] {
  return posts.map((post) => {
    if (post._id !== postId) return post;
    const existing = post.comments || [];
    const exists = existing.some((c) => c?._id === newComment._id);
    const sorted = deduplicateComments([newComment, ...existing]).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return {
      ...post,
      comments: sorted,
      commentCount: exists ? post.commentCount : (post.commentCount ?? existing.length) + 1,
    };
  });
}

export function parseEmployeeWsMessage(
  message: unknown,
  currentSelectedOrgId: string
): unknown | null {
  const parsed: unknown = typeof message === 'string' ? JSON.parse(message) : message;
  if (!isRecord(parsed) || typeof parsed.type !== 'string' || !isRecord(parsed.payload)) return null;

  const payload = parsed.payload;
  const rawOrgId = payload.organization ?? payload.organizationId;
  const msgOrgId =
    typeof rawOrgId === 'string' || typeof rawOrgId === 'number' ? String(rawOrgId) : undefined;
  if (msgOrgId !== currentSelectedOrgId.toString()) return null;

  if (parsed.type === 'POST_CREATED' || parsed.type === 'POST_UPDATED') {
    const postObj = payload.post ?? payload;
    if (!isRecord(postObj) || typeof postObj.content !== 'string') return null;
  }
  return parsed;
}

export function applyEmployeeWsMessage(
  prev: DashboardPost[],
  message: unknown,
  currentSelectedOrgId: string
): DashboardPost[] {
  const parsed = parseEmployeeWsMessage(message, currentSelectedOrgId);
  if (!parsed) return prev;
  const currentUserId = localStorage.getItem('userId') ?? undefined;
  const result = applyWsFeedEvent(prev, parsed, currentUserId);
  return result.handled ? result.nextPosts : prev;
}

export type AuthCheckOutcome =
  | { status: 'ok'; email: string; orgId: string }
  | { status: 'unverified_email' }
  | { status: 'redirect_verify'; email: string; orgId: string }
  | { status: 'redirect_signin'; message: string; clearStorage?: boolean };

export async function verifyEmployeeSession(): Promise<AuthCheckOutcome> {
  const storedEmail = localStorage.getItem('email');
  const storedRole = localStorage.getItem('role');
  const storedToken = localStorage.getItem('token');
  const storedOrgId = localStorage.getItem('orgId')?.trim();

  if (!storedEmail || !storedRole || !storedToken || !storedOrgId || storedRole !== 'employee') {
    return { status: 'redirect_signin', message: 'Employee access required. Please sign in.' };
  }

  const isEmailValid = await verifyOrgEmailAccess(storedEmail, storedOrgId);
  if (!isEmailValid) {
    return { status: 'unverified_email' };
  }

  const response = await api.get<{ success?: boolean; data?: { verified?: boolean } }>(
    '/auth/verify-status',
    {
      params: { email: storedEmail },
      headers: { Authorization: `Bearer ${storedToken}` },
    }
  );

  if (!response.data.success) {
    return { status: 'redirect_signin', message: 'Session expired. Please sign in again.', clearStorage: true };
  }

  if (!response.data.data?.verified) {
    return { status: 'redirect_verify', email: storedEmail, orgId: storedOrgId };
  }

  return { status: 'ok', email: storedEmail, orgId: storedOrgId };
}

export function removeCommentFromPostList(
  posts: DashboardPost[],
  postId: string,
  deletedComment: CommentItem
): DashboardPost[] {
  return posts.map((post) =>
    post._id === postId
      ? {
          ...post,
          comments: (post.comments || []).filter((c) => c._id !== deletedComment._id),
          commentCount: Math.max(0, (post.commentCount ?? (post.comments?.length || 1)) - 1),
        }
      : post
  );
}
