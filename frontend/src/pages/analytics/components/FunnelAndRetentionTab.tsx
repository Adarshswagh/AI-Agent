import React, { useState } from 'react';
import { Plus, Trash2, GitBranch, Repeat, Layers } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import {
  CustomFunnelRecord,
  CustomFunnelStep,
  PathFlowEdge,
  CohortRow,
  formatDuration,
} from './analyticsTypes';

interface FunnelAndRetentionTabProps {
  websiteId: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  funnel: any[];
  customFunnels: CustomFunnelRecord[];
  selectedFunnelId: string;
  onSelectFunnel: (id: string) => void;
  onCreateFunnel: (payload: {
    name: string;
    isDefault: boolean;
    steps: CustomFunnelStep[];
  }) => Promise<void>;
  onDeleteFunnel: (id: string) => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  conversionGoals: any[];
  newGoalEventName: string;
  onNewGoalChange: (val: string) => void;
  savingGoal: boolean;
  onSaveConversionGoal: (e: React.FormEvent) => void;
  onDeleteConversionGoal: (id: string) => void;
  flows: PathFlowEdge[];
  cohorts: CohortRow[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  journeys: any[];
}

export const FunnelAndRetentionTab: React.FC<FunnelAndRetentionTabProps> = ({
  websiteId,
  funnel,
  customFunnels,
  selectedFunnelId,
  onSelectFunnel,
  onCreateFunnel,
  onDeleteFunnel,
  conversionGoals,
  newGoalEventName,
  onNewGoalChange,
  savingGoal,
  onSaveConversionGoal,
  onDeleteConversionGoal,
  flows,
  cohorts,
  journeys,
}) => {
  const [showBuilder, setShowBuilder] = useState(false);
  const [funnelName, setFunnelName] = useState('');
  const [isDefault, setIsDefault] = useState(true);
  const [savingFunnel, setSavingFunnel] = useState(false);
  const [steps, setSteps] = useState<CustomFunnelStep[]>([
    { order: 1, label: 'Landing Page Visit', matchType: 'URL_PATH', urlPattern: '/' },
    { order: 2, label: 'Projects / Product Viewed', matchType: 'URL_PATH', urlPattern: '/projects*' },
    { order: 3, label: 'Contact / Action Page', matchType: 'URL_PATH', urlPattern: '/contact*' },
    { order: 4, label: 'Form / Lead Submitted', matchType: 'EVENT', eventName: 'form_submit' },
  ]);

  const handleAddStep = () => {
    setSteps((prev) => [
      ...prev,
      { order: prev.length + 1, label: `Step ${prev.length + 1}`, matchType: 'EVENT_OR_URL', eventName: '', urlPattern: '' },
    ]);
  };

  const handleRemoveStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({ ...s, order: i + 1 })));
  };

  const handleStepChange = (idx: number, patch: Partial<CustomFunnelStep>) => {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  };

  const handleSaveFunnelSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!funnelName.trim() || steps.length < 2) return;
    setSavingFunnel(true);
    try {
      await onCreateFunnel({ name: funnelName.trim(), isDefault, steps });
      setFunnelName('');
      setShowBuilder(false);
    } finally {
      setSavingFunnel(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Conversion Funnel & Custom Builder */}
      <Card>
        <CardHeader className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <CardTitle>Conversion Funnel &amp; Custom Goals</CardTitle>
            <CardDescription>
              Sequential progression across URL paths and custom conversion events.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {customFunnels.length > 0 && (
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedFunnelId}
                  onChange={(e) => onSelectFunnel(e.target.value)}
                  className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs"
                >
                  <option value="">Smart Default Funnel</option>
                  {customFunnels.map((cf) => (
                    <option key={cf.id} value={cf.id}>
                      {cf.name} {cf.isDefault ? '(Default)' : ''}
                    </option>
                  ))}
                </select>
                {selectedFunnelId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onDeleteFunnel(selectedFunnelId)}
                    title="Delete selected funnel"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                  </Button>
                )}
              </div>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowBuilder((s) => !s)}
              leftIcon={<Layers className="h-3.5 w-3.5" />}
            >
              {showBuilder ? 'Close Builder' : 'New Custom Funnel'}
            </Button>

            <form onSubmit={onSaveConversionGoal} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Conversion event (e.g. form_submit)"
                value={newGoalEventName}
                onChange={(e) => onNewGoalChange(e.target.value)}
                className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
              />
              <Button type="submit" size="sm" variant="outline" isLoading={savingGoal} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add Goal
              </Button>
            </form>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          {/* Custom Funnel Builder Drawer */}
          {showBuilder && (
            <form
              onSubmit={handleSaveFunnelSubmit}
              className="p-4 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/40 dark:bg-blue-950/20 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <input
                  type="text"
                  required
                  placeholder="Funnel name (e.g. Real Estate Lead Funnel)"
                  value={funnelName}
                  onChange={(e) => setFunnelName(e.target.value)}
                  className="h-8 flex-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs"
                />
                <label className="flex items-center gap-1.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDefault}
                    onChange={(e) => setIsDefault(e.target.checked)}
                  />
                  Set as default funnel
                </label>
              </div>

              <div className="space-y-2">
                {steps.map((st, idx) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
                    <span className="sm:col-span-1 font-mono text-zinc-500">#{idx + 1}</span>
                    <input
                      type="text"
                      required
                      placeholder="Step label"
                      value={st.label}
                      onChange={(e) => handleStepChange(idx, { label: e.target.value })}
                      className="sm:col-span-4 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5"
                    />
                    <select
                      value={st.matchType}
                      onChange={(e) =>
                        handleStepChange(idx, {
                          matchType: e.target.value as CustomFunnelStep['matchType'],
                        })
                      }
                      className="sm:col-span-3 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2"
                    >
                      <option value="URL_PATH">URL Path</option>
                      <option value="EVENT">Event Name</option>
                      <option value="EVENT_OR_URL">Event OR URL</option>
                    </select>
                    <input
                      type="text"
                      placeholder={
                        st.matchType === 'EVENT'
                          ? 'event_name (e.g. form_submit)'
                          : st.matchType === 'URL_PATH'
                            ? 'URL pattern (e.g. /projects*)'
                            : 'event or /path*'
                      }
                      value={st.matchType === 'EVENT' ? st.eventName || '' : st.urlPattern || st.eventName || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (st.matchType === 'EVENT') handleStepChange(idx, { eventName: val });
                        else if (st.matchType === 'URL_PATH') handleStepChange(idx, { urlPattern: val });
                        else handleStepChange(idx, { eventName: val, urlPattern: val });
                      }}
                      className="sm:col-span-3 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-2.5 font-mono"
                    />
                    <div className="sm:col-span-1 flex justify-end">
                      {steps.length > 2 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveStep(idx)}
                          className="text-zinc-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-1">
                <Button type="button" size="sm" variant="outline" onClick={handleAddStep} leftIcon={<Plus className="h-3 w-3" />}>
                  Add Step
                </Button>
                <Button type="submit" size="sm" isLoading={savingFunnel} disabled={!websiteId}>
                  Save Funnel
                </Button>
              </div>
            </form>
          )}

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
                    onClick={() => onDeleteConversionGoal(goal.id)}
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
                    {idx > 0 && step.dropOff > 0 && (
                      <span className="text-[11px] text-rose-500">-{step.dropOff} dropped</span>
                    )}
                    <span>{step.count} sessions</span>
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

      {/* Path Flow Transitions & Cohort Retention */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-blue-600" />
              User Path Flows
            </CardTitle>
            <CardDescription>Most common page-to-page navigation transitions and exits.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-xs">
              {flows.length > 0 ? (
                flows.slice(0, 10).map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60"
                  >
                    <div className="flex items-center gap-1.5 font-mono text-[11px] min-w-0 truncate">
                      <span className="text-zinc-900 dark:text-white truncate">{f.fromPath}</span>
                      <span className="text-zinc-400 shrink-0">→</span>
                      <span
                        className={
                          f.toPath === '(Exit)'
                            ? 'text-rose-500 font-semibold shrink-0'
                            : 'text-blue-600 dark:text-blue-400 truncate'
                        }
                      >
                        {f.toPath}
                      </span>
                    </div>
                    <Badge variant="outline" className="shrink-0 tabular-nums">
                      {f.count} ({f.percentage}%)
                    </Badge>
                  </div>
                ))
              ) : (
                <p className="py-8 text-center text-zinc-500">No multi-page flows recorded yet.</p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Repeat className="h-4 w-4 text-emerald-600" />
              Cohort Retention
            </CardTitle>
            <CardDescription>Percentage of weekly visitor cohorts returning over time.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
                    <th className="py-2 px-2">Cohort Week</th>
                    <th className="py-2 px-2 text-right">Users</th>
                    <th className="py-2 px-2 text-right">D1</th>
                    <th className="py-2 px-2 text-right">D3</th>
                    <th className="py-2 px-2 text-right">D7</th>
                    <th className="py-2 px-2 text-right">D14</th>
                    <th className="py-2 px-2 text-right">D30</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {cohorts.length > 0 ? (
                    cohorts.map((c) => (
                      <tr key={c.cohortWeek}>
                        <td className="py-2 px-2 font-mono text-[11px]">{c.cohortWeek}</td>
                        <td className="py-2 px-2 text-right font-semibold tabular-nums">{c.users}</td>
                        <td className="py-2 px-2 text-right tabular-nums text-zinc-600 dark:text-zinc-300">{c.day1Pct}%</td>
                        <td className="py-2 px-2 text-right tabular-nums text-zinc-600 dark:text-zinc-300">{c.day3Pct}%</td>
                        <td className="py-2 px-2 text-right tabular-nums text-blue-600 dark:text-blue-400">{c.day7Pct}%</td>
                        <td className="py-2 px-2 text-right tabular-nums text-zinc-600 dark:text-zinc-300">{c.day14Pct}%</td>
                        <td className="py-2 px-2 text-right tabular-nums text-emerald-600 dark:text-emerald-400">{c.day30Pct}%</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-zinc-500">
                        No cohort history yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent User Journeys */}
      <Card>
        <CardHeader>
          <CardTitle>Recent User Journeys</CardTitle>
          <CardDescription>Sequence of pages and events recorded within recent visitor sessions.</CardDescription>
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
                        {sIdx < j.journeySteps.length - 1 && <span className="text-zinc-400">→</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-center py-8 text-zinc-500 text-xs">No visitor sessions recorded yet.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
