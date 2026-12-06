import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Post from '../models/Post';
import { encrypt } from '../utils/cryptoUtils';
import { objectIdSchema } from '../middleware/validation';
import {
  checkOrgAccess,
  cleanupSupabaseMedia,
  getBroadcaster,
  getParam,
} from '../services/orgAccessService';
import {
  safeDecryptPostObject,
  sanitizePost,
  validateMediaUrls,
} from '../services/postSanitizer';

const createPostSchema = z.object({
  orgId: objectIdSchema,
  postType: z.enum(['feedback', 'complaint', 'suggestion', 'public']),
  content: z.string().trim().min(1, 'Post content is required').max(5000),
  mediaUrls: z.array(z.string().url()).max(10).optional().default([]),
  region: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  isAnonymous: z.boolean().optional().default(true),
});

const editPostSchema = z
  .object({
    content: z.string().trim().min(1).max(5000).optional(),
    postType: z.enum(['feedback', 'complaint', 'suggestion', 'public']).optional(),
    mediaUrls: z.array(z.string().url()).max(10).optional(),
    region: z.string().trim().max(120).optional(),
    department: z.string().trim().max(120).optional(),
    isAnonymous: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'No update data provided' });

/** Create an encrypted post or feedback entry within an organization. */
export const createPost = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });

    const parsed = createPostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Missing required fields' });
    }

    const { orgId, postType, content, mediaUrls, region, department, isAnonymous } = parsed.data;
    const access = await checkOrgAccess(req, orgId);
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const safeMediaUrls = validateMediaUrls(mediaUrls);
    if (safeMediaUrls === null) {
      return res.status(400).json({ message: 'Invalid media URL' });
    }

    const encryptedContent = await encrypt(content);
    const createdByRole = access.isOrgModerator ? 'admin' : req.user.role;

    const newPost = new Post({
      orgId,
      postType,
      content: encryptedContent,
      mediaUrls: safeMediaUrls,
      region,
      department,
      isAnonymous,
      author: req.user._id,
      createdByRole,
      reactions: {
        like: { count: 0, users: [] },
        love: { count: 0, users: [] },
        laugh: { count: 0, users: [] },
        angry: { count: 0, users: [] },
      },
      comments: [],
    });

    await newPost.save();
    const decryptedObj = await safeDecryptPostObject(newPost.toObject());

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POST_CREATED',
        payload: {
          ...sanitizePost(decryptedObj, null),
          organization: newPost.orgId.toString(),
          organizationId: newPost.orgId.toString(),
        },
      });
    }

    return res.status(201).json(sanitizePost(decryptedObj, req.user._id));
  } catch (err) {
    console.error('Create post error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

/** Fetch all posts for an organization, or a single post when `postId` query is supplied. */
export const getPostsByOrg = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const orgId = getParam(req, 'orgId');
    const postId = req.query.postId;

    const access = await checkOrgAccess(req, orgId);
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    if (postId) {
      if (typeof postId !== 'string' || !objectIdSchema.safeParse(postId).success) {
        return res.status(400).json({ message: 'Invalid post ID' });
      }
      const post = await Post.findOne({ _id: postId, orgId });
      if (!post) {
        return res.status(404).json({ message: 'Post not found' });
      }
      return res.status(200).json(sanitizePost(post, req.user._id));
    }

    const posts = await Post.find({ orgId }).sort({ createdAt: -1 });
    const viewerId = req.user._id;
    return res.status(200).json(posts.map((p) => sanitizePost(p, viewerId)));
  } catch (err) {
    console.error('Fetch posts error:', err);
    return res.status(500).json({ message: 'Error fetching posts' });
  }
};

/** Edit an existing post owned by the authenticated author. */
export const editPost = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const postId = getParam(req, 'postId');
    const parsed = editPostSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Invalid update data' });
    }

    const post = await Post.findById(postId);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    if (post.author.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized to edit this post' });
    }

    const { content, postType, mediaUrls, region, department, isAnonymous } = parsed.data;
    if (content !== undefined) post.content = await encrypt(content);
    if (postType !== undefined) post.postType = postType;
    if (mediaUrls !== undefined) {
      const safeMediaUrls = validateMediaUrls(mediaUrls);
      if (safeMediaUrls === null) {
        return res.status(400).json({ message: 'Invalid media URL' });
      }
      post.mediaUrls = safeMediaUrls;
    }
    if (region !== undefined) post.region = region;
    if (department !== undefined) post.department = department;
    if (isAnonymous !== undefined) post.isAnonymous = isAnonymous;
    post.isEdited = true;

    const updatedPost = await post.save();
    const decryptedObj = await safeDecryptPostObject(updatedPost.toObject());

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POST_UPDATED',
        payload: {
          ...sanitizePost(decryptedObj, null),
          organization: updatedPost.orgId.toString(),
          organizationId: updatedPost.orgId.toString(),
        },
      });
    }

    return res.status(200).json(sanitizePost(decryptedObj, req.user._id));
  } catch (err) {
    console.error('Edit post error:', err);
    return res.status(500).json({ message: 'Error updating post' });
  }
};

