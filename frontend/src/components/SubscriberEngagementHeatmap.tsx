import React from 'react';

interface HeatmapData {
  date: string;
  count: number;
  dayOfWeek: number;
  weekOfYear: number;
}

interface SubscriberEngagementHeatmapProps {
  data: HeatmapData[];
  onDateClick?: (date: string) => void;
  selectedDate?: string;
}

export function SubscriberEngagementHeatmap({ data, onDateClick, selectedDate }: SubscriberEngagementHeatmapProps) {
  const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  
  // Group data by week
  const weeks = data.reduce((acc, item) => {
    if (!acc[item.weekOfYear]) {
      acc[item.weekOfYear] = [];
    }
    acc[item.weekOfYear].push(item);
    return acc;
  }, {} as Record<number, HeatmapData[]>);

  // Find max count for color scaling
  const maxCount = Math.max(...data.map(d => d.count));

  const getColor = (count: number) => {
    if (count === 0) return '#f3f4f6';
    const intensity = Math.min(count / maxCount, 1);
    const hue = 210; // Blue hue
    const saturation = 80;
    const lightness = 100 - (intensity * 40); // 60-100 range
    return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
  };

  const handleDateClick = (date: string) => {
    if (onDateClick) {
      onDateClick(date);
    }
  };

  return (
    <div className="bg-white rounded shadow p-4 mb-6">
      <div className="font-medium mb-4">Engagement Heatmap (Last 12 Weeks)</div>
      <div className="overflow-x-auto">
        <div className="inline-block min-w-full">
          {/* Day labels */}
          <div className="flex mb-2">
            <div className="w-8"></div>
            {daysOfWeek.map(day => (
              <div key={day} className="w-8 text-center text-xs text-gray-500 font-medium">
                {day}
              </div>
            ))}
          </div>
          
          {/* Heatmap grid */}
          <div className="space-y-1">
            {Object.entries(weeks).map(([week, weekData]) => (
              <div key={week} className="flex">
                <div className="w-8 text-xs text-gray-500 flex items-center justify-center">
                  W{week}
                </div>
                <div className="flex space-x-1">
                  {daysOfWeek.map((_, dayIndex) => {
                    const dayData = weekData.find(d => d.dayOfWeek === dayIndex);
                    const count = dayData?.count || 0;
                    const date = dayData?.date;
                    
                    return (
                      <div
                        key={dayIndex}
                        className={`w-8 h-8 rounded-sm border border-gray-200 cursor-pointer transition-all duration-200 hover:scale-110 ${
                          selectedDate === date ? 'ring-2 ring-blue-500 ring-offset-1' : ''
                        }`}
                        style={{ backgroundColor: getColor(count) }}
                        onClick={() => date && handleDateClick(date)}
                        title={date ? `${date}: ${count} activities` : 'No data'}
                      >
                        {count > 0 && (
                          <div className="w-full h-full flex items-center justify-center text-xs font-medium text-white">
                            {count > 9 ? '9+' : count}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          
          {/* Legend */}
          <div className="mt-4 flex items-center justify-center space-x-2">
            <span className="text-xs text-gray-500">Less</span>
            <div className="flex space-x-1">
              {[0, 1, 2, 3, 4, 5].map(level => (
                <div
                  key={level}
                  className="w-4 h-4 rounded-sm border border-gray-200"
                  style={{ backgroundColor: getColor(level) }}
                ></div>
              ))}
            </div>
            <span className="text-xs text-gray-500">More</span>
          </div>
        </div>
      </div>
    </div>
  );
} 