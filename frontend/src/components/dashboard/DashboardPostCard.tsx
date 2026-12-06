import React from 'react';
import { motion } from 'framer-motion';
import { PencilSquareIcon, TrashIcon, PaperClipIcon } from '@heroicons/react/24/outline';
import ReactionButton, { type ReactionUpdatePayload } from '../common/ReactionButton';
import CommentSection, { type CommentItem } from '../common/CommentSection';
import PostMediaGallery from './PostMediaGallery';
import type { DashboardPost } from '../../types/dashboard';
import type { CommentDto, OrganizationItem, OrganizationSummaryDto } from '../../types/models';
import { REACTION_TYPES, formatSafeDate, isPostEdited } from '../../utils/dashboardPostHelpers';

export interface DashboardPostCardProps {
  post: DashboardPost;
  index?: number;
  selectedOrg?: OrganizationItem | OrganizationSummaryDto | null;
  canPin?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  isPinning?: boolean;
  isDeleting?: boolean;
  onTogglePin?: (post: DashboardPost) => void;
  onEdit?: (post: DashboardPost) => void;
  onDelete?: (post: DashboardPost) => void;
  onOpenMedia: (url: string, type: 'image' | 'video') => void;
  onReactionUpdate?: (postId: string, payload: ReactionUpdatePayload) => void;
  onCommentAdded?: (postId: string, comment: CommentDto) => void;
  onCommentUpdated?: (postId: string, comment: CommentDto) => void;
  onCommentDeleted?: (postId: string, comment: CommentItem) => void;
}

const POST_TYPE_BADGE_CLASSES: Record<string, string> = {
  feedback: 'bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300',
  complaint: 'bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300',
  suggestion: 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-300',
};

const DEFAULT_TYPE_BADGE_CLASS =
  'bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300';

const ActionSpinner: React.FC<{ className: string }> = ({ className }) => (
  <svg
    className={`animate-spin h-4 w-4 ${className}`}
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    />
  </svg>
);

