import React, { useState, useEffect, useRef } from 'react';
import { PaperAirplaneIcon, XCircleIcon } from '@heroicons/react/24/outline';
import type { PostType } from '../types/models';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB matching Supabase media bucket limit
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/gif',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/ogg',
]);

export interface PostCreationMediaItem {
  file: File;
  preview: string;
  type: 'image' | 'video';
  name: string;
  size: number;
}

export interface PostCreationData {
  content: string;
  media: PostCreationMediaItem[];
  postType: PostType | string;
  region?: string;
  department?: string;
}

export interface PostCreationProps {
  initialMessage?: string;
  placeholder?: string;
  buttonText?: React.ReactNode;
  onSend?: (postData: PostCreationData) => Promise<unknown> | unknown;
  onCancel?: () => void;
  disabled?: boolean;
  isSubmitting?: boolean;
  allowAttachments?: boolean;
  maxLength?: number;
  className?: string;
  inputClassName?: string;
  buttonClassName?: string;
  showHeader?: boolean;
  postTypes?: Array<PostType | string>;
  initialPostType?: PostType | string;
  onPostTypeChange?: (type: PostType | string) => void;
  showRegionDepartment?: boolean;
  initialRegion?: string;
  initialDepartment?: string;
}

interface SubmissionResult {
  success?: boolean;
  error?: string;
}

const isAllowedMediaFile = (file: File): boolean =>
  ALLOWED_MIME_TYPES.has(file.type) || file.type.startsWith('image/') || file.type.startsWith('video/');

