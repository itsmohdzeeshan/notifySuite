import { Fragment, useState, useRef, useEffect } from 'react'
import { Dialog, Transition } from '@headlessui/react'
import { XMarkIcon } from '@heroicons/react/24/outline'
import { SubscriberType } from '../types/subscriber'
import { SubscriberService } from '../services/subscriber.service'
import { useToast } from '../contexts/ToastContext'


interface NewSubscriberModalProps {
  isOpen: boolean
  onClose: () => void
  projectId: string
  onSubscriberCreated: () => void
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export default function NewSubscriberModal({
  isOpen,
  onClose,
  projectId,
  onSubscriberCreated
}: NewSubscriberModalProps) {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    identifier: '',
    name: '',
    type: SubscriberType.EMAIL,
    tags: [] as string[],
    preferences: {
      push: true,
      inapp: true,
      web: true,
      mobile: true
    }
  });
  const [error, setError] = useState<{ identifier?: string; name?: string }>({});
  const identifierRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen && identifierRef.current) {
      identifierRef.current.focus();
    }
  }, [isOpen]);

  const validate = () => {
    const err: { identifier?: string; name?: string } = {};
    if (!formData.identifier.trim()) {
      err.identifier = 'This field is required.';
    } else if (formData.type === SubscriberType.EMAIL && !isValidEmail(formData.identifier)) {
      err.identifier = 'Please enter a valid email address.';
    }
    return err;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validate();
    setError(err);
    if (Object.keys(err).length > 0) return;
    setLoading(true);
    try {
      await SubscriberService.createSubscriber(projectId, formData);
      showToast('Subscriber created successfully', 'success');
      onSubscriberCreated();
      onClose();
      setFormData({
        identifier: '',
        name: '',
        type: SubscriberType.EMAIL,
        tags: [],
        preferences: { push: true, inapp: true, web: true, mobile: true }
      });
      setError({});
    } catch (error) {
      showToast('Failed to create subscriber', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    setError({ ...error, [name]: undefined });
  };

  const handlePreferenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        [name]: checked
      }
    }));
  };

  const identifierLabel =
    formData.type === SubscriberType.EMAIL
      ? 'Email'
      : formData.type === SubscriberType.DEVICE
      ? 'Device Token'
      : 'Web Push Token';
  const identifierPlaceholder =
    formData.type === SubscriberType.EMAIL
      ? 'Enter email address'
      : formData.type === SubscriberType.DEVICE
      ? 'Enter device token'
      : 'Enter web push token';

  const isFormValid =
    formData.identifier.trim() &&
    (formData.type !== SubscriberType.EMAIL || isValidEmail(formData.identifier));

  return (
    <Transition.Root show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-10" onClose={onClose}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-300"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-200"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" />
        </Transition.Child>

        <div className="fixed inset-0 z-10 overflow-y-auto">
          <div className="flex min-h-full items-end justify-center p-4 text-center sm:items-center sm:p-0">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
              enterTo="opacity-100 translate-y-0 sm:scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 translate-y-0 sm:scale-100"
              leaveTo="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            >
              <Dialog.Panel className="relative transform overflow-hidden rounded-lg bg-white px-4 pb-4 pt-5 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg sm:p-6">
                <div className="absolute right-0 top-0 hidden pr-4 pt-4 sm:block">
                  <button
                    type="button"
                    className="rounded-md bg-white text-gray-400 hover:text-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                    onClick={onClose}
                  >
                    <span className="sr-only">Close</span>
                    <XMarkIcon className="h-6 w-6" aria-hidden="true" />
                  </button>
                </div>
                <div className="sm:flex sm:items-start">
                  <div className="mt-3 text-center sm:mt-0 sm:text-left w-full">
                    <Dialog.Title as="h3" className="text-base font-semibold leading-6 text-gray-900">
                      Add New Subscriber
                    </Dialog.Title>
                    <form onSubmit={handleSubmit} className="mt-6 space-y-6">
                      <div>
                        <label htmlFor="type" className="block text-sm font-medium text-gray-700">
                          Type
                        </label>
                        <select
                          id="type"
                          name="type"
                          value={formData.type}
                          onChange={handleChange}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm"
                        >
                          <option value={SubscriberType.EMAIL}>Email</option>
                          <option value={SubscriberType.DEVICE}>Device Token</option>
                          <option value={SubscriberType.WEB_PUSH}>Web Push</option>
                        </select>
                      </div>

                      <div>
                        <label htmlFor="identifier" className="block text-sm font-medium text-gray-700">
                          {identifierLabel}
                        </label>
                        <input
                          type={formData.type === SubscriberType.EMAIL ? 'email' : 'text'}
                          name="identifier"
                          id="identifier"
                          ref={identifierRef}
                          value={formData.identifier}
                          onChange={handleChange}
                          required
                          className={`mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2 ${error.identifier ? 'border-red-500' : ''}`}
                          placeholder={identifierPlaceholder}
                          aria-invalid={!!error.identifier}
                          aria-describedby={error.identifier ? 'identifier-error' : undefined}
                        />
                        {error.identifier && (
                          <p id="identifier-error" className="text-red-500 text-xs mt-1">{error.identifier}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                          Name (Optional)
                        </label>
                        <input
                          type="text"
                          name="name"
                          id="name"
                          value={formData.name}
                          onChange={handleChange}
                          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm px-3 py-2"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Preferences</label>
                        <div className="mt-2 space-y-2">
                          <div className="flex items-center">
                            <input
                              type="checkbox"
                              name="push"
                              checked={formData.preferences.push}
                              onChange={handlePreferenceChange}
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <label htmlFor="push" className="ml-2 block text-sm text-gray-900">
                              Push Notifications
                            </label>
                          </div>
                          <div className="flex items-center">
                            <input
                              type="checkbox"
                              name="inapp"
                              checked={formData.preferences.inapp}
                              onChange={handlePreferenceChange}
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <label htmlFor="inapp" className="ml-2 block text-sm text-gray-900">
                              In-App Notifications
                            </label>
                          </div>
                          <div className="flex items-center">
                            <input
                              type="checkbox"
                              name="web"
                              checked={formData.preferences.web}
                              onChange={handlePreferenceChange}
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <label htmlFor="web" className="ml-2 block text-sm text-gray-900">
                              Web Notifications
                            </label>
                          </div>
                          <div className="flex items-center">
                            <input
                              type="checkbox"
                              name="mobile"
                              checked={formData.preferences.mobile}
                              onChange={handlePreferenceChange}
                              className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <label htmlFor="mobile" className="ml-2 block text-sm text-gray-900">
                              Mobile Notifications
                            </label>
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 sm:mt-4 sm:flex sm:flex-row-reverse">
                        <button
                          type="submit"
                          disabled={loading || !isFormValid}
                          className={`inline-flex w-full justify-center rounded-md bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 sm:ml-3 sm:w-auto ${loading || !isFormValid ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          {loading ? 'Creating...' : 'Create Subscriber'}
                        </button>
                        <button
                          type="button"
                          className="mt-3 inline-flex w-full justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 sm:mt-0 sm:w-auto"
                          onClick={onClose}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </Dialog.Panel>
            </Transition.Child>
          </div>
        </div>
      </Dialog>
    </Transition.Root>
  )
} 