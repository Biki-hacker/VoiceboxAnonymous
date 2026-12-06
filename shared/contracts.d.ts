export type UserRole = 'admin' | 'co-admin' | 'employee';

export type PostType = 'feedback' | 'complaint' | 'suggestion' | 'public' | 'poll';

export type ReactionType = 'like' | 'love' | 'laugh' | 'angry';

export interface ReactionSummary {
  count: number;
  hasReacted: boolean;
  users: string[];
}

export type ReactionsMap = Record<ReactionType, ReactionSummary>;

export interface SafeAuthorDto {
  _id?: string;
  role: UserRole | string;
}

export interface CommentDto {
  _id: string;
  text: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  createdByRole: string;
  isPinned: boolean;
  isAuthor: boolean;
  author: SafeAuthorDto | null;
  reactions: ReactionsMap;
}

export interface PollOptionDto {
  _id: string;
  text: string;
  voteCount: number;
}

export interface PostDto {
  _id: string;
  orgId: string;
  postType: PostType;
  content?: string;
  mediaUrls: string[];
  region?: string;
  department?: string;
  createdByRole: string;
  isAnonymous: boolean;
  isAuthor: boolean;
  author: SafeAuthorDto | null;
  isPinned: boolean;
  isEdited: boolean;
  reactions: ReactionsMap;
  comments: CommentDto[];
  createdAt: string | Date;
  updatedAt: string | Date;
  isPoll?: boolean;
  pollQuestion?: string;
  pollOptions?: PollOptionDto[];
  pollStatus?: 'active' | 'stopped';
  pollStoppedAt?: string | Date;
  hasVoted?: boolean;
  userVoteOptionId?: string | null;
  pollVotes?: never[];
}

export interface OrganizationSummaryDto {
  _id: string;
  name: string;
}

export interface AuthUserDto {
  id: string;
  email: string;
  role: UserRole;
  organizationId: string | null;
  isVerified: boolean;
}

export type WsEventType =
  | 'AUTH'
  | 'AUTH_SUCCESS'
  | 'ERROR'
  | 'POST_CREATED'
  | 'POST_UPDATED'
  | 'POST_DELETED'
  | 'COMMENT_CREATED'
  | 'COMMENT_UPDATED'
  | 'COMMENT_DELETED'
  | 'REACTION_UPDATED'
  | 'POLL_CREATED'
  | 'POLL_UPDATED'
  | 'POLL_DELETED'
  | 'POLL_VOTED'
  | 'POLL_STOPPED';

export interface WsBroadcastEvent<TPayload = Record<string, unknown>> {
  type: WsEventType;
  payload?: TPayload;
  message?: string;
}