const DashboardPostCard: React.FC<DashboardPostCardProps> = ({
  post,
  index = 1,
  selectedOrg,
  canPin = false,
  canEdit = false,
  canDelete = false,
  isPinning = false,
  isDeleting = false,
  onTogglePin,
  onEdit,
  onDelete,
  onOpenMedia,
  onReactionUpdate,
  onCommentAdded,
  onCommentUpdated,
  onCommentDeleted,
}) => {
  const isAdminRole = post.createdByRole === 'admin' || post.author?.role === 'admin';
  const isCoAdminRole = post.createdByRole === 'co-admin' || post.author?.role === 'co-admin';
  const isModeratorRole = isAdminRole || isCoAdminRole;
  const roleLabel = isAdminRole ? 'Admin' : isCoAdminRole ? 'Co-Admin' : 'User';
  const edited = isPostEdited(post);
  const typeBadgeClass = POST_TYPE_BADGE_CLASSES[post.postType] ?? DEFAULT_TYPE_BADGE_CLASS;

  return (
    <motion.div
      className="bg-white dark:bg-slate-800/70 border border-gray-200 dark:border-slate-700 rounded-lg p-3 sm:p-4 hover:shadow-md dark:hover:shadow-slate-700/50 transition-shadow duration-200"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3) }}
    >
      <div className="flex justify-between items-start mb-1 sm:mb-2 gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {post.isPinned && (
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-300">
              <PaperClipIcon className="h-4 w-4 mr-1 text-yellow-500" aria-hidden="true" />
              Pinned
            </span>
          )}
          <span className={`inline-block px-2 py-0.5 sm:px-2.5 rounded-full text-xs font-medium tracking-wide ${typeBadgeClass}`}>
            {post.postType}
          </span>
          <span
            className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
              isModeratorRole
                ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
            }`}
          >
            {roleLabel}
          </span>
          {post.isAnonymous && (
            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
              Anonymous
            </span>
          )}
          {edited && (
            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-slate-300">
              Edited
            </span>
          )}
          {post.region && (
            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-sky-50 dark:bg-sky-900/30 text-sky-700 dark:text-sky-300">
              {post.region}
            </span>
          )}
          {post.department && (
            <span className="inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300">
              {post.department}
            </span>
          )}
        </div>

        {(canEdit || canPin || canDelete) && (
          <div className="flex items-center space-x-1 shrink-0">
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(post);
                }}
                className="text-gray-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-500 transition-colors p-1 rounded-full hover:bg-blue-50 dark:hover:bg-blue-900/20 focus:outline-none focus:ring-2 focus:ring-blue-500"
                title="Edit Post"
                aria-label="Edit post"
              >
                <PencilSquareIcon className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {canPin && onTogglePin && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePin(post);
                }}
                disabled={isPinning}
                className={`text-gray-400 dark:text-slate-500 hover:text-yellow-600 dark:hover:text-yellow-500 p-1 rounded-full hover:bg-yellow-50 dark:hover:bg-yellow-900/20 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-yellow-500 ${
                  post.isPinned ? 'text-yellow-600 dark:text-yellow-500 bg-yellow-50 dark:bg-yellow-900/20' : ''
                } ${isPinning ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={post.isPinned ? 'Unpin Post' : 'Pin Post'}
                aria-label={post.isPinned ? 'Unpin post' : 'Pin post'}
                aria-pressed={post.isPinned}
              >
                {isPinning ? (
                  <ActionSpinner className="text-yellow-600" />
                ) : (
                  <PaperClipIcon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(post);
                }}
                disabled={isDeleting}
                className="text-gray-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-500 transition-colors p-1 rounded-full hover:bg-red-50 dark:hover:bg-red-900/20 focus:outline-none focus:ring-2 focus:ring-red-500 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Delete Post"
                aria-label="Delete post"
              >
                {isDeleting ? (
                  <ActionSpinner className="text-red-500" />
                ) : (
                  <TrashIcon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            )}
          </div>
        )}
      </div>

      <p className="text-sm text-gray-800 dark:text-slate-200 mb-2 sm:mb-3 whitespace-pre-wrap break-words">
        {typeof post.content === 'string' ? post.content : '[Encrypted or invalid content]'}
      </p>

      {post.mediaUrls && post.mediaUrls.length > 0 && (
        <PostMediaGallery postId={post._id} mediaUrls={post.mediaUrls} onOpenMedia={onOpenMedia} />
      )}

      <div className="text-xs text-gray-600 dark:text-slate-300 border-t border-gray-100 dark:border-slate-700 pt-1.5 sm:pt-2 mt-1.5 sm:mt-2 flex flex-wrap gap-x-2 gap-y-1 items-center">
        <span className="text-gray-700 dark:text-slate-200">
          By: {isModeratorRole ? roleLabel : post.createdBy || 'User'}
        </span>
        {isModeratorRole && (
          <span className="px-1.5 py-0.5 text-[10px] bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-200 rounded-full">
            {roleLabel}
          </span>
        )}
        <span className="text-gray-400 dark:text-slate-500" aria-hidden="true">|</span>
        <span className="text-gray-600 dark:text-slate-300">
          {formatSafeDate(post.createdAt)}
          {edited && ' (edited)'}
        </span>
        <span className="hidden sm:inline text-gray-400 dark:text-slate-500" aria-hidden="true">|</span>
        <span className="block sm:inline mt-1 sm:mt-0 text-gray-600 dark:text-slate-300">
          Region: {post.region || 'N/A'}
        </span>
        <span className="hidden sm:inline text-gray-400 dark:text-slate-500" aria-hidden="true">|</span>
        <span className="block sm:inline text-gray-600 dark:text-slate-300">
          Dept: {post.department || 'N/A'}
        </span>
      </div>

      {post.reactions && Object.keys(post.reactions).length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3">
          {REACTION_TYPES.map((type) => {
            const reactionData = post.reactions?.[type];
            if (reactionData === undefined) return null;
            return (
              <ReactionButton
                key={type}
                type={type}
                count={reactionData}
                postId={post._id}
                onReactionUpdate={(payload) => onReactionUpdate?.(post._id, payload)}
              />
            );
          })}
        </div>
      )}

      <div className="mt-3">
        <CommentSection
          postId={post._id}
          comments={post.comments || []}
          selectedOrg={selectedOrg}
          onCommentAdded={(newComment) => onCommentAdded?.(post._id, newComment)}
          onCommentUpdated={(updatedComment) => onCommentUpdated?.(post._id, updatedComment)}
          onCommentDeleted={(deletedComment) => onCommentDeleted?.(post._id, deletedComment)}
        />
      </div>
    </motion.div>
  );
};

export default DashboardPostCard;
