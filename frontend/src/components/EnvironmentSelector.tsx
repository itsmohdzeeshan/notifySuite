import { useProject } from '../contexts/ProjectContext';

export default function EnvironmentSelector() {
  const { environment, setEnvironment } = useProject();

  return (
    <div className="bg-white shadow rounded-lg p-6 mb-6">
      <h3 className="text-lg font-medium text-gray-900 mb-4">Environment Settings</h3>
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className={`h-3 w-3 rounded-full ${environment === 'production' ? 'bg-red-500' : 'bg-green-500'}`} />
          <span className="text-sm font-medium text-gray-700">
            Currently Active: {environment === 'production' ? 'Production' : 'Sandbox'}
          </span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setEnvironment('sandbox')}
            className={`px-4 py-2 text-sm font-medium rounded-md ${
              environment === 'sandbox'
                ? 'bg-green-100 text-green-700 border border-green-200'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            Sandbox
          </button>
          <button
            onClick={() => setEnvironment('production')}
            className={`px-4 py-2 text-sm font-medium rounded-md ${
              environment === 'production'
                ? 'bg-red-100 text-red-700 border border-red-200'
                : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            Production
          </button>
        </div>
      </div>
      <p className="mt-4 text-sm text-gray-500">
        {environment === 'production' 
          ? 'Production mode is active. All notifications will be sent to real users.'
          : 'Sandbox mode is active. Use this environment for testing purposes.'}
      </p>
    </div>
  );
} 