/** Delete a post (and any associated Supabase media) as author or organization moderator. */
export const deletePost = async (req: Request, res: Response): Promise<Response> => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    if (!req.user) {
      await session.abortTransaction();
      return res.status(401).json({ message: 'Authentication required' });
    }
    const postId = getParam(req, 'postId');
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

    const isAuthor = post.author.toString() === req.user._id.toString();
    if (!access.isOrgModerator && !isAuthor) {
      await session.abortTransaction();
      return res.status(403).json({ message: 'Unauthorized to delete this post' });
    }

    await cleanupSupabaseMedia(post.mediaUrls);

    const orgIdStr = post.orgId.toString();
    await Post.findByIdAndDelete(postId).session(session);
    await session.commitTransaction();

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POST_DELETED',
        payload: {
          postId,
          organizationId: orgIdStr,
        },
      });
    }

    return res.status(200).json({
      message: 'Post deleted successfully',
      deletedByAdmin: access.isOrgModerator && !isAuthor,
    });
  } catch (err) {
    await session.abortTransaction();
    console.error('Delete post error:', err);
    return res.status(500).json({ message: 'Error deleting post' });
  } finally {
    session.endSession();
  }
};

const updatePostPinState = async (
  req: Request,
  res: Response,
  targetState?: boolean
): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ success: false, message: 'Authentication required' });
    const postId = getParam(req, 'postId');
    const post = await Post.findById(postId);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    const access = await checkOrgAccess(req, post.orgId.toString());
    if (!access.hasAccess || !access.isOrgModerator) {
      return res.status(403).json({
        success: false,
        message: 'Only organization administrators can pin/unpin posts',
      });
    }

    const nextPinned = targetState !== undefined ? targetState : !post.isPinned;
    if (nextPinned) {
      await Post.updateMany({ orgId: post.orgId, _id: { $ne: postId } }, { isPinned: false });
    }

    post.isPinned = nextPinned;
    await post.save({ timestamps: false });
    const decryptedObj = await safeDecryptPostObject(post.toObject());

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POST_UPDATED',
        payload: {
          ...sanitizePost(decryptedObj, null),
          organization: post.orgId.toString(),
          organizationId: post.orgId.toString(),
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: post.isPinned ? 'Post pinned successfully' : 'Post unpinned successfully',
      post: sanitizePost(decryptedObj, req.user._id),
    });
  } catch (err) {
    console.error('Toggle post pin error:', err);
    return res.status(500).json({ success: false, message: 'Error toggling post pin status' });
  }
};

/** Toggle the pinned status of a post (organization moderators only). */
export const togglePostPin = (req: Request, res: Response): Promise<Response> =>
  updatePostPinState(req, res);

/** Pin a post within its organization (organization moderators only). */
export const pinPost = (req: Request, res: Response): Promise<Response> =>
  updatePostPinState(req, res, true);

/** Unpin a post within its organization (organization moderators only). */
export const unpinPost = (req: Request, res: Response): Promise<Response> =>
  updatePostPinState(req, res, false);

/** Aggregate post counts grouped by postType for an organization. */
export const getPostStats = async (req: Request, res: Response): Promise<Response> => {
  try {
    const orgId = getParam(req, 'orgId');
    const access = await checkOrgAccess(req, orgId);
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const stats = await Post.aggregate<{ _id: string; count: number }>([
      { $match: { orgId: new mongoose.Types.ObjectId(orgId) } },
      { $group: { _id: '$postType', count: { $sum: 1 } } },
    ]);

    const postTypes = ['feedback', 'complaint', 'suggestion', 'public'];
    const formattedStats = postTypes.map((type) => {
      const stat = stats.find((s) => s._id === type);
      return { _id: type, count: stat ? stat.count : 0 };
    });

    return res.status(200).json(formattedStats);
  } catch (err) {
    console.error('Stats error:', err);
    return res.status(500).json({ message: 'Error getting stats' });
  }
};
