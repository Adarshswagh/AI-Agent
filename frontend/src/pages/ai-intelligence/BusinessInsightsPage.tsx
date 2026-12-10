import React, { useState, useEffect, useCallback } from 'react';
import { LineChart, Sparkles, AlertTriangle, CheckCircle2, History } from 'lucide-react';
import { aiIntelligenceApi, AIHeaderNav, WebsiteOption } from './aiService';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export const BusinessInsightsPage: React.FC = () => {
  const [websites, setWebsites] = useState<WebsiteOption[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('');
  const [periodType, setPeriodType] = useState<'DAILY' | 'WEEKLY' | 'MONTHLY'>('WEEKLY');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [reports, setReports] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const toast = useToast();

  useEffect(() => {
    apiClient.get('/api/websites').then((res) => {
      const sites = res.data.data || [];
      setWebsites(sites);
      if (sites.length > 0) setSelectedWebsiteId(sites[0].id);
      else setLoading(false);
    });
  }, []);

  const loadHistory = useCallback(async () => {
    if (!selectedWebsiteId) return;
    setLoading(true);
    try {
      const res = await aiIntelligenceApi.listBusinessInsights(selectedWebsiteId);
      const list = res.data.data?.reports || [];
      setReports(list);
      setSelectedReport(list[0] || null);
    } catch {
      setReports([]);
      setSelectedReport(null);
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleGenerate = async () => {
    if (!selectedWebsiteId) return;
    setGenerating(true);
    try {
      const res = await aiIntelligenceApi.generateBusinessInsight(selectedWebsiteId, periodType);
      const created = res.data.data?.report;
      toast.success(`${periodType} Business Insight generated`);
      await loadHistory();
      if (created) setSelectedReport(created);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Insufficient telemetry data for selected period');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <AIHeaderNav
        title="AI Business Insights"
        subtitle="Periodic Daily, Weekly & Monthly reports combining verified metrics with AI interpretation."
        websites={websites}
        selectedWebsiteId={selectedWebsiteId}
        onSelectWebsite={setSelectedWebsiteId}
        rightActions={
          <div className="flex items-center gap-2">
            <select
              value={periodType}
              onChange={(e) => setPeriodType(e.target.value as 'DAILY' | 'WEEKLY' | 'MONTHLY')}
              className="h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-800 dark:text-zinc-200"
            >
              <option value="DAILY">Daily Brief</option>
              <option value="WEEKLY">Weekly Brief</option>
              <option value="MONTHLY">Monthly Brief</option>
            </select>
            <Button
              onClick={handleGenerate}
              isLoading={generating}
              disabled={!selectedWebsiteId}
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Generate Insight Report
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading historical insights...</Card>
      ) : !selectedReport ? (
        <Card className="p-10 text-center space-y-3">
          <LineChart className="h-8 w-8 mx-auto text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            No Business Insight reports generated yet
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Select Daily, Weekly, or Monthly above to generate an AI-assisted performance summary with anomaly checks and comparison deltas.
          </p>
          <Button onClick={handleGenerate} isLoading={generating} size="sm">
            Generate {periodType} Report
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Main Active Report */}
          <div className="lg:col-span-2 space-y-5">
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{selectedReport.periodType}</Badge>
                  <Badge variant={selectedReport.priority === 'HIGH' ? 'danger' : 'warning'}>
                    {selectedReport.priority} PRIORITY
                  </Badge>
                  <Badge variant="outline">
                    Confidence: {Math.round((selectedReport.confidenceLevel || 0.8) * 100)}%
                  </Badge>
                  <Badge variant={selectedReport.providerUsed?.includes('fallback') ? 'warning' : 'success'}>
                    {selectedReport.providerUsed}
                  </Badge>
                </div>
                <span className="text-[11px] text-zinc-500">
                  {new Date(selectedReport.createdAt).toLocaleString()}
                </span>
              </div>

              <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                {selectedReport.insightTitle}
              </h2>

              <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  AI Interpretation Summary
                </span>
                <p className="text-xs text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {selectedReport.summary}
                </p>
              </div>

              {/* Actual Supporting Metrics vs Comparison Period */}
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block mb-2">
                  Observed Database Metrics (Current vs Previous Period)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 block">Sessions</span>
                    <span className="text-base font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {selectedReport.supportingMetrics?.totalSessions ?? 0}
                    </span>
                    <span className="text-[10px] text-zinc-400 block">
                      Prev: {selectedReport.comparisonMetrics?.totalSessions ?? 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 block">Unique Visitors</span>
                    <span className="text-base font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {selectedReport.supportingMetrics?.uniqueVisitors ?? 0}
                    </span>
                    <span className="text-[10px] text-zinc-400 block">
                      Prev: {selectedReport.comparisonMetrics?.uniqueVisitors ?? 0}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 block">Bounce Rate</span>
                    <span className="text-base font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {selectedReport.supportingMetrics?.bounceRate ?? 0}%
                    </span>
                    <span className="text-[10px] text-zinc-400 block">
                      Prev: {selectedReport.comparisonMetrics?.bounceRate ?? 0}%
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
                    <span className="text-[11px] text-zinc-500 block">Pageviews</span>
                    <span className="text-base font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {selectedReport.supportingMetrics?.totalPageViews ?? 0}
                    </span>
                    <span className="text-[10px] text-zinc-400 block">
                      Prev: {selectedReport.comparisonMetrics?.totalPageViews ?? 0}
                    </span>
                  </div>
                </div>
              </div>

              {(selectedReport.anomaliesJson || []).length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
                    Detected Performance Anomalies
                  </span>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {selectedReport.anomaliesJson.map((a: any, i: number) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200"
                    >
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>{a.message}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Opportunity / Issue</p>
                  <p className="text-zinc-800 dark:text-zinc-200">{selectedReport.opportunityOrProblem}</p>
                </div>
                <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Recommended Action</p>
                  <p className="text-zinc-800 dark:text-zinc-200">{selectedReport.recommendedAction}</p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-zinc-900 dark:text-white mb-2">AI Action Plan</p>
                <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                  {(selectedReport.actionPlanJson || []).map((step: string, i: number) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </div>

          {/* Historical Reports Sidebar */}
          <Card className="lg:col-span-1 h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-zinc-500" />
                <span>Historical Reports</span>
              </CardTitle>
              <CardDescription>Stored AI Business Insight snapshots.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {reports.map((rep: any) => (
                <button
                  key={rep.id}
                  onClick={() => setSelectedReport(rep)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    selectedReport?.id === rep.id
                      ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-500/10'
                      : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <Badge variant="outline" size="sm">{rep.periodType}</Badge>
                    <span className="text-[10px] text-zinc-500">
                      {new Date(rep.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-zinc-900 dark:text-white line-clamp-2">
                    {rep.insightTitle}
                  </p>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
