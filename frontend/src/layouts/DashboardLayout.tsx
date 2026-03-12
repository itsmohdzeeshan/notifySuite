import { Outlet, Link, useNavigate, useParams, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useTenantNotifications } from '../hooks/useTenantNotifications'
import { tenantNotificationService, TenantNotificationPriority, TenantNotificationCategory } from '../services/tenantNotification.service'
import EnvironmentBanner from '../components/EnvironmentBanner'
import SuperAdminLink from '../components/SuperAdminLink'

import { usePlanStatus } from '../hooks/usePlanStatus'
import { isFeatureEnabled } from '../config/deployment'
import {
  HomeIcon,
  KeyIcon,
  BellIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  BuildingLibraryIcon,
  ArrowLeftIcon,
  XMarkIcon,
  Bars3Icon,
  PlusIcon,
  ExclamationTriangleIcon,
  ClockIcon,
  UserGroupIcon,
  TagIcon,
  CheckCircleIcon,
  ExclamationCircleIcon,
  BoltIcon,
  CurrencyDollarIcon,
  InformationCircleIcon,
  ShieldExclamationIcon,
  ArrowUpTrayIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline'

interface Notification {
  id: number
  title: string
  message: string
  time: string
  type: string
  seen: boolean
}

type IconComponent = React.ForwardRefExoticComponent<React.SVGProps<SVGSVGElement>>

interface NavigationItem {
  name: string
  href: string
  icon: IconComponent
  count?: number
  badge?: string
}

interface NavigationGroup {
  name: string
  items: NavigationItem[]
}

interface NavigationLink {
  name: string
  href: string
  icon: IconComponent
  items?: NavigationItem[]
}

type NavigationElement = NavigationGroup | NavigationLink

export default function DashboardLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isNotificationOpen, setIsNotificationOpen] = useState(false)
  const [isComingSoonExpanded, setIsComingSoonExpanded] = useState(false)
  const [notificationCounts, setNotificationCounts] = useState<{ scheduled: number; archived: number }>({ scheduled: 0, archived: 0 })
  const navigate = useNavigate()
  const { projectId } = useParams()
  const { pathname } = useLocation()
  const { logout, currentUser } = useAuth()
  const { planStatus, loading: planLoading } = usePlanStatus()

  const isProjectRoute = pathname.includes('/projects/') && projectId
  
  useEffect(() => {
    if (isProjectRoute) {
      // fetchNotificationCounts()
    }
  }, [isProjectRoute, projectId])

  // const fetchNotificationCounts = async () => {
  //   if (!projectId) return
  //   try {
  //     const counts = await notificationService.getCounts(projectId)
  //     setNotificationCounts(counts)
  //   } catch (error) {
  //     console.error('Failed to fetch notification counts:', error)
  //   }
  // }

  const navigation: NavigationElement[] = isProjectRoute ? [
    { name: 'Overview', href: `/projects/${projectId}`, icon: HomeIcon },
    { 
      name: 'Campaigns',
      items: [
        { name: 'All Campaigns', href: `/projects/${projectId}/campaigns`, icon: BellIcon },
        { name: 'Create Campaign', href: `/projects/${projectId}/campaigns/new`, icon: PlusIcon },
        { name: 'Campaign Analytics', href: `/projects/${projectId}/campaigns/analytics`, icon: ChartBarIcon },
      ]
    },
    {
      name: 'Management',
      items: [
        // { name: 'Templates', href: `/projects/${projectId}/templates`, icon: DocumentDuplicateIcon },
        { name: 'Subscribers', href: `/projects/${projectId}/subscribers`, icon: UserGroupIcon },
        { name: 'Tags', href: `/projects/${projectId}/tags`, icon: TagIcon },
        { name: 'File Operations', href: `/projects/${projectId}/file-ops`, icon: ArrowUpTrayIcon },
        { name: 'Segmentation', href: "#", icon:  Squares2X2Icon },
      ]
    },
    {
      name: 'Settings',
      items: [
        { name: 'API Keys', href: `#`, icon: KeyIcon },
        { name: 'Settings', href: `/projects/${projectId}/settings`, icon: Cog6ToothIcon },
      ]
    },
   
  ] : [
    { name: 'All Projects', href: '/projects', icon: BuildingLibraryIcon },
    ...(isFeatureEnabled('billing') ? [
      { name: 'Pricing', href: '/pricing', icon: CurrencyDollarIcon },
    ] : []),
    { name: 'Settings', href: '/settings', icon: Cog6ToothIcon },
  ]

  const {
    notifications: tenantNotifications,
    unreadCount,
    actionRequiredCount,
    isLoading: isLoadingNotifications,
    markAsRead,
    markAllAsRead,
    archiveNotification,
    archiveAllNotifications,
    refreshNotifications,
  } = useTenantNotifications()

  const toggleNotificationSeen = async (id: string) => {
    try {
      await markAsRead(id)
    } catch (error) {
      console.error('Failed to mark notification as read:', error)
    }
  }

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/login')
    } catch (error) {
      console.error('Failed to logout:', error)
    }
  }

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false)
        setIsNotificationOpen(false)
      }
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [])

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.notification-dropdown') && !target.closest('.notification-button')) {
        setIsNotificationOpen(false)
      }
      if (!target.closest('.profile-dropdown') && !target.closest('.profile-button')) {
        setIsProfileOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const isNavigationGroup = (item: NavigationElement): item is NavigationGroup => {
    return 'items' in item && Array.isArray(item.items)
  }

  // Helper function to get notification icon based on type and priority
  const getNotificationIcon = (notification: any) => {
    const uiType = tenantNotificationService.getNotificationTypeForUI(notification)
    
    switch (uiType) {
      case 'error':
        return <ExclamationCircleIcon className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
      case 'warning':
        return <ExclamationTriangleIcon className="h-5 w-5 text-orange-500 mt-0.5 flex-shrink-0" />
      case 'info':
        return <InformationCircleIcon className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
      case 'success':
      default:
        return <CheckCircleIcon className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
    }
  }

  // Helper function to get category icon
  const getCategoryIcon = (category: TenantNotificationCategory) => {
    switch (category) {
      case TenantNotificationCategory.SECURITY:
        return <ShieldExclamationIcon className="h-4 w-4 text-red-500" />
      case TenantNotificationCategory.BILLING:
        return <CurrencyDollarIcon className="h-4 w-4 text-green-500" />
      case TenantNotificationCategory.SYSTEM:
        return <Cog6ToothIcon className="h-4 w-4 text-blue-500" />
      case TenantNotificationCategory.USAGE:
        return <ChartBarIcon className="h-4 w-4 text-purple-500" />
      case TenantNotificationCategory.MAINTENANCE:
        return <ClockIcon className="h-4 w-4 text-orange-500" />
      case TenantNotificationCategory.INTEGRATION:
        return <BoltIcon className="h-4 w-4 text-indigo-500" />
      default:
        return <BellIcon className="h-4 w-4 text-gray-500" />
    }
  }

  return (
    <div className="min-h-screen">
      {/* Mobile backdrop */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black bg-opacity-50 lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      
      {/* Sidebar */}
      <div 
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#0D1117] transform ${
          isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } transition-transform duration-200 ease-in-out flex flex-col`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between h-16 px-4 bg-[#161B22] border-b border-[#30363D]">
          <Link 
            to="/projects" 
            className="flex items-center space-x-3"
          >
            <img src="/assets/logo/image.png" alt="Logo" className="h-10 w-auto" />
            <span className="text-xl font-semibold text-white mt-2">
              NotifySuite
            </span>
          </Link>
          <button
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 rounded-md text-gray-400 hover:text-white hover:bg-[#30363D] focus:outline-none"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>
        
        {/* Project Back Button */}
        {isProjectRoute && (
          <div className="px-3 py-3 border-b border-[#30363D] bg-[#161B22]">
            <button
              onClick={() => navigate('/projects')}
              className="flex items-center px-2 py-1.5 text-sm text-gray-400 hover:text-white rounded-md hover:bg-[#30363D] group transition-all duration-200"
            >
              <ArrowLeftIcon className="w-4 h-4 mr-2 transition-transform group-hover:-translate-x-0.5" />
              Back to Projects
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
          {navigation.map((group) => (
            <div key={group.name}>
              {isNavigationGroup(group) ? (
                <>
                  <h3 className="px-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {group.name}
                  </h3>
                  <div className="mt-2 space-y-1">
                    {group.items.map((item) => {
                      const isComingSoon = item.name === 'Segmentation' || item.name === 'API Keys';
                      if (isComingSoon) {
                        return (
                          <div
                            key={item.name}
                            className="flex items-center justify-between px-2 py-2 text-sm font-medium rounded-md text-gray-400 bg-[#23272e] cursor-not-allowed opacity-70"
                          >
                            <div className="flex items-center">
                              <item.icon className="mr-3 h-5 w-5 text-gray-500" />
                              {item.name}
                            </div>
                            <span className="ml-2 px-1.5 py-0.5 rounded bg-yellow-100 text-yellow-700 text-[10px] font-medium inline-block">Coming Soon</span>
                          </div>
                        );
                      }
                      return (
                        <Link
                          key={item.name}
                          to={item.href}
                          className={`flex items-center justify-between px-2 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                            pathname === item.href
                              ? 'text-white bg-[#1F6FEB] hover:bg-[#1F6FEB]'
                              : 'text-gray-300 hover:text-white hover:bg-[#30363D]'
                          }`}
                        >
                          <div className="flex items-center">
                            <item.icon className={`mr-3 h-5 w-5 ${
                              pathname === item.href ? 'text-white' : 'text-gray-400 group-hover:text-white'
                            }`} />
                            {item.name}
                          </div>
                          {item.count && (
                            <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                              pathname === item.href
                                ? 'bg-white text-[#1F6FEB]'
                                : 'bg-[#30363D] text-gray-300'
                            }`}>
                              {item.count}
                            </span>
                          )}
                          {'badge' in item && (
                            <span className={`ml-2 px-2 py-0.5 text-xs rounded-full ${
                              pathname === item.href
                                ? 'bg-white text-[#1F6FEB]'
                                : 'bg-[#30363D] text-gray-300'
                            }`}>
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </>
              ) : (
                <Link
                  to={group.href}
                  className={`flex items-center px-2 py-2 text-sm font-medium rounded-md transition-all duration-200 ${
                    pathname === group.href
                      ? 'text-white bg-[#1F6FEB] hover:bg-[#1F6FEB]'
                      : 'text-gray-300 hover:text-white hover:bg-[#30363D]'
                  }`}
                >
                  <group.icon className={`mr-3 h-5 w-5 ${
                    pathname === group.href ? 'text-white' : 'text-gray-400 group-hover:text-white'
                  }`} />
                  {group.name}
                </Link>
              )}
            </div>
          ))}
        </nav>

        {/* Compose Button */}
        {isProjectRoute && (
          <div className="p-4 border-t border-[#30363D] bg-[#161B22]">
            <button
              onClick={() => navigate(`/projects/${projectId}/campaigns/new`)}
              className="flex items-center justify-center w-full px-4 py-2 text-sm font-medium text-white bg-[#238636] hover:bg-[#2EA043] rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[#238636] transition-all duration-200"
            >
              <PlusIcon className="w-4 h-4 mr-2" />
              Create Campaign
            </button>
          </div>
        )}

        {/* Upgrade Prompt and Help Center - Only on Projects page, at bottom */}
        {['/projects', '/pricing', '/settings'].includes(pathname) && (
          <div className="px-3 py-4 space-y-4 border-t border-[#30363D]">
            {/* Upgrade Prompt - Show only in SaaS mode and if not Pro */}
            {isFeatureEnabled('upgradePrompt') && !planLoading && !planStatus.isPro && (
              <div className="bg-[#1A1D29] border border-gray-700/50 rounded-xl p-5 shadow-lg hover:shadow-xl transition-all duration-300 hover:border-indigo-500/30">
                <div className="flex items-start space-x-4">
                  {/* <div className="flex-shrink-0">
                    <div className="w-10 h-10 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center shadow-lg">
                      <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    </div>
                  </div> */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-bold text-white mb-2 leading-tight">
                      Unlock Pro Features
                    </h3>
                    <p className="text-sm text-gray-300 mb-4 leading-relaxed">
                      Get advanced analytics, unlimited campaigns & priority support.
                    </p>
                    <button
                      onClick={() => navigate('/pricing')}
                      className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white text-sm font-semibold py-3 px-4 rounded-lg transition-all duration-200 transform hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-[#1A1D29] shadow-lg hover:shadow-xl"
                    >
                      Upgrade Now
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {/* Help Center */}
            <div className="flex justify-center">
              <button
                onClick={() => window.open('https://notifysuite.vercel.app/help', '_blank')}
                className="flex items-center space-x-2 text-gray-400 hover:text-white transition-all duration-200 hover:bg-gray-800/50 px-3 py-2 rounded-lg group"
              >
                <div className="w-6 h-6 bg-gray-700 group-hover:bg-indigo-600 rounded-full flex items-center justify-center transition-colors duration-200">
                  <span className="text-xs font-bold">?</span>
                </div>
                <span className="text-sm font-medium">Help Center</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main content */}
      <div className={`flex-1 ${isSidebarOpen ? 'lg:ml-64' : ''} transition-all duration-200`}>
        <div className="flex flex-col">
          {isProjectRoute && pathname !== `/projects/${projectId}` && <EnvironmentBanner />}
          <div className="sticky top-0 z-40 flex items-center justify-end h-16 px-4 bg-white shadow">
            { !isSidebarOpen && (
              <button
                onClick={() => setIsSidebarOpen(true)}
                className="absolute left-4 p-2 rounded-md text-gray-500 hover:text-gray-600 focus:outline-none"
              >
                <Bars3Icon className="w-6 h-6" />
              </button>
            )}
            <div className="flex items-center space-x-4">
              <div className="relative">
                <button
                  onClick={() => setIsNotificationOpen(!isNotificationOpen)}
                  className="notification-button p-2 text-gray-500 hover:text-gray-600 relative"
                >
                  <BellIcon className="w-6 h-6" />
                  {(unreadCount || 0) > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-xs text-white flex items-center justify-center">
                      {(unreadCount || 0) > 9 ? '9+' : (unreadCount || 0)}
                    </span>
                  )}
                </button>
                {isNotificationOpen && (
                  <div className="notification-dropdown absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-100 z-50">
                    <div className="px-4 py-2 border-b border-gray-100 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-gray-900">Notifications</h3>
                      {(unreadCount || 0) > 0 && (
                        <button
                          onClick={markAllAsRead}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {isLoadingNotifications ? (
                        <div className="px-4 py-8 text-center text-gray-500 text-sm">
                          Loading notifications...
                        </div>
                      ) : !tenantNotifications || !Array.isArray(tenantNotifications) || tenantNotifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-gray-500 text-sm">
                          No notifications
                        </div>
                      ) : (
                        tenantNotifications.map((notification) => (
                          <div
                            key={notification.id}
                            className={`px-4 py-3 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 cursor-pointer transition-colors duration-150 ${
                              !notification.isRead ? 'bg-blue-50 hover:bg-blue-100' : ''
                            }`}
                            onClick={() => toggleNotificationSeen(notification.id)}
                          >
                            <div className="flex items-start space-x-3">
                              {getNotificationIcon(notification)}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center space-x-2 mb-1">
                                  {getCategoryIcon(notification.category)}
                                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                                    notification.priority === TenantNotificationPriority.URGENT
                                      ? 'bg-red-100 text-red-800'
                                      : notification.priority === TenantNotificationPriority.HIGH
                                      ? 'bg-orange-100 text-orange-800'
                                      : notification.priority === TenantNotificationPriority.MEDIUM
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-gray-100 text-gray-800'
                                  }`}>
                                    {notification.priority}
                                  </span>
                                </div>
                                <p className={`text-sm font-medium ${!notification.isRead ? 'text-gray-900' : 'text-gray-600'}`}>
                                  {notification.title}
                                </p>
                                <p className="text-sm text-gray-500 truncate">{notification.message}</p>
                                <p className="text-xs text-gray-400 mt-1">
                                  {tenantNotificationService.formatNotificationTime(notification.createdAt)}
                                </p>
                              </div>
                              {!notification.isRead && (
                                <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0 mt-2"></div>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="px-4 py-2 border-t border-gray-100">
                      <button
                        onClick={() => navigate('/notifications')}
                        className="text-sm text-blue-600 hover:text-blue-800 font-medium"
                      >
                        View all notifications
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div className="relative">
                <button
                  onClick={() => setIsProfileOpen(!isProfileOpen)}
                  className="profile-button flex items-center space-x-2 text-sm text-gray-700 hover:text-gray-900 focus:outline-none"
                >
                  <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white">
                    {currentUser?.email?.[0].toUpperCase()}
                  </div>
                </button>
                {isProfileOpen && (
                  <div className="profile-dropdown absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg py-1 border border-gray-100">
                    <div className="px-4 py-3 border-b border-gray-100">
                      <p className="text-sm font-medium text-gray-900">Signed in as</p>
                      <p className="text-sm text-gray-500 truncate">{currentUser?.email}</p>
                    </div>
                    <div className="py-1">
                      <button
                        onClick={() => navigate('/settings')}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        Settings
                      </button>
                      <SuperAdminLink />
                      <button
                        onClick={handleLogout}
                        className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                      >
                        Sign out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <main className="p-4">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
} 