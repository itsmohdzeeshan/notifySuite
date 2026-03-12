import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { useProject, Environment } from '../contexts/ProjectContext';

export default function EnvironmentSwitch() {
  const { environment, setEnvironment } = useProject();

  return (
    <div className="space-y-4">
      <div className="bg-white shadow rounded-lg p-4">
        <div className="sm:flex sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold leading-6 text-gray-900">Environment</h3>
            <p className="mt-1 text-sm text-gray-500">
              {environment === 'sandbox' 
                ? 'Test your integration without affecting real data'
                : 'Use production environment for live data'}
            </p>
          </div>
          <div className="mt-4 sm:ml-4 sm:mt-0">
            <div className="bg-gray-100 p-0.5 rounded-lg flex space-x-1">
              <button
                onClick={() => setEnvironment('sandbox')}
                className={`px-4 py-2 text-sm font-medium rounded-md ${
                  environment === 'sandbox'
                    ? 'bg-white text-gray-900 shadow'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Sandbox
              </button>
              <button
                onClick={() => setEnvironment('production')}
                className={`px-4 py-2 text-sm font-medium rounded-md ${
                  environment === 'production'
                    ? 'bg-white text-gray-900 shadow'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                Production
              </button>
            </div>
          </div>
        </div>
      </div>

      {environment === 'production' && (
        <div className="rounded-md bg-yellow-50 p-4">
          <div className="flex">
            <div className="flex-shrink-0">
              <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" aria-hidden="true" />
            </div>
            <div className="ml-3">
              <h3 className="text-sm font-medium text-yellow-800">Production Environment</h3>
              <div className="mt-2 text-sm text-yellow-700">
                <p>
                  You are currently in production mode. Any actions you take will affect live data.
                  Please proceed with caution.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 