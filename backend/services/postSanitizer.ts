import type { Types } from 'mongoose';
import type {
  IComment,
  IPollOption,
  IPollVote,
  IPost,
  IReactionDetail,
  PostDocument,
} from '../models/Post';
import { decrypt, decryptContent, isEncryptedPayload } from '../utils/cryptoUtils';
import type {
  CommentDto,
  PostDto,
  ReactionsMap,
  ReactionType,
  SafeAuthorDto,
} from '../../shared/contracts';

export const VALID_REACTION_TYPES: readonly ReactionType[] = ['like', 'love', 'laugh', 'angry'];

export type ReactionsInput =
  | Map<string, IReactionDetail>
  | Partial<Record<ReactionType, IReactionDetail>>
  | undefined;

export type CommentLike =
  | (IComment & { toObject?: () => IComment })
  | {
      _id: Types.ObjectId;
      text: unknown;
      createdAt: Date;
      updatedAt: Date;
      reactions: ReactionsInput;
      author: Types.ObjectId | { _id?: Types.ObjectId };
      createdByRole: string;
      isPinned?: boolean;
      toObject?: () => IComment;
    };

/** Type guard verifying whether a value is one of the allowed reaction keys. */
export const isReactionType = (val: unknown): val is ReactionType =>
  typeof val === 'string' && (VALID_REACTION_TYPES as readonly string[]).includes(val);

/** Validate and extract a safe Supabase storage object path under `posts/`. */
export const extractValidatedMediaPath = (rawUrl: string): string | null => {
  try {
    const parsed = new URL(rawUrl);
    if (process.env.SUPABASE_URL) {
      const supabaseOrigin = new URL(process.env.SUPABASE_URL).origin;
      if (parsed.origin !== supabaseOrigin) {
        return null;
      }
    }
    const marker = '/storage/v1/object/public/media/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;
    const filePath = parsed.pathname.slice(idx + marker.length);
    if (!filePath || filePath.includes('..') || !filePath.startsWith('posts/')) {
      return null;
    }
    return filePath;
  } catch {
    return null;
  }
};

/** Return true when a media URL points to a valid Supabase `posts/` object path. */
export const isValidMediaUrl = (rawUrl: string): boolean =>
  extractValidatedMediaPath(rawUrl) !== null;

/** Validate an array of media URLs, returning null if any URL fails validation. */
export const validateMediaUrls = (urls: string[]): string[] | null => {
  for (const url of urls) {
    if (!isValidMediaUrl(url)) {
      return null;
    }
  }
  return urls;
};

/** Safely decrypt an individual text field (GCM v2, legacy CBC v1, or plaintext). */
export const safeDecryptText = async (value: unknown): Promise<string> => {
  try {
    const resolved = isEncryptedPayload(value) ? await decrypt(value) : value;
    return typeof resolved === 'string' ? resolved : String(resolved ?? '');
  } catch (err) {
    console.error('Safe text decryption error:', err instanceof Error ? err.message : err);
    return typeof value === 'string' ? value : '';
  }
};

/** Safely decrypt all encrypted fields on a plain post object. */
export const safeDecryptPostObject = async <T>(doc: T): Promise<T> => {
  try {
    return await decryptContent(doc);
  } catch (err) {
    console.error('Safe post object decryption error:', err instanceof Error ? err.message : err);
    return doc;
  }
};

/** Safely decrypt content and comments on a Mongoose PostDocument. */
export const safeDecryptPostDoc = async (post: PostDocument): Promise<PostDocument> => {
  try {
    return await post.decryptContent();
  } catch (err) {
    console.error('Safe post document decryption error:', err instanceof Error ? err.message : err);
    return post;
  }
};

/** Safely decrypt poll question and options on a Mongoose PostDocument. */
export const safeDecryptPollDoc = async (poll: PostDocument): Promise<PostDocument> => {
  try {
    return await poll.decryptPoll();
  } catch (err) {
    console.error('Safe poll decryption error:', err instanceof Error ? err.message : err);
    return poll;
  }
};

