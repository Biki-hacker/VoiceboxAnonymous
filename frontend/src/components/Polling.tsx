import React, { useState, useEffect, useCallback, useRef } from 'react';
import { PlusIcon, ChartBarIcon, ArrowLeftOnRectangleIcon } from '@heroicons/react/24/outline';
import useTheme from '../hooks/useTheme';
import { api } from '../api/axios';
import useWebSocket from '../hooks/useWebSocket';
import DeletionConfirmation from './DeletionConfirmation';
import PollCard, { type PollItem, type TextWithContent } from './polling/PollCard';
import CreatePollModal from './polling/CreatePollModal';
import StopPollModal from './polling/StopPollModal';
import type { UserRole } from '../types/models';

const MAX_OPTIONS = 5;
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:5000';

interface WsPollMessage {
  type?: string;
  payload?: PollItem & { pollId?: string };
}

type WindowWithUserId = Window & { userId?: string };

export interface PollingProps extends React.HTMLAttributes<HTMLDivElement> {
  userRole: UserRole | string;
  orgId?: string;
  onBack: () => void;
}

const getText = (value: string | TextWithContent | undefined): string =>
  typeof value === 'string' ? value : value?.content || '';

const Polling: React.FC<PollingProps> = ({ userRole, orgId, onBack, ...props }) => {
  const [_theme] = useTheme();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showStopModal, setShowStopModal] = useState<PollItem | false>(false);
  const [editingPoll, setEditingPoll] = useState<PollItem | null>(null);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [voteError, setVoteError] = useState('');
  const [polls, setPolls] = useState<PollItem[]>([]);
  const [pollsToShow, setPollsToShow] = useState(5);
  const [pollToDelete, setPollToDelete] = useState<PollItem | null>(null);
  const [isDeletingPoll, setIsDeletingPoll] = useState(false);
  const orgIdRef = useRef(orgId);

  useEffect(() => { orgIdRef.current = orgId; }, [orgId]);
  useEffect(() => { setPollsToShow(5); }, [polls.length]);

  const fetchPolls = useCallback(async () => {
    if (!orgId) return;
    try {
      const res = await api.get<PollItem[]>(`/posts/polls/org/${orgId}`);
      setPolls(res.data || []);
    } catch {
      setError('Failed to fetch polls.');
    }
  }, [orgId]);

  useEffect(() => { void fetchPolls(); }, [fetchPolls]);

  const handleWsMessage = useCallback((rawMsg: unknown) => {
    if (!rawMsg || typeof rawMsg !== 'object') return;
    const msg = rawMsg as WsPollMessage;
    const payload = msg.payload;
    if (!payload || payload.organization !== orgIdRef.current) return;

    if (msg.type === 'POLL_CREATED' || msg.type === 'POLL_UPDATED' || msg.type === 'POLL_VOTED' || msg.type === 'POLL_STOPPED') {
      setPolls((prev) => {
        const idx = prev.findIndex((p) => p._id === payload._id);
        if (idx === -1) return [payload, ...prev];
        const updated = [...prev];
        updated[idx] = payload;
        return updated;
      });
    } else if (msg.type === 'POLL_DELETED') {
      setPolls((prev) => prev.filter((p) => p._id !== payload.pollId));
    }
  }, []);

  const handleWsOpen = useCallback((event: Event) => {
    if (orgId && userRole && event?.target instanceof WebSocket && event.target.readyState === WebSocket.OPEN) {
      event.target.send(JSON.stringify({ type: 'AUTH', organizationId: orgId, role: userRole, token: localStorage.getItem('token') }));
    }
  }, [orgId, userRole]);

  useWebSocket(WS_URL, handleWsMessage, handleWsOpen, undefined, undefined);

  const openCreateModal = () => {
    setQuestion(''); setOptions(['', '']); setEditingPoll(null); setShowCreateModal(true); setError('');
  };

  const openEditModal = (poll: PollItem) => {
    setEditingPoll(poll);
    setQuestion(getText(poll.pollQuestion));
    setOptions(poll.pollOptions ? poll.pollOptions.map((opt) => getText(opt.text)) : ['', '']);
    setShowEditModal(true);
    setError('');
  };

  const handleCreateOrEditPoll = async () => {
    setIsSubmitting(true);
    setError('');
    try {
      const payload = { orgId, pollQuestion: question, pollOptions: options, postType: 'poll', content: '[poll]' };
      if (editingPoll) await api.put(`/posts/polls/${editingPoll._id}`, payload);
      else await api.post('/posts/polls', payload);
      setShowCreateModal(false);
      setShowEditModal(false);
      void fetchPolls();
    } catch {
      setError('Failed to save poll.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDeletePoll = async () => {
    if (!pollToDelete) return;
    setIsDeletingPoll(true);
    try { await api.delete(`/posts/polls/${pollToDelete._id}`); setPollToDelete(null); void fetchPolls(); }
    catch { setError('Failed to delete poll.'); }
    finally { setIsDeletingPoll(false); }
  };

  const handleStopPoll = async (poll: PollItem) => {
    setIsSubmitting(true);
    try { await api.post(`/posts/polls/${poll._id}/stop`); setShowStopModal(false); void fetchPolls(); }
    catch { setError('Failed to stop poll.'); }
    finally { setIsSubmitting(false); }
  };

  const handleVote = async (poll: PollItem, optionId: string) => {
    setIsSubmitting(true);
    setVoteError('');
    try { await api.post(`/posts/polls/${poll._id}/vote`, { optionId }); setSelectedOptions((prev) => ({ ...prev, [poll._id]: optionId })); void fetchPolls(); }
    catch { setVoteError('Failed to vote.'); }
    finally { setIsSubmitting(false); }
  };

  const currentUserId = (window as WindowWithUserId).userId || localStorage.getItem('userId') || '';

  return (
    <div className="w-full max-w-2xl mx-auto" {...props}>
      <div className="mb-4 flex items-center">
        <button type="button" onClick={onBack} className="flex items-center text-gray-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors mb-2">
          <ArrowLeftOnRectangleIcon className="h-5 w-5 mr-2" />
          <span className="text-base font-semibold">Back to Dashboard</span>
        </button>
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-bold text-gray-900 dark:text-slate-100 flex items-center gap-2">
          <ChartBarIcon className="h-6 w-6" /> Polls
        </h2>
        {userRole === 'admin' && (
          <button type="button" onClick={openCreateModal} className="inline-flex items-center px-3 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition">
            <PlusIcon className="h-5 w-5 mr-1" /> New Poll
          </button>
        )}
      </div>

      <div>
        {polls.length > 0 ? (
          <>
            {polls.slice(0, pollsToShow).map((poll) => (
              <PollCard
                key={poll._id}
                poll={poll}
                userRole={userRole}
                isSubmitting={isSubmitting}
                selectedOptionId={selectedOptions[poll._id]}
                currentUserId={currentUserId}
                voteError={voteError}
                onEdit={openEditModal}
                onStop={(p) => setShowStopModal(p)}
                onDelete={setPollToDelete}
                onVote={handleVote}
              />
            ))}
            {pollsToShow < polls.length && (
              <div className="flex justify-center mt-4">
                <button type="button" onClick={() => setPollsToShow((prev) => prev + 5)} className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 transition">
                  Load more...
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-gray-500 dark:text-slate-400 text-center py-8">No polls found.</div>
        )}
      </div>

      <CreatePollModal
        isOpen={showCreateModal || showEditModal}
        isEditing={Boolean(editingPoll)}
        question={question}
        options={options}
        maxOptions={MAX_OPTIONS}
        error={error}
        isSubmitting={isSubmitting}
        onClose={() => { setShowCreateModal(false); setShowEditModal(false); }}
        onQuestionChange={setQuestion}
        onOptionChange={(idx, val) => setOptions((prev) => prev.map((opt, i) => (i === idx ? val : opt)))}
        onAddOption={() => { if (options.length < MAX_OPTIONS) setOptions((prev) => [...prev, '']); }}
        onRemoveOption={(idx) => { if (options.length > 2) setOptions((prev) => prev.filter((_, i) => i !== idx)); }}
        onSubmit={handleCreateOrEditPoll}
      />

      <StopPollModal
        isOpen={Boolean(showStopModal)}
        isSubmitting={isSubmitting}
        onClose={() => setShowStopModal(false)}
        onConfirm={() => { if (showStopModal) void handleStopPoll(showStopModal); }}
      />

      <DeletionConfirmation
        isOpen={Boolean(pollToDelete)}
        onClose={() => setPollToDelete(null)}
        title="Delete Poll"
        itemType="poll"
        itemPreview={getText(pollToDelete?.pollQuestion)}
        isDeleting={isDeletingPoll}
        onConfirm={confirmDeletePoll}
        confirmButtonText="Delete"
        cancelButtonText="Cancel"
      />
    </div>
  );
};

export default Polling;
