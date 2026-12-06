import React, { useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { XMarkIcon } from '@heroicons/react/24/outline';

export interface DeletionConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  itemType?: string;
  itemPreview?: string;
  isDeleting?: boolean;
  onConfirm: () => void | Promise<void>;
  confirmButtonText?: string;
  cancelButtonText?: string;
  className?: string;
}

/**
 * A reusable deletion confirmation dialog component.
 */
const DeletionConfirmation: React.FC<DeletionConfirmationProps> = ({
  isOpen,
  onClose,
  title = 'Confirm Deletion',
  itemType = 'item',
  itemPreview,
  isDeleting = false,
  onConfirm,
  confirmButtonText = 'Delete',
  cancelButtonText = 'Cancel',
  className = '',
}) => {
  const cancelButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const handleClose = useCallback(() => {
    if (!isDeleting) {
      onClose();
    }
  }, [isDeleting, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = setTimeout(() => {
      cancelButtonRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, handleClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="relative z-50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deletion-confirmation-title"
          onClick={handleClose}
        >
          <div className="fixed inset-0 bg-black/60 dark:bg-black/75 backdrop-blur-sm transition-opacity" />

          <div className="fixed inset-0 z-10 overflow-y-auto">
            <div className="flex min-h-full items-center justify-center p-4 text-center sm:items-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 12 }}
                onClick={(e) => e.stopPropagation()}
                className={`relative transform overflow-hidden rounded-xl bg-white dark:bg-slate-800 text-left shadow-2xl transition-all sm:my-8 w-full max-w-md ${className}`}
              >
                <div className="flex justify-between items-center p-5 border-b border-gray-200 dark:border-slate-700">
                  <h3
                    id="deletion-confirmation-title"
                    className="text-lg font-semibold text-gray-900 dark:text-slate-100"
                  >
                    {title}
                  </h3>
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isDeleting}
                    className="text-gray-400 dark:text-slate-400 hover:text-gray-600 dark:hover:text-slate-200 transition-colors p-1 rounded-full hover:bg-gray-100 dark:hover:bg-slate-700 disabled:opacity-50"
                    aria-label="Close modal"
                  >
                    <XMarkIcon className="h-6 w-6" />
                  </button>
                </div>

                <div className="p-6">
                  <p className="text-gray-600 dark:text-slate-300">
                    Are you sure you want to delete this {itemType}? This action cannot be undone.
                  </p>

                  {itemPreview && (
                    <div className="mt-4 flex rounded-md overflow-hidden border border-gray-200 dark:border-slate-700">
                      <div className="w-1 bg-red-600" />
                      <div className="bg-gray-50 dark:bg-slate-800/50 p-3 flex-1">
                        <p className="text-sm text-gray-800 dark:text-slate-200 italic">
                          "
                          {itemPreview.length > 100
                            ? `${itemPreview.substring(0, 100)}...`
                            : itemPreview}
                          "
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end space-x-3 pt-4">
                    <button
                      ref={cancelButtonRef}
                      type="button"
                      onClick={handleClose}
                      disabled={isDeleting}
                      className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-slate-200 bg-white dark:bg-slate-700 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm hover:bg-gray-50 dark:hover:bg-slate-600 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 dark:focus:ring-offset-slate-800 disabled:opacity-50"
                    >
                      {cancelButtonText}
                    </button>
                    <button
                      type="button"
                      onClick={onConfirm}
                      disabled={isDeleting}
                      className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-red-500 dark:focus:ring-offset-slate-800 disabled:opacity-50 flex items-center justify-center min-w-[100px]"
                    >
                      {isDeleting ? (
                        <>
                          <svg
                            className="animate-spin -ml-1 mr-2 h-4 w-4 text-white"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                          >
                            <circle
                              className="opacity-25"
                              cx="12"
                              cy="12"
                              r="10"
                              stroke="currentColor"
                              strokeWidth="4"
                            />
                            <path
                              className="opacity-75"
                              fill="currentColor"
                              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                          </svg>
                          Deleting...
                        </>
                      ) : (
                        confirmButtonText
                      )}
                    </button>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default DeletionConfirmation;
