import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import type { PostCreationData } from '../components/PostCreation';
import type { CommentItem } from '../components/common/CommentSection';
import type { ReactionUpdatePayload } from '../components/common/ReactionButton';
import {
  type AllowedPostType,
  ORG_VERIFICATION_ERROR_MSG,
  addCommentToPostList,
  applyEmployeeWsMessage,
  createEmployeePost,
  extractApiMessage,
  fetchOrgName,
  fetchOrgPosts,
  getErrorMessage,
  isAllowedPostType,
  removeCommentFromPostList,
  verifyEmployeeSession,
} from '../components/dashboard/employee/employeeHelpers';
import useWebSocket from './useWebSocket';
import type { DashboardPost, PostFilterState } from '../types/dashboard';
import type { CommentDto, PostDto } from '../types/models';
import { api } from '../utils/axios';
import {
  DEFAULT_POST_FILTERS,
  applyReactionUpdateToPost,
  filterAndSortPosts,
} from '../utils/dashboardPostHelpers';

export type EmployeeViewMode = 'dashboard' | 'create' | 'view' | 'polls';

export interface ViewingMediaState {
  isOpen: boolean;
  url: string | null;
  type: 'image' | 'video' | null;
}

const POSTS_PER_PAGE = 20;
const WS_URL: string = import.meta.env.VITE_WS_URL || 'ws://localhost:5000';

