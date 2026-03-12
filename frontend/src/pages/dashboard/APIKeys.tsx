import { useEffect, useState } from 'react'
import { ClipboardDocumentIcon, EyeIcon, EyeSlashIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import ConfirmationModal from '../../components/modals/ConfirmationModal'
import { useProject } from '../../contexts/ProjectContext'
import { apiKeyService, ApiKey, CreateApiKeyDto } from '../../services/apiKey.service'

export default function APIKeys() {
  const { environment, setEnvironment, projectId } = useProject();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showKeyId, setShowKeyId] = useState<string | null>(null);
  const [confirmationModal, setConfirmationModal] = useState<{
    isOpen: boolean;
    keyId: string | null;
    action: 'activate' | 'deactivate';
  }>({
    isOpen: false,
    keyId: null,
    action: 'deactivate',
  });
  const [creating, setCreating] = useState(false);

  const fetchKeys = async () => {
    if (!projectId) return;
    setIsLoading(true);
    setError(null);
    try {
      const allKeys = await apiKeyService.list(projectId);
      setKeys(allKeys.filter(k => k.status === 'active' || k.status === 'inactive'));
    } catch (err) {
      setError('Failed to load API keys.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchKeys();
    // eslint-disable-next-line
  }, [projectId, environment]);

  const handleCreateKey = async () => {
    if (!projectId) return;
    setCreating(true);
    try {
      const newKey = await apiKeyService.create(projectId, { name: `${environment} key`, environment });
      setKeys(prev => [...prev, newKey]);
    } catch (err) {
      setError('Failed to create API key.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusClick = (key: ApiKey) => {
    setConfirmationModal({
      isOpen: true,
      keyId: key.id,
      action: key.status === 'active' ? 'deactivate' : 'activate',
    });
  };

  const handleToggleStatus = async () => {
    if (!projectId || !confirmationModal.keyId) return;
    setIsLoading(true);
    try {
      const key = keys.find(k => k.id === confirmationModal.keyId);
      if (!key) return;
      if (key.status === 'active') {
        await apiKeyService.delete(projectId, key.id);
        setKeys(prev => prev.filter(k => k.id !== key.id));
      } else {
        const newKey = await apiKeyService.create(projectId, { name: key.name, environment });
        setKeys(prev => [...prev, newKey]);
      }
    } catch (err) {
      setError('Failed to update API key status.');
    } finally {
      setIsLoading(false);
      setConfirmationModal({ ...confirmationModal, isOpen: false });
    }
  };

  const maskApiKey = (key: string) => `${key.slice(0, 8)}...${key.slice(-4)}`;

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      setError('Failed to copy API key.');
    }
  };

  const filteredKeys = keys.filter(key => key.status === 'active' && key.environment === environment);

  return (
    <div className="space-y-6 px-2 sm:px-0">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-2xl font-bold text-gray-900">API Keys</h2>
          <p className="mt-1 text-xs sm:text-sm text-gray-500">
            Manage your API keys for different environments
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4 w-full sm:w-auto">
          <div className="flex gap-2 w-full sm:w-auto">
            <span className="text-xs sm:text-sm font-medium self-center">Environment:</span>
            <button
              className={`px-2 sm:px-3 py-1 rounded-l ${environment === 'sandbox' ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}
              onClick={() => setEnvironment('sandbox')}
              disabled={environment === 'sandbox'}
            >
              Sandbox
            </button>
            <button
              className={`px-2 sm:px-3 py-1 rounded-r ${environment === 'production' ? 'bg-indigo-600 text-white' : 'bg-gray-200'}`}
              onClick={() => setEnvironment('production')}
              disabled={environment === 'production'}
            >
              Production
            </button>
          </div>
          <button
            onClick={handleCreateKey}
            className="w-full sm:w-auto px-3 sm:px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50"
            disabled={creating || isLoading}
          >
            {creating ? 'Generating...' : 'Generate New Key'}
          </button>
        </div>
      </div>

      {error && <div className="text-red-600 text-xs sm:text-sm">{error}</div>}

      {/* Warning for Production Environment */}
      {environment === 'production' && (
        <div className="rounded-md bg-yellow-50 p-3 sm:p-4">
          <div className="flex flex-col sm:flex-row">
            <div className="flex-shrink-0 flex items-center justify-center">
              <ExclamationTriangleIcon className="h-5 w-5 text-yellow-400" aria-hidden="true" />
            </div>
            <div className="sm:ml-3 mt-2 sm:mt-0">
              <h3 className="text-xs sm:text-sm font-medium text-yellow-800">Production Environment</h3>
              <div className="mt-1 sm:mt-2 text-xs sm:text-sm text-yellow-700">
                <p>
                  These are your production API keys. They can affect your live data and should be kept secure.
                  Never share your production API keys or commit them to version control.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white shadow rounded-lg overflow-x-auto">
        {isLoading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : (
          <table className="min-w-full divide-y divide-gray-200 text-xs sm:text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-2 sm:px-6 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Key</th>
                <th className="px-2 sm:px-6 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-2 sm:px-6 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Created</th>
                <th className="px-2 sm:px-6 py-3 text-left font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredKeys.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-2 sm:px-6 py-8 text-center text-xs sm:text-sm text-gray-500">
                    No API keys found for this environment.
                    <br />
                    <button
                      onClick={handleCreateKey}
                      className="mt-2 text-indigo-600 hover:text-indigo-900"
                      disabled={creating || isLoading}
                    >
                      Generate your first key
                    </button>
                  </td>
                </tr>
              ) : (
                filteredKeys.map((key) => (
                  <tr key={key.id}>
                    <td className="px-2 sm:px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <code className="text-xs sm:text-sm font-mono">
                          {showKeyId === key.id ? key.key : maskApiKey(key.key)}
                        </code>
                        <button
                          onClick={() => setShowKeyId(showKeyId === key.id ? null : key.id)}
                          className="text-gray-400 hover:text-gray-600"
                          title={showKeyId === key.id ? "Hide API Key" : "Show API Key"}
                        >
                          {showKeyId === key.id ? (
                            <EyeSlashIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                          ) : (
                            <EyeIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                          )}
                        </button>
                        <button
                          onClick={() => copyToClipboard(key.key)}
                          className="text-gray-400 hover:text-gray-600"
                          title="Copy to clipboard"
                        >
                          <ClipboardDocumentIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-2 sm:px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                        key.status === 'active'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {key.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-2 sm:px-6 py-4 whitespace-nowrap text-xs sm:text-sm text-gray-500">
                      {new Date(key.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-2 sm:px-6 py-4 whitespace-nowrap text-xs sm:text-sm">
                      <button
                        onClick={() => handleStatusClick(key)}
                        className={`font-medium ${
                          key.status === 'active'
                            ? 'text-red-600 hover:text-red-900'
                            : 'text-green-600 hover:text-green-900'
                        }`}
                        disabled={isLoading}
                      >
                        {key.status === 'active' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      <ConfirmationModal
        isOpen={confirmationModal.isOpen}
        onClose={() => setConfirmationModal({ ...confirmationModal, isOpen: false })}
        onConfirm={handleToggleStatus}
        title={`${confirmationModal.action === 'deactivate' ? 'Deactivate' : 'Activate'} API Key`}
        message={`Are you sure you want to ${confirmationModal.action} this API key? ${
          confirmationModal.action === 'deactivate'
            ? 'This will prevent any further API calls using this key.'
            : 'This will allow API calls using this key.'
        }`}
        confirmText={confirmationModal.action === 'deactivate' ? 'Deactivate' : 'Activate'}
        type={confirmationModal.action === 'deactivate' ? 'danger' : 'info'}
      />
    </div>
  )
} 