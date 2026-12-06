import React from 'react';
import { Link } from 'react-router-dom';

export interface RoleInstructionsProps {
  fromPricing: boolean;
  role: string;
}

const RoleInstructions: React.FC<RoleInstructionsProps> = ({ fromPricing, role }) => {
  if (fromPricing) {
    return (
      <div className="mt-4 p-4 bg-gray-800/50 rounded-lg">
        <h3 className="font-medium text-lg mb-2 text-blue-400">
          Start Your Organization's VoiceBox
        </h3>
        <p className="text-sm text-gray-300 mb-4">
          You're signing up as an Admin to create your organization's VoiceBox account.
          After signing up, you can subscribe to a plan from your dashboard to get started.
        </p>
        <p className="text-sm text-gray-400 italic">
          Note: To sign up as an Employee or access the regular signup page, please{' '}
          <Link
            to="/signup"
            className="text-blue-400 hover:underline"
            onClick={() => {
              window.history.replaceState({}, document.title, '/signup');
            }}
          >
            click here
          </Link>
          .
        </p>
      </div>
    );
  }

  if (!role) {
    return <p className="text-gray-400 text-base font-medium mt-2">Choose your role first</p>;
  }

  return (
    <div className="mt-4 p-4 bg-gray-800/50 rounded-lg">
      <h3 className="font-medium text-lg mb-2">
        {role === 'admin' ? 'Admin Instructions' : 'Employee Instructions'}
      </h3>
      <p className="text-sm text-gray-300">
        {role === 'admin'
          ? "As an admin, you will have full control over your organization's VoiceBox account. You can manage users, view analytics, and configure settings."
          : 'As an employee, you can participate in anonymous discussions, post feedback, and engage with your team while maintaining your privacy.'}
      </p>
    </div>
  );
};

export default RoleInstructions;
