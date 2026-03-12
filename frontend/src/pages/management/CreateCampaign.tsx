import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { campaignService } from '../../services/campaign.service';
import { apiService } from '../../services/api.service';
import { TagService, Tag } from '../../services/tag.service';
import {
  CreateCampaignDto,
  CampaignStatus,
  CampaignPriority,
  CampaignChannel,
  CampaignFilterDefinition,
} from '../../types/campaign';
import {
  ArrowLeftIcon,
  BellIcon,
  DevicePhoneMobileIcon,
  EnvelopeIcon,
  ComputerDesktopIcon,
  LinkIcon,
  PhotoIcon,
  EyeIcon,
  EyeSlashIcon,
  XMarkIcon,
  TagIcon,
  ExclamationCircleIcon,
} from '@heroicons/react/24/outline';
import { useEffect } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import NotificationPreview from '../../components/NotificationPreview';
import { projectService } from '../../services/project.service';

const channelOptions = [
  { value: CampaignChannel.WEB_PUSH, label: 'Web Push', icon: ComputerDesktopIcon },
  { value: CampaignChannel.FCM, label: 'Firebase Cloud Messaging', icon: DevicePhoneMobileIcon },
  { value: CampaignChannel.EMAIL, label: 'Email', icon: EnvelopeIcon },
];

const priorityOptions = [
  { value: CampaignPriority.LOW, label: 'Low' },
  { value: CampaignPriority.NORMAL, label: 'Normal' },
  { value: CampaignPriority.HIGH, label: 'High' },
  { value: CampaignPriority.URGENT, label: 'Urgent' },
];

