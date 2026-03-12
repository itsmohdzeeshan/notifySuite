import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { notificationService, Notification, NotificationStatus, NotificationChannel } from '../../services/notification.service'
import { useProject } from '../../contexts/ProjectContext'
import {
  CalendarIcon,
  ClockIcon,
  UserGroupIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  TrashIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  ChevronUpIcon
} from '@heroicons/react/24/outline'
import debounce from 'lodash/debounce'
import TableSkeleton from '../../components/TableSkeleton'

export default function Scheduled() {
  const navigate = useNavigate()
  const { projectId } = useParams()
  const { environment } = useProject()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [cursor, setCursor] = useState<{ createdAt: string; id: string } | null>(null)
  const [prevCursors, setPrevCursors] = useState<{ createdAt: string; id: string }[]>([])
  const [hasNext, setHasNext] = useState(false)
  const [channelFilter, setChannelFilter] = useState<NotificationChannel | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<NotificationStatus | 'all'>('all')
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'scheduledFor', direction: 'asc' })
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  const ITEMS_PER_PAGE = 10

  const fetchNotifications = async (search: string = searchQuery, cursorArg: { createdAt: string; id: string } | null = cursor) => {
    if (!projectId) return
    try {
      setLoading(true)
      const params: any = {
        limit: ITEMS_PER_PAGE,
        environment: environment as 'production' | 'sandbox',
        ...(cursorArg && { cursorCreatedAt: cursorArg.createdAt, cursorId: cursorArg.id }),
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        ...(channelFilter !== 'all' && { channel: channelFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(search && { search }),
      }
      const response = await notificationService.getScheduled(projectId, environment as 'production' | 'sandbox', params)
      setNotifications(response.data)
      setHasNext(!!response.nextCursor)
      setCursor(cursorArg)
    } catch (err) {
      setError('Failed to load scheduled notifications')
      setNotifications([])
      setHasNext(false)
    } finally {
      setLoading(false)
    }
  }

  const debouncedSearch = useCallback(
    debounce((query: string) => {
      setCursor(null) // Reset cursor on search change
      fetchNotifications(query)
    }, 300),
    [projectId, channelFilter, sortConfig]
  )

  useEffect(() => {
    fetchNotifications()
  }, [projectId, sortConfig, channelFilter])

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchQuery(value)
    debouncedSearch(value)
  }

  const handleClearSearch = () => {
    setSearchQuery('')
    setCursor(null) // Reset cursor on clear search
    fetchNotifications('')
  }

  const handleSort = (key: string) => {
    setSortConfig(current => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc'
    }))
  }

  // Remove toggleStatus logic (no pause/resume)
  const deleteScheduled = (id: string) => {
    // TODO: Call backend to delete
    setNotifications(notifications.filter(n => n.id !== id))
  }

  const formatDateTime = (dateString: string | undefined) => {
    if (!dateString) return { date: '-', time: '' };
    const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const d = new Date(dateString);
    return {
      date: d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: userTimeZone,
      }),
      time: d.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
        timeZone: userTimeZone,
        timeZoneName: 'short',
      })
    };
  };

  // Use formatDateTime everywhere a date is displayed
  const formatScheduledTime = formatDateTime;

  const toggleRowExpansion = (notificationId: string) => {
    setExpandedRows(prev => {
      const newSet = new Set(prev)
      if (newSet.has(notificationId)) {
        newSet.delete(notificationId)
      } else {
        newSet.add(notificationId)
      }
      return newSet
    })
  }

  const renderNotificationDetails = (notification: Notification & { cronExpression?: string }) => {
    const scheduledFor = formatDateTime(notification.scheduledFor || undefined);
    return (
      <div className="px-4 py-4 bg-gray-50 border-t border-gray-200">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-medium text-gray-500">Basic Information</h4>
              <div className="mt-2 space-y-2">
                <div>
                  <span className="text-sm text-gray-500">Created At:</span>
                  <p className="text-sm text-gray-900">{formatDateTime(notification.createdAt).date} {formatDateTime(notification.createdAt).time}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-500">Updated At:</span>
                  <p className="text-sm text-gray-900">{formatDateTime(notification.updatedAt).date} {formatDateTime(notification.updatedAt).time}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-500">Channel:</span>
                  <p className="text-sm text-gray-900 capitalize">{notification.channel}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-500">Priority:</span>
                  <p className="text-sm text-gray-900 capitalize">{notification.priority}</p>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-medium text-gray-500">Schedule Information</h4>
              <div className="mt-2 space-y-2">
                <div>
                  <span className="text-sm text-gray-500">Scheduled For:</span>
                  <p className="text-sm text-gray-900">{scheduledFor.date} {scheduledFor.time}</p>
                </div>
                {notification.cronExpression && (
                  <div>
                    <span className="text-sm text-gray-500">Cron Expression:</span>
                    <p className="text-sm text-gray-900">{notification.cronExpression}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-medium text-gray-500">Additional Data</h4>
              <div className="mt-2 space-y-2">
                {notification.data?.imageUrl && (
                  <div>
                    <span className="text-sm text-gray-500">Image URL:</span>
                    <p className="text-sm text-gray-900 break-all">{notification.data.imageUrl}</p>
                  </div>
                )}
                {notification.data?.actionUrl && (
                  <div>
                    <span className="text-sm text-gray-500">Action URL:</span>
                    <p className="text-sm text-gray-900 break-all">{notification.data.actionUrl}</p>
                  </div>
                )}
                {notification.data?.deepLink && (
                  <div>
                    <span className="text-sm text-gray-500">Deep Link:</span>
                    <p className="text-sm text-gray-900 break-all">{notification.data.deepLink}</p>
                  </div>
                )}
                {notification.data?.actionText && (
                  <div>
                    <span className="text-sm text-gray-500">Action Text:</span>
                    <p className="text-sm text-gray-900">{notification.data.actionText}</p>
                  </div>
                )}
                {notification.data?.priority && (
                  <div>
                    <span className="text-sm text-gray-500">Priority:</span>
                    <p className="text-sm text-gray-900">{notification.data.priority}</p>
                  </div>
                )}
                {notification.data?.sound && (
                  <div>
                    <span className="text-sm text-gray-500">Sound:</span>
                    <p className="text-sm text-gray-900">{notification.data.sound}</p>
                  </div>
                )}
                {notification.data?.badge && (
                  <div>
                    <span className="text-sm text-gray-500">Badge:</span>
                    <p className="text-sm text-gray-900">{notification.data.badge}</p>
                  </div>
                )}
                {notification.data?.clickAction && (
                  <div>
                    <span className="text-sm text-gray-500">Click Action:</span>
                    <p className="text-sm text-gray-900">{notification.data.clickAction}</p>
                  </div>
                )}
              </div>
            </div>

            {notification.data?.deliveryResults && (
              <div>
                <h4 className="text-sm font-medium text-gray-500">Delivery Results</h4>
                <div className="mt-2 space-y-2">
                  <div>
                    <span className="text-sm text-gray-500">Success Count:</span>
                    <p className="text-sm text-gray-900">{notification.data.deliveryResults.successCount}</p>
                  </div>
                  <div>
                    <span className="text-sm text-gray-500">Failure Count:</span>
                    <p className="text-sm text-gray-900">{notification.data.deliveryResults.failureCount}</p>
                  </div>
                  {notification.data.deliveryResults.results && (
                    <div>
                      <span className="text-sm text-gray-500">Detailed Results:</span>
                      <div className="mt-1 space-y-1">
                        {notification.data.deliveryResults.results.map((result: { success: boolean; error?: string }, index: number) => (
                          <div key={index} className="text-sm">
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              result.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {result.success ? 'Success' : 'Failed'}
                            </span>
                            {result.error && (
                              <p className="text-xs text-red-600 mt-1">{result.error}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="px-2 sm:px-4 md:px-6 lg:px-8 w-full max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-bold text-gray-900">Scheduled Notifications</h1>
          <p className="mt-2 text-sm text-gray-700">
            A list of all scheduled push notifications sent from your project
          </p>
        </div>
        <div className="flex-none mt-4 sm:ml-16 sm:mt-0 sm:flex-none">
          <button
            type="button"
            className="block w-full sm:w-auto rounded-md bg-indigo-600 px-4 py-2 text-center text-sm font-semibold text-white hover:bg-indigo-500 min-w-[120px]"
            onClick={() => navigate(`/projects/${projectId}/compose?schedule=true`)}
            aria-label="Schedule New Notification"
          >
            Schedule New
          </button>
        </div>
      </div>
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-8 mt-8">
        <div className="bg-white rounded-lg shadow p-6 flex items-center">
          <div className="flex-shrink-0">
            <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-blue-100">
              <ClockIcon className="h-8 w-8 text-blue-400" />
            </span>
          </div>
          <div className="ml-4">
            <div className="text-xs font-semibold text-gray-700">TOTAL SCHEDULED</div>
            <div className="text-2xl font-bold text-gray-900">{loading ? '...' : notifications.length}</div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-6 flex items-center">
          <div className="flex-shrink-0">
            <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-green-100">
              <UserGroupIcon className="h-8 w-8 text-green-400" />
            </span>
          </div>
          <div className="ml-4">
            <div className="text-xs font-semibold text-gray-700">TOTAL RECIPIENTS</div>
            <div className="text-2xl font-bold text-gray-900">
              {loading ? '...' : Array.from(new Set(notifications.map(n => 
                n.subscriber?.id || n.recipientId || n.subscriber?.identifier || n.subscriber?.name
              ).filter(Boolean))).length}
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-6 flex items-center">
          <div className="flex-shrink-0">
            <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-purple-100">
              <CalendarIcon className="h-8 w-8 text-purple-400" />
            </span>
          </div>
          <div className="ml-4">
            <div className="text-xs font-semibold text-gray-700">CHANNELS</div>
            <div className="text-2xl font-bold text-gray-900">{loading ? '...' : Array.from(new Set(notifications.map(n => n.channel))).length}</div>
          </div>
        </div>
      </div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-4">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" aria-hidden="true" />
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={handleSearchChange}
              className="block w-full rounded-full border border-gray-300 bg-white py-2 pl-10 pr-10 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 placeholder-gray-400"
              placeholder="Search by title, message, or recipient..."
              aria-label="Search scheduled notifications"
            />
            {searchQuery && (
              <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="text-gray-400 hover:text-gray-600 focus:outline-none"
                  aria-label="Clear search"
                >
                  <XMarkIcon className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-none w-full sm:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as NotificationStatus | 'all')
              setCursor(null) // Reset cursor on filter change
              fetchNotifications(searchQuery)
            }}
            className="rounded-full border border-gray-300 bg-gray-50 py-2 px-4 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 hover:bg-gray-100 cursor-pointer w-full sm:w-auto"
            aria-label="Filter by status"
          >
            <option value="all">All Status</option>
            {Object.values(NotificationStatus).map((status) => (
              <option key={status} value={status}>
                {typeof status === 'string' ? status.charAt(0).toUpperCase() + status.slice(1) : ''}
              </option>
            ))}
          </select>
          <select
            value={channelFilter}
            onChange={(e) => {
              setChannelFilter(e.target.value as NotificationChannel | 'all')
              setCursor(null) // Reset cursor on filter change
              fetchNotifications(searchQuery)
            }}
            className="rounded-full border border-gray-300 bg-gray-50 py-2 px-4 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 hover:bg-gray-100 cursor-pointer w-full sm:w-auto"
            aria-label="Filter by channel"
          >
            <option value="all">All Channels</option>
            {Object.values(NotificationChannel).map((channel) => (
              <option key={channel} value={channel}>
                {typeof channel === 'string' ? channel.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : ''}
              </option>
            ))}
          </select>
        </div>
      </div>
      {/* Table */}
      <div className="-mx-2 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
        <div className="inline-block min-w-full py-2 align-middle sm:px-6 lg:px-8">
          <div className="overflow-x-auto shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
            <table className="min-w-full divide-y divide-gray-300">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-xs sm:text-sm font-semibold text-gray-900 sm:pl-6 cursor-pointer" onClick={() => handleSort('title')}>Notification</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900 cursor-pointer" onClick={() => handleSort('scheduledFor')}>Schedule</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Recipients</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Channel</th>
                  <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Status</th>
                  <th scope="col" className="relative py-3.5 pl-3 pr-4 sm:pr-6">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {loading ? (
                  <TableSkeleton rows={5} cols={6} />
                ) : error ? (
                  <tr><td colSpan={6} className="text-center py-4 text-red-600">{error}</td></tr>
                ) : notifications.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-4 text-gray-500">No scheduled notifications found</td></tr>
                ) : (
                  notifications.map((notification) => (
                    <>
                      <tr key={notification.id} className="hover:bg-gray-50 transition-colors duration-100">
                        <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm sm:pl-6">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => toggleRowExpansion(notification.id)}
                              className="text-gray-400 hover:text-gray-600"
                            >
                              {expandedRows.has(notification.id) ? (
                                <ChevronUpIcon className="h-5 w-5" />
                              ) : (
                                <ChevronDownIcon className="h-5 w-5" />
                              )}
                            </button>
                            <div>
                              <div className="font-medium text-gray-900">{notification.title}</div>
                              <div className="text-gray-500">{notification.message}</div>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                          <div className="flex items-center">
                            <CalendarIcon className="h-5 w-5 text-gray-400 mr-2" />
                            <div>
                              <span>{formatDateTime(notification.scheduledFor || undefined).date}</span>
                              <span className="block text-xs text-gray-500">{formatDateTime(notification.scheduledFor || undefined).time}</span>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                          <div className="flex items-center">
                            <UserGroupIcon className="h-5 w-5 text-gray-400 mr-2" />
                            <div className="truncate max-w-[200px]" title={notification.recipientId || notification.subscriber?.name || notification.subscriber?.identifier || notification.subscriber?.id || 'N/A'}>
                              {notification.recipientId || notification.subscriber?.name || notification.subscriber?.identifier || notification.subscriber?.id || 'N/A'}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                          <span className="capitalize">{notification.channel}</span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-sm">
                          <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-green-100 text-green-800">
                            Scheduled
                          </span>
                        </td>
                        <td className="relative whitespace-nowrap py-4 pl-3 pr-4 text-right text-sm font-medium sm:pr-6">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              disabled
                              className="text-gray-300 cursor-not-allowed"
                              title="Pause/Resume not supported"
                              aria-label="Pause/Resume not supported"
                            >
                              <PauseCircleIcon className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => deleteScheduled(notification.id)}
                              className="text-red-400 hover:text-red-500"
                              aria-label="Delete scheduled notification"
                            >
                              <TrashIcon className="h-5 w-5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {expandedRows.has(notification.id) && (
                        <tr>
                          <td colSpan={6} className="p-0">
                            {renderNotificationDetails(notification)}
                          </td>
                        </tr>
                      )}
                    </>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {/* Pagination */}
      <div className="flex flex-col sm:flex-row items-center justify-between border-t border-gray-200 bg-white px-2 sm:px-4 py-3 sm:px-6 gap-2 mt-4">
        <div className="flex flex-1 justify-between w-full">
          <button
            onClick={() => {
              if (prevCursors.length > 0) {
                const prev = [...prevCursors]
                const last = prev.pop()
                setPrevCursors(prev)
                fetchNotifications(searchQuery, last || null)
              }
            }}
            disabled={prevCursors.length === 0}
            className="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 w-full"
          >
            Previous
          </button>
          <button
            onClick={async () => {
              if (!projectId) return;
              if (hasNext) {
                const currentCursor = notifications[0]?.scheduledFor && notifications[0]?.id 
                  ? { createdAt: notifications[0].scheduledFor, id: notifications[0].id }
                  : cursor;
                if (currentCursor && currentCursor.createdAt && currentCursor.id) {
                  setPrevCursors([...prevCursors, currentCursor]);
                  const params: any = {
                    limit: ITEMS_PER_PAGE,
                    environment: environment as 'production' | 'sandbox',
                    sortBy: sortConfig.key,
                    sortOrder: sortConfig.direction,
                    ...(channelFilter !== 'all' && { channel: channelFilter }),
                    ...(statusFilter !== 'all' && { status: statusFilter }),
                    ...(searchQuery && { search: searchQuery }),
                  };
                  const response = await notificationService.getScheduled(
                    projectId,
                    environment as 'production' | 'sandbox',
                    {
                      ...params,
                      cursorCreatedAt: String(currentCursor.createdAt),
                      cursorId: String(currentCursor.id)
                    }
                  );
                  await fetchNotifications(searchQuery, response.nextCursor);
                }
              }
            }}
            disabled={!hasNext}
            className="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 w-full"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  )
} 