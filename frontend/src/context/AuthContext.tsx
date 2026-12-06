// src/context/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { supabase } from '../supabaseClient';
import type { UserRole } from '../types/models';

export interface ContextAuthUser {
  _id: string;
  id?: string;
  email: string;
  role: UserRole | string;
  organizationId?: string | null;
  isVerified?: boolean;
  name?: string;
}

interface AuthSuccessResponse {
  token: string;
  user?: ContextAuthUser;
}

export interface AuthContextValue {
  user: ContextAuthUser | null;
  loading: boolean;
  error: string | null;
  authToken: string | null;
  login: (email: string, password: string) => Promise<ContextAuthUser>;
  register: (
    email: string,
    password: string,
    role: string,
    organizationId?: string
  ) => Promise<ContextAuthUser>;
  setAuth: (token: string | null, nextUser?: ContextAuthUser | null) => void;
  signOut: () => Promise<void>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<void>;
}

export interface AuthProviderProps {
  children: React.ReactNode;
}

const AUTH_STORAGE_KEYS = [
  'token',
  'supabaseToken',
  'email',
  'role',
  'userRole',
  'orgId',
  'organizationId',
  'organizationName',
  'userId',
  'verified',
  'userVerified',
  'isVerified',
  'lastVerified',
  'oauth_role',
  'redirectAfterSignIn',
] as const;

const clearAuthStorage = (): void => {
  for (const key of AUTH_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<ContextAuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('token'));
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const checkAuth = useCallback(async (): Promise<void> => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setAuthToken(null);
        setUser(null);
        setLoading(false);
        return;
      }

      setAuthToken(token);
      const response = await axios.get<ContextAuthUser>(
        `${import.meta.env.VITE_API_URL}/auth/me`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setUser(response.data);
    } catch (err: unknown) {
      console.error('Auth check failed:', err);
      localStorage.removeItem('token');
      setAuthToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const handleStorageChange = (event: StorageEvent): void => {
      if (event.key === 'token' || event.key === null) {
        setAuthToken(localStorage.getItem('token'));
        if (!localStorage.getItem('token')) {
          setUser(null);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const setAuth = useCallback(
    (token: string | null, nextUser?: ContextAuthUser | null): void => {
      if (token) {
        localStorage.setItem('token', token);
      } else {
        localStorage.removeItem('token');
      }
      setAuthToken(token);
      if (nextUser !== undefined) {
        setUser(nextUser);
      }
    },
    []
  );

  const login = useCallback(async (email: string, password: string): Promise<ContextAuthUser> => {
    try {
      setError(null);
      const response = await axios.post<AuthSuccessResponse>(
        `${import.meta.env.VITE_API_URL}/auth/login`,
        {
          email,
          password,
        }
      );
      const { token, user: loggedInUser } = response.data;

      if (!loggedInUser || !loggedInUser._id) {
        throw new Error('User ID not found in response');
      }

      localStorage.setItem('token', token);
      localStorage.setItem('email', email);
      localStorage.setItem('role', loggedInUser.role);
      localStorage.setItem('userId', loggedInUser._id);

      if (loggedInUser.organizationId) {
        const trimmedOrgId = loggedInUser.organizationId.toString().trim();
        localStorage.setItem('orgId', trimmedOrgId);
      }

      setAuthToken(token);
      setUser(loggedInUser);
      return loggedInUser;
    } catch (err: unknown) {
      const message = axios.isAxiosError<{ error?: string }>(err)
        ? err.response?.data?.error || 'Login failed'
        : 'Login failed';
      setError(message);
      throw err;
    }
  }, []);

  const register = useCallback(
    async (
      email: string,
      password: string,
      role: string,
      organizationId?: string
    ): Promise<ContextAuthUser> => {
      try {
        setError(null);
        const response = await axios.post<AuthSuccessResponse>(
          `${import.meta.env.VITE_API_URL}/auth/register`,
          {
            email,
            password,
            role,
            organizationId,
          }
        );

        const { token, user: registeredUser } = response.data;

        if (!registeredUser || !registeredUser._id) {
          throw new Error('User ID not found in registration response');
        }

        localStorage.setItem('token', token);
        localStorage.setItem('email', email);
        localStorage.setItem('role', role);
        localStorage.setItem('userId', registeredUser._id);

        if (organizationId) {
          const trimmedOrgId = organizationId.toString().trim();
          localStorage.setItem('orgId', trimmedOrgId);
        }

        setAuthToken(token);
        setUser(registeredUser);
        return registeredUser;
      } catch (err: unknown) {
        const message = axios.isAxiosError<{ error?: string }>(err)
          ? err.response?.data?.error || 'Registration failed'
          : 'Registration failed';
        setError(message);
        throw err;
      }
    },
    []
  );

  const signOut = useCallback(async (): Promise<void> => {
    try {
      const token = authToken || localStorage.getItem('token');
      if (token) {
        await axios.post(
          `${import.meta.env.VITE_API_URL}/auth/logout`,
          {},
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
      }
    } catch (err: unknown) {
      console.error('Logout error:', err);
    } finally {
      await supabase.auth.signOut().catch((supabaseErr: unknown) => {
        console.error('Supabase signOut error:', supabaseErr);
      });
      clearAuthStorage();
      setAuthToken(null);
      setUser(null);
      setError(null);
    }
  }, [authToken]);

  const value: AuthContextValue = {
    user,
    loading,
    error,
    authToken,
    login,
    register,
    setAuth,
    signOut,
    logout: signOut,
    checkAuth,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

// Keep useAuth co-exported from AuthContext to preserve existing dashboard imports
// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
