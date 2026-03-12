import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useProject } from '../../contexts/ProjectContext'
import { analyticsService } from '../../services/analytics.service'
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area
} from 'recharts'
import { ChartBarIcon, ArrowTrendingUpIcon, UserGroupIcon, BellIcon, CursorArrowRaysIcon, SparklesIcon } from '@heroicons/react/24/outline';
import Skeleton from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import html2canvas from 'html2canvas';

interface Metric {
  id: string
  title: string
  value: number
  change: number
  unit: string
}

interface ABTest {
  id: string
  title: string
  variantA: {
    title: string
    sent: number
    delivered: number
    opened: number
    clicked: number
  }
  variantB: {
    title: string
    sent: number
    delivered: number
    opened: number
    clicked: number
  }
  startDate: string
  endDate: string
  status: 'running' | 'completed'
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042']

const abTests: ABTest[] = [
  {
    id: '1',
    title: 'Welcome Message Test',
    variantA: {
      title: 'Welcome to NotifySuite!',
      sent: 1000,
      delivered: 980,
      opened: 450,
      clicked: 120
    },
    variantB: {
      title: 'Get Started with NotifySuite',
      sent: 1000,
      delivered: 975,
      opened: 520,
      clicked: 150
    },
    startDate: '2024-03-15',
    endDate: '2024-03-22',
    status: 'completed'
  },
  {
    id: '2',
    title: 'Promotion Test',
    variantA: {
      title: 'Special Offer Inside!',
      sent: 500,
      delivered: 490,
      opened: 210,
      clicked: 45
    },
    variantB: {
      title: 'Limited Time Offer!',
      sent: 500,
      delivered: 485,
      opened: 230,
      clicked: 55
    },
    startDate: '2024-03-20',
    endDate: '2024-03-27',
    status: 'running'
  }
]

function getDateRange(timeRange: '7d' | '30d' | '90d') {
  const end = new Date()
  const start = new Date()
  if (timeRange === '7d') start.setDate(end.getDate() - 6)
  else if (timeRange === '30d') start.setDate(end.getDate() - 29)
  else if (timeRange === '90d') start.setDate(end.getDate() - 89)
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10)
  }
}

type DeliverySeriesKey = 'delivered' | 'failed' | 'pending';
type EngagementSeriesKey = 'opens' | 'clicks' | 'conversions';

