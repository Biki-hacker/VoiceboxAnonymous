import React from 'react';
import {
  ArrowUpTrayIcon,
  ChevronRightIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import Modal from '../../common/Modal';
import type { OrganizationItem } from '../../../types/models';

export interface CoAdminOrgsModalProps {
  isOpen: boolean;
  loading: boolean;
  error: string | null;
  coAdminOrgs: OrganizationItem[];
  selectedCoAdminOrg: OrganizationItem | null;
  onClose: () => void;
  onSelectCoAdminOrg: (org: OrganizationItem | null) => void;
  onNavigateToPricing: () => void;

  showNoOrgsModal: boolean;
  onCloseNoOrgsModal: () => void;
  onOpenAddOrgFromNoOrgs: () => void;
}

const CoAdminOrgsModal: React.FC<CoAdminOrgsModalProps> = ({
  isOpen,
  loading,
  error,
  coAdminOrgs,
  selectedCoAdminOrg,
  onClose,
  onSelectCoAdminOrg,
  onNavigateToPricing,
  showNoOrgsModal,
  onCloseNoOrgsModal,
  onOpenAddOrgFromNoOrgs,
}) => (
  <>
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Co-admin Organizations"
      size="max-w-md"
    >
      <div className="space-y-4">
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500" />
          </div>
        ) : error ? (
          <div className="bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 p-4 rounded-md">
            <p>{error}</p>
          </div>
        ) : coAdminOrgs.length === 0 ? (
          <div className="text-center py-6">
            <UserGroupIcon className="mx-auto h-12 w-12 text-gray-400 dark:text-slate-500" aria-hidden="true" />
            <p className="mt-2 text-sm text-gray-600 dark:text-slate-300">
              You don&apos;t have co-admin access to any organizations.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <ul className="space-y-3 max-h-[60vh] overflow-y-auto pr-2 -mr-2">
              {coAdminOrgs.map((org) => (
                <li key={org._id}>
                  <button
                    type="button"
                    onClick={() => onSelectCoAdminOrg(org)}
                    className="w-full text-left group focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-lg"
                  >
                    <div className="bg-white dark:bg-slate-800 rounded-lg shadow-sm p-4 border border-gray-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-700 transition-colors group-hover:bg-blue-50/50 dark:group-hover:bg-slate-700/50">
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {org.name}
                          </p>
                          {org.createdAt && (
                            <p className="text-xs text-gray-500 dark:text-slate-400 mt-1">
                              Created on{' '}
                              {new Date(org.createdAt).toLocaleDateString(undefined, {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })}
                            </p>
                          )}
                        </div>
                        <ChevronRightIcon
                          className="h-5 w-5 text-gray-400 group-hover:text-blue-500"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-gray-500 dark:text-slate-400 text-center mt-4">
              {coAdminOrgs.length} organization{coAdminOrgs.length !== 1 ? 's' : ''} found • Click to view details
            </p>
          </div>
        )}
      </div>
    </Modal>

    <Modal
      isOpen={Boolean(selectedCoAdminOrg)}
      onClose={() => onSelectCoAdminOrg(null)}
      title="Upgrade Required"
    >
      <div className="text-center py-6 px-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900/30">
          <ExclamationTriangleIcon
            className="h-8 w-8 text-yellow-500 dark:text-yellow-400"
            aria-hidden="true"
          />
        </div>
        <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-slate-100">
          Co-admin Feature Locked
        </h3>
        <div className="mt-3">
          <p className="text-sm text-gray-600 dark:text-slate-300">
            The admin of this organization is currently on a free plan. So, the co-admin feature is
            currently unavailable.
          </p>
        </div>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={onNavigateToPricing}
            className="inline-flex justify-center items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <ArrowUpTrayIcon className="-ml-1 mr-2 h-4 w-4" aria-hidden="true" />
            Check Plans
          </button>
          <button
            type="button"
            onClick={() => onSelectCoAdminOrg(null)}
            className="inline-flex justify-center items-center px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>

    <Modal
      isOpen={showNoOrgsModal}
      onClose={onCloseNoOrgsModal}
      title="No Organizations Selected"
    >
      <div className="text-center py-6 px-4">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-yellow-100 dark:bg-yellow-900/30">
          <ExclamationTriangleIcon
            className="h-8 w-8 text-yellow-500 dark:text-yellow-400"
            aria-hidden="true"
          />
        </div>
        <h3 className="mt-4 text-lg font-medium text-gray-900 dark:text-slate-100">
          No Organizations Available
        </h3>
        <div className="mt-3">
          <p className="text-sm text-gray-600 dark:text-slate-300">
            You need to add at least one organization before you can create posts or manage polls.
          </p>
        </div>
        <div className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => {
              onCloseNoOrgsModal();
              onOpenAddOrgFromNoOrgs();
            }}
            className="inline-flex justify-center items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <PlusIcon className="-ml-1 mr-2 h-4 w-4" aria-hidden="true" />
            Add Organization
          </button>
          <button
            type="button"
            onClick={onCloseNoOrgsModal}
            className="inline-flex justify-center items-center px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Close
          </button>
        </div>
      </div>
    </Modal>
  </>
);

export default CoAdminOrgsModal;
