import React from 'react';
import { ChevronRight, ArrowUpRight, ArrowDownRight, Download, Flame } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { cn } from '../../../utils';
import { formatDuration, OverviewData, HeatmapData } from './analyticsTypes';

interface OverviewTabProps {
  overview: OverviewData | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  timeseries: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sources: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pages: any[];
  heatmap: HeatmapData | null;
  theme: string;
  tooltipStyles: React.CSSProperties;
  onGoToPages: () => void;
  onExportCsv: (section: 'overview' | 'pages' | 'sources') => void;
}

const DeltaPill: React.FC<{ value?: number | null; invertGood?: boolean; suffix?: string }> = ({
  value,
  invertGood = false,
  suffix = '%',
}) => {
  if (value === null || value === undefined) return null;
  const isZero = value === 0;
  const isPositive = value > 0;
  const isGood = invertGood ? !isPositive : isPositive;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full tabular-nums',
        isZero
          ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500'
          : isGood
            ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
            : 'bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-400'
      )}
    >
      {!isZero && (isPositive ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />)}
      {isPositive ? '+' : ''}
      {value}
      {suffix}
    </span>
  );
};

export const OverviewTab: React.FC<OverviewTabProps> = ({
  overview,
  timeseries,
  sources,
  pages,
  heatmap,
  theme,
  tooltipStyles,
  onGoToPages,
  onExportCsv,
}) => {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const maxHeatSessions = Math.max(1, ...(heatmap?.cells?.map((c) => c.sessions) || [1]));

  return (
    <div className="space-y-6">
      {/* 8-Card KPI Grid with Period-over-Period Growth */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Unique Visitors</p>
            <DeltaPill value={overview?.deltas?.uniqueVisitors} />
          </div>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {overview?.uniqueVisitors ?? 0}
          </h3>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Sessions</p>
            <DeltaPill value={overview?.deltas?.totalSessions} />
          </div>
          <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
            {overview?.totalSessions ?? 0}
          </h3>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Pageviews</p>
            <DeltaPill value={overview?.deltas?.totalPageViews} />
          </div>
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
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Bounce Rate</p>
            <DeltaPill value={overview?.deltas?.bounceRate} invertGood suffix=" pts" />
          </div>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {overview?.bounceRate ?? 0}%
          </h3>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Avg Duration</p>
            <DeltaPill value={overview?.deltas?.avgSessionDuration} />
          </div>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {formatDuration(overview?.avgSessionDuration ?? 0)}
          </h3>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Conversions</p>
            <DeltaPill value={overview?.deltas?.totalConversions} />
          </div>
          <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {overview?.totalConversions ?? 0}
          </h3>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Conversion Rate</p>
            <DeltaPill value={overview?.deltas?.conversionRate} suffix=" pts" />
          </div>
          <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {overview?.conversionRate ?? 0}%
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
            <Button
              variant="outline"
              size="sm"
              onClick={() => onExportCsv('overview')}
              leftIcon={<Download className="h-3 w-3" />}
            >
              Export CSV
            </Button>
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
              <CardDescription>Referrer channels, bounce rate, and conversions.</CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => onExportCsv('sources')} title="Export Sources CSV">
                <Download className="h-3.5 w-3.5" />
              </Button>
              <Badge variant="outline">Channels</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[380px] text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3 text-right">Bounce Rate</th>
                    <th className="py-2.5 px-3 text-right">Conv.</th>
                    <th className="py-2.5 px-3 text-right">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {sources.length > 0 ? (
                    sources.map((src, i) => (
                      <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-zinc-100">{src.name}</td>
                        <td className="py-2.5 px-3 text-right text-zinc-500 tabular-nums">{src.bounceRate}%</td>
                        <td className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {src.conversions ?? 0} ({src.conversionRate ?? 0}%)
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                          {src.sessions}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-zinc-500">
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
            <div className="flex items-center gap-2 shrink-0">
              <Button variant="ghost" size="sm" onClick={() => onExportCsv('pages')} title="Export Pages CSV">
                <Download className="h-3.5 w-3.5" />
              </Button>
              <button
                onClick={onGoToPages}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                View all ({pages.length}) <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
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

      {/* 24x7 Activity Heatmap */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-amber-500" />
              24x7 Activity Heatmap
            </CardTitle>
            <CardDescription>Session density across days of the week and hours of the day.</CardDescription>
          </div>
          {heatmap?.peakSlot && (
            <Badge variant="info">
              Peak: {heatmap.peakSlot.day} at {String(heatmap.peakSlot.hour).padStart(2, '0')}:00 ({heatmap.peakSlot.sessions} sessions)
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <div className="min-w-[640px] space-y-1">
              <div className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-zinc-400">
                <div />
                {Array.from({ length: 24 }, (_, h) => (
                  <div key={h} className="text-center font-mono">
                    {h % 3 === 0 ? `${String(h).padStart(2, '0')}` : ''}
                  </div>
                ))}
              </div>
              {days.map((dayLabel, dIdx) => (
                <div key={dayLabel} className="grid grid-cols-[44px_repeat(24,minmax(0,1fr))] gap-1 items-center">
                  <span className="text-[11px] font-medium text-zinc-500">{dayLabel}</span>
                  {Array.from({ length: 24 }, (_, h) => {
                    const cell = heatmap?.cells?.find((c) => c.dayIndex === dIdx && c.hour === h);
                    const count = cell?.sessions || 0;
                    const ratio = count / maxHeatSessions;
                    return (
                      <div
                        key={h}
                        title={`${dayLabel} ${String(h).padStart(2, '0')}:00 — ${count} sessions`}
                        className={cn(
                          'h-5 rounded-xs transition-colors',
                          count === 0
                            ? 'bg-zinc-100 dark:bg-zinc-800/70'
                            : ratio > 0.75
                              ? 'bg-blue-600'
                              : ratio > 0.45
                                ? 'bg-blue-500/80'
                                : ratio > 0.2
                                  ? 'bg-blue-400/60'
                                  : 'bg-blue-200 dark:bg-blue-900/60'
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
