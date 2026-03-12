/**
 * NotifySuite Service Worker - Simple Version
 * 
 * This is a minimal service worker for web push notifications.
 * It uses only standard web APIs and is designed to be antivirus-friendly.
 * 
 * Version: 3.0.0-simple
 * Author: NotifySuite
 * License: MIT
 */

// Simple configuration
let CONFIG = {
  environment: "sandbox",
  projectId: null,
  backendApi: null,
  vapidPublicKey: null,
};

// Simple notification display function
function showNotification(title, options = {}) {
  const notificationOptions = {
    body: options.body || '',
    icon: options.icon || '/favicon.ico',
    badge: options.badge || '/favicon.ico',
    tag: options.tag || 'notifysuite',
    data: options.data || {},
    ...options
  };
  
  return self.registration.showNotification(title, notificationOptions);
}

// Handle push events
self.addEventListener('push', function(event) {
  if (!event.data) return;
  
  try {
    const payload = event.data.json();
    const title = payload.notification?.title || 'New Notification';
    const options = {
      body: payload.notification?.body || '',
      icon: payload.notification?.icon,
      badge: payload.notification?.badge,
      tag: payload.notification?.tag || payload.data?.campaign_id,
      data: payload.data || {}
    };
    
    event.waitUntil(showNotification(title, options));
  } catch (error) {
    console.log('Error processing push notification:', error);
    event.waitUntil(showNotification('New Notification', {
      body: 'You have a new notification',
      data: {}
    }));
  }
});

// Handle notification clicks
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  
  const data = event.notification.data || {};
  const url = data.click_action || data.url || '/';
  
  event.waitUntil(
    clients.openWindow(url)
  );
});

// Handle messages from the main thread
self.addEventListener('message', function(event) {
  const msg = event.data || {};
  
  if (msg.type === 'SET_CONFIG') {
    CONFIG = { ...CONFIG, ...msg.config };
  } else if (msg.type === 'GET_CONFIG') {
    event.source.postMessage({
      type: 'CONFIG_RESPONSE',
      config: CONFIG
    });
  }
});

// Service worker installation
self.addEventListener('install', function(event) {
  console.log('NotifySuite Service Worker installed');
  self.skipWaiting();
});

// Service worker activation
self.addEventListener('activate', function(event) {
  console.log('NotifySuite Service Worker activated');
  event.waitUntil(self.clients.claim());
});

console.log('NotifySuite Service Worker loaded successfully');
