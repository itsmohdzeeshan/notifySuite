import { useState, useEffect } from 'react'
import { CheckIcon, ChartBarIcon, BellIcon, DocumentDuplicateIcon, ArrowUpIcon, EnvelopeIcon } from '@heroicons/react/24/outline'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import classNames from 'classnames'
// import BillingManagement from '../billing/BillingManagement'
import subscriptionService, { UsageStats } from '../../services/subscriptionService'

interface PlanFeature {
  name: string
  included: boolean
}

interface Plan {
  name: string
  price: number
  billingPeriod: 'monthly' | 'yearly'
  description: string
  features: PlanFeature[]
  highlighted?: boolean
  maxNotifications?: number
  maxTemplates?: number
  maxProjects?: number
}

// WhatsApp icon component
const WhatsAppIcon = () => (
  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
  </svg>
)

function UsageProgressBar({ used, total, label }: { used: number; total: number; label: string }) {
  const safeUsed = used || 0;
  const safeTotal = total || 1; // Prevent division by zero
  const percentage = (safeUsed / safeTotal) * 100;
  
  const getColorClass = (percent: number) => {
    if (percent >= 90) return 'bg-red-500'
    if (percent >= 75) return 'bg-yellow-500'
    return 'bg-green-500'
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm text-gray-600">
        <span>{label}</span>
        <span>{safeUsed.toLocaleString()} / {safeTotal.toLocaleString()}</span>
      </div>
      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
        <div
          className={`h-full ${getColorClass(percentage)} transition-all duration-300`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  )
}

const tabs = [
  { name: 'Plans & Usage', id: 'plans' },
  // { name: 'Billing Management', id: 'billing' }
]

export default function Pricing() {
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly')
  const [activeTab, setActiveTab] = useState('plans')
  const navigate = useNavigate()
  const { currentUser } = useAuth()
  const [usageStats, setUsageStats] = useState<UsageStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [plans, setPlans] = useState<Plan[]>([])

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true)
        // Fetch plans from backend
        const plansRes = await subscriptionService.getPlans()
        setPlans(plansRes as Plan[])
        
        // Fetch usage overview using new API
        const usageOverview = await subscriptionService.getUsageOverview()
        
        setUsageStats({
          currentPlan: usageOverview.currentPlan,
          billingPeriod: usageOverview.billingPeriod,
          nextBillingDate: usageOverview.nextBillingDate || '',
          notifications: {
            used: usageOverview.notifications?.used,
            total: usageOverview.notifications?.total,
            percentUsed: usageOverview.notifications?.percentUsed,
            remaining: usageOverview.notifications?.remaining
          },
          templates: {
            used: usageOverview.templates?.used,
            total: usageOverview.templates?.total,
            percentUsed: usageOverview.templates?.percentUsed,
            remaining: usageOverview.templates?.remaining
          },
          projects: {
            used: usageOverview.projects?.used,
            total: usageOverview.projects?.total,
            percentUsed: usageOverview.projects?.percentUsed,
            remaining: usageOverview.projects?.remaining
          },
          subscribers: {
            used: usageOverview.subscribers?.used,
            total: usageOverview.subscribers?.total,
            percentUsed: usageOverview.subscribers?.percentUsed,
            remaining: usageOverview.subscribers?.remaining
          }
        })
      } catch (err) {
        setError('Failed to load subscription data')
        console.error('Error fetching subscription data:', err)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const handlePlanSelection = async (plan: string) => {
    try {
      if (!currentUser) {
        navigate('/signup')
        return
      }

      const currentPlan = usageStats?.currentPlan.toLowerCase()
      if (currentPlan === plan.toLowerCase()) {
        return
      }

      if (currentPlan === 'free') {
        // Start trial for new users
        await subscriptionService.startTrial(plan)
      } else {
        // Upgrade existing subscription
        await subscriptionService.upgradeSubscription(plan, billingPeriod)
      }

      // Refresh subscription data using new API
      const usageOverview = await subscriptionService.getUsageOverview()
      
      setUsageStats({
        currentPlan: usageOverview.currentPlan,
        billingPeriod: usageOverview.billingPeriod,
        nextBillingDate: usageOverview.nextBillingDate || '',
        notifications: {
          used: usageOverview.notifications?.used,
          total: usageOverview.notifications?.total,
          percentUsed: usageOverview.notifications?.percentUsed,
          remaining: usageOverview.notifications?.remaining
        },
        templates: {
          used: usageOverview.templates?.used,
          total: usageOverview.templates?.total,
          percentUsed: usageOverview.templates?.percentUsed,
          remaining: usageOverview.templates?.remaining
        },
        projects: {
          used: usageOverview.projects?.used,
          total: usageOverview.projects?.total,
          percentUsed: usageOverview.projects?.percentUsed,
          remaining: usageOverview.projects?.remaining
        },
        subscribers: {
          used: usageOverview.subscribers?.used,
          total: usageOverview.subscribers?.total,
          percentUsed: usageOverview.subscribers?.percentUsed,
          remaining: usageOverview.subscribers?.remaining
        }
      })
    } catch (err) {
      console.error('Error handling plan selection:', err)
      setError('Failed to process plan selection')
    }
  }

  const toggleBillingPeriod = () => {
    setBillingPeriod(billingPeriod === 'monthly' ? 'yearly' : 'monthly')
  }

  const getPrice = (price: number) => {
    if (billingPeriod === 'yearly') {
      return Math.round(price * 12 * 0.8 * 100) / 100 // Fix floating point precision
    }
    return price
  }
  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header with Tabs */}
      <div className="border-b border-gray-200">
        <div className="sm:flex sm:items-baseline">
          {/* <h1 className="text-2xl font-bold text-gray-900">Pricing & Billing</h1> */}
          <div className="mt-4 sm:mt-0 sm:ml-10">
            <nav className="-mb-px flex space-x-8">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={classNames(
                    tab.id === activeTab
                      ? 'border-indigo-500 text-indigo-600'
                      : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700',
                    'whitespace-nowrap border-b-2 py-4 px-1 text-sm font-medium'
                  )}
                >
                  {tab.name}
                </button>
              ))}
            </nav>
          </div>
        </div>
      </div>

      {/* Plans & Usage Tab Content */}
      {activeTab === 'plans' && (
        <div className="space-y-8 mt-6">
          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-4 text-gray-600">Loading subscription data...</p>
            </div>
          ) : (
            <>
              {error && (
                <div className="text-center py-4">
                  <p className="text-red-600">{error}</p>
                  <button
                    onClick={() => window.location.reload()}
                    className="mt-2 text-indigo-600 hover:text-indigo-500"
                  >
                    Retry
                  </button>
                </div>
              )}

          {/* Current Plan Usage Section */}
              {usageStats && (
          <div className="bg-white rounded-lg border border-gray-200 shadow">
            <div className="p-6">
              <div className="flex justify-between items-start">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Current Plan: {usageStats.currentPlan}</h2>
                  <p className="mt-1 text-sm text-gray-500">
                    Next billing date: {new Date(usageStats.nextBillingDate).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-sm text-gray-500">Billing Cycle</div>
                  <div className="text-sm font-medium text-gray-900 capitalize">{usageStats.billingPeriod}</div>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-100">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 bg-blue-100 rounded-lg">
                        <BellIcon className="h-5 w-5 text-blue-600" />
                      </div>
                    <h3 className="text-sm font-medium text-gray-900">Notifications</h3>
                    </div>
                    <div className="text-xs text-gray-500">
                      {usageStats.notifications?.percentUsed?.toFixed(1)}% used
                    </div>
                  </div>
                  <UsageProgressBar
                    used={usageStats.notifications?.used}
                    total={usageStats.notifications?.total}
                    label="Monthly Usage"
                  />
                  <div className="mt-3 flex justify-between text-xs text-gray-600">
                    <span>Used: {usageStats.notifications?.used?.toLocaleString() || '0'}</span>
                    <span>Remaining: {((usageStats.notifications?.total || 0) - (usageStats.notifications?.used || 0)).toLocaleString()}</span>
                  </div>
                  {usageStats.notifications?.percentUsed >= 80 && (
                    <div className="mt-3 flex items-center text-sm text-yellow-600 bg-yellow-50 rounded-md p-2">
                      <ArrowUpIcon className="h-4 w-4 mr-1" />
                      Approaching limit
                    </div>
                  )}
                </div>

                <div className="bg-gradient-to-br from-green-50 to-emerald-50 rounded-lg p-4 border border-green-100">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 bg-green-100 rounded-lg">
                        <ChartBarIcon className="h-5 w-5 text-green-600" />
                      </div>
                      <h3 className="text-sm font-medium text-gray-900">Subscribers</h3>
                    </div>
                    <div className="text-xs text-gray-500">
                      {usageStats.subscribers?.percentUsed?.toFixed(1)}% used
                    </div>
                  </div>
                  <UsageProgressBar
                    used={usageStats.subscribers?.used}
                    total={usageStats.subscribers?.total}
                    label="Active Subscribers"
                  />
                  <div className="mt-3 flex justify-between text-xs text-gray-600">
                    <span>Active: {usageStats.subscribers?.used?.toLocaleString() || '0'}</span>
                    <span>Available: {((usageStats.subscribers?.total || 0) - (usageStats.subscribers?.used || 0)).toLocaleString()}</span>
                  </div>
                </div>

                <div className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-lg p-4 border border-purple-100">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <div className="p-2 bg-purple-100 rounded-lg">
                        <ChartBarIcon className="h-5 w-5 text-purple-600" />
                      </div>
                    <h3 className="text-sm font-medium text-gray-900">Projects</h3>
                    </div>
                    <div className="text-xs text-gray-500">
                      {usageStats.projects?.percentUsed?.toFixed(1)}% used
                    </div>
                  </div>
                  <UsageProgressBar
                    used={usageStats.projects?.used}
                    total={usageStats.projects?.total}
                    label="Active Projects"
                  />
                  <div className="mt-3 flex justify-between text-xs text-gray-600">
                    <span>Active: {usageStats.projects?.used?.toLocaleString() || '0'}</span>
                    <span>Available: {((usageStats.projects?.total || 0) - (usageStats.projects?.used || 0)).toLocaleString()}</span>
                  </div>
                </div>
              </div>

              {/* Usage Summary */}
              <div className="mt-6 bg-gray-50 rounded-lg p-4">
                <h4 className="text-sm font-medium text-gray-900 mb-3">Usage Summary</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Notifications Sent:</span>
                    <span className="font-medium">{usageStats.notifications?.used?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Active Subscribers:</span>
                    <span className="font-medium">{usageStats.subscribers?.used?.toLocaleString() || '0'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Active Projects:</span>
                    <span className="font-medium">{usageStats.projects?.used?.toLocaleString() || '0'}</span>
                  </div>
                </div>
              </div>

              {usageStats.notifications.percentUsed >= 80 && (
                <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-md p-4">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <ArrowUpIcon className="h-5 w-5 text-yellow-400" aria-hidden="true" />
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-yellow-800">
                        Approaching notification limit
                      </h3>
                      <div className="mt-2 text-sm text-yellow-700">
                        <p>
                          You've used {usageStats.notifications?.percentUsed?.toFixed(1)}% of your monthly notifications.
                          Consider upgrading your plan to ensure uninterrupted service.
                        </p>
                        <div className="mt-3">
                          <button
                            onClick={() => {
                              const message = `Hi! I'm approaching my notification limit (${usageStats.notifications.percentUsed?.toFixed(1)}% used). I'd like to discuss upgrading my plan.`;
                              const whatsappUrl = `https://wa.me/+919997591828?text=${encodeURIComponent(message)}`;
                              window.open(whatsappUrl, '_blank');
                            }}
                            className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-yellow-800 bg-yellow-100 rounded-md hover:bg-yellow-200 transition-colors"
                          >
                            <WhatsAppIcon />
                            <span className="ml-1">Contact Support</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
              )}

          {/* Billing Period Toggle */}
          <div className="flex justify-center">
            <div className="inline-flex rounded-md shadow-sm">
              <button
                type="button"
                onClick={toggleBillingPeriod}
                className={classNames(
                  billingPeriod === 'monthly'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
                  'relative inline-flex items-center px-4 py-2 rounded-l-md border text-sm font-medium'
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={toggleBillingPeriod}
                className={classNames(
                  billingPeriod === 'yearly'
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50',
                  'relative inline-flex items-center px-4 py-2 rounded-r-md border text-sm font-medium'
                )}
              >
                Yearly
                <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-indigo-100 text-indigo-600">
                  20% off
                </span>
              </button>
            </div>
          </div>

          {/* Plans Grid */}
          <div className="mt-12 space-y-4 sm:mt-16 sm:grid sm:grid-cols-3 sm:gap-6 sm:space-y-0">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={classNames(
                  'divide-y divide-gray-200 rounded-lg border',
                  plan.highlighted 
                    ? 'border-indigo-500 shadow-md scale-105' 
                    : 'border-gray-200',
                  'bg-white'
                )}
              >
                <div className="p-6">
                  <h3 className="text-lg font-semibold leading-6 text-gray-900">
                    {plan.name}
                  </h3>
                  <p className="mt-2 text-sm text-gray-500">{plan.description}</p>
                  <p className="mt-4">
                    <span className="text-4xl font-bold tracking-tight text-gray-900">
                      ${getPrice(plan.price)}
                    </span>
                    <span className="text-base font-medium text-gray-500">
                      /{billingPeriod}
                    </span>
                  </p>
                  <div className="mt-6">
                    <button
                      onClick={() => {
                        if (plan.price === 0) {
                          handlePlanSelection(plan.name);
                        } else {
                          // For paid plans, show contact options
                          const message = `Hi, I'm interested in the ${plan.name} plan for NotifySuite. Can you provide more information about pricing and features?`;
                          const whatsappUrl = `https://wa.me/+919997591828?text=${encodeURIComponent(message)}`;
                          const emailUrl = `mailto:sales@notifysuite.com?subject=Inquiry about ${plan.name} plan&body=${encodeURIComponent(message)}`;
                          
                          // Open WhatsApp in new window
                          window.open(whatsappUrl, '_blank');
                          // Also open email client
                          window.open(emailUrl, '_blank');
                        }
                      }}
                      className={`w-full rounded-lg px-4 py-3 text-sm font-semibold shadow-sm transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        plan.highlighted
                          ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white hover:from-indigo-700 hover:to-indigo-800 focus-visible:outline-indigo-600 shadow-lg hover:shadow-xl transform hover:-translate-y-0.5'
                          : 'bg-gradient-to-r from-gray-50 to-white text-indigo-600 ring-1 ring-inset ring-indigo-200 hover:ring-indigo-300 hover:from-indigo-50 hover:to-white shadow-md hover:shadow-lg transform hover:-translate-y-0.5'
                      }`}
                    >
                      {plan.price === 0 ? (
                        <span className="flex items-center justify-center">
                          <span>Get started</span>
                          <svg className="ml-2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        </span>
                      ) : (
                        <div className="flex items-center justify-center space-x-3">
                          <div className="flex items-center space-x-2">
                            <div className="p-1.5 bg-white/20 rounded-full">
                              <EnvelopeIcon className="w-4 h-4" />
                            </div>
                            <div className="p-1.5 bg-white/20 rounded-full">
                              <WhatsAppIcon />
                            </div>
                          </div>
                          <span className="font-medium">Contact Sales</span>
                        </div>
                      )}
                    </button>
                  </div>
                </div>
                <div className="px-6 pt-6 pb-8">
                  <h4 className="text-sm font-medium text-gray-900">What's included</h4>
                  <ul role="list" className="mt-4 space-y-3">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-start">
                        <div className={`flex-shrink-0 ${feature.included ? 'text-green-500' : 'text-gray-300'}`}>
                          <CheckIcon className="h-5 w-5" />
                        </div>
                        <p className={`ml-3 text-sm ${feature.included ? 'text-gray-700' : 'text-gray-400'}`}>
                          {feature.name}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6 space-y-2 text-sm text-gray-500">
                    {plan.maxNotifications !== undefined && plan.maxNotifications !== -1 && (
                      <p>Up to {plan.maxNotifications.toLocaleString()} notifications/month</p>
                    )}
                    {plan.maxTemplates !== undefined && plan.maxTemplates !== -1 && (
                      <p>Up to {plan.maxTemplates} templates</p>
                    )}
                    {plan.maxProjects !== undefined && plan.maxProjects !== -1 && (
                      <p>Up to {plan.maxProjects} projects</p>
                    )}
                    {plan.maxNotifications === -1 && (
                      <p>Unlimited usage</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* FAQ Section */}
          <div className="mt-16">
            <h2 className="text-2xl font-bold text-gray-900">Frequently asked questions</h2>
            <div className="mt-6 space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900">What counts as a notification?</h3>
                <p className="mt-2 text-gray-600">
                  A notification is any message sent through our platform - whether it's a web push, mobile push, or in-app notification. Each delivery attempt counts as one notification.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-gray-900">Can I upgrade or downgrade at any time?</h3>
                <p className="mt-2 text-gray-600">
                  Yes! You can change your plan at any time. When upgrading, you'll be prorated for the remainder of the billing period. When downgrading, the new rate will apply to your next billing cycle.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-gray-900">What happens if I exceed my plan limits?</h3>
                <p className="mt-2 text-gray-600">
                  We'll notify you when you reach 80% of your monthly limit. If you exceed your limit, you can continue sending notifications at a per-notification rate, or upgrade to a higher plan.
                </p>
              </div>
            </div>
          </div>

          {/* Contact Section */}
          <div className="mt-16 text-center">
            <p className="text-base text-gray-500">
              Need a custom solution? {' '}
              <a href="mailto:sales@NotifySuite.com" className="font-medium text-indigo-600 hover:text-indigo-500">
                Contact our sales team
              </a>
            </p>
          </div>
            </>
          )}
        </div>
      )}

      {/* Floating WhatsApp Button */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          onClick={() => {
            const message = "Hi! I need help with NotifySuite. Can you assist me?";
            const whatsappUrl = `https://wa.me/+919997591828?text=${encodeURIComponent(message)}`;
            window.open(whatsappUrl, '_blank');
          }}
          className="bg-green-500 hover:bg-green-600 text-white p-4 rounded-full shadow-lg hover:shadow-xl transition-all duration-200 transform hover:scale-110 focus:outline-none focus:ring-4 focus:ring-green-300"
          aria-label="Contact us on WhatsApp"
        >
          <div className="relative">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.885 3.488"/>
            </svg>
            {/* Pulse animation */}
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse"></div>
          </div>
        </button>
      </div>

      {/* Billing Management Tab Content */}
      {/* {activeTab === 'billing' && (
        <div className="space-y-6">
             <BillingManagement />
        </div>
      )} */}
    </div>
  )
} 