export function useEmployeeDashboard() {
  const navigate = useNavigate();

  const [employeeEmail, setEmployeeEmail] = useState('');
  const [organizationId, setOrganizationId] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [isEmailVerified, setIsEmailVerified] = useState(true);
  const [viewMode, setViewMode] = useState<EmployeeViewMode>('dashboard');

  const [posts, setPosts] = useState<DashboardPost[]>([]);
  const [hasLoadedPosts, setHasLoadedPosts] = useState(false);
  const [loading, setLoading] = useState({ posts: false, create: false });
  const [error, setError] = useState<string | null>(null);

  const [composerPostType, setComposerPostTypeState] = useState<AllowedPostType>('feedback');
  const [viewingMedia, setViewingMedia] = useState<ViewingMediaState>({ isOpen: false, url: null, type: null });
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [showOrgAccessModal, setShowOrgAccessModal] = useState(false);

  const [showDeletePostDialog, setShowDeletePostDialog] = useState(false);
  const [postToDelete, setPostToDelete] = useState<DashboardPost | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState(false);

  const [showEditPostModal, setShowEditPostModal] = useState(false);
  const [postToEdit, setPostToEdit] = useState<DashboardPost | null>(null);

  const [filters, setFilters] = useState<PostFilterState>(DEFAULT_POST_FILTERS);
  const [currentPage, setCurrentPage] = useState(1);
  const organizationIdRef = useRef(organizationId);

  const fetchPosts = useCallback(async (overrideOrgId?: string): Promise<void> => {
    setLoading((prev) => ({ ...prev, posts: true }));
    setError(null);
    try {
      const storedToken = localStorage.getItem('token');
      const orgIdToUse = overrideOrgId || organizationIdRef.current || localStorage.getItem('orgId')?.trim();
      if (!orgIdToUse) {
        setError('Organization ID not found. Please try refreshing the page.');
        setPosts([]);
        return;
      }
      if (!storedToken) {
        setError('Authentication token not found. Please sign in again.');
        navigate('/signin');
        return;
      }
      setPosts(await fetchOrgPosts(orgIdToUse, storedToken));
    } catch (err: unknown) {
      let errorMessage = 'Failed to fetch posts. Please try again later.';
      if (axios.isAxiosError(err) && err.response) {
        if (err.response.status === 401) {
          errorMessage = 'Session expired. Please sign in again.';
          navigate('/signin');
        } else {
          errorMessage = extractApiMessage(err) || errorMessage;
        }
      }
      setError(errorMessage);
      setPosts([]);
    } finally {
      setHasLoadedPosts(true);
      setLoading((prev) => ({ ...prev, posts: false }));
    }
  }, [navigate]);

  const handleWebSocketMessage = useCallback((message: unknown) => {
    const currentOrgId = organizationIdRef.current;
    if (!currentOrgId) return;
    try {
      setPosts((prev) => applyEmployeeWsMessage(prev, message, currentOrgId));
    } catch (wsError: unknown) {
      console.error('Error processing WebSocket message:', wsError);
    }
  }, []);

  const handleWsOpen = useCallback(() => {
    const storedToken = localStorage.getItem('token');
    const currentOrgId = organizationIdRef.current;
    return storedToken && currentOrgId
      ? { type: 'AUTH', token: storedToken, organizationId: currentOrgId, role: 'employee' }
      : null;
  }, []);

  const handleWsError = useCallback((wsError: Event) => {
    console.error('WebSocket error:', wsError);
  }, []);

  const { sendMessage } = useWebSocket(WS_URL, handleWebSocketMessage, handleWsOpen, undefined, handleWsError);

  useEffect(() => {
    organizationIdRef.current = organizationId;
    const storedToken = localStorage.getItem('token');
    if (storedToken && organizationId) {
      sendMessage({ type: 'AUTH', token: storedToken, organizationId, role: 'employee' });
    }
  }, [organizationId, sendMessage]);

  useEffect(() => {
    let cancelled = false;
    const runAuthCheck = async () => {
      try {
        const outcome = await verifyEmployeeSession();
        if (cancelled) return;
        if (outcome.status === 'redirect_signin') {
          if (outcome.clearStorage) localStorage.clear();
          navigate('/signin', { state: { message: outcome.message } });
          return;
        }
        if (outcome.status === 'unverified_email') {
          setIsEmailVerified(false);
          setOrganizationName(ORG_VERIFICATION_ERROR_MSG);
          return;
        }
        if (outcome.status === 'redirect_verify') {
          navigate('/employee/verify', {
            state: { message: 'Please complete your verification first.', email: outcome.email, orgId: outcome.orgId },
          });
          return;
        }
        setIsEmailVerified(true);
        setEmployeeEmail(outcome.email);
        setOrganizationId(outcome.orgId);
        organizationIdRef.current = outcome.orgId;
        const [orgName] = await Promise.all([fetchOrgName(outcome.orgId), fetchPosts(outcome.orgId)]);
        if (!cancelled && orgName) setOrganizationName(orgName);
      } catch (authError: unknown) {
        console.error('Auth verification failed:', authError);
        if (!cancelled) {
          localStorage.clear();
          navigate('/signin', { state: { message: 'Authentication failed. Please sign in again.' } });
        }
      }
    };
    void runAuthCheck();
    return () => { cancelled = true; };
  }, [navigate, fetchPosts]);

  useEffect(() => {
    if (isEmailVerified && organizationId && viewMode === 'view' && !hasLoadedPosts) {
      void fetchPosts(organizationId);
    }
  }, [isEmailVerified, organizationId, viewMode, hasLoadedPosts, fetchPosts]);

  const handleCreatePost = useCallback(async (postData: PostCreationData): Promise<DashboardPost | undefined> => {
    if (!postData.content.trim() && (!postData.media || postData.media.length === 0)) {
      setError('Post content or media is required');
      return undefined;
    }
    setLoading((prev) => ({ ...prev, create: true }));
    setError(null);
    try {
      const created = await createEmployeePost(postData, organizationId);
      await fetchPosts();
      setCurrentPage(1);
      setViewMode('view');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return created;
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Failed to create post. Please try again.'));
      throw err;
    } finally {
      setLoading((prev) => ({ ...prev, create: false }));
    }
  }, [organizationId, fetchPosts]);

  const requestDeletePost = useCallback((post: DashboardPost) => {
    setPostToDelete(post);
    setShowDeletePostDialog(true);
  }, []);

  const confirmDeletePost = useCallback(async (): Promise<void> => {
    if (!postToDelete) return;
    try {
      setIsDeletingPost(true);
      await api.delete(`/posts/${postToDelete._id}`);
      setPosts((prev) => prev.filter((post) => post._id !== postToDelete._id));
      setShowDeletePostDialog(false);
      setPostToDelete(null);
    } catch (err: unknown) {
      console.error('Error deleting post:', err);
      setError(extractApiMessage(err) || 'Failed to delete post. Please try again.');
    } finally {
      setIsDeletingPost(false);
    }
  }, [postToDelete]);

  const cancelDeletePost = useCallback(() => {
    setShowDeletePostDialog(false);
    setPostToDelete(null);
  }, []);

  const handlePostEdit = useCallback((post: DashboardPost) => {
    setPostToEdit(post);
    setShowEditPostModal(true);
  }, []);

  const closeEditModal = useCallback(() => {
    setShowEditPostModal(false);
    setPostToEdit(null);
  }, []);

  const handlePostUpdated = useCallback((updatedPost: PostDto) => {
    setPosts((prev) =>
      prev.map((post) =>
        post._id === updatedPost._id
          ? { ...post, ...updatedPost, comments: post.comments || [], author: post.author }
          : post
      )
    );
    setShowEditPostModal(false);
    setPostToEdit(null);
  }, []);

  const handleReactionUpdate = useCallback((postId: string, payload: ReactionUpdatePayload) => {
    const currentUserId = localStorage.getItem('userId');
    setPosts((prev) =>
      prev.map((post) => (post._id === postId ? applyReactionUpdateToPost(post, payload, currentUserId) : post))
    );
  }, []);

  const handleCommentAdded = useCallback((postId: string, newComment: CommentDto) => {
    setPosts((prev) => addCommentToPostList(prev, postId, newComment));
  }, []);

  const handleCommentUpdated = useCallback((postId: string, updatedComment: CommentDto) => {
    setPosts((prev) =>
      prev.map((post) =>
        post._id === postId
          ? { ...post, comments: (post.comments || []).map((c) => (c._id === updatedComment._id ? updatedComment : c)) }
          : post
      )
    );
  }, []);

  const handleCommentDeleted = useCallback((postId: string, deletedComment: CommentItem) => {
    setPosts((prev) => removeCommentFromPostList(prev, postId, deletedComment));
  }, []);

  const openViewPosts = useCallback(async () => {
    if (!isEmailVerified) {
      setShowOrgAccessModal(true);
      return;
    }
    try {
      await fetchPosts();
      setViewMode('view');
    } catch (fetchErr: unknown) {
      console.error('Error fetching posts:', fetchErr);
      setError('Failed to fetch posts. Please try again.');
    }
  }, [isEmailVerified, fetchPosts]);

  const setComposerPostType = useCallback((type: string) => {
    if (isAllowedPostType(type)) setComposerPostTypeState(type);
  }, []);

  const handleFiltersChange = useCallback((nextFilters: PostFilterState) => {
    setFilters(nextFilters);
    setCurrentPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_POST_FILTERS });
    setCurrentPage(1);
  }, []);

  const openMedia = useCallback((url: string, type: 'image' | 'video') => {
    setViewingMedia({ isOpen: true, url, type });
  }, []);

  const closeMedia = useCallback(() => {
    setViewingMedia({ isOpen: false, url: null, type: null });
  }, []);

  const regions = useMemo(
    () => Array.from(new Set(posts.map((p) => p.region).filter((r): r is string => Boolean(r)))),
    [posts]
  );

  const departments = useMemo(
    () => Array.from(new Set(posts.map((p) => p.department).filter((d): d is string => Boolean(d)))),
    [posts]
  );

  const filteredPosts = useMemo(() => filterAndSortPosts(posts, filters), [posts, filters]);
  const totalPages = Math.ceil(filteredPosts.length / POSTS_PER_PAGE);

  useEffect(() => {
    if (totalPages > 0 && currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);

  const paginatedPosts = useMemo(
    () => filteredPosts.slice((currentPage - 1) * POSTS_PER_PAGE, currentPage * POSTS_PER_PAGE),
    [filteredPosts, currentPage]
  );

  const logout = useCallback(() => {
    localStorage.clear();
    navigate('/signin');
  }, [navigate]);

  return {
    employeeEmail, organizationId, organizationName, isEmailVerified, viewMode, setViewMode,
    loading, error, composerPostType, setComposerPostType, viewingMedia, openMedia, closeMedia,
    isMobileSidebarOpen, setIsMobileSidebarOpen, showOrgAccessModal, setShowOrgAccessModal,
    showDeletePostDialog, postToDelete, isDeletingPost, showEditPostModal, postToEdit,
    filters, handleFiltersChange, resetFilters, regions, departments,
    filteredPostsCount: filteredPosts.length, paginatedPosts, currentPage, totalPages, setCurrentPage,
    fetchPosts, handleCreatePost, requestDeletePost, confirmDeletePost, cancelDeletePost,
    handlePostEdit, closeEditModal, handlePostUpdated, handleReactionUpdate,
    handleCommentAdded, handleCommentUpdated, handleCommentDeleted, openViewPosts, logout,
  };
}
