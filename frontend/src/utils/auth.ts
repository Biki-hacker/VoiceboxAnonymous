import axios, { AxiosRequestConfig } from 'axios';
import { api } from './axios'; // Use the consolidated axios instance
import { toast } from 'react-toastify';

export interface AuthHeadersConfig {
  headers: {
    Authorization: string;
  };
}

// Clear all auth data
export const clearAuthData = (): void => {
  localStorage.removeItem('token');
  localStorage.removeItem('email');
  localStorage.removeItem('role');
  localStorage.removeItem('orgId');
};

// Check if user is authenticated
export const isAuthenticated = (): boolean => {
  return !!localStorage.getItem('token');
};

// Get auth headers
export const getAuthHeaders = (): AuthHeadersConfig => {
  const token = localStorage.getItem('token');
  return {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  };
};

// Handle API errors
export const handleApiError = (
  error: unknown,
  defaultMessage = 'An error occurred'
): Promise<never> => {
  console.error('API Error:', error);

  let errorMessage = defaultMessage;
  let status: number | undefined;

  if (axios.isAxiosError<{ message?: string }>(error)) {
    errorMessage = error.response?.data?.message || error.message || defaultMessage;
    status = error.response?.status;
  } else if (error instanceof Error) {
    errorMessage = error.message || defaultMessage;
  }

  // Don't show toast for 401 errors as they're handled by the interceptor
  if (status !== 401) {
    toast.error(errorMessage);
  }

  return Promise.reject(error);
};

// Make authenticated API request
export const authRequest = async <TResponse = unknown>(
  method: AxiosRequestConfig['method'],
  url: string,
  data: unknown = {},
  options: AxiosRequestConfig = {}
): Promise<TResponse> => {
  try {
    const response = await api<TResponse>({
      method,
      url,
      data,
      ...options,
      retry: 3, // Retry up to 3 times
      retryDelay: 1000, // 1 second delay between retries
    });
    return response.data;
  } catch (error: unknown) {
    return handleApiError(error);
  }
};
