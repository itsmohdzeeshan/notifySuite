import React from 'react';
import { CheckIcon, StarIcon } from '@heroicons/react/24/outline';
import { useNavigate } from 'react-router-dom';

interface UpgradePromptProps {
  className?: string;
}

export default function UpgradePrompt({ className = '' }: UpgradePromptProps) {
  const navigate = useNavigate();

  const handleUpgrade = () => {
    navigate('/pricing');
  };

  return (
    <div className={`bg-gray-50 rounded-lg p-6 border border-gray-200 ${className}`}>
      <div className="flex items-start space-x-3">
        <div className="flex-shrink-0">
          <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
            <StarIcon className="w-6 h-6 text-white" />
          </div>
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">
            Unlock Pro Features
          </h3>
          <p className="text-gray-600 text-sm mb-4">
            Get advanced analytics, unlimited campaigns, priority support & more—scale your notification strategy.
          </p>
          
          <div className="space-y-2 mb-4">
            <div className="flex items-center space-x-2">
              <CheckIcon className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700">Unlimited Campaigns</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckIcon className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700">Advanced Analytics</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckIcon className="w-4 h-4 text-green-500 flex-shrink-0" />
              <span className="text-sm text-gray-700">Priority Support</span>
            </div>
          </div>
          
          <button
            onClick={handleUpgrade}
            className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-medium py-2.5 px-4 rounded-lg transition-all duration-200 transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            Upgrade Now
          </button>
        </div>
      </div>
    </div>
  );
}
