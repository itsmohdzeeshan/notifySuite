import React, { useState } from 'react';
import { useTour } from '../../contexts/TourContext';
import { PlayIcon, CheckCircleIcon, XCircleIcon, ArrowPathIcon } from '@heroicons/react/24/outline';

interface TourManagerProps {
  className?: string;
}

export default function TourManager({ className = '' }: TourManagerProps) {
  const { 
    tourState, 
    hasSeenTour, 
    markTourAsSeen, 
    resetTour, 
    startTour 
  } = useTour();
  
  const [availableTours] = useState([
    {
      id: 'dashboard-tour',
      name: 'Dashboard Tour',
      description: 'Learn about the main dashboard features',
      steps: 6,
    },
    {
      id: 'onboarding-tour',
      name: 'Setup Tour',
      description: 'Guide for setting up notifications',
      steps: 6,
    },
  ]);

  const handleStartTour = (tourId: string) => {
    // This would need to be implemented with actual tour steps
    console.log(`Starting tour: ${tourId}`);
  };

  const handleResetTour = (tourId: string) => {
    resetTour(tourId);
  };

  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 ${className}`}>
      <div className="px-6 py-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Tour Management</h3>
        <p className="text-sm text-gray-600 mt-1">
          Manage interactive tours to help users learn the platform
        </p>
      </div>
      
      <div className="p-6">
        <div className="space-y-4">
          {availableTours.map((tour) => {
            const hasSeen = hasSeenTour(tour.id);
            
            return (
              <div
                key={tour.id}
                className="flex items-center justify-between p-4 bg-gray-50 rounded-lg"
              >
                <div className="flex-1">
                  <div className="flex items-center space-x-3">
                    <h4 className="text-sm font-medium text-gray-900">
                      {tour.name}
                    </h4>
                    {hasSeen ? (
                      <CheckCircleIcon className="w-4 h-4 text-green-500" />
                    ) : (
                      <XCircleIcon className="w-4 h-4 text-gray-400" />
                    )}
                  </div>
                  <p className="text-xs text-gray-600 mt-1">
                    {tour.description} • {tour.steps} steps
                  </p>
                </div>
                
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleStartTour(tour.id)}
                    className="flex items-center space-x-1 px-3 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-md hover:bg-blue-100 transition-colors"
                  >
                    <PlayIcon className="w-3 h-3" />
                    <span>Start</span>
                  </button>
                  
                  {hasSeen && (
                    <button
                      onClick={() => handleResetTour(tour.id)}
                      className="flex items-center space-x-1 px-3 py-1.5 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                    >
                      <ArrowPathIcon className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        
        <div className="mt-6 p-4 bg-blue-50 rounded-lg">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0">
              <PlayIcon className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h4 className="text-sm font-medium text-blue-900">
                Tour Tips
              </h4>
              <p className="text-xs text-blue-700 mt-1">
                Tours are automatically shown to new users. You can restart any tour 
                at any time to refresh your knowledge of the platform.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

