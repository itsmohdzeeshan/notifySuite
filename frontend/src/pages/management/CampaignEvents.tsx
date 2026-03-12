import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { campaignService } from '../../services/campaign.service';
import { CampaignEvent, CampaignEventsResponse } from '../../types/campaign';
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

const EVENT_TYPE_LABELS: Record<string, string> = {
  sent: 'Sent',
  delivered: 'Delivered',
  failed: 'Failed',
  opened: 'Opened',
  clicked: 'Clicked',
  bounced: 'Bounced',
  unsubscribed: 'Unsubscribed',
};

const EVENT_TYPE_COLORS: Record<string, string> = {
  sent: 'bg-blue-100 text-blue-800',
  delivered: 'bg-green-100 text-green-800',
  failed: 'bg-red-100 text-red-800',
  opened: 'bg-yellow-100 text-yellow-800',
  clicked: 'bg-purple-100 text-purple-800',
  bounced: 'bg-orange-100 text-orange-800',
  unsubscribed: 'bg-gray-100 text-gray-800',
};

const EVENT_TYPE_ICONS: Record<string, string> = {
  sent: '📤',
  delivered: '✅',
  failed: '❌',
  opened: '👁️',
  clicked: '🔗',
  bounced: '↩️',
  unsubscribed: '🚫',
};

