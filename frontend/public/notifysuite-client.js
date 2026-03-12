// ──────────────────────────────────────────────────────────────────────────────
// File: notifysuite-client.js (v2.0, complete)
// ──────────────────────────────────────────────────────────────────────────────
(function () {
  ("use strict");

  // Prevent multiple initializations on the same page
  if (window.NotifySuite && window.NotifySuite.isInitialized) {
    console.log("NotifySuite already initialized.");
    return;
  }

  // Enhanced error handling class
  class NotifySuiteError extends Error {
    constructor(message, code, details = {}) {
      super(message);
      this.name = 'NotifySuiteError';
      this.code = code;
      this.details = details;
      this.timestamp = Date.now();
    }
  }

  // Retry mechanism with exponential backoff
  async function retryOperation(operation, context = 'Unknown', maxRetries = 3) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        console.error(`[NotifySuite] ${context} failed (attempt ${attempt}/${maxRetries}):`, error);
        
        if (attempt < maxRetries) {
          const delay = 1000 * Math.pow(2, attempt - 1); // Exponential backoff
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

  // Safe execution wrapper
  async function safeExecute(fn, context = 'Unknown') {
    try {
      return await fn();
    } catch (error) {
      console.error(`[NotifySuite] Error in ${context}:`, error);
      
      // Send error to analytics if available
      if (window.NotifySuite?.config?.backendApi) {
        fetch(`${window.NotifySuite.config.backendApi}/errors`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            error: error.message,
            stack: error.stack,
            context,
            timestamp: Date.now(),
            userAgent: navigator.userAgent,
            url: window.location.href
          })
        }).catch(() => {}); // Silent fail
      }
      
      throw error;
    }
  }

  // Event system for better communication
  class NotifySuiteEventEmitter {
    constructor() {
      this.events = {};
    }
    
    on(event, callback) {
      if (!this.events[event]) {
        this.events[event] = [];
      }
      this.events[event].push(callback);
    }
    
    emit(event, data) {
      if (this.events[event]) {
        this.events[event].forEach(callback => {
          try {
            callback(data);
          } catch (error) {
            console.error(`[NotifySuite] Event callback error for '${event}':`, error);
          }
        });
      }
    }
    
    off(event, callback) {
      if (this.events[event]) {
        this.events[event] = this.events[event].filter(cb => cb !== callback);
      }
    }
  }

  const NotifySuiteApp = {
    isInitialized: false,
    serviceWorkerRegistered: false,
    eventEmitter: new NotifySuiteEventEmitter(),
    config: {
      backendApi: "https://app.notifysuite.com/api", // Default production backend
      mainHost: `${location.protocol}//${location.host}`,
      serviceWorkerUrl: "/push-worker.js",
      maxRetries: 3,
      retryDelay: 5000,
    },
    state: {
      browserId: null,
    },

    // Event system methods
    on(event, callback) {
      this.eventEmitter.on(event, callback);
    },
    
    emit(event, data) {
      this.eventEmitter.emit(event, data);
    },
    
    off(event, callback) {
      this.eventEmitter.off(event, callback);
    },

    // ──────────────────────────────────
    // 1. INITIALIZATION
    // ──────────────────────────────────
    async init() {
      if (this.isInitialized) return;

      return safeExecute(async () => {
      this.parseScriptTagConfig();
      if (!this.config.projectId) {
          throw new NotifySuiteError(
            "ProjectId is missing in the script tag",
            'MISSING_PROJECT_ID',
            { config: this.config }
          );
      }
      await retryOperation(
        () => this.setupServiceWorker(),
        'Service Worker Setup'
      );
       // Wait for service worker to be ready and get config
      await this.waitForServiceWorkerConfig();
        
      this.state.browserId = this.getBrowserId();

        const remoteConfig = await retryOperation(
          () => this.fetchProjectConfigWithRetries(),
          'Config Fetch'
        );
        
        // Merge remote config; local script config takes precedence for core identifiers
        this.config = { ...this.config, ...remoteConfig };
        window.notifysuiteConfig = this.config; // For easy debugging & toast access

        // Show ribbon if not disabled
        if (this.config.showRibbon !== false) {
          this.createRibbon();
        }

        
        this.setupMessageListener();
        
       
        // Debug: Log final config
        console.log("Final NotifySuite config:", this.config);

        // Initialize push notifications
        if (this.config.deliveryMethod === "fcm" && this.config.firebaseConfig) {
          await retryOperation(
            () => this.loadFirebaseSDK(),
            'Firebase SDK Loading'
          );
          await retryOperation(
            () => this.initFCM(),
            'FCM Initialization'
          );
        } else if (this.config.vapidPublicKey) {
          await retryOperation(
            () => this.initWebPush(),
            'WebPush Initialization'
          );
        } else {
          throw new NotifySuiteError(
            "No valid push delivery method is configured",
            'NO_DELIVERY_METHOD',
            { config: this.config }
          );
        }

        this.isInitialized = true;
        console.log("NotifySuite initialized successfully.");
        
        // Emit initialization event
        this.emit('initialized', { config: this.config });
        
      }, 'NotifySuite Initialization');
    },

    createRibbon() {
          const r = document.createElement("div");
          r.className = "notifysuite-ribbon";
          r.innerHTML =
            'Notifications Powered By <a href="https://notifysuite.com" target="_blank"><b>NotifySuite</b></a>';
          Object.assign(r.style, {
            background: "#000000ad",
            padding: "5px 10px",
            color: "white",
            position: "fixed",
            bottom: "0",
            right: "0",
            zIndex: "999999",
            fontFamily: "monospace",
            fontSize: "10px",
          });
          document.body.appendChild(r);
    },

    parseScriptTagConfig() {
      const script =
        document.currentScript ||
        [...document.getElementsByTagName("script")].pop();
      const url = new URL(script.src, window.location.href);
      this.config.projectId = url.searchParams.get("projectId");
      this.config.environment = url.searchParams.get("env") || "production";
      
      // Get backend API from script params or use default
      const backendApiFromParams = url.searchParams.get("backendApi") || 
                                  url.searchParams.get("api");
      
      if (backendApiFromParams) {
        this.config.backendApi = backendApiFromParams;
        console.log("Backend API set from script params:", this.config.backendApi);
      } else {
        console.log("No backend API in script params, using default:", this.config.backendApi);
      }
    },

    async fetchProjectConfigWithRetries(attempt = 0) {
      try {
        const url = `${this.config.backendApi}/projects/${
          this.config.projectId
        }/config?host=${encodeURIComponent(this.config.mainHost)}`;
        const res = await fetch(url, {
          headers: {
            "Content-Type": "application/json",
            "x-environment": this.config.environment,
          },
        });
        if (!res.ok) throw new Error(`Fetch error ${res.status}`);
        const json = await res.json();
        return json.data || {};
      } catch (error) {
        if (attempt < this.config.maxRetries) {
          await new Promise((resolve) =>
            setTimeout(resolve, this.config.retryDelay)
          );
          return this.fetchProjectConfigWithRetries(attempt + 1);
        }
        throw error;
      }
    },

    // ──────────────────────────────────
    // 2. SERVICE WORKER & PUSH LOGIC
    // ──────────────────────────────────
    async setupServiceWorker() {
      if (!("serviceWorker" in navigator)) {
        throw new Error("Service Workers not supported");
      }
      const swUrl = this.config.serviceWorkerUrl;
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) {
        if (!r.active.scriptURL.includes(swUrl)) {
          await r.unregister();
        }
      }
      let reg = regs.find(r =>
        r.active?.scriptURL.includes(swUrl)
      );
    
      if (reg) {
        // we’ve already installed notifysuite's SW → just check for updates
        await reg.update();
      } else {
        // no NotifySuite SW yet → register it
        reg = await navigator.serviceWorker.register(swUrl, {
          scope: "/",
          updateViaCache: "none"
        });
      }
    
      await navigator.serviceWorker.ready;

      // 1. Try to re‑use an existing registration
      // let reg = await navigator.serviceWorker.getRegistration();
      // if (!reg) {
      //   // No SW yet, do the initial install
      //   reg = await navigator.serviceWorker.register(
      //     this.config.serviceWorkerUrl,
      //     { updateViaCache: "none" }
      //   );
      // } else {
      //   // We already have an SW—just check for updates
      //   await reg.update();
      // }

      // 2. Attach your updatefound handler once (it will only fire if there's a real change)
      reg.addEventListener("updatefound", () => {
        const newSW = reg.installing;
        newSW.addEventListener("statechange", () => {
          if (
            newSW.state === "installed" &&
            navigator.serviceWorker.controller
          ) {
            // A genuine new version is waiting
            this.showServiceWorkerUpdateNotification();
          }
        });
      });

      await navigator.serviceWorker.ready;

      // 3. Send config to the active SW
      if (reg.active) {
        reg.active.postMessage({ type: "SET_CONFIG", config: this.config });
      }

      this.serviceWorkerRegistered = true;
      return reg;
    },

    setupMessageListener() {
      navigator.serviceWorker.addEventListener("message", (event) => {
        const msg = event.data;
        // Listen only for messages intended for the in-page toast
        if (msg && msg.type === "notifysuite-display") {
          this.showInPageToast(msg.payload);
        } else if (msg && msg.type === "CONFIG_RESPONSE" && msg.config) {
          // Update config with service worker config
          this.config = { ...this.config, ...msg.config };
          console.log("Config updated from service worker:", this.config);
        }
      });

      // Track user interactions to prevent service worker updates during active sessions
      const trackInteraction = () => {
        sessionStorage.setItem(
          "notifysuite_last_interaction",
          Date.now().toString()
        );
      };

      // Track various user interactions
      ["click", "keydown", "scroll", "mousemove"].forEach((event) => {
        document.addEventListener(event, trackInteraction, { passive: true });
      });
    },

    async getConfigFromServiceWorker() {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg.active) {
          reg.active.postMessage({ type: "GET_CONFIG" });
        }
      } catch (error) {
        console.warn("Failed to get config from service worker:", error);
      }
    },

    async waitForServiceWorkerConfig() {
      try {
        const reg = await navigator.serviceWorker.ready;
        if (reg.active) {
          console.log("Requesting config from service worker...");
          reg.active.postMessage({ type: "GET_CONFIG" });
          
          // Wait for config response
          return new Promise((resolve) => {
            const timeout = setTimeout(() => {
              console.warn("Service worker config timeout");
              resolve();
            }, 3000);
            
            const messageHandler = (event) => {
              if (event.data && event.data.type === "CONFIG_RESPONSE" && event.data.config) {
                console.log("Received config from service worker:", event.data.config);
                this.config = { ...this.config, ...event.data.config };
                clearTimeout(timeout);
                navigator.serviceWorker.removeEventListener("message", messageHandler);
                resolve();
              }
            };
            
            navigator.serviceWorker.addEventListener("message", messageHandler);
          });
        }
      } catch (error) {
        console.warn("Failed to get config from service worker:", error);
      }
    },

    async initWebPush() {
      const DENY_KEY = "notifysuite-denied";
      if (localStorage.getItem(DENY_KEY)) {
        this.createResubscribeBtn();
        return;
      }

      const hasPermission = await this.requestPermissionWithCustomPrompt();
      if (!hasPermission) return;

      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (existing) {
          console.log("NotifySuite: Already subscribed to Web Push.");
          return;
        }

        // Check if push manager is supported
        if (!reg.pushManager) {
          console.error("NotifySuite: Push manager not supported");
          return;
        }

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: this.urlBase64ToUint8Array(
            this.config.vapidPublicKey
          ),
        });

        await this.sendSubscriptionToServer(sub, "web_push");
      } catch (error) {
        console.error("NotifySuite: Web Push subscription failed:", error);
        // Don't throw the error to prevent initialization failure
      }
    },

    async initFCM() {
      const DENY_KEY = "notifysuite-denied";
      if (localStorage.getItem(DENY_KEY)) {
        this.createResubscribeBtn();
        return;
      }

      const hasPermission = await this.requestPermissionWithCustomPrompt();
      if (!hasPermission) return;

      try {
        if (!window.firebase.apps.length) {
          window.firebase.initializeApp(this.config.firebaseConfig);
        }
        const messaging = window.firebase.messaging();

        // Bind FCM to our specific service worker
        const reg = await navigator.serviceWorker.ready;
        messaging.useServiceWorker(reg);

        const fcmToken = await messaging.getToken({
          vapidKey: this.config.vapidPublicKey,
        });
        if (fcmToken) {
          await this.sendSubscriptionToServer(fcmToken, "fcm");
        }
      } catch (error) {
        console.error("NotifySuite: FCM initialization failed:", error);
        // Don't throw the error to prevent initialization failure
      }
    },

    async sendSubscriptionToServer(subscriptionOrToken, type) {
      const deviceInfo = await this.getDeviceInfo();
      const endpoint =
        type === "fcm" ? "register-token" : "register-subscription";
      const url = `${this.config.backendApi}/projects/${this.config.projectId}/${endpoint}`;

      const payload = {
        token:
          typeof subscriptionOrToken === "string"
            ? subscriptionOrToken
            : JSON.stringify(subscriptionOrToken),
        browserId: this.state.browserId,
        host: this.config.mainHost,
        environment: this.config.environment,
        type: type,
        deviceInfo: deviceInfo,
      };

      await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-environment": this.config.environment,
        },
        body: JSON.stringify(payload),
      });

      console.log(
        `NotifySuite: ${type.toUpperCase()} registration successful.`
      );
    },

    // ──────────────────────────────────
    // 3. UI & PROMPTS
    // ──────────────────────────────────
    async requestPermissionWithCustomPrompt() {
      const DENY_KEY = "notifysuite-denied";
      if (!("Notification" in window)) return false;
      if (Notification.permission === "granted") return true;
      if (Notification.permission === "denied") {
        this.createResubscribeBtn();
        return false;
      }

      return new Promise((resolve) => {
        this.showPermissionPrompt({
          onAllow: async () => {
            const permission = await Notification.requestPermission();
            if (permission === "granted") {
              resolve(true);
            } else {
              localStorage.setItem(DENY_KEY, "1");
              this.createResubscribeBtn();
              resolve(false);
            }
          },
          onDeny: () => {
            localStorage.setItem(DENY_KEY, "1");
            this.createResubscribeBtn();
            resolve(false);
          },
        });
      });
    },

    showPermissionPrompt({
      title = "We’d like to keep you updated",
      message = "You can unsubscribe anytime.",
      position = "top-center",
      onAllow = () => {},
      onDeny = () => {},
    } = {}) {
      if (document.getElementById("ns-toast")) return;

      // inject styles once
      if (!document.getElementById("ns-toast-styles")) {
        const s = document.createElement("style");
        s.id = "ns-toast-styles";
        s.textContent = `
          /* slide‐in animation */
          @keyframes ns-slideDown {
            from { opacity: 0; transform: translate(-50%, -20px) scale(0.98); }
            to   { opacity: 1; transform: translate(-50%, 0) scale(1); }
          }
    
          #ns-toast {
            position: fixed;
            width: 350px;
            background: #ffffff;
            border-bottom: 2px solid #2563eb;
            border-radius: 12px;
            box-shadow: 0 8px 24px rgba(0,0,0,0.15);
            padding: 16px 20px;
            font-family: "Segoe UI", sans-serif;
            color: #333;
            display: flex;
            gap: 14px;
            opacity: 0;
            z-index: 100000;
            transform: translate(-50%, -20px) scale(0.98);
            transition: transform .35s cubic-bezier(0.2, 0, 0, 1),
                        opacity  .25s ease-out;
          }
          #ns-toast.show {
            animation: ns-slideDown .4s forwards;
          }
          #ns-toast .ns-icon { font-size: 28px; margin-top: 2px; }
          #ns-toast .ns-content { flex: 1; }
          #ns-toast .ns-title {
            font-size: 15px; font-weight: 600; margin-bottom: 6px;
          }
          #ns-toast .ns-message {
            font-size: 13px; color: #555; line-height: 1.4;
            margin-bottom: 12px;
          }
          #ns-toast .ns-actions {
            display: flex; gap: 10px; margin-bottom: 10px;
          }
          #ns-toast .ns-btn {
            flex: 1; padding: 8px 0; font-size: 14px;
            border-radius: 6px; border: none; cursor: pointer;
            transition: transform .1s, box-shadow .2s;
          }
          #ns-toast .ns-btn.allow {
            background-image: linear-gradient(90deg, #2563eb, #3b82f6);
            color: #fff; box-shadow: 0 4px 12px rgba(37,99,235,0.4);
          }
          #ns-toast .ns-btn.allow:hover {
            transform: translateY(-2px);
            box-shadow: 0 6px 16px rgba(37,99,235,0.5);
          }
          #ns-toast .ns-btn.deny {
            background: none; color: #555; border: 1px solid #ccc;
          }
          #ns-toast .ns-btn.deny:hover {
            background: rgba(0,0,0,0.03);
          }
          #ns-toast .ns-footer {
            font-size: 11px; color: #888; display: flex;
            justify-content: flex-end; align-items: center; gap: 4px;
          }
          #ns-toast .ns-footer img.ns-logo {
            height: 14px;
          }
        `;
        document.head.appendChild(s);
      }

      // build toast
      const toast = document.createElement("div");
      toast.id = "ns-toast";
      toast.innerHTML = `
        <span class="ns-icon">🔔</span>
        <div class="ns-content">
          <div class="ns-title">${title}</div>
          <div class="ns-message">${message}</div>
          <div class="ns-actions">
            <button class="ns-btn deny" id="ns-deny">Not now</button>
            <button class="ns-btn allow" id="ns-allow">Allow updates</button>
          </div>
          <div class="ns-footer">
            powered by
            <img src="https://daysto.world/daysto-favicon.png" alt="NotifySuite" class="ns-logo">
          </div>
        </div>
      `;

      // Positioning
      let pos = {};
      if (position === "top-center") {
        pos = { top: "20px", left: "50%", transform: "translateX(-50%)" };
      } else if (position === "bottom-right") {
        pos = { bottom: "20px", right: "20px", transform: "none" };
      } else if (position === "bottom-left") {
        pos = { bottom: "20px", left: "20px", transform: "none" };
      }
      Object.assign(toast.style, pos);

      document.body.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add("show"));

      const remove = (cb) => {
        toast.classList.remove("show");
        toast.remove();
        if (cb) cb();
      };

      document.getElementById("ns-allow").onclick = () => remove(onAllow);
      document.getElementById("ns-deny").onclick = () => remove(onDeny);
    },

    createResubscribeBtn() {
      const DENY_KEY = "notifysuite-denied";
      if (document.getElementById("ns-resubscribe-btn")) return;
      if (!document.getElementById("ns-resubscribe-styles")) {
        const style = document.createElement("style");
        style.id = "ns-resubscribe-styles";
        style.textContent = `
          /* Resubscribe button styles */
          #ns-resubscribe-btn {
            position: fixed;
            bottom: 20px;
            right: 20px;
            background: #2563eb;
            color: #fff;
            border: none;
            border-radius: 50%;
            width: 48px;
            height: 48px;
            font-size: 24px;
            cursor: pointer;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            z-index: 100000;
          }
          #ns-resubscribe-btn.hide {
            opacity: 0;
            transform: scale(0.5);
            transition: opacity .3s, transform .3s;
          }
      `;
        document.head.appendChild(style);
      }
      const btn = document.createElement("button");
      btn.id = "ns-resubscribe-btn";
      btn.textContent = "🔔";
      document.body.appendChild(btn);

      btn.addEventListener("click", () => {
        localStorage.removeItem(DENY_KEY);
        btn.classList.add("hide");
        btn.addEventListener("transitionend", () => window.location.reload(), {
          once: true,
        });
      });
    },

    showInPageToast({
      title,
      body,
      link = null,
      notification_id = null,
      imageUrl = null,
      logoUrl = null,
      campaign_id = null,
      subscriber_id = null,
      token_id = null,
      ...opts
    } = {}) {
      const ui = window.notifysuiteConfig?.ui || {};
      const position = ui.placement || opts.position || "bottom-right";
      const background = ui.backgroundColor || opts.background || "#f4fef7";
      const color = ui.textColor || opts.color || "#222";
      const borderColor = ui.borderColor || opts.borderColor || "#ccc";
      const duration = opts.duration || 5000;

      // Extract final link
      const finalLink =
        link || opts.deepLink || opts.click_action || opts.actionUrl;

      // Helper to truncate text
      const safe = (str) => (str.length > 120 ? str.slice(0, 119) + "…" : str);
      const safeTitle = safe(title || ""),
        safeBody = safe(body || "");

      // Container
      let ctr = document.getElementById("notifysuite-toast-container");
      if (!ctr) {
        ctr = document.createElement("div");
        ctr.id = "notifysuite-toast-container";
        ctr.setAttribute("role", "region");
        ctr.setAttribute("aria-label", "Notifications");
        Object.assign(ctr.style, {
          position: "fixed",
          zIndex: 99999,
          pointerEvents: "none",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
          maxWidth: "360px",
          [position.split("-")[0]]: "20px",
          [position.split("-")[1]]: "20px",
          alignItems: position.includes("right") ? "flex-end" : "flex-start",
        });
        document.body.appendChild(ctr);
      }

      // Toast - Enhanced for accessibility
      const toast = document.createElement("div");
      toast.setAttribute("role", "alert");
      toast.setAttribute("aria-live", "polite");
      toast.setAttribute("aria-label", `Notification: ${safeTitle}`);
      toast.setAttribute("tabindex", "0");
      
      Object.assign(toast.style, {
        position: "relative",
        background,
        color,
        padding: "14px 16px",
        border: `1px solid ${borderColor}`,
        borderRadius: "10px",
        boxShadow: "0 3px 12px rgba(0,0,0,0.15)",
        fontFamily: "system-ui, sans-serif",
        fontSize: "14px",
        opacity: 0,
        transform: "translateY(10px)",
        transition: "opacity .3s, transform .3s",
        cursor: "pointer",
        display: "flex",
        gap: "12px",
        pointerEvents: "auto",
        outline: "none", // Will be handled by focus styles
      });

      // Add keyboard navigation
      toast.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleNotificationClick();
        } else if (e.key === "Escape") {
          e.preventDefault();
          handleNotificationClose();
        }
      });

      // Focus management
      toast.addEventListener("focus", () => {
        toast.style.outline = "2px solid #2563eb";
        toast.style.outlineOffset = "2px";
      });

      toast.addEventListener("blur", () => {
        toast.style.outline = "none";
      });

      // Click and close handlers
      const handleNotificationClick = () => {
        if (campaign_id) {
          this.sendSubscriptionToServer(
            {
              event: "clicked",
              timestamp: Date.now(),
              notification_id,
              link: finalLink,
            },
            "track"
          );
        }
        if (finalLink) window.open(finalLink, "_blank");
        this.emit('notification-clicked', { 
          title: safeTitle, 
          body: safeBody, 
          link: finalLink,
          campaign_id,
          notification_id 
        });
        toast.remove();
      };

      const handleNotificationClose = () => {
        if (campaign_id) {
          this.sendSubscriptionToServer(
            {
              event: "closed",
              timestamp: Date.now(),
              notification_id,
              link: finalLink,
            },
            "track"
          );
        }
        this.emit('notification-closed', { 
          title: safeTitle, 
          body: safeBody,
          campaign_id,
          notification_id 
        });
        toast.remove();
      };

      // Close button - Enhanced for accessibility
      const closeBtn = document.createElement("button");
      closeBtn.innerHTML = "&times;";
      closeBtn.setAttribute("aria-label", "Close notification");
      closeBtn.setAttribute("title", "Close notification");
      Object.assign(closeBtn.style, {
        position: "absolute",
        top: "4px",
        right: "8px",
        background: "transparent",
        border: "none",
        fontSize: "16px",
        color,
        cursor: "pointer",
        padding: "4px",
        borderRadius: "4px",
        minWidth: "24px",
        minHeight: "24px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      });
      
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        handleNotificationClose();
      });
      
      closeBtn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          e.stopPropagation();
          handleNotificationClose();
        }
      });
      
      toast.appendChild(closeBtn);

      // Avatar / logo
      const avatar = document.createElement("div");
      Object.assign(avatar.style, {
        width: "40px",
        height: "40px",
        borderRadius: "50%",
        background: color,
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: "bold",
        fontSize: "16px",
        flexShrink: 0,
      });
      if (logoUrl || ui.defaultIconUrl) {
        const img = document.createElement("img");
        img.src = logoUrl || ui.defaultIconUrl;
        img.alt = "";
        Object.assign(img.style, {
          width: "100%",
          height: "100%",
          objectFit: "cover",
          borderRadius: "50%",
        });
        avatar.appendChild(img);
      } else {
        avatar.textContent = (safeTitle.slice(0, 2) || "NS").toUpperCase();
      }
      toast.appendChild(avatar);

      // Content
      const content = document.createElement("div");
      content.style.flex = "1";
      const titleEl = document.createElement("div");
      titleEl.textContent = safeTitle;
      Object.assign(titleEl.style, { fontWeight: "bold", marginBottom: "8px" });
      content.appendChild(titleEl);

      if (imageUrl) {
        const img = document.createElement("img");
        img.src = imageUrl;
        img.alt = "";
        Object.assign(img.style, {
          width: "100%",
          maxHeight: "120px",
          objectFit: "cover",
          borderRadius: "8px",
          marginBottom: "8px",
        });
        content.appendChild(img);
      } else {
        const bodyEl = document.createElement("div");
        bodyEl.textContent = safeBody;
        content.appendChild(bodyEl);
      }
      toast.appendChild(content);

      // Click handler
      toast.addEventListener("click", handleNotificationClick);

      ctr.appendChild(toast);
      requestAnimationFrame(() => {
        toast.style.opacity = "1";
        toast.style.transform = "translateY(0)";
      });
      
      // Auto-remove after duration
      setTimeout(() => {
        if (toast.parentNode) {
          handleNotificationClose();
        }
      }, duration);

      // Emit notification displayed event
      this.emit('notification-displayed', { 
        title: safeTitle, 
        body: safeBody,
        campaign_id,
        notification_id 
      });
    },

    // Cleanup method for page unload
    cleanup() {
      // Remove all toasts
      const container = document.getElementById("notifysuite-toast-container");
      if (container) {
        container.remove();
      }
      
      // Remove ribbon
      const ribbon = document.querySelector(".notifysuite-ribbon");
      if (ribbon) {
        ribbon.remove();
      }
      
      // Remove resubscribe button
      const resubscribeBtn = document.getElementById("ns-resubscribe-btn");
      if (resubscribeBtn) {
        resubscribeBtn.remove();
      }
      
      // Clear event listeners
      this.eventEmitter.events = {};
      
      this.emit('cleanup');
    },

    // ──────────────────────────────────
    // 4. UTILITIES
    // ──────────────────────────────────
    getBrowserId() {
      const BROWSER_ID_KEY = "notifysuite_browser_id";
      let id = localStorage.getItem(BROWSER_ID_KEY);
      if (!id) {
        id = "anon_" + crypto.randomUUID();
        localStorage.setItem(BROWSER_ID_KEY, id);
      }
      return id;
    },

    async getDeviceInfo() {
      const ua = navigator.userAgent;

      function parseUserAgent(ua) {
        const browser = {
          name: "Unknown",
          version: "Unknown",
          platform: "Unknown",
        };
        const os = { name: "Unknown", version: "Unknown" };

        // Browser detection
        if (/firefox|fxios/i.test(ua)) {
          browser.name = "Firefox";
          browser.version =
            (ua.match(/firefox\/([\d.]+)/i) || [])[1] || "Unknown";
        } else if (/edg/i.test(ua)) {
          browser.name = "Edge";
          browser.version =
            (ua.match(/edg(e|a|ios)?\/([\d.]+)/i) || [])[2] || "Unknown";
        } else if (/chrome|crios/i.test(ua)) {
          browser.name = "Chrome";
          browser.version =
            (ua.match(/chrome\/([\d.]+)/i) || [])[1] || "Unknown";
        } else if (/safari/i.test(ua)) {
          browser.name = "Safari";
          browser.version =
            (ua.match(/version\/([\d.]+)/i) || [])[1] || "Unknown";
        } else if (/opr\//i.test(ua)) {
          browser.name = "Opera";
          browser.version = (ua.match(/opr\/([\d.]+)/i) || [])[1] || "Unknown";
        }

        // OS detection
        if (/windows nt/i.test(ua)) {
          os.name = "Windows";
          os.version = (ua.match(/windows nt ([\d.]+)/i) || [])[1] || "Unknown";
        } else if (/android/i.test(ua)) {
          os.name = "Android";
          os.version = (ua.match(/android ([\d.]+)/i) || [])[1] || "Unknown";
        } else if (/iphone|ipad|ipod/i.test(ua)) {
          os.name = "iOS";
          os.version =
            (ua.match(/os ([\d_]+)/i) || [])[1]?.replace(/_/g, ".") ||
            "Unknown";
        } else if (/mac os x/i.test(ua)) {
          os.name = "macOS";
          os.version =
            (ua.match(/mac os x ([\d_]+)/i) || [])[1]?.replace(/_/g, ".") ||
            "Unknown";
        } else if (/linux/i.test(ua)) {
          os.name = "Linux";
          os.version = "Unknown";
        }

        browser.platform = navigator.platform || "Unknown";
        return { browser, os };
      }

      function getDeviceType() {
        const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        const isTablet = /iPad|Tablet/i.test(ua);
        return { isMobile, isTablet, isDesktop: !isMobile && !isTablet };
      }

      function getScreenInfo() {
        return {
          width: window.screen.width,
          height: window.screen.height,
          devicePixelRatio: window.devicePixelRatio,
        };
      }

      function getConnectionInfo() {
        const c =
          navigator.connection ||
          navigator.mozConnection ||
          navigator.webkitConnection;
        return c
          ? {
              effectiveType: c.effectiveType,
              downlink: c.downlink,
              rtt: c.rtt,
              saveData: c.saveData,
            }
          : {};
      }

      function getTimeInfo() {
        return {
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          locale: navigator.language,
        };
      }

      function getAdditionalCapabilities() {
        return {
          touchSupport:
            "ontouchstart" in window || navigator.maxTouchPoints > 0,
          webpSupport: (() => {
            try {
              const canvas = document.createElement("canvas");
              return (
                canvas.toDataURL("image/webp").indexOf("data:image/webp") === 0
              );
            } catch {
              return false;
            }
          })(),
          serviceWorker: "serviceWorker" in navigator,
          pushManager: "PushManager" in window,
        };
      }

      async function getGeoInfo() {
        try {
          const resp = await fetch("https://ipapi.co/json/");
          if (!resp.ok) throw new Error("Failed to fetch geo");
          const data = await resp.json();
          return {
            country: data.country_name || null,
            countryCode: data.country || null,
            region: data.region || null,
            city: data.city || null,
            timezone: data.timezone || null,
            org: data.org || null,
            ip: data.ip || null,
          };
        } catch {
          return null;
        }
      }

      const { browser, os } = parseUserAgent(ua);
      const deviceType = getDeviceType();
      const screen = getScreenInfo();
      const connection = getConnectionInfo();
      const time = getTimeInfo();
      const additional = getAdditionalCapabilities();
      const geo = await getGeoInfo();

      return {
        browser,
        os,
        deviceType,
        screen,
        connection,
        time,
        additional,
        geo,
        userAgent: ua,
      };
    },

    async loadFirebaseSDK() {
      const FIREBASE_VERSION = "10.7.1"; // Latest stable version
      
      if (!window.firebase) {
        await this.loadScript(
          `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-app-compat.js`
        );
      }
      if (!window.firebase.messaging) {
        await this.loadScript(
          `https://www.gstatic.com/firebasejs/${FIREBASE_VERSION}/firebase-messaging-compat.js`
        );
      }
    },

    loadScript(src) {
      return new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      });
    },

    urlBase64ToUint8Array(base64String) {
      const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
      const base64 = (base64String + padding)
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      const rawData = window.atob(base64);
      const output = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; ++i) {
        output[i] = rawData.charCodeAt(i);
      }
      return output;
    },

    showServiceWorkerUpdateNotification() {
      // Show a simple toast notification about the update
      this.showInPageToast({
        title: "Update Available",
        body: "A new version is available. Click to refresh the page.",
        duration: 10000, // Show for 10 seconds
        position: "top-center",
        background: "#2563eb",
        color: "#ffffff",
        borderColor: "#1d4ed8",
        link: window.location.href, // Refresh the page when clicked
      });
    },
  };

  // ──────────────────────────────────
  // 5. PUBLIC API & INITIALIZATION
  // ──────────────────────────────────
  window.NotifySuite = {
    // Core methods
    init: NotifySuiteApp.init.bind(NotifySuiteApp),
    cleanup: NotifySuiteApp.cleanup.bind(NotifySuiteApp),
    
    // Event system
    on: NotifySuiteApp.on.bind(NotifySuiteApp),
    off: NotifySuiteApp.off.bind(NotifySuiteApp),
    emit: NotifySuiteApp.emit.bind(NotifySuiteApp),
    
    // State
    isInitialized: () => NotifySuiteApp.isInitialized,
    config: () => NotifySuiteApp.config,
    
    // Utility methods
    track: (eventName, data) => {
      console.log(`Tracking event '${eventName}' with data:`, data);
      NotifySuiteApp.emit('track', { eventName, data });
      
      // Send to backend if available
      if (NotifySuiteApp.config?.backendApi && NotifySuiteApp.config?.projectId) {
        fetch(`${NotifySuiteApp.config.backendApi}/projects/${NotifySuiteApp.config.projectId}/track`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ eventName, data, timestamp: Date.now() })
        }).catch(() => {}); // Silent fail
      }
    },
    
    // Notification methods
    showNotification: (notification) => {
      NotifySuiteApp.showInPageToast(notification);
    },
    
    // Subscription methods
    subscribe: async () => {
      if (NotifySuiteApp.config.deliveryMethod === "fcm" && NotifySuiteApp.config.firebaseConfig) {
        return await NotifySuiteApp.initFCM();
      } else if (NotifySuiteApp.config.vapidPublicKey) {
        return await NotifySuiteApp.initWebPush();
      }
      throw new NotifySuiteError("No valid delivery method configured", 'NO_DELIVERY_METHOD');
    },
    
    unsubscribe: async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
          NotifySuiteApp.emit('unsubscribed');
          return true;
        }
        return false;
      } catch (error) {
        console.error('Unsubscribe failed:', error);
        return false;
      }
    },
    
    // Permission methods
    getPermissionState: async () => {
      if (!('Notification' in window)) return 'unsupported';
      return Notification.permission;
    },
    
    requestPermission: async () => {
      if (!('Notification' in window)) return 'unsupported';
      return await Notification.requestPermission();
    },
    
    // Debug methods
    getDebugInfo: () => ({
      isInitialized: NotifySuiteApp.isInitialized,
      config: NotifySuiteApp.config,
      browserId: NotifySuiteApp.state.browserId,
      serviceWorkerRegistered: NotifySuiteApp.serviceWorkerRegistered,
      permission: Notification.permission,
      userAgent: navigator.userAgent,
      timestamp: Date.now()
    }),
    
    // Error handling
    NotifySuiteError: NotifySuiteError
  };

  // Auto-initialize the application
  NotifySuiteApp.init();

  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    NotifySuiteApp.cleanup();
  });

  // Cleanup on page hide (mobile)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      // Optional: pause some operations when page is hidden
      NotifySuiteApp.emit('page-hidden');
    } else {
      NotifySuiteApp.emit('page-visible');
    }
  });
})();
