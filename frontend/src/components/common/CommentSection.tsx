import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { motion, AnimatePresence } from 'framer-motion';
import { PaperAirplaneIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { api } from '../../utils/axios';
import { useAuth } from '../../context/AuthContext';
import type { ReactionUpdatePayload } from './ReactionButton';
import DeletionConfirmation from '../DeletionConfirmation';
import CommentEditModal from './CommentEditModal';
import CommentCard from './CommentCard';
import type {
  CommentDto,
  OrganizationItem,
  OrganizationSummaryDto,
  ReactionSummary,
  ReactionType,
  ReactionsMap,
  SafeAuthorDto,
} from '../../types/models';

export interface EncryptedCommentText { isEncrypted?: boolean; }
export interface CommentAuthor extends SafeAuthorDto { name?: string; }

export interface CommentItem extends Omit<CommentDto, 'text' | 'author' | 'reactions'> {
  text?: string | EncryptedCommentText;
  content?: string | EncryptedCommentText;
  author: string | CommentAuthor | null;
  userId?: string;
  userName?: string;
  reactions: Partial<Record<ReactionType, ReactionSummary | number>>;
}

interface CommentApiResponse { comment?: CommentDto; }

export interface CommentSectionProps {
  postId: string;
  comments?: CommentItem[];
  organizationId?: string;
  selectedOrg?: OrganizationItem | OrganizationSummaryDto | null;
  onCommentAdded?: (comment: CommentDto) => void;
  onCommentUpdated?: (comment: CommentDto) => void;
  onCommentDeleted?: (comment: CommentItem) => void;
  className?: string;
}

const ALL_REACTION_TYPES: ReactionType[] = ['like', 'love', 'laugh', 'angry'];

const CommentSection: React.FC<CommentSectionProps> = ({
  postId,
  comments: initialComments = [],
  onCommentAdded,
  onCommentUpdated,
  onCommentDeleted,
  className = '',
}) => {
  const [comments, setComments] = useState<CommentItem[]>(initialComments);
  const [newComment, setNewComment] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [deletingComment, setDeletingComment] = useState<CommentItem | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const [commentToEdit, setCommentToEdit] = useState<CommentItem | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSubmitting, setEditSubmitting] = useState<boolean>(false);
  const [pinningComment, setPinningComment] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState<number>(5);
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    setComments(initialComments);
    setVisibleCount(5);
  }, [initialComments]);

  const currentUserId = user?._id || user?.id || localStorage.getItem('userId');
  const isAdmin = (user?.role || localStorage.getItem('role')) === 'admin';

  const isCurrentUserComment = (comment: CommentItem): boolean => {
    if (typeof comment?.isAuthor === 'boolean') return comment.isAuthor;
    const authorId = typeof comment.author === 'string' ? comment.author : comment.author?._id;
    return Boolean(currentUserId && (authorId === currentUserId || comment.userId === currentUserId));
  };

  const handleSubmitComment = async (e: React.FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    if (!newComment.trim() || isSubmitting) return;
    try {
      setIsSubmitting(true);
      const response = await api.post<CommentApiResponse | CommentDto>(`/posts/${postId}/comments`, { text: newComment });
      const data = response.data;
      const newCommentData: CommentDto = 'comment' in data && data.comment ? data.comment : (data as CommentDto);
      setComments((prev) => [newCommentData, ...prev]);
      onCommentAdded?.(newCommentData);
      setNewComment('');
      commentInputRef.current?.focus();
    } catch (error: unknown) {
      console.error('Error submitting comment:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveEdit = async (text: string): Promise<void> => {
    if (!commentToEdit) return;
    setEditSubmitting(true);
    setEditError(null);
    try {
      const response = await api.put<CommentApiResponse | CommentDto>(`/posts/${postId}/comments/${commentToEdit._id}`, { text });
      const data = response.data;
      const updated: CommentDto = 'comment' in data && data.comment ? data.comment : (data as CommentDto);
      setComments((prev) => prev.map((c) => (c._id === updated._id ? updated : c)));
      setEditModalOpen(false);
      setCommentToEdit(null);
      onCommentUpdated?.(updated);
    } catch (error: unknown) {
      const message = axios.isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
      setEditError(message || 'Failed to update comment.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleDeleteComment = async (): Promise<void> => {
    if (!deletingComment || isDeleting) return;
    try {
      setIsDeleting(true);
      await api.delete(`/posts/${postId}/comments/${deletingComment._id}`);
      const removed = deletingComment;
      setComments((prev) => prev.filter((c) => c._id !== removed._id));
      setDeletingComment(null);
      onCommentDeleted?.(removed);
    } catch (error: unknown) {
      console.error('Error deleting comment:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleTogglePin = async (e: React.MouseEvent<HTMLButtonElement>, comment: CommentItem): Promise<void> => {
    e.stopPropagation();
    setPinError(null);
    setPinningComment(comment._id);
    const prevPinned = comment.isPinned;
    try {
      setComments((prev) => prev.map((c) => (c._id === comment._id ? { ...c, isPinned: !prevPinned } : c)));
      const response = await api.post<CommentApiResponse>(`/posts/${postId}/comments/${comment._id}/pin`);
      if (response.data.comment) {
        const nextPinned = response.data.comment.isPinned;
        setComments((prev) => prev.map((c) => (c._id === comment._id ? { ...c, isPinned: nextPinned } : c)));
      }
    } catch (err: unknown) {
      setComments((prev) => prev.map((c) => (c._id === comment._id ? { ...c, isPinned: prevPinned } : c)));
      const message = axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message : undefined;
      setPinError(message || 'Failed to pin/unpin comment');
    } finally {
      setPinningComment(null);
    }
  };

  const handleReactionUpdate = ({ type, commentId, isReacted, count }: ReactionUpdatePayload): void => {
    setComments((prev) =>
      prev.map((comment) => {
        if (comment._id !== commentId) return comment;
        const updatedReactions: Partial<ReactionsMap> = {};
        for (const rType of ALL_REACTION_TYPES) {
          const existing = comment.reactions?.[rType];
          const existingCount = typeof existing === 'number' ? existing : existing?.count || 0;
          const existingUsers = typeof existing === 'object' && existing !== null && 'users' in existing ? existing.users : [];
          if (rType === type) {
            updatedReactions[rType] = { count: count || 0, hasReacted: isReacted || false, users: existingUsers };
          } else if (existing !== undefined) {
            updatedReactions[rType] = { count: existingCount, hasReacted: false, users: existingUsers };
          }
        }
        return { ...comment, reactions: updatedReactions };
      })
    );
  };

  const sortedComments = [...comments].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const deletingPreview = deletingComment
    ? typeof deletingComment.text === 'string'
      ? deletingComment.text
      : typeof deletingComment.content === 'string'
        ? deletingComment.content
        : ''
    : '';

  return (
    <div className={`space-y-4 ${className}`}>
      <form onSubmit={handleSubmitComment} className="flex items-start space-x-2">
        <div className="flex-shrink-0"><UserCircleIcon className="h-8 w-8 text-gray-400" /></div>
        <div className="flex-1 relative">
          <input
            ref={commentInputRef}
            type="text"
            value={newComment}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewComment(e.target.value)}
            placeholder="Write a comment..."
            className="w-full px-3 py-2 bg-gray-100 dark:bg-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-slate-400"
            disabled={isSubmitting}
          />
          <button type="submit" disabled={!newComment.trim() || isSubmitting} aria-label="Submit comment" className="absolute right-2 top-1/2 transform -translate-y-1/2 text-blue-500 hover:text-blue-600 disabled:opacity-50 disabled:cursor-not-allowed">
            <PaperAirplaneIcon className="h-5 w-5" />
          </button>
        </div>
      </form>

      <div className="space-y-3 max-h-96 overflow-y-auto custom-scrollbar pr-2">
        {pinError && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-red-700 dark:text-red-300">{pinError}</span>
              <button type="button" onClick={() => setPinError(null)} aria-label="Dismiss pin error" className="text-red-400 hover:text-red-600 dark:hover:text-red-300">✕</button>
            </div>
          </motion.div>
        )}

        <AnimatePresence>
          {sortedComments.slice(0, visibleCount).map((comment) => {
            const isOwner = isCurrentUserComment(comment);
            return (
              <CommentCard
                key={comment._id}
                comment={comment}
                postId={postId}
                canEdit={isOwner}
                canDelete={Boolean(isOwner || isAdmin)}
                canPin={isAdmin}
                isPinning={pinningComment === comment._id}
                onEdit={(c) => { setCommentToEdit(c); setEditModalOpen(true); setEditError(null); }}
                onDelete={setDeletingComment}
                onTogglePin={handleTogglePin}
                onReactionUpdate={handleReactionUpdate}
              />
            );
          })}
        </AnimatePresence>

        {sortedComments.length === 0 && (
          <div className="text-center py-4 text-sm text-gray-500 dark:text-gray-400">No comments yet. Be the first to comment!</div>
        )}

        {visibleCount < sortedComments.length && (
          <div className="flex justify-center mt-2">
            <button type="button" onClick={() => setVisibleCount((prev) => Math.min(prev + 5, sortedComments.length))} className="px-4 py-1.5 text-sm font-medium bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors">
              Load more comments...
            </button>
          </div>
        )}
      </div>

      <DeletionConfirmation isOpen={!!deletingComment} onClose={() => setDeletingComment(null)} onConfirm={handleDeleteComment} title="Delete Comment" itemType="comment" itemPreview={deletingPreview} confirmButtonText="Delete" isDeleting={isDeleting} />
      <CommentEditModal isOpen={editModalOpen} onClose={() => { setEditModalOpen(false); setCommentToEdit(null); }} comment={commentToEdit} onSave={handleSaveEdit} isSubmitting={editSubmitting} error={editError} />
    </div>
  );
};

export default CommentSection;
