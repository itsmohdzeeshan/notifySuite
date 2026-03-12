import React from 'react';
import { 
  UserGroupIcon, 
  UserPlusIcon, 
  UserMinusIcon, 
  ChartBarIcon,
  CalendarIcon // Add calendar icon for today's subscribers
} from '@heroicons/react/24/outline';

interface SummaryCardProps {
  title: string;
  value: string | number;
  change?: number;
  changeLabel?: string;
  icon: React.ReactNode;
  color: string;
}

function SummaryCard({ title, value, change, changeLabel, icon, color }: SummaryCardProps) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{title}</p>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          {change !== undefined && (
            <div className="flex items-center mt-1">
              <span className={`text-sm font-medium ${
                change >= 0 ? 'text-green-600' : 'text-red-600'
              }`}>
                {change >= 0 ? '▲' : '▼'} {Math.abs(change)}
              </span>
              {changeLabel && (
                <span className="text-sm text-gray-500 ml-1">{changeLabel}</span>
              )}
            </div>
          )}
        </div>
        <div className={`p-3 rounded-full ${color}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

interface SubscriberSummaryCardsProps {
  totalSubscribers: number;
  newSubscribers: number;
  todaySubscribers: number; // Add today's subscribers prop
  churnedSubscribers: number;
  activeSubscribers: number;
  growthRate: number;
}

export function SubscriberSummaryCards({
  totalSubscribers,
  newSubscribers,
  todaySubscribers, // Add today's subscribers parameter
  churnedSubscribers,
  activeSubscribers,
  growthRate
}: SubscriberSummaryCardsProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
      <SummaryCard
        title="Total Subscribers"
        value={totalSubscribers.toLocaleString()}
        change={growthRate}
        changeLabel="from last month"
        icon={<UserGroupIcon className="w-6 h-6 text-white" />}
        color="bg-blue-500"
      />
      <SummaryCard
        title="New This Month"
        value={newSubscribers.toLocaleString()}
        icon={<UserPlusIcon className="w-6 h-6 text-white" />}
        color="bg-green-500"
      />
      <SummaryCard
        title="Today's Subscribers"
        value={todaySubscribers.toLocaleString()}
        icon={<CalendarIcon className="w-6 h-6 text-white" />}
        color="bg-orange-500"
      />
      {/* <SummaryCard
        title="Churned This Month"
        value={churnedSubscribers.toLocaleString()}
        icon={<UserMinusIcon className="w-6 h-6 text-white" />}
        color="bg-red-500"
      />
      <SummaryCard
        title="Active Subscribers"
        value={activeSubscribers.toLocaleString()}
        icon={<ChartBarIcon className="w-6 h-6 text-white" />}
        color="bg-purple-500"
      /> */}
    </div>
  );
} 