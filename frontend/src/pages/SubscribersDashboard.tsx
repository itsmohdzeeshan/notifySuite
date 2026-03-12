import React, { useState, useEffect } from 'react';
import { SubscriberSummaryCards } from '../components/SubscriberSummaryCards';
import { SubscriberGrowthChart } from '../components/SubscriberGrowthChart';
import { SubscriberTopCountriesChart } from '../components/SubscriberTopCountriesChart';
import { SubscriberPlatformChart } from '../components/SubscriberPlatformChart';
import { SubscriberTable } from '../components/SubscriberTable';
import { TimeRangePicker, TimeRange } from '../components/TimeRangePicker';
import { Subscriber, SubscriberStatus } from '../types/subscriber';
import { SubscriberService } from '../services/subscriber.service';
import { useParams } from 'react-router-dom';
import { useToast } from '../contexts/ToastContext';
import { TableCellsIcon, ChartBarIcon } from '@heroicons/react/24/outline';

export function SubscribersDashboard() {
  const { projectId } = useParams<{ projectId: string }>();
  const { showToast } = useToast();
  
  const [timeRange, setTimeRange] = useState<TimeRange>('30d');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  
  // Filter states
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [selectedPlatform, setSelectedPlatform] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  
  // View toggle
  const [showTable, setShowTable] = useState(false);
  
  // Subscriber data
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [subscribersLoading, setSubscribersLoading] = useState(false);

  // Analytics data
  const [growthData, setGrowthData] = useState<any[]>([]);
  const [countryData, setCountryData] = useState<any[]>([]);
  const [platformData, setPlatformData] = useState<any[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Summary data
  const [summaryData, setSummaryData] = useState({
    totalSubscribers: 0,
    newSubscribers: 0,
    todaySubscribers: 0, // Add today's subscribers field
    churnedSubscribers: 0, // Not available in summary API yet
    activeSubscribers: 0,  // Not available in summary API yet
    growthRate: 0
  });
  const [summaryLoading, setSummaryLoading] = useState(false);

  // Fetch analytics data
  useEffect(() => {
    if (!projectId) return;
    setAnalyticsLoading(true);
    Promise.all([
      SubscriberService.getGrowthAnalytics(projectId, timeRange),
      SubscriberService.getCountryAnalytics(projectId, timeRange),
      SubscriberService.getPlatformAnalytics(projectId, timeRange),
    ])
      .then(([growth, countries, platforms]) => {
        setGrowthData(growth);
        setCountryData(countries);
        setPlatformData(platforms);
      })
      .catch((_err) => {
        setGrowthData([]);
        setCountryData([]);
        setPlatformData([]);
        showToast('Failed to fetch analytics data', 'error');
      })
      .finally(() => setAnalyticsLoading(false));
  }, [projectId, timeRange]);

  // Fetch summary analytics
  useEffect(() => {
    if (!projectId) return;
    setSummaryLoading(true);
    SubscriberService.getSummaryAnalytics(projectId)
      .then((data) => {
        setSummaryData(prev => ({
          ...prev,
          totalSubscribers: data.total,
          newSubscribers: data.month,
          todaySubscribers: data.today, // Set today's subscribers
          churnedSubscribers: 0, // TODO: Add if backend supports
          activeSubscribers: 0,  // TODO: Add if backend supports
          growthRate: 0 // TODO: Calculate if needed
        }));
      })
      .catch(() => {
        showToast('Failed to fetch summary analytics', 'error');
        setSummaryData(prev => ({ ...prev, totalSubscribers: 0, newSubscribers: 0, todaySubscribers: 0 }));
      })
      .finally(() => setSummaryLoading(false));
  }, [projectId]);

  // Fetch subscribers for table view
  const fetchSubscribers = async () => {
    if (!projectId) return;
    setSubscribersLoading(true);
    try {
      const { data } = await SubscriberService.getSubscribers(projectId, 100);
      setSubscribers(Array.isArray(data) ? data : []);
    } catch (error) {
      showToast('Failed to fetch subscribers', 'error');
      setSubscribers([]);
    } finally {
      setSubscribersLoading(false);
    }
  };

  // Fetch subscribers when table is shown
  useEffect(() => {
    if (showTable) {
      fetchSubscribers();
    }
  }, [showTable, projectId]);

  const handleCountryClick = (country: string) => {
    setSelectedCountry(selectedCountry === country ? '' : country);
    setSelectedPlatform(''); // Clear other filters
    setSelectedDate('');
  };

  const handlePlatformClick = (platform: string) => {
    setSelectedPlatform(selectedPlatform === platform ? '' : platform);
    setSelectedCountry(''); // Clear other filters
    setSelectedDate('');
  };

  const handleDateClick = (date: string) => {
    setSelectedDate(selectedDate === date ? '' : date);
    setSelectedCountry(''); // Clear other filters
    setSelectedPlatform('');
  };

  const handleCustomDateChange = (startDate: string, endDate: string) => {
    setCustomStartDate(startDate);
    setCustomEndDate(endDate);
  };

  const handleStatusChange = async (subscriberId: string, newStatus: SubscriberStatus) => {
    try {
      await SubscriberService.updateSubscriberStatus(projectId!, subscriberId, newStatus);
      setSubscribers(prev => prev.map(sub => 
        sub.id === subscriberId ? { ...sub, status: newStatus } : sub
      ));
      showToast('Subscriber status updated successfully', 'success');
    } catch (error) {
      showToast('Failed to update subscriber status', 'error');
    }
  };

  const handleDelete = async (subscriberId: string) => {
    try {
      await SubscriberService.deleteSubscriber(projectId!, subscriberId);
      setSubscribers(prev => prev.filter(sub => sub.id !== subscriberId));
      showToast('Subscriber deleted successfully', 'success');
    } catch (error) {
      showToast('Failed to delete subscriber', 'error');
    }
  };

  const handleAddSubscriber = () => {
    // TODO: Implement add subscriber modal
    showToast('Add subscriber functionality coming soon', 'info');
  };

  // Filter data based on selections
  const getFilteredData = () => {
    let filtered = {
      growth: growthData,
      countries: countryData,
      platforms: platformData
    };
    return filtered;
  };

  const filteredData = getFilteredData();

  // Create filters object for table
  const tableFilters = {
    country: selectedCountry || undefined,
    platform: selectedPlatform || undefined,
    date: selectedDate || undefined
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Subscribers</h1>
          <p className="text-gray-600">Monitor your subscriber growth, engagement, and distribution</p>
        </div>
        {/* Controls */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex space-x-4">
            <button
              onClick={() => setShowTable(false)}
              className={`inline-flex items-center px-4 py-2 rounded-md text-sm font-medium ${
                !showTable 
                  ? 'bg-indigo-600 text-white' 
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              <ChartBarIcon className="w-4 h-4 mr-2" />
              Analytics
            </button>
            <button
              onClick={() => setShowTable(true)}
              className={`inline-flex items-center px-4 py-2 rounded-md text-sm font-medium ${
                showTable 
                  ? 'bg-indigo-600 text-white' 
                  : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-50'
              }`}
            >
              <TableCellsIcon className="w-4 h-4 mr-2" />
              Manage Subscribers
            </button>
          </div>
          {!showTable && (
            <TimeRangePicker
              selectedRange={timeRange}
              onRangeChange={setTimeRange}
              customStartDate={customStartDate}
              customEndDate={customEndDate}
              onCustomDateChange={handleCustomDateChange}
            />
          )}
        </div>
        {!showTable ? (
          <>
            {/* Summary Cards */}
            <SubscriberSummaryCards {...summaryData} />
            {/* Charts Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {/* Growth Chart - Full Width */}
              <div className="lg:col-span-2">
                <SubscriberGrowthChart
                  data={filteredData.growth}
                  onDataPointClick={handleDateClick}
                  selectedDate={selectedDate}
                />
              </div>
              {/* Country and Platform Charts */}
              <SubscriberTopCountriesChart
                data={filteredData.countries}
                onCountryClick={handleCountryClick}
                selectedCountry={selectedCountry}
              />
              <SubscriberPlatformChart
                data={filteredData.platforms}
                onPlatformClick={handlePlatformClick}
                selectedPlatform={selectedPlatform}
              />
            </div>
            {/* Active Filters Display */}
            {(selectedCountry || selectedPlatform || selectedDate) && (
              <div className="bg-white rounded-lg shadow p-4 mb-6">
                <h3 className="font-medium text-gray-900 mb-2">Active Filters</h3>
                <div className="flex flex-wrap gap-2">
                  {selectedCountry && (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                      Country: {selectedCountry}
                      <button
                        onClick={() => setSelectedCountry('')}
                        className="ml-2 text-blue-600 hover:text-blue-800"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {selectedPlatform && (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                      Platform: {selectedPlatform}
                      <button
                        onClick={() => setSelectedPlatform('')}
                        className="ml-2 text-green-600 hover:text-green-800"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  {selectedDate && (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-800">
                      Date: {new Date(selectedDate).toLocaleDateString()}
                      <button
                        onClick={() => setSelectedDate('')}
                        className="ml-2 text-purple-600 hover:text-purple-800"
                      >
                        ×
                      </button>
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setSelectedCountry('');
                      setSelectedPlatform('');
                      setSelectedDate('');
                    }}
                    className="text-sm text-gray-500 hover:text-gray-700 underline"
                  >
                    Clear all filters
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          /* Subscriber Table View */
          <SubscriberTable
            subscribers={subscribers}
            loading={subscribersLoading}
            onStatusChange={handleStatusChange}
            onDelete={handleDelete}
            onAddSubscriber={handleAddSubscriber}
          />
        )}
      </div>
    </div>
  );
} 