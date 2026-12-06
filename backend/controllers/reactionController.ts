import type { Request, Response } from 'express';
import mongoose, { type Types } from 'mongoose';
import Post, { type IReactionDetail } from '../models/Post';
import { checkOrgAccess, getBroadcaster, getParam } from '../services/orgAccessService';
import {
  formatReactionsSafe,
  isReactionType,
  VALID_REACTION_TYPES,
} from '../services/postSanitizer';
import type { ReactionType } from '../../shared/contracts';

const applyReactionToggle = (
  getDetail: (type: ReactionType) => IReactionDetail | undefined,
  ensureDetail: (type: ReactionType) => IReactionDetail,
  targetType: ReactionType,
  userId: Types.ObjectId
): { count: number; hasReacted: boolean } => {
  let existingReactionType: ReactionType | null = null;
  for (const rType of VALID_REACTION_TYPES) {
    if (getDetail(rType)?.users.some((id) => id.equals(userId))) {
      existingReactionType = rType;
      break;
    }
  }

  if (existingReactionType && existingReactionType !== targetType) {
    const existing = getDetail(existingReactionType);
    if (existing) {
      const existingIndex = existing.users.findIndex((id) => id.equals(userId));
      if (existingIndex !== -1) {
        existing.users.splice(existingIndex, 1);
        existing.count = Math.max(0, existing.count - 1);
      }
    }
  }

  const target = ensureDetail(targetType);
  const userIndex = target.users.findIndex((id) => id.equals(userId));

  if (userIndex === -1) {
    target.users.push(userId);
    target.count += 1;
  } else {
    target.users.splice(userIndex, 1);
    target.count = Math.max(0, target.count - 1);
  }

  return {
    count: target.count,
    hasReacted: userIndex === -1,
  };
};

/** Return reaction counts and current user's reaction state for a post or comment. */
export const getReactionStatus = async (req: Request, res: Response): Promise<Response> => {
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

    if (commentId) {
      const comment = post.comments.id(commentId);
      if (!comment) {
        return res.status(404).json({ message: 'Comment not found' });
      }
      return res.json(formatReactionsSafe(comment.reactions, userId));
    }

    return res.json(formatReactionsSafe(post.reactions, userId));
  } catch (err) {
    console.error('Error getting reaction status:', err);
    return res.status(500).json({ message: 'Error fetching reaction status' });
  }
};

export const getReactions = getReactionStatus;

/** Toggle or switch the authenticated user's reaction on a post within a transaction. */
export const reactToPost = async (req: Request, res: Response): Promise<Response> => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    if (!req.user) {
      await session.abortTransaction();
      return res.status(401).json({ message: 'Authentication required' });
    }
    const postId = getParam(req, 'postId');
    const type = (req.body as { type?: unknown } | undefined)?.type;
    const userId = req.user._id;

    if (!isReactionType(type)) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Invalid reaction type' });
    }

    const post = await Post.findById(postId).session(session);
    if (!post) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Post not found' });
    }

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess) {
      await session.abortTransaction();
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const { count, hasReacted } = applyReactionToggle(
      (rType) => post.reactions[rType],
      (rType) => post.reactions[rType],
      type,
      userId
    );

    post.markModified('reactions');
    await post.save({ session });
    await session.commitTransaction();

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      const safeReactions = formatReactionsSafe(post.reactions, null);
      broadcastMessage({
        type: 'REACTION_UPDATED',
        payload: {
          entityType: 'post',
          entityId: post._id.toString(),
          postId: post._id.toString(),
          reactions: safeReactions,
          reactionsSummary: safeReactions,
          organizationId: post.orgId.toString(),
          updatedAt: new Date().toISOString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      type,
      count,
      hasReacted,
      message: hasReacted ? 'Reaction added successfully' : 'Reaction removed successfully',
    });
  } catch (err) {
    await session.abortTransaction();
    console.error('Reaction error:', err);
    return res.status(500).json({ message: 'Error reacting to post' });
  } finally {
    session.endSession();
  }
};

/** Toggle or switch the authenticated user's reaction on a comment within a transaction. */
export const reactToComment = async (req: Request, res: Response): Promise<Response> => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    if (!req.user) {
      await session.abortTransaction();
      return res.status(401).json({ message: 'Authentication required' });
    }
    const postId = getParam(req, 'postId');
    const commentId = getParam(req, 'commentId');
    const type = (req.body as { type?: unknown } | undefined)?.type;
    const userId = req.user._id;

    if (!isReactionType(type)) {
      await session.abortTransaction();
      return res.status(400).json({ message: 'Invalid reaction type' });
    }

    const post = await Post.findById(postId).session(session);
    if (!post) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Post not found' });
    }

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess) {
      await session.abortTransaction();
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      await session.abortTransaction();
      return res.status(404).json({ message: 'Comment not found' });
    }

    const commentReactionsRecord =
      comment.reactions instanceof Map
        ? undefined
        : (comment.reactions as Partial<Record<ReactionType, IReactionDetail>> | undefined);

    const reactionsMap =
      comment.reactions instanceof Map
        ? comment.reactions
        : new Map<string, IReactionDetail>(
            VALID_REACTION_TYPES.map((t) => [
              t,
              commentReactionsRecord?.[t] || { count: 0, users: [] },
            ])
          );

    const { count, hasReacted } = applyReactionToggle(
      (rType) => reactionsMap.get(rType),
      (rType) => {
        let entry = reactionsMap.get(rType);
        if (!entry) {
          entry = { count: 0, users: [] };
          reactionsMap.set(rType, entry);
        }
        return entry;
      },
      type,
      userId
    );

    comment.reactions = reactionsMap;
    post.markModified('comments');
    await post.save({ session });
    await session.commitTransaction();

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      const safeReactions = formatReactionsSafe(comment.reactions, null);
      broadcastMessage({
        type: 'REACTION_UPDATED',
        payload: {
          entityType: 'comment',
          entityId: comment._id.toString(),
          postId: post._id.toString(),
          commentId: comment._id.toString(),
          reactions: safeReactions,
          reactionsSummary: safeReactions,
          organizationId: post.orgId.toString(),
          updatedAt: new Date().toISOString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      type,
      count,
      hasReacted,
      message: hasReacted ? 'Reaction added successfully' : 'Reaction removed successfully',
    });
  } catch (err) {
    await session.abortTransaction();
    console.error('Error reacting to comment:', err);
    return res.status(500).json({ message: 'Error reacting to comment' });
  } finally {
    session.endSession();
  }
};
