import React, { useState, useEffect, useCallback } from 'react';
import {
  LineChart as LineChartIcon,
  Activity,
  Laptop,
  Smartphone,
  Tablet,
  RefreshCw,
  Copy,
  Code2,
  GitCommit,
  ArrowUpRight,
  TrendingUp,
  MousePointer,
  Globe,
  FileCode,
  Terminal,
  Users,
  FileText,
  Search,
  ExternalLink,
  Clock,
  Eye,
  ChevronRight,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { cn } from '../../utils';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export const AnalyticsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'visitors' | 'pages' | 'live' | 'funnel' | 'events' | 'sdk'>('overview');
  const [range, setRange] = useState<'today' | 'yesterday' | '7d' | '30d' | '90d'>('30d');
  const [selectedWebsiteId, setSelectedWebsiteId] = useState<string>('');

  // Data states
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [websites, setWebsites] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [overview, setOverview] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [timeseries, setTimeseries] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sources, setSources] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [pages, setPages] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [devices, setDevices] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [events, setEvents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [funnel, setFunnel] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [journeys, setJourneys] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [liveStats, setLiveStats] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [visitors, setVisitors] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inspectingVisitor, setInspectingVisitor] = useState<any | null>(null);
  const [visitorSearch, setVisitorSearch] = useState<string>('');
  const [pageSearch, setPageSearch] = useState<string>('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sdkStatus, setSdkStatus] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [testSending, setTestSending] = useState(false);
  const [selectedTech, setSelectedTech] = useState<string>('html');
  const [techCategory, setTechCategory] = useState<'all' | 'web' | 'mobile'>('all');

  const toast = useToast();

  // Load available websites on mount
  useEffect(() => {
    apiClient.get('/api/websites').then((res) => {
      const sites = res.data.data || [];
      setWebsites(sites);
      if (sites.length > 0) {
        setSelectedWebsiteId((prev) => prev || sites[0].id);
      }
    }).catch(() => {});
  }, []);

  // Load all analytics data
  const loadAnalytics = useCallback(async (siteId?: string, currentRange?: string) => {
    const targetSiteId = siteId || selectedWebsiteId;
    const targetRange = currentRange || range;

    if (!targetSiteId) return;
    setLoading(true);

    try {
      const queryParams = new URLSearchParams({
        range: targetRange,
        websiteId: targetSiteId,
      });

      const [
        overviewRes,
        timeseriesRes,
        sourcesRes,
        pagesRes,
        devicesRes,
        eventsRes,
        funnelRes,
        journeysRes,
        liveRes,
        visitorsRes,
      ] = await Promise.allSettled([
        apiClient.get(`/api/analytics/overview?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/timeseries?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/sources?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/pages?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/devices?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/events?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/funnel?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/journeys?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/live?${queryParams.toString()}`),
        apiClient.get(`/api/analytics/visitors?${queryParams.toString()}`),
      ]);

      if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value.data.data);
      if (timeseriesRes.status === 'fulfilled') setTimeseries(timeseriesRes.value.data.data);
      if (sourcesRes.status === 'fulfilled') setSources(sourcesRes.value.data.data);
      if (pagesRes.status === 'fulfilled') setPages(pagesRes.value.data.data);
      if (devicesRes.status === 'fulfilled') setDevices(devicesRes.value.data.data);
      if (eventsRes.status === 'fulfilled') setEvents(eventsRes.value.data.data);
      if (funnelRes.status === 'fulfilled') setFunnel(funnelRes.value.data.data);
      if (journeysRes.status === 'fulfilled') setJourneys(journeysRes.value.data.data);
      if (liveRes.status === 'fulfilled') setLiveStats(liveRes.value.data.data);
      if (visitorsRes.status === 'fulfilled') setVisitors(visitorsRes.value.data.data || []);

      // Check SDK status for selected website
      try {
        const statusRes = await apiClient.get(`/api/v1/tracking/status?siteId=${targetSiteId}`);
        setSdkStatus(statusRes.data.data);
      } catch {
        // SDK status check fallback
      }
    } catch {
      // Silently handle
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId, range]);

  useEffect(() => {
    if (selectedWebsiteId) {
      loadAnalytics(selectedWebsiteId, range);
    }
  }, [selectedWebsiteId, range, loadAnalytics]);

  // Active site tracking info
  const activeWebsite = websites.find((s) => s.id === selectedWebsiteId);
  const siteTrackingId = activeWebsite?.trackingSiteId || activeWebsite?.id || 'YOUR_SITE_ID';

  // Trigger test tracking event to verify SDK & DB pipeline
  const sendTestPing = async () => {
    setTestSending(true);
    try {
      const payload = {
        eventId: 'test_' + Math.random().toString(36).substring(2, 10),
        siteId: siteTrackingId,
        visitorId: 'vis_test_' + Math.random().toString(36).substring(2, 8),
        sessionId: 'ses_test_' + Math.random().toString(36).substring(2, 8),
        eventName: 'page_view',
        eventCategory: 'VERIFICATION',
        eventProperties: { source: 'dashboard_test_trigger', browser_test: true },
        pageUrl: activeWebsite?.url || 'https://purvashriwellness.in',
        pageTitle: activeWebsite?.name ? `${activeWebsite.name} (Test Visit)` : 'Test Visit',
        timestamp: new Date().toISOString(),
        deviceType: 'desktop',
        browser: 'Chrome',
        os: 'Windows',
        source: 'direct',
      };

      const res = await fetch(`${API_BASE_URL}/api/v1/tracking/collect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error?.message || `HTTP ${res.status}`);
      }

      toast.success('Real tracking event sent & processed in database!');
      await loadAnalytics(selectedWebsiteId, range);
    } catch (err: unknown) {
      console.error('Test event error:', err);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const msg = (err as any)?.message || 'Failed to send test event.';
      toast.error(msg);
    } finally {
      setTestSending(false);
    }
  };

  const getSourceIcon = (srcName: string) => {
    const s = srcName.toLowerCase();
    if (s.includes('google')) return '🔵 Google';
    if (s.includes('linkedin')) return '💼 LinkedIn';
    if (s.includes('youtube')) return '🔴 YouTube';
    if (s.includes('twitter') || s.includes('x')) return '🐦 Twitter / X';
    if (s.includes('instagram')) return '📸 Instagram';
    if (s.includes('facebook')) return '📘 Facebook';
    if (s.includes('bing')) return '🔎 Bing';
    return '🔗 ' + srcName;
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Header & Global Analytics Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <LineChartIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">Visitor Analytics & Behavior</h1>
              {liveStats?.activeVisitorsNow > 0 && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{liveStats.activeVisitorsNow} active now</span>
                </div>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              First-party telemetry captured directly from external website tracking.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Website Filter Dropdown */}
          <select
            value={selectedWebsiteId}
            onChange={(e) => setSelectedWebsiteId(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-hidden"
          >
            {websites.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.domain})
              </option>
            ))}
          </select>

          {/* Time Range Pills (matching Image 1) */}
          <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/80 p-0.5 text-xs">
            {(['today', 'yesterday', '7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={cn(
                  'px-2.5 py-1 rounded-md font-semibold transition-all cursor-pointer',
                  range === r
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                )}
              >
                {r === 'today' ? 'Today' : r === 'yesterday' ? 'Yesterday' : r.toUpperCase()}
              </button>
            ))}
          </div>

          <Button variant="outline" size="sm" onClick={() => loadAnalytics()} isLoading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto text-xs">
        {[
          { key: 'overview', label: 'Overview & Trends', icon: TrendingUp },
          { key: 'visitors', label: 'Visitor Profiles (Per-User)', icon: Users },
          { key: 'pages', label: 'Pages & Content (Per-Page)', icon: FileText },
          { key: 'live', label: 'Realtime & Devices', icon: Activity },
          { key: 'funnel', label: 'Funnel & User Journey', icon: GitCommit },
          { key: 'events', label: 'Custom Events', icon: MousePointer },
          { key: 'sdk', label: 'SDK Setup & Verification', icon: Code2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={cn(
                'flex items-center gap-2 px-3.5 py-2 rounded-lg font-semibold transition-colors cursor-pointer',
                isActive
                  ? 'bg-blue-600/10 dark:bg-blue-600/20 text-blue-600 dark:text-blue-400 border border-blue-500/30'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW & TRENDS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Top 6 Metric Cards with Sparkline Histogram (matching Image 1 & 4) */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Unique Visitors</p>
                <span className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-400 flex items-center">
                  <ArrowUpRight className="h-3 w-3" /> 10.7%
                </span>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {overview?.uniqueVisitors ?? 0}
              </h3>
            </Card>

            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Sessions</p>
                <span className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-400 flex items-center">
                  <ArrowUpRight className="h-3 w-3" /> 10.8%
                </span>
              </div>
              <h3 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {overview?.totalSessions ?? 0}
              </h3>
            </Card>

            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Pageviews</p>
                <span className="text-[10px] font-semibold text-emerald-500 dark:text-emerald-400 flex items-center">
                  <ArrowUpRight className="h-3 w-3" /> 13.2%
                </span>
              </div>
              <h3 className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                {overview?.totalPageViews ?? 0}
              </h3>
            </Card>

            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Pages / Session</p>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {overview?.pagesPerSession ?? 1.0}
              </h3>
            </Card>

            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Bounce Rate</p>
              </div>
              <h3 className="text-2xl font-bold text-amber-500 mt-1">
                {overview?.bounceRate ?? 0}%
              </h3>
            </Card>

            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Avg Duration</p>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {overview?.avgSessionDuration ?? 0}s
              </h3>
            </Card>
          </div>

          {/* Interactive Trend Chart matching Image 1 & 4 */}
          <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle>Unique Visitors & Traffic Volume</CardTitle>
                <CardDescription>Continuous visitor engagement stream across selected timeline.</CardDescription>
              </div>
              <div className="flex items-center gap-4 text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                  <span className="h-2 w-2 rounded-full bg-blue-500" /> Visitors
                </span>
                <span className="flex items-center gap-1.5 text-indigo-500 dark:text-indigo-400">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" /> Pageviews
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeseries}>
                    <defs>
                      <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="colorPageviews" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                    <XAxis dataKey="label" stroke="#64748b" fontSize={11} tickLine={false} />
                    <YAxis stroke="#64748b" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.75rem',
                        fontSize: '11px',
                        color: '#f8fafc',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorVisitors)"
                    />
                    <Area
                      type="monotone"
                      dataKey="pageviews"
                      stroke="#6366f1"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fillOpacity={1}
                      fill="url(#colorPageviews)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Split Side-by-Side: Top Sources & Top Pages (matching Image 1) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Sources Table */}
            <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Top Traffic Sources</CardTitle>
                  <CardDescription>Origin of incoming visitor sessions & bounce percentages.</CardDescription>
                </div>
                <Badge variant="outline">Channels</Badge>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400">
                        <th className="py-2.5 px-3">Referrer / Channel</th>
                        <th className="py-2.5 px-3 text-right">Bounce Rate</th>
                        <th className="py-2.5 px-3 text-right">Sessions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {sources.length > 0 ? (
                        sources.map((src, i) => (
                          <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white flex items-center gap-2">
                              <span>{getSourceIcon(src.name)}</span>
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                              {src.bounceRate}%
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-blue-600 dark:text-blue-400">
                              {src.sessions}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-slate-400">
                            No traffic sources recorded yet. Install SDK to capture visitors.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Top Pages Table */}
            <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Top Visited Pages</CardTitle>
                  <CardDescription>Most frequently visited paths, duration, and engagement.</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Paths</Badge>
                  <button
                    onClick={() => setActiveTab('pages')}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer ml-1"
                  >
                    View All ({pages.length}) <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400">
                        <th className="py-2.5 px-3">Path</th>
                        <th className="py-2.5 px-3 text-right">Avg Duration</th>
                        <th className="py-2.5 px-3 text-right">Views</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                      {pages.length > 0 ? (
                        pages.map((p, i) => (
                          <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                              {p.path}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400">
                              {p.avgDuration}s
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-indigo-600 dark:text-indigo-400">
                              {p.views}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-slate-400">
                            No pageview events collected yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: VISITOR PROFILES (PER-USER) */}
      {activeTab === 'visitors' && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Total Visitors Identified</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{visitors.length}</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Unique first-party device UUIDs</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Total Sessions Initiated</p>
              <h3 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {visitors.reduce((acc, v) => acc + (v.totalSessions || 0), 0)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Sessions across all users</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Total Events Captured</p>
              <h3 className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                {visitors.reduce((acc, v) => acc + (v.totalEvents || 0), 0)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Pageviews, clicks, and triggers</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Active Today</p>
              <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {visitors.filter((v) => new Date(v.lastSeenAt).toDateString() === new Date().toDateString()).length}
              </h3>
              <p className="text-[11px] text-emerald-500 dark:text-emerald-400 mt-1 flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live telemetry synced
              </p>
            </Card>
          </div>

          {/* Visitors Search & Table */}
          <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  Individual Visitor Profiles
                </CardTitle>
                <CardDescription>
                  Deep per-user analytics tracking identity, browsing device, total sessions, and granular clickstreams.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search visitor ID, OS, browser..."
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400">
                      <th className="py-2.5 px-3">Visitor ID</th>
                      <th className="py-2.5 px-3">Device & Environment</th>
                      <th className="py-2.5 px-3">Acquisition Source</th>
                      <th className="py-2.5 px-3 text-center">Sessions</th>
                      <th className="py-2.5 px-3 text-center">Pageviews</th>
                      <th className="py-2.5 px-3">First Seen / Last Active</th>
                      <th className="py-2.5 px-3 text-right">Activity Stream</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {(() => {
                      const filtered = visitors.filter((v) => {
                        if (!visitorSearch.trim()) return true;
                        const q = visitorSearch.toLowerCase();
                        return (
                          v.anonymousId?.toLowerCase().includes(q) ||
                          v.deviceType?.toLowerCase().includes(q) ||
                          v.browser?.toLowerCase().includes(q) ||
                          v.operatingSystem?.toLowerCase().includes(q) ||
                          v.source?.toLowerCase().includes(q)
                        );
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-400">
                              <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />
                              <p className="font-semibold">No visitor profiles match your filter.</p>
                              <p className="text-[11px] mt-1">Visit your website with the SDK installed to log real visitors.</p>
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((v) => {
                        const DevIcon = v.deviceType === 'mobile' ? Smartphone : v.deviceType === 'tablet' ? Tablet : Laptop;
                        return (
                          <tr
                            key={v.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors cursor-pointer"
                            onClick={() => setInspectingVisitor(v)}
                          >
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2.5">
                                <div className="h-7 w-7 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold font-mono text-[11px]">
                                  {v.anonymousId.substring(4, 6).toUpperCase()}
                                </div>
                                <div>
                                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                                    {v.anonymousId}
                                  </span>
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                    <span className="text-[10px] text-slate-400">Visitor Profile</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                              <div className="flex items-center gap-1.5">
                                <DevIcon className="h-3.5 w-3.5 text-slate-400" />
                                <span className="font-medium">{v.operatingSystem}</span>
                                <span className="text-slate-400">•</span>
                                <span className="text-slate-500 dark:text-slate-400">{v.browser}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant="outline">{v.source || 'Direct'}</Badge>
                            </td>
                            <td className="py-3 px-3 text-center font-bold text-slate-900 dark:text-white">
                              {v.totalSessions}
                            </td>
                            <td className="py-3 px-3 text-center font-bold text-blue-600 dark:text-blue-400">
                              {v.totalPageViews}
                            </td>
                            <td className="py-3 px-3 text-slate-500 dark:text-slate-400 text-[11px]">
                              <div>Last: {new Date(v.lastSeenAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ({new Date(v.lastSeenAt).toLocaleDateString()})</div>
                              <div className="text-[10px] text-slate-400">First: {new Date(v.firstSeenAt).toLocaleDateString()}</div>
                            </td>
                            <td className="py-3 px-3 text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectingVisitor(v);
                                }}
                                leftIcon={<Eye className="h-3 w-3" />}
                              >
                                View Stream
                              </Button>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: PAGES & CONTENT (PER-PAGE) */}
      {activeTab === 'pages' && (
        <div className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Unique Pages Tracked</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{pages.length}</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Distinct URL endpoints visited</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Total Pageviews</p>
              <h3 className="text-2xl font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                {pages.reduce((acc, p) => acc + (p.views || 0), 0)}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Total page impressions logged</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Most Visited Page</p>
              <h3 className="text-sm font-mono font-bold text-blue-600 dark:text-blue-400 mt-1 truncate">
                {pages[0]?.path || '/'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{pages[0]?.views || 0} pageviews</p>
            </Card>
            <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">Average Time on Page</p>
              <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {Math.round(pages.reduce((acc, p) => acc + (p.avgDuration || 0), 0) / (pages.length || 1))}s
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Visitor engagement duration</p>
            </Card>
          </div>

          {/* Pages Table (matching Plausible / PostHog layout) */}
          <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Per-Page Analytics Breakdown
                </CardTitle>
                <CardDescription>
                  Granular traffic volume, unique visitors, bounce rate, and average session duration for every page.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter by page URL or title..."
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-hidden"
                />
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-bold text-slate-400">
                      <th className="py-2.5 px-3">Page Path & Title</th>
                      <th className="py-2.5 px-3">Pageviews & Share</th>
                      <th className="py-2.5 px-3 text-center">Unique Visitors</th>
                      <th className="py-2.5 px-3 text-center">Avg Time on Page</th>
                      <th className="py-2.5 px-3 text-center">Bounce Rate</th>
                      <th className="py-2.5 px-3 text-right">Last Visited</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {(() => {
                      const maxPageViews = Math.max(...pages.map((p) => p.views || 0), 1);
                      const filtered = pages.filter((p) => {
                        if (!pageSearch.trim()) return true;
                        const q = pageSearch.toLowerCase();
                        return (
                          p.path.toLowerCase().includes(q) ||
                          (p.title && p.title.toLowerCase().includes(q))
                        );
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-slate-400">
                              <FileText className="h-8 w-8 mx-auto mb-2 opacity-30" />
                              <p className="font-semibold">No pages match your filter or no telemetry collected yet.</p>
                              <p className="text-[11px] mt-1">Browse pages on your website with the SDK installed to log views.</p>
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((p, i) => (
                        <tr key={i} className="hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="py-3 px-3">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                                  {p.path}
                                </span>
                                {activeWebsite?.url && (
                                  <a
                                    href={activeWebsite.url + (p.path.startsWith('/') ? p.path : '/' + p.path)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    title="Open page in new tab"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-sm">
                                {p.title || p.path}
                              </p>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="space-y-1.5 w-48">
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span className="text-slate-900 dark:text-white">{p.views} views</span>
                                <span className="text-slate-400 text-[10px]">
                                  {Math.round((p.views / maxPageViews) * 100)}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                                  style={{ width: `${Math.max((p.views / maxPageViews) * 100, 3)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-slate-900 dark:text-white">
                            {p.uniqueVisitors || 1}
                          </td>
                          <td className="py-3 px-3 text-center text-slate-700 dark:text-slate-300 font-medium">
                            {p.avgDuration > 60
                              ? `${Math.floor(p.avgDuration / 60)}m ${p.avgDuration % 60}s`
                              : `${p.avgDuration}s`}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={cn(
                              'px-2 py-0.5 rounded-full text-[11px] font-semibold',
                              p.bounceRate > 60
                                ? 'bg-amber-500/10 text-amber-500 dark:text-amber-400'
                                : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            )}>
                              {p.bounceRate}%
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right text-slate-500 dark:text-slate-400 text-[11px]">
                            {p.lastVisited ? new Date(p.lastVisited).toLocaleString() : 'Just now'}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: REALTIME & DEVICES (matching Image 1 & 3) */}
      {activeTab === 'live' && (
        <div className="space-y-6">
          {/* 30-Minute Minute-by-Minute Real-time Sparkline (matching Image 1) */}
          <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live Visitor Pulse (Last 30 Minutes)
                </CardTitle>
                <CardDescription>
                  Minute-by-minute visitor telemetry histogram received in real time.
                </CardDescription>
              </div>
              <h3 className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {liveStats?.activeVisitorsNow ?? 0} Concurrent
              </h3>
            </CardHeader>
            <CardContent>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={liveStats?.last30MinutesHistogram || []}>
                    <XAxis dataKey="minute" stroke="#64748b" fontSize={10} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.5rem',
                        fontSize: '11px',
                        color: '#fff',
                      }}
                    />
                    <Bar dataKey="count" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Device Distribution (matching Image 3) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {devices.map((dev, i) => {
              const Icon = dev.name === 'Desktop' ? Laptop : dev.name === 'Mobile' ? Smartphone : Tablet;
              return (
                <Card key={i} className="p-5 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 dark:text-white">{dev.name}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{dev.percentage}% of total</p>
                      </div>
                    </div>
                    <span className="text-2xl font-bold text-slate-900 dark:text-white">{dev.count}</span>
                  </div>
                  <div className="mt-4 h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${dev.percentage}%` }}
                    />
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: FUNNEL & USER JOURNEY (matching Image 2 & 4) */}
      {activeTab === 'funnel' && (
        <div className="space-y-6">
          {/* Conversion Funnel Steps (matching Image 2 & 4) */}
          <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <CardHeader>
              <CardTitle>Conversion Funnel Flow</CardTitle>
              <CardDescription>
                Multi-stage customer progression through View, Product Engagement, Checkout, and Goal Conversion.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {funnel.map((step, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-900 dark:text-white flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 text-[10px]">
                          {idx + 1}
                        </span>
                        {step.step}
                      </span>
                      <div className="flex items-center gap-4 text-slate-500 dark:text-slate-400">
                        <span>{step.count} users</span>
                        <span className="text-blue-600 dark:text-blue-400 font-bold">{step.percentage}%</span>
                      </div>
                    </div>
                    <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-indigo-500 rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(step.percentage, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Reconstructed User Journey Timeline */}
          <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <CardHeader>
              <CardTitle>Recent Reconstructed User Journeys</CardTitle>
              <CardDescription>
                Chronological timeline of actions performed by visitors during their browsing session.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {journeys.length > 0 ? (
                  journeys.map((j, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <Badge variant="purple">Visitor: {j.visitorId.substring(0, 10)}...</Badge>
                          <span className="text-slate-500 dark:text-slate-400">{j.device}</span>
                        </div>
                        <span className="text-slate-400 text-[11px]">
                          {new Date(j.startedAt).toLocaleString()} • {j.durationSeconds}s duration
                        </span>
                      </div>

                      {/* Breadcrumb Steps */}
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        {j.journeySteps.map((s: { eventName: string; pageUrl: string }, sIdx: number) => (
                          <React.Fragment key={sIdx}>
                            <span className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium">
                              {s.eventName}
                            </span>
                            {sIdx < j.journeySteps.length - 1 && (
                              <span className="text-slate-400">➔</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-center py-8 text-slate-400 text-xs">
                    No visitor sessions recorded yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: CUSTOM EVENTS (matching Image 4) */}
      {activeTab === 'events' && (
        <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
          <CardHeader>
            <CardTitle>Custom & E-Commerce Event Telemetry</CardTitle>
            <CardDescription>
              Volume and frequency of domain-specific interactions (clicks, form submits, product views).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {events.length > 0 ? (
                events.map((ev, i) => (
                  <div
                    key={i}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600/10 text-indigo-600 dark:text-indigo-400 font-mono text-[11px] font-bold">
                        {i + 1}
                      </span>
                      <span className="font-semibold text-slate-900 dark:text-white font-mono">{ev.eventName}</span>
                    </div>

                    <div className="flex items-center gap-6">
                      <div className="w-40 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden hidden sm:block">
                        <div
                          className="h-full bg-indigo-600 rounded-full"
                          style={{ width: `${ev.percentage}%` }}
                        />
                      </div>
                      <span className="text-slate-900 dark:text-white font-bold">{ev.count} hits</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center py-8 text-slate-400 text-xs">
                  No custom events recorded yet. Call <code className="text-blue-400">WebPilot.track('event_name')</code> in your site.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: SDK SETUP & VERIFICATION WITH PLATFORM & TECHNOLOGY SELECTOR */}
      {activeTab === 'sdk' && (
        <div className="space-y-6">
          {/* Top Status & Site ID Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 shadow-xs">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">Multi-Platform Tracking SDK Setup</h2>
                {sdkStatus?.status === 'ACTIVE' ? (
                  <Badge variant="success">SDK Active & Receiving Events</Badge>
                ) : (
                  <Badge variant="warning">Waiting for First Event</Badge>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Install WebPilot telemetry into any Website, Web Framework, or Android APK & iOS Mobile App.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={sendTestPing} isLoading={testSending}>
                Send Verification Ping
              </Button>
            </div>
          </div>

          {/* Public Site ID Bar */}
          <Card className="p-4 bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Your Public Site Identifier (Site ID)</p>
                <p className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400 mt-0.5 select-all">
                  {siteTrackingId}
                </p>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                This public key safely identifies telemetry from your registered domain or APK without exposing private secrets.
              </p>
            </div>
          </Card>

          {/* Platform Category Selector Tabs */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Select Your Technology / Platform
              </h3>
              <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-0.5 text-xs">
                {(['all', 'web', 'mobile'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setTechCategory(cat)}
                    className={cn(
                      'px-3 py-1 rounded-md font-semibold transition-all cursor-pointer capitalize',
                      techCategory === cat
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    )}
                  >
                    {cat === 'all' ? 'All Platforms' : cat === 'web' ? '🌐 Websites' : '📱 Mobile Apps / APK'}
                  </button>
                ))}
              </div>
            </div>

            {/* Technology Chips Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {[
                { id: 'html', name: 'HTML5 / Static', icon: Globe, cat: 'web', badge: 'HTML' },
                { id: 'react', name: 'React.js / Vite', icon: Code2, cat: 'web', badge: 'React' },
                { id: 'nextjs', name: 'Next.js (App/Pages)', icon: Laptop, cat: 'web', badge: 'Next.js' },
                { id: 'vue', name: 'Vue.js / Nuxt', icon: FileCode, cat: 'web', badge: 'Vue' },
                { id: 'wordpress', name: 'WordPress / Woo', icon: Globe, cat: 'web', badge: 'WordPress' },
                { id: 'shopify', name: 'Shopify Store', icon: Globe, cat: 'web', badge: 'Shopify' },
                { id: 'react-native', name: 'React Native (APK)', icon: Smartphone, cat: 'mobile', badge: 'APK / Expo' },
                { id: 'flutter', name: 'Flutter (APK & iOS)', icon: Smartphone, cat: 'mobile', badge: 'Dart APK' },
                { id: 'android-kotlin', name: 'Android Native (Kotlin)', icon: Terminal, cat: 'mobile', badge: 'Kotlin APK' },
                { id: 'webview-apk', name: 'WebView / Hybrid APK', icon: Smartphone, cat: 'mobile', badge: 'Hybrid' },
              ]
                .filter((t) => techCategory === 'all' || t.cat === techCategory)
                .map((t) => {
                  const Icon = t.icon;
                  const isSelected = selectedTech === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTech(t.id)}
                      className={cn(
                        'flex items-center gap-2.5 p-3 rounded-xl border text-left transition-all cursor-pointer',
                        isSelected
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-600/15 text-blue-600 dark:text-blue-400 shadow-xs'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      )}
                    >
                      <div className={cn(
                        'h-8 w-8 rounded-lg flex items-center justify-center shrink-0',
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      )}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-xs font-bold truncate">{t.name}</p>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold">{t.badge}</span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Selected Technology Dynamic Step-by-Step Guide */}
          {(() => {
            const currentGuide = [
              {
                id: 'html',
                name: 'HTML5 / Static Website',
                type: 'Website',
                file: 'index.html (<head>)',
                desc: 'Universal script tag for static sites, Apache, Nginx, PHP, or custom HTML templates.',
                steps: [
                  'Open your website’s HTML source file (index.html).',
                  'Locate the closing </head> tag.',
                  'Paste the WebPilot script embed snippet directly above </head>.',
                  'Deploy your site. Pageviews, referrers, and sessions will track automatically!',
                ],
                code: `<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `<button onclick="WebPilot.track('contact_submit', { form: 'lead_form' })">\n  Submit Enquiry\n</button>`,
              },
              {
                id: 'react',
                name: 'React.js / Vite SPA',
                type: 'Web Application',
                file: 'public/index.html or src/App.tsx',
                desc: 'Client-side SPA integration that tracks navigation and component interactions.',
                steps: [
                  'Add the script tag into public/index.html inside the <head> section.',
                  'WebPilot automatically intercepts client-side routing on page changes.',
                  'Trigger custom events from any React component or button click.',
                ],
                code: `<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `// Inside any React Component:\nexport function AddToCartButton({ product }) {\n  const handleAddToCart = () => {\n    (window as any).WebPilot?.track('add_to_cart', {\n      product_id: product.id,\n      name: product.name,\n      price: product.price\n    });\n  };\n\n  return <button onClick={handleAddToCart}>Add to Cart</button>;\n}`,
              },
              {
                id: 'nextjs',
                name: 'Next.js (App & Pages Router)',
                type: 'SSR Framework',
                file: 'app/layout.tsx or pages/_app.tsx',
                desc: 'Optimized script loading with Next.js next/script strategy="afterInteractive".',
                steps: [
                  'Open app/layout.tsx (App Router) or pages/_app.tsx (Pages Router).',
                  'Import Script from "next/script".',
                  'Add the Script component inside <head> with strategy="afterInteractive".',
                  'Next.js route changes will be tracked cleanly without duplicate calls.',
                ],
                code: `import Script from 'next/script';\n\nexport default function RootLayout({ children }: { children: React.ReactNode }) {\n  return (\n    <html lang="en">\n      <head>\n        <Script\n          src="${API_BASE_URL}/sdk.js"\n          data-site-id="${siteTrackingId}"\n          strategy="afterInteractive"\n        />\n      </head>\n      <body>{children}</body>\n    </html>\n  );\n}`,
                customCode: `'use client';\n\nexport function PricingButton({ planName }: { planName: string }) {\n  const onSelectPlan = () => {\n    (window as any).WebPilot?.track('pricing_selected', {\n      plan: planName\n    });\n  };\n\n  return <button onClick={onSelectPlan}>Select {planName}</button>;\n}`,
              },
              {
                id: 'vue',
                name: 'Vue.js / Nuxt 3',
                type: 'Web Application',
                file: 'nuxt.config.ts or index.html',
                desc: 'Head configuration for Nuxt 3 or Vue Single Page Applications.',
                steps: [
                  'For Nuxt 3: Open nuxt.config.ts and append to app.head.script array.',
                  'For Vue CLI / Vite: Add script tag to index.html inside <head>.',
                  'Trigger telemetry in Vue methods or <script setup>.',
                ],
                code: `// nuxt.config.ts\nexport default defineNuxtConfig({\n  app: {\n    head: {\n      script: [\n        {\n          src: '${API_BASE_URL}/sdk.js',\n          'data-site-id': '${siteTrackingId}',\n          async: true,\n        }\n      ]\n    }\n  }\n});`,
                customCode: `<script setup>\nconst onBookAppointment = () => {\n  window.WebPilot?.track('appointment_booked', {\n    doctor: 'Dr. Sharma',\n    specialization: 'Ayurveda'\n  });\n};\n</script>`,
              },
              {
                id: 'wordpress',
                name: 'WordPress / WooCommerce',
                type: 'CMS & E-Commerce',
                file: 'Appearance > Theme File Editor > header.php',
                desc: 'Embed via WordPress Theme Header or using the free WPCode plugin.',
                steps: [
                  'Log in to your WordPress Admin dashboard.',
                  'Go to Plugins > Add New > Install "WPCode" (Insert Headers and Footers).',
                  'Navigate to Code Snippets > Header & Footer.',
                  'Paste the embed script below into the "Header" box and click Save.',
                ],
                code: `<!-- Paste in WordPress Header (header.php) before </head>: -->\n<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `// In WooCommerce functions.php (track purchase on order completed):\nadd_action('woocommerce_thankyou', function($order_id) {\n    echo "<script>window.WebPilot && WebPilot.track('purchase', { order_id: '" . $order_id . "' });</script>";\n});`,
              },
              {
                id: 'shopify',
                name: 'Shopify Store',
                type: 'E-Commerce Platform',
                file: 'Online Store > Themes > Edit code > layout/theme.liquid',
                desc: 'Full store visitor and checkout analytics inside your Shopify theme.',
                steps: [
                  'Log in to your Shopify Admin.',
                  'Go to Online Store > Themes > Click "..." (Actions) > Edit code.',
                  'Under the Layout folder, click layout/theme.liquid.',
                  'Scroll down and paste the script snippet right before the </head> tag.',
                  'Click "Save". WebPilot will immediately start tracking store traffic.',
                ],
                code: `<!-- Paste inside layout/theme.liquid right before </head> -->\n<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `<!-- Track Add To Cart in product page: -->\n<script>\n  document.querySelector('.add-to-cart-btn')?.addEventListener('click', function() {\n    window.WebPilot && WebPilot.track('add_to_cart', {\n      product_id: '{{ product.id }}',\n      title: '{{ product.title | escape }}'\n    });\n  });\n</script>`,
              },
              {
                id: 'react-native',
                name: 'React Native / Expo (Android APK & iOS)',
                type: 'Mobile APK Application',
                file: 'src/services/analytics.ts',
                desc: 'Lightweight HTTP telemetry service for mobile Android APKs and iOS apps.',
                steps: [
                  'Create src/services/analytics.ts in your React Native / Expo project.',
                  'Paste the mobile telemetry service code below.',
                  'Call trackMobileEvent("screen_view", { screen: "Home" }) on navigation change.',
                  'Build your Android APK: npx eas build -p android --profile preview.',
                ],
                code: `// src/services/analytics.ts\nimport { Platform } from 'react-native';\n\nconst WEBPILOT_SITE_ID = '${siteTrackingId}';\nconst ENDPOINT = '${API_BASE_URL}/api/v1/tracking/collect';\n\nexport async function trackMobileEvent(eventName: string, properties: Record<string, any> = {}) {\n  try {\n    await fetch(ENDPOINT, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({\n        eventId: 'apk_' + Math.random().toString(36).substring(2, 10),\n        siteId: WEBPILOT_SITE_ID,\n        visitorId: 'mobile_user_' + Platform.OS,\n        sessionId: 'session_' + Date.now(),\n        eventName: eventName,\n        eventProperties: properties,\n        pageUrl: 'app://' + Platform.OS + '/' + eventName,\n        pageTitle: 'Mobile Screen: ' + eventName,\n        timestamp: new Date().toISOString(),\n        deviceType: 'mobile',\n        os: Platform.OS === 'android' ? 'Android' : 'iOS',\n      }),\n    });\n  } catch (err) {\n    console.warn('WebPilot telemetry error:', err);\n  }\n}`,
                customCode: `// Inside your React Native Screen:\nimport { trackMobileEvent } from './services/analytics';\n\nexport function OrderScreen() {\n  const handlePlaceOrder = () => {\n    trackMobileEvent('purchase', { order_id: 'ORD-554', amount: 1499 });\n  };\n  return <Button title="Place Order" onPress={handlePlaceOrder} />;\n}`,
              },
              {
                id: 'flutter',
                name: 'Flutter (Android APK & iOS)',
                type: 'Cross-Platform Mobile APK',
                file: 'lib/services/webpilot_tracker.dart',
                desc: 'Native Dart HTTP telemetry service for Flutter Android APKs.',
                steps: [
                  'Add http package to pubspec.yaml: flutter pub add http.',
                  'Create lib/services/webpilot_tracker.dart and paste the code below.',
                  'Call WebPilotTracker.track("page_view", { "screen": "Dashboard" }) on screen load.',
                  'Build release APK: flutter build apk --release.',
                ],
                code: `// lib/services/webpilot_tracker.dart\nimport 'dart:convert';\nimport 'package:http/http.dart' as http;\nimport 'dart:io' show Platform;\n\nclass WebPilotTracker {\n  static const String siteId = '${siteTrackingId}';\n  static const String endpoint = '${API_BASE_URL}/api/v1/tracking/collect';\n\n  static Future<void> track(String eventName, [Map<String, dynamic>? properties]) async {\n    try {\n      final body = jsonEncode({\n        'eventId': 'flutter_\${DateTime.now().millisecondsSinceEpoch}',\n        'siteId': siteId,\n        'visitorId': 'flutter_\${Platform.operatingSystem}',\n        'sessionId': 'session_\${DateTime.now().day}',\n        'eventName': eventName,\n        'eventProperties': properties ?? {},\n        'pageUrl': 'app://\${Platform.operatingSystem}/$eventName',\n        'pageTitle': 'Flutter: $eventName',\n        'timestamp': DateTime.now().toUtc().toIso8601String(),\n        'deviceType': 'mobile',\n        'os': Platform.isAndroid ? 'Android' : 'iOS',\n      });\n\n      await http.post(\n        Uri.parse(endpoint),\n        headers: {'Content-Type': 'application/json'},\n        body: body,\n      );\n    } catch (e) {\n      print('WebPilot telemetry error: $e');\n    }\n  }\n}`,
                customCode: `// In any Flutter Widget:\nElevatedButton(\n  onPressed: () {\n    WebPilotTracker.track('appointment_booked', {\n      'doctor': 'Dr. Deshmukh',\n      'fee': 1200\n    });\n  },\n  child: Text('Book Appointment'),\n);`,
              },
              {
                id: 'android-kotlin',
                name: 'Android Native (Kotlin APK)',
                type: 'Native Android APK',
                file: 'app/src/main/java/.../WebPilotAnalytics.kt',
                desc: 'Native Android Kotlin service using OkHttp to stream analytics from your APK.',
                steps: [
                  'Add OkHttp dependency to app/build.gradle: implementation("com.squareup.okhttp3:okhttp:4.12.0").',
                  'Create WebPilotAnalytics.kt in your app package.',
                  'Call WebPilotAnalytics.track("app_opened") in MainActivity onCreate().',
                  'Compile and build APK: ./gradlew assembleRelease.',
                ],
                code: `// WebPilotAnalytics.kt\nimport okhttp3.MediaType.Companion.toMediaType\nimport okhttp3.OkHttpClient\nimport okhttp3.Request\nimport okhttp3.RequestBody.Companion.toRequestBody\nimport org.json.JSONObject\n\nobject WebPilotAnalytics {\n    private const val SITE_ID = "${siteTrackingId}"\n    private const val ENDPOINT = "${API_BASE_URL}/api/v1/tracking/collect"\n    private val client = OkHttpClient()\n\n    fun track(eventName: String, props: Map<String, Any> = emptyMap()) {\n        val json = JSONObject().apply {\n            put("eventId", "kt_" + System.currentTimeMillis())\n            put("siteId", SITE_ID)\n            put("visitorId", "android_device")\n            put("sessionId", "session_" + System.currentTimeMillis())\n            put("eventName", eventName)\n            put("pageUrl", "app://android/$eventName")\n            put("timestamp", java.time.Instant.now().toString())\n            put("deviceType", "mobile")\n            put("os", "Android")\n            put("eventProperties", JSONObject(props))\n        }\n\n        val body = json.toString().toRequestBody("application/json".toMediaType())\n        val req = Request.Builder().url(ENDPOINT).post(body).build()\n        client.newCall(req).enqueue(object : okhttp3.Callback {\n            override fun onFailure(call: okhttp3.Call, e: java.io.IOException) {}\n            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) { response.close() }\n        })\n    }\n}`,
                customCode: `// Inside any Activity / Fragment:\nfindViewById<Button>(R.id.btn_enquiry).setOnClickListener {\n    WebPilotAnalytics.track("form_enquiry", mapOf("subject" to "Consultation"))\n}`,
              },
              {
                id: 'webview-apk',
                name: 'WebView / Hybrid APK (Capacitor / Cordova / Ionic)',
                type: 'Hybrid Mobile APK',
                file: 'www/index.html or public/index.html',
                desc: 'For Cordova, Capacitor, Ionic, or Android WebView wrapped APKs.',
                steps: [
                  'Open your hybrid project’s www/index.html or public/index.html.',
                  'Paste the WebPilot script tag inside <head>.',
                  'When built into an APK, the WebView automatically executes and transmits telemetry.',
                ],
                code: `<!-- Paste in www/index.html <head> -->\n<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `<button onclick="WebPilot.track('in_app_click', { action: 'contact_support' })">\n  Support\n</button>`,
              },
            ];

            const guide = currentGuide.find((g) => g.id === selectedTech) || currentGuide[0];

            const copyCode = (codeText: string) => {
              navigator.clipboard.writeText(codeText);
              toast.success(`Copied ${guide.name} setup code!`);
            };

            return (
              <Card className="bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-800/80">
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{guide.name} Installation</CardTitle>
                      <Badge variant="info">{guide.type}</Badge>
                    </div>
                    <CardDescription className="mt-1">{guide.desc}</CardDescription>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Target File:</span>
                    <span className="font-mono text-xs text-blue-600 dark:text-blue-400 font-semibold">{guide.file}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6 pt-5">
                  {/* Step-by-Step Instructions */}
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Step-by-Step Instructions:
                    </h4>
                    <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                      {guide.steps.map((st, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600/10 text-blue-600 dark:text-blue-400 font-bold text-[10px] shrink-0 mt-0.5">
                            {sIdx + 1}
                          </span>
                          <span>{st}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Primary Embed / Integration Snippet */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                        Integration Code ({guide.file})
                      </label>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyCode(guide.code)}
                        leftIcon={<Copy className="h-3.5 w-3.5" />}
                      >
                        Copy Integration Code
                      </Button>
                    </div>
                    <pre className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                      {guide.code}
                    </pre>
                  </div>

                  {/* Custom Action / Event Tracking Snippet */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase">
                        Custom Action / Conversion Tracking Example
                      </label>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyCode(guide.customCode)}
                        leftIcon={<Copy className="h-3.5 w-3.5" />}
                      >
                        Copy Event Code
                      </Button>
                    </div>
                    <pre className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                      {guide.customCode}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            );
          })()}
        </div>
      )}

      {/* VISITOR ACTIVITY & CLICKSTREAM INSPECTION MODAL */}
      <Modal
        isOpen={!!inspectingVisitor}
        onClose={() => setInspectingVisitor(null)}
        title={`Visitor Profile: ${inspectingVisitor?.anonymousId || ''}`}
        description="Comprehensive first-party identity, session history, and full chronological clickstream."
        maxWidth="2xl"
      >
        {inspectingVisitor && (
          <div className="space-y-6 max-h-[75vh] overflow-y-auto pr-1">
            {/* Quick Specs Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Operating System</span>
                <span className="text-xs font-semibold text-white mt-0.5 block">{inspectingVisitor.operatingSystem}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Browser</span>
                <span className="text-xs font-semibold text-white mt-0.5 block">{inspectingVisitor.browser}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">Device Type</span>
                <span className="text-xs font-semibold text-white mt-0.5 capitalize block">{inspectingVisitor.deviceType}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase font-bold block">First Source</span>
                <span className="text-xs font-semibold text-blue-400 mt-0.5 block">{inspectingVisitor.source || 'Direct'}</span>
              </div>
            </div>

            {/* Sessions History */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-blue-400" />
                  Recorded Sessions ({inspectingVisitor.recentSessions?.length || 0})
                </h4>
              </div>
              <div className="space-y-2">
                {inspectingVisitor.recentSessions?.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  inspectingVisitor.recentSessions.map((s: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-white">{s.sessionId}</span>
                          {s.isBounce && <Badge variant="warning">Bounce</Badge>}
                        </div>
                        <p className="text-[11px] text-slate-400">
                          Landing: <span className="font-mono text-slate-300">{s.landingPage || '/'}</span>
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-blue-400 block">{s.durationSeconds || 0}s duration</span>
                        <span className="text-[10px] text-slate-500">{new Date(s.startedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 py-3 text-center">No session records found.</p>
                )}
              </div>
            </div>

            {/* Event Clickstream Timeline */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-indigo-400" />
                  Chronological Event Stream ({inspectingVisitor.recentActivity?.length || 0})
                </h4>
              </div>
              <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-800">
                {inspectingVisitor.recentActivity?.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  inspectingVisitor.recentActivity.map((ev: any, idx: number) => (
                    <div key={idx} className="relative pl-8 space-y-1">
                      <span className="absolute left-1.5 top-1.5 h-3.5 w-3.5 rounded-full bg-slate-900 border-2 border-blue-500" />
                      <div className="p-3 rounded-xl bg-slate-800/50 border border-slate-800 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-blue-400">{ev.eventName}</span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 font-mono break-all">{ev.pageUrl}</p>
                        {ev.pageTitle && <p className="text-[11px] text-slate-400 italic">{ev.pageTitle}</p>}
                        {ev.eventProperties && Object.keys(ev.eventProperties).length > 0 && (
                          <pre className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] font-mono text-slate-300 overflow-x-auto">
                            {JSON.stringify(ev.eventProperties, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-500 py-4 text-center">No telemetry events logged for this visitor.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
