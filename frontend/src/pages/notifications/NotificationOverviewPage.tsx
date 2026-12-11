import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { RefreshCw, Send, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { notificationsApi } from './notificationsApi';
import { NotificationHeaderNav } from './NotificationHeaderNav';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useThemeStore } from '../../store/useThemeStore';
import { useWebsiteStore } from '../../store/useWebsiteStore';

export const NotificationOverviewPage: React.FC = () => {
  const { selectedWebsiteId } = useWebsiteStore();
  const [days, setDays] = useState(30);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [analytics, setAnalytics] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [alerts, setAlerts] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { theme } = useThemeStore();

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const [anRes, alRes, intRes] = await Promise.allSettled([
        notificationsApi.getAnalytics(days, selectedWebsiteId || undefined),
        notificationsApi.getUnassignedAlerts(selectedWebsiteId || undefined),
        notificationsApi.getIntegrations(),
      ]);
      if (anRes.status === 'fulfilled') setAnalytics(anRes.value.data.data);
      if (alRes.status === 'fulfilled') setAlerts(alRes.value.data.data || []);
      if (intRes.status === 'fulfilled') setIntegrations(intRes.value.data.data?.integrations || []);
    } finally {
      setLoading(false);
    }
  }, [days, selectedWebsiteId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const summary = analytics?.summary || {};
  const channelStats = analytics?.channelStats || [];
  const providerStats = analytics?.providerStats || [];
  const automationStats = analytics?.automationStats || {};

  const tooltipStyles =
    theme === 'dark'
      ? { backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '0.5rem', fontSize: '12px', color: '#f4f4f5' }
      : { backgroundColor: '#ffffff', borderColor: '#e4e4e7', borderRadius: '0.5rem', fontSize: '12px', color: '#18181b' };

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Notification Center"
        subtitle="Multi-channel delivery metrics, lead workflow alerts, and communication channel health."
        rightActions={
          <div className="flex items-center gap-2">
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
            <Button variant="outline" size="sm" onClick={loadOverview} isLoading={loading}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        }
      />

      {alerts.length > 0 && (
        <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-800 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>{alerts.length} unassigned or escalated lead(s)</strong> require attention in the Lead Assignment Engine.
            </span>
          </div>
          <Link to="/notifications/leads" className="shrink-0">
            <Button size="sm">Review Leads</Button>
          </Link>
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-4">
          <p className="text-[11px] font-medium text-zinc-500">Total Logged</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {summary.totalNotifications ?? 0}
          </h3>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-zinc-500">Sent to Provider</p>
          <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
            {summary.sent ?? 0}
          </h3>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-zinc-500">Confirmed Delivered</p>
          <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {summary.delivered ?? 0}
          </h3>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-zinc-500">Pending / Queued</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
            {summary.pending ?? 0}
          </h3>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-zinc-500">Retried</p>
          <h3 className="text-2xl font-semibold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
            {summary.retried ?? 0}
          </h3>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] font-medium text-zinc-500">Failed</p>
          <h3 className="text-2xl font-semibold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">
            {summary.failed ?? 0}
          </h3>
        </Card>
      </div>

      {/* Charts & Active Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Channel-wise Delivery Performance</CardTitle>
            <CardDescription>Total notifications queued vs confirmed deliveries and failures.</CardDescription>
          </CardHeader>
          <CardContent>
            {channelStats.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={channelStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#27272a' : '#e4e4e7'} />
                    <XAxis dataKey="channel" stroke="#71717a" fontSize={11} />
                    <YAxis stroke="#71717a" fontSize={11} />
                    <Tooltip contentStyle={tooltipStyles} />
                    <Bar dataKey="total" name="Total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="delivered" name="Delivered" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="failed" name="Failed" fill="#e11d48" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-16 text-center text-xs text-zinc-500">
                <Send className="h-7 w-7 mx-auto mb-2 opacity-40" />
                No notifications dispatched in this period yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Connected Channels</CardTitle>
            <CardDescription>Model A (Own) vs Model B (Platform Shared).</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {(['EMAIL', 'WHATSAPP', 'SMS', 'PUSH'] as const).map((ch) => {
              const found = integrations.find((i) => i.channel === ch);
              return (
                <div
                  key={ch}
                  className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-zinc-900 dark:text-white block">{ch}</span>
                    <span className="text-[11px] text-zinc-500">
                      {found ? `${found.providerName} (${found.integrationModel})` : 'Not configured'}
                    </span>
                  </div>
                  {found?.isVerified ? (
                    <Badge variant="success" size="sm">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> Verified
                    </Badge>
                  ) : found ? (
                    <Badge variant="warning" size="sm">
                      <Clock className="h-3 w-3 mr-1" /> Unverified
                    </Badge>
                  ) : (
                    <Link to="/notifications/settings">
                      <Badge variant="outline" size="sm">Configure</Badge>
                    </Link>
                  )}
                </div>
              );
            })}

            <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 text-xs flex justify-between">
              <span className="text-zinc-500">Automation Runs:</span>
              <span className="font-semibold text-zinc-900 dark:text-white tabular-nums">
                {automationStats.completed ?? 0} completed / {automationStats.totalRuns ?? 0} total
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Provider Stats Table */}
      <Card>
        <CardHeader>
          <CardTitle>Provider-wise Statistics</CardTitle>
          <CardDescription>Breakdown across configured SMTP, Resend, WhatsApp Cloud API, Twilio, MSG91 &amp; FCM.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 px-3">Provider</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-right">Confirmed Delivered</th>
                  <th className="py-2.5 px-3 text-right">Failed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {providerStats.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  providerStats.map((ps: any) => (
                    <tr key={ps.provider} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-2.5 px-3 font-mono font-medium text-zinc-900 dark:text-white">
                        {ps.provider}
                      </td>
                      <td className="py-2.5 px-3 text-right tabular-nums">{ps.total}</td>
                      <td className="py-2.5 px-3 text-right text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {ps.delivered}
                      </td>
                      <td className="py-2.5 px-3 text-right text-rose-600 dark:text-rose-400 tabular-nums">
                        {ps.failed}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-zinc-500">
                      No provider statistics recorded yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
