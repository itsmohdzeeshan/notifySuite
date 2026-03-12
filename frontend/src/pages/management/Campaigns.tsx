import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { campaignService } from '../../services/campaign.service';
import {
  Campaign,
  CampaignStatus,
  CampaignChannel,
  CampaignPriority,
} from '../../types/campaign';
import {
  PlusIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PlayIcon,
  TrashIcon,
  EyeIcon,
  ChartBarIcon,
  BellIcon,
  DevicePhoneMobileIcon,
  EnvelopeIcon,
  ComputerDesktopIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import debounce from 'lodash/debounce';
import TableSkeleton from '../../components/TableSkeleton';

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

export default function Campaigns() {
  const navigate = useNavigate();
  const { projectId } = useParams();
  const { environment } = useProject();
  const { showToast } = useToast();
  
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCampaigns, setTotalCampaigns] = useState(0);
  const [statusFilter, setStatusFilter] = useState<CampaignStatus | 'all'>('all');
  const [channelFilter, setChannelFilter] = useState<CampaignChannel | 'all'>('all');
  const [activatingCampaign, setActivatingCampaign] = useState<string | null>(null);
  const [deletingCampaign, setDeletingCampaign] = useState<string | null>(null);
  const [cancelingCampaign, setCancelingCampaign] = useState<string | null>(null);
  const [checkingStatus, setCheckingStatus] = useState<string | null>(null);
  const [triggeringAutoCompletion, setTriggeringAutoCompletion] = useState(false);
  const [triggeringReconciliation, setTriggeringReconciliation] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState<{ show: boolean; campaignId: string | null; campaignTitle: string }>({
    show: false,
    campaignId: null,
    campaignTitle: ''
  });

  const ITEMS_PER_PAGE = 10;

  const fetchCampaigns = useCallback(async () => {
    if (!projectId) return;
    
    try {
      setLoading(true);
      setError(null);
      
      const params = {
        page: currentPage,
        limit: ITEMS_PER_PAGE,
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(channelFilter !== 'all' && { channel: channelFilter }),
        ...(searchQuery && { search: searchQuery }),
      };

      const response = await campaignService.findAll(projectId, params);
      setCampaigns(response.data || []);
      setTotalPages(response.totalPages);
      setTotalCampaigns(response.total);
    } catch (err) {
      setError('Failed to load campaigns');
      showToast('Failed to load campaigns', 'error');
    } finally {
      setLoading(false);
    }
  }, [projectId, currentPage, statusFilter, channelFilter, searchQuery, showToast]);

  const debouncedSearch = useCallback(
    debounce((query: string) => {
      setCurrentPage(1);
      setSearchQuery(query);
    }, 300),
    []
  );

  useEffect(() => {
    fetchCampaigns();
  }, [fetchCampaigns]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    debouncedSearch(e.target.value);
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setCurrentPage(1);
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
  };

  const handleActivateCampaign = async (campaignId: string) => {
    if (!projectId) return;
    
    try {
      setActivatingCampaign(campaignId);
      const response = await campaignService.activate(projectId, campaignId);
      showToast(response.message, 'success');
      fetchCampaigns();
    } catch (err) {
      showToast('Failed to activate campaign', 'error');
    } finally {
      setActivatingCampaign(null);
    }
  };

  const handleDeleteCampaign = async (campaignId: string) => {
    if (!projectId) return;
    
    if (!confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) {
      return;
    }
    
    try {
      setDeletingCampaign(campaignId);
      await campaignService.delete(projectId, campaignId);
      showToast('Campaign deleted successfully', 'success');
      fetchCampaigns();
    } catch (err) {
      showToast('Failed to delete campaign', 'error');
    } finally {
      setDeletingCampaign(null);
    }
  };

  const handleCancelCampaign = async (campaignId: string) => {
    if (!projectId) return;
    
    try {
      setCancelingCampaign(campaignId);
      const response = await campaignService.cancel(projectId, campaignId);
      showToast(response.message, 'success');
      fetchCampaigns();
    } catch (err) {
      showToast('Failed to cancel campaign', 'error');
    } finally {
      setCancelingCampaign(null);
    }
  };

  const handleConfirmCancel = async () => {
    if (!showCancelConfirm.campaignId) return;
    
    await handleCancelCampaign(showCancelConfirm.campaignId);
    setShowCancelConfirm({ show: false, campaignId: null, campaignTitle: '' });
  };

  const handleCheckStatus = async (campaignId: string) => {
    if (!projectId) return;
    
    try {
      setCheckingStatus(campaignId);
      const result = await campaignService.checkStatus(projectId, campaignId);
      
      if (result.isUpdated) {
        showToast(`Status updated: ${result.previousStatus} → ${result.currentStatus}`, 'success');
        // Refresh the campaigns list to show updated status
        fetchCampaigns();
      } else {
        showToast(result.message, 'info');
      }
    } catch (err) {
      showToast('Failed to check campaign status', 'error');
    } finally {
      setCheckingStatus(null);
    }
  };

  const handleTriggerAutoCompletion = async () => {
    if (!projectId) return;
    
    try {
      setTriggeringAutoCompletion(true);
      const result = await campaignService.triggerAutoCompletion(projectId);
      
      showToast(result.message, 'success');
      // Refresh the campaigns list to show any updated statuses
      fetchCampaigns();
    } catch (err) {
      showToast('Failed to trigger automatic completion check', 'error');
    } finally {
      setTriggeringAutoCompletion(false);
    }
  };

  const handleTriggerReconciliation = async () => {
    if (!projectId) return;
    
    try {
      setTriggeringReconciliation(true);
      const result = await campaignService.triggerReconciliation(projectId);
      
      showToast(result.message, 'success');
      // Refresh the campaigns list to show any updated counters
      fetchCampaigns();
    } catch (err) {
      showToast('Failed to trigger campaign counter reconciliation', 'error');
    } finally {
      setTriggeringReconciliation(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatScheduledDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat().format(num);
  };

  const getDeliveryRate = (campaign: Campaign) => {
    if (campaign.totalSubscribers === 0) return 0;
    return Math.round((campaign.deliveredCount / campaign.totalSubscribers) * 100);
  };

  return (
    <div className="px-4 sm:px-6 lg:px-8">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-semibold text-gray-900">Campaigns</h1>
          <p className="mt-2 text-sm text-gray-700">
            Manage and track your notification campaigns
          </p>
        </div>
        <div className="mt-4 sm:mt-0 sm:ml-16 sm:flex-none flex gap-2">
          {/* <button
            onClick={handleTriggerAutoCompletion}
            disabled={triggeringAutoCompletion}
            className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
          >
            <ArrowPathIcon className={`h-4 w-4 mr-2 ${triggeringAutoCompletion ? 'animate-spin' : ''}`} />
            {triggeringAutoCompletion ? 'Checking...' : 'Auto Check'}
          </button>
          <button
            onClick={handleTriggerReconciliation}
            disabled={triggeringReconciliation}
            className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50"
          >
            <ArrowPathIcon className={`h-4 w-4 mr-2 ${triggeringReconciliation ? 'animate-spin' : ''}`} />
            {triggeringReconciliation ? 'Reconciling...' : 'Reconcile'}
          </button> */}
          <button
            onClick={() => navigate(`/projects/${projectId}/campaigns/new`)}
            className="inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <PlusIcon className="h-4 w-4 mr-2" />
            New Campaign
          </button>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="mt-8 space-y-4">
        <div className="flex flex-col sm:flex-row gap-4 items-center">
          <div className="flex-1">
            <div className="relative">
              <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search campaigns..."
                className="block w-full pl-10 pr-10 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                onChange={handleSearchChange}
              />
              {searchQuery && (
                <button
                  onClick={handleClearSearch}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <XMarkIcon className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as CampaignStatus | 'all')}
            className="block border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="all">All Statuses</option>
            {Object.values(CampaignStatus).map((status) => (
              <option key={status} value={status}>
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </option>
            ))}
          </select>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as CampaignChannel | 'all')}
            className="block border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
          >
            <option value="all">All Channels</option>
            {Object.values(CampaignChannel).map((channel) => (
              <option key={channel} value={channel}>
                {channel.replace('_', ' ').toUpperCase()}
              </option>
            ))}
          </select>
          <button
            onClick={fetchCampaigns}
            className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            <svg className="h-4 w-4 mr-2" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582M20 20v-5h-.581M5.635 19.364A9 9 0 104.582 9M19.364 5.636A9 9 0 0119.418 15" /></svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Campaigns Table */}
      <div className="mt-8 flow-root">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-sm font-semibold text-gray-900 sm:pl-6">
                      Campaign
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Channel
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Subscribers
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Delivery Rate
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Scheduled
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-sm font-semibold text-gray-900">
                      Created
                    </th>
                    <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {loading ? (
                    <TableSkeleton rows={5} cols={8} />
                  ) : error ? (
                    <tr>
                      <td colSpan={8} className="text-center py-4 text-red-600">{error}</td>
                    </tr>
                  ) : campaigns.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="text-center py-12">
                        <div className="text-gray-500">
                          <BellIcon className="mx-auto h-12 w-12 text-gray-400" />
                          <h3 className="mt-2 text-sm font-medium text-gray-900">No campaigns</h3>
                          <p className="mt-1 text-sm text-gray-500">
                            Get started by creating your first campaign.
                          </p>
                          <div className="mt-6">
                            <button
                              onClick={() => navigate(`/projects/${projectId}/campaigns/new`)}
                              className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
                            >
                              <PlusIcon className="h-4 w-4 mr-2" />
                              New Campaign
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    campaigns.map((campaign) => {
                      const ChannelIcon = channelIcons[campaign.channel];
                      
                      return (
                        <tr key={campaign.id} className={`${campaign.status === CampaignStatus.CANCELLED ? 'opacity-50 bg-gray-50 hover:bg-gray-100' : 'hover:bg-gray-50'}`}>
                          <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm sm:pl-6">
                            <div className="flex items-center">
                              <div className="flex-shrink-0">
                                <BellIcon className="h-5 w-5 text-gray-400" />
                              </div>
                              <div className="ml-4">
                                <div className="font-medium text-gray-900 max-w-xs truncate" title={campaign.title}>{campaign.title}</div>
                                {campaign.description && (
                                  <div className="text-gray-500 text-xs max-w-xs truncate" title={campaign.description}>
                                    {campaign.description}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusColors[campaign.status]}`}>
                              {campaign.status === CampaignStatus.SCHEDULED && (
                                <ClockIcon className="h-4 w-4 mr-1 text-blue-500" />
                              )}
                              {campaign.status === CampaignStatus.ACTIVE && (
                                <CheckCircleIcon className="h-4 w-4 mr-1 text-green-500" />
                              )}
                              {campaign.status.charAt(0).toUpperCase() + campaign.status.slice(1)}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm">
                            <div className="flex items-center">
                              <ChannelIcon className="h-4 w-4 text-gray-400 mr-2" />
                              <span className="text-gray-900">
                                {campaign.channel.replace('_', ' ').toUpperCase()}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900">
                            {formatNumber(campaign.totalSubscribers)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-900">
                            {getDeliveryRate(campaign)}%
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                            {campaign.scheduledAt ? formatScheduledDate(campaign.scheduledAt.toString()) : '-'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                            {formatDate(campaign.createdAt.toString())}
                          </td>
                          <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                            <div className="flex items-center justify-end space-x-2">
                              <button
                                onClick={() => navigate(`/projects/${projectId}/campaigns/${campaign.id}`)}
                                className="text-indigo-600 hover:text-indigo-900"
                              >
                                <EyeIcon className="h-4 w-4" />
                              </button>
                              {/* <button
                                onClick={() => navigate(`/projects/${projectId}/campaigns/${campaign.id}/stats`)}
                                className="text-indigo-600 hover:text-indigo-900"
                              >
                                <ChartBarIcon className="h-4 w-4" />
                              </button> */}
                              {(campaign.status === CampaignStatus.ACTIVE || campaign.status === CampaignStatus.SCHEDULED) && (
                                <button
                                  onClick={() => handleCheckStatus(campaign.id)}
                                  disabled={checkingStatus === campaign.id}
                                  className="text-blue-600 hover:text-blue-900 disabled:opacity-50"
                                  title="Check and update campaign status"
                                >
                                  <ArrowPathIcon className={`h-4 w-4 ${checkingStatus === campaign.id ? 'animate-spin' : ''}`} />
                                </button>
                              )}
                              {campaign.status === CampaignStatus.DRAFT && (
                                <button
                                  onClick={() => handleActivateCampaign(campaign.id)}
                                  disabled={activatingCampaign === campaign.id}
                                  className="text-green-600 hover:text-green-900 disabled:opacity-50"
                                >
                                  <PlayIcon className="h-4 w-4" />
                                </button>
                              )}
                              {campaign.status === CampaignStatus.SCHEDULED && (
                                <button
                                  onClick={() => setShowCancelConfirm({
                                    show: true,
                                    campaignId: campaign.id,
                                    campaignTitle: campaign.title
                                  })}
                                  disabled={cancelingCampaign === campaign.id}
                                  className="text-red-600 hover:text-red-900 disabled:opacity-50"
                                  title="Cancel scheduled campaign"
                                >
                                  <XMarkIcon className="h-4 w-4" />
                                </button>
                              )}
                              {campaign.status === CampaignStatus.DRAFT && (
                                <button
                                  onClick={() => handleDeleteCampaign(campaign.id)}
                                  disabled={deletingCampaign === campaign.id}
                                  className="text-red-600 hover:text-red-900 disabled:opacity-50"
                                >
                                  <TrashIcon className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={currentPage === totalPages}
              className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Next
            </button>
          </div>
          <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-gray-700">
                Showing <span className="font-medium">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> to{' '}
                <span className="font-medium">
                  {Math.min(currentPage * ITEMS_PER_PAGE, totalCampaigns)}
                </span>{' '}
                of <span className="font-medium">{totalCampaigns}</span> results
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  <ChevronLeftIcon className="h-5 w-5" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const page = i + 1;
                  return (
                    <button
                      key={page}
                      onClick={() => handlePageChange(page)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        page === currentPage
                          ? 'z-10 bg-indigo-50 border-indigo-500 text-indigo-600'
                          : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
                <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  <ChevronRightIcon className="h-5 w-5" />
                </button>
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Custom Cancel Confirmation Dialog */}
      {showCancelConfirm.show && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                <XMarkIcon className="h-6 w-6 text-red-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mt-4">Cancel Scheduled Campaign</h3>
              <div className="mt-2 px-7 py-3">
                <p className="text-sm text-gray-500">
                  Are you sure you want to cancel the scheduled campaign "{showCancelConfirm.campaignTitle}"? 
                  This action cannot be undone.
                </p>
              </div>
              <div className="items-center px-4 py-3">
                <button
                  onClick={handleConfirmCancel}
                  disabled={cancelingCampaign === showCancelConfirm.campaignId}
                  className="px-4 py-2 bg-red-600 text-white text-base font-medium rounded-md w-full shadow-sm hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-300 disabled:opacity-50"
                >
                  {cancelingCampaign === showCancelConfirm.campaignId ? 'Canceling...' : 'Yes, Cancel Campaign'}
                </button>
                <button
                  onClick={() => setShowCancelConfirm({ show: false, campaignId: null, campaignTitle: '' })}
                  disabled={cancelingCampaign === showCancelConfirm.campaignId}
                  className="mt-2 px-4 py-2 bg-gray-300 text-gray-700 text-base font-medium rounded-md w-full shadow-sm hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-300 disabled:opacity-50"
                >
                  No, Keep Scheduled
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
} 