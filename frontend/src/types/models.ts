export type {
  UserRole,
  PostType,
  ReactionType,
  ReactionSummary,
  ReactionsMap,
  SafeAuthorDto,
  CommentDto,
  PollOptionDto,
  PostDto,
  OrganizationSummaryDto,
  AuthUserDto,
  WsEventType,
  WsBroadcastEvent,
} from '../../../shared/contracts';

export interface OrganizationItem {
  _id: string;
  name: string;
  adminId?: string;
  adminEmail?: string;
  createdAt?: string;
  updatedAt?: string;
  employeeEmails?: Array<{ email: string; isVerified?: boolean; addedAt?: string }>;
  coAdminEmails?: Array<{ email: string; isVerified?: boolean; addedAt?: string }>;
  verificationFields?: string[];
  verificationSchema?: string[];
}

export interface PostStatItem {
  _id: string;
  count: number;
}

export type ThemeMode = 'light' | 'dark';
