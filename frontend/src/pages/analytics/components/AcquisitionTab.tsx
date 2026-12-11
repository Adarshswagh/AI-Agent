import React from 'react';
import { Globe, Megaphone, Download, MapPin } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../../components/ui/Card';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { CampaignRow, GeoData, formatDuration } from './analyticsTypes';

interface AcquisitionTabProps {
  campaigns: CampaignRow[];
  geo: GeoData | null;
  onExportCsv: (section: 'campaigns' | 'geo') => void;
}

export const AcquisitionTab: React.FC<AcquisitionTabProps> = ({ campaigns, geo, onExportCsv }) => {
  return (
    <div className="space-y-6">
      {/* UTM Campaigns & Mediums */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-blue-600" />
              UTM Campaigns &amp; Channels
            </CardTitle>
            <CardDescription>
              Attribution across utm_source, utm_medium, and utm_campaign parameters.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onExportCsv('campaigns')}
            leftIcon={<Download className="h-3.5 w-3.5" />}
          >
            Export CSV
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-3">Medium</th>
                  <th className="py-2.5 px-3">Campaign</th>
                  <th className="py-2.5 px-3 text-right">Sessions</th>
                  <th className="py-2.5 px-3 text-right">Visitors</th>
                  <th className="py-2.5 px-3 text-right">Bounce Rate</th>
                  <th className="py-2.5 px-3 text-right">Avg Time</th>
                  <th className="py-2.5 px-3 text-right">Conversions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {campaigns.length > 0 ? (
                  campaigns.map((c, idx) => (
                    <tr key={idx} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-2.5 px-3 font-medium text-zinc-900 dark:text-white capitalize">{c.source}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">{c.medium}</td>
                      <td className="py-2.5 px-3">
                        <Badge variant="outline" className="font-mono text-[10px]">
                          {c.campaign}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums">{c.sessions}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                        {c.uniqueVisitors}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-zinc-500">{c.bounceRate}%</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-zinc-500">
                        {formatDuration(c.avgDuration)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {c.conversions} ({c.conversionRate}%)
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-zinc-500">
                      No campaign attribution recorded yet. Share links with <code className="font-mono">?utm_source=...&amp;utm_campaign=...</code>.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Geographic Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-600" />
                Countries
              </CardTitle>
              <CardDescription>Visitor distribution by country (CDN headers &amp; timezone).</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onExportCsv('geo')} title="Export Geo CSV">
              <Download className="h-3.5 w-3.5" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {geo?.countries && geo.countries.length > 0 ? (
              geo.countries.map((c, idx) => (
                <div key={idx} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">{c.name}</span>
                    <span className="text-zinc-500 tabular-nums">
                      {c.sessions} sessions ({c.percentage}%) • {c.bounceRate}% bounce
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-blue-600 rounded-full" style={{ width: `${Math.max(c.percentage, 3)}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-zinc-500">No country data captured yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-emerald-600" />
              Cities &amp; Regions
            </CardTitle>
            <CardDescription>Top visitor locations and timezones.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-500">
                    <th className="py-2 px-2">City</th>
                    <th className="py-2 px-2">Country</th>
                    <th className="py-2 px-2 text-right">Visitors</th>
                    <th className="py-2 px-2 text-right">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {geo?.cities && geo.cities.length > 0 ? (
                    geo.cities.slice(0, 12).map((city, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-2 font-medium text-zinc-900 dark:text-zinc-100">{city.city}</td>
                        <td className="py-2 px-2 text-zinc-500">{city.country}</td>
                        <td className="py-2 px-2 text-right tabular-nums text-zinc-600 dark:text-zinc-300">
                          {city.visitors}
                        </td>
                        <td className="py-2 px-2 text-right font-semibold tabular-nums">{city.sessions}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-zinc-500">
                        No city data captured yet.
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
