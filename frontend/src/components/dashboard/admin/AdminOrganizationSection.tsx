import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardDocumentIcon,
  CheckIcon,
  AdjustmentsHorizontalIcon,
  UserIcon,
  LockClosedIcon,
} from '@heroicons/react/24/outline';
import { DashboardCard } from '../DashboardPrimitives';
import type { OrganizationItem } from '../../../types/models';

export interface AdminOrganizationSectionProps {
  selectedOrg: OrganizationItem;
  employeeEmailsButtonRef: React.RefObject<HTMLButtonElement | null>;
  adminEmailsButtonRef: React.RefObject<HTMLButtonElement | null>;
  onOpenEmployeeEmailsModal: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onOpenCoAdminEmailsModal: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onOpenEditParamsModal: () => void;
}

const AdminOrganizationSection: React.FC<AdminOrganizationSectionProps> = ({
  selectedOrg,
  employeeEmailsButtonRef,
  adminEmailsButtonRef,
  onOpenEmployeeEmailsModal,
  onOpenCoAdminEmailsModal,
  onOpenEditParamsModal,
}) => {
  const [copiedId, setCopiedId] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyOrgId = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(selectedOrg._id);
      setCopiedId(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(false), 1500);
    } catch {
      setCopiedId(false);
    }
  };

  const employeeCount = selectedOrg.employeeEmails?.length ?? 0;
  const coAdminCount = selectedOrg.coAdminEmails?.length ?? 0;
  const verificationCount = selectedOrg.verificationFields?.length ?? 0;

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-y-3 gap-x-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-slate-50">
            {selectedOrg.name}
          </h2>
          <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1">
            <span>ID:</span>
            <code className="text-xs bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded">
              {selectedOrg._id}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyOrgId()}
              className="inline-flex items-center gap-1 text-gray-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors p-1 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/20 focus:outline-none focus:ring-2 focus:ring-blue-500"
              title="Copy organization ID"
              aria-label="Copy organization ID"
            >
              {copiedId ? (
                <>
                  <CheckIcon className="h-4 w-4 text-green-600 dark:text-green-400" aria-hidden="true" />
                  <span className="text-xs text-green-600 dark:text-green-400 font-medium">Copied!</span>
                </>
              ) : (
                <ClipboardDocumentIcon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <span aria-hidden="true">|</span>
            <span>
              Created: {selectedOrg.createdAt ? new Date(selectedOrg.createdAt).toLocaleDateString() : 'N/A'}
            </span>
          </p>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3 flex-shrink-0">
          <button
            type="button"
            onClick={onOpenEditParamsModal}
            aria-label="Edit verification parameters"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
          >
            <AdjustmentsHorizontalIcon className="h-4 w-4" aria-hidden="true" />
            <span>Verification Fields ({verificationCount})</span>
          </button>
        </div>
      </div>

      <DashboardCard className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-slate-100 mb-4">
          Employee Access
        </h3>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg shadow">
          <div className="flex justify-between items-center gap-4">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-slate-100">Authorized Emails</h4>
              <p className="text-sm text-gray-500 dark:text-slate-400">
                {employeeCount > 0
                  ? `${employeeCount} of 25 employee emails configured`
                  : 'No employee emails added (0/25)'}
              </p>
              {employeeCount > 0 && (
                <div className="mt-2 text-xs text-gray-500 dark:text-slate-400">
                  {employeeCount} email(s) configured
                </div>
              )}
            </div>
            <button
              ref={employeeEmailsButtonRef}
              type="button"
              onClick={onOpenEmployeeEmailsModal}
              aria-label="Manage employee emails"
              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shrink-0"
            >
              <UserIcon className="-ml-0.5 mr-1.5 h-4 w-4" aria-hidden="true" />
              Manage Emails
            </button>
          </div>
        </div>
      </DashboardCard>

      <DashboardCard className="p-4 sm:p-6">
        <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-slate-100 mb-4">
          Admin Access
        </h3>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-lg shadow">
          <div className="flex justify-between items-center gap-4">
            <div>
              <h4 className="font-medium text-gray-900 dark:text-slate-100">Authorized Co-Admin Emails</h4>
              <p className="text-sm text-gray-500 dark:text-slate-400">
                {coAdminCount > 0
                  ? `${coAdminCount} of 5 co-admin emails configured`
                  : 'No co-admin emails added (0/5)'}
              </p>
              {coAdminCount > 0 && (
                <div className="mt-2 text-xs text-gray-500 dark:text-slate-400">
                  {coAdminCount} email(s) configured
                </div>
              )}
            </div>
            <button
              ref={adminEmailsButtonRef}
              type="button"
              onClick={onOpenCoAdminEmailsModal}
              aria-label="Manage co-admin emails"
              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded-md shadow-sm text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 shrink-0"
            >
              <LockClosedIcon className="-ml-0.5 mr-1.5 h-4 w-4" aria-hidden="true" />
              Manage Emails
            </button>
          </div>
        </div>
      </DashboardCard>
    </>
  );
};

export default AdminOrganizationSection;
