import type { ReactionUpdatePayload } from '../components/common/ReactionButton';
import type {
  DashboardAuthor,
  DashboardComment,
  DashboardMediaItem,
  DashboardPost,
  PostFilterState,
  PostSortOrder,
} from '../types/dashboard';
import type { ReactionSummary, ReactionType, ReactionsMap } from '../types/models';

export const REACTION_TYPES: readonly ReactionType[] = ['like', 'love', 'laugh', 'angry'];

export const DEFAULT_POST_FILTERS: PostFilterState = {
  searchQuery: '',
  postType: 'all',
  region: 'all',
  department: 'all',
  sortBy: 'newest',
};

export interface WsFeedEventResult {
  handled: boolean;
  nextPosts: DashboardPost[];
  toastMessage?: string;
}

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
export const isDashboardPost = (v: unknown): v is DashboardPost => isRecord(v) && typeof v._id === 'string';
export const isDashboardComment = (v: unknown): v is DashboardComment => isRecord(v) && typeof v._id === 'string';
export const isReactionsMap = (v: unknown): v is ReactionsMap => isRecord(v);
export const isReactionType = (v: string): v is ReactionType => (REACTION_TYPES as readonly string[]).includes(v);
export const extractMediaUrl = (media: DashboardMediaItem): string | undefined =>
  typeof media === 'string' ? media : media.url || media.preview;

export function extractAuthorId(author: string | DashboardAuthor | null | undefined): string | undefined {
  if (!author) return undefined;
  return typeof author === 'string' ? author : author._id ?? author.id;
}

export function formatSafeDate(value: string | Date | number | null | undefined, fallback = 'Unknown date'): string {
  if (value === null || value === undefined || value === '') return fallback;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleString();
}

export function isPostEdited(post: DashboardPost): boolean {
  if (post.isEdited) return true;
  if (!post.updatedAt || !post.createdAt || post.updatedAt === post.createdAt) return false;
  const updatedTime = new Date(post.updatedAt).getTime();
  const createdTime = new Date(post.createdAt).getTime();
  return !Number.isNaN(updatedTime) && !Number.isNaN(createdTime) && updatedTime - createdTime > 60000;
}

export function deduplicateComments(comments: readonly DashboardComment[]): DashboardComment[] {
  if (!Array.isArray(comments)) return [];
  const seen = new Set<string>();
  return comments.filter((c) => {
    if (!c || !c._id || seen.has(c._id)) return false;
    seen.add(c._id);
    return true;
  });
}

export function sortPosts(posts: readonly DashboardPost[], sortBy: PostSortOrder = 'newest'): DashboardPost[] {
  return [...posts].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    const rawA = new Date(a.createdAt).getTime();
    const rawB = new Date(b.createdAt).getTime();
    const timeA = Number.isNaN(rawA) ? 0 : rawA;
    const timeB = Number.isNaN(rawB) ? 0 : rawB;
    return sortBy === 'oldest' ? timeA - timeB : timeB - timeA;
  });
}

export function filterAndSortPosts(posts: readonly DashboardPost[], filters: PostFilterState): DashboardPost[] {
  const query = filters.searchQuery.trim().toLowerCase();
  const filtered = posts.filter((post) => {
    if (post.postType === 'poll') return false;
    if (filters.postType !== 'all' && post.postType !== filters.postType) return false;
    if (filters.region !== 'all' && post.region !== filters.region) return false;
    if (filters.department !== 'all' && post.department !== filters.department) return false;
    if (query) {
      const text = typeof post.content === 'string' ? post.content.toLowerCase() : '';
      if (!text.includes(query)) return false;
    }
    return true;
  });
  return sortPosts(filtered, filters.sortBy);
}

