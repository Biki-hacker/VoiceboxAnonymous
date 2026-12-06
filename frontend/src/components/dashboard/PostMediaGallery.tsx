import React, { useState } from 'react';
import { ArrowsPointingOutIcon } from '@heroicons/react/24/solid';
import type { DashboardMediaItem } from '../../types/dashboard';
import { extractMediaUrl } from '../../utils/dashboardPostHelpers';

export interface PostMediaGalleryProps {
  postId: string;
  mediaUrls: DashboardMediaItem[];
  onOpenMedia: (url: string, type: 'image' | 'video') => void;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|gif|webp)(?:[?#].*)?$/i;
const VIDEO_EXT_REGEX = /\.(mp4|webm|ogg)(?:[?#].*)?$/i;

const PostMediaGallery: React.FC<PostMediaGalleryProps> = ({
  postId,
  mediaUrls,
  onOpenMedia,
}) => {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  if (!mediaUrls || mediaUrls.length === 0) {
    return null;
  }

  const markMediaError = (url: string): void => {
    setFailedUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  return (
    <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2">
      {mediaUrls.map((media, idx) => {
        const mediaUrl = extractMediaUrl(media);
        if (!mediaUrl) return null;

        const isImage = IMAGE_EXT_REGEX.test(mediaUrl);
        const isVideo = VIDEO_EXT_REGEX.test(mediaUrl);
        if (!isImage && !isVideo) return null;

        if (failedUrls[mediaUrl]) {
          return (
            <div
              key={`${postId}-media-${idx}`}
              className="w-full h-32 bg-gray-100 dark:bg-slate-800 rounded-lg flex items-center justify-center border border-gray-200 dark:border-slate-700"
            >
              <span className="text-xs text-gray-500 dark:text-slate-400">
                {isVideo ? 'Video not available' : 'Image not available'}
              </span>
            </div>
          );
        }

        const mediaType: 'image' | 'video' = isVideo ? 'video' : 'image';

        return (
          <button
            key={`${postId}-media-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenMedia(mediaUrl, mediaType);
            }}
            aria-label={`Open ${mediaType} attachment ${idx + 1}`}
            className="relative group w-full text-left rounded-lg overflow-hidden cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-800"
          >
            {isImage ? (
              <>
                <img
                  src={mediaUrl}
                  alt={`Post attachment ${idx + 1}`}
                  className="w-full h-32 object-cover rounded-lg group-hover:opacity-90 transition-opacity"
                  onError={() => markMediaError(mediaUrl)}
                />
                <span className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-10 transition-all duration-200 rounded-lg pointer-events-none" />
                <span className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none">
                  <span className="bg-black bg-opacity-50 rounded-full p-2">
                    <ArrowsPointingOutIcon
                      className="h-5 w-5 text-white"
                      aria-hidden="true"
                    />
                  </span>
                </span>
              </>
            ) : (
              <>
                <video
                  src={mediaUrl}
                  className="w-full h-32 object-cover rounded-lg"
                  onError={() => markMediaError(mediaUrl)}
                />
                <span className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-30 transition-all duration-200 rounded-lg flex items-center justify-center pointer-events-none">
                  <span className="bg-black bg-opacity-50 rounded-full p-3 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
                    <svg
                      className="w-8 h-8 text-white"
                      fill="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </span>
                </span>
              </>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default PostMediaGallery;
