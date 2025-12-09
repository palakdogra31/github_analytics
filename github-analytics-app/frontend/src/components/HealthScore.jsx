import React from 'react';
import { RadialBarChart, RadialBar, Legend, ResponsiveContainer, PolarAngleAxis } from 'recharts';
import { FaHeartbeat, FaCheckCircle, FaExclamationTriangle, FaTimesCircle } from 'react-icons/fa';

export default function HealthScore({ healthData }) {
  const { score, grade, breakdown, insights } = healthData;
  
  // Prepare data for radial chart
  const chartData = [
    { name: 'PR Management', value: breakdown.prManagement, fill: '#3b82f6' },
    { name: 'Issue Management', value: breakdown.issueManagement, fill: '#8b5cf6' },
    { name: 'Code Activity', value: breakdown.codeActivity, fill: '#ec4899' },
    { name: 'Documentation', value: breakdown.documentation, fill: '#10b981' },
    { name: 'Security', value: breakdown.security, fill: '#f59e0b' },
    { name: 'Maintenance', value: breakdown.maintenance, fill: '#06b6d4' },
  ];

  const getGradeColor = (grade) => {
    if (grade.startsWith('A')) return 'from-green-500 to-emerald-500';
    if (grade.startsWith('B')) return 'from-blue-500 to-cyan-500';
    if (grade.startsWith('C')) return 'from-yellow-500 to-orange-500';
    if (grade.startsWith('D')) return 'from-orange-500 to-red-500';
    return 'from-red-500 to-rose-500';
  };

  const getScoreIcon = (score) => {
    if (score >= 80) return <FaCheckCircle className="w-6 h-6 text-green-400" />;
    if (score >= 60) return <FaExclamationTriangle className="w-6 h-6 text-yellow-400" />;
    return <FaTimesCircle className="w-6 h-6 text-red-400" />;
  };

  return (
    <div className="card space-y-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="p-3 bg-gradient-to-br from-red-500 to-pink-500 rounded-xl shadow-lg">
          <FaHeartbeat className="w-6 h-6 text-white" />
        </div>
        <div>
          <h3 className="text-3xl font-bold text-white">Repository Health Score</h3>
          <p className="text-gray-400">AI-powered analysis of repository quality</p>
        </div>
      </div>

      {/* Main Score Display */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Score Circle */}
        <div className="flex flex-col items-center justify-center p-8 glass-effect rounded-2xl">
          <div className="relative">
            <svg className="w-48 h-48 transform -rotate-90">
              <circle
                cx="96"
                cy="96"
                r="88"
                stroke="currentColor"
                strokeWidth="12"
                fill="none"
                className="text-white/10"
              />
              <circle
                cx="96"
                cy="96"
                r="88"
                stroke="url(#scoreGradient)"
                strokeWidth="12"
                fill="none"
                strokeDasharray={`${score * 5.53} 553`}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
              <defs>
                <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3b82f6" />
                  <stop offset="50%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#ec4899" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-6xl font-bold bg-gradient-to-r from-blue-400 to-purple-400 bg-clip-text text-transparent">
                {score}
              </span>
              <span className="text-gray-400 text-sm mt-1">out of 100</span>
            </div>
          </div>
          
          {/* Grade Badge */}
          <div className={`mt-6 px-8 py-3 rounded-2xl bg-gradient-to-r ${getGradeColor(grade)} shadow-2xl`}>
            <span className="text-3xl font-bold text-white">Grade: {grade}</span>
          </div>
        </div>

        {/* Breakdown Bars */}
        <div className="space-y-4">
          <h4 className="text-xl font-bold text-white mb-4">Score Breakdown</h4>
          {chartData.map((item, index) => (
            <div key={index} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-300">{item.name}</span>
                <span className="text-sm font-bold text-white">{item.value}/100</span>
              </div>
              <div className="w-full bg-white/10 rounded-full h-3 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-1000 shadow-lg"
                  style={{
                    width: `${item.value}%`,
                    background: item.fill
                  }}
                ></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Insights Section */}
      <div className="glass-effect rounded-2xl p-6 space-y-4">
        <h4 className="text-xl font-bold text-white flex items-center gap-2">
          {getScoreIcon(score)}
          Key Insights
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {insights.map((insight, index) => (
            <div
              key={index}
              className="flex items-start gap-3 p-4 bg-white/5 rounded-xl hover:bg-white/10 transition-colors"
            >
              <span className="text-2xl">{insight.split(' ')[0]}</span>
              <p className="text-sm text-gray-300 flex-1">
                {insight.split(' ').slice(1).join(' ')}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