export function applyReactionUpdateToPost(
  post: DashboardPost,
  reactionUpdate: ReactionUpdatePayload,
  currentUserId?: string | null
): DashboardPost {
  const updatedReactions: ReactionsMap = { ...post.reactions };
  for (const reactionType of REACTION_TYPES) {
    const existing: ReactionSummary | undefined = post.reactions?.[reactionType];
    if (!existing && reactionType !== reactionUpdate.type) continue;
    const existingUsers = Array.isArray(existing?.users) ? existing.users : [];
    if (reactionType === reactionUpdate.type) {
      const nextUsers = reactionUpdate.isReacted
        ? currentUserId ? Array.from(new Set([...existingUsers, currentUserId])) : existingUsers
        : existingUsers.filter((id) => id !== currentUserId);
      updatedReactions[reactionType] = {
        count: reactionUpdate.count || 0,
        hasReacted: reactionUpdate.isReacted,
        users: nextUsers,
      };
    } else if (existing) {
      const filteredUsers = currentUserId ? existingUsers.filter((id) => id !== currentUserId) : existingUsers;
      const nextCount =
        currentUserId && existingUsers.includes(currentUserId)
          ? Math.max(0, (existing.count || filteredUsers.length) - 1)
          : existing.count || filteredUsers.length;
      updatedReactions[reactionType] = { count: nextCount, hasReacted: false, users: filteredUsers };
    }
  }
  return { ...post, reactions: updatedReactions };
}

function normalizeReactionsForUser(reactions: ReactionsMap, currentUserId?: string): ReactionsMap {
  if (!currentUserId) return reactions;
  const next: Partial<ReactionsMap> = {};
  for (const type of REACTION_TYPES) {
    const summary = reactions[type];
    if (summary) {
      const users = Array.isArray(summary.users) ? summary.users : [];
      next[type] = { ...summary, hasReacted: users.includes(currentUserId) };
    }
  }
  return { ...reactions, ...next };
}

function resolveIsAuthor(
  explicit: boolean | undefined,
  author: string | DashboardAuthor | null | undefined,
  currentUserId?: string,
  fallback = false
): boolean {
  if (explicit) return true;
  const authorId = extractAuthorId(author);
  return Boolean(currentUserId && authorId && authorId === currentUserId) || fallback;
}

function mapPostById(
  posts: readonly DashboardPost[],
  postId: string,
  updater: (post: DashboardPost) => DashboardPost
): DashboardPost[] {
  return posts.filter((p): p is DashboardPost => Boolean(p)).map((p) => (p._id === postId ? updater(p) : p));
}

function parseWsEnvelope(message: unknown): { type: string; payload: Record<string, unknown> } | null {
  let parsed: unknown = message;
  if (typeof message === 'string') {
    try {
      parsed = JSON.parse(message);
    } catch {
      return null;
    }
  }
  if (!isRecord(parsed) || typeof parsed.type !== 'string' || !isRecord(parsed.payload)) return null;
  return { type: parsed.type, payload: parsed.payload };
}