const PostCreation: React.FC<PostCreationProps> = ({
  initialMessage = '',
  placeholder = "What's on your mind?",
  buttonText = 'Post',
  onSend,
  onCancel: _onCancel,
  disabled = false,
  isSubmitting = false,
  allowAttachments = true,
  maxLength = 1000,
  className = 'mb-6',
  inputClassName = '',
  buttonClassName = '',
  showHeader = false,
  postTypes = ['feedback', 'complaint', 'suggestion', 'public'],
  initialPostType = 'feedback',
  onPostTypeChange = () => {},
  showRegionDepartment = false,
  initialRegion = '',
  initialDepartment = '',
}) => {
  const [message, setMessage] = useState(initialMessage);
  const [mediaUrls, setMediaUrls] = useState<PostCreationMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [postType, setPostType] = useState<PostType | string>(initialPostType);
  const [region, setRegion] = useState(initialRegion);
  const [department, setDepartment] = useState(initialDepartment);

  const mediaUrlsRef = useRef<PostCreationMediaItem[]>([]);
  mediaUrlsRef.current = mediaUrls;

  useEffect(() => {
    return () => {
      mediaUrlsRef.current.forEach((item) => URL.revokeObjectURL(item.preview));
    };
  }, []);

  const isBusy = isLoading || isSubmitting;
  const isFormDisabled = disabled || isBusy;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    setError(null);
    e.target.value = '';

    const validFiles = files.filter((file) => {
      if (!isAllowedMediaFile(file)) {
        setError('Only standard image and video files are allowed');
        return false;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        setError('File size should not exceed 10MB');
        return false;
      }
      return true;
    });

    if (validFiles.length === 0) return;

    const newMedia: PostCreationMediaItem[] = validFiles.map((file) => ({
      file,
      preview: URL.createObjectURL(file),
      type: file.type.startsWith('image/') ? 'image' : 'video',
      name: file.name,
      size: file.size,
    }));
    setMediaUrls((prev) => [...prev, ...newMedia]);
  };

  const handleRemoveMedia = (index: number) => {
    setMediaUrls((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isFormDisabled) return;
    if (!message.trim() && mediaUrls.length === 0) {
      setError('Please enter a message or attach a file');
      return;
    }
    if (message.length > maxLength) {
      setError(`Message exceeds maximum length of ${maxLength} characters`);
      return;
    }

    setError(null);
    setIsLoading(true);
    try {
      if (!onSend) return;
      const postData: PostCreationData = {
        content: message.trim(),
        media: mediaUrls,
        postType,
        ...(showRegionDepartment ? { region, department } : {}),
      };
      const result = (await onSend(postData)) as SubmissionResult | undefined;
      if (result && typeof result === 'object' && result.success === false) {
        setError(result.error || 'Failed to create post. Please try again.');
        return;
      }
      mediaUrls.forEach((item) => URL.revokeObjectURL(item.preview));
      setMessage('');
      setMediaUrls([]);
    } catch (err: unknown) {
      console.error('Error in form submission:', err);
      setError(err instanceof Error && err.message ? err.message : 'Failed to create post. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`bg-white dark:bg-slate-800 rounded-lg shadow-lg overflow-hidden ${className}`}>
      {showHeader && (
        <div className="px-4 py-3 border-b border-gray-200 dark:border-slate-700">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">Create New Post</h3>
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-4">
        <div className="mb-4">
          <div className="flex flex-wrap gap-1 p-1 bg-gray-100 dark:bg-slate-700 rounded-lg">
            {postTypes.map((type) => (
              <button
                key={type}
                type="button"
                disabled={isFormDisabled}
                onClick={() => { setPostType(type); onPostTypeChange(type); }}
                className={`flex-1 min-w-[calc(50%-0.25rem)] py-2 px-3 text-sm font-medium rounded-md transition-colors disabled:opacity-60 ${
                  postType === type
                    ? 'bg-white dark:bg-slate-800 shadow text-blue-600 dark:text-blue-400'
                    : 'text-gray-600 dark:text-gray-300 hover:bg-white/50 dark:hover:bg-slate-600/50'
                }`}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={placeholder}
            disabled={isFormDisabled}
            className={`w-full px-3 py-2 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 dark:bg-slate-700 text-gray-900 dark:text-white disabled:opacity-60 ${inputClassName}`}
            rows={3}
            maxLength={maxLength}
          />

          {showRegionDepartment && (
            <div className="grid grid-cols-2 gap-3 mt-3">
              <input type="text" placeholder="Region (optional)" value={region} disabled={isFormDisabled} onChange={(e) => setRegion(e.target.value)} className="w-full p-2 text-sm border border-gray-300 dark:border-slate-600 rounded-md dark:bg-slate-700 text-gray-900 dark:text-white disabled:opacity-60" />
              <input type="text" placeholder="Department (optional)" value={department} disabled={isFormDisabled} onChange={(e) => setDepartment(e.target.value)} className="w-full p-2 text-sm border border-gray-300 dark:border-slate-600 rounded-md dark:bg-slate-700 text-gray-900 dark:text-white disabled:opacity-60" />
            </div>
          )}

          <div className="flex justify-between mt-1 text-xs text-gray-500 dark:text-slate-400">
            <span>{message.length}/{maxLength}</span>
            {error && <span className="text-red-500">{error}</span>}
          </div>
        </div>

        {mediaUrls.length > 0 && (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 mb-3">
            {mediaUrls.map((media, index) => (
              <div key={media.preview} className="relative group aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-slate-700">
                {media.type === 'image' ? (
                  <img src={media.preview} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" loading="lazy" />
                ) : (
                  <video src={media.preview} className="w-full h-full object-cover" controls>
                    <source src={media.preview} type={media.file.type} />
                  </video>
                )}
                <button type="button" disabled={isFormDisabled} onClick={(e) => { e.stopPropagation(); handleRemoveMedia(index); }} className="absolute top-1 right-1 p-1 bg-red-500 text-white rounded-full opacity-75 hover:opacity-100 transition-opacity shadow-md disabled:opacity-40" aria-label="Remove media">
                  <XCircleIcon className="h-5 w-5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end items-center mt-4 space-x-3">
          {allowAttachments && (
            <div>
              <input type="file" id="media-upload" onChange={handleFileUpload} disabled={isFormDisabled} className="hidden" accept="image/*,video/*" multiple />
              <label htmlFor="media-upload" className={`inline-flex items-center px-4 py-2 border border-gray-300 dark:border-slate-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-slate-300 bg-white dark:bg-slate-700 hover:bg-gray-50 dark:hover:bg-slate-600 ${isFormDisabled ? 'opacity-50 cursor-not-allowed pointer-events-none' : 'cursor-pointer'}`}>
                <svg className="h-5 w-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                Upload Images or Videos
              </label>
            </div>
          )}

          <button type="submit" disabled={isFormDisabled || (!message.trim() && mediaUrls.length === 0)} className={`inline-flex items-center justify-center px-4 py-2.5 sm:py-2 border border-transparent text-sm sm:text-base font-medium rounded-lg sm:rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${buttonClassName}`}>
            {isBusy ? (
              <span className="flex items-center">
                <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span className="hidden sm:inline">{typeof buttonText === 'string' ? buttonText : 'Posting'}</span>
                <span className="sm:hidden">Posting...</span>
              </span>
            ) : (
              <span className="flex items-center">
                <PaperAirplaneIcon className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">{buttonText}</span>
                <span className="sm:hidden">Post</span>
              </span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default PostCreation;
