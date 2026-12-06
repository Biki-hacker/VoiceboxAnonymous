import React, { useState, useEffect } from 'react';
import {
  HandThumbUpIcon,
  HeartIcon,
  FaceSmileIcon,
  FaceFrownIcon,
} from '@heroicons/react/24/outline';
import {
  HandThumbUpIcon as HandThumbUpIconSolid,
  HeartIcon as HeartIconSolid,
  FaceSmileIcon as FaceSmileIconSolid,
  FaceFrownIcon as FaceFrownIconSolid,
} from '@heroicons/react/24/solid';
import { api } from '../../utils/axios';
import type { ReactionSummary, ReactionType } from '../../types/models';

export interface ReactionUpdatePayload {
  type: ReactionType | string;
  postId: string;
  commentId: string | null;
  isReacted: boolean;
  count: number;
}

export interface ReactionButtonProps {
  type: ReactionType | string;
  count?: number | ReactionSummary;
  hasReacted?: boolean;
  postId: string;
  commentId?: string | null;
  organizationId?: string | null;
  onReactionUpdate?: (payload: ReactionUpdatePayload) => void;
  size?: 'sm' | 'md';
  className?: string;
}

interface ReactionsGetResponse {
  success?: boolean;
  data?: Record<string, ReactionSummary | undefined>;
}

interface ReactionToggleResponse {
  hasReacted?: boolean;
  count?: number;
}

const resolveFromProp = (
  count: number | ReactionSummary | undefined,
  explicitHasReacted?: boolean
): { count: number; isReacted: boolean } => {
  if (typeof count === 'number') {
    return {
      count,
      isReacted: Boolean(explicitHasReacted),
    };
  }
  if (count && typeof count === 'object') {
    const currentUserId = localStorage.getItem('userId');
    const inUsers = Boolean(
      currentUserId && Array.isArray(count.users) && count.users.includes(currentUserId)
    );
    return {
      count: count.count || 0,
      isReacted: explicitHasReacted ?? (Boolean(count.hasReacted) || inUsers),
    };
  }
  return {
    count: 0,
    isReacted: Boolean(explicitHasReacted),
  };
};

const ReactionButton: React.FC<ReactionButtonProps> = ({
  type,
  count,
  hasReacted: hasReactedProp,
  postId,
  commentId = null,
  onReactionUpdate,
  size = 'md',
  className = '',
}) => {
  const initialState = resolveFromProp(count, hasReactedProp);
  const [isReacted, setIsReacted] = useState<boolean>(initialState.isReacted);
  const [currentCount, setCurrentCount] = useState<number>(initialState.count);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Sync from provided count/hasReacted props without triggering N+1 requests
  useEffect(() => {
    if (count === undefined) return;

    const resolved = resolveFromProp(count, hasReactedProp);
    setCurrentCount(resolved.count);

    if (typeof count === 'object' && count !== null) {
      setIsReacted(resolved.isReacted);
    } else if (hasReactedProp !== undefined) {
      setIsReacted(hasReactedProp);
    }
  }, [count, hasReactedProp]);

  // Only fetch from API when reaction state is genuinely unprovided
  useEffect(() => {
    if (!postId || count !== undefined) {
      return;
    }

    let isMounted = true;
    const fetchReactionStatus = async (): Promise<void> => {
      try {
        setIsLoading(true);
        const response = await api.get<ReactionsGetResponse>(
          `/posts/${postId}${commentId ? `/comments/${commentId}` : ''}/reactions`
        );

        if (!isMounted) return;

        if (response.data?.success && response.data.data) {
          const reactionData = response.data.data[type];
          setIsReacted(reactionData?.hasReacted || false);
          setCurrentCount(reactionData?.count || 0);
        } else {
          setIsReacted(false);
          setCurrentCount(0);
        }
      } catch (error: unknown) {
        if (!isMounted) return;
        console.error('Error fetching reaction status:', error);
        setIsReacted(false);
        setCurrentCount(0);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void fetchReactionStatus();
    return () => {
      isMounted = false;
    };
  }, [postId, commentId, type, count]);

  const handleReaction = async (): Promise<void> => {
    if (isLoading) return;

    try {
      setIsLoading(true);

      const endpoint = commentId
        ? `/posts/${postId}/comments/${commentId}/reactions`
        : `/posts/${postId}/reactions`;

      const response = await api.post<ReactionToggleResponse>(endpoint, { type });

      if (response.data) {
        const newIsReacted =
          response.data.hasReacted !== undefined ? response.data.hasReacted : !isReacted;
        const newCount =
          response.data.count !== undefined
            ? response.data.count
            : isReacted
              ? Math.max(0, currentCount - 1)
              : currentCount + 1;

        setIsReacted(newIsReacted);
        setCurrentCount(newCount);

        onReactionUpdate?.({
          type,
          postId,
          commentId,
          isReacted: newIsReacted,
          count: newCount,
        });
      }
    } catch (error: unknown) {
      console.error('Error updating reaction:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getIcon = (): React.ReactNode => {
    const iconClass = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';

    switch (type) {
      case 'like':
        return isReacted ? (
          <HandThumbUpIconSolid className={`${iconClass} text-blue-500`} />
        ) : (
          <HandThumbUpIcon className={iconClass} />
        );
      case 'love':
        return isReacted ? (
          <HeartIconSolid className={`${iconClass} text-red-500`} />
        ) : (
          <HeartIcon className={iconClass} />
        );
      case 'laugh':
        return isReacted ? (
          <FaceSmileIconSolid className={`${iconClass} text-yellow-500`} />
        ) : (
          <FaceSmileIcon className={iconClass} />
        );
      case 'angry':
        return isReacted ? (
          <FaceFrownIconSolid className={`${iconClass} text-orange-500`} />
        ) : (
          <FaceFrownIcon className={iconClass} />
        );
      default:
        return null;
    }
  };

  const buttonClasses = `
    flex items-center space-x-1 px-2 py-1 rounded-full text-sm 
    ${
      isReacted
        ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
        : 'bg-gray-50 dark:bg-slate-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-slate-600'
    } 
    ${isLoading ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'} 
    transition-colors duration-200 ${className}
  `;

  return (
    <button
      type="button"
      onClick={handleReaction}
      className={buttonClasses}
      disabled={isLoading}
      aria-label={`${isReacted ? 'Remove' : 'Add'} ${type} reaction`}
      aria-pressed={isReacted}
    >
      {getIcon()}
      <span>{currentCount > 0 ? currentCount : ''}</span>
    </button>
  );
};

export default ReactionButton;
