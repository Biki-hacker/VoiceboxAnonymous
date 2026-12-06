import { useCallback, useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/axios';
import useWebSocket from './useWebSocket';
import type { ReactionUpdatePayload } from '../components/common/ReactionButton';
import type { CommentItem } from '../components/common/CommentSection';
import type { DashboardPost } from '../types/dashboard';
import type { CommentDto, OrganizationItem, PostDto, PostStatItem } from '../types/models';
import { applyWsFeedEvent, sortPosts } from '../utils/dashboardPostHelpers';
import {
  type AdminErrorState,
  type AdminLoadingState,
  type AdminUserData,
  type MemberEmailPoolMode,
  type PostCreationSubmitData,
  applyPostReaction,
  extractApiMessage,
  getAxiosPageError,
  getErrorMessage,
  mergeUpdatedPost,
  prependPostComment,
  removePostComment,
  replacePostComment,
} from '../components/dashboard/admin/adminApiHelpers';
import {
  createAdminPostApi,
  deleteOrganizationWithAuthApi,
  extractOrgIdFromWsPayload,
  fetchAdminOrganizationsApi,
  fetchCoAdminOrgsApi,
  fetchOrgFeedAndStatsApi,
  formatDeleteOrgError,
  updateMemberEmailPoolApi,
  verifyAdminSession,
} from '../components/dashboard/admin/adminOrgService';

const WS_URL: string = import.meta.env.VITE_WS_URL || 'ws://localhost:5000';

export function useAdminDashboard() {
  const navigate = useNavigate();
  const { logout, authToken } = useAuth();

  const [userData, setUserData] = useState<AdminUserData | null>(null);
  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [selectedOrg, setSelectedOrg] = useState<OrganizationItem | null>(null);
  const [stats, setStats] = useState<PostStatItem[]>([]);
  const [posts, setPosts] = useState<DashboardPost[]>([]);
  const [loading, setLoading] = useState<AdminLoadingState>({ orgList: true, orgDetails: false, modal: false, deleteOrg: {} });
  const [error, setError] = useState<AdminErrorState>({ page: null, modal: null, coAdminOrgs: null });
  const [coAdminOrgs, setCoAdminOrgs] = useState<OrganizationItem[]>([]);
  const [loadingCoAdminOrgs, setLoadingCoAdminOrgs] = useState<boolean>(false);
  const [pinningPostId, setPinningPostId] = useState<string | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState<boolean>(false);
  const [isPosting, setIsPosting] = useState<boolean>(false);
  const [isUpdatingEmails, setIsUpdatingEmails] = useState<boolean>(false);

  const selectedOrgRef = useRef<OrganizationItem | null>(null);
  const selectRequestIdRef = useRef<number>(0);

  const clearModalError = useCallback(() => setError((prev) => ({ ...prev, modal: null })), []);
  const setModalError = useCallback((message: string | null) => setError((prev) => ({ ...prev, modal: message })), []);

  const handleWebSocketMessage = useCallback((message: unknown) => {
    const activeOrgId = selectedOrgRef.current?._id;
    if (!activeOrgId) return;
    const parsed: unknown = typeof message === 'string'
      ? (() => { try { return JSON.parse(message) as unknown; } catch { return null; } })()
      : message;
    const msgOrgId = extractOrgIdFromWsPayload(parsed);
    if (!msgOrgId || msgOrgId !== activeOrgId) return;

    const currentUserId = localStorage.getItem('userId') ?? undefined;
    setPosts((prev) => {
      const result = applyWsFeedEvent(prev, parsed, currentUserId);
      return result.handled ? result.nextPosts : prev;
    });
  }, []);

  const { sendMessage } = useWebSocket(
    WS_URL,
    handleWebSocketMessage,
    useCallback(() => {
      const activeToken = authToken || localStorage.getItem('token');
      const activeOrgId = selectedOrgRef.current?._id;
      return activeToken && activeOrgId
        ? { type: 'AUTH', token: activeToken, organizationId: activeOrgId, role: 'admin' }
        : null;
    }, [authToken]),
    undefined,
    useCallback((wsError: Event) => {
      console.error('WebSocket error:', wsError);
    }, [])
  );

  useEffect(() => {
    selectedOrgRef.current = selectedOrg;
    const activeToken = authToken || localStorage.getItem('token');
    if (activeToken && selectedOrg?._id) {
      sendMessage({ type: 'AUTH', token: activeToken, organizationId: selectedOrg._id, role: 'admin' });
    }
  }, [selectedOrg, authToken, sendMessage]);

  useEffect(() => {
    let active = true;
    const checkSession = async (): Promise<void> => {
      try {
        const verified = await verifyAdminSession();
        if (!active) return;
        if (verified) setUserData(verified);
        else {
          localStorage.clear();
          navigate('/signin', { state: { message: 'Admin access required. Please sign in.' } });
        }
      } catch (authErr: unknown) {
        console.error('Auth verification failed:', authErr);
        localStorage.clear();
        navigate('/signin', { state: { message: 'Authentication failed. Please sign in again.' } });
      }
    };
    void checkSession();
    return () => { active = false; };
  }, [navigate]);

  const selectOrganization = useCallback(async (org: OrganizationItem | null): Promise<void> => {
    const requestId = ++selectRequestIdRef.current;
    selectedOrgRef.current = org;
    setSelectedOrg(org);
    if (!org?._id) {
      setPosts([]);
      setStats([]);
      setLoading((prev) => ({ ...prev, orgDetails: false }));
      return;
    }
    setLoading((prev) => ({ ...prev, orgDetails: true }));
    setError((prev) => ({ ...prev, page: null }));
    setPosts([]);
    setStats([]);
    try {
      const { stats: nextStats, posts: nextPosts } = await fetchOrgFeedAndStatsApi(org._id);
      if (requestId !== selectRequestIdRef.current) return;
      setStats(nextStats);
      setPosts(sortPosts(nextPosts));
    } catch (err: unknown) {
      if (requestId !== selectRequestIdRef.current) return;
      if (axios.isAxiosError(err) && err.response?.status === 404) {
        setError((prev) => ({ ...prev, page: null }));
        return;
      }
      setError((prev) => ({
        ...prev,
        page: getAxiosPageError(err, `Failed to load details for ${org.name || 'the organization'}.`, 'You do not have permission to view this organization.'),
      }));
      setPosts([]);
      setStats([]);
    } finally {
      if (requestId === selectRequestIdRef.current) setLoading((prev) => ({ ...prev, orgDetails: false }));
    }
  }, []);

  const fetchOrganizationsList = useCallback(async (): Promise<void> => {
    if (!userData) return;
    setLoading((prev) => ({ ...prev, orgList: true }));
    setError((prev) => ({ ...prev, page: null }));
    try {
      const orgs = await fetchAdminOrganizationsApi();
      setOrganizations(orgs);
      const current = selectedOrgRef.current;
      const existingMatch = current ? orgs.find((o) => o._id === current._id) : undefined;
      if (existingMatch) {
        selectedOrgRef.current = existingMatch;
        setSelectedOrg(existingMatch);
      } else {
        await selectOrganization(orgs[0] ?? null);
      }
    } catch (err: unknown) {
      setError((prev) => ({
        ...prev,
        page: getAxiosPageError(err, 'Failed to load organizations. Please try again.', 'You do not have permission to view organizations.'),
      }));
      setOrganizations([]);
      await selectOrganization(null);
    } finally {
      setLoading((prev) => ({ ...prev, orgList: false }));
    }
  }, [userData, selectOrganization]);

  useEffect(() => {
    if (userData) void fetchOrganizationsList();
  }, [userData, fetchOrganizationsList]);

  const refreshSelectedOrgPosts = useCallback(async (): Promise<void> => {
    const activeOrg = selectedOrgRef.current;
    if (!activeOrg) return;
    setLoading((prev) => ({ ...prev, orgDetails: true }));
    setError((prev) => ({ ...prev, page: null }));
    try {
      const { stats: nextStats, posts: nextPosts } = await fetchOrgFeedAndStatsApi(activeOrg._id);
      setPosts(sortPosts(nextPosts));
      setStats(nextStats);
    } catch {
      setError((prev) => ({ ...prev, page: 'Failed to refresh posts. Please try again.' }));
    } finally {
      setLoading((prev) => ({ ...prev, orgDetails: false }));
    }
  }, []);

  const createOrganization = useCallback(async (name: string): Promise<boolean> => {
    const trimmed = name.trim();
    if (!trimmed || !userData) {
      setModalError('Organization name cannot be empty.');
      return false;
    }
    setLoading((prev) => ({ ...prev, modal: true }));
    clearModalError();
    try {
      const res = await api.post<OrganizationItem>('/organizations', { name: trimmed, adminEmail: userData.email });
      await selectOrganization(res.data);
      await fetchOrganizationsList();
      return true;
    } catch (err: unknown) {
      setModalError(extractApiMessage(err) || 'Failed to create organization.');
      return false;
    } finally {
      setLoading((prev) => ({ ...prev, modal: false }));
    }
  }, [userData, selectOrganization, fetchOrganizationsList, clearModalError, setModalError]);

  const deleteOrganization = useCallback(async (org: OrganizationItem, confirmName: string, password: string): Promise<boolean> => {
    if (!userData) return false;
    clearModalError();
    setLoading((prev) => ({ ...prev, deleteOrg: { ...prev.deleteOrg, [org._id]: true } }));
    try {
      await deleteOrganizationWithAuthApi(org, userData.email, confirmName, password);
      if (selectedOrgRef.current?._id === org._id) selectedOrgRef.current = null;
      await fetchOrganizationsList();
      return true;
    } catch (err: unknown) {
      setModalError(formatDeleteOrgError(err));
      return false;
    } finally {
      setLoading((prev) => ({ ...prev, deleteOrg: { ...prev.deleteOrg, [org._id]: false } }));
    }
  }, [userData, fetchOrganizationsList, clearModalError, setModalError]);

  const updateVerificationFields = useCallback(async (fields: string[]): Promise<boolean> => {
    const activeOrg = selectedOrgRef.current;
    if (!activeOrg) return false;
    setLoading((prev) => ({ ...prev, modal: true }));
    clearModalError();
    try {
      await api.patch(`/organizations/${activeOrg._id}`, { verificationFields: fields });
      const updatedOrg: OrganizationItem = { ...activeOrg, verificationFields: fields };
      setSelectedOrg(updatedOrg);
      setOrganizations((orgs) => orgs.map((o) => (o._id === updatedOrg._id ? updatedOrg : o)));
      return true;
    } catch (err: unknown) {
      setModalError(extractApiMessage(err) || 'Failed to update parameters.');
      return false;
    } finally {
      setLoading((prev) => ({ ...prev, modal: false }));
    }
  }, [clearModalError, setModalError]);

  const updateMemberEmails = useCallback(async (mode: MemberEmailPoolMode, rawInput: string): Promise<boolean> => {
    const activeOrg = selectedOrgRef.current;
    if (!activeOrg) return false;
    setIsUpdatingEmails(true);
    clearModalError();
    try {
      const { updatedOrgs, updatedOrg } = await updateMemberEmailPoolApi(activeOrg, mode, rawInput);
      if (updatedOrgs) setOrganizations(updatedOrgs);
      if (updatedOrg) {
        setSelectedOrg(updatedOrg);
        if (!updatedOrgs) setOrganizations((orgs) => orgs.map((o) => (o._id === updatedOrg._id ? updatedOrg : o)));
      }
      return true;
    } catch (err: unknown) {
      setModalError(getErrorMessage(err, `Failed to update ${mode === 'employee' ? 'employee' : 'admin'} emails`));
      return false;
    } finally {
      setIsUpdatingEmails(false);
    }
  }, [clearModalError, setModalError]);

  const fetchCoAdminOrganizations = useCallback(async (): Promise<void> => {
    setLoadingCoAdminOrgs(true);
    setError((prev) => ({ ...prev, coAdminOrgs: null }));
    try {
      const orgs = await fetchCoAdminOrgsApi();
      setCoAdminOrgs(orgs);
      if (orgs.length === 0) setError((prev) => ({ ...prev, coAdminOrgs: 'You are not listed as a co-admin for any organizations.' }));
    } catch (err: unknown) {
      setError((prev) => ({ ...prev, coAdminOrgs: `Error: ${getErrorMessage(err, 'Failed to load co-admin organizations')}` }));
      setCoAdminOrgs([]);
    } finally {
      setLoadingCoAdminOrgs(false);
    }
  }, []);

  const createPost = useCallback(async (postData: PostCreationSubmitData): Promise<{ success: boolean; error?: string }> => {
    const activeOrg = selectedOrgRef.current;
    if (!activeOrg) return { success: false, error: 'No organization selected' };
    setIsPosting(true);
    try {
      await createAdminPostApi(activeOrg._id, postData);
      await refreshSelectedOrgPosts();
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: getErrorMessage(err, 'Failed to create post') };
    } finally {
      setIsPosting(false);
    }
  }, [refreshSelectedOrgPosts]);

  const deletePost = useCallback(async (postId: string): Promise<boolean> => {
    const activeOrg = selectedOrgRef.current;
    if (!activeOrg || !postId) return false;
    setIsDeletingPost(true);
    try {
      const storedToken = localStorage.getItem('token');
      if (!storedToken) throw new Error('No authentication token found');
      await api.delete(`/posts/${postId}`, {
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${storedToken}` },
        data: { organizationId: activeOrg._id },
      });
      setPosts((prev) => prev.filter((p) => p._id !== postId));
      const statsRes = await api.get<PostStatItem[]>(`/posts/stats/${activeOrg._id}`);
      setStats(Array.isArray(statsRes.data) ? statsRes.data : []);
      return true;
    } catch (err: unknown) {
      setError((prev) => ({ ...prev, page: extractApiMessage(err) || 'Failed to delete post.' }));
      return false;
    } finally {
      setIsDeletingPost(false);
    }
  }, []);

  const togglePinPost = useCallback(async (post: DashboardPost): Promise<void> => {
    setPinningPostId(post._id);
    setPosts((prev) => sortPosts(prev.map((p) => (p._id === post._id ? { ...p, isPinned: !p.isPinned } : p))));
    try {
      const res = await api.post<{ post?: DashboardPost }>(`/posts/${post._id}/pin`);
      const updated = res.data.post;
      if (updated) setPosts((prev) => sortPosts(prev.map((p) => (p._id === post._id ? { ...p, isPinned: updated.isPinned } : p))));
    } catch {
      setPosts((prev) => sortPosts(prev.map((p) => (p._id === post._id ? { ...p, isPinned: post.isPinned } : p))));
      setError((prev) => ({ ...prev, page: 'Failed to pin/unpin post.' }));
    } finally {
      setPinningPostId(null);
    }
  }, []);

  const handlePostUpdated = useCallback((updated: PostDto) => setPosts((prev) => mergeUpdatedPost(prev, updated)), []);
  const handleReactionUpdate = useCallback((postId: string, payload: ReactionUpdatePayload) => {
    const userId = localStorage.getItem('userId');
    setPosts((prev) => applyPostReaction(prev, postId, payload, userId));
  }, []);
  const handleCommentAdded = useCallback((postId: string, c: CommentDto) => setPosts((prev) => prependPostComment(prev, postId, c)), []);
  const handleCommentUpdated = useCallback((postId: string, c: CommentDto) => setPosts((prev) => replacePostComment(prev, postId, c)), []);
  const handleCommentDeleted = useCallback((postId: string, c: CommentItem) => setPosts((prev) => removePostComment(prev, postId, c)), []);
  const handleLogout = useCallback(() => { void logout(); navigate('/signin'); }, [logout, navigate]);

  return {
    userData, organizations, selectedOrg, stats, posts, loading, error,
    coAdminOrgs, loadingCoAdminOrgs, pinningPostId, isDeletingPost, isPosting, isUpdatingEmails,
    clearModalError, setModalError, selectOrganization, refreshSelectedOrgPosts,
    createOrganization, deleteOrganization, updateVerificationFields, updateMemberEmails,
    fetchCoAdminOrganizations, createPost, deletePost, togglePinPost,
    handlePostUpdated, handleReactionUpdate, handleCommentAdded, handleCommentUpdated, handleCommentDeleted, handleLogout,
  };
}
