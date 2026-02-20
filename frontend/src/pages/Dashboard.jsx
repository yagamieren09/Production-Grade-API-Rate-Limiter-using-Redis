import React, { useState, useEffect } from 'react';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import { statsAPI } from '../services/api';
import toast from 'react-hot-toast';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    fetchStats();
    
    if (autoRefresh) {
      const interval = setInterval(fetchStats, 5000);
      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  const fetchStats = async () => {
    try {
      const response = await statsAPI.getStats();
      setStats(response.data.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching stats:', error);
      toast.error('Failed to fetch statistics');
      setLoading(false);
    }
  };

  const handleResetAnalytics = async () => {
    if (!confirm('Are you sure you want to reset all analytics?')) return;
    
    try {
      await statsAPI.resetAnalytics();
      toast.success('Analytics reset successfully');
      fetchStats();
    } catch (error) {
      toast.error('Failed to reset analytics');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  const hourlyChartData = {
    labels: stats?.hourly?.map(h => new Date(h.hour).toLocaleTimeString('en-US', { hour: '2-digit' })) || [],
    datasets: [
      {
        label: 'Total Requests',
        data: stats?.hourly?.map(h => h.total) || [],
        borderColor: 'rgb(59, 130, 246)',
        backgroundColor: 'rgba(59, 130, 246, 0.5)',
        tension: 0.4
      },
      {
        label: 'Blocked',
        data: stats?.hourly?.map(h => h.blocked) || [],
        borderColor: 'rgb(239, 68, 68)',
        backgroundColor: 'rgba(239, 68, 68, 0.5)',
        tension: 0.4
      }
    ]
  };

  const typeChartData = {
    labels: Object.keys(stats?.byType || {}),
    datasets: [
      {
        label: 'Requests by Type',
        data: Object.values(stats?.byType || {}).map(t => t.total),
        backgroundColor: [
          'rgba(59, 130, 246, 0.8)',
          'rgba(16, 185, 129, 0.8)',
          'rgba(245, 158, 11, 0.8)'
        ]
      }
    ]
  };

  const statusChartData = {
    labels: ['Allowed', 'Blocked'],
    datasets: [
      {
        data: [
          stats?.global?.allowedRequests || 0,
          stats?.global?.blockedRequests || 0
        ],
        backgroundColor: ['rgba(16, 185, 129, 0.8)', 'rgba(239, 68, 68, 0.8)']
      }
    ]
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <div className="flex gap-4">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="rounded"
            />
            Auto-refresh
          </label>
          <button
            onClick={fetchStats}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
          >
            Refresh
          </button>
          <button
            onClick={handleResetAnalytics}
            className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
          >
            Reset Analytics
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Total Requests</div>
          <div className="text-3xl font-bold mt-2">{stats?.global?.totalRequests?.toLocaleString() || 0}</div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Allowed</div>
          <div className="text-3xl font-bold mt-2 text-green-600">{stats?.global?.allowedRequests?.toLocaleString() || 0}</div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Blocked</div>
          <div className="text-3xl font-bold mt-2 text-red-600">{stats?.global?.blockedRequests?.toLocaleString() || 0}</div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <div className="text-gray-500 text-sm">Block Rate</div>
          <div className="text-3xl font-bold mt-2">{stats?.global?.blockRate || 0}%</div>
        </div>
      </div>

      {/* RPS Stats */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h2 className="text-xl font-bold mb-4">Requests Per Second</h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="text-gray-500 text-sm">Current</div>
            <div className="text-2xl font-bold">{stats?.rps?.current || 0}</div>
          </div>
          <div>
            <div className="text-gray-500 text-sm">Average</div>
            <div className="text-2xl font-bold">{stats?.rps?.average || 0}</div>
          </div>
          <div>
            <div className="text-gray-500 text-sm">Peak</div>
            <div className="text-2xl font-bold">{stats?.rps?.peak || 0}</div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">Hourly Traffic (Last 24h)</h2>
          <Line data={hourlyChartData} options={{ responsive: true, maintainAspectRatio: true }} />
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">Requests by Type</h2>
          <Bar data={typeChartData} options={{ responsive: true, maintainAspectRatio: true }} />
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">Request Status</h2>
          <Doughnut data={statusChartData} options={{ responsive: true, maintainAspectRatio: true }} />
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow">
          <h2 className="text-xl font-bold mb-4">Top Abusers</h2>
          <div className="space-y-2">
            {stats?.topAbusers?.slice(0, 10).map((abuser, index) => (
              <div key={index} className="flex justify-between items-center py-2 border-b">
                <div>
                  <span className="font-mono text-sm">{abuser.type}:</span>
                  <span className="ml-2">{abuser.identifier}</span>
                </div>
                <span className="font-bold text-red-600">{abuser.blockedRequests}</span>
              </div>
            )) || <div className="text-gray-500">No data available</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
