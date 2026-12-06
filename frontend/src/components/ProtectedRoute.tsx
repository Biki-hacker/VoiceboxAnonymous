import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Navigate, useLocation } from 'react-router-dom';
import api from '../utils/axios';
import type { UserRole } from '../types/models';

interface VerifyStatusUser {
  role?: string;
  organizationId?: string;
  email?: string;
  verified?: boolean;
}

interface VerifyStatusResponse {
  data?: VerifyStatusUser;
  user?: VerifyStatusUser;
  role?: string;
  organizationId?: string;
  email?: string;
  verified?: boolean;
}

export interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole: UserRole | string;
}

const clearAuthStorage = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('role');
  localStorage.removeItem('email');
  localStorage.removeItem('orgId');
  localStorage.removeItem('lastVerified');
  localStorage.removeItem('verified');
  localStorage.removeItem('userId');
};

const ProtectedRoute = ({ children, requiredRole }: ProtectedRouteProps) => {
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const location = useLocation();

  useEffect(() => {
    let isMounted = true;
    const controller = new AbortController();

    const verifyUser = async () => {
      try {
        if (window.location.pathname.includes('/auth/callback')) {
          if (isMounted) setIsLoading(false);
          return;
        }

        const token = localStorage.getItem('token');
        const role = localStorage.getItem('role');
        const lastVerified = localStorage.getItem('lastVerified');
        const now = Date.now();

        if (!token) {
          if (isMounted) setIsAuthorized(false);
          return;
        }

        // Reuse short-lived verified session cache when role already matches
        if (
          role &&
          role === requiredRole &&
          lastVerified &&
          now - parseInt(lastVerified, 10) < 5 * 60 * 1000
        ) {
          if (isMounted) setIsAuthorized(true);
          return;
        }

        const response = await api.get<VerifyStatusResponse>('/auth/verify-status', {
          signal: controller.signal,
          headers: {
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
            Authorization: `Bearer ${token}`,
          },
        });

        const responseData = response?.data;
        const userData: VerifyStatusUser | undefined = responseData?.data || responseData?.user || responseData;
        if (!userData || typeof userData !== 'object') {
          throw new Error('Invalid server response format');
        }

        const { role: userRole, organizationId, email: userEmail, verified } = userData;
        localStorage.setItem('lastVerified', String(Date.now()));

        if (userRole) localStorage.setItem('role', userRole);
        if (organizationId) localStorage.setItem('orgId', organizationId);
        if (userEmail) localStorage.setItem('email', userEmail);

        if (userRole === 'admin' || verified) {
          localStorage.setItem('verified', 'true');
        } else {
          localStorage.removeItem('verified');
        }

        if (userRole === requiredRole) {
          if (isMounted) setIsAuthorized(true);
        } else {
          clearAuthStorage();
          if (isMounted) setIsAuthorized(false);
        }
      } catch (error: unknown) {
        if (error instanceof Error && (error.name === 'CanceledError' || error.name === 'AbortError')) {
          return;
        }
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        const message = error instanceof Error ? error.message : 'Unknown error';
        console.error('[ProtectedRoute] Authorization check failed:', status || message);
        if (status === 401 || status === 403) {
          clearAuthStorage();
        }
        // Fail closed on any authorization error
        if (isMounted) setIsAuthorized(false);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    verifyUser();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [requiredRole, location.pathname]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="mt-4 text-white">Verifying access...</p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return <Navigate to="/signin" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;
