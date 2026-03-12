import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell, BarChart, Bar
} from 'recharts';
import { ArrowTrendingUpIcon, CheckCircleIcon as CheckIcon, XCircleIcon as FailIcon, UsersIcon, CursorArrowRaysIcon, SparklesIcon, ChartBarIcon } from '@heroicons/react/24/solid';
import { analyticsService } from '../../services/analytics.service';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

const COLORS = ['#2563eb', '#22c55e', '#ef4444', '#f59e42', '#a855f7'];

function formatNumber(num: number) {
  return new Intl.NumberFormat().format(num);
}

export default function CampaignAnalytics() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<any>(null);
  const [timeSeries, setTimeSeries] = useState<any[]>([]);
  const [deviceBreakdown, setDeviceBreakdown] = useState<any[]>([]);
  const [funnel, setFunnel] = useState<any[]>([]);
  const [campaignsPerDay, setCampaignsPerDay] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<[Date | null, Date | null]>([null, null]);
  const [startDate, endDate] = dateRange;

  useEffect(() => {
    if (!projectId) return;
    // Only fetch if both dates are selected, or both are null (all time)
    if ((startDate && endDate) || (!startDate && !endDate)) {
      setLoading(true);
      const params: any = {};
      if (startDate) params.startDate = startDate.toISOString().slice(0, 10);
      if (endDate) params.endDate = endDate.toISOString().slice(0, 10);
      analyticsService.projectCampaignAnalytics(projectId, params)
        .then(data => {
          setStats(data);
          setTimeSeries(data.timeSeries || []);
          setDeviceBreakdown(data.deviceBreakdown || []);
          setFunnel(data.funnel || []);
          setCampaignsPerDay(data.campaignsPerDay || []);
          setError(null);
        })
        .catch(() => setError('Failed to load analytics'))
        .finally(() => setLoading(false));
    }
  }, [projectId, startDate, endDate]);

  // Helper: placeholder data for loading
  const placeholderStats = {
    sent: 0, delivered: 0, failed: 0, openRate: 0, clickRate: 0
  };
  const placeholderTimeSeries: any[] = [];
  const placeholderDeviceBreakdown: any[] = [];
  const placeholderFunnel: any[] = [];
  const placeholderCampaignsPerDay: any[] = [];

  const displayStats = loading ? placeholderStats : stats;
  const displayTimeSeries = loading ? placeholderTimeSeries : timeSeries;
  const displayDeviceBreakdown = loading ? placeholderDeviceBreakdown : deviceBreakdown;
  const displayFunnel = loading ? placeholderFunnel : funnel;
  const displayCampaignsPerDay = loading ? placeholderCampaignsPerDay : campaignsPerDay;

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-8">
      <button
        onClick={() => navigate(`/projects/${projectId}/campaigns`)}
        className="mb-4 text-blue-600 hover:underline"
      >
        ← Back to Campaigns
      </button>
      <h1 className="text-2xl font-semibold text-gray-900 mb-6">Project Campaign Analytics</h1>
      <div className="mb-8 text-gray-500 text-sm">Project ID: <span className="font-mono text-gray-700">{projectId}</span></div>

      {/* Date Range Picker */}
      <div className="mb-8 flex items-center space-x-4">
        <span className="text-sm text-gray-700 font-medium">Date Range:</span>
        <DatePicker
          selectsRange
          startDate={startDate}
          endDate={endDate}
          onChange={(update) => setDateRange(update)}
          isClearable={true}
          maxDate={new Date()}
          className="border border-gray-300 rounded px-2 py-1 text-sm"
          placeholderText="Select date range"
        />
      </div>

      {/* Stats and Charts Area */}
      <div className="relative">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 z-10">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-indigo-500"></div>
          </div>
        )}
        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-6 gap-4 mb-8">
          <div className="flex items-center bg-blue-50 rounded-lg p-4 shadow-sm">
            <ArrowTrendingUpIcon className="h-7 w-7 text-blue-600 mr-3" />
            <div>
              <div className="text-lg font-bold text-blue-700">{formatNumber(displayStats.sent)}</div>
              <div className="text-xs text-blue-700 font-medium">Sent</div>
            </div>
          </div>
          <div className="flex items-center bg-green-50 rounded-lg p-4 shadow-sm">
            <CheckIcon className="h-7 w-7 text-green-600 mr-3" />
            <div>
              <div className="text-lg font-bold text-green-700">{formatNumber(displayStats.delivered)}</div>
              <div className="text-xs text-green-700 font-medium">Delivered</div>
            </div>
          </div>
          <div className="flex items-center bg-red-50 rounded-lg p-4 shadow-sm">
            <FailIcon className="h-7 w-7 text-red-600 mr-3" />
            <div>
              <div className="text-lg font-bold text-red-700">{formatNumber(displayStats.failed)}</div>
              <div className="text-xs text-red-700 font-medium">Failed</div>
            </div>
          </div>
          <div className="flex items-center bg-yellow-50 rounded-lg p-4 shadow-sm">
            <CursorArrowRaysIcon className="h-7 w-7 text-yellow-600 mr-3" />
            <div>
              <div className="text-lg font-bold text-yellow-700">{displayStats.openRate?.toFixed(1)}%</div>
              <div className="text-xs text-yellow-700 font-medium">Open Rate</div>
            </div>
          </div>
          <div className="flex items-center bg-purple-50 rounded-lg p-4 shadow-sm">
            <SparklesIcon className="h-7 w-7 text-purple-600 mr-3" />
            <div>
              <div className="text-lg font-bold text-purple-700">{displayStats.clickRate?.toFixed(1)}%</div>
              <div className="text-xs text-purple-700 font-medium">Click Rate</div>
            </div>
          </div>
          <div className="flex items-center bg-indigo-50 rounded-lg p-4 shadow-sm">
            <ChartBarIcon className="h-7 w-7 text-indigo-600 mr-3" />
            <div>
              <div className="text-lg font-bold text-indigo-700">{formatNumber(displayCampaignsPerDay.reduce((sum, day) => sum + day.count, 0))}</div>
              <div className="text-xs text-indigo-700 font-medium">Total Campaigns</div>
            </div>
          </div>
        </div>

        {/* Time Series Chart */}
        <div className="bg-white shadow rounded-lg p-6 mb-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Delivery & Engagement Over Time</h2>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={displayTimeSeries} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorSent" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#2563eb" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorDelivered" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22c55e" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorFailed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorOpened" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e42" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#f59e42" stopOpacity={0}/>
                </linearGradient>
                <linearGradient id="colorClicked" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#a855f7" stopOpacity={0.8}/>
                  <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis dataKey="date" />
              <YAxis />
              <CartesianGrid strokeDasharray="3 3" />
              <Tooltip />
              <Legend />
              <Area type="monotone" dataKey="sent" stroke="#2563eb" fillOpacity={1} fill="url(#colorSent)" />
              <Area type="monotone" dataKey="delivered" stroke="#22c55e" fillOpacity={1} fill="url(#colorDelivered)" />
              <Area type="monotone" dataKey="failed" stroke="#ef4444" fillOpacity={1} fill="url(#colorFailed)" />
              <Area type="monotone" dataKey="opened" stroke="#f59e42" fillOpacity={1} fill="url(#colorOpened)" />
              <Area type="monotone" dataKey="clicked" stroke="#a855f7" fillOpacity={1} fill="url(#colorClicked)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Campaigns Per Day Chart */}
        <div className="bg-white shadow rounded-lg p-6 mb-8">
          <h2 className="text-lg font-medium text-gray-900 mb-4">Campaigns Sent Per Day</h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={displayCampaignsPerDay} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis allowDecimals={false} />
              <Tooltip formatter={(value: number) => [value, 'Campaigns']} />
              <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Device/Channel Breakdown & Funnel */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Device/Channel Breakdown</h2>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={displayDeviceBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                  {displayDeviceBreakdown.map((entry, idx) => (
                    <Cell key={`cell-${idx}`} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => formatNumber(value)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
          {/* Engagement Funnel */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-lg font-medium text-gray-900 mb-4">Engagement Funnel</h2>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={displayFunnel} layout="vertical" margin={{ left: 30 }}>
                <XAxis type="number" hide />
                <YAxis dataKey="step" type="category" width={90} />
                <Bar dataKey="value" fill="#2563eb" barSize={28} radius={[8, 8, 8, 8]}>
                  {displayFunnel.map((entry, idx) => (
                    <Cell key={`cell-funnel-${idx}`} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Bar>
                <Tooltip formatter={(value: number) => formatNumber(value)} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-8 text-center text-red-500">{error}</div>
      )}
      {!loading && !stats && !error && (
        <div className="p-8 text-center text-gray-500">No analytics data available.</div>
      )}
    </div>
  );
} 