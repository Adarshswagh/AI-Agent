import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, Plus, Eye, Copy, Trash2, Check, X } from 'lucide-react';
import { notificationsApi } from './notificationsApi';
import { NotificationHeaderNav } from './NotificationHeaderNav';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useWebsiteStore } from '../../store/useWebsiteStore';

export const TemplatesPage: React.FC = () => {
  const { selectedWebsiteId } = useWebsiteStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [templates, setTemplates] = useState<any[]>([]);
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  // Create Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<'EMAIL' | 'SMS' | 'WHATSAPP' | 'PUSH'>('EMAIL');
  const [category, setCategory] = useState('LEAD');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [metaTemplateName, setMetaTemplateName] = useState('');
  const [dltTemplateId, setDltTemplateId] = useState('');
  const [saving, setSaving] = useState(false);

  // AI Generator Panel
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiChannel, setAiChannel] = useState<'EMAIL' | 'SMS' | 'WHATSAPP' | 'PUSH'>('WHATSAPP');
  const [aiLanguage, setAiLanguage] = useState('English');
  const [aiTone, setAiTone] = useState('Professional');
  const [aiPurpose, setAiPurpose] = useState('New Lead Confirmation');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Preview Modal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [previewData, setPreviewData] = useState<{ subject?: string; body: string } | null>(null);

  const toast = useToast();

  const loadTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (channelFilter !== 'ALL') params.channel = channelFilter;
      if (selectedWebsiteId) params.websiteId = selectedWebsiteId;
      const res = await notificationsApi.listTemplates(
        Object.keys(params).length > 0 ? params : undefined
      );
      setTemplates(res.data.data || []);
    } catch {
      setTemplates([]);
    } finally {
      setLoading(false);
    }
  }, [channelFilter, selectedWebsiteId]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await notificationsApi.createTemplate({
        ...(selectedWebsiteId ? { websiteId: selectedWebsiteId } : {}),
        name,
        channel,
        category,
        subject: subject || undefined,
        body,
        metaTemplateName: channel === 'WHATSAPP' ? metaTemplateName : undefined,
        dltTemplateId: channel === 'SMS' ? dltTemplateId : undefined,
      });
      toast.success('Notification template saved');
      setIsCreateOpen(false);
      setName('');
      setSubject('');
      setBody('');
      setMetaTemplateName('');
      await loadTemplates();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to save template');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateAI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setGeneratingAi(true);
    try {
      await notificationsApi.generateAITemplate({
        ...(selectedWebsiteId ? { websiteId: selectedWebsiteId } : {}),
        prompt: aiPrompt,
        channel: aiChannel,
        language: aiLanguage,
        tone: aiTone,
        purpose: aiPurpose,
      });
      toast.success('AI template generated (awaiting approval before activation)');
      setAiPrompt('');
      await loadTemplates();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'AI template generation failed');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleApprove = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await notificationsApi.approveTemplate(id, decision);
      toast.success(`Template ${decision === 'APPROVED' ? 'approved & activated' : 'rejected'}`);
      await loadTemplates();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Only Owners/Admins can approve templates');
    }
  };

  const handlePreview = async (id: string) => {
    try {
      const res = await notificationsApi.previewTemplate(id);
      setPreviewData(res.data.data);
    } catch {
      toast.error('Failed to preview template');
    }
  };

  const handleDuplicate = async (id: string) => {
    await notificationsApi.duplicateTemplate(id);
    toast.success('Template duplicated');
    await loadTemplates();
  };

  const handleDelete = async (id: string) => {
    await notificationsApi.deleteTemplate(id);
    toast.success('Template deleted');
    await loadTemplates();
  };

  const variables = [
    '{{business_name}}',
    '{{business_owner}}',
    '{{customer_name}}',
    '{{customer_email}}',
    '{{customer_phone}}',
    '{{lead_id}}',
    '{{lead_status}}',
    '{{assigned_to}}',
    '{{product_name}}',
    '{{service_name}}',
    '{{appointment_date}}',
    '{{appointment_time}}',
  ];

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Notification Templates & AI Generator"
        subtitle="Create channel-compliant Email, WhatsApp, SMS & Push templates with dynamic variables."
        rightActions={
          <div className="flex items-center gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 text-xs font-medium text-zinc-800 dark:text-zinc-200"
            >
              <option value="ALL">All Channels</option>
              <option value="EMAIL">Email</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="PUSH">Push</option>
            </select>
            <Button size="sm" onClick={() => setIsCreateOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New Template
            </Button>
          </div>
        }
      />

      {/* AI Template Generator Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <span>AI Template Generator (Powered by Phase 3 AI Engine)</span>
          </CardTitle>
          <CardDescription>
            Generate multilingual (English, Hindi, Marathi) drafts tailored to your business industry. AI drafts always require approval before live activation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerateAI} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <Select
                label="Channel"
                value={aiChannel}
                onChange={(e) => setAiChannel(e.target.value as typeof aiChannel)}
                options={[
                  { label: 'WhatsApp', value: 'WHATSAPP' },
                  { label: 'Email', value: 'EMAIL' },
                  { label: 'SMS', value: 'SMS' },
                  { label: 'Push Alert', value: 'PUSH' },
                ]}
              />
              <Select
                label="Language"
                value={aiLanguage}
                onChange={(e) => setAiLanguage(e.target.value)}
                options={[
                  { label: 'English', value: 'English' },
                  { label: 'Hindi', value: 'Hindi' },
                  { label: 'Marathi', value: 'Marathi' },
                ]}
              />
              <Select
                label="Tone"
                value={aiTone}
                onChange={(e) => setAiTone(e.target.value)}
                options={[
                  { label: 'Professional', value: 'Professional' },
                  { label: 'Warm & Friendly', value: 'Friendly' },
                  { label: 'Urgent Follow-up', value: 'Urgent' },
                ]}
              />
              <Input
                label="Purpose"
                value={aiPurpose}
                onChange={(e) => setAiPurpose(e.target.value)}
                placeholder="e.g. Solar Site Visit Confirmation"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                placeholder='e.g. "Generate a polite WhatsApp welcome message for a new enquiry"'
                required
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
              />
              <Button type="submit" isLoading={generatingAi} className="shrink-0" leftIcon={<Sparkles className="h-3.5 w-3.5" />}>
                Generate Draft
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Supported Variables Reference */}
      <div className="p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="font-medium text-zinc-500 mr-1">Supported Variables:</span>
        {variables.map((v) => (
          <code key={v} className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-blue-600 dark:text-blue-400 font-mono">
            {v}
          </code>
        ))}
      </div>

      {/* Templates List */}
      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading templates...</Card>
      ) : templates.length === 0 ? (
        <Card className="p-10 text-center text-xs text-zinc-500">
          No templates found yet. Use &ldquo;New Template&rdquo; or the AI Template Generator above.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {templates.map((tpl: any) => (
            <Card key={tpl.id} className="p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="info" size="sm">{tpl.channel}</Badge>
                    <Badge variant="outline" size="sm">{tpl.language}</Badge>
                    {tpl.isAiGenerated && <Badge variant="purple" size="sm">AI Draft</Badge>}
                    <Badge
                      variant={tpl.approvalStatus === 'APPROVED' ? 'success' : 'warning'}
                      size="sm"
                    >
                      {tpl.approvalStatus}
                    </Badge>
                  </div>
                  <Badge variant={tpl.isActive ? 'success' : 'outline'} size="sm">
                    {tpl.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>

                <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">{tpl.name}</h3>
                {tpl.subject && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    <span className="font-medium">Subject:</span> {tpl.subject}
                  </p>
                )}
                <p className="text-xs text-zinc-600 dark:text-zinc-300 bg-zinc-50 dark:bg-zinc-950/60 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 whitespace-pre-wrap">
                  {tpl.body}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-1.5">
                  {tpl.approvalStatus === 'PENDING_REVIEW' && (
                    <>
                      <Button size="sm" onClick={() => handleApprove(tpl.id, 'APPROVED')} leftIcon={<Check className="h-3 w-3" />}>
                        Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleApprove(tpl.id, 'REJECTED')} leftIcon={<X className="h-3 w-3" />}>
                        Reject
                      </Button>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => handlePreview(tpl.id)} leftIcon={<Eye className="h-3.5 w-3.5" />}>
                    Preview
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDuplicate(tpl.id)} aria-label="Duplicate template">
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(tpl.id)} aria-label="Delete template">
                    <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-rose-500" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Create Template Modal */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create Notification Template"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Template Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Channel"
              value={channel}
              onChange={(e) => setChannel(e.target.value as typeof channel)}
              options={[
                { label: 'Email', value: 'EMAIL' },
                { label: 'WhatsApp', value: 'WHATSAPP' },
                { label: 'SMS', value: 'SMS' },
                { label: 'Push', value: 'PUSH' },
              ]}
            />
            <Select
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { label: 'Lead Alert', value: 'LEAD' },
                { label: 'Appointment', value: 'APPOINTMENT' },
                { label: 'Follow-up', value: 'FOLLOW_UP' },
                { label: 'System Alert', value: 'ALERT' },
              ]}
            />
          </div>
          {(channel === 'EMAIL' || channel === 'PUSH') && (
            <Input label="Subject / Title" value={subject} onChange={(e) => setSubject(e.target.value)} />
          )}
          {channel === 'WHATSAPP' && (
            <Input
              label="Approved Meta Template Name"
              required
              placeholder="lead_confirmation_v1"
              value={metaTemplateName}
              onChange={(e) => setMetaTemplateName(e.target.value)}
            />
          )}
          {channel === 'SMS' && (
            <Input
              label="DLT Template ID (India)"
              placeholder="17071..."
              value={dltTemplateId}
              onChange={(e) => setDltTemplateId(e.target.value)}
            />
          )}
          <Textarea
            label="Message Body"
            required
            rows={4}
            placeholder="Hi {{customer_name}}, thank you for contacting {{business_name}}..."
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Create Template</Button>
          </div>
        </form>
      </Modal>

      {/* Preview Modal */}
      <Modal
        isOpen={!!previewData}
        onClose={() => setPreviewData(null)}
        title="Rendered Template Preview"
      >
        {previewData && (
          <div className="space-y-3 text-xs">
            {previewData.subject && (
              <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800">
                <span className="text-zinc-500 block mb-0.5">Subject / Title:</span>
                <span className="font-semibold text-zinc-900 dark:text-white">{previewData.subject}</span>
              </div>
            )}
            <div className="p-4 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 whitespace-pre-wrap text-zinc-800 dark:text-zinc-200">
              {previewData.body}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
