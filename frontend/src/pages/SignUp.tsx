// src/pages/SignUp.tsx
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import type { Provider } from '@supabase/supabase-js';
import { supabase } from '../supabaseClient';
import { api } from '../utils/axios';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import { motion } from 'framer-motion';
import SocialAuthButtons from '../components/auth/SocialAuthButtons';
import RoleSelector from '../components/auth/RoleSelector';
import RoleInstructions from '../components/auth/RoleInstructions';

interface SignUpLocationState {
  fromPricing?: boolean;
}

interface RegisterResponse {
  token?: string;
  data?: {
    accessToken?: string;
    id?: string;
  };
}

const validatePassword = (pass: string): string | null => {
  if (pass.length < 6) return 'Password must be at least 6 characters long';
  if (!/[A-Z]/.test(pass)) return 'Password must contain at least one uppercase letter';
  if (!/[a-z]/.test(pass)) return 'Password must contain at least one lowercase letter';
  if (!/\d/.test(pass)) return 'Password must contain at least one number';
  return null;
};

export default function SignUp() {
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [role, setRole] = useState('');
  const [showRoleError, setShowRoleError] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fromPricing, setFromPricing] = useState(() => {
    const fromPricingParam = new URLSearchParams(window.location.search).get('fromPricing');
    if (fromPricingParam !== null) return fromPricingParam === 'true';
    return (location.state as SignUpLocationState | null)?.fromPricing || false;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    const fromPricingParam = new URLSearchParams(window.location.search).get('fromPricing');
    const locationState = location.state as SignUpLocationState | null;
    if (fromPricingParam !== null) {
      const value = fromPricingParam === 'true';
      setFromPricing(value);
      if (value) setRole('admin');
    } else if (locationState?.fromPricing) {
      setFromPricing(true);
      setRole('admin');
    } else {
      setFromPricing(false);
    }
  }, [location.state]);

  const validateForm = (): boolean => {
    if (!role) {
      setShowRoleError(true);
      setFormError('Please select a role');
      return false;
    }
    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return false;
    }
    const passwordError = validatePassword(password);
    if (passwordError) {
      setFormError(passwordError);
      return false;
    }
    setFormError('');
    return true;
  };

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setShowRoleError(false);
    setFormError('');
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const callbackPath = role === 'admin' ? '/auth/callback/admin' : '/auth/callback/employee';
      const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}${callbackPath}`, data: { role } },
      });

      if (signUpError) {
        setFormError(signUpError.message || 'Failed to create account. Please try again.');
        return;
      }

      const supabaseToken = signUpData.session?.access_token;
      const supabaseUserId = signUpData.user?.id;
      const { data: backendData } = await api.post<RegisterResponse>('/auth/register', {
        email,
        password,
        role,
        ...(supabaseToken ? { supabaseToken } : {}),
        ...(supabaseUserId ? { supabaseUserId } : {}),
      });

      const accessToken = backendData?.token || backendData?.data?.accessToken;
      if (signUpData.session && accessToken) {
        localStorage.setItem('token', accessToken);
        localStorage.setItem('supabaseToken', signUpData.session.access_token);
        localStorage.setItem('email', email);
        localStorage.setItem('role', role);
        if (backendData?.data?.id) localStorage.setItem('userId', backendData.data.id);

        setMessage('Registration successful! Redirecting...');
        setTimeout(() => navigate(role === 'admin' ? '/admin-dashboard' : '/employee/verify'), 1500);
      } else {
        setMessage('Registration successful! Please check your email to confirm your account.');
        setEmail('');
        setPassword('');
        setConfirm('');
        setRole('');
      }
    } catch (err: unknown) {
      const errMessage = axios.isAxiosError<{ message?: string }>(err) ? err.response?.data?.message : undefined;
      setError(errMessage || 'Registration failed. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSocialSignIn = async (provider: Provider) => {
    if (!role) {
      setShowRoleError(true);
      return;
    }
    setIsSubmitting(true);
    setError('');
    setFormError('');
    try {
      const callbackPath = role === 'admin' ? '/auth/callback/admin' : '/auth/callback/employee';
      localStorage.setItem('oauth_role', role);
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}${callbackPath}`,
          queryParams: { access_type: 'offline', prompt: 'consent' },
        },
      });
      if (oauthError) throw new Error(oauthError.message);
    } catch (err: unknown) {
      console.error(`${provider} sign in error:`, err);
      setError(`Failed to sign in with ${provider}. Please try again.`);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white overflow-hidden">
      <div className="flex flex-col md:flex-row h-full">
        <motion.div
          className="w-full md:w-1/2 p-6 flex items-center justify-center -mt-4 bg-gray-900 relative z-10"
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          transition={{ type: 'spring', damping: 20, stiffness: 100, mass: 0.5, delay: 0.1 }}
          style={{ willChange: 'transform', backfaceVisibility: 'hidden', WebkitFontSmoothing: 'subpixel-antialiased', transform: 'translateZ(0)' }}
        >
          <div className="w-full max-w-md">
            <h2 className="text-3xl font-bold mt-4 mb-6 text-center">Create an Account</h2>
            <form onSubmit={handleSignUp} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  placeholder="Enter your email"
                  required
                  onChange={(e) => { setEmail(e.target.value); if (formError) setFormError(''); }}
                  className="w-full p-2.5 rounded-lg bg-gray-800 border border-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    placeholder="Create a password"
                    required
                    className="w-full p-2.5 pr-10 rounded-lg bg-gray-800 border border-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                  </button>
                </div>
              </div>

              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  placeholder="Confirm password"
                  required
                  className="w-full p-2.5 pr-10 rounded-lg bg-gray-800 border border-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  onChange={(e) => setConfirm(e.target.value)}
                />
                <button
                  type="button"
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? <FaEyeSlash size={16} /> : <FaEye size={16} />}
                </button>
              </div>

              <div className="pt-2">
                <RoleSelector role={role} onChange={setRole} fromPricing={fromPricing} showRoleError={showRoleError} onClearError={() => setShowRoleError(false)} includeHiddenInput />
              </div>

              <div className="space-y-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`w-full text-white font-medium py-3 px-4 rounded-lg transition duration-200 ${isSubmitting ? 'bg-blue-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'}`}
                >
                  Register
                </button>
                {(message || formError) && (
                  <div className={`p-3 rounded-lg text-sm text-center ${message ? 'bg-green-900/30 border border-green-800 text-green-300' : 'bg-red-900/30 border border-red-800 text-red-300'}`}>
                    {message || formError}
                  </div>
                )}
              </div>

              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-700" /></div>
                <div className="relative flex justify-center text-sm"><span className="px-2 bg-gray-900 text-gray-400">Or continue with</span></div>
              </div>

              <SocialAuthButtons onSocialSignIn={handleSocialSignIn} disabled={isSubmitting} variant="signup" />

              <div className="mt-2">
                <RoleSelector role={role} onChange={setRole} fromPricing={fromPricing} showRoleError={showRoleError} onClearError={() => setShowRoleError(false)} placeholder="Select role for social sign-in" compact />
              </div>

              <p className="text-sm text-center text-gray-400 mt-6">
                Already have an account?{' '}
                <Link to="/signin" className="text-blue-400 hover:text-blue-300 font-medium">Sign In</Link>
              </p>
            </form>

            {error && <div className="mt-4 p-3 bg-red-900/30 border border-red-800 rounded-lg text-red-300 text-sm">{error}</div>}
          </div>
        </motion.div>

        <div className="hidden md:flex md:w-1/2 bg-gradient-to-br from-blue-900/30 to-purple-900/30 flex-col items-center justify-center p-12">
          <div className="max-w-md">
            <h1 className="text-4xl font-bold mb-6">{fromPricing ? 'Start Your Organization' : 'VoiceBox Anonymous'}</h1>
            <RoleInstructions fromPricing={fromPricing} role={role} />
          </div>
        </div>

        <div className="md:hidden p-6 bg-gradient-to-r from-blue-900/30 to-purple-900/30">
          <div className="max-w-md mx-auto">
            <h1 className="text-3xl font-bold mb-4 text-center">VoiceBox Anonymous</h1>
            <RoleInstructions fromPricing={fromPricing} role={role} />
          </div>
        </div>
      </div>
    </div>
  );
}
