import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { FaBolt, FaClock, FaRocket } from 'react-icons/fa';

export default function CodeVelocity({ velocityData }) {
  const {
    avgPRMergeTime,
    avgIssueCloseTime,
    avgIssueResponseTime,
    commitFrequency,
    prThroughput,
    issueResolutionRate,
    codeChurnRate
  } = velocityData;

  const chartData = [
    { name: 'PR Merge', value: avgPRMergeTime, unit: 'hours', color: '#3b82f6' },
    { name: 'Issue Close', value: avgIssueCloseTime, unit: 'days', color: '#8b5cf6' },
    { name: 'First Response', value: avgIssueResponseTime, unit: 'hours', color: '#ec4899' },
  ];

  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-effect rounded-xl p-4 shadow-2xl border border-white/20">
          <p className="text-sm font-semibold text-white">{payload[0].payload.name}</p>
          <p className="text-sm text-gray-300">
            {payload[0].value.toFixed(1)} {payload[0].payload.unit}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="card space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-3 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl shadow-lg">
          <FaBolt className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="text-3xl font-bold text-white">Code Velocity</h3>
          <p className="text-gray-400">Development speed and efficiency metrics</p>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-effect rounded-xl p-4 hover:bg-white/10 transition-colors">
          <div className="flex items-center gap-2 mb-2">
            <FaRocket className="w-4 h-4 text-blue-400" />
            <p className="text-xs text-gray-400 uppercase">Commits/Week</p>
          </div>
          <p className="text-3xl font-bold text-white">{commitFrequency.toFixed(1)}</p>
        </div>

        <div className="glass-effect rounded-xl p-4 hover:bg-white/10 transition-colors">
          <div className="flex items-center gap-2 mb-2">
            <FaClock className="w-4 h-4 text-purple-400" />
            <p className="text-xs text-gray-400 uppercase">PR Throughput</p>
          </div>
          <p className="text-3xl font-bold text-white">{prThroughput}</p>
        </div>

        <div className="glass-effect rounded-xl p-4 hover:bg-white/10 transition-colors">
          <div className="flex items-center gap-2 mb-2">
            <FaBolt className="w-4 h-4 text-pink-400" />
            <p className="text-xs text-gray-400 uppercase">Resolution Rate</p>
          </div>
          <p className="text-3xl font-bold text-white">{issueResolutionRate.toFixed(1)}%</p>
        </div>

        <div className="glass-effect rounded-xl p-4 hover:bg-white/10 transition-colors">
          <div className="flex items-center gap-2 mb-2">
            <FaClock className="w-4 h-4 text-orange-400" />
            <p className="text-xs text-gray-400 uppercase">Code Churn</p>
          </div>
          <p className="text-3xl font-bold text-white">{codeChurnRate.toFixed(1)}%</p>
        </div>
      </div>

      {/* Chart */}
      <div>
        <h4 className="text-lg font-bold text-white mb-4">Average Response Times</h4>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <defs>
              {chartData.map((item, index) => (
                <linearGradient key={index} id={`gradient${index}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={item.color} stopOpacity={0.9}/>
                  <stop offset="95%" stopColor={item.color} stopOpacity={0.6}/>
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
            <XAxis 
              dataKey="name" 
              stroke="#9ca3af" 
              tick={{ fill: '#9ca3af', fontSize: 12 }}
            />
            <YAxis 
              stroke="#9ca3af" 
              tick={{ fill: '#9ca3af', fontSize: 12 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="value" radius={[8, 8, 0, 0]}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={`url(#gradient${index})`} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Interpretation */}
      <div className="glass-effect rounded-xl p-4">
        <h5 className="text-sm font-bold text-white mb-2">💡 What does this mean?</h5>
        <ul className="text-sm text-gray-300 space-y-1">
          <li>• <strong>PR Merge Time:</strong> How quickly pull requests are merged after creation</li>
          <li>• <strong>Issue Close Time:</strong> Average days to close an issue</li>
          <li>• <strong>First Response:</strong> How fast the team responds to new issues</li>
          <li>• <strong>Code Churn:</strong> Ratio of deleted to added lines (lower is better)</li>
        </ul>
      </div>
    </div>
  );
}
