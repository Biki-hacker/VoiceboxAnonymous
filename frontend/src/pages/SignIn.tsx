// src/pages/SignIn.tsx
import React, { useState } from 'react';
import axios from 'axios';
import type { Provider } from '@supabase/supabase-js';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../supabaseClient';
import { api } from '../utils/axios';
import { decodeJwtPayload } from '../utils/jwt';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import SocialAuthButtons from '../components/auth/SocialAuthButtons';

interface SignInResponse {
  token?: string;
  role?: string;
  verified?: boolean;
  orgId?: string;
  userId?: string;
  user?: {
    _id?: string;
  };
}

export default function SignIn() {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value.trim(),
    }));
  };

  const handleSocialSignIn = async (provider: Provider) => {
    try {
      setMessage('');
      setLoading(true);
      localStorage.setItem('redirectAfterSignIn', window.location.pathname);

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        throw error;
      }
    } catch (err: unknown) {
      console.error('Social sign-in error:', err);
      setMessage(err instanceof Error ? err.message : 'Social sign-in failed. Please try again.');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setMessage('');
    setLoading(true);

    const { email, password } = formData;
    if (!email || !password) {
      setMessage('Please enter both email and password.');
      setLoading(false);
      return;
    }

    try {
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setMessage(signInError.message);
        return;
      }

      if (!signInData.session) {
        setMessage('Login succeeded but no session returned.');
        return;
      }

      let backendResponse;
      try {
        backendResponse = await api.post<SignInResponse>(
          '/auth/login',
          {
            email,
            supabaseToken: signInData.session.access_token,
          },
          {
            headers: {
              'Content-Type': 'application/json',
              Accept: 'application/json',
            },
            timeout: 10000,
          }
        );
      } catch (err: unknown) {
        if (axios.isAxiosError(err)) {
          console.error('Backend authentication error:', err.response?.data || err.message);
          throw new Error(`Backend authentication failed: ${err.message}`);
        }
        const errMessage = err instanceof Error ? err.message : 'Unknown error';
        throw new Error(`Backend authentication failed: ${errMessage}`);
      }

      if (!backendResponse?.data) {
        throw new Error('No data received from authentication server');
      }

      const { token, role, verified, orgId, userId, user } = backendResponse.data;

      if (!token || role === undefined || verified === undefined) {
        throw new Error('Invalid authentication response received');
      }

      let resolvedUserId = userId || user?._id;
      if (!resolvedUserId && token) {
        const decodedToken = decodeJwtPayload(token);
        resolvedUserId = decodedToken?.userId || decodedToken?.user?._id || decodedToken?.sub;
      }

      const storageUserId = resolvedUserId || email;

      localStorage.setItem('email', email);
      localStorage.setItem('role', role);
      localStorage.setItem('verified', String(verified || false));
      localStorage.setItem('orgId', orgId || '');
      localStorage.setItem('token', token);
      localStorage.setItem('userId', storageUserId);
      localStorage.setItem('supabaseToken', signInData.session.access_token);

      if (role === 'admin') {
        navigate('/admin-dashboard');
      } else if (role === 'employee') {
        navigate(verified ? '/employee-dashboard' : '/verify');
      } else {
        setMessage('Unrecognized user role.');
      }
    } catch (err: unknown) {
      console.error('Error during sign in process:', err);
      const errMessage = axios.isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setMessage(
        errMessage || 'Sign in failed. Please check your credentials or try again later.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 text-white p-4">
      <div className="w-full max-w-md bg-gray-800 rounded-lg shadow-md p-6">
        <h1 className="text-2xl font-bold text-center mb-6">Sign In</h1>

        <div className="mb-6">
          <SocialAuthButtons
            onSocialSignIn={handleSocialSignIn}
            disabled={loading}
            variant="signin"
          />

          <div className="flex items-center my-4">
            <div className="flex-grow border-t border-gray-600"></div>
            <span className="px-3 text-gray-400">or</span>
            <div className="flex-grow border-t border-gray-600"></div>
          </div>
        </div>

        <h2 className="text-2xl font-bold mb-4 text-center">Sign In</h2>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <input
            name="email"
            type="email"
            placeholder="Email"
            required
            className="p-2 rounded text-black"
            value={formData.email}
            onChange={handleChange}
          />
          <div className="relative">
            <input
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Password"
              required
              className="p-2 pr-10 rounded text-black w-full"
              value={formData.password}
              onChange={handleChange}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-black"
              tabIndex={-1}
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <FaEyeSlash size={18} /> : <FaEye size={18} />}
            </button>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-500 hover:bg-blue-600 text-white py-2 rounded disabled:bg-blue-300"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>
          {message && <p className="text-sm text-red-400 text-center">{message}</p>}
        </form>
        <div className="text-center mt-4">
          <p>
            Don't have an account?{' '}
            <Link to="/signup" className="text-blue-400 hover:underline">
              Sign Up
            </Link>
          </p>
          <p className="mt-2">
            <Link to="/forgotpassword" className="text-blue-400 hover:underline">
              Forgot Password?
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
