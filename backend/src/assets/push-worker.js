/**
 * Push Notification Service Worker (custom v1.0)
 * Enhanced with offline queuing, notification grouping, and improved error handling
 */

const FIREBASE_VERSION = "10.7.1";
try {
  importScripts(
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app-compat.js`,
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-messaging-compat.js`
  );
} catch (error) {
  console.error('[SW] Failed to load Firebase scripts:', error);
  // Fallback: continue without Firebase if CDN is blocked
}


// Load Firebase SDK for push notifications
try {
  importScripts(
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app-compat.js`,
    `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-messaging-compat.js`
  );
} catch (error) {
  console.log('Firebase SDK not available, using web push only');
}

// Service worker configuration
const SW_VERSION = "3.0.0";
const NOTIFICATION_COOLDOWN = 2000; // Prevent notification spam
const MAX_OFFLINE_QUEUE_SIZE = 50; // Store notifications when offline
const RETRY_ATTEMPTS = 3; // Retry failed operations
const RETRY_DELAY = 1000; // Delay between retries

// Configuration object - populated by the server
let CONFIG = {
  environment: "sandbox",
  projectId: null,
  backendApi: null,
  deliveryMethod: "webpush", // "fcm" or "webpush"
  firebaseConfig: null, // Firebase configuration for FCM
  vapidPublicKey: null, // VAPID key for web push
};

// Custom error class for better error handling
class NotifySuiteError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = 'NotifySuiteError';
    this.code = code;
    this.details = details;
    this.timestamp = Date.now();
  }
}

// Offline notification queue management
class NotificationQueue {
  constructor() {
    this.queue = [];
    this.maxSize = MAX_OFFLINE_QUEUE_SIZE;
  }

  async add(notification) {
    if (isOnline) {
      await this.processNotification(notification);
    } else {
      this.queue.push({
        ...notification,
        queuedAt: Date.now()
      });
      
      if (this.queue.length > this.maxSize) {
        this.queue.shift(); // Remove oldest
      }
      
      console.log(`[SW] Queued notification offline. Queue size: ${this.queue.length}`);
    }
  }

  async processNotification(notification) {
    try {
      await showSystemNotification(notification.title, notification.options);
      
      // Track notification display
      if (notification.data?.campaign_id) {
        await trackCampaignEvent(notification.data.campaign_id, {
          event: "displayed",
          timestamp: Date.now(),
          notification_id: notification.data.notification_id,
          subscriberId: notification.data.subscriber_id,
          tokenId: notification.data.token_id,
        });
      }
    } catch (error) {
      console.error('[SW] Failed to process notification:', error);
      throw error;
    }
  }

  async processQueue() {
    if (!isOnline || this.queue.length === 0) return;
    
    console.log(`[SW] Processing ${this.queue.length} queued notifications`);
    
    while (this.queue.length > 0) {
      const notification = this.queue.shift();
      try {
        await this.processNotification(notification);
      } catch (error) {
        console.error('[SW] Failed to process queued notification:', error);
        // Re-queue if processing failed
        this.queue.unshift(notification);
        break;
      }
    }
  }

  getQueueSize() {
    return this.queue.length;
  }

  clear() {
    this.queue = [];
  }
}

let messaging,
  firebaseReady = false,
  lastNotificationTime = 0,
  notificationQueue = new NotificationQueue(),
  isOnline = true;

  
// Enhanced retry mechanism with exponential backoff
async function retryOperation(operation, context = 'Unknown', maxRetries = RETRY_ATTEMPTS) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      console.error(`[SW] ${context} failed (attempt ${attempt}/${maxRetries}):`, error);
      
      if (attempt < maxRetries) {
        const delay = RETRY_DELAY * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw new NotifySuiteError(
    `${context} failed after ${maxRetries} attempts`,
    'MAX_RETRIES_EXCEEDED',
    { originalError: lastError, attempts: maxRetries }
  );
}

// ---- Service Worker Lifecycle ----
self.addEventListener("install", () => {
  console.log("[SW] Installed, waiting for activation");
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    Promise.all([
      clients.claim(),
      // Process any queued notifications on activation
      notificationQueue.processQueue()
    ])
  );
});

// Online/offline detection
self.addEventListener("online", () => {
  isOnline = true;
  console.log("[SW] Back online, processing queued notifications");
  notificationQueue.processQueue();
});

self.addEventListener("offline", () => {
  isOnline = false;
  console.log("[SW] Gone offline, notifications will be queued");
});

// ---- Message Handler (for config + AMP-like commands) ----
self.addEventListener("message", async (event) => {
  const msg = event.data || {};
  if (msg.type === "SET_CONFIG") {
    CONFIG = { ...CONFIG, ...msg.config };
    if (
      CONFIG.deliveryMethod === "fcm" &&
      CONFIG.firebaseConfig &&
      !firebaseReady
    ) {
      try {
        firebase.initializeApp(CONFIG.firebaseConfig);
        messaging = firebase.messaging();
        messaging.onBackgroundMessage(_handleFCMMessage);
        firebaseReady = true;
      } catch (error) {
        console.error("[SW] Firebase initialization failed:", error);
      }
    }
  } else if (msg.type === "GET_CONFIG") {
    // Send config back to client
    event.source.postMessage({
      type: "CONFIG_RESPONSE",
      config: CONFIG
    });
  } else if (msg.type === "SKIP_WAITING") {
    console.log("[SW] Skipping waiting as requested");
    self.skipWaiting();
  } else if (msg.type === "AMP_SUBSCRIBE") {
    await subscribePushManager(msg.url);
  } else if (msg.type === "AMP_UNSUBSCRIBE") {
    await unsubscribePushManager();
  } else if (msg.type === "AMP_SUBSCRIPTION_STATE") {
    const state = await getSubscriptionState();
    broadcastToClients({ type: "AMP_SUBSCRIPTION_STATE", payload: state });
  }
});

// ---- Push Event (FCM & WebPush) ----
self.addEventListener("push", (event) => {
  if (!event.data) return;

  event.waitUntil(
    retryOperation(async () => {
      let payload;
      try {
        payload = event.data.json();
      } catch (error) {
        const txt = await event.data.text();
        payload = {
          notification: { title: "New Notification", body: txt },
          data: {},
        };
      }

      // Auto-update if SW version in payload differs
      if (payload?.swVersion && payload.swVersion !== SW_VERSION) {
        console.log("[SW] New version detected, updating...");
        self.registration.update();
        return;
      }

      const now = Date.now();
      if (now - lastNotificationTime < NOTIFICATION_COOLDOWN) {
        console.log("[SW] Notification cooldown active, skipping");
        return;
      }
      lastNotificationTime = now;

      // Broadcast to open clients (for in-app toasts)
      await broadcastToClients({
        type: "notifysuite-display",
        payload: {
          title: payload.notification?.title,
          body: payload.notification?.body,
          ...payload.data,
        },
      });

      // Prepare notification with grouping and enhanced features
      const notificationData = {
        title: payload.notification?.title,
        options: {
        body: payload.notification?.body,
          icon: payload.notification?.icon || '/favicon.ico',
          badge: payload.notification?.badge || '/favicon.ico',
        image: payload.notification?.image,
        requireInteraction: payload.notification?.requireInteraction || false,
          silent: payload.notification?.silent || false,
          tag: payload.notification?.tag || payload.data?.campaign_id || 'notifysuite-default',
          group: payload.notification?.group || 'notifysuite-group',
          actions: payload.notification?.actions || [],
        data: {
          ...payload.data,
          actions: payload.notification?.actions || [],
            click_action: payload.data?.deepLink || payload.notification?.click_action,
            timestamp: now,
            swVersion: SW_VERSION
          },
        }
      };

      // Add sound support if specified
      if (payload.notification?.sound) {
        notificationData.options.silent = false;
        // Note: Sound is handled by the browser, we just ensure silent is false
      }

      // Queue or process notification
      await notificationQueue.add(notificationData);

    }, 'Push Event Processing')
  );
});

// ---- Notification Click ----
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  // Handle multi-actions
  let target = data.click_action || "/";
  let apiUrl = data.api_url;
  if (event.action && data.actions && data.actions[event.action]) {
    const action = data.actions[event.action];
    target = action.click_action || target;
    apiUrl = action.api_url || apiUrl;
  }

  // Track click
  if (data.campaign_id) {
    trackCampaignEvent(data.campaign_id, {
      event: "clicked",
      timestamp: Date.now(),
      notification_id: data.notification_id,
      subscriberId: data.subscriber_id,
      tokenId: data.token_id,
    });
  }

  // Open target window
  event.waitUntil(
    (async () => {
      const clientList = await clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const c of clientList) {
        if (c.url === target && "focus" in c) return c.focus();
      }
      if (clients.openWindow) return clients.openWindow(target);
    })()
  );

  // Optional: Call action API
  if (apiUrl) fetch(apiUrl).catch(() => {});
});

// ---- Notification Close ----
self.addEventListener("notificationclose", (event) => {
  const data = event.notification.data || {};
  if (data.campaign_id) {
    trackCampaignEvent(data.campaign_id, {
      event: "closed",
      timestamp: Date.now(),
      notification_id: data.notification_id,
      subscriberId: data.subscriber_id,
      tokenId: data.token_id,
    });
  }
});

// ---- Show Notification ----
async function showSystemNotification(title, options) {
  return self.registration.showNotification(
    title || "New Notification",
    options
  );
}

// ---- Broadcast Message to All Clients ----
async function broadcastToClients(message) {
  const allClients = await clients.matchAll({ includeUncontrolled: true });
  allClients.forEach((c) => c.postMessage(message));
}

// ---- Track Campaign Events ----
async function trackCampaignEvent(campaignId, payload) {
  if (!CONFIG.projectId || !campaignId) return;
  
  // Input validation and sanitization
  const sanitizedCampaignId = String(campaignId).replace(/[^a-zA-Z0-9-_]/g, '');
  const sanitizedProjectId = String(CONFIG.projectId).replace(/[^a-zA-Z0-9-_]/g, '');
  
  if (!sanitizedCampaignId || !sanitizedProjectId) {
    console.warn('[SW] Invalid campaign or project ID, skipping tracking');
    return;
  }
  
  const url = `${CONFIG.backendApi}/projects/${sanitizedProjectId}/campaigns/${sanitizedCampaignId}/track`;
  
  return retryOperation(async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-environment": CONFIG.environment,
      },
      body: JSON.stringify({
        ...payload,
        timestamp: payload.timestamp || Date.now(),
        swVersion: SW_VERSION
      }),
    });

    if (!response.ok) {
      throw new NotifySuiteError(
        `Campaign tracking failed: ${response.status} ${response.statusText}`,
        'TRACKING_ERROR',
        { campaignId: sanitizedCampaignId, status: response.status, statusText: response.statusText }
      );
    }

    return response;
  }, `Campaign Tracking (${sanitizedCampaignId})`);
}

// ---- IndexedDB Helpers (for token caching) ----
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("notifysuiteDB", 1);
    request.onupgradeneeded = (e) => {
      const db = e.target.result;
      db.createObjectStore("tokens", { keyPath: "id" });
    };
    request.onsuccess = (e) => resolve(e.target.result);
    request.onerror = (e) => reject(e.target.error);
  });
}
async function writeData(key, value) {
  const db = await openDatabase();
  const tx = db.transaction("tokens", "readwrite");
  tx.objectStore("tokens").put({ id: key, data: value });
  return new Promise((res, rej) => {
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function readData(key) {
  const db = await openDatabase();
  const tx = db.transaction("tokens", "readonly");
  const req = tx.objectStore("tokens").get(key);
  return new Promise((res, rej) => {
    req.onsuccess = () => res(req.result ? req.result.data : null);
    req.onerror = () => rej(req.error);
  });
}

// ---- Subscription Helpers (for AMP-like support) ----
async function subscribePushManager(url) {
  const sub = await self.registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: CONFIG.vapidPublicKey,
  });

  const newSubscription = sub.toJSON();
  const messagingToken = firebaseReady
    ? await messaging.getToken({ serviceWorkerRegistration: self.registration })
    : null;

  if ((await readData("notification_token")) !== messagingToken) {
    await fetch(`${CONFIG.backendApi}/api/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        domain: new URL(url).hostname,
        token: messagingToken,
        url,
        endpoint: newSubscription.endpoint,
        auth: newSubscription.keys.auth,
        p256dh: newSubscription.keys.p256dh,
      }),
    });
    await writeData("notification_token", messagingToken);
  }
}

async function unsubscribePushManager() {
  const sub = await self.registration.pushManager.getSubscription();
  if (sub) await sub.unsubscribe();
}

async function getSubscriptionState() {
  const sub = await self.registration.pushManager.getSubscription();
  if (!sub) return false;
  const state = await self.registration.pushManager.permissionState(
    sub.options
  );
  return state === "granted";
}
