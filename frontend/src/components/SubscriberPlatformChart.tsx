import React from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const COLORS = ['#6366f1', '#2563eb', '#3b82f6', '#818cf8', '#a5b4fc', '#60a5fa', '#4f46e5', '#d1d5db'];

interface PlatformData {
  platform: string;
  count: number;
  percentage: number;
}

interface SubscriberPlatformChartProps {
  data: PlatformData[];
  onPlatformClick?: (platform: string) => void;
  selectedPlatform?: string;
}

function processData(data: PlatformData[]) {
  if (data.length <= 5) return data;
  const sorted = [...data].sort((a, b) => b.count - a.count);
  const top = sorted.slice(0, 5);
  const otherCount = sorted.slice(5).reduce((sum, d) => sum + d.count, 0);
  const otherPercentage = sorted.slice(5).reduce((sum, d) => sum + d.percentage, 0);
  if (otherCount > 0) {
    top.push({ platform: 'Other', count: otherCount, percentage: otherPercentage });
  }
  return top;
}

const renderCustomizedLabel = ({ percent }: any) => {
  return (
    <text x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={13} fill="#1e293b">
      {percent > 0 ? `${(percent * 100).toFixed(0)}%` : ''}
    </text>
  );
};

export function SubscriberPlatformChart({ data, onPlatformClick, selectedPlatform }: SubscriberPlatformChartProps) {
  const chartData = processData(data);

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const d = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="font-medium text-gray-900">{d.platform}</p>
          <p className="text-gray-600">{d.count.toLocaleString()} subscribers</p>
          <p className="text-gray-500">{d.percentage}% of total</p>
        </div>
      );
    }
    return null;
  };

  const handleClick = (d: any) => {
    if (onPlatformClick) {
      onPlatformClick(d.platform);
    }
  };

  return (
    <div className="bg-white rounded shadow p-4 mb-6">
      <div className="font-medium mb-2">Platform Distribution</div>
      <ResponsiveContainer width="100%" height={220}>
        <PieChart>
          <Pie
            data={chartData}
            dataKey="count"
            nameKey="platform"
            cx="50%"
            cy="50%"
            innerRadius={45}
            outerRadius={70}
            fill="#6366f1"
            label={renderCustomizedLabel}
            labelLine={false}
            onClick={handleClick}
            style={{ cursor: 'pointer' }}
            paddingAngle={6}
          >
            {chartData.map((entry, idx) => (
              <Cell 
                key={`cell-${idx}`} 
                fill={COLORS[idx % COLORS.length]}
                opacity={selectedPlatform && selectedPlatform !== entry.platform ? 0.3 : 1}
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend layout="vertical" verticalAlign="middle" align="right" iconType="circle" wrapperStyle={{ color: '#1e293b', fontWeight: 500, fontSize: 14 }}/>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
} 