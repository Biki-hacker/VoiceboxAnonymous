import React from 'react';
import type { Provider } from '@supabase/supabase-js';
import { FaGithub } from 'react-icons/fa';

export interface SocialAuthButtonsProps {
  onSocialSignIn: (provider: Provider) => void;
  disabled?: boolean;
  variant?: 'signin' | 'signup';
}

const GoogleIcon: React.FC = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const SocialAuthButtons: React.FC<SocialAuthButtonsProps> = ({
  onSocialSignIn,
  disabled = false,
  variant = 'signup',
}) => {
  const isSignIn = variant === 'signin';

  return (
    <div className="grid grid-cols-2 gap-4">
      <button
        type="button"
        onClick={() => onSocialSignIn('google')}
        disabled={disabled}
        title="Sign in with Google"
        className={
          isSignIn
            ? 'flex items-center justify-center gap-2 w-full bg-white hover:bg-gray-100 text-gray-800 font-semibold py-2 px-4 rounded-md transition-colors disabled:opacity-50 border border-gray-300'
            : 'flex items-center justify-center gap-2 w-full bg-white/5 hover:bg-white/10 text-white font-medium py-2.5 px-4 rounded-lg transition duration-200 border border-gray-700 disabled:opacity-50'
        }
      >
        <GoogleIcon />
        <span className="hidden md:inline">Google</span>
      </button>
      <button
        type="button"
        onClick={() => onSocialSignIn('github')}
        disabled={disabled}
        title="Sign in with GitHub"
        className={
          isSignIn
            ? 'flex items-center justify-center gap-2 w-full bg-gray-700 hover:bg-gray-600 text-white font-semibold py-2 px-4 rounded-md transition-colors disabled:opacity-50'
            : 'flex items-center justify-center gap-2 w-full bg-white/5 hover:bg-white/10 text-white font-medium py-2.5 px-4 rounded-lg transition duration-200 border border-gray-700 disabled:opacity-50'
        }
      >
        <FaGithub className={isSignIn ? 'text-xl' : undefined} aria-hidden="true" />
        <span className="hidden md:inline">GitHub</span>
      </button>
    </div>
  );
};

export default SocialAuthButtons;
