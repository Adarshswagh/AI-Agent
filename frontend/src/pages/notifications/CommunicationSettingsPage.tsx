import React, { useState, useEffect, useCallback } from 'react';
import { Mail, MessageSquare, Smartphone, BellRing, CheckCircle2, RefreshCw, ShieldCheck, Send } from 'lucide-react';
import { notificationsApi } from './notificationsApi';
import { NotificationHeaderNav } from './NotificationHeaderNav';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/ui/Toast';

export const CommunicationSettingsPage: React.FC = () => {
  const [activeChannel, setActiveChannel] = useState<'EMAIL' | 'WHATSAPP' | 'SMS' | 'PUSH'>('EMAIL');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [integrations, setIntegrations] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sharedProviders, setSharedProviders] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [conversations, setConversations] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [pushDevices, setPushDevices] = useState<any[]>([]);

  const [integrationModel, setIntegrationModel] = useState<'OWN' | 'SHARED'>('OWN');
  const [providerName, setProviderName] = useState('SMTP');
  const [senderConfig, setSenderConfig] = useState<Record<string, string>>({});
  const [credentials, setCredentials] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [syncingWa, setSyncingWa] = useState(false);

  const [testRecipient, setTestRecipient] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [deviceTokenInput, setDeviceTokenInput] = useState('');

  const toast = useToast();

  const loadData = useCallback(async () => {
    try {
      const [intRes, convRes, pushRes] = await Promise.allSettled([
        notificationsApi.getIntegrations(),
        notificationsApi.listWhatsAppConversations(),
        notificationsApi.listPushDevices(),
      ]);
      if (intRes.status === 'fulfilled') {
        const list = intRes.value.data.data?.integrations || [];
        setIntegrations(list);
        setSharedProviders(intRes.value.data.data?.availableSharedProviders || []);
      }
      if (convRes.status === 'fulfilled') setConversations(convRes.value.data.data || []);
      if (pushRes.status === 'fulfilled') setPushDevices(pushRes.value.data.data || []);
    } catch {
      toast.error('Failed to load communication settings');
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const existing = integrations.find((i) => i.channel === activeChannel);
    if (existing) {
      setIntegrationModel(existing.integrationModel || 'OWN');
      setProviderName(existing.providerName);
      setSenderConfig(existing.senderConfig || {});
      setCredentials(existing.credentialsMasked || {});
    } else {
      setIntegrationModel('OWN');
      setProviderName(
        activeChannel === 'EMAIL'
          ? 'SMTP'
          : activeChannel === 'WHATSAPP'
            ? 'WHATSAPP_CLOUD'
            : activeChannel === 'SMS'
              ? 'MSG91'
              : 'FCM'
      );
      setSenderConfig({});
      setCredentials({});
    }
  }, [activeChannel, integrations]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await notificationsApi.saveIntegration({
        channel: activeChannel,
        integrationModel,
        providerName: integrationModel === 'SHARED' ? 'PLATFORM_SHARED' : providerName,
        senderConfig,
        credentials,
        isActive: true,
      });
      toast.success(`${activeChannel} configuration saved securely (encrypted at rest)`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to save channel settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    try {
      const res = await notificationsApi.testIntegration(activeChannel);
      toast.success(res.data.data?.detail || `${activeChannel} verified`);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Connection test failed');
    } finally {
      setTesting(false);
    }
  };

  const handleSyncWaTemplates = async () => {
    setSyncingWa(true);
    try {
      const res = await notificationsApi.syncWhatsAppTemplates();
      toast.success(`Synced ${res.data.data?.count || 0} approved Meta WhatsApp templates`);
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to sync WhatsApp templates');
    } finally {
      setSyncingWa(false);
    }
  };

  const handleDispatchTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testRecipient.trim()) return;
    setSendingTest(true);
    try {
      await notificationsApi.sendNotification({
        channel: activeChannel,
        recipient: testRecipient.trim(),
        subject: 'WebPilot Notification Test',
        body: `Test ${activeChannel} message queued via WebPilot Communication Center.`,
      });
      toast.success(`Test ${activeChannel} queued cleanly`);
      setTestRecipient('');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to queue test message');
    } finally {
      setSendingTest(false);
    }
  };

  const handleRegisterBrowserPush = async () => {
    if (typeof Notification !== 'undefined') {
      await Notification.requestPermission().catch(() => {});
    }
    const token = deviceTokenInput.trim() || `web_push_${Math.random().toString(36).slice(2, 14)}`;
    try {
      await notificationsApi.subscribePush({
        deviceToken: token,
        platform: 'WEB',
        deviceLabel: navigator.userAgent.includes('Mobile') ? 'Mobile Browser' : 'Desktop Browser',
      });
      toast.success('Push device registered');
      setDeviceTokenInput('');
      await loadData();
    } catch {
      toast.error('Failed to register push device');
    }
  };

  const currentRecord = integrations.find((i) => i.channel === activeChannel);
  const sharedAvailableForChannel = sharedProviders.some((s) => s.channel === activeChannel);

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Communication Channels"
        subtitle="Connect Business-owned credentials (Model A) or Platform Shared providers (Model B) with encrypted storage."
      />

      {/* Channel Switcher */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { id: 'EMAIL', label: 'Email (SMTP / Resend / SES)', icon: Mail },
          { id: 'WHATSAPP', label: 'WhatsApp Cloud API', icon: MessageSquare },
          { id: 'SMS', label: 'SMS (MSG91 / Twilio)', icon: Smartphone },
          { id: 'PUSH', label: 'Web Push (FCM)', icon: BellRing },
        ].map((ch) => {
          const Icon = ch.icon;
          const rec = integrations.find((i) => i.channel === ch.id);
          const selected = activeChannel === ch.id;
          return (
            <button
              key={ch.id}
              onClick={() => setActiveChannel(ch.id as typeof activeChannel)}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                selected
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-500/10'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Icon className={`h-4 w-4 ${selected ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-500'}`} />
                {rec?.isVerified ? (
                  <Badge variant="success" size="sm">Verified</Badge>
                ) : rec ? (
                  <Badge variant="warning" size="sm">Saved</Badge>
                ) : (
                  <Badge variant="outline" size="sm">Setup</Badge>
                )}
              </div>
              <p className="text-xs font-semibold text-zinc-900 dark:text-white mt-2.5">{ch.label}</p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Configuration Form */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>{activeChannel} Provider Configuration</CardTitle>
              <CardDescription>
                Credentials are encrypted with AES-256-GCM and never returned in plaintext.
              </CardDescription>
            </div>
            {currentRecord && (
              <Button variant="outline" size="sm" onClick={handleTestConnection} isLoading={testing}>
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" /> Test Connection
              </Button>
            )}
          </CardHeader>

          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Select
                  label="Integration Model"
                  value={integrationModel}
                  onChange={(e) => setIntegrationModel(e.target.value as 'OWN' | 'SHARED')}
                  options={[
                    { label: 'Model A: Own Business Credentials', value: 'OWN' },
                    {
                      label: sharedAvailableForChannel
                        ? 'Model B: Platform Shared Provider'
                        : 'Model B: Platform Shared (Ask Admin)',
                      value: 'SHARED',
                    },
                  ]}
                />

                {integrationModel === 'OWN' && activeChannel === 'EMAIL' && (
                  <Select
                    label="Email Provider"
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    options={[
                      { label: 'Custom SMTP', value: 'SMTP' },
                      { label: 'Resend API', value: 'RESEND' },
                      { label: 'Amazon SES (SMTP)', value: 'SES' },
                    ]}
                  />
                )}

                {integrationModel === 'OWN' && activeChannel === 'SMS' && (
                  <Select
                    label="SMS Provider"
                    value={providerName}
                    onChange={(e) => setProviderName(e.target.value)}
                    options={[
                      { label: 'MSG91 (India DLT Ready)', value: 'MSG91' },
                      { label: 'Twilio Programmable SMS', value: 'TWILIO' },
                    ]}
                  />
                )}
              </div>

              {integrationModel === 'SHARED' ? (
                <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 text-xs text-blue-800 dark:text-blue-200 flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    This workspace will transmit {activeChannel} messages using the Platform Admin&apos;s shared provider quotas. You can still customize your sender/reply-to details below where supported.
                  </span>
                </div>
              ) : null}

              {/* Channel Specific Fields */}
              {activeChannel === 'EMAIL' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Sender Name"
                    placeholder="Purvashri Wellness"
                    value={senderConfig.senderName || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, senderName: e.target.value })}
                  />
                  <Input
                    label="Sender Email"
                    type="email"
                    required
                    placeholder="noreply@yourdomain.com"
                    value={senderConfig.senderEmail || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, senderEmail: e.target.value })}
                  />
                  <Input
                    label="Reply-To Email"
                    type="email"
                    placeholder="support@yourdomain.com"
                    value={senderConfig.replyTo || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, replyTo: e.target.value })}
                  />
                  {integrationModel === 'OWN' && providerName === 'RESEND' && (
                    <Input
                      label="Resend API Key"
                      type="password"
                      placeholder="re_..."
                      value={credentials.apiKey || ''}
                      onChange={(e) => setCredentials({ ...credentials, apiKey: e.target.value })}
                    />
                  )}
                  {integrationModel === 'OWN' && providerName !== 'RESEND' && (
                    <>
                      <Input
                        label="SMTP Host"
                        placeholder={providerName === 'SES' ? 'email-smtp.ap-south-1.amazonaws.com' : 'smtp.gmail.com'}
                        value={senderConfig.smtpHost || ''}
                        onChange={(e) => setSenderConfig({ ...senderConfig, smtpHost: e.target.value })}
                      />
                      <Input
                        label="SMTP Port"
                        placeholder="587"
                        value={senderConfig.smtpPort || '587'}
                        onChange={(e) => setSenderConfig({ ...senderConfig, smtpPort: e.target.value })}
                      />
                      <Input
                        label={providerName === 'SES' ? 'SES SMTP Username' : 'SMTP Username'}
                        value={credentials.smtpUser || ''}
                        onChange={(e) => setCredentials({ ...credentials, smtpUser: e.target.value })}
                      />
                      <Input
                        label={providerName === 'SES' ? 'SES SMTP Password' : 'SMTP Password'}
                        type="password"
                        value={credentials.smtpPass || ''}
                        onChange={(e) => setCredentials({ ...credentials, smtpPass: e.target.value })}
                      />
                    </>
                  )}
                </div>
              )}

              {activeChannel === 'WHATSAPP' && integrationModel === 'OWN' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Meta Phone Number ID"
                    required
                    placeholder="123456789012345"
                    value={senderConfig.phoneNumberId || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, phoneNumberId: e.target.value })}
                  />
                  <Input
                    label="WhatsApp Business Account ID (WABA)"
                    required
                    placeholder="987654321098765"
                    value={senderConfig.wabaId || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, wabaId: e.target.value })}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Meta Cloud API Permanent Access Token"
                      type="password"
                      required={!currentRecord}
                      placeholder="EAA..."
                      value={credentials.accessToken || ''}
                      onChange={(e) => setCredentials({ ...credentials, accessToken: e.target.value })}
                    />
                  </div>
                </div>
              )}

              {activeChannel === 'SMS' && integrationModel === 'OWN' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label={providerName === 'TWILIO' ? 'Twilio From Number' : 'DLT Sender ID (6 chars)'}
                    required
                    placeholder={providerName === 'TWILIO' ? '+14155552671' : 'WEBPIL'}
                    value={senderConfig.senderId || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, senderId: e.target.value })}
                  />
                  {providerName === 'MSG91' ? (
                    <>
                      <Input
                        label="DLT Principal Entity ID (PE_ID)"
                        placeholder="1701..."
                        value={senderConfig.dltEntityId || ''}
                        onChange={(e) => setSenderConfig({ ...senderConfig, dltEntityId: e.target.value })}
                      />
                      <div className="sm:col-span-2">
                        <Input
                          label="MSG91 Auth Key"
                          type="password"
                          value={credentials.authKey || ''}
                          onChange={(e) => setCredentials({ ...credentials, authKey: e.target.value })}
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <Input
                        label="Twilio Account SID"
                        value={credentials.accountSid || ''}
                        onChange={(e) => setCredentials({ ...credentials, accountSid: e.target.value })}
                      />
                      <Input
                        label="Twilio Auth Token"
                        type="password"
                        value={credentials.authToken || ''}
                        onChange={(e) => setCredentials({ ...credentials, authToken: e.target.value })}
                      />
                    </>
                  )}
                </div>
              )}

              {activeChannel === 'PUSH' && integrationModel === 'OWN' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Firebase Project ID"
                    placeholder="webpilot-prod"
                    value={senderConfig.firebaseProjectId || ''}
                    onChange={(e) => setSenderConfig({ ...senderConfig, firebaseProjectId: e.target.value })}
                  />
                  <Input
                    label="FCM Server Key / OAuth Bearer"
                    type="password"
                    value={credentials.fcmServerKey || ''}
                    onChange={(e) => setCredentials({ ...credentials, fcmServerKey: e.target.value })}
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <Button type="submit" isLoading={saving}>
                  Save {activeChannel} Integration
                </Button>

                {activeChannel === 'WHATSAPP' && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSyncWaTemplates}
                    isLoading={syncingWa}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Sync Meta Approved Templates
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Right Side: Test Dispatch & Channel Operations */}
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Send Test {activeChannel}</CardTitle>
              <CardDescription>Queues a live test notification via BullMQ worker.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleDispatchTest} className="space-y-3">
                <Input
                  label={
                    activeChannel === 'EMAIL'
                      ? 'Test Recipient Email'
                      : activeChannel === 'PUSH'
                        ? 'Target Device Token'
                        : 'Recipient Phone (+91...)'
                  }
                  required
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder={activeChannel === 'EMAIL' ? 'you@example.com' : '+919876543210'}
                />
                <Button type="submit" variant="outline" className="w-full" isLoading={sendingTest} leftIcon={<Send className="h-3.5 w-3.5" />}>
                  Queue Test Message
                </Button>
              </form>
            </CardContent>
          </Card>

          {activeChannel === 'PUSH' && (
            <Card>
              <CardHeader>
                <CardTitle>Web Push Devices ({pushDevices.length})</CardTitle>
                <CardDescription>Subscribe this browser for real-time lead alerts.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Input
                  placeholder="Optional FCM Token (auto if blank)"
                  value={deviceTokenInput}
                  onChange={(e) => setDeviceTokenInput(e.target.value)}
                />
                <Button variant="outline" size="sm" className="w-full" onClick={handleRegisterBrowserPush}>
                  Subscribe This Device
                </Button>
              </CardContent>
            </Card>
          )}

          {activeChannel === 'WHATSAPP' && (
            <Card>
              <CardHeader>
                <CardTitle>WhatsApp Inbox ({conversations.length})</CardTitle>
                <CardDescription>Customer replies &amp; 24-hour service window tracker.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 max-h-64 overflow-y-auto text-xs">
                {conversations.length > 0 ? (
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  conversations.map((c: any) => (
                    <div key={c.id} className="p-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800">
                      <div className="flex justify-between font-medium">
                        <span>{c.customerName || c.customerPhone}</span>
                        <span className="text-[10px] text-zinc-500">
                          {c.lastCustomerMessageAt ? '24h Window Open' : 'Template Only'}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 truncate mt-0.5">{c.lastMessagePreview}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-zinc-500 text-center py-4">No WhatsApp threads yet.</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};
