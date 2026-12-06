import React from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import Modal from '../../common/Modal';
import type { MemberEmailPoolMode } from './adminApiHelpers';

export interface ManageMemberEmailsModalProps {
  isOpen: boolean;
  mode: MemberEmailPoolMode;
  value: string;
  onChange: (value: string) => void;
  isSubmitting: boolean;
  error: string | null;
  triggerButtonRef?: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSave: () => void;
}

const MODAL_CONFIG: Record<
  MemberEmailPoolMode,
  {
    title: string;
    maxCount: number;
    placeholder: string;
    maxLabel: string;
    primaryBtnClass: string;
    ringClass: string;
    extraNotice?: string;
  }
> = {
  employee: {
    title: 'Manage Employee Emails',
    maxCount: 25,
    placeholder: 'employee1@example.com, employee2@example.com',
    maxLabel: 'Max 25 emails',
    primaryBtnClass: 'bg-blue-600 hover:bg-blue-700 focus:ring-blue-500',
    ringClass: 'focus:ring-blue-500',
  },
  'co-admin': {
    title: 'Manage Admin Emails',
    maxCount: 5,
    placeholder: 'admin1@example.com, admin2@example.com',
    maxLabel: 'Max 5 admin emails',
    primaryBtnClass: 'bg-purple-600 hover:bg-purple-700 focus:ring-purple-500',
    ringClass: 'focus:ring-purple-500',
    extraNotice: 'These admins will have full access to manage this organization',
  },
};

const ManageMemberEmailsModal: React.FC<ManageMemberEmailsModalProps> = ({
  isOpen,
  mode,
  value,
  onChange,
  isSubmitting,
  error,
  triggerButtonRef,
  onClose,
  onSave,
}) => {
  const config = MODAL_CONFIG[mode];
  const emailCount = value ? value.split(/[,\n]/).map((s) => s.trim()).filter(Boolean).length : 0;
  const textareaId = `manage-${mode}-emails-input`;

  const handleClose = (): void => {
    triggerButtonRef?.current?.blur();
    if (!isSubmitting) {
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={config.title}>
      <div className="space-y-4">
        <label
          htmlFor={textareaId}
          className="block text-sm text-gray-500 dark:text-slate-400"
        >
          Enter comma-separated email addresses (max {config.maxCount})
        </label>
        <textarea
          id={textareaId}
          className="w-full p-3 border border-gray-300 dark:border-slate-600 rounded-md h-32 font-mono text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder={config.placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isSubmitting}
        />
        <div className="text-xs text-gray-500 dark:text-slate-400 space-y-0.5">
          <p>• Enter one email per line or separate with commas</p>
          <p>• Only the first {config.maxCount} emails will be saved</p>
          <p>• Invalid emails will be rejected</p>
          {config.extraNotice && (
            <p className="text-purple-600 dark:text-purple-400 font-medium mt-1">
              • {config.extraNotice}
            </p>
          )}
        </div>

        {error && (
          <p className="text-sm text-red-600 dark:text-red-400 flex items-center">
            <ExclamationTriangleIcon className="h-4 w-4 mr-1 flex-shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="flex justify-between items-center mt-2">
          <span className="text-xs text-gray-500 dark:text-slate-400">
            {emailCount} email(s)
          </span>
          <span className="text-xs text-gray-500 dark:text-slate-400">
            {config.maxLabel}
          </span>
        </div>

        <div className="flex justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className={`px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-200 bg-gray-100 dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm hover:bg-gray-200 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-1 ${config.ringClass} dark:focus:ring-offset-slate-800 disabled:opacity-50`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={isSubmitting || !value.trim()}
            className={`px-4 py-2 text-sm font-medium text-white border border-transparent rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-1 dark:focus:ring-offset-slate-800 disabled:opacity-50 flex items-center justify-center min-w-[120px] ${config.primaryBtnClass}`}
          >
            {isSubmitting ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ManageMemberEmailsModal;
