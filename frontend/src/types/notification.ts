export enum NotificationStatus {
  SCHEDULED = 'scheduled',
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed'
}

export enum NotificationChannel {
  PUSH = 'push',
  EMAIL = 'email',
  SMS = 'sms'
}

export interface Notification {
  id: string
  title: string
  message: string
  status: NotificationStatus
  channel: NotificationChannel
  recipient: string
  scheduledFor?: string
  sentAt?: string
  deliveredAt?: string
  createdAt: string
  updatedAt: string
} 