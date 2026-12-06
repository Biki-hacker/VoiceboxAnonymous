// src/utils/uploadMedia.ts
import { supabase } from '../supabaseClient';
import { v4 as uuidv4 } from 'uuid';

interface UploadProgressEvent {
  loaded: number;
  total: number;
}

interface UploadFileOptions {
  cacheControl?: string;
  upsert?: boolean;
  contentType?: string;
  onUploadProgress?: (progress: UploadProgressEvent) => void;
}

export const uploadMedia = async (
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> => {
  try {
    // Validate file type
    const validTypes = [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'video/mp4',
      'video/webm',
      'video/ogg',
    ];
    if (!validTypes.includes(file.type)) {
      throw new Error('Invalid file type. Please upload an image or video file.');
    }

    // Check file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      throw new Error('File size exceeds 10MB limit');
    }

    const fileExt = file.name.split('.').pop();
    const fileName = `${uuidv4()}.${fileExt}`;
    const filePath = `posts/${fileName}`;
    const fileType = file.type.startsWith('image/') ? 'image' : 'video';

    console.log('Starting upload for file:', file.name, 'Type:', fileType, 'Size:', file.size);

    const uploadOptions: UploadFileOptions = {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
      onUploadProgress: (progress: UploadProgressEvent) => {
        const percent = Math.round((progress.loaded / progress.total) * 100);
        console.log(`Upload progress: ${percent}%`);
        if (onProgress) {
          onProgress(percent);
        }
      },
    };

    // Upload the file to Supabase Storage with error handling
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('media')
      .upload(filePath, file, uploadOptions);

    if (uploadError) {
      const errorDetails =
        'error' in uploadError ? (uploadError as { error?: unknown }).error : undefined;
      console.error('Supabase upload error:', {
        message: uploadError.message,
        status: uploadError.statusCode,
        details: errorDetails,
      });
      throw new Error(`Upload failed: ${uploadError.message}`);
    }

    console.log('File uploaded successfully:', uploadData);

    // Get the public URL for the uploaded file
    const {
      data: { publicUrl },
    } = supabase.storage.from('media').getPublicUrl(filePath);

    console.log('Generated public URL:', publicUrl);

    if (!publicUrl) {
      throw new Error('Failed to generate public URL for the uploaded file');
    }

    return publicUrl;
  } catch (error: unknown) {
    if (error instanceof Error) {
      console.error('Error in uploadMedia:', {
        message: error.message,
        name: error.name,
        stack: error.stack,
      });
    } else {
      console.error('Error in uploadMedia:', error);
    }
    throw error;
  }
};

// Helper function to check if a URL is a video
const isVideoUrl = (url: string | null | undefined): boolean => {
  if (!url) return false;
  const videoExtensions = ['.mp4', '.webm', '.ogg'];
  return videoExtensions.some((ext) => url.toLowerCase().endsWith(ext));
};

export const getMediaType = (url: string | null | undefined): 'video' | 'image' => {
  return isVideoUrl(url) ? 'video' : 'image';
};
