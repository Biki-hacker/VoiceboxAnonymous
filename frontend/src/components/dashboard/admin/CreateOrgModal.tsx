import React from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import Modal from '../../common/Modal';

export interface CreateOrgModalProps {
  isOpen: boolean;
  orgName: string;
  onOrgNameChange: (value: string) => void;
  isSubmitting: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: () => void;
}

const CreateOrgModal: React.FC<CreateOrgModalProps> = ({
  isOpen,
  orgName,
  onOrgNameChange,
  isSubmitting,
  error,
  onClose,
  onSubmit,
}) => {
  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>): void => {
    e.preventDefault();
    if (!isSubmitting && orgName.trim()) {
      onSubmit();
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      title="Add New Organization"
    >
      <form onSubmit={handleFormSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="orgName"
            className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-1"
          >
            Organization Name
          </label>
          <input
            type="text"
            id="orgName"
            value={orgName}
            onChange={(e) => onOrgNameChange(e.target.value)}
            className="w-full border border-gray-300 dark:border-slate-600 rounded-md shadow-sm p-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-blue-500 focus:border-blue-500 disabled:opacity-50"
            placeholder="Enter organization name"
            disabled={isSubmitting}
          />
        </div>

        {error && (
          <p className="text-sm text-red-600 dark:text-red-400 flex items-center">
            <ExclamationTriangleIcon className="h-4 w-4 mr-1 flex-shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="flex justify-end space-x-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 dark:focus:ring-offset-slate-800 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !orgName.trim()}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 dark:focus:ring-offset-slate-800 disabled:opacity-50 flex items-center justify-center min-w-[80px]"
          >
            {isSubmitting ? (
              <svg
                className="animate-spin h-4 w-4 text-white"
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
            ) : (
              'Add'
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default CreateOrgModal;
