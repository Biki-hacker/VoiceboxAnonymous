import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import Post from '../models/Post';
import { objectIdSchema } from '../middleware/validation';
import { checkOrgAccess, getBroadcaster, getParam } from '../services/orgAccessService';
import { safeDecryptPollDoc, sanitizePost } from '../services/postSanitizer';

const createPollSchema = z.object({
  orgId: objectIdSchema,
  pollQuestion: z.string().trim().min(1).max(500),
  pollOptions: z.array(z.string().trim().min(1).max(200)).min(2).max(5),
});

const editPollSchema = z.object({
  pollQuestion: z.string().trim().min(1).max(500).optional(),
  pollOptions: z.array(z.string().trim().min(1).max(200)).min(2).max(5).optional(),
});

/** Fetch all polls for an organization, decrypted and sanitized for the viewer. */
export const getPollsByOrg = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const orgId = getParam(req, 'orgId');
    const access = await checkOrgAccess(req, orgId);
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }

    const polls = await Post.find({ orgId, isPoll: true }).sort({ createdAt: -1 });
    for (const poll of polls) {
      await safeDecryptPollDoc(poll);
    }
    const viewerId = req.user._id;
    return res.status(200).json(polls.map((p) => sanitizePost(p, viewerId)));
  } catch (err) {
    console.error('Get polls by org error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

/** Create a new poll in an organization (organization moderators only). */
export const createPoll = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const parsed = createPollSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid poll data' });
    }

    const { orgId, pollQuestion, pollOptions } = parsed.data;
    const access = await checkOrgAccess(req, orgId);
    if (!access.hasAccess || !access.isOrgModerator) {
      return res.status(403).json({ message: 'Only organization admins can create polls' });
    }

    const newPoll = new Post({
      orgId,
      isPoll: true,
      pollQuestion,
      pollOptions: pollOptions.map((opt) => ({
        _id: new mongoose.Types.ObjectId(),
        text: opt,
        voteCount: 0,
      })),
      pollStatus: 'active',
      pollVotes: [],
      author: req.user._id,
      createdByRole: 'admin',
      postType: 'poll',
    });

    await newPoll.save();
    await safeDecryptPollDoc(newPoll);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POLL_CREATED',
        payload: {
          ...sanitizePost(newPoll, null),
          organization: newPoll.orgId.toString(),
          organizationId: newPoll.orgId.toString(),
        },
      });
    }

    return res.status(201).json(sanitizePost(newPoll, req.user._id));
  } catch (err) {
    console.error('Create poll error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

/** Edit an active poll's question or options (organization moderators only). */
export const editPoll = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const pollId = getParam(req, 'pollId');
    const parsed = editPollSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Invalid poll data' });
    }

    const poll = await Post.findById(pollId);
    if (!poll || !poll.isPoll) return res.status(404).json({ message: 'Poll not found' });

    const access = await checkOrgAccess(req, poll.orgId.toString());
    if (!access.hasAccess || !access.isOrgModerator) {
      return res.status(403).json({ message: 'Only organization admins can edit polls' });
    }
    if (poll.pollStatus !== 'active') {
      return res.status(400).json({ message: 'Cannot edit a stopped poll' });
    }

    const { pollQuestion, pollOptions } = parsed.data;
    if (pollQuestion) poll.pollQuestion = pollQuestion;
    if (pollOptions) {
      poll.pollOptions = pollOptions.map((opt) => ({
        _id: new mongoose.Types.ObjectId(),
        text: opt,
        voteCount: 0,
      }));
      poll.pollVotes = [];
    }

    await poll.save();
    await safeDecryptPollDoc(poll);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POLL_UPDATED',
        payload: {
          ...sanitizePost(poll, null),
          organization: poll.orgId.toString(),
          organizationId: poll.orgId.toString(),
        },
      });
    }

    return res.status(200).json(sanitizePost(poll, req.user._id));
  } catch (err) {
    console.error('Edit poll error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

/** Delete a poll (organization moderators only). */
export const deletePoll = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const pollId = getParam(req, 'pollId');
    const poll = await Post.findById(pollId);
    if (!poll || !poll.isPoll) return res.status(404).json({ message: 'Poll not found' });

    const access = await checkOrgAccess(req, poll.orgId.toString());
    if (!access.hasAccess || !access.isOrgModerator) {
      return res.status(403).json({ message: 'Only organization admins can delete polls' });
    }

    const orgIdStr = poll.orgId.toString();
    await Post.findByIdAndDelete(pollId);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POLL_DELETED',
        payload: {
          pollId,
          organization: orgIdStr,
          organizationId: orgIdStr,
        },
      });
    }

    return res.status(200).json({ message: 'Poll deleted' });
  } catch (err) {
    console.error('Delete poll error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

/** Cast or change an employee's vote on an active poll. */
export const votePoll = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const pollId = getParam(req, 'pollId');
    const optionId = (req.body as { optionId?: unknown } | undefined)?.optionId;
    if (!optionId || !objectIdSchema.safeParse(String(optionId)).success) {
      return res.status(400).json({ message: 'Invalid option' });
    }

    const poll = await Post.findById(pollId);
    if (!poll || !poll.isPoll) return res.status(404).json({ message: 'Poll not found' });
    if (poll.pollStatus !== 'active') return res.status(400).json({ message: 'Poll is not active' });

    const access = await checkOrgAccess(req, poll.orgId.toString());
    if (!access.hasAccess) {
      return res.status(403).json({ message: access.message || 'Access denied' });
    }
    if (access.isOrgModerator) {
      return res.status(403).json({ message: 'Only employees can vote' });
    }

    const option = poll.pollOptions?.find((opt) => opt._id.toString() === String(optionId));
    if (!option) return res.status(400).json({ message: 'Invalid option' });

    poll.pollVotes = poll.pollVotes || [];
    const existingVote = poll.pollVotes.find((v) => v.user.toString() === req.user?._id.toString());
    if (existingVote) {
      const prevOption = poll.pollOptions?.find(
        (opt) => opt._id.toString() === existingVote.optionId.toString()
      );
      if (prevOption && prevOption.voteCount > 0) prevOption.voteCount -= 1;
      existingVote.optionId = new mongoose.Types.ObjectId(String(optionId));
    } else {
      poll.pollVotes.push({
        user: req.user._id,
        optionId: new mongoose.Types.ObjectId(String(optionId)),
      });
    }

    option.voteCount += 1;
    await poll.save();
    await safeDecryptPollDoc(poll);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POLL_VOTED',
        payload: {
          ...sanitizePost(poll, null),
          organization: poll.orgId.toString(),
          organizationId: poll.orgId.toString(),
        },
      });
    }

    return res.status(200).json(sanitizePost(poll, req.user._id));
  } catch (err) {
    console.error('Vote poll error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};

export const voteOnPoll = votePoll;

/** Stop an active poll from accepting further votes (organization moderators only). */
export const stopPoll = async (req: Request, res: Response): Promise<Response> => {
  try {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const pollId = getParam(req, 'pollId');
    const poll = await Post.findById(pollId);
    if (!poll || !poll.isPoll) return res.status(404).json({ message: 'Poll not found' });

    const access = await checkOrgAccess(req, poll.orgId.toString());
    if (!access.hasAccess || !access.isOrgModerator) {
      return res.status(403).json({ message: 'Only organization admins can stop polls' });
    }
    if (poll.pollStatus !== 'active') return res.status(400).json({ message: 'Poll already stopped' });

    poll.pollStatus = 'stopped';
    poll.pollStoppedAt = new Date();
    await poll.save();
    await safeDecryptPollDoc(poll);

    const broadcastMessage = getBroadcaster(req);
    if (broadcastMessage) {
      broadcastMessage({
        type: 'POLL_STOPPED',
        payload: {
          ...sanitizePost(poll, null),
          organization: poll.orgId.toString(),
          organizationId: poll.orgId.toString(),
        },
      });
    }

    return res.status(200).json(sanitizePost(poll, req.user._id));
  } catch (err) {
    console.error('Stop poll error:', err);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
};
