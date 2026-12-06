import React from 'react';
import { motion } from 'framer-motion';
import { FolderOpenIcon, MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { DashboardCard } from '../DashboardPrimitives';

const FADE_IN_UP = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.3, ease: 'easeOut' as const },
};

export interface AdminDashboardEmptyStatesProps {
  variant: 'loading' | 'no-orgs' | 'select-org';
  onOpenAddOrgModal: () => void;
}

const AdminDashboardEmptyStates: React.FC<AdminDashboardEmptyStatesProps> = ({
  variant,
  onOpenAddOrgModal,
}) => {
  if (variant === 'loading') {
    return (
      <motion.div key="loading-initial" {...FADE_IN_UP} className="text-center py-20">
        <svg
          className="animate-spin h-8 w-8 text-blue-600 dark:text-blue-500 mx-auto mb-4"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
          <path
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            className="opacity-75"
          />
        </svg>
        <p className="text-gray-600 dark:text-slate-400">Loading organizations...</p>
      </motion.div>
    );
  }

  if (variant === 'no-orgs') {
    return (
      <motion.div key="no-orgs-message" {...FADE_IN_UP}>
        <DashboardCard className="p-6">
          <div className="text-center py-10">
            <FolderOpenIcon className="h-12 w-12 text-gray-400 dark:text-slate-500 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-semibold text-gray-800 dark:text-slate-100 mb-2">
              No Organizations Found
            </h3>
            <p className="text-gray-600 dark:text-slate-400 mb-4">
              Get started by adding your first organization.
            </p>
            <button
              type="button"
              onClick={onOpenAddOrgModal}
              className="inline-flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white py-2.5 px-5 rounded-md text-sm font-medium transition-colors duration-150 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1 dark:focus:ring-offset-slate-900"
            >
              <PlusIcon className="h-5 w-5" aria-hidden="true" />
              <span>Add Organization</span>
            </button>
          </div>
        </DashboardCard>
      </motion.div>
    );
  }

  return (
    <motion.div key="select-org-prompt" {...FADE_IN_UP}>
      <DashboardCard className="p-6">
        <div className="text-center py-10">
          <MagnifyingGlassIcon className="h-12 w-12 text-gray-400 dark:text-slate-500 mx-auto mb-4" aria-hidden="true" />
          <h3 className="text-lg font-semibold text-gray-800 dark:text-slate-100 mb-2">
            Welcome, Admin!
          </h3>
          <p className="text-gray-600 dark:text-slate-400">
            Please select an organization from the &quot;Manage Orgs&quot; menu or add a new one to view details.
          </p>
        </div>
      </DashboardCard>
    </motion.div>
  );
};

export default AdminDashboardEmptyStates;
