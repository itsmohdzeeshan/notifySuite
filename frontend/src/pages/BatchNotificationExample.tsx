import React from 'react';
import { BatchNotificationComposer } from '../components/BatchNotificationComposer';

const BatchNotificationExample: React.FC = () => {
  const handleSuccess = (result: any) => {
    console.log('Batch notification completed successfully:', result);
    // You can show a toast notification here
    alert(`Notification sent successfully! ${result.estimatedSubscribers} subscribers processed.`);
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-4">
            Batch Notification System
          </h1>
          <p className="text-gray-600">
            This example demonstrates the batch notification system for handling large subscriber lists (10-20 lakh subscribers) 
            efficiently while providing real-time feedback and preventing server timeouts.
          </p>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-8">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Automatic batch detection (&gt;1000 subscribers)</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Real-time progress tracking</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Tenant notifications for status updates</span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Queue-based processing with retry logic</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Error handling and partial success reporting</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                <span className="text-sm text-gray-700">Memory-efficient batch processing</span>
              </div>
            </div>
          </div>
        </div>

        <BatchNotificationComposer
          projectId="your-project-id"
          onSuccess={handleSuccess}
        />

        <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">How it works</h3>
          <div className="space-y-3 text-sm text-blue-800">
            <p>
              <strong>1. Composition:</strong> When you compose a notification, the system automatically detects if you have 
              more than 1000 subscribers and switches to batch processing mode.
            </p>
            <p>
              <strong>2. Queue Processing:</strong> Large subscriber lists are processed in batches of 100 subscribers at a time 
              to prevent memory issues and server timeouts.
            </p>
            <p>
              <strong>3. Real-time Feedback:</strong> The frontend polls the job status every 2 seconds to show progress, 
              success/failure counts, and processing duration.
            </p>
            <p>
              <strong>4. Tenant Notifications:</strong> The system automatically sends tenant notifications when batch processing 
              starts, completes successfully, or fails with partial results.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BatchNotificationExample; 