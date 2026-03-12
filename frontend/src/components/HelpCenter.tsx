import React from 'react';
import { QuestionMarkCircleIcon } from '@heroicons/react/24/outline';
import { getHelpCenterUrl } from '../config/site';

interface HelpCenterProps {
  className?: string;
}

export default function HelpCenter({ className = '' }: HelpCenterProps) {
  const handleHelpCenter = () => {
    window.open(getHelpCenterUrl(), '_blank');
  };

  return (
    <button
      onClick={handleHelpCenter}
      className={`flex items-center space-x-2 text-gray-600 hover:text-indigo-600 transition-colors duration-200 ${className}`}
    >
      <QuestionMarkCircleIcon className="w-5 h-5" />
      <span className="text-sm font-medium">Help Center</span>
    </button>
  );
}
