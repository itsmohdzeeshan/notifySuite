import React, { useState, useCallback, useEffect } from "react";
import { installationService, InstallationProgress } from '../services/installation.service';
import { useParams, useNavigate } from 'react-router-dom';
import { TextField, Button, Tooltip } from '@mui/material';
import { projectService } from '../services/project.service';
import { useProject } from "../contexts/ProjectContext";
import { InformationCircleIcon } from '@heroicons/react/24/outline';
import { useToast } from '../contexts/ToastContext';
import { TourTrigger } from '../components/Tour';
import { onboardingTourSteps } from '../tours/onboardingTour';

// const handleDownloadWorker = async (projectId:string) => {
//   try {
//     const workerContent = await installationService.getServiceWorkerFile(projectId!);
//     const blob = new Blob([workerContent], { type: 'application/javascript' });
//     const url = window.URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = 'notifysuite-worker.js';
//     document.body.appendChild(a);
//     a.click();
//     window.URL.revokeObjectURL(url);
//     document.body.removeChild(a);
//   } catch (error) {
//     console.error('Failed to download service worker:', error);
//     toast.error('Failed to download service worker file. Please try again.');
//   }
// };

type StepKey = "script" | "serviceWorker" | "domain";

interface Step {
  title: string;
  description: string;
  verifyKey: StepKey | null;
  content: (notify: (msg: string) => void) => React.ReactNode;
}

interface DomainConfig {
  domain: string;
  installationProgress: {
    script: { verified: boolean; lastVerifiedAt: string | null };
    serviceWorker: { verified: boolean; lastVerifiedAt: string | null };
    currentStep: number;
    completedSteps: string[];
  };
}

