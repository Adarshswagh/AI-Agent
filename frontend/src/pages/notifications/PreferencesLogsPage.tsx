import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, SlidersHorizontal, FileText } from 'lucide-react';
import { notificationsApi } from './notificationsApi';
import { NotificationHeaderNav } from './NotificationHeaderNav';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { useWebsiteStore } from '../../store/useWebsiteStore';

export const PreferencesLogsPage: React.FC = () => {
  const { selectedWebsiteId } = useWebsiteStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [preferences, setPreferences] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [logs, setLogs] = useState<any[]>([]);
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (channelFilter !== 'ALL') params.channel = channelFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;
      if (selectedWebsiteId) params.websiteId = selectedWebsiteId;

      const [prefRes, logsRes] = await Promise.allSettled([
        notificationsApi.getPreferences(),
        notificationsApi.listLogs(params),
      ]);
      if (prefRes.status === 'fulfilled') setPreferences(prefRes.value.data.data || []);
      if (logsRes.status === 'fulfilled') setLogs(logsRes.value.data.data || []);
    } finally {
      setLoading(false);
    }
  }, [channelFilter, statusFilter, selectedWebsiteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const togglePref = async (pref: any, field: 'emailEnabled' | 'smsEnabled' | 'whatsappEnabled' | 'pushEnabled') => {
    try {
      await notificationsApi.updatePreference({
        eventType: pref.eventType,
        emailEnabled: field === 'emailEnabled' ? !pref.emailEnabled : pref.emailEnabled,
        smsEnabled: field === 'smsEnabled' ? !pref.smsEnabled : pref.smsEnabled,
        whatsappEnabled: field === 'whatsappEnabled' ? !pref.whatsappEnabled : pref.whatsappEnabled,
        pushEnabled: field === 'pushEnabled' ? !pref.pushEnabled : pref.pushEnabled,
        consentGranted: pref.consentGranted,
      });
      toast.success('Notification preference updated');
      await loadData();
    } catch {
      toast.error('Failed to update preference');
    }
  };

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Notification Preferences & Delivery Logs"
        subtitle="Configure per-event channel preferences and inspect live provider delivery statuses."
        rightActions={
          <Button variant="outline" size="sm" onClick={loadData} isLoading={loading}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        }
      />

      {/* Preferences Matrix */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-blue-600" />
            <span>Your Channel Preferences</span>
          </CardTitle>
          <CardDescription>
            Choose how you receive alerts. Mandatory operational alerts preserve Email fallback.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 px-3">Notification Event</th>
                  <th className="py-2.5 px-3 text-center">Email</th>
                  <th className="py-2.5 px-3 text-center">Push</th>
                  <th className="py-2.5 px-3 text-center">WhatsApp</th>
                  <th className="py-2.5 px-3 text-center">SMS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {preferences.map((p: any) => (
                  <tr key={p.eventType}>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-zinc-900 dark:text-white">{p.label}</span>
                      {p.isMandatory && <Badge variant="warning" size="sm" className="ml-2">Mandatory</Badge>}
                    </td>
                    {(['emailEnabled', 'pushEnabled', 'whatsappEnabled', 'smsEnabled'] as const).map((f) => (
                      <td key={f} className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(p[f])}
                          disabled={p.isMandatory && f === 'emailEnabled'}
                          onChange={() => togglePref(p, f)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Delivery Audit Logs */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-zinc-500" />
              <span>Delivery Audit Logs ({logs.length})</span>
            </CardTitle>
            <CardDescription>Real-time delivery status verified by provider APIs &amp; webhooks.</CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs"
            >
              <option value="ALL">All Channels</option>
              <option value="EMAIL">Email</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="PUSH">Push</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs"
            >
              <option value="ALL">All Statuses</option>
              <option value="QUEUED">Queued</option>
              <option value="SENT">Sent</option>
              <option value="DELIVERED">Delivered</option>
              <option value="READ">Read</option>
              <option value="RETRIED">Retried</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                  <th className="py-2.5 px-3">Channel &amp; Provider</th>
                  <th className="py-2.5 px-3">Recipient</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Message / Error</th>
                  <th className="py-2.5 px-3 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                {logs.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  logs.map((l: any) => (
                    <tr key={l.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-2.5 px-3">
                        <Badge variant="info" size="sm">{l.channel}</Badge>
                        <span className="text-[11px] font-mono text-zinc-500 block mt-0.5">{l.provider} ({l.integrationModel})</span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-zinc-800 dark:text-zinc-200">{l.recipient}</td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            l.status === 'DELIVERED' || l.status === 'READ'
                              ? 'success'
                              : l.status === 'FAILED'
                                ? 'danger'
                                : 'warning'
                          }
                          size="sm"
                        >
                          {l.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <p className="truncate text-zinc-700 dark:text-zinc-300">{l.subject || l.renderedBody}</p>
                        {l.errorMessage && <p className="text-[11px] text-rose-500 truncate">{l.errorMessage}</p>}
                      </td>
                      <td className="py-2.5 px-3 text-right text-[11px] text-zinc-500">
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-zinc-500">
                      No delivery logs found for the current filters.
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
