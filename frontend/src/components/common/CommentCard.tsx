import React from 'react';
import { motion } from 'framer-motion';
import {
  UserCircleIcon,
  PencilSquareIcon,
  TrashIcon,
  PaperClipIcon,
} from '@heroicons/react/24/outline';
import { formatDistanceToNow } from 'date-fns';
import ReactionButton, { type ReactionUpdatePayload } from './ReactionButton';
import type { ReactionType } from '../../types/models';
import type { CommentItem } from './CommentSection';

const REACTION_TYPES: ReactionType[] = ['like', 'love', 'laugh', 'angry'];

export interface CommentCardProps {
  comment: CommentItem;
  postId: string;
  canEdit: boolean;
  canDelete: boolean;
  canPin: boolean;
  isPinning: boolean;
  onEdit: (comment: CommentItem) => void;
  onDelete: (comment: CommentItem) => void;
  onTogglePin: (e: React.MouseEvent<HTMLButtonElement>, comment: CommentItem) => void;
  onReactionUpdate: (payload: ReactionUpdatePayload) => void;
}

const isCommentEdited = (comment: CommentItem): boolean => {
  if (comment.updatedAt === comment.createdAt) {
    return false;
  }
  const timeDiff = new Date(comment.updatedAt).getTime() - new Date(comment.createdAt).getTime();
  return timeDiff > 60000;
};

const renderCommentBody = (comment: CommentItem): string => {
  const commentText = comment.text || comment.content;
  if (typeof commentText === 'string' && commentText.trim()) {
    return commentText;
  }
  if (commentText && typeof commentText === 'object' && commentText.isEncrypted) {
    return '[Encrypted comment]';
  }
  return '[Invalid comment]';
};

const CommentCard: React.FC<CommentCardProps> = ({
  comment,
  postId,
  canEdit,
  canDelete,
  canPin,
  isPinning,
  onEdit,
  onDelete,
  onTogglePin,
  onReactionUpdate,
}) => {
  const authorObj =
    typeof comment.author === 'object' && comment.author !== null ? comment.author : null;
  const isAdminComment = comment.createdByRole === 'admin' || authorObj?.role === 'admin';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex space-x-2 group"
    >
      <div className="flex-shrink-0">
        <UserCircleIcon className="h-8 w-8 text-gray-400" />
      </div>
      <div className="flex-1">
        <div className="bg-gray-100 dark:bg-slate-700 rounded-lg p-3">
          <div className="flex justify-between items-start">
            <div>
              <div className="flex items-center gap-2">
                {comment.isPinned && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800 mr-2">
                    <PaperClipIcon className="h-4 w-4 mr-1 text-yellow-500" /> Pinned
                  </span>
                )}
                {isAdminComment ? (
                  <span className="inline-block px-1.5 py-0.5 text-[10px] rounded-full font-medium bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-300">
                    Admin
                  </span>
                ) : (
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {authorObj?.name || comment.userName || 'User'}
                  </p>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                {isCommentEdited(comment) && ' (edited)'}
              </p>
            </div>

            {(canEdit || canDelete || canPin) && (
              <div className="flex space-x-1">
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => onEdit(comment)}
                    className="text-gray-500 hover:text-blue-500 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-slate-600"
                    title="Edit comment"
                    aria-label="Edit comment"
                  >
                    <PencilSquareIcon className="h-4 w-4" />
                  </button>
                )}
                {canPin && (
                  <button
                    type="button"
                    onClick={(e) => onTogglePin(e, comment)}
                    disabled={isPinning}
                    className={`text-gray-500 hover:text-yellow-600 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-slate-600 transition-all duration-200 ${
                      comment.isPinned ? 'text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20' : ''
                    } ${isPinning ? 'opacity-50 cursor-not-allowed' : ''}`}
                    title={comment.isPinned ? 'Unpin Comment' : 'Pin Comment'}
                    aria-label={comment.isPinned ? 'Unpin comment' : 'Pin comment'}
                  >
                    {isPinning ? (
                      <svg
                        className="animate-spin h-4 w-4 text-yellow-600"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                    ) : (
                      <PaperClipIcon className="h-4 w-4" />
                    )}
                  </button>
                )}
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => onDelete(comment)}
                    className="text-gray-500 hover:text-red-500 p-1 rounded-full hover:bg-gray-200 dark:hover:bg-slate-600"
                    title="Delete comment"
                    aria-label="Delete comment"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <p className="mt-1 text-sm text-gray-800 dark:text-gray-200">
            {renderCommentBody(comment)}
          </p>

          <div className="mt-2 flex items-center space-x-2">
            {REACTION_TYPES.map((reactionType) => (
              <ReactionButton
                key={reactionType}
                type={reactionType}
                count={comment.reactions?.[reactionType] ?? 0}
                postId={postId}
                commentId={comment._id}
                onReactionUpdate={onReactionUpdate}
                size="sm"
              />
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default CommentCard;
