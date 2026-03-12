import React from 'react';
import { AreaChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from 'recharts';

interface GrowthData {
  date: string;
  count: number;
  change?: number;
}

interface SubscriberGrowthChartProps {
  data: GrowthData[];
  onDataPointClick?: (date: string) => void;
  selectedDate?: string;
}

export function SubscriberGrowthChart({ data, onDataPointClick, selectedDate }: SubscriberGrowthChartProps) {
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-medium text-gray-900">{new Date(label).toLocaleDateString()}</p>
          <p className="text-gray-600">{data.count.toLocaleString()} subscribers</p>
          {data.change !== undefined && (
            <p className={`text-sm ${data.change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {data.change >= 0 ? '▲' : '▼'} {Math.abs(data.change)} from previous
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  const handleClick = (data: any) => {
    if (onDataPointClick) {
      onDataPointClick(data.date);
    }
  };

  return (
    <div className="bg-white rounded shadow p-4 mb-6">
      <div className="font-medium mb-2">Subscriber Growth</div>
      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={data} margin={{ top: 16, right: 24, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="growthGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25}/>
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="date" 
            tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
            stroke="#9ca3af"
            fontSize={12}
          />
          <YAxis stroke="#9ca3af" fontSize={12} tickFormatter={v => v.toLocaleString()} />
          <Tooltip content={<CustomTooltip />} />
          <ReferenceLine y={0} stroke="#e5e7eb" />
          <Area 
            type="monotone" 
            dataKey="count" 
            stroke="#2563eb" 
            strokeWidth={2.5}
            fillOpacity={1}
            fill="url(#growthGradient)"
            activeDot={{ r: 6, stroke: '#2563eb', strokeWidth: 2, fill: '#fff' }}
            dot={false}
            isAnimationActive={true}
            onClick={handleClick}
          />
          <Line
            type="monotone"
            dataKey="count"
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={true}
            onClick={handleClick}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
} 