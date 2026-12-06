import React from 'react';
import { motion } from 'framer-motion';
import {
  PencilSquareIcon,
  EyeIcon,
  ChartBarIcon,
  CheckBadgeIcon,
} from '@heroicons/react/24/outline';
import { ActionCard } from '../DashboardPrimitives';
import type { ActionCardProps } from '../../../types/dashboard';

export interface EmployeeOverviewSectionProps {
  organizationName: string;
  isEmailVerified: boolean;
  isLoadingPosts: boolean;
  onCreatePost: () => void;
  onViewPosts: () => void;
  onOpenPolls: () => void;
  onVerifyDetails: () => void;
}

const EmployeeOverviewSection: React.FC<EmployeeOverviewSectionProps> = ({
  organizationName,
  isEmailVerified,
  isLoadingPosts,
  onCreatePost,
  onViewPosts,
  onOpenPolls,
  onVerifyDetails,
}) => {
  const actions: ActionCardProps[] = [
    {
      title: 'Create New Post',
      description: isEmailVerified
        ? 'Share your feedback, complaints, or suggestions. Tag region & department if needed.'
        : 'Please verify your email with the organization to create posts.',
      buttonText: 'Create Post',
      onClick: onCreatePost,
      icon: PencilSquareIcon,
      bgColorClass: isEmailVerified
        ? 'bg-blue-50 dark:bg-blue-900/30 hover:bg-blue-100 dark:hover:bg-blue-800/40'
        : 'bg-gray-100 dark:bg-gray-800/50 cursor-not-allowed opacity-70 hover:opacity-100 transition-opacity',
      accentColorClass: isEmailVerified
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-gray-500 dark:text-gray-400',
    },
    {
      title: 'View Posts',
      description: isEmailVerified
        ? 'Browse all anonymous posts within your organization'
        : 'Please verify your email with the organization to view posts.',
      buttonText: isLoadingPosts ? 'Loading...' : 'View Posts',
      onClick: onViewPosts,
      icon: EyeIcon,
      bgColorClass: isEmailVerified
        ? 'bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-800/40'
        : 'bg-gray-100 dark:bg-gray-800/50 cursor-not-allowed opacity-70 hover:opacity-100 transition-opacity',
      accentColorClass: isEmailVerified
        ? 'text-indigo-600 dark:text-indigo-400'
        : 'text-gray-500 dark:text-gray-400',
    },
    {
      title: 'Polls',
      description: 'Participate in organization polls. Your vote is anonymous.',
      buttonText: 'Go to Polls',
      onClick: onOpenPolls,
      icon: ChartBarIcon,
      bgColorClass: 'bg-yellow-50 dark:bg-yellow-900/30',
      accentColorClass: 'text-yellow-600 dark:text-yellow-400',
    },
    {
      title: 'Organization Verification',
      description: "Re-verify or update your organizational details if you've changed roles or departments.",
      buttonText: 'Verify Details',
      onClick: onVerifyDetails,
      icon: CheckBadgeIcon,
      bgColorClass: 'bg-emerald-50 dark:bg-emerald-900/30',
      accentColorClass: 'text-emerald-600 dark:text-emerald-400',
    },
  ];

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="mb-8"
      >
        <h2 className="text-2xl md:text-3xl font-bold text-gray-800 dark:text-slate-100">
          Welcome to VoiceBox 👋
        </h2>
        <p className="text-gray-600 dark:text-slate-400 mt-1">
          Here are your available actions. Your contributions are valued.
        </p>
        <div className="mt-2 flex items-center text-sm text-gray-600 dark:text-slate-400">
          <span className="font-medium">Current Organization:</span>
          <span className="ml-2 px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-slate-200">
            {organizationName || 'Loading...'}
          </span>
        </div>
      </motion.div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
        {actions.map((action) => (
          <ActionCard key={action.title} {...action} />
        ))}
      </div>
    </>
  );
};

export default EmployeeOverviewSection;
