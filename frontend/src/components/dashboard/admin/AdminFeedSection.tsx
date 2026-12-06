import React, { useEffect, useMemo, useState } from 'react';
import { ArrowPathIcon } from '@heroicons/react/24/outline';
import { DashboardCard, NothingToShow } from '../DashboardPrimitives';
import PostFiltersBar from '../PostFiltersBar';
import DashboardPostCard from '../DashboardPostCard';
import type { ReactionUpdatePayload } from '../../common/ReactionButton';
import type { CommentItem } from '../../common/CommentSection';
import type { DashboardPost, PostFilterState } from '../../../types/dashboard';
import type { CommentDto, OrganizationItem } from '../../../types/models';
import {
  DEFAULT_POST_FILTERS,
  extractAuthorId,
  filterAndSortPosts,
} from '../../../utils/dashboardPostHelpers';

const POSTS_PER_PAGE = 20;

export interface AdminFeedSectionProps {
  posts: DashboardPost[];
  selectedOrg: OrganizationItem;
  loading: boolean;
  pinningPostId: string | null;
  deletingPostId: string | null;
  isDeletingPost: boolean;
  onRefresh: () => void;
  onEditPost: (post: DashboardPost) => void;
  onTogglePinPost: (post: DashboardPost) => void;
  onDeletePost: (post: DashboardPost) => void;
  onOpenMedia: (url: string, type: 'image' | 'video') => void;
  onReactionUpdate: (postId: string, payload: ReactionUpdatePayload) => void;
  onCommentAdded: (postId: string, comment: CommentDto) => void;
  onCommentUpdated: (postId: string, comment: CommentDto) => void;
  onCommentDeleted: (postId: string, comment: CommentItem) => void;
}

const AdminFeedSection: React.FC<AdminFeedSectionProps> = ({
  posts,
  selectedOrg,
  loading,
  pinningPostId,
  deletingPostId,
  isDeletingPost,
  onRefresh,
  onEditPost,
  onTogglePinPost,
  onDeletePost,
  onOpenMedia,
  onReactionUpdate,
  onCommentAdded,
  onCommentUpdated,
  onCommentDeleted,
}) => {
  const [filters, setFilters] = useState<PostFilterState>({ ...DEFAULT_POST_FILTERS });
  const [currentPage, setCurrentPage] = useState<number>(1);

  const uniqueRegions = useMemo(
    () => [...new Set(posts.map((p) => p.region).filter((r): r is string => Boolean(r)))],
    [posts]
  );

  const uniqueDepartments = useMemo(
    () => [...new Set(posts.map((p) => p.department).filter((d): d is string => Boolean(d)))],
    [posts]
  );

  const filteredPosts = useMemo(() => filterAndSortPosts(posts, filters), [posts, filters]);
  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));

  const paginatedPosts = useMemo(
    () => filteredPosts.slice((currentPage - 1) * POSTS_PER_PAGE, currentPage * POSTS_PER_PAGE),
    [filteredPosts, currentPage]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, posts]);

  const currentUserId = localStorage.getItem('userId');
  const isAdminRole = localStorage.getItem('role') === 'admin';

  const isPostAuthor = (post: DashboardPost): boolean => {
    if (typeof post.isAuthor === 'boolean') return post.isAuthor;
    const authorId = extractAuthorId(post.author);
    return Boolean(currentUserId && authorId === currentUserId);
  };

  return (
    <DashboardCard className="p-4 sm:p-6">
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-4 justify-between">
          <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-slate-100">
            Posts Overview
          </h3>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh posts"
            title="Refresh Posts"
            className="h-10 min-w-[110px] px-3 flex items-center justify-center rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {loading ? (
              <span className="flex items-center">
                <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                Refreshing...
              </span>
            ) : (
              <span className="flex items-center">
                <ArrowPathIcon className="h-5 w-5 mr-2" aria-hidden="true" />
                Refresh
              </span>
            )}
          </button>
        </div>

        <PostFiltersBar
          filters={filters}
          onFiltersChange={setFilters}
          regions={uniqueRegions}
          departments={uniqueDepartments}
          onReset={() => setFilters({ ...DEFAULT_POST_FILTERS })}
          idPrefix="admin-posts"
        />
      </div>

      {loading ? (
        <div className="text-center py-10">
          <svg
            className="animate-spin h-6 w-6 text-blue-600 dark:text-blue-500 mx-auto"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
            <path
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              className="opacity-75"
            />
          </svg>
        </div>
      ) : filteredPosts.length === 0 ? (
        <NothingToShow
          message={
            posts.length === 0
              ? 'No posts found for this organization.'
              : 'No posts match the current filters.'
          }
        />
      ) : (
        <div className="space-y-4">
          {paginatedPosts
            .filter((post) => Boolean(post && post._id))
            .map((post, idx) => (
              <DashboardPostCard
                key={post._id}
                post={post}
                index={idx}
                selectedOrg={selectedOrg}
                canEdit={isPostAuthor(post)}
                canPin={isAdminRole}
                canDelete={isPostAuthor(post) || isAdminRole}
                isPinning={pinningPostId === post._id}
                isDeleting={isDeletingPost && deletingPostId === post._id}
                onEdit={onEditPost}
                onTogglePin={onTogglePinPost}
                onDelete={onDeletePost}
                onOpenMedia={onOpenMedia}
                onReactionUpdate={onReactionUpdate}
                onCommentAdded={onCommentAdded}
                onCommentUpdated={onCommentUpdated}
                onCommentDeleted={onCommentDeleted}
              />
            ))}

          <nav aria-label="Posts pagination" className="flex justify-center items-center gap-2 mt-6">
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
              disabled={currentPage === 1}
              aria-label="Previous page"
              className="px-2.5 py-1 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              &lt;
            </button>
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                aria-label={`Page ${page}`}
                aria-current={currentPage === page ? 'page' : undefined}
                className={`px-3 py-1 rounded font-medium mx-0.5 focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                  currentPage === page
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-200'
                }`}
              >
                {page}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={currentPage === totalPages}
              aria-label="Next page"
              className="px-2.5 py-1 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              &gt;
            </button>
          </nav>
        </div>
      )}
    </DashboardCard>
  );
};

export default AdminFeedSection;
