import React, { useMemo } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { DashboardCard, NothingToShow } from '../DashboardPrimitives';
import type { PostStatItem, ThemeMode } from '../../../types/models';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export interface AdminAnalyticsChartsProps {
  stats: PostStatItem[];
  loading: boolean;
  theme: ThemeMode | string;
}

const DARK_PALETTE = ['#60A5FA', '#F87171', '#22D3EE', '#FBBF24', '#A78BFA', '#34D399'];
const DARK_HOVER_PALETTE = ['#93C5FD', '#FCA5A5', '#67E8F9', '#FCD34D', '#C4B5FD', '#6EE7B7'];
const LIGHT_PALETTE = ['#2563EB', '#DC2626', '#0891B2', '#D97706', '#7C3AED', '#059669'];
const LIGHT_HOVER_PALETTE = ['#1D4ED8', '#B91C1C', '#0E7490', '#B45309', '#6D28D9', '#047857'];

const AdminAnalyticsCharts: React.FC<AdminAnalyticsChartsProps> = ({ stats, loading, theme }) => {
  const isDark = theme === 'dark';

  const chartLabels = useMemo(
    () => stats.map((s) => (s._id ? s._id.charAt(0).toUpperCase() + s._id.slice(1) : 'Unknown')),
    [stats]
  );

  const chartDataset = useMemo(
    () => ({
      label: 'Post Count',
      data: stats.map((s) => s.count),
      backgroundColor: isDark ? DARK_PALETTE : LIGHT_PALETTE,
      hoverBackgroundColor: isDark ? DARK_HOVER_PALETTE : LIGHT_HOVER_PALETTE,
      borderColor: isDark ? '#0F172A' : '#FFFFFF',
      borderWidth: 2,
      borderRadius: 6,
    }),
    [stats, isDark]
  );

  const barChartData: ChartData<'bar'> = useMemo(
    () => ({ labels: chartLabels, datasets: [chartDataset] }),
    [chartLabels, chartDataset]
  );

  const pieChartData: ChartData<'pie'> = useMemo(
    () => ({ labels: chartLabels, datasets: [chartDataset] }),
    [chartLabels, chartDataset]
  );

  const commonPluginOptions = useMemo(
    () => ({
      legend: {
        position: 'bottom' as const,
        labels: {
          color: isDark ? '#E2E8F0' : '#334155',
          padding: 18,
          font: { size: 12, weight: 500 },
          usePointStyle: true,
        },
      },
      title: {
        display: true,
        color: isDark ? '#F8FAFC' : '#0F172A',
        font: { size: 16, weight: 600 },
        padding: { bottom: 15 },
      },
      tooltip: {
        backgroundColor: isDark ? 'rgba(15, 23, 42, 0.95)' : 'rgba(15, 23, 42, 0.9)',
        titleColor: '#F8FAFC',
        bodyColor: '#E2E8F0',
        borderColor: isDark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(15, 23, 42, 0.15)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 6,
      },
    }),
    [isDark]
  );

  const barChartOptions: ChartOptions<'bar'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        ...commonPluginOptions,
        title: { ...commonPluginOptions.title, text: 'Post Count by Type' },
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: {
            color: isDark ? 'rgba(148, 163, 184, 0.18)' : 'rgba(148, 163, 184, 0.25)',
          },
          ticks: {
            color: isDark ? '#CBD5E1' : '#475569',
            precision: 0,
          },
        },
        x: {
          grid: { display: false },
          ticks: {
            color: isDark ? '#CBD5E1' : '#475569',
          },
        },
      },
    }),
    [commonPluginOptions, isDark]
  );

  const pieChartOptions: ChartOptions<'pie'> = useMemo(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        ...commonPluginOptions,
        title: { ...commonPluginOptions.title, text: 'Post Type Distribution' },
      },
    }),
    [commonPluginOptions]
  );

  return (
    <DashboardCard className="p-4 sm:p-6">
      <h3 className="text-base sm:text-lg font-semibold text-gray-800 dark:text-slate-100 mb-4">
        Post Statistics
      </h3>
      {loading ? (
        <div className="text-center py-10">
          <svg
            className="animate-spin h-6 w-6 text-blue-600 dark:text-blue-500 mx-auto"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
            <path
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              className="opacity-75"
            />
          </svg>
        </div>
      ) : stats.length === 0 ? (
        <NothingToShow message="No post statistics available yet." />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 min-h-[300px] sm:min-h-[350px]">
          <div className="lg:col-span-3 h-[300px] sm:h-[350px]">
            <Bar data={barChartData} options={barChartOptions} />
          </div>
          <div className="lg:col-span-2 h-[300px] sm:h-[350px] flex items-center justify-center">
            <Pie data={pieChartData} options={pieChartOptions} />
          </div>
        </div>
      )}
    </DashboardCard>
  );
};

export default AdminAnalyticsCharts;
