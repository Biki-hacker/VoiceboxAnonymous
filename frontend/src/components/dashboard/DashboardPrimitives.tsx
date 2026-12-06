import React from 'react';
import { motion } from 'framer-motion';
import { NoSymbolIcon } from '@heroicons/react/24/outline';
import type {
  ActionCardProps,
  DashboardCardProps,
  NothingToShowProps,
} from '../../types/dashboard';

export const NothingToShow: React.FC<NothingToShowProps> = ({
  message = 'Nothing to show',
}) => (
  <div className="text-center py-8 px-4 bg-gray-50 dark:bg-slate-800/50 rounded-lg my-4 border border-gray-200 dark:border-slate-700">
    <NoSymbolIcon
      className="h-10 w-10 text-gray-400 dark:text-slate-500 mx-auto mb-3"
      aria-hidden="true"
    />
    <p className="text-sm text-gray-500 dark:text-slate-400">{message}</p>
  </div>
);

export const DashboardCard: React.FC<DashboardCardProps> = ({
  children,
  className = '',
}) => (
  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3, ease: 'easeOut' }}
    className={`bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg shadow-sm overflow-hidden ${className}`}
  >
    {children}
  </motion.div>
);

export const ActionCard: React.FC<ActionCardProps> = ({
  title,
  description,
  buttonText,
  onClick,
  icon: Icon,
  bgColorClass = 'bg-slate-50 dark:bg-slate-800/60',
  accentColorClass = 'text-blue-600 dark:text-blue-400',
  disabled = false,
}) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, ease: 'easeOut' }}
    className={`p-6 rounded-xl shadow-lg hover:shadow-xl transition-shadow duration-300 ${bgColorClass} border border-transparent hover:border-blue-500/30 dark:hover:border-blue-500/50 flex flex-col justify-between`}
  >
    <div>
      {Icon && <Icon className={`h-8 w-8 mb-3 ${accentColorClass}`} aria-hidden="true" />}
      <h3 className="text-lg font-semibold text-gray-800 dark:text-slate-100 mb-2">
        {title}
      </h3>
      <p className="text-sm text-gray-600 dark:text-slate-400 mb-4">
        {description}
      </p>
    </div>
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={buttonText}
      whileHover={disabled ? undefined : { scale: 1.03, y: -2 }}
      whileTap={disabled ? undefined : { scale: 0.98 }}
      className={`w-full mt-auto px-4 py-2.5 rounded-lg font-medium text-sm transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900 disabled:opacity-60 disabled:cursor-not-allowed ${
        buttonText === 'Logout'
          ? 'bg-red-500 hover:bg-red-600 text-white focus:ring-red-500'
          : 'bg-blue-600 hover:bg-blue-700 text-white dark:bg-blue-500 dark:hover:bg-blue-600 focus:ring-blue-500'
      }`}
    >
      {buttonText}
    </motion.button>
  </motion.div>
);
