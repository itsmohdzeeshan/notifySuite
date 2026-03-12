import { useState, useEffect, useCallback } from 'react';
import { tenantNotificationService, TenantNotification } from '../services/tenantNotification.service';
import { useToast } from '../contexts/ToastContext';

export function useTenantNotifications() {
  const [notifications, setNotifications] = useState<TenantNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [actionRequiredCount, setActionRequiredCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const { showToast } = useToast();

  const fetchRecentNotifications = useCallback(async (limit = 5) => {
    setIsLoading(true);
    try {
      const recentNotifications = await tenantNotificationService.getRecentNotifications(limit);
      console.log('recentNotifications', recentNotifications);
      setNotifications(Array.isArray(recentNotifications) ? recentNotifications : []);
      return recentNotifications;
    } catch (error) {
      console.error('Failed to fetch tenant notifications:', error);
      setNotifications([]); // Ensure we always set a valid array
      showToast('Failed to fetch notifications', 'error');
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  const fetchCounts = useCallback(async () => {
    try {
      const [unread, actionRequired] = await Promise.all([
        tenantNotificationService.getUnreadCount(),
        tenantNotificationService.getActionRequiredCount(),
      ]);
      setUnreadCount(typeof unread === 'number' ? unread : 0);
      setActionRequiredCount(typeof actionRequired === 'number' ? actionRequired : 0);
    } catch (error) {
      console.error('Failed to fetch notification counts:', error);
      setUnreadCount(0);
      setActionRequiredCount(0);
    }
  }, []);

  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      await tenantNotificationService.markAsRead(notificationId);
      setNotifications(prev =>
        prev.map(notification =>
          notification.id === notificationId
            ? { ...notification, isRead: true }
            : notification
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      showToast('Failed to mark notification as read', 'error');
    }
  }, [showToast]);

  const markAllAsRead = useCallback(async () => {
    try {
      await tenantNotificationService.markAllAsRead();
      setNotifications(prev =>
        prev.map(notification => ({ ...notification, isRead: true }))
      );
      setUnreadCount(0);
      showToast('All notifications marked as read', 'success');
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
      showToast('Failed to mark all notifications as read', 'error');
    }
  }, [showToast]);

  const archiveNotification = useCallback(async (notificationId: string) => {
    try {
      await tenantNotificationService.archiveNotification(notificationId);
      
      // Find the notification to check if it was unread
      const notificationToArchive = notifications.find(n => n.id === notificationId);
      const wasUnread = notificationToArchive && !notificationToArchive.isRead;
      
      setNotifications(prev =>
        prev.filter(notification => notification.id !== notificationId)
      );
      
      // Decrease unread count if the archived notification was unread
      if (wasUnread) {
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
      
      showToast('Notification archived', 'success');
    } catch (error) {
      console.error('Failed to archive notification:', error);
      showToast('Failed to archive notification', 'error');
    }
  }, [showToast, notifications]);

  const archiveAllNotifications = useCallback(async () => {
    try {
      await tenantNotificationService.archiveAllNotifications();
      
      // Count unread notifications before archiving
      const unreadNotifications = notifications.filter(n => !n.isRead);
      const unreadCountToSubtract = unreadNotifications.length;
      
      setNotifications([]);
      setUnreadCount(prev => Math.max(0, prev - unreadCountToSubtract));
      
      showToast('All notifications archived', 'success');
    } catch (error) {
      console.error('Failed to archive all notifications:', error);
      showToast('Failed to archive all notifications', 'error');
    }
  }, [showToast, notifications]);

  // Refresh notifications periodically
  const refreshNotifications = useCallback(async () => {
    await Promise.all([
      fetchRecentNotifications(),
      fetchCounts()
    ]);
  }, [fetchRecentNotifications, fetchCounts]);

  useEffect(() => {
    refreshNotifications();
    
    // Set up periodic refresh every 2 minutes (reduced frequency since we have real-time updates)
    const interval = setInterval(refreshNotifications, 120000);
    
    return () => clearInterval(interval);
  }, [refreshNotifications]);

  return {
    notifications,
    unreadCount,
    actionRequiredCount,
    isLoading,
    fetchRecentNotifications,
    fetchCounts,
    markAsRead,
    markAllAsRead,
    archiveNotification,
    archiveAllNotifications,
    refreshNotifications,
  };
} 