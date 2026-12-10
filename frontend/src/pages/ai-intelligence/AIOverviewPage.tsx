import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Cpu,
  CheckCircle2,
  AlertTriangle,
  Activity,
  Briefcase,
  Lightbulb,
  Sliders,
  LineChart,
  Save,
  RefreshCw,
} from 'lucide-react';
import { aiIntelligenceApi, AIHeaderNav, WebsiteOption } from './aiService';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/ui/Toast';

export const AIOverviewPage: React.FC = () => {
  const [websites, setWebsites] = useState<WebsiteOption[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState<string>('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [usageData, setUsageData] = useState<any>(null);
  const [preferredProvider, setPreferredProvider] = useState('auto');
  const [modelName, setModelName] = useState('gpt-4o-mini');
  const [dailyLimit, setDailyLimit] = useState(100);
  const [monthlyTokenLimit, setMonthlyTokenLimit] = useState(1000000);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [sitesRes, usageRes] = await Promise.allSettled([
        apiClient.get('/api/websites'),
        aiIntelligenceApi.getUsageOverview(),
      ]);

      if (sitesRes.status === 'fulfilled') {
        const siteList = sitesRes.value.data.data || [];
        setWebsites(siteList);
        if (siteList.length > 0) {
          setSelectedWebsiteId((prev) => prev || siteList[0].id);
        }
      }

      if (usageRes.status === 'fulfilled') {
        const data = usageRes.value.data.data;
        setUsageData(data);
        if (data?.settings) {
          setPreferredProvider(data.settings.preferredProvider || 'auto');
          setModelName(data.settings.modelName || 'gpt-4o-mini');
          setDailyLimit(data.settings.dailyRequestLimit || 100);
          setMonthlyTokenLimit(data.settings.monthlyTokenLimit || 1000000);
        }
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const err: any = usageRes.reason;
        const msg =
          err?.response?.data?.error?.message ||
          'AI Intelligence API/DB needs sync (run `npx prisma db push && pm2 restart webpilot-backend` on server).';
        setLoadError(msg);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await aiIntelligenceApi.updateSettings({
        preferredProvider,
        modelName,
        dailyRequestLimit: Number(dailyLimit),
        monthlyTokenLimit: Number(monthlyTokenLimit),
      });
      toast.success('AI provider & quota configuration saved');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Only workspace Owners/Admins can update AI settings');
    } finally {
      setSaving(false);
    }
  };

  const runtime = usageData?.runtimeProviderStatus || {};
  const usage = usageData?.usage || {};
  const logs = usageData?.recentLogs || [];

  const pillars = [
    {
      title: 'Business Understanding',
      desc: 'Synthesizes crawl data, industry detection & dynamic attributes into structured context & KPIs.',
      path: '/ai/business-understanding',
      icon: Briefcase,
    },
    {
      title: 'Behaviour Analysis',
      desc: 'Analyzes real visitor journeys, bounce friction, repeat engagement & inferred high-interest cohorts.',
      path: '/ai/behaviour',
      icon: Activity,
    },
    {
      title: 'Recommendation Engine',
      desc: 'Actionable CRO, CTA, content & lead generation improvements backed by real page metrics.',
      path: '/ai/recommendations',
      icon: Lightbulb,
    },
    {
      title: 'Dynamic Personalization',
      desc: 'Privacy-first segment rules with strict Owner/Admin review & approval before going live.',
      path: '/ai/personalization',
      icon: Sliders,
    },
    {
      title: 'AI Business Insights',
      desc: 'Daily, weekly & monthly executive briefs with period comparisons, anomalies & action plans.',
      path: '/ai/insights',
      icon: LineChart,
    },
  ];

  return (
    <div className="space-y-6 text-left">
      <AIHeaderNav
        title="AI Intelligence"
        subtitle="Centralized OpenAI / Ollama intelligence engine, token monitoring, and business optimization."
        websites={websites}
        selectedWebsiteId={selectedWebsiteId}
        onSelectWebsite={setSelectedWebsiteId}
        rightActions={
          <Button variant="outline" size="sm" onClick={loadData} isLoading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        }
      />

      {/* Error Banner if Backend/DB hasn't applied Phase 3 schema yet */}
      {loadError && (
        <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 flex items-center justify-between gap-3 text-xs text-rose-800 dark:text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{loadError}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadData}>
            Retry
          </Button>
        </div>
      )}

      {/* Runtime & Token Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">OpenAI Engine</p>
          <div className="flex items-center gap-2 mt-2">
            {runtime.openai_configured ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="text-sm font-semibold text-zinc-900 dark:text-white">API Configured</span>
              </>
            ) : (
              <>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                <span className="text-sm font-semibold text-zinc-900 dark:text-white">Fallback Mode</span>
              </>
            )}
          </div>
          <p className="text-[11px] text-zinc-500 mt-1">
            Ollama local: {runtime.ollama_available ? 'Online' : 'Offline'}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Requests Today</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {usage.requestsToday ?? 0}
            <span className="text-xs font-normal text-zinc-400"> / {usage.dailyRequestLimit ?? 100}</span>
          </h3>
          <p className="text-[11px] text-zinc-500 mt-1">Daily organization quota</p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Monthly Tokens</p>
          <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
            {(usage.totalTokensThisMonth ?? 0).toLocaleString()}
          </h3>
          <p className="text-[11px] text-zinc-500 mt-1">
            Limit: {(usage.monthlyTokenLimit ?? 1000000).toLocaleString()}
          </p>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Monthly Calls</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {usage.requestsThisMonth ?? 0}
          </h3>
          <p className="text-[11px] text-zinc-500 mt-1">
            Prompt: {(usage.promptTokensThisMonth ?? 0).toLocaleString()} • Comp: {(usage.completionTokensThisMonth ?? 0).toLocaleString()}
          </p>
        </Card>
      </div>

      {/* Intelligence Pillars Quick Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <Link key={p.path} to={p.path} className="block group">
              <Card className="h-full p-5 hover:border-blue-500/60 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="h-9 w-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                      {p.title}
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">{p.desc}</p>
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Workspace Provider Configuration & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-zinc-500" />
              <span>Provider &amp; Quota Config</span>
            </CardTitle>
            <CardDescription>Control model selection and workspace safety limits.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <Select
                label="AI Provider Mode"
                value={preferredProvider}
                onChange={(e) => setPreferredProvider(e.target.value)}
                options={[
                  { label: 'Auto (OpenAI -> Ollama -> Fallback)', value: 'auto' },
                  { label: 'OpenAI API Only', value: 'openai' },
                  { label: 'Local Ollama Only', value: 'ollama' },
                  { label: 'Deterministic Rule Engine', value: 'deterministic' },
                ]}
              />
              <Input
                label="Preferred Model Name"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="gpt-4o-mini"
              />
              <Input
                label="Daily Request Limit"
                type="number"
                min={1}
                max={10000}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(Number(e.target.value))}
              />
              <Input
                label="Monthly Token Budget"
                type="number"
                min={1000}
                step={1000}
                value={monthlyTokenLimit}
                onChange={(e) => setMonthlyTokenLimit(Number(e.target.value))}
              />
              <Button type="submit" isLoading={saving} className="w-full" leftIcon={<Save className="h-3.5 w-3.5" />}>
                Save AI Configuration
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>AI Execution &amp; Token Log</CardTitle>
            <CardDescription>Audited trace of AI intelligence runs across your organization.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[600px] text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 px-3">Module</th>
                    <th className="py-2.5 px-3">Site</th>
                    <th className="py-2.5 px-3">Provider / Model</th>
                    <th className="py-2.5 px-3 text-right">Tokens</th>
                    <th className="py-2.5 px-3 text-right">Latency</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {logs.length > 0 ? (
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    logs.map((log: any) => (
                      <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-800 dark:text-zinc-200">
                          {log.module}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">
                          {log.website?.name || 'Workspace'}
                        </td>
                        <td className="py-2.5 px-3 text-zinc-700 dark:text-zinc-300">
                          {log.provider} • <span className="font-mono text-[11px]">{log.model}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-zinc-700 dark:text-zinc-300">
                          {log.totalTokens.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-zinc-500">
                          {log.durationMs}ms
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <Badge
                            variant={
                              log.status === 'SUCCESS'
                                ? 'success'
                                : log.status === 'FALLBACK'
                                  ? 'warning'
                                  : 'danger'
                            }
                            size="sm"
                          >
                            {log.status}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-zinc-500">
                        No AI executions logged yet. Run any AI module to populate telemetry.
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
  );
};
