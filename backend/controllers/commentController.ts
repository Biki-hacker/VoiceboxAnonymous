import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import Post, { type IComment } from '../models/Post';
import { encrypt } from '../utils/cryptoUtils';
import { checkOrgAccess, getBroadcaster, getParam } from '../services/orgAccessService';
import {
  safeDecryptPostDoc,
  safeDecryptText,
  sanitizeComment,
  sanitizePost,
} from '../services/postSanitizer';

/** Add an encrypted comment to a post and broadcast `COMMENT_CREATED`. */
export const commentOnPost = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const post = await Post.findById(getParam(req, 'postId'));
    if (!post) {
      return res.status(404).json({
        success: false,
        message: 'Post not found',
        code: 'POST_NOT_FOUND',
      });
    }

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess) {
      return res.status(403).json({
        success: false,
        message: access.message || 'Access denied',
        code: 'FORBIDDEN',
      });
    }

    const text = (req.body as { text?: unknown } | undefined)?.text;
    if (!text || typeof text !== 'string' || text.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Comment text is required',
        code: 'COMMENT_TEXT_REQUIRED',
      });
    }

    const encryptedText = await encrypt(text.trim());
    const createdByRole = access.isOrgModerator ? 'admin' : req.user.role || 'employee';
    const commentId = new mongoose.Types.ObjectId();
    const now = new Date();

    const newComment: IComment = {
      _id: commentId,
      text: encryptedText,
      author: req.user._id,
      createdByRole,
      createdAt: now,
      updatedAt: now,
      isPinned: false,
      reactions: {
        like: { count: 0, users: [] },
        love: { count: 0, users: [] },
        laugh: { count: 0, users: [] },
        angry: { count: 0, users: [] },
      },
    };

    post.comments.push(newComment);
    const savedPost = await post.save();
    await safeDecryptPostDoc(savedPost);

    const safePost = sanitizePost(savedPost, req.user._id);
    const safeAddedComment =
      safePost.comments.find((c) => c._id === commentId.toString()) ||
      sanitizeComment({ ...newComment, text: text.trim() }, req.user._id);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      const wsComment = sanitizeComment({ ...newComment, text: text.trim() }, null);
      broadcastMessage({
        type: 'COMMENT_CREATED',
        payload: {
          postId: post._id.toString(),
          comment: wsComment,
          organizationId: post.orgId.toString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Comment added successfully',
      comment: safeAddedComment,
      post: {
        _id: safePost._id,
        comments: safePost.comments,
      },
    });
  } catch (err) {
    console.error('Error adding comment:', err);
    return res.status(500).json({
      success: false,
      message: 'Error adding comment',
      code: 'COMMENT_ERROR',
    });
  }
};

export const addComment = commentOnPost;

/** Edit an existing comment owned by the authenticated author. */
export const editComment = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const postId = getParam(req, 'postId');
    const commentId = getParam(req, 'commentId');
    const text = (req.body as { text?: unknown } | undefined)?.text;

    if (!text || typeof text !== 'string' || text.trim() === '') {
      return res.status(400).json({ message: 'Comment text required' });
    }

    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    if (comment.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized to edit this comment' });
    }

    comment.text = await encrypt(text.trim());
    comment.updatedAt = new Date();
    await post.save();
    await safeDecryptPostDoc(post);

    const decryptedCommentText = await safeDecryptText(comment.text);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'COMMENT_UPDATED',
        payload: {
          postId: post._id.toString(),
          comment: sanitizeComment({ ...comment.toObject(), text: decryptedCommentText }, null),
          organizationId: post.orgId.toString(),
        },
      });
    }

    const safePost = sanitizePost(post, req.user._id);
    const safeComment = sanitizeComment(
      { ...comment.toObject(), text: decryptedCommentText },
      req.user._id
    );

    return res.status(200).json({
      message: 'Comment updated successfully',
      post: safePost,
      comment: safeComment,
    });
  } catch (err) {
    console.error('Edit comment error:', err);
    return res.status(500).json({ message: 'Error editing comment' });
  }
};

/** Delete a comment as the comment author or an organization moderator. */
export const deleteComment = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const postId = getParam(req, 'postId');
    const commentId = getParam(req, 'commentId');
    const userId = req.user._id;

    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const isAuthor = comment.author.toString() === userId.toString();
    if (!access.isOrgModerator && !isAuthor) {
      return res.status(403).json({ message: 'Unauthorized to delete this comment' });
    }

    const result = await Post.updateOne(
      { _id: postId },
      { $pull: { comments: { _id: commentId } } }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ message: 'Comment not found or already deleted' });
    }

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'COMMENT_DELETED',
        payload: {
          postId: post._id.toString(),
          commentId,
          organizationId: post.orgId.toString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Comment deleted successfully',
      deletedByAdmin: access.isOrgModerator && !isAuthor,
    });
  } catch (err) {
    console.error('Delete comment error:', err);
    return res.status(500).json({
      success: false,
      message: 'Error deleting comment',
      code: 'DELETE_COMMENT_ERROR',
    });
  }
};

const updateCommentPinState = async (
  req: Request,
  res: Response,
  targetState?: boolean
): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const postId = getParam(req, 'postId');
    const commentId = getParam(req, 'commentId');
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess || !access.isOrgModerator) {
      return res.status(403).json({
        success: false,
        message: 'Only organization administrators can pin/unpin comments',
      });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found' });
    }

    const nextPinned = targetState !== undefined ? targetState : !comment.isPinned;
    if (nextPinned) {
      post.comments.forEach((c) => {
        if (c._id.toString() !== commentId) {
          c.isPinned = false;
        }
      });
    }

    const originalUpdatedAt = comment.updatedAt;
    comment.isPinned = nextPinned;
    comment.updatedAt = originalUpdatedAt;
    await post.save({ timestamps: false });

    const decryptedText = await safeDecryptText(comment.text);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'COMMENT_UPDATED',
        payload: {
          postId: post._id.toString(),
          comment: sanitizeComment({ ...comment.toObject(), text: decryptedText }, null),
          organizationId: post.orgId.toString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: comment.isPinned ? 'Comment pinned successfully' : 'Comment unpinned successfully',
      comment: sanitizeComment({ ...comment.toObject(), text: decryptedText }, req.user._id),
    });
  } catch (err) {
    console.error('Toggle comment pin error:', err);
    return res.status(500).json({ success: false, message: 'Error toggling comment pin status' });
  }
};

/** Toggle the pinned status of a comment (organization moderators only). */
export const toggleCommentPin = (req: Request, res: Response): Promise<Response> =>
  updateCommentPinState(req, res);

/** Pin a comment within a post (organization moderators only). */
export const pinComment = (req: Request, res: Response): Promise<Response> =>
  updateCommentPinState(req, res, true);

/** Unpin a comment within a post (organization moderators only). */
export const unpinComment = (req: Request, res: Response): Promise<Response> =>
  updateCommentPinState(req, res, false);
