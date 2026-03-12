import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { campaignService } from '../../services/campaign.service';
import {
  Campaign,
  CampaignStatus,
  CampaignChannel,
  CampaignStats,
} from '../../types/campaign';
import {
  ArrowLeftIcon,
  PlayIcon,
  TrashIcon,
  ChartBarIcon,
  EyeIcon,
  BellIcon,
  DevicePhoneMobileIcon,
  EnvelopeIcon,
  ComputerDesktopIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { ArrowTrendingUpIcon, CheckCircleIcon as CheckIcon, XCircleIcon as FailIcon, UsersIcon } from '@heroicons/react/24/solid';
import { useRef, useLayoutEffect } from 'react';
import React from 'react'; // Added for React.createElement

// Animated count-up hook
function useCountUp(target: number, duration = 1000) {
  const [count, setCount] = useState(0);
  const start = useRef<number>(0);
  useLayoutEffect(() => {
    let frame: number;
    const startTime = performance.now();
    function animate(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      setCount(Math.floor(progress * target));
      if (progress < 1) frame = requestAnimationFrame(animate);
      else setCount(target);
    }
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return count;
}

const statusColors: Record<CampaignStatus, string> = {
  [CampaignStatus.DRAFT]: 'bg-gray-100 text-gray-800',
  [CampaignStatus.SCHEDULED]: 'bg-blue-100 text-blue-800',
  [CampaignStatus.ACTIVE]: 'bg-green-100 text-green-800',
  [CampaignStatus.COMPLETED]: 'bg-purple-100 text-purple-800',
  [CampaignStatus.FAILED]: 'bg-red-100 text-red-800',
  [CampaignStatus.CANCELLED]: 'bg-gray-100 text-gray-800',
};

const channelIcons = {
  [CampaignChannel.WEB_PUSH]: ComputerDesktopIcon,
  [CampaignChannel.FCM]: DevicePhoneMobileIcon,
  [CampaignChannel.EMAIL]: EnvelopeIcon,
  [CampaignChannel.SMS]: DevicePhoneMobileIcon,
};

const statusIcons = {
  [CampaignStatus.DRAFT]: BellIcon,
  [CampaignStatus.SCHEDULED]: ClockIcon,
  [CampaignStatus.ACTIVE]: PlayIcon,
  [CampaignStatus.COMPLETED]: CheckCircleIcon,
  [CampaignStatus.FAILED]: XCircleIcon,
  [CampaignStatus.CANCELLED]: XCircleIcon,
};

const statusStyles = {
  [CampaignStatus.DRAFT]: {
    border: 'border border-gray-200',
    bg: 'bg-gray-50',
    icon: BellIcon,
    iconColor: 'text-gray-400',
    message: 'This campaign is a draft and has not been sent yet.'
  },
  [CampaignStatus.SCHEDULED]: {
    border: 'border border-blue-200',
    bg: 'bg-blue-50',
    icon: ClockIcon,
    iconColor: 'text-blue-400',
    message: 'This campaign is scheduled and will be sent at the specified time.'
  },
  [CampaignStatus.ACTIVE]: {
    border: 'border border-green-200',
    bg: 'bg-green-50',
    icon: PlayIcon,
    iconColor: 'text-green-400',
    message: 'This campaign is currently being delivered.'
  },
  [CampaignStatus.COMPLETED]: {
    border: 'border border-purple-200',
    bg: 'bg-purple-50',
    icon: CheckCircleIcon,
    iconColor: 'text-purple-400',
    message: 'This campaign has been completed and all notifications have been sent.'
  },
  [CampaignStatus.FAILED]: {
    border: 'border border-red-200',
    bg: 'bg-red-50',
    icon: XCircleIcon,
    iconColor: 'text-red-400',
    message: 'This campaign failed to deliver. See error below.'
  },
  [CampaignStatus.CANCELLED]: {
    border: 'border border-red-200',
    bg: 'bg-red-50',
    icon: XCircleIcon,
    iconColor: 'text-red-400',
    message: 'This campaign was cancelled and will not be delivered.'
  },
};

export default function CampaignDetails() {
  const navigate = useNavigate();
  const { projectId, campaignId } = useParams();
  const { environment } = useProject();
  const { showToast } = useToast();
  
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [stats, setStats] = useState<CampaignStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [activatingCampaign, setActivatingCampaign] = useState(false);
  const [deletingCampaign, setDeletingCampaign] = useState(false);

  useEffect(() => {
    if (projectId && campaignId) {
      fetchCampaignDetails();
    }
  }, [projectId, campaignId]);

  const fetchCampaignDetails = async () => {
    if (!projectId || !campaignId) return;
    
    try {
      setLoading(true);
      const [campaignData, statsData] = await Promise.all([
        campaignService.findOne(projectId, campaignId),
        campaignService.getStats(projectId, campaignId),
      ]);
      setCampaign(campaignData);
      setStats(statsData);
    } catch (error) {
      showToast('Failed to load campaign details', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleActivateCampaign = async () => {
    if (!projectId || !campaignId) return;
    
    try {
      setActivatingCampaign(true);
      const response = await campaignService.activate(projectId, campaignId);
      showToast(response.message, 'success');
      fetchCampaignDetails(); // Refresh data
    } catch (error) {
      showToast('Failed to activate campaign', 'error');
    } finally {
      setActivatingCampaign(false);
    }
  };

  const handleDeleteCampaign = async () => {
    if (!projectId || !campaignId) return;
    
    if (!confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) {
      return;
    }
    
    try {
      setDeletingCampaign(true);
      await campaignService.delete(projectId, campaignId);
      showToast('Campaign deleted successfully', 'success');
      navigate(`/projects/${projectId}/campaigns`);
    } catch (error) {
      showToast('Failed to delete campaign', 'error');
    } finally {
      setDeletingCampaign(false);
    }
  };

  const formatDate = (dateValue: string | Date | undefined) => {
    if (!dateValue) return '-';
    const date = typeof dateValue === 'string' ? new Date(dateValue) : dateValue;
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat().format(num);
  };

  // Place useCountUp hooks at the top level, always called
  const sentCount = useCountUp(stats?.sent ?? 0);
  const deliveredCount = useCountUp(stats?.delivered ?? 0);
  const failedCount = useCountUp(stats?.failed ?? 0);
  const openedCount = useCountUp(stats?.opened ?? 0);
  const clickedCount = useCountUp(stats?.clicked ?? 0);
  const totalCount = useCountUp(stats?.total ?? 0);

  if (loading) {
    return (
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2 mb-8"></div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <div className="bg-white shadow rounded-lg p-6">
                <div className="h-6 bg-gray-200 rounded w-1/3 mb-4"></div>
                <div className="space-y-3">
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded w-5/6"></div>
                  <div className="h-4 bg-gray-200 rounded w-4/6"></div>
                </div>
              </div>
            </div>
            <div>
              <div className="bg-white shadow rounded-lg p-6">
                <div className="h-6 bg-gray-200 rounded w-1/2 mb-4"></div>
                <div className="space-y-3">
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded"></div>
                  <div className="h-4 bg-gray-200 rounded"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!campaign) {
    return (
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-gray-900">Campaign not found</h3>
          <p className="mt-1 text-sm text-gray-500">The campaign you're looking for doesn't exist.</p>
          <button
            onClick={() => navigate(`/projects/${projectId}/campaigns`)}
            className="mt-4 inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
          >
            Back to Campaigns
          </button>
        </div>
      </div>
    );
  }

  const ChannelIcon = channelIcons[campaign.channel] || ComputerDesktopIcon;
  const StatusIcon = statusIcons[campaign.status] || BellIcon;

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      <div className="mb-8">
        <button
          onClick={() => navigate(`/projects/${projectId}/campaigns`)}
          className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-4"
        >
          <ArrowLeftIcon className="h-4 w-4 mr-1" />
          Back to Campaigns
        </button>
        
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{campaign.title}</h1>
            <p className="mt-2 text-sm text-gray-700">
              Created on {campaign.createdAt ? formatDate(campaign.createdAt) : '-'}
            </p>
          </div>
          
          <div className="flex space-x-3">
            {campaign.status === CampaignStatus.DRAFT && (
              <button
                onClick={handleActivateCampaign}
                disabled={activatingCampaign}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
              >
                <PlayIcon className="h-4 w-4 mr-2" />
                {activatingCampaign ? 'Activating...' : 'Activate Campaign'}
              </button>
            )}
            
            {campaign.status === CampaignStatus.DRAFT && (
              <button
                onClick={handleDeleteCampaign}
                disabled={deletingCampaign}
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
              >
                <TrashIcon className="h-4 w-4 mr-2" />
                {deletingCampaign ? 'Deleting...' : 'Delete'}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Campaign Details */}
        <div className="lg:col-span-2 space-y-6">
          <div className={`bg-white shadow rounded-lg p-6 ${statusStyles[campaign.status]?.border || ''} ${statusStyles[campaign.status]?.bg || ''}`}>
            <div className="flex items-center mb-4">
              {statusStyles[campaign.status]?.icon && (
                <span className="mr-3">
                  {React.createElement(statusStyles[campaign.status].icon, { className: `h-8 w-8 ${statusStyles[campaign.status].iconColor}` })}
                </span>
              )}
              <span className={`font-semibold ${campaign.status === CampaignStatus.FAILED || campaign.status === CampaignStatus.CANCELLED ? 'text-red-700' : 'text-gray-700'}`}>{statusStyles[campaign.status]?.message}</span>
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-4">Campaign Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Status</label>
                <div className="mt-1 flex items-center">
                  <StatusIcon className="h-5 w-5 text-gray-400 mr-2" />
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[campaign.status] || 'bg-gray-100 text-gray-800'}`}>
                    {campaign.status ? campaign.status.charAt(0).toUpperCase() + campaign.status.slice(1) : '-'}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Channel</label>
                <div className="mt-1 flex items-center">
                  <ChannelIcon className="h-5 w-5 text-gray-400 mr-2" />
                  <span className="text-sm text-gray-900">{campaign.channel ? campaign.channel.replace('_', ' ').toUpperCase() : '-'}</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Message</label>
                <p className="mt-1 text-sm text-gray-900">{campaign.message || '-'}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Description</label>
                <p className="mt-1 text-sm text-gray-900">{campaign.description || '-'}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Priority</label>
                <p className="mt-1 text-sm text-gray-900 capitalize">{campaign.priority || '-'}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Deep Link</label>
                <p className="mt-1 text-sm text-gray-900">{campaign.deepLink || '-'}</p>
              </div>
              {campaign.error && (
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-red-700">Error</label>
                  <p className="mt-1 text-sm text-red-600">{campaign.error}</p>
                </div>
              )}
            </div>
          </div>

          {/* Campaign Stats */}
          {stats && (
            <div className="bg-white shadow rounded-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-medium text-gray-900">Delivery Statistics</h3>
                <button
                  onClick={fetchCampaignDetails}
                  className="inline-flex items-center px-3 py-1.5 border border-gray-300 rounded-md text-xs font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-colors"
                >
                  <svg className="h-3 w-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
              </div>

              {/* Two-column layout: Chart and Stats */}
              <div className="flex flex-col lg:flex-row gap-8">
                {/* Bar Chart - Left Side */}
                <div className="flex-1">
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={[
                          { name: 'Sent', value: stats.sent, color: '#2563eb' },
                          { name: 'Delivered', value: stats.delivered, color: '#22c55e' },
                          { name: 'Opened', value: stats.opened, color: '#f59e0b' },
                          { name: 'Clicked', value: stats.clicked, color: '#8b5cf6' },
                          { name: 'Failed', value: stats.failed, color: '#ef4444' },
                        ].filter(item => item.value > 0)}
                        margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis 
                          dataKey="name" 
                          tick={{ fontSize: 12, fill: '#6b7280' }}
                          axisLine={{ stroke: '#e5e7eb' }}
                          tickLine={false}
                        />
                        <YAxis 
                          tick={{ fontSize: 12, fill: '#6b7280' }}
                          axisLine={{ stroke: '#e5e7eb' }}
                          tickLine={false}
                          tickFormatter={(value) => value.toLocaleString()}
                        />
                        <Tooltip
                          formatter={(value: number, name: string) => [
                            `${value.toLocaleString()} (${((value / stats.total) * 100).toFixed(1)}%)`,
                            name
                          ]}
                          contentStyle={{ 
                            fontSize: '0.875rem', 
                            borderRadius: 8,
                            border: 'none',
                            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
                            backgroundColor: 'white'
                          }}
                          labelStyle={{ fontWeight: 'bold' }}
                        />
                        <Legend 
                          verticalAlign="top" 
                          height={36}
                          formatter={(value, entry, index) => (
                            <span style={{ color: '#374151', fontSize: '0.75rem' }}>
                              {value}
                            </span>
                          )}
                        />
                        <Bar 
                          dataKey="value" 
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={true}
                        >
                          {[
                            { name: 'Sent', value: stats.sent, color: '#2563eb' },
                            { name: 'Delivered', value: stats.delivered, color: '#22c55e' },
                            { name: 'Opened', value: stats.opened, color: '#f59e0b' },
                            { name: 'Clicked', value: stats.clicked, color: '#8b5cf6' },
                            { name: 'Failed', value: stats.failed, color: '#ef4444' },
                          ].filter(item => item.value > 0).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Stats List - Right Side */}
                <div className="lg:w-80">
                  <div className="space-y-2">
                    {/* Sent */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                          <ArrowTrendingUpIcon className="h-4 w-4 text-blue-600" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">Sent</p>
                        <p className="text-base font-semibold text-gray-900">{sentCount}</p>
                        <p className="text-xs text-gray-500">
                          {stats.total > 0 ? ((stats.sent / stats.total) * 100).toFixed(1) : '0'}% of total
                        </p>
                      </div>
                    </div>

                    {/* Delivered */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                          <CheckIcon className="h-4 w-4 text-green-600" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">Delivered</p>
                        <p className="text-base font-semibold text-gray-900">{deliveredCount}</p>
                        <p className="text-xs text-gray-500">
                          {stats.deliveryRate.toFixed(1)}% delivery rate
                        </p>
                      </div>
                    </div>

                    {/* Opened */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
                          <svg className="h-4 w-4 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">Opened</p>
                        <p className="text-base font-semibold text-gray-900">{openedCount}</p>
                        <p className="text-xs text-gray-500">
                          {stats.openRate.toFixed(1)}% open rate
                        </p>
                      </div>
                    </div>

                    {/* Clicked */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                          <svg className="h-4 w-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                          </svg>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">Clicked</p>
                        <p className="text-base font-semibold text-gray-900">{clickedCount}</p>
                        <p className="text-xs text-gray-500">
                          {stats.clickRate.toFixed(1)}% click rate
                        </p>
                      </div>
                    </div>

                    {/* Failed */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                          <FailIcon className="h-4 w-4 text-red-600" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">Failed</p>
                        <p className="text-base font-semibold text-gray-900">{failedCount}</p>
                        <p className="text-xs text-gray-500">
                          {stats.total > 0 ? ((stats.failed / stats.total) * 100).toFixed(1) : '0'}% failure rate
                        </p>
                      </div>
                    </div>

                    {/* Total Subscribers */}
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                      <div className="flex-shrink-0">
                        <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center">
                          <UsersIcon className="h-4 w-4 text-gray-600" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">Total</p>
                        <p className="text-base font-semibold text-gray-900">{totalCount}</p>
                        <p className="text-xs text-gray-500">
                          Subscribers
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Campaign Actions */}
        <div className="space-y-6">
          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Actions</h3>
            
            <div className="space-y-3">
              {/* <button
                onClick={() => navigate(`/projects/${projectId}/campaigns/${campaignId}/stats`)}
                className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                <ChartBarIcon className="h-4 w-4 mr-2" />
                View Analytics
              </button> */}
              
              <button
                onClick={() => navigate(`/projects/${projectId}/campaigns/${campaignId}/events`)}
                className="w-full flex items-center justify-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                <EyeIcon className="h-4 w-4 mr-2" />
                View Events
              </button>
            </div>
          </div>

          <div className="bg-white shadow rounded-lg p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Campaign Timeline</h3>
            
            <div className="space-y-3">
              <div className="flex items-center text-sm">
                <div className="w-2 h-2 bg-green-400 rounded-full mr-3"></div>
                <span className="text-gray-600">Created</span>
                <span className="ml-auto text-gray-900">{campaign.createdAt ? formatDate(campaign.createdAt) : '-'}</span>
              </div>
              
              {campaign.scheduledAt && (
                <div className="flex items-center text-sm">
                  <div className="w-2 h-2 bg-blue-400 rounded-full mr-3"></div>
                  <span className="text-gray-600">Scheduled</span>
                  <span className="ml-auto text-gray-900">{formatDate(campaign.scheduledAt)}</span>
                </div>
              )}
              
              {campaign.activatedAt && (
                <div className="flex items-center text-sm">
                  <div className="w-2 h-2 bg-blue-400 rounded-full mr-3"></div>
                  <span className="text-gray-600">Activated</span>
                  <span className="ml-auto text-gray-900">{campaign.activatedAt ? formatDate(campaign.activatedAt) : '-'}</span>
                </div>
              )}
              
              {campaign.completedAt && (
                <div className="flex items-center text-sm">
                  <div className="w-2 h-2 bg-purple-400 rounded-full mr-3"></div>
                  <span className="text-gray-600">Completed</span>
                  <span className="ml-auto text-gray-900">{campaign.completedAt ? formatDate(campaign.completedAt) : '-'}</span>
                </div>
              )}
              {campaign.status === CampaignStatus.CANCELLED && (
                <div className="flex items-center text-sm">
                  <div className="w-2 h-2 bg-red-400 rounded-full mr-3"></div>
                  <span className="text-gray-600">Cancelled</span>
                  <span className="ml-auto text-gray-900">{formatDate(campaign.updatedAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 