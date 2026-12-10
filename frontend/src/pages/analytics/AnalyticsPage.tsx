import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  Activity,
  Laptop,
  Smartphone,
  Tablet,
  RefreshCw,
  Copy,
  Code2,
  GitCommit,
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
  AlertCircle,
  Trash2,
  Plus,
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
import { useThemeStore } from '../../store/useThemeStore';
import { cn } from '../../utils';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

export const AnalyticsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'visitors' | 'pages' | 'live' | 'funnel' | 'events' | 'sdk'>('overview');
  const [range, setRange] = useState<'today' | 'yesterday' | '7d' | '30d' | '90d' | 'custom'>('30d');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [visitorTypeFilter, setVisitorTypeFilter] = useState<'all' | 'new' | 'returning'>('all');
  const [selectedWebsiteId, setSelectedWebsiteId] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<string>('');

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
  const [environmentStats, setEnvironmentStats] = useState<{ browsers: any[]; operatingSystems: any[] }>({
    browsers: [],
    operatingSystems: [],
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [events, setEvents] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [funnel, setFunnel] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [conversionGoals, setConversionGoals] = useState<any[]>([]);
  const [newGoalEventName, setNewGoalEventName] = useState('');
  const [savingGoal, setSavingGoal] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [journeys, setJourneys] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [liveStats, setLiveStats] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [visitors, setVisitors] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [inspectingVisitor, setInspectingVisitor] = useState<any | null>(null);
  const [deletingVisitor, setDeletingVisitor] = useState(false);
  const [visitorSearch, setVisitorSearch] = useState<string>('');
  const [pageSearch, setPageSearch] = useState<string>('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sdkStatus, setSdkStatus] = useState<any>(null);

  const [loading, setLoading] = useState(true);
  const [testSending, setTestSending] = useState(false);
  const [selectedTech, setSelectedTech] = useState<string>('html');
  const [techCategory, setTechCategory] = useState<'all' | 'web' | 'mobile'>('all');

  const toast = useToast();
  const { theme } = useThemeStore();

  const tooltipStyles =
    theme === 'dark'
      ? { backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '0.5rem', fontSize: '12px', color: '#f4f4f5' }
      : { backgroundColor: '#ffffff', borderColor: '#e4e4e7', borderRadius: '0.5rem', fontSize: '12px', color: '#18181b' };

  useEffect(() => {
    apiClient
      .get('/api/websites')
      .then((res) => {
        const sites = res.data.data || [];
        setWebsites(sites);
        if (sites.length > 0) {
          setSelectedWebsiteId((prev) => prev || sites[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const loadAnalytics = useCallback(
    async (siteId?: string, currentRange?: string) => {
      const targetSiteId = siteId || selectedWebsiteId;
      const targetRange = currentRange || range;

      if (!targetSiteId) return;
      if (targetRange === 'custom' && !customStart) return;
      setLoading(true);

      try {
        const queryParams = new URLSearchParams({
          range: targetRange,
          websiteId: targetSiteId,
        });
        if (targetRange === 'custom' && customStart) queryParams.set('startDate', customStart);
        if (targetRange === 'custom' && customEnd) queryParams.set('endDate', customEnd);
        if (deviceFilter !== 'all') queryParams.set('deviceType', deviceFilter);
        if (visitorTypeFilter !== 'all') queryParams.set('visitorType', visitorTypeFilter);

        const [
          overviewRes,
          timeseriesRes,
          sourcesRes,
          pagesRes,
          envRes,
          eventsRes,
          funnelRes,
          journeysRes,
          liveRes,
          visitorsRes,
          goalsRes,
        ] = await Promise.allSettled([
          apiClient.get(`/api/analytics/overview?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/timeseries?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/sources?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/pages?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/environment?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/events?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/funnel?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/journeys?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/live?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/visitors?${queryParams.toString()}`),
          apiClient.get(`/api/analytics/conversions?websiteId=${targetSiteId}`),
        ]);

        if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value.data.data);
        if (timeseriesRes.status === 'fulfilled') setTimeseries(timeseriesRes.value.data.data);
        if (sourcesRes.status === 'fulfilled') setSources(sourcesRes.value.data.data);
        if (pagesRes.status === 'fulfilled') setPages(pagesRes.value.data.data);
        if (envRes.status === 'fulfilled') {
          const envData = envRes.value.data.data;
          setDevices(envData?.devices || []);
          setEnvironmentStats({
            browsers: envData?.browsers || [],
            operatingSystems: envData?.operatingSystems || [],
          });
        }
        if (eventsRes.status === 'fulfilled') setEvents(eventsRes.value.data.data);
        if (funnelRes.status === 'fulfilled') setFunnel(funnelRes.value.data.data);
        if (journeysRes.status === 'fulfilled') setJourneys(journeysRes.value.data.data);
        if (liveRes.status === 'fulfilled') setLiveStats(liveRes.value.data.data);
        if (visitorsRes.status === 'fulfilled') setVisitors(visitorsRes.value.data.data || []);
        if (goalsRes.status === 'fulfilled') setConversionGoals(goalsRes.value.data.data || []);

        setLastUpdated(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

        try {
          const statusRes = await apiClient.get(`/api/v1/tracking/status?siteId=${targetSiteId}`);
          setSdkStatus(statusRes.data.data);
        } catch {
          // Ignore status fallback
        }
      } catch {
        // Silently handle
      } finally {
        setLoading(false);
      }
    },
    [selectedWebsiteId, range, customStart, customEnd, deviceFilter, visitorTypeFilter]
  );

  useEffect(() => {
    if (selectedWebsiteId) {
      loadAnalytics(selectedWebsiteId, range);
    }
  }, [selectedWebsiteId, range, customStart, customEnd, deviceFilter, visitorTypeFilter, loadAnalytics]);

  const handleSaveConversionGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWebsiteId || !newGoalEventName.trim()) return;
    setSavingGoal(true);
    try {
      await apiClient.post('/api/analytics/conversions', {
        websiteId: selectedWebsiteId,
        eventName: newGoalEventName.trim(),
        isConversion: true,
      });
      toast.success('Conversion event configured');
      setNewGoalEventName('');
      await loadAnalytics();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to save conversion goal');
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteConversionGoal = async (id: string) => {
    try {
      await apiClient.delete(`/api/analytics/conversions/${id}`);
      toast.success('Conversion goal removed');
      await loadAnalytics();
    } catch {
      toast.error('Failed to remove conversion goal');
    }
  };

  const handleDeleteVisitor = async (visitorId: string) => {
    setDeletingVisitor(true);
    try {
      await apiClient.delete(`/api/analytics/visitors/${visitorId}`);
      toast.success('Visitor telemetry erased');
      setInspectingVisitor(null);
      await loadAnalytics();
    } catch {
      toast.error('Failed to erase visitor record');
    } finally {
      setDeletingVisitor(false);
    }
  };

  const activeWebsite = websites.find((s) => s.id === selectedWebsiteId);
  const siteTrackingId = activeWebsite?.trackingSiteId || activeWebsite?.id || 'YOUR_SITE_ID';

  const sendTestPing = async () => {
    if (!activeWebsite) {
      toast.error('Please register a website first.');
      return;
    }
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
        pageUrl: activeWebsite.url,
        pageTitle: `${activeWebsite.name} (Verification)`,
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

      toast.success('Verification event recorded in database');
      await loadAnalytics(selectedWebsiteId, range);
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const msg = (err as any)?.message || 'Failed to send verification event.';
      toast.error(msg);
    } finally {
      setTestSending(false);
    }
  };

  const formatDuration = (sec: number) => {
    if (!sec || sec <= 0) return '0s';
    if (sec < 60) return `${sec}s`;
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}m ${rem}s`;
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const getVisitorDisplay = (v: any) => {
    const cleanHex = (v?.anonymousId || '').replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() || '0000';
    const shortCode = `#${cleanHex}`;
    if (v?.externalUserId) {
      return {
        title: v.externalUserId,
        subtitle: `Visitor ${shortCode}`,
        initials: v.externalUserId.slice(0, 2).toUpperCase(),
        isIdentified: true,
      };
    }
    return {
      title: `Visitor ${shortCode}`,
      subtitle: (v?.anonymousId || '').slice(0, 18) + '...',
      initials: cleanHex.slice(0, 2),
      isIdentified: false,
    };
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center shrink-0">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Analytics
                </h1>
                {liveStats?.activeVisitorsNow > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>{liveStats.activeVisitorsNow} active</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                First-party visitor, session, and page telemetry{lastUpdated ? ` • Updated ${lastUpdated}` : ''}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={selectedWebsiteId}
              onChange={(e) => setSelectedWebsiteId(e.target.value)}
              disabled={websites.length === 0}
              className="h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none w-full sm:w-auto sm:min-w-[220px] sm:max-w-[280px]"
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

            <Button variant="outline" size="sm" onClick={() => loadAnalytics()} isLoading={loading} aria-label="Refresh analytics" className="shrink-0">
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={deviceFilter}
              onChange={(e) => setDeviceFilter(e.target.value)}
              aria-label="Filter by device"
              className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none"
            >
              <option value="all">All Devices</option>
              <option value="desktop">Desktop</option>
              <option value="mobile">Mobile</option>
              <option value="tablet">Tablet</option>
            </select>

            <select
              value={visitorTypeFilter}
              onChange={(e) => setVisitorTypeFilter(e.target.value as 'all' | 'new' | 'returning')}
              aria-label="Filter by visitor type"
              className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none"
            >
              <option value="all">All Visitors</option>
              <option value="new">New Visitors</option>
              <option value="returning">Returning</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-0.5 text-xs overflow-x-auto max-w-full">
              {(['today', 'yesterday', '7d', '30d', '90d', 'custom'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={cn(
                    'px-2.5 py-1 rounded-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
                    range === r
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                  )}
                >
                  {r === 'today' ? 'Today' : r === 'yesterday' ? 'Yesterday' : r === 'custom' ? 'Custom' : r.toUpperCase()}
                </button>
              ))}
            </div>

            {range === 'custom' && (
              <div className="flex items-center gap-1.5 text-xs">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-xs text-zinc-800 dark:text-zinc-200"
                />
                <span className="text-zinc-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2 text-xs text-zinc-800 dark:text-zinc-200"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Missing Website Prompt */}
      {websites.length === 0 && !loading && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-xs">
          <div className="flex items-start sm:items-center gap-2.5 text-amber-800 dark:text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" />
            <span>No website registered yet. Add a website to get your unique Site ID and start collecting analytics.</span>
          </div>
          <Link to="/websites/new" className="shrink-0">
            <Button size="sm">Add Website</Button>
          </Link>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-1 rounded-xl border border-zinc-200/90 dark:border-zinc-800/90 bg-zinc-100/70 dark:bg-zinc-900/70 p-1 overflow-x-auto no-scrollbar text-xs">
        {[
          { key: 'overview', label: 'Overview', icon: TrendingUp },
          { key: 'visitors', label: 'Visitors', icon: Users },
          { key: 'pages', label: 'Pages', icon: FileText },
          { key: 'live', label: 'Realtime', icon: Activity },
          { key: 'funnel', label: 'Funnels & Journeys', icon: GitCommit },
          { key: 'events', label: 'Events', icon: MousePointer },
          { key: 'sdk', label: 'SDK Setup', icon: Code2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer whitespace-nowrap shrink-0',
                isActive
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs border border-zinc-200/70 dark:border-zinc-700/70'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-zinc-800/50'
              )}
            >
              <Icon className={cn('h-3.5 w-3.5 shrink-0', isActive && 'text-blue-600 dark:text-blue-400')} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Unified Metric Grid (Plausible-style crisp metrics, zero hardcoded percentages) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Unique Visitors</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview?.uniqueVisitors ?? 0}
              </h3>
            </Card>

            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Sessions</p>
              <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                {overview?.totalSessions ?? 0}
              </h3>
            </Card>

            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Pageviews</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview?.totalPageViews ?? 0}
              </h3>
            </Card>

            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Pages / Session</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview?.pagesPerSession ?? 0}
              </h3>
            </Card>

            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Bounce Rate</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview?.bounceRate ?? 0}%
              </h3>
            </Card>

            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Avg Duration</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {formatDuration(overview?.avgSessionDuration ?? 0)}
              </h3>
            </Card>
          </div>

          {/* Primary Traffic Chart */}
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
              <div>
                <CardTitle>Traffic Trend</CardTitle>
                <CardDescription>Visitors and pageviews over the selected period.</CardDescription>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                  <span className="h-2 w-2 rounded-full bg-blue-600" /> Visitors
                </span>
                <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                  <span className="h-2 w-2 rounded-full bg-zinc-400 dark:bg-zinc-500" /> Pageviews
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={timeseries}>
                    <defs>
                      <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                        <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#27272a' : '#e4e4e7'} />
                    <XAxis dataKey="label" stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#71717a" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyles} />
                    <Area
                      type="monotone"
                      dataKey="visitors"
                      stroke="#2563eb"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#colorVisitors)"
                    />
                    <Area
                      type="monotone"
                      dataKey="pageviews"
                      stroke="#71717a"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fillOpacity={0}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Split Tables: Top Sources & Top Pages */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <div>
                  <CardTitle>Top Sources</CardTitle>
                  <CardDescription>Referrer channels and bounce rate.</CardDescription>
                </div>
                <Badge variant="outline">Channels</Badge>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full min-w-[360px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                        <th className="py-2.5 px-3">Source</th>
                        <th className="py-2.5 px-3 text-right">Bounce Rate</th>
                        <th className="py-2.5 px-3 text-right">Sessions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {sources.length > 0 ? (
                        sources.map((src, i) => (
                          <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                            <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-zinc-100">{src.name}</td>
                            <td className="py-2.5 px-3 text-right text-zinc-500 tabular-nums">{src.bounceRate}%</td>
                            <td className="py-2.5 px-3 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                              {src.sessions}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-zinc-500">
                            No traffic sources recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                <div>
                  <CardTitle>Top Pages</CardTitle>
                  <CardDescription>Most visited paths and average time.</CardDescription>
                </div>
                <button
                  onClick={() => setActiveTab('pages')}
                  className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer shrink-0"
                >
                  View all ({pages.length}) <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full min-w-[360px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                        <th className="py-2.5 px-3">Path</th>
                        <th className="py-2.5 px-3 text-right">Avg Time</th>
                        <th className="py-2.5 px-3 text-right">Views</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                      {pages.length > 0 ? (
                        pages.slice(0, 8).map((p, i) => (
                          <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                            <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-800 dark:text-zinc-200 truncate max-w-[200px]">
                              {p.path}
                            </td>
                            <td className="py-2.5 px-3 text-right text-zinc-500 tabular-nums">
                              {formatDuration(p.avgDuration)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                              {p.views}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={3} className="py-8 text-center text-zinc-500">
                            No pageviews recorded yet.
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

      {/* TAB: VISITORS (PER-USER PROFILES) */}
      {activeTab === 'visitors' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Visitors Identified</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">{visitors.length}</h3>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Sessions</p>
              <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                {visitors.reduce((acc, v) => acc + (v.totalSessions || 0), 0)}
              </h3>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Events</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {visitors.reduce((acc, v) => acc + (v.totalEvents || 0), 0)}
              </h3>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Active Today</p>
              <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {visitors.filter((v) => new Date(v.lastSeenAt).toDateString() === new Date().toDateString()).length}
              </h3>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <CardTitle>Visitor Profiles</CardTitle>
                <CardDescription>
                  Per-visitor device details, sessions, and clickstream timeline.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search ID, OS, browser..."
                  value={visitorSearch}
                  onChange={(e) => setVisitorSearch(e.target.value)}
                  className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pl-9 pr-3 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
                />
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                      <th className="py-3 px-4">Visitor ID</th>
                      <th className="py-3 px-4">Device & Browser</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4 text-center">Sessions</th>
                      <th className="py-3 px-4 text-center">Pageviews</th>
                      <th className="py-3 px-4">Last Seen</th>
                      <th className="py-3 px-4 text-right">Activity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {(() => {
                      const filtered = visitors.filter((v) => {
                        if (!visitorSearch.trim()) return true;
                        const q = visitorSearch.toLowerCase();
                        return (
                          v.anonymousId?.toLowerCase().includes(q) ||
                          v.externalUserId?.toLowerCase().includes(q) ||
                          v.deviceType?.toLowerCase().includes(q) ||
                          v.browser?.toLowerCase().includes(q) ||
                          v.operatingSystem?.toLowerCase().includes(q) ||
                          v.source?.toLowerCase().includes(q)
                        );
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-zinc-500">
                              <Users className="h-7 w-7 mx-auto mb-2 opacity-40" />
                              <p className="font-medium text-zinc-700 dark:text-zinc-300">No visitors recorded yet.</p>
                              <p className="text-[11px] mt-1">Install the tracking script on your site to capture real visitors.</p>
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((v) => {
                        const DevIcon = v.deviceType === 'mobile' ? Smartphone : v.deviceType === 'tablet' ? Tablet : Laptop;
                        const display = getVisitorDisplay(v);
                        return (
                          <tr
                            key={v.id}
                            className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors cursor-pointer"
                            onClick={() => setInspectingVisitor(v)}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={cn(
                                    'h-7 w-7 rounded-md flex items-center justify-center font-semibold font-mono text-[11px] shrink-0',
                                    display.isIdentified
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200'
                                  )}
                                >
                                  {display.initials}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-medium text-zinc-900 dark:text-white truncate max-w-[200px]">
                                      {display.title}
                                    </span>
                                    {display.isIdentified && (
                                      <Badge variant="info" size="sm">Identified</Badge>
                                    )}
                                  </div>
                                  <span className="font-mono text-[10px] text-zinc-500 block truncate max-w-[180px]">
                                    {display.subtitle}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                              <div className="flex items-center gap-1.5">
                                <DevIcon className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                                <span>{v.operatingSystem}</span>
                                <span className="text-zinc-400">•</span>
                                <span className="text-zinc-500 dark:text-zinc-400">{v.browser}</span>
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <Badge variant="outline">{v.source || 'Direct'}</Badge>
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-zinc-900 dark:text-white tabular-nums">
                              {v.totalSessions}
                            </td>
                            <td className="py-3 px-4 text-center font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                              {v.totalPageViews}
                            </td>
                            <td className="py-3 px-4 text-zinc-500 text-[11px] tabular-nums">
                              {new Date(v.lastSeenAt).toLocaleString()}
                            </td>
                            <td className="py-3 px-4 text-right">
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

      {/* TAB: PAGES (PER-PAGE BREAKDOWN) */}
      {activeTab === 'pages' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Unique Pages</p>
              <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">{pages.length}</h3>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Pageviews</p>
              <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                {pages.reduce((acc, p) => acc + (p.views || 0), 0)}
              </h3>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Top Page</p>
              <h3 className="text-sm font-mono font-semibold text-zinc-900 dark:text-white mt-2 truncate">
                {pages[0]?.path || '/'}
              </h3>
            </Card>
            <Card className="p-4">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Avg Time on Page</p>
              <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                {formatDuration(Math.round(pages.reduce((acc, p) => acc + (p.avgDuration || 0), 0) / (pages.length || 1)))}
              </h3>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <CardTitle>Pages Breakdown</CardTitle>
                <CardDescription>
                  Views, unique visitors, duration, and bounce rate per URL path.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Filter by path or title..."
                  value={pageSearch}
                  onChange={(e) => setPageSearch(e.target.value)}
                  className="h-9 w-full rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 pl-9 pr-3 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
                />
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                      <th className="py-3 px-4">Page Path & Title</th>
                      <th className="py-3 px-4">Pageviews</th>
                      <th className="py-3 px-4 text-center">Visitors</th>
                      <th className="py-3 px-4 text-center">Entries / Exits</th>
                      <th className="py-3 px-4 text-center">Avg Time</th>
                      <th className="py-3 px-4 text-center">Bounce Rate</th>
                      <th className="py-3 px-4 text-right">Last Visited</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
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
                            <td colSpan={7} className="py-12 text-center text-zinc-500">
                              <FileText className="h-7 w-7 mx-auto mb-2 opacity-40" />
                              <p className="font-medium text-zinc-700 dark:text-zinc-300">No pages recorded yet.</p>
                              <p className="text-[11px] mt-1">Visit pages on your site with the SDK installed to log pageviews.</p>
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((p, i) => (
                        <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                          <td className="py-3 px-4">
                            <div className="space-y-0.5 max-w-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-medium text-blue-600 dark:text-blue-400 truncate">
                                  {p.path}
                                </span>
                                {activeWebsite?.url && (
                                  <a
                                    href={activeWebsite.url.replace(/\/+$/, '') + (p.path.startsWith('/') ? p.path : '/' + p.path)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                                    title="Open page"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-500 truncate">{p.title || p.path}</p>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="space-y-1 w-40">
                              <div className="flex items-center justify-between text-xs font-medium tabular-nums">
                                <span className="text-zinc-900 dark:text-white">{p.views}</span>
                                <span className="text-zinc-400 text-[11px]">
                                  {Math.round((p.views / maxPageViews) * 100)}%
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                                <div
                                  className="h-full bg-blue-600 rounded-full"
                                  style={{ width: `${Math.max((p.views / maxPageViews) * 100, 3)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-zinc-900 dark:text-white tabular-nums">
                            {p.uniqueVisitors || 1}
                          </td>
                          <td className="py-3 px-4 text-center text-zinc-600 dark:text-zinc-400 tabular-nums">
                            {p.entries ?? 0} / {p.exits ?? 0}
                          </td>
                          <td className="py-3 px-4 text-center text-zinc-700 dark:text-zinc-300 tabular-nums">
                            {formatDuration(p.avgDuration)}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Badge variant={p.bounceRate > 60 ? 'warning' : 'success'}>
                              {p.bounceRate}%
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right text-zinc-500 text-[11px] tabular-nums">
                            {p.lastVisited ? new Date(p.lastVisited).toLocaleString() : '—'}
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

      {/* TAB: REALTIME & DEVICES */}
      {activeTab === 'live' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
              <div>
                <CardTitle>Active Visitors (Last 30 Minutes)</CardTitle>
                <CardDescription>Minute-by-minute telemetry activity.</CardDescription>
              </div>
              <span className="text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                {liveStats?.activeVisitorsNow ?? 0} active now
              </span>
            </CardHeader>
            <CardContent>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={liveStats?.last30MinutesHistogram || []}>
                    <XAxis dataKey="minute" stroke="#71717a" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyles} />
                    <Bar dataKey="count" fill="#2563eb" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {devices.map((dev, i) => {
              const Icon = dev.name === 'Desktop' ? Laptop : dev.name === 'Mobile' ? Smartphone : Tablet;
              return (
                <Card key={i} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">{dev.name}</h4>
                        <p className="text-xs text-zinc-500">{dev.percentage}% of sessions</p>
                      </div>
                    </div>
                    <span className="text-xl font-semibold text-zinc-900 dark:text-white tabular-nums">{dev.count}</span>
                  </div>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${dev.percentage}%` }}
                    />
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Browsers</CardTitle>
                <CardDescription>Session distribution by web browser.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5 text-xs">
                  {environmentStats.browsers.length > 0 ? (
                    environmentStats.browsers.map((b, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between font-medium">
                          <span className="text-zinc-800 dark:text-zinc-200">{b.name}</span>
                          <span className="text-zinc-500 tabular-nums">{b.count} ({b.percentage}%)</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-blue-600 rounded-full" style={{ width: `${b.percentage}%` }} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-zinc-500 py-4 text-center">No browser telemetry yet.</p>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle>Operating Systems</CardTitle>
                <CardDescription>Client operating system breakdown.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2.5 text-xs">
                  {environmentStats.operatingSystems.length > 0 ? (
                    environmentStats.operatingSystems.map((os, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="flex justify-between font-medium">
                          <span className="text-zinc-800 dark:text-zinc-200">{os.name}</span>
                          <span className="text-zinc-500 tabular-nums">{os.count} ({os.percentage}%)</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                          <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${os.percentage}%` }} />
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-zinc-500 py-4 text-center">No OS telemetry yet.</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB: FUNNELS & JOURNEYS */}
      {activeTab === 'funnel' && (
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle>Conversion Funnel &amp; Custom Goals</CardTitle>
                <CardDescription>
                  Progression from initial visit through engagement and configured conversion goals.
                </CardDescription>
              </div>
              <form onSubmit={handleSaveConversionGoal} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Conversion event (e.g. purchase)"
                  value={newGoalEventName}
                  onChange={(e) => setNewGoalEventName(e.target.value)}
                  className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
                />
                <Button type="submit" size="sm" variant="outline" isLoading={savingGoal} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                  Add Goal
                </Button>
              </form>
            </CardHeader>
            <CardContent className="space-y-5">
              {conversionGoals.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] font-medium text-zinc-500">Active Conversion Events:</span>
                  {conversionGoals.map((goal) => (
                    <span
                      key={goal.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-[11px] font-mono text-blue-700 dark:text-blue-300"
                    >
                      {goal.eventName}
                      <button
                        type="button"
                        onClick={() => handleDeleteConversionGoal(goal.id)}
                        className="text-blue-500 hover:text-rose-500 cursor-pointer"
                        title="Remove conversion goal"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="space-y-4">
                {funnel.map((step, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium">
                      <span className="text-zinc-900 dark:text-white flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] font-semibold">
                          {idx + 1}
                        </span>
                        {step.step}
                      </span>
                      <div className="flex items-center gap-3 text-zinc-500 tabular-nums">
                        <span>{step.count} users</span>
                        <span className="text-zinc-900 dark:text-white font-semibold">{step.percentage}%</span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(step.percentage, 2)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent User Journeys</CardTitle>
              <CardDescription>
                Sequence of pages and events recorded within recent visitor sessions.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {journeys.length > 0 ? (
                  journeys.map((j, i) => (
                    <div
                      key={i}
                      className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-mono">
                            {j.visitorId.substring(0, 14)}
                          </Badge>
                          <span className="text-zinc-500">{j.device}</span>
                        </div>
                        <span className="text-zinc-500 text-[11px] tabular-nums">
                          {new Date(j.startedAt).toLocaleString()} • {formatDuration(j.durationSeconds)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        {j.journeySteps.map((s: { eventName: string; pageUrl: string }, sIdx: number) => (
                          <React.Fragment key={sIdx}>
                            <span className="px-2.5 py-1 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 font-medium">
                              {s.eventName}
                            </span>
                            {sIdx < j.journeySteps.length - 1 && (
                              <span className="text-zinc-400">→</span>
                            )}
                          </React.Fragment>
                        ))}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-center py-8 text-zinc-500 text-xs">
                    No visitor sessions recorded yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: EVENTS */}
      {activeTab === 'events' && (
        <Card>
          <CardHeader>
            <CardTitle>Event Telemetry</CardTitle>
            <CardDescription>
              Frequency of tracked interactions across your site or app.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              {events.length > 0 ? (
                events.map((ev, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-mono text-[11px] font-medium shrink-0">
                        {i + 1}
                      </span>
                      <span className="font-medium text-zinc-900 dark:text-white font-mono truncate">{ev.eventName}</span>
                    </div>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="w-32 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden hidden sm:block">
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${ev.percentage}%` }}
                        />
                      </div>
                      <span className="text-zinc-900 dark:text-white font-semibold tabular-nums">{ev.count} hits</span>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-center py-8 text-zinc-500 text-xs">
                  No events recorded yet. Trigger <code className="font-mono text-blue-600 dark:text-blue-400">WebPilot.track(&apos;event_name&apos;)</code> from your site.
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: SDK SETUP */}
      {activeTab === 'sdk' && (
        <div className="space-y-6">
          <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-white">Tracking SDK Setup</h2>
                {sdkStatus?.status === 'ACTIVE' ? (
                  <Badge variant="success">Active</Badge>
                ) : (
                  <Badge variant="warning">Waiting for events</Badge>
                )}
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Install the lightweight tracker on any website, storefront, or mobile app.
              </p>
            </div>

            <Button variant="outline" size="sm" onClick={sendTestPing} isLoading={testSending}>
              Send verification ping
            </Button>
          </Card>

          <Card className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Public Site ID</p>
                <p className="font-mono text-sm font-semibold text-blue-600 dark:text-blue-400 mt-0.5 select-all break-all">
                  {siteTrackingId}
                </p>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Public identifier safe for client-side scripts and mobile builds.
              </p>
            </div>
          </Card>

          {/* Platform Filter */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <h3 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Choose your platform
              </h3>
              <div className="flex items-center rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 p-0.5 text-xs self-start sm:self-auto">
                {(['all', 'web', 'mobile'] as const).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setTechCategory(cat)}
                    className={cn(
                      'px-3 py-1 rounded-sm font-medium transition-colors cursor-pointer whitespace-nowrap',
                      techCategory === cat
                        ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-2xs'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    )}
                  >
                    {cat === 'all' ? 'All' : cat === 'web' ? 'Websites' : 'Mobile Apps'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {[
                { id: 'html', name: 'HTML5 / Static', icon: Globe, cat: 'web', badge: 'HTML' },
                { id: 'react', name: 'React.js / Vite', icon: Code2, cat: 'web', badge: 'React' },
                { id: 'nextjs', name: 'Next.js', icon: Laptop, cat: 'web', badge: 'Next.js' },
                { id: 'vue', name: 'Vue.js / Nuxt', icon: FileCode, cat: 'web', badge: 'Vue' },
                { id: 'wordpress', name: 'WordPress', icon: Globe, cat: 'web', badge: 'WordPress' },
                { id: 'shopify', name: 'Shopify Store', icon: Globe, cat: 'web', badge: 'Shopify' },
                { id: 'react-native', name: 'React Native', icon: Smartphone, cat: 'mobile', badge: 'APK / iOS' },
                { id: 'flutter', name: 'Flutter', icon: Smartphone, cat: 'mobile', badge: 'Dart APK' },
                { id: 'android-kotlin', name: 'Android Kotlin', icon: Terminal, cat: 'mobile', badge: 'Kotlin APK' },
                { id: 'webview-apk', name: 'Hybrid / WebView', icon: Smartphone, cat: 'mobile', badge: 'Hybrid APK' },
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
                        'flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-colors cursor-pointer',
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-500/10 text-zinc-900 dark:text-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                      )}
                    >
                      <div
                        className={cn(
                          'h-8 w-8 rounded-md flex items-center justify-center shrink-0',
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">{t.name}</p>
                        <span className="text-[10px] text-zinc-500 uppercase">{t.badge}</span>
                      </div>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Technology Guide Card */}
          {(() => {
            const currentGuide = [
              {
                id: 'html',
                name: 'HTML5 / Static Website',
                type: 'Website',
                file: 'index.html (<head>)',
                desc: 'Universal script tag for static sites, Apache, Nginx, PHP, or custom HTML templates.',
                steps: [
                  'Open your website HTML source file (index.html).',
                  'Locate the closing </head> tag.',
                  'Paste the WebPilot script tag directly above </head>.',
                  'Deploy your site. Pageviews, referrers, and sessions track automatically.',
                ],
                code: `<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `<button onclick="WebPilot.track('contact_submit', { form: 'lead_form' })">\n  Submit Enquiry\n</button>`,
              },
              {
                id: 'react',
                name: 'React.js / Vite SPA',
                type: 'Web Application',
                file: 'index.html or src/App.tsx',
                desc: 'Client-side SPA integration that tracks route changes and interactions.',
                steps: [
                  'Add the script tag into index.html inside the <head> section.',
                  'WebPilot automatically tracks SPA route changes.',
                  'Trigger custom events from any React component.',
                ],
                code: `<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `// Inside any React Component:\nexport function AddToCartButton({ product }) {\n  const handleAddToCart = () => {\n    (window as any).WebPilot?.track('add_to_cart', {\n      product_id: product.id,\n      name: product.name,\n      price: product.price\n    });\n  };\n\n  return <button onClick={handleAddToCart}>Add to Cart</button>;\n}`,
              },
              {
                id: 'nextjs',
                name: 'Next.js (App & Pages Router)',
                type: 'SSR Framework',
                file: 'app/layout.tsx or pages/_app.tsx',
                desc: 'Script loading with next/script strategy="afterInteractive".',
                steps: [
                  'Open app/layout.tsx or pages/_app.tsx.',
                  'Import Script from "next/script".',
                  'Add the Script component inside <head> with strategy="afterInteractive".',
                  'Route changes are tracked cleanly without duplicate events.',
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
                  'For Nuxt 3: Open nuxt.config.ts and add to app.head.script.',
                  'For Vue CLI / Vite: Add the script tag inside index.html <head>.',
                  'Call window.WebPilot?.track(...) in your methods.',
                ],
                code: `// nuxt.config.ts\nexport default defineNuxtConfig({\n  app: {\n    head: {\n      script: [\n        {\n          src: '${API_BASE_URL}/sdk.js',\n          'data-site-id': '${siteTrackingId}',\n          async: true,\n        }\n      ]\n    }\n  }\n});`,
                customCode: `<script setup>\nconst onBookAppointment = () => {\n  window.WebPilot?.track('appointment_booked', {\n    doctor: 'Dr. Sharma',\n    specialization: 'Ayurveda'\n  });\n};\n</script>`,
              },
              {
                id: 'wordpress',
                name: 'WordPress / WooCommerce',
                type: 'CMS & Store',
                file: 'Appearance > Theme File Editor > header.php',
                desc: 'Embed via WordPress Theme Header or WPCode plugin.',
                steps: [
                  'Log in to your WordPress Admin dashboard.',
                  'Go to Plugins > Add New > Install "WPCode".',
                  'Navigate to Code Snippets > Header & Footer.',
                  'Paste the script snippet into the Header section and Save.',
                ],
                code: `<!-- Paste in WordPress Header (header.php) before </head>: -->\n<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `// In WooCommerce functions.php (track purchase):\nadd_action('woocommerce_thankyou', function($order_id) {\n    echo "<script>window.WebPilot && WebPilot.track('purchase', { order_id: '" . $order_id . "' });</script>";\n});`,
              },
              {
                id: 'shopify',
                name: 'Shopify Store',
                type: 'E-Commerce',
                file: 'Online Store > Themes > Edit code > layout/theme.liquid',
                desc: 'Visitor and storefront analytics inside your Shopify theme.',
                steps: [
                  'Log in to your Shopify Admin.',
                  'Go to Online Store > Themes > Click "..." > Edit code.',
                  'Open layout/theme.liquid under the Layout folder.',
                  'Paste the script snippet directly before the </head> tag.',
                  'Click Save.',
                ],
                code: `<!-- Paste inside layout/theme.liquid right before </head> -->\n<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `<!-- Track Add To Cart on product page: -->\n<script>\n  document.querySelector('.add-to-cart-btn')?.addEventListener('click', function() {\n    window.WebPilot && WebPilot.track('add_to_cart', {\n      product_id: '{{ product.id }}',\n      title: '{{ product.title | escape }}'\n    });\n  });\n</script>`,
              },
              {
                id: 'react-native',
                name: 'React Native / Expo (APK & iOS)',
                type: 'Mobile App',
                file: 'src/services/analytics.ts',
                desc: 'HTTP telemetry helper for React Native Android APKs and iOS apps.',
                steps: [
                  'Create src/services/analytics.ts in your project.',
                  'Paste the service code below.',
                  'Call trackMobileEvent("screen_view", { screen: "Home" }) on screen change.',
                  'Build your APK as usual.',
                ],
                code: `// src/services/analytics.ts\nimport { Platform } from 'react-native';\n\nconst WEBPILOT_SITE_ID = '${siteTrackingId}';\nconst ENDPOINT = '${API_BASE_URL}/api/v1/tracking/collect';\n\nexport async function trackMobileEvent(eventName: string, properties: Record<string, any> = {}) {\n  try {\n    await fetch(ENDPOINT, {\n      method: 'POST',\n      headers: { 'Content-Type': 'application/json' },\n      body: JSON.stringify({\n        eventId: 'apk_' + Math.random().toString(36).substring(2, 10),\n        siteId: WEBPILOT_SITE_ID,\n        visitorId: 'mobile_user_' + Platform.OS,\n        sessionId: 'session_' + Date.now(),\n        eventName: eventName,\n        eventProperties: properties,\n        pageUrl: 'app://' + Platform.OS + '/' + eventName,\n        pageTitle: 'Mobile Screen: ' + eventName,\n        timestamp: new Date().toISOString(),\n        deviceType: 'mobile',\n        os: Platform.OS === 'android' ? 'Android' : 'iOS',\n      }),\n    });\n  } catch (err) {\n    console.warn('WebPilot telemetry error:', err);\n  }\n}`,
                customCode: `// Inside your React Native Screen:\nimport { trackMobileEvent } from './services/analytics';\n\nexport function OrderScreen() {\n  const handlePlaceOrder = () => {\n    trackMobileEvent('purchase', { order_id: 'ORD-554', amount: 1499 });\n  };\n  return <Button title="Place Order" onPress={handlePlaceOrder} />;\n}`,
              },
              {
                id: 'flutter',
                name: 'Flutter (APK & iOS)',
                type: 'Mobile App',
                file: 'lib/services/webpilot_tracker.dart',
                desc: 'Dart HTTP telemetry service for Flutter Android APKs.',
                steps: [
                  'Add http package: flutter pub add http.',
                  'Create lib/services/webpilot_tracker.dart and paste the code below.',
                  'Call WebPilotTracker.track("page_view", { "screen": "Dashboard" }).',
                  'Build release APK: flutter build apk --release.',
                ],
                code: `// lib/services/webpilot_tracker.dart\nimport 'dart:convert';\nimport 'package:http/http.dart' as http;\nimport 'dart:io' show Platform;\n\nclass WebPilotTracker {\n  static const String siteId = '${siteTrackingId}';\n  static const String endpoint = '${API_BASE_URL}/api/v1/tracking/collect';\n\n  static Future<void> track(String eventName, [Map<String, dynamic>? properties]) async {\n    try {\n      final body = jsonEncode({\n        'eventId': 'flutter_\${DateTime.now().millisecondsSinceEpoch}',\n        'siteId': siteId,\n        'visitorId': 'flutter_\${Platform.operatingSystem}',\n        'sessionId': 'session_\${DateTime.now().day}',\n        'eventName': eventName,\n        'eventProperties': properties ?? {},\n        'pageUrl': 'app://\${Platform.operatingSystem}/$eventName',\n        'pageTitle': 'Flutter: $eventName',\n        'timestamp': DateTime.now().toUtc().toIso8601String(),\n        'deviceType': 'mobile',\n        'os': Platform.isAndroid ? 'Android' : 'iOS',\n      });\n\n      await http.post(\n        Uri.parse(endpoint),\n        headers: {'Content-Type': 'application/json'},\n        body: body,\n      );\n    } catch (e) {\n      print('WebPilot telemetry error: $e');\n    }\n  }\n}`,
                customCode: `// In any Flutter Widget:\nElevatedButton(\n  onPressed: () {\n    WebPilotTracker.track('appointment_booked', {\n      'doctor': 'Dr. Deshmukh',\n      'fee': 1200\n    });\n  },\n  child: Text('Book Appointment'),\n);`,
              },
              {
                id: 'android-kotlin',
                name: 'Android Native (Kotlin APK)',
                type: 'Android App',
                file: 'app/src/main/java/.../WebPilotAnalytics.kt',
                desc: 'Native Android Kotlin telemetry using OkHttp.',
                steps: [
                  'Add OkHttp to app/build.gradle: implementation("com.squareup.okhttp3:okhttp:4.12.0").',
                  'Create WebPilotAnalytics.kt in your package.',
                  'Call WebPilotAnalytics.track("app_opened") in MainActivity.',
                  'Build APK: ./gradlew assembleRelease.',
                ],
                code: `// WebPilotAnalytics.kt\nimport okhttp3.MediaType.Companion.toMediaType\nimport okhttp3.OkHttpClient\nimport okhttp3.Request\nimport okhttp3.RequestBody.Companion.toRequestBody\nimport org.json.JSONObject\n\nobject WebPilotAnalytics {\n    private const val SITE_ID = "${siteTrackingId}"\n    private const val ENDPOINT = "${API_BASE_URL}/api/v1/tracking/collect"\n    private val client = OkHttpClient()\n\n    fun track(eventName: String, props: Map<String, Any> = emptyMap()) {\n        val json = JSONObject().apply {\n            put("eventId", "kt_" + System.currentTimeMillis())\n            put("siteId", SITE_ID)\n            put("visitorId", "android_device")\n            put("sessionId", "session_" + System.currentTimeMillis())\n            put("eventName", eventName)\n            put("pageUrl", "app://android/$eventName")\n            put("timestamp", java.time.Instant.now().toString())\n            put("deviceType", "mobile")\n            put("os", "Android")\n            put("eventProperties", JSONObject(props))\n        }\n\n        val body = json.toString().toRequestBody("application/json".toMediaType())\n        val req = Request.Builder().url(ENDPOINT).post(body).build()\n        client.newCall(req).enqueue(object : okhttp3.Callback {\n            override fun onFailure(call: okhttp3.Call, e: java.io.IOException) {}\n            override fun onResponse(call: okhttp3.Call, response: okhttp3.Response) { response.close() }\n        })\n    }\n}`,
                customCode: `// Inside any Activity / Fragment:\nfindViewById<Button>(R.id.btn_enquiry).setOnClickListener {\n    WebPilotAnalytics.track("form_enquiry", mapOf("subject" to "Consultation"))\n}`,
              },
              {
                id: 'webview-apk',
                name: 'Hybrid APK (Capacitor / Cordova / Ionic)',
                type: 'Hybrid App',
                file: 'www/index.html or public/index.html',
                desc: 'For Cordova, Capacitor, Ionic, or WebView wrapped APKs.',
                steps: [
                  'Open www/index.html or public/index.html.',
                  'Paste the WebPilot script tag inside <head>.',
                  'Rebuild the APK to transmit telemetry automatically.',
                ],
                code: `<!-- Paste in www/index.html <head> -->\n<script\n  async\n  src="${API_BASE_URL}/sdk.js"\n  data-site-id="${siteTrackingId}">\n</script>`,
                customCode: `<button onclick="WebPilot.track('in_app_click', { action: 'contact_support' })">\n  Support\n</button>`,
              },
            ];

            const guide = currentGuide.find((g) => g.id === selectedTech) || currentGuide[0];

            const copyCode = (codeText: string) => {
              navigator.clipboard.writeText(codeText);
              toast.success(`Copied ${guide.name} snippet`);
            };

            return (
              <Card>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle>{guide.name}</CardTitle>
                      <Badge variant="info">{guide.type}</Badge>
                    </div>
                    <CardDescription className="mt-1">{guide.desc}</CardDescription>
                  </div>
                  <div className="sm:text-right">
                    <span className="text-[11px] text-zinc-500 block">Target File</span>
                    <span className="font-mono text-xs text-blue-600 dark:text-blue-400 font-medium break-all">
                      {guide.file}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 pt-4">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">
                      Setup steps
                    </h4>
                    <ol className="space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
                      {guide.steps.map((st, sIdx) => (
                        <li key={sIdx} className="flex items-start gap-2.5">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium text-[11px] shrink-0">
                            {sIdx + 1}
                          </span>
                          <span className="pt-0.5">{st}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Integration Snippet
                      </label>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyCode(guide.code)}
                        leftIcon={<Copy className="h-3.5 w-3.5" />}
                      >
                        Copy snippet
                      </Button>
                    </div>
                    <pre className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 font-mono text-xs overflow-x-auto leading-relaxed">
                      {guide.code}
                    </pre>
                  </div>

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Custom Event Example
                      </label>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyCode(guide.customCode)}
                        leftIcon={<Copy className="h-3.5 w-3.5" />}
                      >
                        Copy event code
                      </Button>
                    </div>
                    <pre className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 font-mono text-xs overflow-x-auto leading-relaxed">
                      {guide.customCode}
                    </pre>
                  </div>
                </CardContent>
              </Card>
            );
          })()}
        </div>
      )}

      {/* VISITOR PROFILE INSPECTION MODAL */}
      <Modal
        isOpen={!!inspectingVisitor}
        onClose={() => setInspectingVisitor(null)}
        title={inspectingVisitor ? getVisitorDisplay(inspectingVisitor).title : 'Visitor'}
        description={
          inspectingVisitor
            ? `ID: ${inspectingVisitor.anonymousId} • Session history and event stream`
            : 'Session history and chronological event activity.'
        }
        maxWidth="2xl"
      >
        {inspectingVisitor && (
          <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-1">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 block">OS</span>
                <span className="text-xs font-semibold text-zinc-900 dark:text-white mt-0.5 block">
                  {inspectingVisitor.operatingSystem}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 block">Browser</span>
                <span className="text-xs font-semibold text-zinc-900 dark:text-white mt-0.5 block">
                  {inspectingVisitor.browser}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 block">Device</span>
                <span className="text-xs font-semibold text-zinc-900 dark:text-white mt-0.5 capitalize block">
                  {inspectingVisitor.deviceType}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 block">Source</span>
                <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 mt-0.5 block">
                  {inspectingVisitor.source || 'Direct'}
                </span>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 mb-2">
                <Clock className="h-3.5 w-3.5 text-zinc-400" />
                Sessions ({inspectingVisitor.recentSessions?.length || 0})
              </h4>
              <div className="space-y-2">
                {inspectingVisitor.recentSessions?.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  inspectingVisitor.recentSessions.map((s: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-medium text-zinc-900 dark:text-white truncate">{s.sessionId}</span>
                          {s.isBounce && <Badge variant="warning">Bounce</Badge>}
                        </div>
                        <p className="text-[11px] text-zinc-500 truncate">
                          Landing: <span className="font-mono text-zinc-700 dark:text-zinc-300">{s.landingPage || '/'}</span>
                        </p>
                      </div>
                      <div className="sm:text-right shrink-0">
                        <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 block tabular-nums">
                          {formatDuration(s.durationSeconds || 0)}
                        </span>
                        <span className="text-[11px] text-zinc-500">{new Date(s.startedAt).toLocaleString()}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-zinc-500 py-3 text-center">No session records found.</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 mb-2">
                <Activity className="h-3.5 w-3.5 text-zinc-400" />
                Event Stream ({inspectingVisitor.recentActivity?.length || 0})
              </h4>
              <div className="space-y-2.5 relative before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-px before:bg-zinc-200 dark:before:bg-zinc-800">
                {inspectingVisitor.recentActivity?.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  inspectingVisitor.recentActivity.map((ev: any, idx: number) => (
                    <div key={idx} className="relative pl-7 space-y-1">
                      <span className="absolute left-1 top-2 h-3 w-3 rounded-full bg-white dark:bg-zinc-900 border-2 border-blue-600" />
                      <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">{ev.eventName}</span>
                          <span className="text-[11px] text-zinc-500 tabular-nums">
                            {new Date(ev.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-700 dark:text-zinc-300 font-mono break-all">{ev.pageUrl}</p>
                        {ev.pageTitle && <p className="text-[11px] text-zinc-500">{ev.pageTitle}</p>}
                        {ev.eventProperties && Object.keys(ev.eventProperties).length > 0 && (
                          <pre className="p-2 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 overflow-x-auto">
                            {JSON.stringify(ev.eventProperties, null, 2)}
                          </pre>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-zinc-500 py-4 text-center">No events logged for this visitor.</p>
                )}
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <p className="text-[11px] text-zinc-500">
                DPDP / Privacy Compliance: permanently erase this visitor&apos;s sessions and event history.
              </p>
              <Button
                variant="danger"
                size="sm"
                isLoading={deletingVisitor}
                onClick={() => handleDeleteVisitor(inspectingVisitor.id)}
                leftIcon={<Trash2 className="h-3.5 w-3.5" />}
              >
                Delete Visitor Data
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
