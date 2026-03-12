import { useState, useEffect, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { notificationService, Notification, NotificationStatus, NotificationChannel } from '../../services/notification.service'
import {
  FunnelIcon,
  MagnifyingGlassIcon,
  CalendarIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  ArrowDownTrayIcon,
  ChartBarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  XMarkIcon,
  UserIcon
} from '@heroicons/react/24/outline'
import debounce from 'lodash/debounce'

function TableSkeleton({ rows = 5, cols = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i} className="animate-pulse">
          {Array.from({ length: cols }).map((_, j) => (
            <td key={j} className="px-3 py-4">
              <div className="h-4 bg-gray-200 rounded w-3/4 mx-auto" />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

export default function Archive() {
  const { projectId } = useParams()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [cursor, setCursor] = useState<{ createdAt: string; id: string } | null>(null)
  const [prevCursors, setPrevCursors] = useState<{ createdAt: string; id: string }[]>([])
  const [hasNext, setHasNext] = useState(false)
  const [channelFilter, setChannelFilter] = useState<NotificationChannel | 'all'>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | NotificationStatus.FAILED | NotificationStatus.DELIVERED>('all')
  const [dateRange, setDateRange] = useState({ start: '', end: '' })
  const [exporting, setExporting] = useState(false)
  const ITEMS_PER_PAGE = 10

  const fetchNotifications = async (search: string = searchQuery, cursorArg: { createdAt: string; id: string } | null = cursor) => {
    if (!projectId) return
    try {
      setLoading(true)
      const params: any = {
        limit: ITEMS_PER_PAGE,
        ...(cursorArg && { cursorCreatedAt: cursorArg.createdAt, cursorId: cursorArg.id }),
        sortBy: 'sentAt',
        sortOrder: 'desc',
        ...(channelFilter !== 'all' && { channel: channelFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(search && { search }),
        ...(dateRange.start && { startDate: dateRange.start }),
        ...(dateRange.end && { endDate: dateRange.end }),
      }
      const response = await notificationService.list(projectId, params)
      // Only show notifications with sentAt in the past and status DELIVERED or FAILED
      const now = new Date()
      const filtered = (response.data || []).filter(n => n.sentAt && new Date(n.sentAt) < now && (n.status === NotificationStatus.DELIVERED || n.status === NotificationStatus.FAILED))
      setNotifications(filtered)
      setHasNext(!!response.nextCursor)
      setCursor(cursorArg)
    } catch (err) {
      setError('Failed to load archived notifications')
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
    [projectId, channelFilter, statusFilter, dateRange]
  )

  useEffect(() => {
    fetchNotifications()
  }, [projectId, channelFilter, statusFilter, dateRange])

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

  const handleExport = async (format: 'csv' | 'json') => {
    if (!projectId) return
    try {
      setExporting(true)
      const params: any = {
        limit: ITEMS_PER_PAGE,
        format,
        sortBy: 'sentAt',
        sortOrder: 'desc',
        ...(channelFilter !== 'all' && { channel: channelFilter }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(searchQuery && { search: searchQuery }),
        ...(dateRange.start && { startDate: dateRange.start }),
        ...(dateRange.end && { endDate: dateRange.end }),
      }
      const blob = await notificationService.export(projectId, params)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `archived-notifications-${new Date().toISOString()}.${format}`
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

  const formatDate = (dateString?: string) => {
    return dateString ? new Date(dateString).toLocaleString() : '-'
  }

  return (
    <div className="px-2 sm:px-4 md:px-6 lg:px-8 w-full max-w-7xl mx-auto">
      {/* Filters and Export Section */}
      <div className="flex flex-col gap-4">
        {/* Search and Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Search */}
          <div className="relative col-span-1 sm:col-span-2 lg:col-span-1">
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
              <MagnifyingGlassIcon className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="block w-full rounded-full border border-gray-300 bg-white py-2 pl-10 pr-10 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150 placeholder-gray-400"
              placeholder="Search notifications..."
              value={searchQuery}
              onChange={handleSearchChange}
              aria-label="Search notifications"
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

          {/* Date Range */}
          <div className="flex flex-col sm:flex-row gap-2 col-span-1 sm:col-span-2 lg:col-span-1">
            <div className="flex-1">
              <input
                type="date"
                className="block w-full rounded-full border border-gray-300 bg-white py-2 px-3 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150"
                value={dateRange.start}
                onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                aria-label="Start date"
              />
            </div>
            <div className="flex-1">
              <input
                type="date"
                className="block w-full rounded-full border border-gray-300 bg-white py-2 px-3 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150"
                value={dateRange.end}
                onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                aria-label="End date"
              />
            </div>
          </div>

          {/* Channel Filter */}
          <div className="col-span-1">
            <select
              value={channelFilter}
              onChange={e => { setChannelFilter(e.target.value as NotificationChannel | 'all'); setCursor(null); fetchNotifications(); }}
              className="block w-full rounded-full border border-gray-300 bg-gray-50 py-2 px-4 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150 hover:bg-gray-100 cursor-pointer"
              aria-label="Filter by channel"
            >
              <option value="all">All Channels</option>
              {Object.values(NotificationChannel).map((channel) => (
                <option key={channel} value={channel}>
                  {channel.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="col-span-1">
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value as any); setCursor(null); fetchNotifications(); }}
              className="block w-full rounded-full border border-gray-300 bg-gray-50 py-2 px-4 text-sm shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 transition-all duration-150 hover:bg-gray-100 cursor-pointer"
              aria-label="Filter by status"
            >
              <option value="all">All Status</option>
              <option value={NotificationStatus.DELIVERED}>Delivered</option>
              <option value={NotificationStatus.FAILED}>Failed</option>
            </select>
          </div>
        </div>

        {/* Export Buttons */}
        <div className="flex flex-col sm:flex-row gap-2 justify-end">
          <button
            type="button"
            onClick={() => handleExport('csv')}
            disabled={exporting}
            className="flex items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 min-w-[120px]"
            aria-label="Export CSV"
          >
            {exporting ? (
              <svg className="animate-spin h-4 w-4 mr-2 text-gray-500" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            ) : (
              <ArrowDownTrayIcon className="h-5 w-5 mr-2" />
            )}
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('json')}
            disabled={exporting}
            className="flex items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 hover:bg-gray-50 min-w-[120px]"
            aria-label="Export JSON"
          >
            {exporting ? (
              <svg className="animate-spin h-4 w-4 mr-2 text-gray-500" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
            ) : (
              <ArrowDownTrayIcon className="h-5 w-5 mr-2" />
            )}
            Export JSON
          </button>
        </div>
      </div>

      {/* Notifications Table */}
      <div className="mt-6 flow-root">
        <div className="-mx-4 -my-2 overflow-x-auto sm:-mx-6 lg:-mx-8">
          <div className="inline-block min-w-full py-2 align-middle">
            <div className="overflow-hidden shadow ring-1 ring-black ring-opacity-5 sm:rounded-lg">
              <table className="min-w-full divide-y divide-gray-300">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="py-3.5 pl-4 pr-3 text-left text-xs sm:text-sm font-semibold text-gray-900 sm:pl-6">Notification</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Sent At</th>
                    <th scope="col" className="hidden sm:table-cell px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Channel</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Status</th>
                    <th scope="col" className="hidden sm:table-cell px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Recipient</th>
                    <th scope="col" className="px-3 py-3.5 text-left text-xs sm:text-sm font-semibold text-gray-900">Analytics</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {loading ? (
                    <TableSkeleton rows={5} cols={6} />
                  ) : error ? (
                    <tr><td colSpan={6} className="text-center py-4 text-red-600">{error}</td></tr>
                  ) : notifications.length === 0 ? (
                    <tr><td colSpan={6} className="text-center py-4 text-gray-500">No archived notifications found</td></tr>
                  ) : (
                    notifications.map((notification) => (
                      <tr key={notification.id} className="hover:bg-gray-50 transition-colors duration-100">
                        <td className="whitespace-normal py-4 pl-4 pr-3 text-xs sm:text-sm sm:pl-6">
                          <div className="font-medium text-gray-900">{notification.title}</div>
                          <div className="text-gray-500 line-clamp-2">{notification.message}</div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-xs sm:text-sm text-gray-500">{formatDate(notification.sentAt || undefined)}</td>
                        <td className="hidden sm:table-cell whitespace-nowrap px-3 py-4 text-xs sm:text-sm text-gray-500 capitalize">{notification.channel}</td>
                        <td className="whitespace-nowrap px-3 py-4 text-xs sm:text-sm">
                          {notification.status === NotificationStatus.DELIVERED ? (
                            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-green-100 text-green-800">
                              <CheckCircleIcon className="h-4 w-4 mr-1" /> Delivered
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-red-100 text-red-800">
                              <ExclamationCircleIcon className="h-4 w-4 mr-1" /> Failed
                            </span>
                          )}
                        </td>
                        <td className="hidden sm:table-cell whitespace-nowrap px-3 py-4 text-xs sm:text-sm text-gray-500">
                          <div className="flex items-center">
                            <UserIcon className="h-5 w-5 text-gray-400 mr-2" />
                            <div className="truncate max-w-[200px]" title={notification.recipientId || notification.subscriber?.name || notification.subscriber?.identifier || notification.subscriber?.id || 'N/A'}>
                              {notification.recipientId || notification.subscriber?.name || notification.subscriber?.identifier || notification.subscriber?.id || 'N/A'}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-4 text-xs sm:text-sm">
                          <button className="inline-flex items-center rounded-full bg-indigo-50 px-2 sm:px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition-all duration-150">
                            <ChartBarIcon className="h-4 w-4 sm:mr-1" />
                            <span className="hidden sm:inline">Analytics</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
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
                let currentCursor: { createdAt: string; id: string } | null = null;
                const validNotification = notifications.find(n => typeof n.sentAt === 'string' && n.sentAt && typeof n.id === 'string' && n.id);
                if (validNotification && validNotification.sentAt && validNotification.id) {
                  currentCursor = { createdAt: validNotification.sentAt as string, id: validNotification.id as string };
                } else if (cursor && typeof cursor.createdAt === 'string' && typeof cursor.id === 'string') {
                  currentCursor = cursor;
                }
                if (currentCursor) {
                  setPrevCursors([...prevCursors, currentCursor]);
                  const params: any = {
                    limit: ITEMS_PER_PAGE,
                    sortBy: 'sentAt',
                    sortOrder: 'desc',
                    ...(channelFilter !== 'all' && { channel: channelFilter }),
                    ...(statusFilter !== 'all' && { status: statusFilter }),
                    ...(searchQuery && { search: searchQuery }),
                    ...(dateRange.start && { startDate: dateRange.start }),
                    ...(dateRange.end && { endDate: dateRange.end }),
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
  )
} 