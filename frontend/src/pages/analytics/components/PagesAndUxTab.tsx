import React from 'react';
import {
  Search,
  LogIn,
  LogOut,
  MousePointerClick,
  AlertTriangle,
  ArrowDownWideNarrow,
  Download,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { BehaviourEngagementData, LandingExitData, formatDuration } from './analyticsTypes';

interface PagesAndUxTabProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pages: any[];
  pageSearch: string;
  onPageSearchChange: (val: string) => void;
  landingExit: LandingExitData | null;
  engagement: BehaviourEngagementData | null;
  onExportCsv: (section: 'pages') => void;
}

export const PagesAndUxTab: React.FC<PagesAndUxTabProps> = ({
  pages,
  pageSearch,
  onPageSearchChange,
  landingExit,
  engagement,
  onExportCsv,
}) => {
  const filteredPages = pages.filter((p) =>
    !pageSearch.trim()
      ? true
      : `${p.path} ${p.title || ''}`.toLowerCase().includes(pageSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* All Pages Inventory */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle>Pages Inventory</CardTitle>
            <CardDescription>Page paths, titles, view counts, and average dwell time.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter paths..."
                value={pageSearch}
                onChange={(e) => onPageSearchChange(e.target.value)}
                className="w-full h-8 pl-8 pr-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => onExportCsv('pages')} leftIcon={<Download className="h-3.5 w-3.5" />}>
              CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 px-3">Path</th>
                  <th className="py-2.5 px-3">Title</th>
                  <th className="py-2.5 px-3 text-right">Avg Time</th>
                  <th className="py-2.5 px-3 text-right">Bounce Rate</th>
                  <th className="py-2.5 px-3 text-right">Views</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {filteredPages.length > 0 ? (
                  filteredPages.map((p, i) => (
                    <tr key={i} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-blue-600 dark:text-blue-400 max-w-[220px] truncate">
                        {p.path}
                      </td>
                      <td className="py-2.5 px-3 text-zinc-600 dark:text-zinc-300 max-w-[200px] truncate">
                        {p.title || '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right text-zinc-500 tabular-nums">
                        {formatDuration(p.avgDuration)}
                      </td>
                      <td className="py-2.5 px-3 text-right text-zinc-500 tabular-nums">{p.bounceRate ?? 0}%</td>
                      <td className="py-2.5 px-3 text-right font-semibold text-zinc-900 dark:text-white tabular-nums">
                        {p.views}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-zinc-500">
                      No pageviews recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Landing Pages vs Exit Pages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <LogIn className="h-4 w-4 text-emerald-600" />
              Top Landing Pages (Entry)
            </CardTitle>
            <CardDescription>First page visitors land on and landing bounce rate.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
                    <th className="py-2 px-2">Path</th>
                    <th className="py-2 px-2 text-right">Bounce</th>
                    <th className="py-2 px-2 text-right">Avg Time</th>
                    <th className="py-2 px-2 text-right">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {landingExit?.landingPages && landingExit.landingPages.length > 0 ? (
                    landingExit.landingPages.slice(0, 8).map((lp, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-2 font-mono text-[11px] truncate max-w-[180px]">{lp.path}</td>
                        <td className="py-2 px-2 text-right text-zinc-500 tabular-nums">{lp.bounceRate}%</td>
                        <td className="py-2 px-2 text-right text-zinc-500 tabular-nums">
                          {formatDuration(lp.avgDuration)}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold tabular-nums">{lp.sessions}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-zinc-500">
                        No entry sessions yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <LogOut className="h-4 w-4 text-rose-500" />
              Top Exit Pages
            </CardTitle>
            <CardDescription>Last page viewed before leaving the website.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
                    <th className="py-2 px-2">Path</th>
                    <th className="py-2 px-2 text-right">Exit Share</th>
                    <th className="py-2 px-2 text-right">Exits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {landingExit?.exitPages && landingExit.exitPages.length > 0 ? (
                    landingExit.exitPages.slice(0, 8).map((ep, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-2 font-mono text-[11px] truncate max-w-[200px]">{ep.path}</td>
                        <td className="py-2 px-2 text-right text-zinc-500 tabular-nums">{ep.exitRate}%</td>
                        <td className="py-2 px-2 text-right font-semibold tabular-nums">{ep.exits}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="py-6 text-center text-zinc-500">
                        No exit records yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Scroll Depth Distribution & UX Friction (CTAs + Rage Clicks) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <ArrowDownWideNarrow className="h-4 w-4 text-blue-600" />
              Scroll Depth Engagement
            </CardTitle>
            <CardDescription>Percentage of sessions reaching 25%, 50%, 75%, and 100% page depth.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2.5 text-xs">
              {(engagement?.scrollDistribution || []).map((s) => (
                <div key={s.milestone} className="space-y-1">
                  <div className="flex justify-between font-medium">
                    <span>Scrolled {s.milestone}%</span>
                    <span className="text-zinc-500 tabular-nums">
                      {s.sessions} sessions ({s.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(s.percentage, 2)}%` }} />
                  </div>
                </div>
              ))}
            </div>

            {engagement?.scrollByPage && engagement.scrollByPage.length > 0 && (
              <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
                <p className="text-[11px] font-medium text-zinc-500">Average Scroll Depth by Page</p>
                {engagement.scrollByPage.slice(0, 5).map((sp, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span className="font-mono text-[11px] truncate max-w-[220px]">{sp.path}</span>
                    <Badge variant="outline">{sp.avgScrollDepth}% avg</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <MousePointerClick className="h-4 w-4 text-emerald-600" />
              Top Clicked CTAs &amp; Rage Clicks
            </CardTitle>
            <CardDescription>Most clicked buttons/links and UI frustration signals.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div>
              <p className="text-[11px] font-medium text-zinc-500 mb-2">Top Clicked Buttons &amp; Links</p>
              {engagement?.topCtas && engagement.topCtas.length > 0 ? (
                <div className="space-y-1.5">
                  {engagement.topCtas.slice(0, 6).map((c, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 p-2 rounded-md bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-zinc-900 dark:text-white truncate block">{c.label}</span>
                        <span className="text-[10px] font-mono text-zinc-500">
                          &lt;{c.elementTag}&gt; on {c.path}
                        </span>
                      </div>
                      <span className="font-semibold tabular-nums shrink-0">{c.clicks} clicks</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500 py-3">
                  No CTA clicks captured yet. Updated SDK automatically tracks buttons and links.
                </p>
              )}
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mb-2">
                <AlertTriangle className="h-3.5 w-3.5" />
                Rage Clicks (Frustration Signals)
              </p>
              {engagement?.rageClicks && engagement.rageClicks.length > 0 ? (
                <div className="space-y-1.5">
                  {engagement.rageClicks.slice(0, 4).map((r, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-md bg-amber-50/60 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-zinc-900 dark:text-white truncate block">{r.label}</span>
                        <span className="text-[10px] font-mono text-zinc-500">{r.path}</span>
                      </div>
                      <Badge variant="warning">{r.occurrences} bursts</Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-zinc-500">No rage clicks detected.</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