const CampaignEvents: React.FC = () => {
  const { projectId, campaignId } = useParams<{ projectId: string; campaignId: string }>();
  const { environment } = useProject();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [events, setEvents] = useState<CampaignEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [cursor, setCursor] = useState<string | null>(null);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  useEffect(() => {
    console.log('CampaignEvents useEffect triggered');
    fetchEvents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchEvents = async (cursorParam: string | null = cursor) => {
    console.log('fetchEvents called with cursorParam:', cursorParam);
    if (!projectId || !campaignId) return;
    setLoading(true);
    setError(null);
    try {
      const params: any = { limit: 100 }; // Changed to 100 for initial load
      if (cursorParam) params.cursor = cursorParam;
      const res = await campaignService.getEvents(projectId, campaignId, params);
      setEvents(res.data || []);
      setHasMore(res.hasMore || false);
      setCursor(res.nextCursor || null);
    } catch (err) {
      setError('Failed to load events');
      showToast('Failed to load events', 'error');
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    if (!hasMore || !cursor || !projectId || !campaignId) return;
    setLoading(true);
    try {
      const params: any = { limit: 100 };
      if (cursor) params.cursor = cursor;
      const res = await campaignService.getEvents(projectId, campaignId, params);
      setEvents(prevEvents => [...prevEvents, ...(res.data || [])]);
      setHasMore(res.hasMore || false);
      setCursor(res.nextCursor || null);
    } catch (err) {
      setError('Failed to load more events');
      showToast('Failed to load more events', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getLatestEventType = (event: CampaignEvent): string => {
    if (event.isUnsubscribed) return 'Unsubscribed';
    if (event.isBounced) return 'Bounced';
    if (event.isClicked) return 'Clicked';
    if (event.isOpened) return 'Opened';
    if (event.isDelivered) return 'Delivered';
    if (event.isSent) return 'Sent';
    if (event.isFailed) return 'Failed';
    return 'Unknown';
  };

  const getLatestEventTime = (event: CampaignEvent): string | null => {
    if (event.isUnsubscribed && event.unsubscribedAt) return event.unsubscribedAt;
    if (event.isBounced && event.bouncedAt) return event.bouncedAt;
    if (event.isClicked && event.clickedAt) return event.clickedAt;
    if (event.isOpened && event.openedAt) return event.openedAt;
    if (event.isDelivered && event.deliveredAt) return event.deliveredAt;
    if (event.isSent && event.sentAt) return event.sentAt;
    if (event.isFailed && event.failedAt) return event.failedAt;
    return null;
  };

  const toggleRowExpansion = (subscriberId: string) => {
    const newExpandedRows = new Set(expandedRows);
    if (newExpandedRows.has(subscriberId)) {
      newExpandedRows.delete(subscriberId);
    } else {
      newExpandedRows.add(subscriberId);
    }
    setExpandedRows(newExpandedRows);
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Campaign Events</h1>
          <p className="text-gray-600 mt-1">
            Showing {events.length} subscribers
          </p>
        </div>
        <button
          onClick={() => navigate(`/projects/${projectId}/campaigns/${campaignId}`)}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Back to Campaign
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      <div className="bg-white shadow overflow-hidden sm:rounded-md">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Subscriber ID
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Latest Action
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Latest Time
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {events.map((event) => {
                const latestEventType = getLatestEventType(event);
                const latestEventTime = getLatestEventTime(event);
                const subscriberId = event.subscriberId || event.id; // Fallback to event.id if subscriberId is not available
                const isExpanded = expandedRows.has(subscriberId);
                
                return (
                  <React.Fragment key={subscriberId}>
                    <tr className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        <div className="flex items-center">
                          <button
                            onClick={() => toggleRowExpansion(subscriberId)}
                            className="mr-2 text-gray-400 hover:text-gray-600"
                          >
                            {isExpanded ? (
                              <ChevronDownIcon className="h-4 w-4" />
                            ) : (
                              <ChevronRightIcon className="h-4 w-4" />
                            )}
                          </button>
                          {event.subscriberId || 'Unknown Subscriber'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          latestEventType === 'Unsubscribed' ? 'bg-red-100 text-red-800' :
                          latestEventType === 'Bounced' ? 'bg-red-100 text-red-800' :
                          latestEventType === 'Clicked' ? 'bg-green-100 text-green-800' :
                          latestEventType === 'Opened' ? 'bg-blue-100 text-blue-800' :
                          latestEventType === 'Delivered' ? 'bg-green-100 text-green-800' :
                          latestEventType === 'Sent' ? 'bg-yellow-100 text-yellow-800' :
                          latestEventType === 'Failed' ? 'bg-red-100 text-red-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {latestEventType}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {latestEventTime ? formatTimestamp(latestEventTime) : '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <button
                          onClick={() => toggleRowExpansion(subscriberId)}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          {isExpanded ? 'Hide Timeline' : 'Show Timeline'}
                        </button>
                      </td>
                    </tr>
                    
                    {/* Expanded Timeline Row */}
                    {isExpanded && (
                      <tr>
                        <td colSpan={4} className="px-6 py-4 bg-gray-50">
                          <div className="space-y-3">
                            <h4 className="text-sm font-medium text-gray-900 mb-2">Event Timeline</h4>
                            <div className="space-y-2">
                              {event.isSent && event.sentAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-yellow-500 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Sent</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.sentAt)}</span>
                                </div>
                              )}
                              {event.isDelivered && event.deliveredAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-green-500 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Delivered</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.deliveredAt)}</span>
                                </div>
                              )}
                              {event.isOpened && event.openedAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-blue-500 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Opened</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.openedAt)}</span>
                                </div>
                              )}
                              {event.isClicked && event.clickedAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-green-600 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Clicked</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.clickedAt)}</span>
                                </div>
                              )}
                              {event.isBounced && event.bouncedAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-red-500 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Bounced</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.bouncedAt)}</span>
                                </div>
                              )}
                              {event.isUnsubscribed && event.unsubscribedAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-red-600 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Unsubscribed</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.unsubscribedAt)}</span>
                                </div>
                              )}
                              {event.isFailed && event.failedAt && (
                                <div className="flex items-center space-x-3">
                                  <div className="w-4 h-4 bg-red-700 rounded-full"></div>
                                  <span className="text-sm text-gray-700">Failed</span>
                                  <span className="text-sm text-gray-500">{formatTimestamp(event.failedAt)}</span>
                                </div>
                              )}
                            </div>
                            
                            {event.metadata && Object.keys(event.metadata).length > 0 && (
                              <div className="mt-4">
                                <h5 className="text-sm font-medium text-gray-900 mb-2">Metadata</h5>
                                <pre className="text-xs bg-gray-100 p-2 rounded overflow-x-auto">
                                  {JSON.stringify(event.metadata, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        {loading && (
          <div className="px-6 py-4 text-center">
            <div className="inline-flex items-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-2"></div>
              Loading events...
            </div>
          </div>
        )}

        {!loading && hasMore && (
          <div className="px-6 py-4 text-center">
            <button
              onClick={loadMore}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              Load More
            </button>
          </div>
        )}

        {!loading && !hasMore && events.length > 0 && (
          <div className="px-6 py-4 text-center text-sm text-gray-500">
            No more events to load
          </div>
        )}

        {!loading && events.length === 0 && (
          <div className="px-6 py-8 text-center">
            <p className="text-gray-500">No events found for this campaign</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default CampaignEvents; 