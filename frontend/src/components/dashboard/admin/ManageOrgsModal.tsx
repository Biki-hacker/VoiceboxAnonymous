import React from 'react';
import { ExclamationTriangleIcon, TrashIcon } from '@heroicons/react/24/outline';
import Modal from '../../common/Modal';
import { NothingToShow } from '../DashboardPrimitives';
import type { OrganizationItem } from '../../../types/models';

export interface ManageOrgsModalProps {
  isManageOpen: boolean;
  isLoadingOrgs: boolean;
  organizations: OrganizationItem[];
  selectedOrg: OrganizationItem | null;
  deleteOrgLoading: Record<string, boolean>;
  onCloseManage: () => void;
  onSelectOrg: (org: OrganizationItem) => void;
  onInitiateDelete: (org: OrganizationItem) => void;

  orgToDelete: OrganizationItem | null;
  isDeleteConfirmOpen: boolean;
  deleteOrgNameConfirm: string;
  deletePasswordConfirm: string;
  deleteError: string | null;
  onDeleteNameChange: (value: string) => void;
  onDeletePasswordChange: (value: string) => void;
  onCloseDeleteConfirm: () => void;
  onConfirmDelete: () => void;
}

const ManageOrgsModal: React.FC<ManageOrgsModalProps> = ({
  isManageOpen,
  isLoadingOrgs,
  organizations,
  selectedOrg,
  deleteOrgLoading,
  onCloseManage,
  onSelectOrg,
  onInitiateDelete,
  orgToDelete,
  isDeleteConfirmOpen,
  deleteOrgNameConfirm,
  deletePasswordConfirm,
  deleteError,
  onDeleteNameChange,
  onDeletePasswordChange,
  onCloseDeleteConfirm,
  onConfirmDelete,
}) => {
  const isDeletingTarget = Boolean(orgToDelete?._id && deleteOrgLoading[orgToDelete._id]);

  return (
    <>
      <Modal
        isOpen={isManageOpen}
        onClose={onCloseManage}
        title="Manage Organizations"
        size="max-w-2xl"
      >
        {isLoadingOrgs ? (
          <div className="text-center py-10">
            <p className="text-gray-600 dark:text-slate-400">Loading organizations...</p>
          </div>
        ) : organizations.length === 0 ? (
          <NothingToShow message="No organizations to manage. Add one first." />
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-gray-600 dark:text-slate-400">
              Select an organization to view details or delete.
            </p>
            <ul className="divide-y divide-gray-200 dark:divide-slate-700 max-h-[60vh] overflow-y-auto custom-scrollbar -mx-1 pr-1">
              {organizations.map((org) => (
                <li
                  key={org._id}
                  className={`p-3 hover:bg-gray-50 dark:hover:bg-slate-700/50 rounded-md transition-colors ${
                    selectedOrg?._id === org._id ? 'bg-blue-50 dark:bg-blue-900/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between space-x-3">
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectOrg(org);
                          onCloseManage();
                        }}
                        className="text-left w-full group focus:outline-none focus:ring-2 focus:ring-blue-500 rounded"
                      >
                        <p
                          className={`text-sm font-medium truncate ${
                            selectedOrg?._id === org._id
                              ? 'text-blue-700 dark:text-blue-400'
                              : 'text-gray-800 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                          }`}
                        >
                          {org.name}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-slate-400 truncate">
                          ID: {org._id} | Created:{' '}
                          {org.createdAt ? new Date(org.createdAt).toLocaleDateString() : 'N/A'}
                        </p>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onInitiateDelete(org)}
                      disabled={Boolean(deleteOrgLoading[org._id])}
                      className="p-1.5 rounded-md text-red-500 hover:bg-red-100 dark:hover:bg-red-700/30 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-red-500"
                      title="Delete Organization"
                      aria-label={`Delete organization ${org.name}`}
                    >
                      {deleteOrgLoading[org._id] ? (
                        <svg
                          className="animate-spin h-4 w-4 text-red-500"
                          xmlns="http://www.w3.org/2000/svg"
                          fill="none"
                          viewBox="0 0 24 24"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                          <path
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                          />
                        </svg>
                      ) : (
                        <TrashIcon className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onCloseManage}
            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 dark:focus:ring-offset-slate-800"
          >
            Close
          </button>
        </div>
      </Modal>

      <Modal
        isOpen={isDeleteConfirmOpen}
        onClose={() => {
          if (!isDeletingTarget) onCloseDeleteConfirm();
        }}
        title={`Delete ${orgToDelete?.name || 'Organization'}`}
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-700 dark:text-slate-300">
            This action is permanent and will delete all associated posts. To confirm, type the
            organization&apos;s name (
            <strong className="font-semibold text-red-600 dark:text-red-400">
              {orgToDelete?.name}
            </strong>
            ) and enter your account password.
          </p>
          <div>
            <label
              htmlFor="orgNameConfirmDel"
              className="text-sm font-medium text-gray-700 dark:text-slate-300 mb-1 flex items-center"
            >
              Type organization name
            </label>
            <input
              type="text"
              id="orgNameConfirmDel"
              value={deleteOrgNameConfirm}
              onChange={(e) => onDeleteNameChange(e.target.value)}
              className="w-full border border-gray-300 dark:border-slate-600 rounded-md shadow-sm p-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-red-500 focus:border-red-500 disabled:opacity-50"
              placeholder={orgToDelete?.name || ''}
              disabled={isDeletingTarget}
            />
          </div>
          <div>
            <label
              htmlFor="passwordConfirmDel"
              className="text-sm font-medium text-gray-700 dark:text-slate-300 mb-1 flex items-center"
            >
              Your Password
            </label>
            <input
              type="password"
              id="passwordConfirmDel"
              value={deletePasswordConfirm}
              onChange={(e) => onDeletePasswordChange(e.target.value)}
              className="w-full border border-gray-300 dark:border-slate-600 rounded-md shadow-sm p-2 text-sm bg-white dark:bg-slate-700 text-gray-900 dark:text-slate-100 focus:ring-red-500 focus:border-red-500 disabled:opacity-50"
              placeholder="Enter your account password"
              disabled={isDeletingTarget}
            />
          </div>
          {deleteError && (
            <p className="text-sm text-red-600 dark:text-red-400 flex items-center">
              <ExclamationTriangleIcon className="h-4 w-4 mr-1 flex-shrink-0" aria-hidden="true" />
              {deleteError}
            </p>
          )}
          <div className="flex justify-end space-x-3 pt-3 border-t border-gray-200 dark:border-slate-700 mt-5">
            <button
              type="button"
              onClick={onCloseDeleteConfirm}
              disabled={isDeletingTarget}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 dark:focus:ring-offset-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirmDelete}
              disabled={
                isDeletingTarget ||
                !deletePasswordConfirm ||
                deleteOrgNameConfirm !== orgToDelete?.name
              }
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-red-500 dark:focus:ring-offset-slate-800 disabled:opacity-50 flex items-center justify-center min-w-[140px]"
            >
              {isDeletingTarget ? (
                <svg
                  className="animate-spin h-4 w-4 text-white"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
                  <path
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
              ) : (
                'Confirm Delete'
              )}
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
};

export default ManageOrgsModal;
