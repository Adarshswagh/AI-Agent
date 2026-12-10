import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Sparkles,
  Briefcase,
  Activity,
  Lightbulb,
  Sliders,
  LineChart,
} from 'lucide-react';
import apiClient from '../../services/api';
import { cn } from '../../utils';

export const aiIntelligenceApi = {
  getUsageOverview: () => apiClient.get('/api/ai-intelligence/usage'),
  updateSettings: (payload: {
    preferredProvider?: string;
    modelName?: string;
    dailyRequestLimit?: number;
    monthlyTokenLimit?: number;
  }) => apiClient.put('/api/ai-intelligence/settings', payload),

  getBusinessContext: (websiteId: string) =>
    apiClient.get(`/api/ai-intelligence/business-context/${websiteId}`),
  analyzeBusinessContext: (websiteId: string) =>
    apiClient.post(`/api/ai-intelligence/business-context/${websiteId}/analyze`),

  getBehaviourAnalysis: (websiteId: string) =>
    apiClient.get(`/api/ai-intelligence/behaviour/${websiteId}`),
  runBehaviourAnalysis: (websiteId: string, range: string = '30d') =>
    apiClient.post(`/api/ai-intelligence/behaviour/${websiteId}/analyze`, { range }),

  listRecommendations: (websiteId: string, params?: { priority?: string; status?: string }) =>
    apiClient.get(`/api/ai-intelligence/recommendations/${websiteId}`, { params }),
  generateRecommendations: (websiteId: string, range: string = '30d') =>
    apiClient.post(`/api/ai-intelligence/recommendations/${websiteId}/generate`, { range }),
  updateRecommendationStatus: (id: string, status: string) =>
    apiClient.patch(`/api/ai-intelligence/recommendations/${id}/status`, { status }),

  listPersonalizationRules: (websiteId: string) =>
    apiClient.get(`/api/ai-intelligence/personalization/${websiteId}`),
  suggestPersonalizationRules: (websiteId: string, range: string = '30d') =>
    apiClient.post(`/api/ai-intelligence/personalization/${websiteId}/suggest`, { range }),
  createPersonalizationRule: (websiteId: string, payload: Record<string, unknown>) =>
    apiClient.post(`/api/ai-intelligence/personalization/${websiteId}/rules`, payload),
  reviewPersonalizationRule: (id: string, decision: 'APPROVED' | 'REJECTED', enableImmediately?: boolean) =>
    apiClient.post(`/api/ai-intelligence/personalization/rules/${id}/review`, {
      decision,
      enableImmediately,
    }),
  togglePersonalizationRule: (id: string, isEnabled: boolean) =>
    apiClient.patch(`/api/ai-intelligence/personalization/rules/${id}/toggle`, { isEnabled }),
  deletePersonalizationRule: (id: string) =>
    apiClient.delete(`/api/ai-intelligence/personalization/rules/${id}`),

  listBusinessInsights: (websiteId: string, periodType?: string) =>
    apiClient.get(`/api/ai-intelligence/insights/${websiteId}`, {
      params: periodType ? { periodType } : undefined,
    }),
  generateBusinessInsight: (websiteId: string, periodType: 'DAILY' | 'WEEKLY' | 'MONTHLY') =>
    apiClient.post(`/api/ai-intelligence/insights/${websiteId}/generate`, { periodType }),
};

export interface WebsiteOption {
  id: string;
  name: string;
  domain: string;
  url?: string;
}

export const AIHeaderNav: React.FC<{
  title: string;
  subtitle: string;
  websites?: WebsiteOption[];
  selectedWebsiteId?: string;
  onSelectWebsite?: (id: string) => void;
  rightActions?: React.ReactNode;
}> = ({ title, subtitle, websites, selectedWebsiteId, onSelectWebsite, rightActions }) => {
  const location = useLocation();

  const tabs = [
    { label: 'AI Overview', path: '/ai', icon: Sparkles },
    { label: 'Business Context', path: '/ai/business-understanding', icon: Briefcase },
    { label: 'Behaviour Analysis', path: '/ai/behaviour', icon: Activity },
    { label: 'Recommendations', path: '/ai/recommendations', icon: Lightbulb },
    { label: 'Personalization', path: '/ai/personalization', icon: Sliders },
    { label: 'Business Insights', path: '/ai/insights', icon: LineChart },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {title}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {websites && onSelectWebsite && (
            <select
              value={selectedWebsiteId || ''}
              onChange={(e) => onSelectWebsite(e.target.value)}
              disabled={websites.length === 0}
              className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none w-full sm:w-auto sm:min-w-[220px] sm:max-w-[270px] shadow-2xs"
            >
              {websites.length === 0 ? (
                <option value="">No websites registered</option>
              ) : (
                websites.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.domain})
                  </option>
                ))
              )}
            </select>
          )}
          {rightActions}
        </div>
      </div>

      <div className="flex items-center gap-1 rounded-xl border border-zinc-200/90 dark:border-zinc-800/90 bg-zinc-100/70 dark:bg-zinc-900/70 p-1 overflow-x-auto no-scrollbar text-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = location.pathname === tab.path;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all whitespace-nowrap shrink-0',
                active
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs border border-zinc-200/70 dark:border-zinc-700/70'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-zinc-800/50'
              )}
            >
              <Icon className={cn('h-3.5 w-3.5 shrink-0', active && 'text-blue-600 dark:text-blue-400')} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