/** Recompute poll option vote counts deterministically from recorded poll votes. */
export const recountPollOptions = (
  pollOptions: IPollOption[] | undefined,
  pollVotes: IPollVote[] | undefined
): IPollOption[] => {
  if (!Array.isArray(pollOptions)) return [];
  const counts = new Map<string, number>();
  if (Array.isArray(pollVotes)) {
    for (const vote of pollVotes) {
      const key = vote.optionId.toString();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return pollOptions.map((opt) => ({
    _id: opt._id,
    text: opt.text,
    voteCount: counts.get(opt._id.toString()) ?? 0,
  }));
};

/** Build a viewer-safe reaction summary map with user ID lists stripped. */
export const formatReactionsSafe = (
  reactions: ReactionsInput,
  viewerUserId: Types.ObjectId | null
): ReactionsMap => {
  const result = {} as ReactionsMap;
  for (const type of VALID_REACTION_TYPES) {
    const entry = reactions instanceof Map ? reactions.get(type) : reactions?.[type];
    const users = Array.isArray(entry?.users) ? entry.users : [];
    const hasReacted = Boolean(
      viewerUserId && users.some((id) => id.toString() === viewerUserId.toString())
    );
    result[type] = {
      count: entry?.count || 0,
      hasReacted,
      users: [],
    };
  }
  return result;
};

const buildSafeAuthor = (
  isAuthor: boolean,
  viewerUserId: Types.ObjectId | null,
  role: string
): SafeAuthorDto | null => {
  if (isAuthor && viewerUserId) {
    return { _id: viewerUserId.toString(), role };
  }
  if (role === 'admin' || role === 'co-admin') {
    return { role };
  }
  return null;
};

/** Sanitize a comment for API or WebSocket output without leaking author PII. */
export const sanitizeComment = (
  rawComment: CommentLike,
  viewerUserId: Types.ObjectId | null = null
): CommentDto => {
  const comment =
    typeof rawComment.toObject === 'function' ? rawComment.toObject() : rawComment;
  const rawAuthor = comment.author;
  const rawAuthorId =
    rawAuthor && typeof rawAuthor === 'object' && '_id' in rawAuthor ? rawAuthor._id : rawAuthor;
  const isAuthor = Boolean(
    viewerUserId && rawAuthorId && rawAuthorId.toString() === viewerUserId.toString()
  );
  const role = comment.createdByRole || 'employee';

  return {
    _id: comment._id.toString(),
    text: typeof comment.text === 'string' ? comment.text : String(comment.text ?? ''),
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
    createdByRole: role,
    isPinned: Boolean(comment.isPinned),
    isAuthor,
    author: buildSafeAuthor(isAuthor, viewerUserId, role),
    reactions: formatReactionsSafe(comment.reactions, viewerUserId),
  };
};

/** Sanitize a post or poll for API or WebSocket output without leaking author or voter PII. */
export const sanitizePost = (
  rawPost: PostDocument | (IPost & { _id: Types.ObjectId }),
  viewerUserId: Types.ObjectId | null = null
): PostDto => {
  const post =
    'toObject' in rawPost && typeof rawPost.toObject === 'function'
      ? (rawPost.toObject() as IPost & { _id: Types.ObjectId })
      : rawPost;

  const isAuthor = Boolean(
    viewerUserId && post.author && post.author.toString() === viewerUserId.toString()
  );
  const role = post.createdByRole || 'employee';

  const sanitized: PostDto = {
    _id: post._id.toString(),
    orgId: post.orgId.toString(),
    postType: post.postType,
    content: typeof post.content === 'string' ? post.content : undefined,
    mediaUrls: post.mediaUrls || [],
    region: post.region,
    department: post.department,
    createdByRole: role,
    isAnonymous: post.isAnonymous !== false,
    isAuthor,
    author: buildSafeAuthor(isAuthor, viewerUserId, role),
    isPinned: Boolean(post.isPinned),
    isEdited: Boolean(post.isEdited),
    reactions: formatReactionsSafe(post.reactions, viewerUserId),
    comments: Array.isArray(post.comments)
      ? post.comments.map((c) => sanitizeComment(c, viewerUserId))
      : [],
    createdAt: post.createdAt,
    updatedAt: post.updatedAt,
  };

  if (post.isPoll || post.postType === 'poll') {
    const votes = Array.isArray(post.pollVotes) ? post.pollVotes : [];
    const viewerVote = viewerUserId
      ? votes.find((v) => v.user.toString() === viewerUserId.toString())
      : undefined;

    sanitized.isPoll = true;
    sanitized.pollQuestion =
      typeof post.pollQuestion === 'string' ? post.pollQuestion : undefined;
    sanitized.pollOptions = (post.pollOptions || []).map((opt) => ({
      _id: opt._id.toString(),
      text: typeof opt.text === 'string' ? opt.text : '',
      voteCount: opt.voteCount,
    }));
    sanitized.pollStatus = post.pollStatus || 'active';
    sanitized.pollStoppedAt = post.pollStoppedAt;
    sanitized.hasVoted = Boolean(viewerVote);
    sanitized.userVoteOptionId = viewerVote ? viewerVote.optionId.toString() : null;
    sanitized.pollVotes = [];
  }

  return sanitized;
};