export default function Analytics() {
  const { projectId, environment } = useProject()
  const [timeRange, setTimeRange] = useState<'7d' | '30d' | '90d'>('30d')
  const [summary, setSummary] = useState<any>(null)
  const [deliveryData, setDeliveryData] = useState<any[]>([])
  const [engagementData, setEngagementData] = useState<any[]>([])
  const [platformData, setPlatformData] = useState<any[]>([])
  const [recentPerformance, setRecentPerformance] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [visibleDeliverySeries, setVisibleDeliverySeries] = useState<Record<DeliverySeriesKey, boolean>>({ delivered: true, failed: true, pending: true });
  const [visibleEngagementSeries, setVisibleEngagementSeries] = useState<Record<EngagementSeriesKey, boolean>>({ opens: true, clicks: true, conversions: true });
  const [customStartDate, setCustomStartDate] = useState<Date | null>(null);
  const [customEndDate, setCustomEndDate] = useState<Date | null>(null);

  const metricIcons = [
    BellIcon, // Total Notifications
    ArrowTrendingUpIcon, // Delivery Rate
    CursorArrowRaysIcon, // Open Rate
    SparklesIcon, // Click Rate
    ChartBarIcon, // Conversion Rate
    UserGroupIcon, // Active Users
  ];

  useEffect(() => {
    if (!projectId) return
    setLoading(true)
    setError(null)
    const { startDate, endDate } = customStartDate && customEndDate
      ? { startDate: customStartDate.toISOString().slice(0, 10), endDate: customEndDate.toISOString().slice(0, 10) }
      : getDateRange(timeRange);
    const filters = { startDate, endDate }
    Promise.all([
      analyticsService.summary(projectId, environment, filters),
      analyticsService.deliveryPerformance(projectId, environment, filters),
      analyticsService.engagement(projectId, environment, filters),
      analyticsService.platformDistribution(projectId, environment, filters),
      analyticsService.recentPerformance(projectId, environment, filters),
    ])
      .then(([summaryResp, delivery, engagement, platform, recent]) => {
        console.log(summaryResp)
        setSummary(summaryResp?.data)
        setDeliveryData(Array.isArray(delivery?.data)
          ? delivery.data.map(d => ({
              ...d,
              delivered: Number(d.delivered),
              failed: Number(d.failed),
              pending: Number(d.pending),
            }))
          : []
        );
        setEngagementData(Array.isArray(engagement?.data)
          ? engagement.data.map(d => ({
              ...d,
              opens: Number(d.opens),
              clicks: Number(d.clicks),
              conversions: Number(d.conversions),
            }))
          : []
        );
        setPlatformData(Array.isArray(platform?.data) ? platform.data : []);
        setRecentPerformance(Array.isArray(recent?.data) ? recent.data : []);
      })
      .catch(() => setError('Failed to load analytics'))
      .finally(() => setLoading(false))
  }, [projectId, environment, timeRange])

  // Metrics mapping for cards
  const metrics = summary ? [
    {
      id: '1',
      title: 'Total Notifications',
      value: summary.totalNotifications,
      change: summary.totalNotificationsChange,
      unit: 'notifications'
    },
    {
      id: '2',
      title: 'Delivery Rate',
      value: summary.deliveryRate,
      change: summary.deliveryRateChange,
      unit: '%'
    },
    {
      id: '3',
      title: 'Open Rate',
      value: summary.openRate,
      change: summary.openRateChange,
      unit: '%'
    },
    {
      id: '4',
      title: 'Click Rate',
      value: summary.clickRate,
      change: summary.clickRateChange,
      unit: '%'
    },
    {
      id: '5',
      title: 'Conversion Rate',
      value: summary.conversionRate,
      change: summary.conversionRateChange,
      unit: '%'
    },
    {
      id: '6',
      title: 'Active Users',
      value: summary.activeUsers,
      change: summary.activeUsersChange,
      unit: 'users'
    }
  ] : []

  // Utility to export CSV
  function exportCSV(data: Record<string, any>[], filename: string) {
    if (!data.length) return;
    const keys = Object.keys(data[0]);
    const csv = [keys.join(',')].concat(data.map((row: Record<string, any>) => keys.map(k => row[k]).join(','))).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Utility to export chart as PNG
  async function exportChartAsPNG(chartId: string, filename: string) {
    const chart = document.getElementById(chartId);
    if (!chart) return;
    const canvas = await html2canvas(chart);
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL();
    link.click();
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Notification Analytics</h1>
        <select
          value={timeRange}
          onChange={(e) => setTimeRange(e.target.value as any)}
          className="rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
        >
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
          <option value="90d">Last 90 days</option>
        </select>
      </div>
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white rounded-lg shadow-md p-6">
              <Skeleton height={24} width={120} style={{ marginBottom: 8 }} />
              <Skeleton height={32} width={80} />
              <Skeleton height={16} width={100} style={{ marginTop: 8 }} />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-16 text-red-500">{error}</div>
      ) : (
        <>
          <div className="flex items-center gap-4 mb-4">
            <DatePicker
              selected={customStartDate ?? undefined}
              onChange={date => setCustomStartDate(date as Date | null)}
              selectsStart
              startDate={customStartDate ?? undefined}
              endDate={customEndDate ?? undefined}
              placeholderText="Start date"
              className="rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 px-2 py-1"
            />
            <DatePicker
              selected={customEndDate ?? undefined}
              onChange={date => setCustomEndDate(date as Date | null)}
              selectsEnd
              startDate={customStartDate ?? undefined}
              endDate={customEndDate ?? undefined}
              minDate={customStartDate ?? undefined}
              placeholderText="End date"
              className="rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 px-2 py-1"
            />
            <button
              className="ml-2 px-3 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700"
              onClick={() => { setCustomStartDate(null); setCustomEndDate(null); }}
            >
              Reset
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            {metrics.map((metric, idx) => {
              const Icon = metricIcons[idx];
              return (
                <div
                  key={metric.id}
                  className="bg-white rounded-lg shadow-md p-6 transition-transform transform hover:scale-105 hover:shadow-lg group"
                >
                  <div className="flex items-center mb-2">
                    <Icon className="h-6 w-6 text-indigo-500 mr-2 group-hover:text-indigo-700 transition-colors" />
                    <h3 className="text-sm font-medium text-gray-500">{metric.title}</h3>
                  </div>
                  <div className="mt-2 flex items-baseline">
                    <p className="text-2xl font-semibold text-gray-900">
                      {['%', 'percent', 'rate'].some(u => metric.unit.includes(u.toLowerCase())) && typeof metric.value === 'number'
                        ? Number(metric.value).toFixed(2)
                        : metric.value}
                    </p>
                    <span className="ml-2 text-sm text-gray-500">{metric.unit}</span>
                  </div>
                  <div className="mt-2">
                    <span className={`inline-flex items-center text-sm font-medium ${
                      metric.change > 0 ? 'text-green-600' : metric.change < 0 ? 'text-red-600' : 'text-gray-500'
                    }`}>
                      {metric.change > 0 ? (
                        <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
                        </svg>
                      ) : metric.change < 0 ? (
                        <svg className="h-4 w-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M14.707 10.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 12.586V5a1 1 0 012 0v7.586l2.293-2.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      ) : null}
                      {Math.abs(metric.change)}%
                    </span>
                    <span className="ml-2 text-sm text-gray-500">vs previous period</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Delivery Performance</h2>
              <div className="flex items-center justify-between mb-2">
                <div className="flex gap-2">
                  <button onClick={() => exportCSV(deliveryData, 'delivery_performance.csv')} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-xs">Export CSV</button>
                  <button onClick={() => exportChartAsPNG('delivery-chart', 'delivery_performance.png')} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-xs">Download PNG</button>
                </div>
                <div className="flex gap-2">
                  {(Object.keys(visibleDeliverySeries) as DeliverySeriesKey[]).map(key => (
                    <button
                      key={key}
                      onClick={() => setVisibleDeliverySeries(s => ({ ...s, [key]: !s[key] }))}
                      className={`px-2 py-1 rounded text-xs ${visibleDeliverySeries[key] ? 'bg-indigo-500 text-white' : 'bg-gray-200 text-gray-500'}`}
                    >
                      {key.charAt(0).toUpperCase() + key.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div id="delivery-chart" className="h-64">
                {deliveryData.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-gray-400">
                    <ChartBarIcon className="h-10 w-10 mr-2" />
                    <span>No delivery data available</span>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deliveryData} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip
                        formatter={(value, name) => [value, typeof name === 'string' ? name.charAt(0).toUpperCase() + name.slice(1) : name]}
                        labelStyle={{ fontWeight: 'bold' }}
                        contentStyle={{ background: '#fff', borderRadius: 8, border: '1px solid #eee' }}
                      />
                      <Legend />
                      {visibleDeliverySeries.delivered && <Bar dataKey="delivered" fill="#00C49F" name="Delivered" isAnimationActive={true} />}
                      {visibleDeliverySeries.failed && <Bar dataKey="failed" fill="#FF8042" name="Failed" isAnimationActive={true} />}
                      {visibleDeliverySeries.pending && <Bar dataKey="pending" fill="#FFBB28" name="Pending" isAnimationActive={true} />}
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">User Engagement</h2>
              <div className="flex items-center justify-between mb-2">
                <div className="flex gap-2">
                  <button onClick={() => exportCSV(engagementData, 'user_engagement.csv')} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-xs">Export CSV</button>
                  <button onClick={() => exportChartAsPNG('engagement-chart', 'user_engagement.png')} className="px-2 py-1 rounded bg-gray-100 hover:bg-gray-200 text-xs">Download PNG</button>
                </div>
                <div className="flex gap-2">
                  {(Object.keys(visibleEngagementSeries) as EngagementSeriesKey[]).map(key => (
                    <button
                      key={key}
                      onClick={() => setVisibleEngagementSeries(s => ({ ...s, [key]: !s[key] }))}
                      className={`px-2 py-1 rounded text-xs ${visibleEngagementSeries[key] ? 'bg-indigo-500 text-white' : 'bg-gray-200 text-gray-500'}`}
                    >
                      {key.charAt(0).toUpperCase() + key.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div id="engagement-chart" className="h-64">
                {engagementData.length === 0 ? (
                  <div className="flex items-center justify-center h-full text-gray-400">
                    <SparklesIcon className="h-10 w-10 mr-2" />
                    <span>No engagement data available</span>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={engagementData} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip
                        formatter={(value, name) => [value, typeof name === 'string' ? name.charAt(0).toUpperCase() + name.slice(1) : name]}
                        labelStyle={{ fontWeight: 'bold' }}
                        contentStyle={{ background: '#fff', borderRadius: 8, border: '1px solid #eee' }}
                      />
                      <Legend />
                      {visibleEngagementSeries.opens && <Area type="monotone" dataKey="opens" stroke="#8884d8" fill="#8884d8" name="Opens" isAnimationActive={true} />}
                      {visibleEngagementSeries.clicks && <Area type="monotone" dataKey="clicks" stroke="#FFBB28" fill="#FFBB28" name="Clicks" isAnimationActive={true} />}
                      {visibleEngagementSeries.conversions && <Area type="monotone" dataKey="conversions" stroke="#00C49F" fill="#00C49F" name="Conversions" isAnimationActive={true} />}
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Platform Distribution</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={platformData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {platformData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Recent Performance</h2>
              <div className="space-y-4">
                {recentPerformance.map((day: any, index: number) => (
                  <div key={index} className="flex items-center justify-between">
                    <span className="text-gray-600">{day.name}</span>
                    <div className="flex items-center space-x-4">
                      <span className="text-green-600">{day.delivered} delivered</span>
                      {day.failed > 0 && (
                        <span className="text-red-600">{day.failed} failed</span>
                      )}
                      {day.pending > 0 && (
                        <span className="text-yellow-600">{day.pending} pending</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">A/B Tests</h2>
            <div className="space-y-6">
              {abTests.map((test) => (
                <div key={test.id} className="border rounded-lg p-4">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-md font-medium text-gray-900">{test.title}</h3>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      test.status === 'running' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'
                    }`}>
                      {test.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="border rounded-lg p-4">
                      <h4 className="text-sm font-medium text-gray-900 mb-2">Variant A: {test.variantA.title}</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Sent</span>
                          <span className="text-sm font-medium">{test.variantA.sent}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Delivered</span>
                          <span className="text-sm font-medium">{test.variantA.delivered}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Opened</span>
                          <span className="text-sm font-medium">{test.variantA.opened}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Clicked</span>
                          <span className="text-sm font-medium">{test.variantA.clicked}</span>
                        </div>
                      </div>
                    </div>
                    <div className="border rounded-lg p-4">
                      <h4 className="text-sm font-medium text-gray-900 mb-2">Variant B: {test.variantB.title}</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Sent</span>
                          <span className="text-sm font-medium">{test.variantB.sent}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Delivered</span>
                          <span className="text-sm font-medium">{test.variantB.delivered}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Opened</span>
                          <span className="text-sm font-medium">{test.variantB.opened}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-sm text-gray-500">Clicked</span>
                          <span className="text-sm font-medium">{test.variantB.clicked}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 text-sm text-gray-500">
                    {test.status === 'running' ? (
                      <span>Test running from {new Date(test.startDate).toLocaleDateString()} to {new Date(test.endDate).toLocaleDateString()}</span>
                    ) : (
                      <span>Test completed on {new Date(test.endDate).toLocaleDateString()}</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
} 