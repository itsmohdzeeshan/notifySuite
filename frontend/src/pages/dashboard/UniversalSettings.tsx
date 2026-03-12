import { useState, useEffect } from 'react';
import { useToast } from '../../contexts/ToastContext';
import SettingsNav from '../../components/SettingsNav';
import { 
  BuildingOfficeIcon, 
  GlobeAltIcon, 
  ShieldCheckIcon, 
  BellIcon,
  DocumentTextIcon,
  ClockIcon,
  EnvelopeIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon
} from '@heroicons/react/24/outline';
import { tenantService } from '../../services/tenant.service';

interface UniversalSettings {
  companyInfo: {
    name: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    taxId: string;
    phone: string;
    website: string;
  };
  globalPreferences: {
    defaultTimezone: string;
    language: string;
    emailNotifications: {
      enabled: boolean;
      systemAlerts: boolean;
      maintenanceUpdates: boolean;
      billingAlerts: boolean;
      securityAlerts: boolean;
    };
    dataRetention: {
      enabled: boolean;
      retentionPeriod: number;
      autoDelete: boolean;
    };
  };
  compliance: {
    gdprCompliance: {
      enabled: boolean;
      dataProcessingAgreement: boolean;
      privacyPolicyAccepted: boolean;
      termsOfServiceAccepted: boolean;
      lastAcceptedDate: string | null;
    };
    dataProcessing: {
      purpose: string;
      legalBasis: string;
      dataCategories: string[];
    };
  };
  systemNotifications: {
    maintenance: {
      enabled: boolean;
      advanceNotice: number;
      channels: string[];
    };
    updates: {
      enabled: boolean;
      frequency: 'immediate' | 'daily' | 'weekly';
      channels: string[];
    };
    billing: {
      enabled: boolean;
      lowBalanceThreshold: number;
      channels: string[];
    };
    escalation: {
      enabled: boolean;
      criticalIssues: boolean;
      responseTime: number;
      escalationChannels: string[];
    };
  };
}

const defaultSettings: UniversalSettings = {
  companyInfo: {
    name: '',
    address: '',
    city: '',
    state: '',
    zipCode: '',
    country: '',
    taxId: '',
    phone: '',
    website: '',
  },
  globalPreferences: {
    defaultTimezone: 'UTC',
    language: 'en',
    emailNotifications: {
      enabled: true,
      systemAlerts: true,
      maintenanceUpdates: true,
      billingAlerts: true,
      securityAlerts: true,
    },
    dataRetention: {
      enabled: false,
      retentionPeriod: 365,
      autoDelete: false,
    },
  },
  compliance: {
    gdprCompliance: {
      enabled: false,
      dataProcessingAgreement: false,
      privacyPolicyAccepted: false,
      termsOfServiceAccepted: false,
      lastAcceptedDate: null,
    },
    dataProcessing: {
      purpose: '',
      legalBasis: '',
      dataCategories: [],
    },
  },
  systemNotifications: {
    maintenance: {
      enabled: true,
      advanceNotice: 24,
      channels: ['email'],
    },
    updates: {
      enabled: true,
      frequency: 'daily',
      channels: ['email'],
    },
    billing: {
      enabled: true,
      lowBalanceThreshold: 50,
      channels: ['email'],
    },
    escalation: {
      enabled: false,
      criticalIssues: true,
      responseTime: 30,
      escalationChannels: ['email', 'sms'],
    },
  },
};

const timezones = [
  'UTC', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles',
  'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Asia/Tokyo', 'Asia/Shanghai',
  'Australia/Sydney', 'Pacific/Auckland'
];

const languages = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' },
  { code: 'ja', name: '日本語' },
  { code: 'zh', name: '中文' },
];

const notificationChannels = [
  { id: 'email', name: 'Email', icon: EnvelopeIcon },
  { id: 'sms', name: 'SMS', icon: BellIcon },
  { id: 'webhook', name: 'Webhook', icon: GlobeAltIcon },
];