function Tabs({ getScriptTag }: { getScriptTag: () => string }) {
  const [tab, setTab] = useState<'html' | 'wordpress' | 'shopify'>('html');
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {['html', 'wordpress', 'shopify'].map((t) => (
          <button
            key={t}
            style={{
              background: tab === t ? '#fff' : '#e0e7ef',
              color: tab === t ? '#2d7ff9' : '#7a8ca3',
              fontWeight: tab === t ? 700 : 400,
              border: 'none',
              borderRadius: '6px 6px 0 0',
              padding: '7px 18px',
              cursor: 'pointer',
            }}
            onClick={() => setTab(t as any)}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>
      <div style={{ background: '#fff', border: '1px solid #e0e7ef', borderRadius: 8, padding: 16 }}>
        {tab === 'html' && (
          <div>
            <p>Add the script tag to your HTML file's head section:</p>
            <div style={{ background: '#f0f0f0', padding: 12, borderRadius: 6, marginTop: 8, fontFamily: 'monospace', fontSize: 14 }}>
              &lt;!DOCTYPE html&gt;<br />
              &lt;html&gt;<br />
              &lt;head&gt;<br />
              &nbsp;&nbsp;<span style={{ color: 'green' }}>// Add the script here</span><br />
              &nbsp;&nbsp;{getScriptTag()}<br />
              &nbsp;&nbsp;// Your other head content...<br />
              &lt;/head&gt;
            </div>
          </div>
        )}
        {tab === 'wordpress' && (
          <div>
            <p>For WordPress sites:</p>
            <ol style={{ marginLeft: 20 }}>
              <li>Go to your WordPress dashboard</li>
              <li>Navigate to Appearance &gt; Theme Editor</li>
              <li>Select your theme's header.php file</li>
              <li>Add the script code just before the closing &lt;/head&gt; tag</li>
              <li>Click "Update File" to save changes</li>
            </ol>
          </div>
        )}
        {tab === 'shopify' && (
          <div>
            <p>For Shopify stores:</p>
            <ol style={{ marginLeft: 20 }}>
              <li>Go to your Shopify admin</li>
              <li>Click on "Online Store" &gt; "Themes"</li>
              <li>Click "Actions" &gt; "Edit code"</li>
              <li>Open the theme.liquid file</li>
              <li>Add the script code just before the closing &lt;/head&gt; tag</li>
              <li>Click "Save" to apply changes</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}

const defaultInstallationProgress: InstallationProgress = {
  script: { verified: false, lastVerifiedAt: null },
  serviceWorker: { verified: false, lastVerifiedAt: null },
  currentStep: 0,
  completedSteps: [],
};

const NotificationOnboardingPage: React.FC = () => {
  const { projectId, environment } = useProject();
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [domain, setDomain] = useState('');
  const [originalDomain, setOriginalDomain] = useState('');
  const [installationProgress, setInstallationProgress] = useState<InstallationProgress>(defaultInstallationProgress);
  const [domainError, setDomainError] = useState<string | null>(null);
  const [cdnUrl, setCdnUrl] = useState<string | null>(null);
  const [siteUrl, setSiteUrl] = useState<string | null>(null);
  const [showFirebaseConfig, setShowFirebaseConfig] = useState(true);
  const [showWebPushConfig, setShowWebPushConfig] = useState(true);
  const [firebaseConfig, setFirebaseConfig] = useState({
    email: '',
    apiKey: '',
    projectId: '',
    messagingSenderId: '',
    appId: '',
    clientEmail: '',
    publicKey: '',
    privateKey: '',
    serviceAccountJson: '',
  });
  const [webPushConfig, setWebPushConfig] = useState({
    enabled: true,
    vapidPublicKey: '',
    vapidPrivateKey: '',
    hasPrivateKey: false,
  });
  const [showPrivateKey, setShowPrivateKey] = useState(false);
  const [showWebPushPrivateKey, setShowWebPushPrivateKey] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isGeneratingKeys, setIsGeneratingKeys] = useState(false);
  const [tempPrivateKey, setTempPrivateKey] = useState<string>('');
  const [isLoadingPrivateKey, setIsLoadingPrivateKey] = useState(false);
  const { showToast } = useToast();

  // Generate dynamic script tag
  const getScriptTag = () => {
    return `<script src="${cdnUrl}?env=${environment}&projectId=${projectId}"></script>`;
  };

  // Generate dynamic service worker code
  const getServiceWorkerCode = () => {
    return `// Register service worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/push-worker.js);
  });
}`;
  };

  const validateDomainProtocol = (domain: string) => {
    try {
      // Allow plain 'localhost' or 'localhost:port'
      if (/^localhost(:\d+)?$/.test(domain.trim())) {
        return null;
      }
      // Add protocol if missing for URL parsing
      const url = new URL(domain);
      // Allow localhost with protocol
      if (url.hostname === 'localhost') {
        return null;
      }
      if (environment === 'production' && url.protocol !== 'https:') {
        return 'Production domains must use HTTPS (except localhost).';
      }
      if (environment === 'sandbox' && url.protocol !== 'http:' && url.protocol !== 'https:') {
        return 'Sandbox domains must use HTTP or HTTPS.';
      }
      return null;
    } catch {
      return 'Invalid domain format.';
    }
  };

  const handleSaveDomain = async () => {
    const error = validateDomainProtocol(domain);
    setDomainError(error);
    if (error) return false;
    
    // Web-Push is auto-configured, no validation needed
    
    await projectService.updateDomainConfig(projectId!, {
      [environment]: {
        domain,
        installationProgress: defaultInstallationProgress
      }
    });
    showToast('Domain saved successfully!', 'success');
    await loadInstallationProgress();
    return true;
  };

  const steps: Step[] = [
    {
      title: "Configure Domain",
      description: `Add domain for ${environment} environment`,
      verifyKey: "domain" as StepKey,
      content: (notify: (msg: string) => void) => (
        <>
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <TextField
                  label={`${environment.charAt(0).toUpperCase() + environment.slice(1)} Domain`}
                  placeholder={`e.g. ${environment === 'sandbox' ? 'dev.example.com' : 'example.com'}`}
                  value={domain}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setDomain(e.target.value);
                    setDomainError(null);
                  }}
                  fullWidth
                  helperText={domainError || `Enter your ${environment} domain`}
                  error={!!domainError}
                />
              </div>
              <Button
                variant="contained"
                disabled={!domain || !webPushConfig.enabled || !webPushConfig.vapidPublicKey}
                onClick={async () => {
                  if (domain !== originalDomain) {
                    const success = await handleSaveDomain();
                    if (!success) return;
                    setOriginalDomain(domain);
                  }
                  handleNext();
                }}
              >
                Save & Proceed
              </Button>
            </div>
          </div>
          
          {/* Web-Push Configuration - Read-only display */}
          <div style={{ 
            marginBottom: 24, 
            padding: 16, 
            background: '#f8fafc', 
            borderRadius: 8, 
            border: '1px solid #e2e8f0'
          }}>
            <h3 style={{ margin: '0 0 16px 0', color: '#374151', fontWeight: 600, fontSize: 16 }}>Web-Push Configuration</h3>
            
            <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4, fontWeight: 500 }}>
                  VAPID Public Key
                </label>
                <input
                  type="text"
                  value={webPushConfig.vapidPublicKey || 'Loading...'}
                  disabled
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #d1d5db',
                    borderRadius: 6,
                    background: '#f9fafb',
                    color: '#6b7280',
                    fontSize: 12,
                    fontFamily: 'monospace',
                    cursor: 'not-allowed'
                  }}
                />
              </div>
              
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', fontSize: 12, color: '#6b7280', marginBottom: 4, fontWeight: 500 }}>
                  VAPID Private Key
                </label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type={showWebPushPrivateKey ? "text" : "password"}
                    value={webPushConfig.vapidPrivateKey || (webPushConfig.hasPrivateKey ? '••••••••••••••••' : 'Loading...')}
                    disabled
                    style={{
                      flex: 1,
                      padding: '8px 12px',
                      border: '1px solid #d1d5db',
                      borderRadius: 6,
                      background: '#f9fafb',
                      color: '#6b7280',
                      fontSize: 12,
                      fontFamily: 'monospace',
                      cursor: 'not-allowed'
                    }}
                  />
                  <button
                    type="button"
                  onClick={async () => {
                      if (showWebPushPrivateKey) {
                        setShowWebPushPrivateKey(false);
                        return;
                      }
                      
                      // If we have a private key indicator but no actual key, load it from API
                      if (webPushConfig.hasPrivateKey && !webPushConfig.vapidPrivateKey) {
                        await loadPrivateKey();
                      }
                      
                      setShowWebPushPrivateKey(!showWebPushPrivateKey);
                    }}
                    disabled={!webPushConfig.hasPrivateKey}
                style={{ 
                      padding: '8px 12px',
                      border: '1px solid #d1d5db',
                      borderRadius: 6,
                      background: '#fff',
                      color: '#374151',
                      fontSize: 12,
                      cursor: !webPushConfig.hasPrivateKey ? 'not-allowed' : 'pointer',
                      opacity: !webPushConfig.hasPrivateKey ? 0.5 : 1
                    }}
                  >
                    {isLoadingPrivateKey ? 'Loading...' : (showWebPushPrivateKey ? 'Hide' : 'Show')}
                  </button>
            </div>
              </div>
            </div>
          </div>
          
          <div
            style={{
              background: environment === 'sandbox' ? '#e6ffed' : '#ffeaea',
              borderLeft: `4px solid ${environment === 'sandbox' ? '#22c55e' : '#ef4444'}`,
              color: environment === 'sandbox' ? '#22543d' : '#991b1b',
              padding: 12,
              borderRadius: 6,
              marginBottom: 16,
            }}
          >
            <strong>Note:</strong> You are currently configuring the {environment} environment. Switch environments using the environment switcher if needed.
          </div>
        </>
      ),
    },
    {
      title: "Add the Notification Script",
      description: "Copy the script below and add it to the <head> section of your website",
      verifyKey: "script" as StepKey,
      content: (notify: (msg: string) => void) => (
        <>
          <div style={{ background: '#23272f', color: '#e6e6e6', padding: 16, borderRadius: 8, marginBottom: 16, fontFamily: 'monospace', position: 'relative' }}>
            {getScriptTag()}
            <button
              style={{ position: 'absolute', top: 8, right: 8, background: '#2d7ff9', color: '#fff', border: 'none', borderRadius: 4, padding: '4px 10px', cursor: 'pointer' }}
              onClick={() => {
                navigator.clipboard.writeText(getScriptTag());
                notify('Script code copied to clipboard!');
              }}
            >
              Copy
            </button>
          </div>
          <div style={{ background: '#e8f0fe', borderLeft: '4px solid #2d7ff9', padding: 12, borderRadius: 6, marginBottom: 16 }}>
            <strong>Important:</strong> This script must be placed in the <code>&lt;head&gt;</code> tag before any other scripts to ensure proper functionality.
          </div>
          <Tabs getScriptTag={getScriptTag} />
        </>
      ),
    },
    {
      title: "Add the Service Worker",
      description: "Download and place the service worker file in the root of your website",
      verifyKey: "serviceWorker" as StepKey,
      content: (notify: (msg: string) => void) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ background: '#f9fbfd', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontWeight: 600, marginBottom: 8 }}>Option 1: Download the file</h3>
            <p style={{ marginBottom: 8 }}>Download the service worker file and upload it to the root directory of your website.</p>
              <button 
                onClick={() => handleDownloadWorker(projectId!)}
                style={{ 
                  background: '#2d7ff9', 
                  color: '#fff', 
                  border: 'none', 
                  borderRadius: 4, 
                  padding: '8px 16px', 
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8
                }}
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M8 12L3 7H6V2H10V7H13L8 12Z" fill="currentColor"/>
                  <path d="M14 14H2V12H14V14Z" fill="currentColor"/>
                </svg>
              Download push-worker.js
            </button>
          </div>
          <div style={{ background: '#f9fbfd', borderRadius: 8, padding: 16 }}>
            <h3 style={{ fontWeight: 600, marginBottom: 8 }}>Option 2: Create it manually</h3>
            <p style={{ marginBottom: 8 }}>Create a new file named "push-worker.js" in the root directory with the following code:</p>
            <div style={{ background: '#23272f', color: '#e6e6e6', padding: 16, borderRadius: 8, marginBottom: 16, fontFamily: 'monospace', position: 'relative' }}>
              {getServiceWorkerCode()}
              <button
                style={{ position: 'absolute', top: 8, right: 8, background: '#2d7ff9', color: '#fff', border: 'none', borderRadius: 4, padding: '4px 10px', cursor: 'pointer' }}
                onClick={() => {
                  navigator.clipboard.writeText(getServiceWorkerCode());
                  notify('Service Worker code copied to clipboard!');
                }}
              >
                Copy
              </button>
            </div>
          </div>
          <div style={{ background: '#e8f0fe', borderLeft: '4px solid #2d7ff9', padding: 12, borderRadius: 6 }}>
            <strong>Service Worker Tips:</strong>
            <ul style={{ margin: '8px 0 0 20px' }}>
              <li>The service worker must be placed in the root directory of your website</li>
              <li>Service worker can only control pages under its scope (root placement gives it full scope)</li>
              <li>It must be served over HTTPS (except for localhost during development)</li>
              <li>If you use a CDN, make sure to set proper CORS headers</li>
            </ul>
          </div>
        </div>
      ),
    },
    {
      title: "Configure Notification Settings",
      description: "Set up your notification preferences and test your implementation",
      verifyKey: null,
      content: () => (
        <div>
          <div style={{
            background: '#e8f0fe',
            borderRadius: 8,
            padding: 16,
            color: '#1a365d',
            marginBottom: 20,
            border: '1px solid #b6d4fe'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', fontWeight: 600, marginBottom: 4 }}>
              <span style={{ color: '#2563eb', fontSize: 20, marginRight: 8 }}>ℹ️</span>
              Everything is set up correctly!
            </div>
            <div>
              You've successfully installed the notification system on your website. Now it's time to configure your settings and send your first notification.
            </div>
          </div>
          <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
            <div style={{
              flex: 1,
              background: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: 8,
              padding: 16,
              minWidth: 0
            }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Go to Notification Dashboard</div>
              <div style={{ color: '#6b7280', fontSize: 14 }}>Manage all your notification campaigns</div>
            </div>
            <div style={{
              flex: 1,
              background: '#fff',
              border: '1px solid #e5e7eb',
              borderRadius: 8,
              padding: 16,
              minWidth: 0
            }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Send Test Notification</div>
              <div style={{ color: '#6b7280', fontSize: 14 }}>Verify everything works correctly</div>
            </div>
          </div>
          <div>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Next Steps:</div>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              <li style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ color: '#22c55e', fontWeight: 700, fontSize: 18, marginRight: 8 }}>✓</span>
                Customize notification appearance and behavior in the dashboard
              </li>
              <li style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ color: '#22c55e', fontWeight: 700, fontSize: 18, marginRight: 8 }}>✓</span>
                Create segments to target specific users
              </li>
              <li style={{ display: 'flex', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ color: '#22c55e', fontWeight: 700, fontSize: 18, marginRight: 8 }}>✓</span>
                Set up automation rules for sending notifications
              </li>
              <li style={{ display: 'flex', alignItems: 'center' }}>
                <span style={{ color: '#22c55e', fontWeight: 700, fontSize: 18, marginRight: 8 }}>✓</span>
                View analytics to track performance
              </li>
            </ul>
          </div>
        </div>
      ),
    },
  ];

  const totalSteps = steps.length;
  const progress = ((currentStep + 1) / totalSteps) * 100;

  const loadInstallationProgress = async () => {
    try {
      const response = await installationService.getInstallationProgress(projectId!);
      const fullDomainConfig = response.data;
      const envConfig = fullDomainConfig || {};
      setInstallationProgress(envConfig.installationProgress || defaultInstallationProgress);
      setDomain(envConfig.domain || '');
      setOriginalDomain(envConfig.domain || '');
      setCdnUrl(envConfig.cdnUrl || '');
      setSiteUrl(envConfig.siteUrl || '');
      setCurrentStep(envConfig.installationProgress?.currentStep || 0);
    } catch (error) {
      console.error('Failed to load installation progress:', error);
      setInstallationProgress(defaultInstallationProgress);
      setDomain('');
      setOriginalDomain('');
      setCdnUrl('');
      setSiteUrl('');
      setCurrentStep(0);
    }
  };

  useEffect(() => {
    if (projectId && environment) {
      (async () => {
        try {
          const config = (await projectService.getFirebaseConfig(projectId)) || {};
          setFirebaseConfig(fc => ({
            ...fc,
            apiKey: config.apiKey || '',
            projectId: config.projectId || '',
            messagingSenderId: config.messagingSenderId || '',
            appId: config.appId || '',
            publicKey: config.vapidKey || '',
            privateKey: config.privateKey || '',
            clientEmail: config.clientEmail || '',
            // email is not in backend config, keep as is
          }));
        } catch (e) {
          showToast('Failed to load Firebase config', 'error');
        }
      })();
    }
  }, [projectId, environment]);

  useEffect(() => {
    if (projectId && environment) {
      (async () => {
        try {
          const config = (await projectService.getWebPushConfig(projectId)) || {};
          
          setWebPushConfig(wc => {
            const newConfig = {
              ...wc,
              enabled: config.enabled !== false, // Default to true
              vapidPublicKey: config.vapidPublicKey || '',
              // Only update private key if we have a new one, otherwise keep existing
              vapidPrivateKey: config.vapidPrivateKey || wc.vapidPrivateKey || '',
              hasPrivateKey: config.hasPrivateKey || wc.hasPrivateKey || false,
            };
            return newConfig;
          });

          // VAPID keys should already be generated during project creation
          // If they're missing, it might be an older project - show a message
          if (!config.vapidPublicKey && !config.hasPrivateKey) {
            showToast('VAPID keys not found. Please contact support if this is a new project.', 'warning');
          }
        } catch (e) {
          // Web-push config might not exist yet, that's okay
          console.log('Web-push config not found, using defaults');
        }
      })();
    }
  }, [projectId, environment]);

  // Debug: Log webPushConfig changes
  useEffect(() => {
  }, [webPushConfig]);

  // Function to load private key when user clicks UNHIDE
  const loadPrivateKey = async () => {
    if (!projectId || !webPushConfig.hasPrivateKey) return;
    
    setIsLoadingPrivateKey(true);
    try {
      const response = await projectService.getPrivateKey(projectId);
      setWebPushConfig(prev => ({
        ...prev,
        vapidPrivateKey: response.vapidPrivateKey
      }));
    } catch (error) {
      console.error('Failed to load private key:', error);
      showToast('Failed to load private key', 'error');
    } finally {
      setIsLoadingPrivateKey(false);
    }
  };

  useEffect(() => {
    if (projectId) {
      setCurrentStep(0);
      setShowSuccess(false);
      setIsDialogOpen(false);
      setInstallationProgress(defaultInstallationProgress);
      setDomain('');
      setOriginalDomain('');
      loadInstallationProgress();
    }
  }, [projectId, environment]);

  const handleVerify = useCallback(async (type: StepKey) => {
    try {
      if (type === 'domain') {
        // For domain step, we just check if the domain is configured
        const isConfigured = !!domain;
        setInstallationProgress(prev => ({
        ...prev,
          domain: { verified: isConfigured, lastVerifiedAt: isConfigured ? new Date().toISOString() : null }
        }));
        return;
      }
      const progress = await installationService.verifyInstallation(projectId!, type);
      setInstallationProgress(progress);
    } catch (error: any) {
      const errorMsg = error?.response?.data?.message || error.message || 'Verification failed.';
      showToast(errorMsg, 'error');
    }
  }, [projectId, domain, showToast]);

  const handleNext = useCallback(async () => {
    if (currentStep < totalSteps - 1) {
      const nextStep = currentStep + 1;
      try {
        await installationService.updateStepProgress(projectId!, nextStep);
        setCurrentStep(nextStep);
      window.scrollTo(0, 0);
      } catch (error) {
        console.error('Failed to update step progress:', error);
      }
    } else {
      setShowSuccess(true);
    }
  }, [currentStep, totalSteps, projectId]);

  const handlePrevious = useCallback(async () => {
    if (currentStep > 0) {
      const prevStep = currentStep - 1;
      try {
        await installationService.updateStepProgress(projectId!, prevStep);
        setCurrentStep(prevStep);
      window.scrollTo(0, 0);
      } catch (error) {
        console.error('Failed to update step progress:', error);
      }
    }
  }, [currentStep, projectId]);

  const completedSteps = [
    !!domain && webPushConfig.enabled && !!webPushConfig.vapidPublicKey,
    installationProgress?.script?.verified ?? false,
    installationProgress?.serviceWorker?.verified ?? false,
  ];

  const notify = (msg: string) => window.alert(msg);

  const handleDownloadWorker = useCallback(async (projectId:string) => {
    if (!projectId) return;
    try {
      // Fetch the project-specific service worker from the backend API
      const response = await installationService.getServiceWorkerFile(projectId);
      
      // Create a blob and download it
      const blob = new Blob([response], { type: 'application/javascript' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'push-worker.js';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      showToast('Service worker file downloaded successfully!', 'success');
    } catch (error) {
      console.error('Failed to download service worker:', error);
      showToast('Failed to download service worker file. Please try again.', 'error');
    }
  }, [projectId]);

  function isValidEmail(email: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  const handleUnhidePrivateKey = async () => {
    if (showWebPushPrivateKey) {
      // Hide the private key
      setShowWebPushPrivateKey(false);
      if (tempPrivateKey) {
        setTempPrivateKey('');
        showToast('Private key hidden', 'info');
      }
      return;
    }

    if (webPushConfig.hasPrivateKey && !webPushConfig.vapidPrivateKey) {
      // Get private key from backend using JWT authentication
      await loadPrivateKey();
      if (webPushConfig.vapidPrivateKey) {
        setShowWebPushPrivateKey(true);
        showToast('Private key revealed', 'success');
      }
    } else {
      // No password needed, just toggle visibility
      setShowWebPushPrivateKey(!showWebPushPrivateKey);
    }
  };

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: 24 }}>
      <header style={{ marginBottom: 32, textAlign: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
          <p style={{ color: '#666', fontSize: 18, margin: 0 }}>
            Follow these steps to add notification capabilities to your website
          </p>
          <TourTrigger
            tourId="onboarding-tour"
            steps={onboardingTourSteps}
            variant="icon"
            showOnFirstVisit={true}
          />
        </div>
      </header>
      <Stepper currentStep={currentStep} totalSteps={totalSteps} completedSteps={completedSteps} />
      <div style={{ background: '#fff', borderRadius: 10, boxShadow: '0 1px 6px rgba(0,0,0,0.03)', marginBottom: 24, padding: 24 }}>
        <div style={{ marginBottom: 16 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>{steps[currentStep].title}</h2>
          <div style={{ color: '#666', fontSize: 16 }}>{steps[currentStep].description}</div>
        </div>
        <div>{steps[currentStep].content(notify)}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 24 }}>
          {currentStep > 0 && (
            <button style={{ background: '#fff', color: '#111827', border: '1px solid #111827', borderRadius: 6, padding: '10px 22px', fontSize: 16, fontWeight: 500, cursor: 'pointer' }} onClick={handlePrevious}>
              Previous Step
            </button>
          )}
          {steps[currentStep].verifyKey !== 'domain' && steps[currentStep].verifyKey && (
            <button
              onClick={() => handleVerify(steps[currentStep].verifyKey!)}
              style={{ 
                background: installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified ? '#fff' : '#2563eb', 
                color: installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified ? '#2563eb' : '#fff', 
                border: installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified ? '1px solid #2563eb' : 'none', 
                borderRadius: 6, 
                padding: '10px 22px', 
                fontSize: 16, 
                fontWeight: 500, 
                cursor: installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified ? 'not-allowed' : 'pointer', 
                marginLeft: 8 
              }}
              disabled={installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified}
            >
              {installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified ? (
                <>
                  ✓ {steps[currentStep].verifyKey === "script" ? "Script Verified" : "Service Worker Verified"}
                </>
              ) : `Verify ${steps[currentStep].verifyKey === "script" ? "Script Installation" : "Service Worker Installation"}`}
            </button>
          )}
          {steps[currentStep].verifyKey !== 'domain' && (
          <button
            onClick={handleNext}
              style={{ 
                background: '#111827', 
                color: '#fff', 
                border: 'none', 
                borderRadius: 6, 
                padding: '10px 22px', 
                fontSize: 16, 
                fontWeight: 500, 
                cursor: steps[currentStep].verifyKey ? !installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified ? 'not-allowed' : 'pointer' : 'pointer',
                marginLeft: 8 
              }}
              disabled={steps[currentStep].verifyKey ? !installationProgress?.[steps[currentStep].verifyKey! as 'script' | 'serviceWorker']?.verified : false}
          >
            {currentStep === totalSteps - 1 ? "Complete Setup" : <>Next Step</>}
          </button>
          )}
        </div>
      </div>
      {/* Success Dialog */}
      {(showSuccess || isDialogOpen) && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 36, boxShadow: '0 2px 16px rgba(0,0,0,0.13)', textAlign: 'center', maxWidth: 400 }}>
            <h2 style={{ fontSize: 24, margin: 0, marginBottom: 12 }}>Setup Complete!</h2>
            <div style={{ color: '#1a365d', fontSize: 17, marginBottom: 24 }}>
              Congratulations! You've successfully set up the notification service on your website.
            </div>
            <div style={{ background: '#e6ffed', borderRadius: 8, padding: 16, color: '#22543d', marginBottom: 24 }}>
              <strong>Your website is ready to send notifications</strong>
              <p style={{ margin: 0, fontSize: 14 }}>
                You can now start engaging your users with timely notifications.<br />
                Explore the dashboard to discover all features.
              </p>
            </div>
            <button
              style={{ background: '#2d7ff9', color: '#fff', border: 'none', borderRadius: 6, padding: '10px 22px', fontSize: 16, fontWeight: 500, cursor: 'pointer' }}
              onClick={() => {
                setShowSuccess(false);
                setIsDialogOpen(false);
                if (currentStep === totalSteps - 1) {
                  navigate(`/projects/${projectId}/compose`);
                } else {
                  setCurrentStep(currentStep + 1);
                }
              }}
            >
              {currentStep === totalSteps - 1 ? 'Compose Notificaiton' : 'Continue'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

function Stepper({ currentStep, totalSteps, completedSteps }: { currentStep: number; totalSteps: number; completedSteps: boolean[] }) {
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24 }}>
        {[...Array(totalSteps)].map((_, idx) => {
          const isCompleted = completedSteps[idx];
          const isCurrent = currentStep === idx;
          return (
            <React.Fragment key={idx}>
              <div style={{
                borderRadius: '50%',
                height: 40,
                width: 40,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: isCompleted ? '#22c55e' : isCurrent ? '#2563eb' : '#e0e7ef',
                color: isCompleted ? '#fff' : isCurrent ? '#fff' : '#7a8ca3',
                fontWeight: 700,
                fontSize: 18,
                border: isCurrent ? '2px solid #2563eb' : 'none',
                transition: 'background 0.2s, color 0.2s'
              }}>
                {isCompleted ? '✓' : idx + 1}
              </div>
              {idx < totalSteps - 1 && (
                <div style={{ flex: 1, height: 4, background: isCompleted ? '#22c55e' : '#e0e7ef', borderRadius: 2, position: 'relative' }}>
                  <div style={{
                    height: 4,
                    background: isCompleted ? '#22c55e' : '#e0e7ef',
                    borderRadius: 2,
                    width: isCompleted ? '100%' : '0%',
                    transition: 'width 0.3s'
                  }} />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
}

export default NotificationOnboardingPage; 

