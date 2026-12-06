import React from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import Modal from '../common/Modal';

export interface StopPollModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

const StopPollModal: React.FC<StopPollModalProps> = ({
  isOpen,
  isSubmitting,
  onClose,
  onConfirm,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title="Stop Poll?">
    <div className="py-4">
      <ExclamationTriangleIcon className="h-8 w-8 text-yellow-500 mx-auto mb-2" />
      <div className="text-center mb-4 text-gray-900 dark:text-white">
        Are you sure you want to stop this poll? This action cannot be undone.
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="px-4 py-2 rounded bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-white disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={isSubmitting}
          className="px-4 py-2 rounded bg-yellow-600 text-white hover:bg-yellow-700 disabled:opacity-50"
        >
          {isSubmitting ? 'Stopping...' : 'Stop Poll'}
        </button>
      </div>
    </div>
  </Modal>
);

export default StopPollModal;
