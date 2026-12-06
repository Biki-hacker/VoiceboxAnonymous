import React from 'react';
import { motion } from 'framer-motion';
import { ArrowPathIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import type { CommentItem } from '../../common/CommentSection';
import type { ReactionUpdatePayload } from '../../common/ReactionButton';
import DashboardPostCard from '../DashboardPostCard';
import { NothingToShow } from '../DashboardPrimitives';
import PostFiltersBar from '../PostFiltersBar';
import type { DashboardPost, PostFilterState } from '../../../types/dashboard';
import type { CommentDto } from '../../../types/models';
import { extractAuthorId } from '../../../utils/dashboardPostHelpers';

export interface EmployeeFeedSectionProps {
  posts: DashboardPost[];
  totalFilteredCount: number;
  filters: PostFilterState;
  onFiltersChange: (nextFilters: PostFilterState) => void;
  onResetFilters: () => void;
  regions: string[];
  departments: string[];
  isLoading: boolean;
  error: string | null;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
  onEditPost: (post: DashboardPost) => void;
  onDeletePost: (post: DashboardPost) => void;
  onOpenMedia: (url: string, type: 'image' | 'video') => void;
  onReactionUpdate: (postId: string, payload: ReactionUpdatePayload) => void;
  onCommentAdded: (postId: string, comment: CommentDto) => void;
  onCommentUpdated: (postId: string, comment: CommentDto) => void;
  onCommentDeleted: (postId: string, comment: CommentItem) => void;
}

const EmployeeFeedSection: React.FC<EmployeeFeedSectionProps> = ({
  posts,
  totalFilteredCount,
  filters,
  onFiltersChange,
  onResetFilters,
  regions,
  departments,
  isLoading,
  error,
  currentPage,
  totalPages,
  onPageChange,
  onRefresh,
  onEditPost,
  onDeletePost,
  onOpenMedia,
  onReactionUpdate,
  onCommentAdded,
  onCommentUpdated,
  onCommentDeleted,
}) => {
  const currentUserId = localStorage.getItem('userId');

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-lg"
    >
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Posts</h2>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Refresh posts"
            className="h-10 min-w-[110px] px-3 flex items-center justify-center rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ml-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {isLoading ? (
              <span className="flex items-center">
                <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" aria-hidden="true" />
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
          onFiltersChange={onFiltersChange}
          onReset={onResetFilters}
          regions={regions}
          departments={departments}
          idPrefix="employee-posts"
        />
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex">
            <ExclamationTriangleIcon className="h-5 w-5 text-red-400" aria-hidden="true" />
            <div className="ml-3">
              <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" aria-hidden="true" />
          <span className="ml-3 text-gray-600 dark:text-slate-300">Loading posts...</span>
        </div>
      ) : totalFilteredCount === 0 ? (
        <NothingToShow message="No posts found." />
      ) : (
        <div className="space-y-4">
          {posts.map((post, idx) => {
            const authorId = extractAuthorId(post.author);
            const isOwnPost = Boolean(
              post.isAuthor || (currentUserId && authorId && authorId === currentUserId)
            );

            return (
              <DashboardPostCard
                key={post._id}
                post={post}
                index={idx}
                canPin={false}
                canEdit={isOwnPost}
                canDelete={isOwnPost}
                onEdit={onEditPost}
                onDelete={onDeletePost}
                onOpenMedia={onOpenMedia}
                onReactionUpdate={onReactionUpdate}
                onCommentAdded={onCommentAdded}
                onCommentUpdated={onCommentUpdated}
                onCommentDeleted={onCommentDeleted}
              />
            );
          })}

          {totalPages > 0 && (
            <nav aria-label="Posts pagination" className="flex justify-center items-center gap-2 mt-6">
              <button
                type="button"
                onClick={() => onPageChange(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="px-2 py-1 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                &lt;
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
                <button
                  key={page}
                  type="button"
                  onClick={() => onPageChange(page)}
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
                onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="px-2 py-1 rounded bg-gray-200 dark:bg-slate-700 text-gray-700 dark:text-gray-200 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                &gt;
              </button>
            </nav>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default EmployeeFeedSection;
