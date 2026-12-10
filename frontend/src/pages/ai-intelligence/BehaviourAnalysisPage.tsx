import React, { useState, useEffect, useCallback } from 'react';
import { Activity, Sparkles, AlertCircle, Users } from 'lucide-react';
import { aiIntelligenceApi, AIHeaderNav, WebsiteOption } from './aiService';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export const BehaviourAnalysisPage: React.FC = () => {
  const [websites, setWebsites] = useState<WebsiteOption[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('');
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('30d');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);

  const toast = useToast();

  useEffect(() => {
    apiClient.get('/api/websites').then((res) => {
      const sites = res.data.data || [];
      setWebsites(sites);
      if (sites.length > 0) setSelectedWebsiteId(sites[0].id);
      else setLoading(false);
    });
  }, []);

  const loadReport = useCallback(async () => {
    if (!selectedWebsiteId) return;
    setLoading(true);
    try {
      const res = await aiIntelligenceApi.getBehaviourAnalysis(selectedWebsiteId);
      setReport(res.data.data?.latestReport || null);
    } catch {
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleRunAnalysis = async () => {
    if (!selectedWebsiteId) return;
    setRunning(true);
    try {
      const res = await aiIntelligenceApi.runBehaviourAnalysis(selectedWebsiteId, range);
      setReport(res.data.data?.report || null);
      toast.success('Visitor Behaviour Analysis completed using real telemetry');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to analyze visitor behaviour');
    } finally {
      setRunning(false);
    }
  };

  const overview = report?.engagementMetricsJson?.overview || {};
  const highInterest = report?.highInterestVisitorsJson || {};
  const candidates = highInterest.candidates || [];
  const dropoffs = report?.dropoffPatternsJson || [];
  const segments = report?.segmentBreakdownJson?.segmentInsights || [];

  return (
    <div className="space-y-6 text-left">
      <AIHeaderNav
        title="Behaviour Analysis"
        subtitle="AI interpretation of real Phase 2 journeys, repeat sessions, device cohorts, and drop-offs."
        websites={websites}
        selectedWebsiteId={selectedWebsiteId}
        onSelectWebsite={setSelectedWebsiteId}
        rightActions={
          <div className="flex items-center gap-2">
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as '7d' | '30d' | '90d')}
              className="h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-800 dark:text-zinc-200"
            >
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 90 Days</option>
            </select>
            <Button
              onClick={handleRunAnalysis}
              isLoading={running}
              disabled={!selectedWebsiteId}
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Analyze Behaviour
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading Behaviour Analysis...</Card>
      ) : !report ? (
        <Card className="p-10 text-center space-y-3">
          <Activity className="h-8 w-8 mx-auto text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            No Behaviour Analysis report yet
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Click &ldquo;Analyze Behaviour&rdquo; to evaluate real visitor sessions, bounce behaviour, device splits, and repeat engagement from your Tracking SDK.
          </p>
          <Button onClick={handleRunAnalysis} isLoading={running} size="sm">
            Run Behaviour Analysis
          </Button>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Badge variant="info">Window: {report.dateRange}</Badge>
                <Badge variant={report.providerUsed?.includes('fallback') ? 'warning' : 'success'}>
                  {report.providerUsed}
                </Badge>
              </div>
              <span className="text-[11px] text-zinc-500">
                Generated: {new Date(report.generatedAt).toLocaleString()}
              </span>
            </div>
            <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">{report.summary}</p>
          </Card>

          {/* Ground-Truth Telemetry Snapshot */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500">Unique Visitors</p>
              <h4 className="text-xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview.uniqueVisitors ?? 0}
              </h4>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500">Sessions Analyzed</p>
              <h4 className="text-xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                {overview.totalSessions ?? 0}
              </h4>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500">Bounce Rate</p>
              <h4 className="text-xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview.bounceRate ?? 0}%
              </h4>
            </Card>
            <Card className="p-4">
              <p className="text-[11px] font-medium text-zinc-500">Avg Duration</p>
              <h4 className="text-xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
                {overview.avgSessionDuration ?? 0}s
              </h4>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Drop-off &amp; Friction Patterns</CardTitle>
                <CardDescription>Pages showing exit friction or elevated single-page bounce rates.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {dropoffs.length > 0 ? dropoffs.map((d: any, i: number) => (
                  <div key={i} className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-start justify-between gap-3 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-blue-600 dark:text-blue-400">{d.page}</p>
                      <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">{d.issue}</p>
                    </div>
                    <Badge variant="warning" size="sm">{d.metric}</Badge>
                  </div>
                )) : (
                  <p className="text-xs text-zinc-500 py-4 text-center">No severe drop-offs flagged.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Segment Behaviour Insights</CardTitle>
                <CardDescription>Device, source, and visitor retention cohorts.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {segments.map((s: any, i: number) => (
                  <div key={i} className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 text-xs">
                    <p className="font-semibold text-zinc-900 dark:text-white">{s.segment}</p>
                    <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">{s.observation}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-600" />
                    <span>High-Interest Visitors (Inferred Engagement)</span>
                  </CardTitle>
                  <CardDescription>{highInterest.aiSummary}</CardDescription>
                </div>
              </div>
              <div className="mt-2 p-2.5 rounded-md border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 flex items-center gap-2 text-[11px] text-amber-800 dark:text-amber-200">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{highInterest.note || 'Inferred behavioural engagement signals do not represent confirmed purchase intent.'}</span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                      <th className="py-2.5 px-3">Visitor</th>
                      <th className="py-2.5 px-3">Device</th>
                      <th className="py-2.5 px-3">Source</th>
                      <th className="py-2.5 px-3 text-center">Sessions</th>
                      <th className="py-2.5 px-3 text-center">Pageviews</th>
                      <th className="py-2.5 px-3 text-right">Engagement Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {candidates.length > 0 ? (
                      // eslint-disable-next-line @typescript-eslint/no-explicit-any
                      candidates.map((c: any) => (
                        <tr key={c.visitorId} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                          <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-white">{c.displayLabel}</td>
                          <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-400">{c.device}</td>
                          <td className="py-2.5 px-3"><Badge variant="outline" size="sm">{c.source}</Badge></td>
                          <td className="py-2.5 px-3 text-center tabular-nums">{c.totalSessions}</td>
                          <td className="py-2.5 px-3 text-center tabular-nums">{c.totalPageViews}</td>
                          <td className="py-2.5 px-3 text-right font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                            {c.inferredInterestScore}/100
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-zinc-500">
                          No multi-session high-interest candidates observed yet in this range.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
