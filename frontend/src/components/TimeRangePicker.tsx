import React from 'react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';

export type TimeRange = '7d' | '30d' | '90d' | '1y' | 'custom';

interface TimeRangePickerProps {
  selectedRange: TimeRange;
  onRangeChange: (range: TimeRange) => void;
  customStartDate?: string;
  customEndDate?: string;
  onCustomDateChange?: (startDate: string, endDate: string) => void;
}

export function TimeRangePicker({ 
  selectedRange, 
  onRangeChange, 
  customStartDate, 
  customEndDate, 
  onCustomDateChange 
}: TimeRangePickerProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [showCustom, setShowCustom] = React.useState(selectedRange === 'custom');

  const ranges = [
    { value: '7d', label: 'Last 7 days' },
    { value: '30d', label: 'Last 30 days' },
    { value: '90d', label: 'Last 90 days' },
    { value: '1y', label: 'Last year' },
    { value: 'custom', label: 'Custom range' },
  ];

  const handleRangeSelect = (range: TimeRange) => {
    onRangeChange(range);
    setShowCustom(range === 'custom');
    setIsOpen(false);
  };

  const handleCustomDateChange = (type: 'start' | 'end', value: string) => {
    if (onCustomDateChange) {
      if (type === 'start') {
        onCustomDateChange(value, customEndDate || '');
      } else {
        onCustomDateChange(customStartDate || '', value);
      }
    }
  };

  const getDisplayLabel = () => {
    const range = ranges.find(r => r.value === selectedRange);
    if (selectedRange === 'custom' && customStartDate && customEndDate) {
      return `${new Date(customStartDate).toLocaleDateString()} - ${new Date(customEndDate).toLocaleDateString()}`;
    }
    return range?.label || 'Select range';
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center justify-between w-full px-3 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
      >
        <span>{getDisplayLabel()}</span>
        <ChevronDownIcon className="w-4 h-4 ml-2" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-56 bg-white border border-gray-200 rounded-md shadow-lg z-10">
          <div className="py-1">
            {ranges.map((range) => (
              <button
                key={range.value}
                onClick={() => handleRangeSelect(range.value as TimeRange)}
                className={`block w-full text-left px-4 py-2 text-sm hover:bg-gray-100 ${
                  selectedRange === range.value ? 'bg-indigo-50 text-indigo-700' : 'text-gray-700'
                }`}
              >
                {range.label}
              </button>
            ))}
          </div>
          
          {showCustom && (
            <div className="border-t border-gray-200 p-4">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={customStartDate || ''}
                    onChange={(e) => handleCustomDateChange('start', e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    value={customEndDate || ''}
                    onChange={(e) => handleCustomDateChange('end', e.target.value)}
                    className="block w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
} 