import { useState, useEffect, useCallback } from 'react';
import { notificationService, Notification } from '../services/notificationService';
import { useToast } from '../contexts/ToastContext';

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [actionRequiredCount, setActionRequiredCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const { showToast } = useToast();

  const fetchNotifications = useCallback(async (page = 1, limit = 10) => {
    setIsLoading(true);
    try {
      const response = await notificationService.getNotifications({
        page,
        limit,
        isArchived: false,
      });
      setNotifications(response.data);
      return response;
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
      showToast('Failed to fetch notifications', 'error');
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  const fetchCounts = useCallback(async () => {
    try {
      const [unread, actionRequired] = await Promise.all([
        notificationService.getUnreadCount(),
        notificationService.getActionRequiredCount(),
      ]);
      setUnreadCount(unread);
      setActionRequiredCount(actionRequired);
    } catch (error) {
      console.error('Failed to fetch notification counts:', error);
    }
  }, []);

  const markAsRead = useCallback(async (notificationId: string) => {
    try {
      await notificationService.markAsRead(notificationId);
      setNotifications(prev =>
        prev.map(notification =>
          notification.id === notificationId
            ? { ...notification, isRead: true }
            : notification
        )
      );
      setUnreadCount(prev => Math.max(0, prev - 1));
      showToast('Notification marked as read', 'success');
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      showToast('Failed to mark notification as read', 'error');
    }
  }, [showToast]);

  const markAllAsRead = useCallback(async () => {
    try {
      await notificationService.markAllAsRead();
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
      await notificationService.archiveNotification(notificationId);
      setNotifications(prev =>
        prev.filter(notification => notification.id !== notificationId)
      );
      showToast('Notification archived', 'success');
    } catch (error) {
      console.error('Failed to archive notification:', error);
      showToast('Failed to archive notification', 'error');
    }
  }, [showToast]);

  const archiveAllNotifications = useCallback(async () => {
    try {
      await notificationService.archiveAllNotifications();
      setNotifications([]);
      showToast('All notifications archived', 'success');
    } catch (error) {
      console.error('Failed to archive all notifications:', error);
      showToast('Failed to archive all notifications', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    fetchNotifications();
    fetchCounts();
  }, [fetchNotifications, fetchCounts]);

  return {
    notifications,
    unreadCount,
    actionRequiredCount,
    isLoading,
    fetchNotifications,
    fetchCounts,
    markAsRead,
    markAllAsRead,
    archiveNotification,
    archiveAllNotifications,
  };
} 