export function applyWsFeedEvent(
  prevPosts: DashboardPost[],
  message: unknown,
  currentUserId?: string
): WsFeedEventResult {
  const envelope = parseWsEnvelope(message);
  if (!envelope) return { handled: false, nextPosts: prevPosts };
  const { type, payload } = envelope;

  switch (type) {
    case 'POST_CREATED': {
      const postObj = payload.post ?? payload;
      if (!isDashboardPost(postObj)) return { handled: false, nextPosts: prevPosts };
      const normalized: DashboardPost = {
        ...postObj,
        isAuthor: resolveIsAuthor(postObj.isAuthor, postObj.author, currentUserId),
        comments: deduplicateComments(postObj.comments || []),
        reactions: isReactionsMap(postObj.reactions)
          ? normalizeReactionsForUser(postObj.reactions, currentUserId)
          : postObj.reactions,
      };
      return {
        handled: true,
        nextPosts: sortPosts([normalized, ...prevPosts.filter((p) => p && p._id !== normalized._id)]),
        toastMessage: 'New post added',
      };
    }

    case 'POST_UPDATED': {
      const postObj = payload.post ?? payload;
      if (!isDashboardPost(postObj)) return { handled: false, nextPosts: prevPosts };
      return {
        handled: true,
        nextPosts: sortPosts(
          mapPostById(prevPosts, postObj._id, (p) => ({
            ...postObj,
            isAuthor: resolveIsAuthor(postObj.isAuthor, postObj.author, currentUserId, p.isAuthor),
            comments:
              Array.isArray(postObj.comments) && postObj.comments.length > 0
                ? deduplicateComments(postObj.comments)
                : deduplicateComments(p.comments || []),
            reactions: isReactionsMap(postObj.reactions)
              ? normalizeReactionsForUser(postObj.reactions, currentUserId)
              : p.reactions,
          }))
        ),
      };
    }

    case 'POST_DELETED': {
      if (typeof payload.postId !== 'string') return { handled: false, nextPosts: prevPosts };
      return { handled: true, nextPosts: prevPosts.filter((p) => p && p._id !== payload.postId), toastMessage: 'Post deleted' };
    }

    case 'COMMENT_CREATED': {
      const { postId, comment } = payload;
      if (typeof postId !== 'string' || !isDashboardComment(comment)) return { handled: false, nextPosts: prevPosts };
      const normalized: DashboardComment = { ...comment, isAuthor: resolveIsAuthor(comment.isAuthor, comment.author, currentUserId) };
      return {
        handled: true,
        nextPosts: mapPostById(prevPosts, postId, (p) => {
          const existing = p.comments || [];
          const exists = existing.some((c) => c?._id === normalized._id);
          return {
            ...p,
            comments: deduplicateComments([...existing, normalized]),
            commentCount: exists ? p.commentCount : (p.commentCount ?? existing.length) + 1,
          };
        }),
      };
    }

    case 'COMMENT_UPDATED': {
      const { postId, comment } = payload;
      if (typeof postId !== 'string' || !isDashboardComment(comment)) return { handled: false, nextPosts: prevPosts };
      return {
        handled: true,
        nextPosts: mapPostById(prevPosts, postId, (p) => ({
          ...p,
          comments: (p.comments || []).filter((c): c is DashboardComment => Boolean(c)).map((c) => {
            if (c._id !== comment._id) return c;
            const prevText = typeof c.text === 'string' ? c.text : c.content || '';
            const nextText = typeof comment.text === 'string' ? comment.text : comment.content || '';
            if (prevText === nextText && !comment.updatedAt) return c;
            return { ...comment, isAuthor: resolveIsAuthor(comment.isAuthor, comment.author, currentUserId, c.isAuthor) };
          }),
        })),
      };
    }

    case 'COMMENT_DELETED': {
      const { postId, commentId } = payload;
      if (typeof postId !== 'string' || typeof commentId !== 'string') return { handled: false, nextPosts: prevPosts };
      return {
        handled: true,
        nextPosts: mapPostById(prevPosts, postId, (p) => {
          const existing = p.comments || [];
          const nextComments = existing.filter((c) => c && c._id !== commentId);
          return {
            ...p,
            comments: nextComments,
            commentCount: nextComments.length < existing.length ? Math.max(0, (p.commentCount ?? existing.length) - 1) : p.commentCount,
          };
        }),
      };
    }

    case 'REACTION_UPDATED': {
      const { entityType, entityId, postId, reactionsSummary } = payload;
      if (typeof postId !== 'string' || !isReactionsMap(reactionsSummary)) return { handled: false, nextPosts: prevPosts };
      const normalized = normalizeReactionsForUser(reactionsSummary, currentUserId);
      return {
        handled: true,
        nextPosts: mapPostById(prevPosts, postId, (p) => {
          if (entityType === 'post') return { ...p, reactions: normalized };
          if (entityType === 'comment' && typeof entityId === 'string') {
            return {
              ...p,
              comments: (p.comments || []).filter((c): c is DashboardComment => Boolean(c)).map((c) => (c._id === entityId ? { ...c, reactions: normalized } : c)),
            };
          }
          return p;
        }),
      };
    }

    default:
      return { handled: false, nextPosts: prevPosts };
  }
}
