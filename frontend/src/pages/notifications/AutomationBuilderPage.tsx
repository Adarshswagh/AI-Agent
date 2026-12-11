import React, { useState, useEffect, useCallback } from 'react';
import { Workflow, Plus, Play, Pause, Copy, Trash2, ArrowRight } from 'lucide-react';
import { notificationsApi } from './notificationsApi';
import { NotificationHeaderNav } from './NotificationHeaderNav';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useWebsiteStore } from '../../store/useWebsiteStore';

interface BuilderNode {
  id: string;
  type: 'TRIGGER' | 'CONDITION' | 'DELAY' | 'ACTION';
  label: string;
  config: Record<string, unknown>;
}

export const AutomationBuilderPage: React.FC = () => {
  const { selectedWebsiteId } = useWebsiteStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [automations, setAutomations] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [name, setName] = useState('');
  const [triggerType, setTriggerType] = useState('NEW_LEAD_CREATED');
  const [nodes, setNodes] = useState<BuilderNode[]>([
    { id: 'n1', type: 'TRIGGER', label: 'Lead Trigger', config: {} },
    {
      id: 'n2',
      type: 'ACTION',
      label: 'Send Customer WhatsApp Confirmation',
      config: { actionType: 'SEND_WHATSAPP', recipientTarget: 'CUSTOMER', message: 'Hi {{customer_name}}, thanks for contacting {{business_name}}!' },
    },
    {
      id: 'n3',
      type: 'ACTION',
      label: 'Notify Assigned Executive via Email',
      config: { actionType: 'SEND_EMAIL', recipientTarget: 'ASSIGNED_MEMBER', subject: 'New Lead Assigned: {{customer_name}}' },
    },
    {
      id: 'n4',
      type: 'DELAY',
      label: 'Wait for Follow-up (60m)',
      config: { delayMinutes: 60 },
    },
    {
      id: 'n5',
      type: 'CONDITION',
      label: 'If Not Contacted',
      config: { onlyIfNotContacted: true },
    },
    {
      id: 'n6',
      type: 'ACTION',
      label: 'Escalate to Manager',
      config: { actionType: 'ESCALATE_TO_MANAGER' },
    },
  ]);
  const [saving, setSaving] = useState(false);

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, rRes] = await Promise.allSettled([
        notificationsApi.listAutomations(selectedWebsiteId || undefined),
        notificationsApi.listAutomationRuns(selectedWebsiteId || undefined),
      ]);
      if (aRes.status === 'fulfilled') setAutomations(aRes.value.data.data || []);
      if (rRes.status === 'fulfilled') setRuns(rRes.value.data.data || []);
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const addStep = (type: BuilderNode['type']) => {
    const id = `n${Date.now().toString().slice(-4)}`;
    const newNode: BuilderNode =
      type === 'CONDITION'
        ? { id, type: 'CONDITION', label: 'Check Contact Status', config: { onlyIfNotContacted: true } }
        : type === 'DELAY'
          ? { id, type: 'DELAY', label: 'Wait 30 Minutes', config: { delayMinutes: 30 } }
          : {
              id,
              type: 'ACTION',
              label: 'Send Email Alert',
              config: { actionType: 'SEND_EMAIL', recipientTarget: 'OWNER', message: 'Alert regarding {{customer_name}}' },
            };
    setNodes((prev) => [...prev, newNode]);
  };

  const removeStep = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleSaveWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const edges = nodes.slice(0, -1).map((n, idx) => ({ from: n.id, to: nodes[idx + 1].id }));
      await notificationsApi.createAutomation({
        ...(selectedWebsiteId ? { websiteId: selectedWebsiteId } : {}),
        name,
        triggerType,
        nodesJson: nodes,
        edgesJson: edges,
        isActive: true,
      });
      toast.success('Automation workflow created & activated');
      setIsBuilderOpen(false);
      setName('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to save automation');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id: string, isActive: boolean) => {
    await notificationsApi.updateAutomation(id, { isActive });
    toast.success(`Automation ${isActive ? 'activated' : 'paused'}`);
    await loadData();
  };

  const handleDuplicate = async (id: string) => {
    await notificationsApi.duplicateAutomation(id);
    toast.success('Automation duplicated');
    await loadData();
  };

  const handleDelete = async (id: string) => {
    await notificationsApi.deleteAutomation(id);
    toast.success('Automation deleted');
    await loadData();
  };

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Visual Automation Builder"
        subtitle="Build Trigger -> Condition -> Delay -> Action multi-channel workflows with escalation rules."
        rightActions={
          <Button size="sm" onClick={() => setIsBuilderOpen(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
            Create Automation
          </Button>
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading automations...</Card>
      ) : automations.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Workflow className="h-8 w-8 mx-auto text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">No automation workflows yet</h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Create an automated sequence for new leads, executive alerts, delayed follow-up reminders, and manager escalations.
          </p>
          <Button size="sm" onClick={() => setIsBuilderOpen(true)}>Build First Workflow</Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {automations.map((auto: any) => (
            <Card key={auto.id} className="p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info" size="sm">{auto.triggerType}</Badge>
                    <Badge variant={auto.isActive ? 'success' : 'warning'} size="sm">
                      {auto.isActive ? 'Active' : 'Paused'}
                    </Badge>
                    <span className="text-[11px] text-zinc-500">
                      Runs: {auto._count?.runs ?? 0}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-white mt-1">{auto.name}</h3>
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggle(auto.id, !auto.isActive)}
                    leftIcon={auto.isActive ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  >
                    {auto.isActive ? 'Pause' : 'Activate'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDuplicate(auto.id)} aria-label="Duplicate workflow">
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(auto.id)} aria-label="Delete workflow">
                    <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-rose-500" />
                  </Button>
                </div>
              </div>

              {/* Visual Node Chain Preview */}
              <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 text-xs">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(auto.nodesJson || []).map((node: any, idx: number) => (
                  <React.Fragment key={node.id || idx}>
                    <div className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">
                      <span className="text-[10px] font-mono uppercase text-blue-600 dark:text-blue-400 block">
                        {node.type}
                      </span>
                      <span className="font-medium text-zinc-900 dark:text-white">{node.label}</span>
                    </div>
                    {idx < (auto.nodesJson || []).length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Execution History */}
      <Card>
        <CardHeader>
          <CardTitle>Automation Execution History ({runs.length})</CardTitle>
          <CardDescription>Audited trace of triggered runs, delayed pauses, and completed escalations.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {runs.length > 0 ? (
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            runs.map((r: any) => (
              <div key={r.id} className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-zinc-900 dark:text-white">{r.automation?.name}</span>
                  <span className="text-zinc-500 ml-2 font-mono text-[11px]">
                    Steps executed: {(r.traceJson || []).length}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={r.status === 'COMPLETED' ? 'success' : r.status === 'FAILED' ? 'danger' : 'warning'} size="sm">
                    {r.status}
                  </Badge>
                  <span className="text-[11px] text-zinc-500">{new Date(r.startedAt).toLocaleString()}</span>
                </div>
              </div>
            ))
          ) : (
            <p className="py-4 text-center text-zinc-500">No automation runs executed yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Visual Workflow Builder Modal */}
      <Modal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        title="Visual Notification Workflow Builder"
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveWorkflow} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Workflow Name"
              required
              placeholder="e.g. New Lead Instant Follow-up & Escalation"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Select
              label="Trigger Event"
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value)}
              options={[
                { label: 'New Lead Created', value: 'NEW_LEAD_CREATED' },
                { label: 'Lead Assigned', value: 'LEAD_ASSIGNED' },
                { label: 'Lead Status Changed', value: 'LEAD_STATUS_CHANGED' },
                { label: 'Appointment Booked', value: 'APPOINTMENT_BOOKED' },
                { label: 'Customer Reply Received', value: 'CUSTOMER_REPLY_RECEIVED' },
                { label: 'Follow-up Due', value: 'FOLLOW_UP_DUE' },
                { label: 'Lead Inactive', value: 'LEAD_INACTIVE' },
              ]}
            />
          </div>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {nodes.map((node, idx) => (
              <div key={node.id} className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <Badge variant={node.type === 'TRIGGER' ? 'info' : node.type === 'DELAY' ? 'warning' : 'outline'} size="sm">
                    Step {idx + 1}: {node.type}
                  </Badge>
                  {idx > 0 && (
                    <button type="button" onClick={() => removeStep(node.id)} className="text-zinc-400 hover:text-rose-500 cursor-pointer">
                      Remove
                    </button>
                  )}
                </div>
                <input
                  value={node.label}
                  onChange={(e) =>
                    setNodes((prev) =>
                      prev.map((p) => (p.id === node.id ? { ...p, label: e.target.value } : p))
                    )
                  }
                  className="w-full h-8 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 text-xs"
                />
                {node.type === 'ACTION' && (
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={String(node.config.actionType || 'SEND_EMAIL')}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((p) =>
                            p.id === node.id
                              ? { ...p, config: { ...p.config, actionType: e.target.value } }
                              : p
                          )
                        )
                      }
                      className="h-8 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs"
                    >
                      <option value="SEND_EMAIL">Send Email</option>
                      <option value="SEND_WHATSAPP">Send WhatsApp</option>
                      <option value="SEND_SMS">Send SMS</option>
                      <option value="SEND_PUSH">Send Push Notification</option>
                      <option value="ASSIGN_LEAD">Auto Assign Lead</option>
                      <option value="ESCALATE_TO_MANAGER">Escalate to Manager</option>
                    </select>
                    <select
                      value={String(node.config.recipientTarget || 'CUSTOMER')}
                      onChange={(e) =>
                        setNodes((prev) =>
                          prev.map((p) =>
                            p.id === node.id
                              ? { ...p, config: { ...p.config, recipientTarget: e.target.value } }
                              : p
                          )
                        )
                      }
                      className="h-8 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-xs"
                    >
                      <option value="CUSTOMER">Target: Customer</option>
                      <option value="ASSIGNED_MEMBER">Target: Assigned Rep</option>
                      <option value="OWNER">Target: Business Owner</option>
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => addStep('CONDITION')}>+ Condition Node</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => addStep('DELAY')}>+ Delay Node</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => addStep('ACTION')}>+ Action Node</Button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsBuilderOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save &amp; Activate Workflow</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