export default function UniversalSettings() {
  const [settings, setSettings] = useState<UniversalSettings>(defaultSettings);
  const [originalSettings, setOriginalSettings] = useState<UniversalSettings>(defaultSettings);
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    setLoading(true);
    tenantService.getUniversalSettings()
      .then((data) => {
        const merged = { ...defaultSettings, ...(data || {}) } as UniversalSettings;
        setSettings(merged);
        setOriginalSettings(merged);
      })
      .catch(() => {
        showToast('Failed to load settings', 'error');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await tenantService.updateUniversalSettings(settings);
      showToast('Settings saved successfully!', 'success');
      setOriginalSettings(settings);
      setIsEditing(false);
    } catch (error) {
      showToast('Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setSettings(originalSettings);
    setIsEditing(false);
  };

  const updateSettings = (path: string, value: any) => {
    const keys = path.split('.');
    setSettings(prev => {
      const newSettings = { ...prev };
      let current: any = newSettings;
      for (let i = 0; i < keys.length - 1; i++) {
        current = current[keys[i]];
      }
      current[keys[keys.length - 1]] = value;
      return newSettings;
    });
  };

  if (loading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <SettingsNav />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <SettingsNav />
      
      {/* Header */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Universal Settings</h1>
          <p className="mt-1 text-sm text-gray-500">
            Configure global settings that apply to all projects and team members
          </p>
        </div>
        <div>
          {isEditing ? (
            <div className="flex items-center space-x-4">
              <button
                onClick={handleCancel}
                className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 transition-colors flex items-center"
              >
                {saving ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white mr-2"></div>
                    Saving...
                  </>
                ) : (
                  'Save Changes'
                )}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsEditing(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors"
            >
              Edit Settings
            </button>
          )}
        </div>
      </div>

      <div className="space-y-8">
        {/* Company Information */}
        <section className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center mb-6">
            <BuildingOfficeIcon className="h-6 w-6 text-indigo-600 mr-3" />
            <h2 className="text-lg font-medium text-gray-900">Company Information</h2>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Company Name</label>
              <input
                type="text"
                value={settings.companyInfo.name}
                onChange={(e) => updateSettings('companyInfo.name', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter company name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Tax ID</label>
              <input
                type="text"
                value={settings.companyInfo.taxId}
                onChange={(e) => updateSettings('companyInfo.taxId', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter tax ID"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">Address</label>
              <input
                type="text"
                value={settings.companyInfo.address}
                onChange={(e) => updateSettings('companyInfo.address', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter street address"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">City</label>
              <input
                type="text"
                value={settings.companyInfo.city}
                onChange={(e) => updateSettings('companyInfo.city', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter city"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">State/Province</label>
              <input
                type="text"
                value={settings.companyInfo.state}
                onChange={(e) => updateSettings('companyInfo.state', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter state"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">ZIP/Postal Code</label>
              <input
                type="text"
                value={settings.companyInfo.zipCode}
                onChange={(e) => updateSettings('companyInfo.zipCode', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter ZIP code"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Country</label>
              <input
                type="text"
                value={settings.companyInfo.country}
                onChange={(e) => updateSettings('companyInfo.country', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter country"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Phone</label>
              <input
                type="tel"
                value={settings.companyInfo.phone}
                onChange={(e) => updateSettings('companyInfo.phone', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="Enter phone number"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Website</label>
              <input
                type="url"
                value={settings.companyInfo.website}
                onChange={(e) => updateSettings('companyInfo.website', e.target.value)}
                disabled={!isEditing}
                className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                placeholder="https://example.com"
              />
            </div>
          </div>
        </section>

        {/* Global Preferences */}
        <section className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center mb-6">
            <GlobeAltIcon className="h-6 w-6 text-indigo-600 mr-3" />
            <h2 className="text-lg font-medium text-gray-900">Global Preferences</h2>
          </div>
          
          <div className="space-y-6">
            {/* Timezone and Language */}
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Default Timezone</label>
                <div className="relative">
                  <select
                    value={settings.globalPreferences.defaultTimezone}
                    onChange={(e) => updateSettings('globalPreferences.defaultTimezone', e.target.value)}
                    disabled={!isEditing}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition disabled:bg-gray-100 disabled:text-gray-400 appearance-none"
                  >
                    {timezones.map(tz => (
                      <option key={tz} value={tz}>{tz}</option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <svg className="h-4 w-4 text-gray-400" viewBox="0 0 20 20" fill="none">
                      <path d="M7 8l3 3 3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Language</label>
                <div className="relative">
                  <select
                    value={settings.globalPreferences.language}
                    onChange={(e) => updateSettings('globalPreferences.language', e.target.value)}
                    disabled={!isEditing}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition disabled:bg-gray-100 disabled:text-gray-400 appearance-none"
                  >
                    {languages.map(lang => (
                      <option key={lang.code} value={lang.code}>{lang.name}</option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                    <svg className="h-4 w-4 text-gray-400" viewBox="0 0 20 20" fill="none">
                      <path d="M7 8l3 3 3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                  </div>
                </div>
              </div>
            </div>

            {/* Email Notifications */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                <EnvelopeIcon className="h-5 w-5 text-gray-500 mr-2" />
                Email Notifications
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Enable Email Notifications</label>
                    <p className="text-sm text-gray-500">Receive email notifications for system events</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.globalPreferences.emailNotifications.enabled}
                    onChange={(e) => updateSettings('globalPreferences.emailNotifications.enabled', e.target.checked)}
                    disabled={!isEditing}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                {settings.globalPreferences.emailNotifications.enabled && (
                  <div className="ml-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">System Alerts</label>
                      <input
                        type="checkbox"
                        checked={settings.globalPreferences.emailNotifications.systemAlerts}
                        onChange={(e) => updateSettings('globalPreferences.emailNotifications.systemAlerts', e.target.checked)}
                        disabled={!isEditing}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">Maintenance Updates</label>
                      <input
                        type="checkbox"
                        checked={settings.globalPreferences.emailNotifications.maintenanceUpdates}
                        onChange={(e) => updateSettings('globalPreferences.emailNotifications.maintenanceUpdates', e.target.checked)}
                        disabled={!isEditing}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">Billing Alerts</label>
                      <input
                        type="checkbox"
                        checked={settings.globalPreferences.emailNotifications.billingAlerts}
                        onChange={(e) => updateSettings('globalPreferences.emailNotifications.billingAlerts', e.target.checked)}
                        disabled={!isEditing}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">Security Alerts</label>
                      <input
                        type="checkbox"
                        checked={settings.globalPreferences.emailNotifications.securityAlerts}
                        onChange={(e) => updateSettings('globalPreferences.emailNotifications.securityAlerts', e.target.checked)}
                        disabled={!isEditing}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Data Retention */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                <ClockIcon className="h-5 w-5 text-gray-500 mr-2" />
                Data Retention
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Enable Data Retention Policy</label>
                    <p className="text-sm text-gray-500">Automatically delete old data after specified period</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.globalPreferences.dataRetention.enabled}
                    onChange={(e) => updateSettings('globalPreferences.dataRetention.enabled', e.target.checked)}
                    disabled={!isEditing}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                {settings.globalPreferences.dataRetention.enabled && (
                  <div className="ml-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Retention Period (days)</label>
                      <input
                        type="number"
                        value={settings.globalPreferences.dataRetention.retentionPeriod}
                        onChange={(e) => updateSettings('globalPreferences.dataRetention.retentionPeriod', parseInt(e.target.value) || 0)}
                        disabled={!isEditing}
                        className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                        min="1"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium text-gray-700">Auto Delete</label>
                        <p className="text-sm text-gray-500">Automatically delete data after retention period</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.globalPreferences.dataRetention.autoDelete}
                        onChange={(e) => updateSettings('globalPreferences.dataRetention.autoDelete', e.target.checked)}
                        disabled={!isEditing}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Compliance & Legal */}
        <section className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center mb-6">
            <ShieldCheckIcon className="h-6 w-6 text-indigo-600 mr-3" />
            <h2 className="text-lg font-medium text-gray-900">Compliance & Legal</h2>
          </div>
          
          <div className="space-y-6">
            {/* GDPR Compliance */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4 flex items-center">
                <DocumentTextIcon className="h-5 w-5 text-gray-500 mr-2" />
                GDPR Compliance
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Enable GDPR Compliance</label>
                    <p className="text-sm text-gray-500">Configure GDPR-compliant data processing</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.compliance.gdprCompliance.enabled}
                    onChange={(e) => updateSettings('compliance.gdprCompliance.enabled', e.target.checked)}
                    disabled={!isEditing}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                {settings.compliance.gdprCompliance.enabled && (
                  <div className="ml-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">Data Processing Agreement</label>
                      <input
                        type="checkbox"
                        checked={settings.compliance.gdprCompliance.dataProcessingAgreement}
                        onChange={(e) => updateSettings('compliance.gdprCompliance.dataProcessingAgreement', e.target.checked)}
                        disabled={!isEditing}
                        className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">Privacy Policy Accepted</label>
                      <div className="flex items-center">
                        {settings.compliance.gdprCompliance.privacyPolicyAccepted ? (
                          <CheckCircleIcon className="h-5 w-5 text-green-500 mr-2" />
                        ) : (
                          <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500 mr-2" />
                        )}
                        <input
                          type="checkbox"
                          checked={settings.compliance.gdprCompliance.privacyPolicyAccepted}
                          onChange={(e) => updateSettings('compliance.gdprCompliance.privacyPolicyAccepted', e.target.checked)}
                          disabled={!isEditing}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <label className="text-sm text-gray-700">Terms of Service Accepted</label>
                      <div className="flex items-center">
                        {settings.compliance.gdprCompliance.termsOfServiceAccepted ? (
                          <CheckCircleIcon className="h-5 w-5 text-green-500 mr-2" />
                        ) : (
                          <ExclamationTriangleIcon className="h-5 w-5 text-yellow-500 mr-2" />
                        )}
                        <input
                          type="checkbox"
                          checked={settings.compliance.gdprCompliance.termsOfServiceAccepted}
                          onChange={(e) => updateSettings('compliance.gdprCompliance.termsOfServiceAccepted', e.target.checked)}
                          disabled={!isEditing}
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                    {settings.compliance.gdprCompliance.lastAcceptedDate && (
                      <div className="text-sm text-gray-500">
                        Last accepted: {new Date(settings.compliance.gdprCompliance.lastAcceptedDate).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Data Processing */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4">Data Processing</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Processing Purpose</label>
                  <textarea
                    value={settings.compliance.dataProcessing.purpose}
                    onChange={(e) => updateSettings('compliance.dataProcessing.purpose', e.target.value)}
                    disabled={!isEditing}
                    rows={3}
                    className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400 resize-none"
                    placeholder="Describe the purpose of data processing..."
                  />
                </div>
                <div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* System Notifications */}
        <section className="bg-white shadow rounded-lg p-6">
          <div className="flex items-center mb-6">
            <BellIcon className="h-6 w-6 text-indigo-600 mr-3" />
            <h2 className="text-lg font-medium text-gray-900">System Notifications</h2>
          </div>
          
          <div className="space-y-6">
            {/* Maintenance Notifications */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4">Maintenance Notifications</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Enable Maintenance Alerts</label>
                    <p className="text-sm text-gray-500">Receive notifications about scheduled maintenance</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.systemNotifications.maintenance.enabled}
                    onChange={(e) => updateSettings('systemNotifications.maintenance.enabled', e.target.checked)}
                    disabled={!isEditing}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                {settings.systemNotifications.maintenance.enabled && (
                  <div className="ml-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Advance Notice (hours)</label>
                      <input
                        type="number"
                        value={settings.systemNotifications.maintenance.advanceNotice}
                        onChange={(e) => updateSettings('systemNotifications.maintenance.advanceNotice', parseInt(e.target.value) || 0)}
                        disabled={!isEditing}
                        className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                        min="1"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Update Notifications */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4">Update Notifications</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Enable Update Alerts</label>
                    <p className="text-sm text-gray-500">Receive notifications about system updates</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.systemNotifications.updates.enabled}
                    onChange={(e) => updateSettings('systemNotifications.updates.enabled', e.target.checked)}
                    disabled={!isEditing}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                {settings.systemNotifications.updates.enabled && (
                  <div className="ml-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Update Frequency</label>
                      <div className="relative">
                        <select
                          value={settings.systemNotifications.updates.frequency}
                          onChange={(e) => updateSettings('systemNotifications.updates.frequency', e.target.value)}
                          disabled={!isEditing}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-white text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition disabled:bg-gray-100 disabled:text-gray-400 appearance-none"
                        >
                          <option value="immediate">Immediate</option>
                          <option value="daily">Daily</option>
                          <option value="weekly">Weekly</option>
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                          <svg className="h-4 w-4 text-gray-400" viewBox="0 0 20 20" fill="none">
                            <path d="M7 8l3 3 3-3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Billing Notifications */}
            <div>
              <h3 className="text-md font-medium text-gray-900 mb-4">Billing Notifications</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Enable Billing Alerts</label>
                    <p className="text-sm text-gray-500">Receive notifications about billing events</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.systemNotifications.billing.enabled}
                    onChange={(e) => updateSettings('systemNotifications.billing.enabled', e.target.checked)}
                    disabled={!isEditing}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />
                </div>
                {settings.systemNotifications.billing.enabled && (
                  <div className="ml-6 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">Low Balance Threshold ($)</label>
                      <input
                        type="number"
                        value={settings.systemNotifications.billing.lowBalanceThreshold}
                        onChange={(e) => updateSettings('systemNotifications.billing.lowBalanceThreshold', parseInt(e.target.value) || 0)}
                        disabled={!isEditing}
                        className="w-full px-0 py-2 border-0 border-b-2 border-gray-300 focus:border-indigo-500 focus:ring-0 focus:outline-none disabled:bg-transparent disabled:text-gray-400 transition-colors placeholder-gray-400"
                        min="0"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
} 