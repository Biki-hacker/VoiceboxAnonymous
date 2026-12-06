import axios from 'axios';
import { supabase } from '../../../supabaseClient';
import { api } from '../../../utils/axios';
import { uploadMedia } from '../../../utils/uploadMedia';
import { isRecord } from '../../../utils/dashboardPostHelpers';
import type { DashboardPost } from '../../../types/dashboard';
import type { OrganizationItem, PostStatItem } from '../../../types/models';
import {
  type MemberEmailPoolMode,
  type PostCreationSubmitData,
  extractApiMessage,
  getErrorMessage,
  isOrganizationItem,
  parseAndValidateEmails,
} from './adminApiHelpers';

export function extractOrgIdFromWsPayload(parsed: unknown): string | undefined {
  if (!isRecord(parsed) || !isRecord(parsed.payload)) return undefined;
  const rawOrg = parsed.payload.organization ?? parsed.payload.organizationId;
  if (typeof rawOrg === 'string') return rawOrg;
  if (isRecord(rawOrg) && typeof rawOrg._id === 'string') return rawOrg._id;
  return undefined;
}

export async function verifyAdminSession(): Promise<{ email: string; role: string } | null> {
  const storedEmail = localStorage.getItem('email');
  const storedRole = localStorage.getItem('role');
  const storedToken = localStorage.getItem('token');
  if (!storedEmail || !storedRole || !storedToken || storedRole !== 'admin') {
    return null;
  }
  const response = await api.get<{ success?: boolean }>('/auth/verify-status', {
    params: { email: storedEmail },
    headers: { Authorization: `Bearer ${storedToken}` },
  });
  if (!response.data.success) {
    return null;
  }
  return { email: storedEmail, role: storedRole };
}

export async function fetchAdminOrganizationsApi(): Promise<OrganizationItem[]> {
  const storedToken = localStorage.getItem('token');
  if (!storedToken) {
    throw new Error('No authentication token found. Please log in again.');
  }
  const response = await api.get<{ success?: boolean; message?: string; data?: OrganizationItem[] }>(
    '/organizations/by-admin',
    {
      headers: { Authorization: `Bearer ${storedToken}`, 'Cache-Control': 'no-cache', Pragma: 'no-cache' },
      validateStatus: (s) => s < 500,
    }
  );
  if (!response.data) throw new Error('No data received from server');
  if (!response.data.success) throw new Error(response.data.message || 'Failed to fetch organizations');
  return Array.isArray(response.data.data) ? response.data.data : [];
}

export async function fetchOrgFeedAndStatsApi(orgId: string): Promise<{
  stats: PostStatItem[];
  posts: DashboardPost[];
}> {
  const [statsRes, postsRes] = await Promise.all([
    api.get<PostStatItem[] | null>(`/posts/stats/${orgId}`, { validateStatus: (s) => s < 500 }).catch(() => ({ data: null })),
    api.get<DashboardPost[]>(`/posts/org/${orgId}`, { validateStatus: (s) => s < 500 }).catch(() => ({ data: [] as DashboardPost[] })),
  ]);
  return {
    stats: Array.isArray(statsRes?.data) ? statsRes.data : [],
    posts: Array.isArray(postsRes?.data) ? postsRes.data : [],
  };
}

export async function deleteOrganizationWithAuthApi(
  org: OrganizationItem,
  adminEmail: string,
  confirmName: string,
  password: string
): Promise<void> {
  if (confirmName !== org.name) {
    throw new Error(`VALIDATION:Incorrect organization name. Please type "${org.name}".`);
  }
  if (!password) {
    throw new Error('VALIDATION:Password is required.');
  }
  const { error: verifyErr } = await supabase.auth.signInWithPassword({ email: adminEmail, password });
  if (verifyErr) {
    throw new Error('PASSWORD_ERROR:Incorrect password.');
  }
  try {
    await api.delete(`/organizations/${org._id}`);
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && err.response) {
      throw new Error(extractApiMessage(err) || 'Failed to delete organization.');
    }
    throw new Error('Network error during deletion.');
  }
}

export async function updateMemberEmailPoolApi(
  activeOrg: OrganizationItem,
  mode: MemberEmailPoolMode,
  rawInput: string
): Promise<{ updatedOrgs?: OrganizationItem[]; updatedOrg?: OrganizationItem }> {
  const maxCount = mode === 'employee' ? 25 : 5;
  const label = mode === 'employee' ? 'employee' : 'admin';
  const { emails, error: validationError } = parseAndValidateEmails(rawInput, maxCount, label);
  if (validationError) throw new Error(validationError);

  const orgId = activeOrg._id;
  if (!orgId || !/^[0-9a-fA-F]{24}$/.test(orgId)) {
    throw new Error(`Invalid organization ID format: ${orgId}`);
  }

  if (mode === 'employee') {
    const { data: orgsData } = await api.get<{ data?: OrganizationItem[] }>('/organizations/by-admin');
    const updatedOrgs = Array.isArray(orgsData.data) ? orgsData.data : [];
    const currentOrg = updatedOrgs.find((o) => o._id === orgId);
    if (!currentOrg) {
      throw new Error(`Organization "${activeOrg.name}" (${orgId}) no longer exists or you no longer have access to it`);
    }

    const response = await api.put<{ success?: boolean; message?: string }>(
      `/organizations/${orgId}/emails`,
      { emails },
      { headers: { 'Content-Type': 'application/json' }, withCredentials: true, validateStatus: (s) => s < 500 }
    );
    if (response.status === 404) throw new Error(`Organization "${activeOrg.name}" (${orgId}) not found.`);
    if (!response.data?.success) throw new Error(response.data?.message || 'Failed to update emails');

    const emailEntries = emails.map((email) => ({ email }));
    return {
      updatedOrgs: updatedOrgs.map((o) => (o._id === orgId ? { ...o, employeeEmails: emailEntries } : o)),
      updatedOrg: { ...currentOrg, employeeEmails: emailEntries },
    };
  }

  await api.put(`/organizations/${orgId}/coadmin-emails`, { emails });
  const { data: updatedOrg } = await api.get<OrganizationItem>(`/organizations/${orgId}`);
  return { updatedOrg };
}

export async function fetchCoAdminOrgsApi(): Promise<OrganizationItem[]> {
  const response = await api.get<OrganizationItem[] | OrganizationItem | { success?: boolean; data?: OrganizationItem[] }>(
    '/organizations/coadmin',
    { headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` }, withCredentials: true }
  );
  const respData = response.data;
  if (Array.isArray(respData)) return respData;
  if (isRecord(respData) && respData.success) return Array.isArray(respData.data) ? respData.data : [];
  if (isOrganizationItem(respData)) return [respData];
  return [];
}

export async function createAdminPostApi(orgId: string, postData: PostCreationSubmitData): Promise<void> {
  const mediaUrls: string[] = [];
  if (postData.media && postData.media.length > 0) {
    for (const item of postData.media) {
      const fileUrl = await uploadMedia(item.file);
      if (fileUrl) mediaUrls.push(fileUrl);
    }
  }
  await api.post('/posts', {
    content: postData.content,
    postType: postData.postType,
    orgId,
    isAnonymous: false,
    mediaUrls,
    region: postData.region || '',
    department: postData.department || '',
  });
}

export function formatDeleteOrgError(err: unknown): string {
  const msg = getErrorMessage(err, 'An unexpected error occurred.');
  if (msg.startsWith('VALIDATION:')) return msg.slice('VALIDATION:'.length);
  if (msg.startsWith('PASSWORD_ERROR:')) return msg.slice('PASSWORD_ERROR:'.length);
  return msg;
}
