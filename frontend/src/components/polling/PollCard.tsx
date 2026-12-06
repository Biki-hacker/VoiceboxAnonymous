import React from 'react';
import { motion } from 'framer-motion';
import { TrashIcon, PencilSquareIcon, StopIcon } from '@heroicons/react/24/outline';
import type { UserRole } from '../../types/models';

export interface TextWithContent {
  content?: string;
}

export interface PollOptionItem {
  _id: string;
  text: string | TextWithContent;
  voteCount: number;
}

export interface PollVoteItem {
  user?: string;
}

export interface PollItem {
  _id: string;
  organization?: string;
  orgId?: string;
  pollQuestion?: string | TextWithContent;
  pollOptions?: PollOptionItem[];
  pollStatus?: 'active' | 'stopped';
  hasVoted?: boolean;
  pollVotes?: PollVoteItem[];
}

const getPollTextValue = (value: string | TextWithContent | undefined): string => {
  if (typeof value === 'string') return value;
  return value?.content || '';
};

export interface PollCardProps {
  poll: PollItem;
  userRole: UserRole | string;
  isSubmitting: boolean;
  selectedOptionId?: string;
  currentUserId: string;
  voteError: string;
  onEdit: (poll: PollItem) => void;
  onStop: (poll: PollItem) => void;
  onDelete: (poll: PollItem) => void;
  onVote: (poll: PollItem, optionId: string) => void;
}

const PollCard: React.FC<PollCardProps> = ({
  poll,
  userRole,
  isSubmitting,
  selectedOptionId,
  currentUserId,
  voteError,
  onEdit,
  onStop,
  onDelete,
  onVote,
}) => {
  const totalVotes =
    poll.pollOptions?.reduce((sum, o) => sum + (o.voteCount || 0), 0) || 1;
  const hasUserVoted =
    Boolean(poll.hasVoted) ||
    Boolean(currentUserId && poll.pollVotes?.some((v) => v.user === currentUserId));

  return (
    <motion.div
      className="bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-sm p-4 mb-4"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="font-semibold text-gray-900 dark:text-slate-100">
          {getPollTextValue(poll.pollQuestion)}
        </div>
        {userRole === 'admin' && (
          <div className="flex gap-2">
            {poll.pollStatus === 'active' && (
              <>
                <button
                  type="button"
                  onClick={() => onEdit(poll)}
                  aria-label="Edit poll"
                  title="Edit poll"
                  className="p-1 text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded"
                >
                  <PencilSquareIcon className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => onStop(poll)}
                  aria-label="Stop poll"
                  title="Stop poll"
                  className="p-1 text-yellow-500 hover:bg-yellow-50 dark:hover:bg-yellow-900/20 rounded"
                >
                  <StopIcon className="h-5 w-5" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onDelete(poll)}
              aria-label="Delete poll"
              title="Delete poll"
              className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      <div className="space-y-2">
        {poll.pollOptions?.map((opt, idx) => (
          <div key={opt._id || idx} className="flex items-center gap-2">
            {userRole === 'employee' && poll.pollStatus === 'active' ? (
              <button
                type="button"
                disabled={isSubmitting || selectedOptionId === opt._id || hasUserVoted}
                onClick={() => onVote(poll, opt._id)}
                className={`flex-1 px-3 py-2 rounded border ${
                  selectedOptionId === opt._id
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 dark:bg-slate-700 text-gray-900 dark:text-white'
                } transition disabled:opacity-70`}
              >
                {getPollTextValue(opt.text)}
              </button>
            ) : (
              <div className="flex-1 px-3 py-2 rounded bg-gray-100 dark:bg-slate-700 text-gray-900 dark:text-white">
                {getPollTextValue(opt.text)}
              </div>
            )}

            {(userRole === 'admin' || poll.pollStatus === 'stopped' || selectedOptionId) && (
              <div className="w-28 text-right text-xs text-gray-500 dark:text-slate-400">
                {opt.voteCount} votes
                {Array.isArray(poll.pollOptions) && poll.pollOptions.length > 0 && (
                  <span className="ml-1">
                    ({Math.round((opt.voteCount / totalVotes) * 100) || 0}%)
                  </span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {poll.pollStatus === 'stopped' && (
        <div className="mt-2 text-xs text-yellow-600 dark:text-yellow-400">Poll stopped</div>
      )}
      {voteError && <div className="text-xs text-red-500 mt-2">{voteError}</div>}
    </motion.div>
  );
};

export default PollCard;
