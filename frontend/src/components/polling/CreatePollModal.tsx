import React from 'react';
import { TrashIcon } from '@heroicons/react/24/outline';
import Modal from '../common/Modal';

export interface CreatePollModalProps {
  isOpen: boolean;
  isEditing: boolean;
  question: string;
  options: string[];
  maxOptions: number;
  error: string;
  isSubmitting: boolean;
  onClose: () => void;
  onQuestionChange: (value: string) => void;
  onOptionChange: (index: number, value: string) => void;
  onAddOption: () => void;
  onRemoveOption: (index: number) => void;
  onSubmit: () => void;
}

const CreatePollModal: React.FC<CreatePollModalProps> = ({
  isOpen,
  isEditing,
  question,
  options,
  maxOptions,
  error,
  isSubmitting,
  onClose,
  onQuestionChange,
  onOptionChange,
  onAddOption,
  onRemoveOption,
  onSubmit,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={isEditing ? 'Edit Poll' : 'Create Poll'}>
    <div className="space-y-4">
      <div>
        <label htmlFor="poll-question-input" className="block text-sm font-medium mb-1 text-gray-900 dark:text-white">
          Poll Question
        </label>
        <input
          id="poll-question-input"
          type="text"
          className="w-full border rounded p-2 bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          maxLength={200}
        />
      </div>

      <div>
        <label className="block text-sm font-medium mb-1 text-gray-900 dark:text-white">
          Options (2-{maxOptions})
        </label>
        {options.map((opt, idx) => (
          <div key={idx} className="flex items-center gap-2 mb-2">
            <input
              type="text"
              aria-label={`Poll option ${idx + 1}`}
              className="flex-1 border rounded p-2 bg-white dark:bg-slate-700 text-gray-900 dark:text-white"
              value={opt}
              onChange={(e) => onOptionChange(idx, e.target.value)}
              maxLength={100}
            />
            {options.length > 2 && (
              <button
                type="button"
                onClick={() => onRemoveOption(idx)}
                aria-label={`Remove option ${idx + 1}`}
                className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
        {options.length < maxOptions && (
          <button
            type="button"
            onClick={onAddOption}
            className="mt-2 px-2 py-1 bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200 rounded text-xs"
          >
            Add Option
          </button>
        )}
      </div>

      {error && <div className="text-xs text-red-500">{error}</div>}

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-white"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={isSubmitting || !question.trim() || options.some((opt) => !opt.trim())}
          className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Poll'}
        </button>
      </div>
    </div>
  </Modal>
);

export default CreatePollModal;
