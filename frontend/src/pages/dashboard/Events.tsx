import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useNavigate, useParams } from 'react-router-dom'
import { notificationService, Notification, NotificationStatus, NotificationChannel } from '../../services/notification.service'
import {
  MagnifyingGlassIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ArrowDownTrayIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  EnvelopeIcon,
  DevicePhoneMobileIcon,
  ComputerDesktopIcon,
  UserIcon,
  XMarkIcon,
  CalendarIcon,
  UserGroupIcon,
  UserPlusIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline'
import debounce from 'lodash/debounce'
import { useProject } from '../../contexts/ProjectContext'
import TableSkeleton from '../../components/TableSkeleton'

const statusColors: Record<string, string> = {
  [NotificationStatus.PENDING]: 'bg-yellow-100 text-yellow-800',
  [NotificationStatus.SENT]: 'bg-blue-100 text-blue-800',
  [NotificationStatus.DELIVERED]: 'bg-green-100 text-green-800',
  [NotificationStatus.OPENED]: 'bg-green-100 text-green-800',
  [NotificationStatus.CLICKED]: 'bg-green-100 text-green-800',
  [NotificationStatus.FAILED]: 'bg-red-100 text-red-800',
  [NotificationStatus.PAUSED]: 'bg-gray-100 text-gray-800',
  [NotificationStatus.DELETED]: 'bg-gray-100 text-gray-800',
}

const channelIcons = {
  [NotificationChannel.PUSH]: DevicePhoneMobileIcon,
  [NotificationChannel.IN_APP]: ComputerDesktopIcon,
  [NotificationChannel.EMAIL]: EnvelopeIcon,
  [NotificationChannel.SMS]: DevicePhoneMobileIcon,
  [NotificationChannel.WEB_PUSH]: ComputerDesktopIcon,
}

const formatDateTime = (dateString?: string) => {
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

export default function Events() {
  const { currentUser } = useAuth()
  const navigate = useNavigate()
  const { projectId } = useParams()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [statusFilter, setStatusFilter] = useState<NotificationStatus | 'all'>('all')
  const [channelFilter, setChannelFilter] = useState<NotificationChannel | 'all'>('all')
  const [sortConfig, setSortConfig] = useState<{
    key: string
    direction: 'asc' | 'desc'
  }>({ key: 'sentAt', direction: 'desc' })
  const [exporting, setExporting] = useState(false)
  const { environment } = useProject()
  const [stats, setStats] = useState<{ total: number; month: number; today: number }>({ total: 0, month: 0, today: 0 })
  const [statsLoading, setStatsLoading] = useState(false)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())
  const [cursor, setCursor] = useState<{ createdAt: string; id: string } | null>(null)
  const [prevCursors, setPrevCursors] = useState<{ createdAt: string; id: string }[]>([])
  const [hasNext, setHasNext] = useState(false)

  const ITEMS_PER_PAGE = 10

  const fetchNotifications = async (search: string = searchQuery, cursorArg: { createdAt: string; id: string } | null = cursor) => {
    if (!projectId) return
    try {
      setLoading(true)
      const params: any = {
        limit: ITEMS_PER_PAGE,
        ...(cursorArg && { cursorCreatedAt: cursorArg.createdAt, cursorId: cursorArg.id }),
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        environment,
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(channelFilter !== 'all' && { channel: channelFilter }),
        ...(search && { search }),
      }
      const response = await notificationService.list(projectId, params)
      setNotifications(response.data || [])
      setHasNext(!!response.nextCursor)
      setCursor(cursorArg)
    } catch (err) {
      setError('Failed to load notifications')
      setNotifications([])
      setHasNext(false)
    } finally {
      setLoading(false)
    }
  }

  const fetchStats = useCallback(async () => {
    if (!projectId) return
    setStatsLoading(true)
    setStatsError(null)
    try {
      const filters: any = {}
      if (statusFilter !== 'all') filters.status = statusFilter
      if (channelFilter !== 'all') filters.channel = channelFilter
      const data = await notificationService.getStats(projectId, environment, filters)
      setStats(data)
    } catch (err) {
      setStatsError('Failed to load stats')
    } finally {
      setStatsLoading(false)
    }
  }, [projectId, environment, statusFilter, channelFilter])

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce((query: string) => {
      setCursor(null) // Reset cursor on search change
      fetchNotifications(query)
    }, 300),
    [projectId, statusFilter, channelFilter, sortConfig]
  )

  useEffect(() => {
    fetchNotifications()
    fetchStats()
  }, [projectId, sortConfig, statusFilter, channelFilter, fetchStats])

  // Handle search input change
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setSearchQuery(value)
    debouncedSearch(value)
  }

  // Clear search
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

  const handleExport = async (format: 'csv' | 'json') => {
    if (!projectId) return
    try {
      setExporting(true)
      const params = {
        page: 1, // dummy page for ExportParams type
        limit: ITEMS_PER_PAGE,
        format,
        sortBy: sortConfig.key,
        sortOrder: sortConfig.direction,
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(channelFilter !== 'all' && { channel: channelFilter }),
        ...(searchQuery && { search: searchQuery }),
      }
      
      const blob = await notificationService.export(projectId, params)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `push-notifications-${new Date().toISOString()}.${format}`
      document.body.appendChild(a)
      a.click()
      window.URL.revokeObjectURL(url)
      document.body.removeChild(a)
    } catch (err) {
      setError('Failed to export notifications')
    } finally {
      setExporting(false)
    }
  }

  const getStatusIcon = (status: NotificationStatus) => {
    switch (status) {
      case NotificationStatus.PENDING:
        return <ClockIcon className="h-5 w-5" />
      case NotificationStatus.FAILED:
        return <XCircleIcon className="h-5 w-5" />
      default:
        return <CheckCircleIcon className="h-5 w-5" />
    }
  }

  const toggleRow = (id: string) => {
    const newExpandedRows = new Set(expandedRows)
    if (newExpandedRows.has(id)) {
      newExpandedRows.delete(id)
    } else {
      newExpandedRows.add(id)
    }
    setExpandedRows(newExpandedRows)
  }

  const renderNotificationDetails = (notification: Notification) => {
    const sentAt = formatDateTime(notification.sentAt);
    const deliveredAt = formatDateTime(notification.deliveredAt);
    const openedAt = formatDateTime(notification.openedAt);
    const clickedAt = formatDateTime(notification.clickedAt);
    return (
      <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-2">Notification Content</h4>
            <div className="space-y-2">
              <div>
                <span className="text-sm text-gray-500">Title:</span>
                <p className="text-sm text-gray-900">{notification.title}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Message:</span>
                <p className="text-sm text-gray-900">{notification.message}</p>
              </div>
              {notification.data && (
                <div>
                  <span className="text-sm text-gray-500">Additional Data:</span>
                  <div className="mt-1 space-y-2">
                    {notification.data.imageUrl && (
                      <div>
                        <span className="text-sm text-gray-500">Image URL:</span>
                        <p className="text-sm text-gray-900 break-all">{notification.data.imageUrl}</p>
                      </div>
                    )}
                    {notification.data.actionUrl && (
                      <div>
                        <span className="text-sm text-gray-500">Action URL:</span>
                        <p className="text-sm text-gray-900 break-all">{notification.data.actionUrl}</p>
                      </div>
                    )}
                    {notification.data.deepLink && (
                      <div>
                        <span className="text-sm text-gray-500">Deep Link:</span>
                        <p className="text-sm text-gray-900 break-all">{notification.data.deepLink}</p>
                      </div>
                    )}
                    {notification.data.actionText && (
                      <div>
                        <span className="text-sm text-gray-500">Action Text:</span>
                        <p className="text-sm text-gray-900">{notification.data.actionText}</p>
                      </div>
                    )}
                    {notification.data.priority && (
                      <div>
                        <span className="text-sm text-gray-500">Priority:</span>
                        <p className="text-sm text-gray-900">{notification.data.priority}</p>
                      </div>
                    )}
                    {notification.data.sound && (
                      <div>
                        <span className="text-sm text-gray-500">Sound:</span>
                        <p className="text-sm text-gray-900">{notification.data.sound}</p>
                      </div>
                    )}
                    {notification.data.badge && (
                      <div>
                        <span className="text-sm text-gray-500">Badge:</span>
                        <p className="text-sm text-gray-900">{notification.data.badge}</p>
                      </div>
                    )}
                    {notification.data.clickAction && (
                      <div>
                        <span className="text-sm text-gray-500">Click Action:</span>
                        <p className="text-sm text-gray-900">{notification.data.clickAction}</p>
                      </div>
                    )}
                    {notification.data.subscriber_id && (
                      <div>
                        <span className="text-sm text-gray-500">Subscriber ID:</span>
                        <p className="text-sm text-gray-900">{notification.data.subscriber_id}</p>
                      </div>
                    )}
                    {notification.data.subscriber_tags && (
                      <div>
                        <span className="text-sm text-gray-500">Subscriber Tags:</span>
                        <p className="text-sm text-gray-900">{notification.data.subscriber_tags.join(', ')}</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-medium text-gray-900 mb-2">Delivery Status</h4>
            <div className="space-y-2">
              <div>
                <span className="text-sm text-gray-500">Status:</span>
                <span className={`ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  notification.status === 'delivered' ? 'bg-green-100 text-green-800' :
                  notification.status === 'failed' ? 'bg-red-100 text-red-800' :
                  notification.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-gray-100 text-gray-800'
                }`}>
                  {notification.status}
                </span>
              </div>
              {notification.error && (
                <div>
                  <span className="text-sm text-gray-500">Error:</span>
                  <p className="text-sm text-red-600">{notification.error}</p>
                </div>
              )}
              <div>
                <span className="text-sm text-gray-500">Sent At:</span>
                <p className="text-sm text-gray-900">
                  <span>{sentAt.date}</span>
                  <span className="block text-xs text-gray-500">{sentAt.time}</span>
                </p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Delivered At:</span>
                <p className="text-sm text-gray-900">
                  <span>{deliveredAt.date}</span>
                  <span className="block text-xs text-gray-500">{deliveredAt.time}</span>
                </p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Opened At:</span>
                <p className="text-sm text-gray-900">
                  <span>{openedAt.date}</span>
                  <span className="block text-xs text-gray-500">{openedAt.time}</span>
                </p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Clicked At:</span>
                <p className="text-sm text-gray-900">
                  <span>{clickedAt.date}</span>
                  <span className="block text-xs text-gray-500">{clickedAt.time}</span>
                </p>
              </div>
              {notification.data?.deliveryResults && (
                <div>
                  <span className="text-sm text-gray-500">Delivery Results:</span>
                  <div className="mt-1 space-y-1">
                    <p className="text-sm text-gray-900">
                      Success: {notification.data.deliveryResults.successCount || 0}
                    </p>
                    <p className="text-sm text-gray-900">
                      Failed: {notification.data.deliveryResults.failureCount || 0}
                    </p>
                    {notification.data.deliveryResults.results && (
                      <div className="mt-2">
                        <span className="text-sm text-gray-500">Detailed Results:</span>
                        <div className="mt-1 space-y-1">
                          {notification.data.deliveryResults.results.map((result: any, index: number) => (
                            <div key={index} className="text-sm">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                result.success ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                              }`}>
                                {result.success ? 'Success' : 'Failed'}
                              </span>
                              {result.error && (
                                <span className="ml-2 text-red-600">{result.error}</span>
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
      </div>
    )
  }

  return (
    <div className="px-2 sm:px-4 md:px-6 lg:px-8 w-full max-w-7xl mx-auto">
      <div className="sm:flex sm:items-center">
        <div className="sm:flex-auto">
          <h1 className="text-2xl font-bold text-gray-900">Push Notifications</h1>
          <p className="mt-2 text-sm text-gray-700">
            A list of all push notifications sent from your project
          </p>
        </div>
        <div className="mt-4 sm:ml-16 sm:mt-0 sm:flex-none">
          <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
            <button
              onClick={() => handleExport('csv')}
              disabled={exporting}
              className="inline-flex items-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 w-full sm:w-auto"
            >
              <ArrowDownTrayIcon className="h-4 w-4 mr-1" />
              Export CSV
            </button>
            <button
              onClick={() => handleExport('json')}
              disabled={exporting}
              className="inline-flex items-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 w-full sm:w-auto"
            >
              <ArrowDownTrayIcon className="h-4 w-4 mr-1" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => navigate(`/projects/${projectId}/compose`)}
              className="inline-flex items-center justify-center rounded-md border border-transparent bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 w-full sm:w-auto"
            >
              Compose
            </button>
          </div>
        </div>
      </div>
      <div className="mt-8 space-y-4">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white rounded-lg shadow p-6 flex items-center">
            <div className="flex-shrink-0">
              <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-red-100">
                <UserGroupIcon className="h-8 w-8 text-red-400" />
              </span>
            </div>
            <div className="ml-4">
              <div className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                TOTAL NOTIFICATIONS
                <button onClick={fetchStats} disabled={statsLoading} className="ml-1 text-xs text-gray-400 hover:text-gray-600">
                  &#x21bb;
                </button>
              </div>
              <div className="text-2xl font-bold text-gray-900">{statsLoading ? '...' : stats.total}</div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 flex items-center">
            <div className="flex-shrink-0">
              <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-purple-100">
                <UserPlusIcon className="h-8 w-8 text-purple-400" />
              </span>
            </div>
            <div className="ml-4">
              <div className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                THIS MONTH NOTIFS
                <button onClick={fetchStats} disabled={statsLoading} className="ml-1 text-xs text-gray-400 hover:text-gray-600">
                  &#x21bb;
                </button>
              </div>
              <div className="text-2xl font-bold text-gray-900">{statsLoading ? '...' : stats.month}</div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6 flex items-center">
            <div className="flex-shrink-0">
              <span className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-green-100">
                <CalendarIcon className="h-8 w-8 text-green-400" />
              </span>
            </div>
            <div className="ml-4">
              <div className="text-xs font-semibold text-gray-700 flex items-center gap-1">
                TODAY NOTIFS
                <button onClick={fetchStats} disabled={statsLoading} className="ml-1 text-xs text-gray-400 hover:text-gray-600">
                  &#x21bb;
                </button>
              </div>
              <div className="text-2xl font-bold text-gray-900">{statsLoading ? '...' : stats.today}</div>
            </div>
          </div>
        </div>
        {/* Search and Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0 sm:space-x-4">
          <div className="flex items-center space-x-4 w-full max-w-md">
            <div className="relative w-full">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" aria-hidden="true" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                className="block w-full rounded-full border border-gray-300 bg-white py-2 pl-10 pr-10 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150 placeholder-gray-400"
                placeholder="Search notifications..."
              />
              {searchQuery && (
                <div className="absolute inset-y-0 right-0 flex items-center pr-3">
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="text-gray-400 hover:text-gray-600 focus:outline-none"
                  >
                    <XMarkIcon className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
          <div className="flex space-x-4">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as NotificationStatus | 'all')
                setCurrentPage(1)
              }}
              className="rounded-full border border-gray-300 bg-gray-50 py-2 px-4 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150 hover:bg-gray-100 cursor-pointer"
            >
              <option value="all">All Status</option>
              {Object.values(NotificationStatus).map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>
            <select
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value as NotificationChannel | 'all')
                setCurrentPage(1)
              }}
              className="rounded-full border border-gray-300 bg-gray-50 py-2 px-4 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150 hover:bg-gray-100 cursor-pointer"
            >
              <option value="all">All Channels</option>
              {Object.values(NotificationChannel).map((channel) => (
                <option key={channel} value={channel}>
                  {channel.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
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
                    <th 
                      scope="col" 
                      className="py-3.5 pl-4 pr-3 text-left text-xs sm:text-sm font-semibold text-gray-900 sm:pl-6 cursor-pointer"
                      onClick={() => handleSort('title')}
                    >
                      Title
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Channel
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">
                      Recipient
                    </th>
                    <th 
                      scope="col" 
                      className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900 cursor-pointer"
                      onClick={() => handleSort('sentAt')}
                    >
                      Sent At
                    </th>
                    <th 
                      scope="col" 
                      className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900 cursor-pointer"
                      onClick={() => handleSort('deliveredAt')}
                    >
                      Delivered At
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {loading ? (
                    <TableSkeleton rows={5} cols={6} />
                  ) : error ? (
                    <tr>
                      <td colSpan={6} className="text-center py-4 text-red-600">{error}</td>
                    </tr>
                  ) : notifications.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-4 text-gray-500">No notifications found</td>
                    </tr>
                  ) : (
                    notifications.map((notification) => {
                      const ChannelIcon = channelIcons[notification.channel]
                      const sentAt = formatDateTime(notification.sentAt || undefined);
                      const deliveredAt = formatDateTime(notification.deliveredAt || undefined);
                      return (
                        <>
                          <tr 
                            key={notification.id}
                            className="hover:bg-gray-50 cursor-pointer"
                            onClick={() => toggleRow(notification.id)}
                          >
                            <td className="whitespace-nowrap py-4 pl-4 pr-3 text-sm font-medium text-gray-900 sm:pl-6">
                              <div className="flex items-center">
                                {expandedRows.has(notification.id) ? (
                                  <ChevronDownIcon className="h-5 w-5 text-gray-400" />
                                ) : (
                                  <ChevronRightIcon className="h-5 w-5 text-gray-400" />
                                )}
                                <span className="ml-2">{notification.title}</span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                              <div className="flex items-center">
                                <ChannelIcon className="h-5 w-5 text-gray-400 mr-2" />
                                {notification.channel.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm">
                              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusColors[notification.status] || 'bg-gray-100 text-gray-800'}`}>
                                {getStatusIcon(notification.status)}
                                <span className="ml-1">
                                  {notification.status.charAt(0).toUpperCase() + notification.status.slice(1)}
                                </span>
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                              <div className="flex items-center">
                                <UserIcon className="h-5 w-5 text-gray-400 mr-2" />
                                <div className="truncate max-w-[200px]" title={notification.subscriber?.name || notification.subscriber?.identifier || notification.subscriber?.id || `Device: ${notification.deviceId}`}>
                                  {notification.subscriber?.name || notification.subscriber?.identifier || notification.subscriber?.id || `Device: ${notification.deviceId}`}
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                              <span>{sentAt.date}</span>
                              <span className="block text-xs text-gray-500">{sentAt.time}</span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-4 text-sm text-gray-500">
                              <span>{deliveredAt.date}</span>
                              <span className="block text-xs text-gray-500">{deliveredAt.time}</span>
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
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-gray-200 bg-white px-2 sm:px-4 py-3 gap-4">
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
                  const currentCursor = notifications[0]?.createdAt && notifications[0]?.id 
                    ? { createdAt: notifications[0].createdAt, id: notifications[0].id }
                    : cursor;
                  if (currentCursor && typeof currentCursor.createdAt === 'string' && typeof currentCursor.id === 'string') {
                    setPrevCursors([...prevCursors, currentCursor]);
                    const params: any = {
                      limit: ITEMS_PER_PAGE,
                      sortBy: sortConfig.key,
                      sortOrder: sortConfig.direction,
                      environment,
                      ...(statusFilter !== 'all' && { status: statusFilter }),
                      ...(channelFilter !== 'all' && { channel: channelFilter }),
                      ...(searchQuery && { search: searchQuery }),
                    };
                    const response = await notificationService.list(projectId, {
                      ...params,
                      cursorCreatedAt: currentCursor.createdAt,
                      cursorId: currentCursor.id
                    });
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
    </div>
  )
} 