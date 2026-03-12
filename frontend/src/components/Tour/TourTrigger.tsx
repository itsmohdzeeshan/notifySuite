import React from 'react';
import { PlayIcon, QuestionMarkCircleIcon } from '@heroicons/react/24/outline';
import { useTour } from '../../contexts/TourContext';

interface TourTriggerProps {
  tourId: string;
  steps: any[];
  children?: React.ReactNode;
  variant?: 'button' | 'icon' | 'text';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showOnFirstVisit?: boolean;
}

export default function TourTrigger({
  tourId,
  steps,
  children,
  variant = 'button',
  size = 'md',
  className = '',
  showOnFirstVisit = false,
}: TourTriggerProps) {
  const { startTour, hasSeenTour, markTourAsSeen } = useTour();

  const handleStartTour = () => {
    startTour(steps, tourId);
    markTourAsSeen(tourId);
  };

  // Show tour automatically on first visit
  React.useEffect(() => {
    if (showOnFirstVisit && !hasSeenTour(tourId)) {
      const timer = setTimeout(() => {
        handleStartTour();
      }, 1000); // Delay to ensure page is loaded
      
      return () => clearTimeout(timer);
    }
  }, [showOnFirstVisit, tourId, hasSeenTour]);

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return 'px-3 py-1.5 text-sm';
      case 'lg':
        return 'px-6 py-3 text-lg';
      default:
        return 'px-4 py-2 text-base';
    }
  };

  const getVariantClasses = () => {
    switch (variant) {
      case 'icon':
        return 'p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors';
      case 'text':
        return 'text-blue-600 hover:text-blue-700 underline text-sm font-medium transition-colors';
      default:
        return `bg-blue-600 text-white hover:bg-blue-700 rounded-lg font-medium transition-colors ${getSizeClasses()}`;
    }
  };

  if (variant === 'icon') {
    return (
      <button
        onClick={handleStartTour}
        className={`${getVariantClasses()} ${className}`}
        title="Start tour"
      >
        {children || <QuestionMarkCircleIcon className="w-5 h-5" />}
      </button>
    );
  }

  if (variant === 'text') {
    return (
      <button
        onClick={handleStartTour}
        className={`${getVariantClasses()} ${className}`}
      >
        {children || 'Take a tour'}
      </button>
    );
  }

  return (
    <button
      onClick={handleStartTour}
      className={`${getVariantClasses()} ${className} flex items-center space-x-2`}
    >
      {children || (
        <>
          <PlayIcon className="w-4 h-4" />
          <span>Start Tour</span>
        </>
      )}
    </button>
  );
}