export default function CreateCampaign() {
  const navigate = useNavigate();
  const { projectId } = useParams();
  const { environment } = useProject();
  const { showToast } = useToast();
  
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<CreateCampaignDto>({
    title: '',
    message: '',
    description: '',
    priority: CampaignPriority.NORMAL,
    channel: CampaignChannel.WEB_PUSH,
    status: CampaignStatus.DRAFT,
  });
  const [autoFillUrl, setAutoFillUrl] = useState('');
  const [autoFillLoading, setAutoFillLoading] = useState(false);
  const [autoFillError, setAutoFillError] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [scheduleType, setScheduleType] = useState<'now' | 'later'>('now');
  const [scheduledAt, setScheduledAt] = useState<Date | null>(null);
  const [projectSettings, setProjectSettings] = useState<any>(null);
  const [availableTags, setAvailableTags] = useState<Tag[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagsLoading, setTagsLoading] = useState(false);
  const [estimatedSubscribers, setEstimatedSubscribers] = useState<number | null>(null);


  useEffect(() => {
    if (!projectId) return;
    projectService.getProjectSettings(projectId).then((settings) => {
      setProjectSettings(settings);
    });
  }, [projectId]);

  useEffect(() => {
    if (!projectId) return;
    
    const fetchTags = async () => {
      setTagsLoading(true);
      try {
        const response = await TagService.listTags(projectId, 1, 1000); // Get all tags
        console.log('CreateCampaign TagService response:', response);
        console.log('Response data type:', typeof response.data);
        console.log('Response data:', response.data);
        
        // Ensure we have a proper array
        const tagsArray = Array.isArray(response.data) ? response.data : [];
        console.log('Tags array:', tagsArray);
        setAvailableTags(tagsArray);
      } catch (error) {
        console.error('Failed to fetch tags:', error);
        showToast('Failed to fetch tags', 'error');
        setAvailableTags([]); // Set to empty array on error
      } finally {
        setTagsLoading(false);
      }
    };

    fetchTags();
  }, [projectId, showToast]);

  // Calculate estimated subscribers when selected tags change
  useEffect(() => {
    const calculateEstimatedSubscribers = () => {
      if (selectedTags.length === 0) {
        setEstimatedSubscribers(null);
        return;
      }

      // Calculate total subscribers from selected tags
      // Note: Approximation since a subscriber can have multiple tags
      const totalSubscribers = selectedTags.reduce((total, tagName) => {
        const tag = availableTags.find(t => t.name === tagName);
        return total + (tag?.subscriberCount || 0);
      }, 0);

      setEstimatedSubscribers(totalSubscribers);
    };

    calculateEstimatedSubscribers();
  }, [selectedTags, availableTags]);

  const handleInputChange = (field: keyof CreateCampaignDto, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!projectId) return;
    
    try {
      setLoading(true);
      const { scheduledAt: _omit, ...formDataWithoutScheduledAt } = formData;
      
      // Create filter definition if tags are selected
      const filterDefinition: CampaignFilterDefinition | undefined = selectedTags.length > 0 ? {
        tags: selectedTags,
      } : undefined;

      const payload = {
        ...formDataWithoutScheduledAt,
        filterDefinition,
        ...(scheduleType === 'later' && scheduledAt ? {
          scheduledAt, // pass as Date
          status: CampaignStatus.SCHEDULED,
        } : { status: CampaignStatus.DRAFT }),
      };
      await campaignService.create(projectId, payload);
      showToast('Campaign created successfully', 'success');
      navigate(`/projects/${projectId}/campaigns`);
    } catch (error) {
      showToast('Failed to create campaign', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleAutoFill = async () => {
    if (!autoFillUrl) return;
    setAutoFillLoading(true);
    setAutoFillError(null);
    try {
      const response = await apiService.get('/fetch-meta', { params: { url: autoFillUrl } });
      const meta = response.data as { title?: string; description?: string; image?: string; logoUrl?: string };
      setFormData(prev => ({
        ...prev,
        title: meta.title || prev.title,
        message: meta.description || prev.message,
        description: meta.description || prev.description,
        imageUrl: meta.image || prev.imageUrl,
        logoUrl: meta.logoUrl || prev.logoUrl,
        deepLink: autoFillUrl, // Ensure deepLink is set
      }));
    } catch (e: any) {
      setAutoFillError(e.message || 'Failed to fetch details');
    } finally {
      setAutoFillLoading(false);
    }
  };

  const TITLE_LIMIT = 50;
  const MESSAGE_LIMIT = 200;

  return (
    <div className="px-2 sm:px-6 lg:px-8 py-8 flex justify-center">
      <div className="w-full max-w-7xl flex flex-col md:flex-row gap-10 items-start">
        {/* Main Form */}
        <form onSubmit={handleSubmit} className="space-y-6 flex-1 min-w-[340px] max-w-2xl mx-auto">
          {/* Basic Information */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Campaign Information</h3>
            <div className="space-y-4">
              <div>
                <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                  Campaign Title *
                </label>
                <div className="flex items-center justify-between">
                  <input
                    type="text"
                    id="title"
                    required
                    value={formData.title}
                    onChange={(e) => handleInputChange('title', e.target.value)}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="Enter campaign title"
                  />
                  <span className={`ml-2 text-xs ${formData.title.length > TITLE_LIMIT ? 'text-red-500' : 'text-gray-500'}`}>{formData.title.length}/{TITLE_LIMIT}</span>
                </div>
                {formData.title.length > TITLE_LIMIT && (
                  <div className="text-xs text-red-500 mt-1">
                    Recommended max {TITLE_LIMIT} characters for best notification display.
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="message" className="block text-sm font-medium text-gray-700">
                  Message *
                </label>
                <div className="flex items-center justify-between">
                  <textarea
                    id="message"
                    required
                    rows={4}
                    value={formData.message}
                    onChange={(e) => handleInputChange('message', e.target.value)}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    placeholder="Enter your notification message"
                  />
                  <span className={`ml-2 text-xs ${formData.message.length > MESSAGE_LIMIT ? 'text-red-500' : 'text-gray-500'}`}>{formData.message.length}/{MESSAGE_LIMIT}</span>
                </div>
                {formData.message.length > MESSAGE_LIMIT && (
                  <div className="text-xs text-red-500 mt-1">
                    Recommended max {MESSAGE_LIMIT} characters for best notification display.
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="description" className="block text-sm font-medium text-gray-700">
                  Description
                </label>
                <textarea
                  id="description"
                  rows={3}
                  value={formData.description || ''}
                  onChange={(e) => handleInputChange('description', e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="Optional description for this campaign"
                />
              </div>
              <div>
                <label htmlFor="imageUrl" className="block text-sm font-medium text-gray-700">Image URL</label>
                <input
                  type="text"
                  id="imageUrl"
                  value={formData.imageUrl || ''}
                  onChange={e => handleInputChange('imageUrl', e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="https://example.com/image.jpg"
                />
              </div>
              <div>
                <label htmlFor="deepLink" className="block text-sm font-medium text-gray-700">Deep Link</label>
                <input
                  type="text"
                  id="deepLink"
                  value={formData.deepLink || ''}
                  onChange={e => handleInputChange('deepLink', e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="myapp://path/to/screen"
                />
              </div>
            </div>
          </div>

          {/* Campaign Settings */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Campaign Settings</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Notification Channel
                </label>
                <div className="space-y-2">
                  {channelOptions.map((option) => {
                    const Icon = option.icon;
                    return (
                      <label key={option.value} className="flex items-center">
                        <input
                          type="radio"
                          name="channel"
                          value={option.value}
                          checked={formData.channel === option.value}
                          onChange={(e) => handleInputChange('channel', e.target.value)}
                          className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300"
                        />
                        <div className="ml-3 flex items-center">
                          <Icon className="h-5 w-5 text-gray-400 mr-2" />
                          <span className="text-sm text-gray-700">{option.label}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="priority" className="block text-sm font-medium text-gray-700">
                  Priority
                </label>
                <select
                  id="priority"
                  value={formData.priority}
                  onChange={(e) => handleInputChange('priority', e.target.value)}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                >
                  {priorityOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Subscriber Filtering */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Subscriber Filtering</h3>
            <p className="text-sm text-gray-600 mb-4">
              Select tags to filter which subscribers will receive this campaign. Campaign will be sent to subscribers with ANY of the selected tags.
            </p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Filter by Tags
                </label>
                <div className="relative">
                  <select
                    value=""
                    onChange={(e) => {
                      const tagName = e.target.value;
                      if (tagName && !selectedTags.includes(tagName)) {
                        setSelectedTags([...selectedTags, tagName]);
                      }
                      e.target.value = '';
                    }}
                    className="block w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
                    disabled={tagsLoading}
                  >
                    <option value="">Select tags to filter subscribers...</option>
                    {Array.isArray(availableTags) ? availableTags
                      .filter(tag => !selectedTags.includes(tag.name))
                      .map((tag) => (
                        <option key={tag.id} value={tag.name}>
                          {tag.name} {tag.subscriberCount ? `(${tag.subscriberCount} subscribers)` : ''}
                        </option>
                      )) : []}
                  </select>
                  {tagsLoading && (
                    <div className="absolute right-3 top-2.5">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-600"></div>
                    </div>
                  )}
                </div>
              </div>

              {selectedTags.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Selected Tags
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {selectedTags.map((tagName) => {
                      const tag = Array.isArray(availableTags) ? availableTags.find(t => t.name === tagName) : undefined;
                      return (
                        <span
                          key={tagName}
                          className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-indigo-100 text-indigo-800"
                        >
                          <TagIcon className="w-4 h-4 mr-1" />
                          {tagName}
                          {tag?.subscriberCount && (
                            <span className="ml-1 text-xs text-indigo-600">
                              ({tag.subscriberCount})
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedTags(selectedTags.filter(t => t !== tagName))}
                            className="ml-2 text-indigo-600 hover:text-indigo-800"
                          >
                            <XMarkIcon className="w-4 h-4" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedTags.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-md p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium text-blue-900">Estimated Subscribers</h4>
                      <p className="text-sm text-blue-700">
                        Campaign will be sent to approximately{' '}
                                              {estimatedSubscribers !== null ? (
                        <span className="font-semibold">{estimatedSubscribers.toLocaleString()}</span>
                      ) : (
                        <span className="text-red-600">Unable to calculate</span>
                      )}{' '}
                        subscribers
                      </p>
                    </div>
                    {estimatedSubscribers !== null && estimatedSubscribers === 0 && (
                      <div className="flex items-center text-orange-600">
                        <ExclamationCircleIcon className="w-5 h-5 mr-1" />
                        <span className="text-sm font-medium">No subscribers found</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Scheduling */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Scheduling</h3>
            <div className="flex items-center gap-6 mb-4">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scheduleType"
                  value="now"
                  checked={scheduleType === 'now'}
                  onChange={() => setScheduleType('now')}
                  className="form-radio"
                />
                <span>Send Now</span>
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="scheduleType"
                  value="later"
                  checked={scheduleType === 'later'}
                  onChange={() => setScheduleType('later')}
                  className="form-radio"
                />
                <span>Schedule for Later</span>
              </label>
            </div>
            {scheduleType === 'later' && (
              <div className="mt-2">
                <DatePicker
                  selected={scheduledAt}
                  onChange={date => setScheduledAt(date)}
                  showTimeSelect
                  timeFormat="HH:mm"
                  timeIntervals={15}
                  dateFormat="yyyy-MM-dd HH:mm"
                  minDate={new Date()}
                  className="border border-gray-300 rounded px-2 py-1 text-sm"
                  placeholderText="Select date and time"
                />
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex justify-end space-x-3">
            <button
              type="button"
              onClick={() => navigate(`/projects/${projectId}/campaigns`)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Campaign'}
            </button>
          </div>
        </form>
        {/* Side Panel: Auto-fill and Preview */}
        <div className="w-full md:w-96 flex flex-col gap-6 md:sticky md:top-8">
          {/* Auto-fill from URL */}
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-md font-medium text-gray-900 mb-2">Auto-fill from URL</h3>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={autoFillUrl}
                onChange={e => setAutoFillUrl(e.target.value)}
                placeholder="https://example.com/blog-post"
                className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={handleAutoFill}
                disabled={autoFillLoading || !autoFillUrl}
                className="px-3 py-2 bg-indigo-600 text-white rounded-md text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
              >
                {autoFillLoading ? 'Fetching...' : 'Fetch Details'}
              </button>
            </div>
            {autoFillError && <div className="text-red-500 text-xs mb-2">{autoFillError}</div>}
            <p className="text-xs text-gray-500">Paste any URL and we'll try to extract the title, description, and image for your campaign.</p>
          </div>
          {/* Interactive Notification Preview */}
          <div className="bg-white shadow rounded-lg p-6 mt-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-md font-medium text-gray-900">Notification Preview</h3>
              <button
                type="button"
                onClick={() => setShowPreview((v) => !v)}
                className="inline-flex items-center px-2 py-1 border border-gray-300 rounded-md text-xs font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                {showPreview ? <EyeSlashIcon className="h-4 w-4 mr-1" /> : <EyeIcon className="h-4 w-4 mr-1" />}
                {showPreview ? 'Hide' : 'Show'}
              </button>
            </div>
            {showPreview && (
              <NotificationPreview
                title={formData.title}
                message={formData.message}
                imageUrl={formData.imageUrl}
                deepLink={formData.deepLink}
                logoUrl={formData.logoUrl || (projectSettings?.defaultIconUrl || '')}
                settings={projectSettings}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
} 