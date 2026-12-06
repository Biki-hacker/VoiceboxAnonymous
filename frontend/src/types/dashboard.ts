import type React from 'react';
import type {
  CommentDto,
  PostDto,
  SafeAuthorDto,
} from './models';

export type HeroIconComponent = React.ComponentType<React.SVGProps<SVGSVGElement>>;

export interface DashboardAuthor extends SafeAuthorDto {
  id?: string;
  name?: string;
}

export interface DashboardComment extends CommentDto {
  content?: string;
}

export type DashboardMediaItem =
  | string
  | {
      url?: string;
      preview?: string;
    };

export interface DashboardPost extends PostDto {
  author: DashboardAuthor | null;
  comments: DashboardComment[];
  commentCount?: number;
  createdBy?: string;
}

export type PostSortOrder = 'newest' | 'oldest';

export interface PostFilterState {
  searchQuery: string;
  postType: string;
  region: string;
  department: string;
  sortBy: PostSortOrder;
}

export interface ActionCardProps {
  title: string;
  description: string;
  buttonText: string;
  onClick: () => void;
  icon?: HeroIconComponent;
  bgColorClass?: string;
  accentColorClass?: string;
  disabled?: boolean;
}

export interface DashboardCardProps {
  children: React.ReactNode;
  className?: string;
}

export interface NothingToShowProps {
  message?: string;
}
