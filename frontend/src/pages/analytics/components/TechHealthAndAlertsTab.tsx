import React, { useState } from 'react';
import { Gauge, Bug, BellRing, Plus, Trash2, Check, RefreshCw, Download } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { TechHealthData, AlertRuleRecord, AlertLogRecord } from './analyticsTypes';

interface TechHealthAndAlertsTabProps {
  websiteId: string;
  techHealth: TechHealthData | null;
  alertRules: AlertRuleRecord[];
  alertLogs: AlertLogRecord[];
  onCreateAlertRule: (payload: { name: string; metric: string; thresholdPct: number }) => Promise<void>;
  onDeleteAlertRule: (id: string) => Promise<void>;
  onEvaluateAnomalies: () => Promise<void>;
  onMarkAlertRead: (id: string) => Promise<void>;
  onExportCsv: (section: 'errors') => void;
}

export const TechHealthAndAlertsTab: React.FC<TechHealthAndAlertsTabProps> = ({
  websiteId,
  techHealth,
  alertRules,
  alertLogs,
  onCreateAlertRule,
  onDeleteAlertRule,
  onEvaluateAnomalies,
  onMarkAlertRead,
  onExportCsv,
}) => {
  const [ruleName, setRuleName] = useState('');
  const [metric, setMetric] = useState<'TRAFFIC_DROP' | 'BOUNCE_SPIKE' | 'CONVERSION_DROP' | 'ERROR_SPIKE'>('TRAFFIC_DROP');
  const [thresholdPct, setThresholdPct] = useState(30);
  const [savingRule, setSavingRule] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !websiteId) return;
    setSavingRule(true);
    try {
      await onCreateAlertRule({ name: ruleName.trim(), metric, thresholdPct });
      setRuleName('');
    } finally {
      setSavingRule(false);
    }
  };

  const handleEvaluate = async () => {
    if (!websiteId) return;
    setEvaluating(true);
    try {
      await onEvaluateAnomalies();
    } finally {
      setEvaluating(false);
    }
  };

  const formatVitalVal = (m: string, v: number) => (m === 'CLS' ? `${v}` : `${v}ms`);

  return (
    <div className="space-y-6">
      {/* Core Web Vitals */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-blue-600" />
            Core Web Vitals (Real User Monitoring)
          </CardTitle>
          <CardDescription>
            Real browser performance metrics (LCP, TTFB, CLS, INP) captured by the tracking SDK.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {techHealth?.vitals && techHealth.vitals.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {techHealth.vitals.map((v) => (
                <div
                  key={v.metric}
                  className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white">{v.metric}</span>
                    <Badge variant={v.goodPct >= 75 ? 'success' : v.poorPct >= 25 ? 'danger' : 'warning'}>
                      {v.goodPct}% good
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl font-semibold text-zinc-900 dark:text-white tabular-nums">
                      {formatVitalVal(v.metric, v.p75)}
                    </span>
                    <span className="text-[11px] text-zinc-500">p75 ({v.samples} samples)</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden flex">
                    <div className="h-full bg-emerald-500" style={{ width: `${v.goodPct}%` }} />
                    <div className="h-full bg-amber-500" style={{ width: `${v.needsImprovementPct}%` }} />
                    <div className="h-full bg-rose-500" style={{ width: `${v.poorPct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-zinc-500 py-4">
              No Web Vitals captured yet. Real-user LCP, TTFB, CLS, and INP telemetry populates automatically once the updated SDK runs on your site.
            </p>
          )}

          {techHealth?.slowestPages && techHealth.slowestPages.length > 0 && (
            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-2">Slowest Pages (Avg LCP)</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                {techHealth.slowestPages.slice(0, 6).map((sp, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between p-2.5 rounded-md border border-zinc-200 dark:border-zinc-800"
                  >
                    <span className="font-mono text-[11px] truncate max-w-[220px]">{sp.path}</span>
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-white">
                      {sp.avgLcpMs}ms ({sp.samples})
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Runtime JS Errors */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Bug className="h-4 w-4 text-rose-500" />
              JavaScript &amp; Runtime Errors ({techHealth?.totalErrors ?? 0})
            </CardTitle>
            <CardDescription>Uncaught runtime exceptions and unhandled promise rejections on your website.</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onExportCsv('errors')}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Export CSV
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 px-3">Error Message</th>
                  <th className="py-2.5 px-3">Path</th>
                  <th className="py-2.5 px-3 text-right">Type</th>
                  <th className="py-2.5 px-3 text-right">Sessions</th>
                  <th className="py-2.5 px-3 text-right">Hits</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {techHealth?.errors && techHealth.errors.length > 0 ? (
                  techHealth.errors.map((err, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-rose-600 dark:text-rose-400 max-w-[300px] truncate">
                        {err.message}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">{err.path}</td>
                      <td className="py-2.5 px-3 text-right">
                        <Badge variant="outline" className="text-[10px]">
                          {err.errorType}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-zinc-500">{err.affectedSessions}</td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{err.occurrences}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-zinc-500">
                      No JavaScript errors recorded in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Anomaly Detection Rules & Alert Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-amber-500" />
                Anomaly Alert Rules
              </CardTitle>
              <CardDescription>Trigger alerts when 24h metrics deviate from 7-day baseline.</CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={handleEvaluate}
              isLoading={evaluating}
              disabled={!websiteId}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              Run Check
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveRule} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
              <input
                type="text"
                required
                placeholder="Rule name (e.g. Traffic Drop)"
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                className="sm:col-span-5 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5"
              />
              <select
                value={metric}
                onChange={(e) => setMetric(e.target.value as typeof metric)}
                className="sm:col-span-4 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2"
              >
                <option value="TRAFFIC_DROP">Traffic Drop %</option>
                <option value="BOUNCE_SPIKE">Bounce Spike +pts</option>
                <option value="CONVERSION_DROP">Conversion Drop %</option>
                <option value="ERROR_SPIKE">JS Error Spike %</option>
              </select>
              <input
                type="number"
                min={5}
                max={300}
                value={thresholdPct}
                onChange={(e) => setThresholdPct(Number(e.target.value))}
                className="sm:col-span-2 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2 text-center"
              />
              <Button
                type="submit"
                size="sm"
                isLoading={savingRule}
                disabled={!websiteId}
                className="sm:col-span-1"
                aria-label="Add rule"
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </form>

            <div className="space-y-2 text-xs">
              {alertRules.length > 0 ? (
                alertRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60"
                  >
                    <div>
                      <span className="font-medium text-zinc-900 dark:text-white block">{rule.name}</span>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {rule.metric} • Threshold: {rule.thresholdPct}%
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteAlertRule(rule.id)}
                      className="text-zinc-400 hover:text-rose-500 cursor-pointer"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-zinc-500 py-3">
                  No custom rules yet. Clicking &ldquo;Run Check&rdquo; evaluates built-in Traffic, Bounce, and Error monitors.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Detected Anomalies</CardTitle>
            <CardDescription>Recent threshold breaches detected across your telemetry.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {alertLogs.length > 0 ? (
              alertLogs.map((al) => (
                <div
                  key={al.id}
                  className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-start justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant={al.severity === 'CRITICAL' ? 'danger' : 'warning'}>{al.severity}</Badge>
                      <span className="font-semibold text-zinc-900 dark:text-white">{al.title}</span>
                    </div>
                    <p className="text-zinc-600 dark:text-zinc-300">{al.message}</p>
                    <p className="text-[10px] text-zinc-400">{new Date(al.createdAt).toLocaleString()}</p>
                  </div>
                  {!al.isRead && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMarkAlertRead(al.id)}
                      title="Mark read"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-zinc-500 py-8 text-center">No anomalies triggered yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
