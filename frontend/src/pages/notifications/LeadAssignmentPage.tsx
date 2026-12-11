import React, { useState, useEffect, useCallback } from 'react';
import { UserPlus, UserCheck, Settings2 } from 'lucide-react';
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

export const LeadAssignmentPage: React.FC = () => {
  const { selectedWebsiteId } = useWebsiteStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [leads, setLeads] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [members, setMembers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isLeadModalOpen, setIsLeadModalOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState('');
  const [productOrService, setProductOrService] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [savingLead, setSavingLead] = useState(false);

  // Assign Modal
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [assigningLead, setAssigningLead] = useState<any | null>(null);
  const [assignMethod, setAssignMethod] = useState<'MANUAL' | 'ROUND_ROBIN' | 'SMART'>('MANUAL');
  const [selectedMemberId, setSelectedMemberId] = useState('');

  // Rule Modal
  const [isRuleModalOpen, setIsRuleModalOpen] = useState(false);
  const [ruleName, setRuleName] = useState('');
  const [ruleMethod, setRuleMethod] = useState<'SMART' | 'ROUND_ROBIN'>('SMART');
  const [ruleLocation, setRuleLocation] = useState('');
  const [ruleProduct, setRuleProduct] = useState('');
  const [ruleMemberId, setRuleMemberId] = useState('');

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [lRes, mRes, rRes] = await Promise.allSettled([
        notificationsApi.listLeads(selectedWebsiteId ? { websiteId: selectedWebsiteId } : undefined),
        notificationsApi.listTeamMembers(),
        notificationsApi.listAssignmentRules(),
      ]);
      if (lRes.status === 'fulfilled') setLeads(lRes.value.data.data || []);
      if (mRes.status === 'fulfilled') {
        const list = mRes.value.data.data || [];
        setMembers(list);
        if (list.length > 0 && !selectedMemberId) setSelectedMemberId(list[0].id);
        if (list.length > 0 && !ruleMemberId) setRuleMemberId(list[0].id);
      }
      if (rRes.status === 'fulfilled') setRules(rRes.value.data.data || []);
    } finally {
      setLoading(false);
    }
  }, [ruleMemberId, selectedMemberId, selectedWebsiteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLead(true);
    try {
      await notificationsApi.createLead({
        ...(selectedWebsiteId ? { websiteId: selectedWebsiteId } : {}),
        customerName,
        email,
        phone,
        location,
        productOrService,
        preferredLanguage,
        whatsappOptIn,
        autoAssign: true,
      });
      toast.success('Lead saved & processed through Assignment Engine');
      setIsLeadModalOpen(false);
      setCustomerName('');
      setEmail('');
      setPhone('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to create lead');
    } finally {
      setSavingLead(false);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningLead) return;
    try {
      await notificationsApi.assignLead(assigningLead.id, {
        method: assignMethod,
        memberId: assignMethod === 'MANUAL' ? selectedMemberId : undefined,
      });
      toast.success('Lead assigned');
      setAssigningLead(null);
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Assignment failed');
    }
  };

  const handleStatusChange = async (leadId: string, status: string) => {
    await notificationsApi.updateLeadStatus(leadId, {
      status,
      followUpStatus: status === 'CONTACTED' || status === 'QUALIFIED' ? 'CONTACTED' : 'PENDING',
    });
    toast.success(`Lead updated to ${status}`);
    await loadData();
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleMemberId) return;
    try {
      await notificationsApi.createAssignmentRule({
        name: ruleName,
        method: ruleMethod,
        priority: 1,
        conditionsJson: {
          ...(ruleLocation ? { location: ruleLocation } : {}),
          ...(ruleProduct ? { productOrService: ruleProduct } : {}),
        },
        targetMemberIds: [ruleMemberId],
      });
      toast.success('Assignment rule created');
      setIsRuleModalOpen(false);
      setRuleName('');
      await loadData();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to create rule');
    }
  };

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Leads & Assignment Engine"
        subtitle="Capture incoming leads and distribute them via Manual, Round-Robin, or Smart multi-criteria routing."
        rightActions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsRuleModalOpen(true)} leftIcon={<Settings2 className="h-3.5 w-3.5" />}>
              Routing Rule
            </Button>
            <Button size="sm" onClick={() => setIsLeadModalOpen(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
              Add Lead
            </Button>
          </div>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-blue-600" />
            <span>Active Leads ({leads.length})</span>
          </CardTitle>
          <CardDescription>Live ownership, follow-up status, and routing audit history.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-8 text-center text-xs text-zinc-500">Loading leads...</p>
          ) : leads.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              No leads captured yet. Click &ldquo;Add Lead&rdquo; to test auto-assignment and notification workflows.
            </p>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Interest / Location</th>
                    <th className="py-2.5 px-3">Assigned Executive</th>
                    <th className="py-2.5 px-3">Follow-up / Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {leads.map((l: any) => (
                    <tr key={l.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-3 px-3">
                        <p className="font-semibold text-zinc-900 dark:text-white">{l.customerName}</p>
                        <p className="text-[11px] text-zinc-500">{[l.email, l.phone].filter(Boolean).join(' • ')}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-zinc-800 dark:text-zinc-200">{l.productOrService || 'General Enquiry'}</p>
                        <p className="text-[11px] text-zinc-500">{l.location || 'Global'} • {l.preferredLanguage}</p>
                      </td>
                      <td className="py-3 px-3">
                        {l.assignedTo ? (
                          <div>
                            <span className="font-medium text-zinc-900 dark:text-white">
                              {l.assignedTo.user.fullName}
                            </span>
                            <span className="text-[10px] text-zinc-500 block">
                              {l.assignedAt ? new Date(l.assignedAt).toLocaleString() : ''}
                            </span>
                          </div>
                        ) : (
                          <Badge variant="danger" size="sm">Unassigned</Badge>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={l.status}
                          onChange={(e) => handleStatusChange(l.id, e.target.value)}
                          className="h-7 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 text-[11px]"
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="QUALIFIED">QUALIFIED</option>
                          <option value="PROPOSAL_SENT">PROPOSAL_SENT</option>
                          <option value="CONVERTED">CONVERTED</option>
                          <option value="LOST">LOST</option>
                        </select>
                        <span className="text-[10px] text-zinc-500 block mt-0.5">Follow-up: {l.followUpStatus}</span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => setAssigningLead(l)}>
                          {l.assignedTo ? 'Reassign' : 'Assign'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Assignment Rules */}
      {rules.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Active Smart / Round-Robin Rules ({rules.length})</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {rules.map((r: any) => (
              <div key={r.id} className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex justify-between items-center">
                <div>
                  <p className="font-semibold text-zinc-900 dark:text-white">{r.name}</p>
                  <p className="text-[11px] font-mono text-zinc-500">{JSON.stringify(r.conditionsJson)}</p>
                </div>
                <Badge variant="info" size="sm">{r.method}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* New Lead Modal */}
      <Modal isOpen={isLeadModalOpen} onClose={() => setIsLeadModalOpen(false)} title="Create / Capture Lead">
        <form onSubmit={handleCreateLead} className="space-y-4">
          <Input label="Customer Name" required value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Customer Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Customer Phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+919876543210" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Pune, IN" />
            <Input label="Product / Service" value={productOrService} onChange={(e) => setProductOrService(e.target.value)} placeholder="Solar Rooftop 5kW" />
          </div>
          <Input label="Preferred Language" value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value)} />
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
            <input type="checkbox" checked={whatsappOptIn} onChange={(e) => setWhatsappOptIn(e.target.checked)} />
            <span>Customer granted WhatsApp opt-in</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsLeadModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={savingLead}>Save &amp; Auto-Assign</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Lead Modal */}
      <Modal isOpen={!!assigningLead} onClose={() => setAssigningLead(null)} title="Assign Lead">
        <form onSubmit={handleAssignSubmit} className="space-y-4">
          <Select
            label="Assignment Method"
            value={assignMethod}
            onChange={(e) => setAssignMethod(e.target.value as typeof assignMethod)}
            options={[
              { label: 'Manual Selection', value: 'MANUAL' },
              { label: 'Auto Round-Robin', value: 'ROUND_ROBIN' },
              { label: 'Auto Smart Rules', value: 'SMART' },
            ]}
          />
          {assignMethod === 'MANUAL' && (
            <Select
              label="Team Member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              options={members.map((m: any) => ({ label: `${m.fullName} (${m.teamRole})`, value: m.id }))}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssigningLead(null)}>Cancel</Button>
            <Button type="submit">Confirm Assignment</Button>
          </div>
        </form>
      </Modal>

      {/* Smart Rule Modal */}
      <Modal isOpen={isRuleModalOpen} onClose={() => setIsRuleModalOpen(false)} title="Create Smart Assignment Rule">
        <form onSubmit={handleCreateRule} className="space-y-4">
          <Input label="Rule Name" required value={ruleName} onChange={(e) => setRuleName(e.target.value)} placeholder="Pune Solar Leads -> Sales Team" />
          <Select
            label="Routing Method"
            value={ruleMethod}
            onChange={(e) => setRuleMethod(e.target.value as typeof ruleMethod)}
            options={[
              { label: 'Smart Rule Matching', value: 'SMART' },
              { label: 'Round Robin Pool', value: 'ROUND_ROBIN' },
            ]}
          />
          <Input label="Match Location (optional)" value={ruleLocation} onChange={(e) => setRuleLocation(e.target.value)} placeholder="Pune" />
          <Input label="Match Product/Service (optional)" value={ruleProduct} onChange={(e) => setRuleProduct(e.target.value)} placeholder="Solar" />
          <Select
            label="Target Team Member"
            value={ruleMemberId}
            onChange={(e) => setRuleMemberId(e.target.value)}
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            options={members.map((m: any) => ({ label: `${m.fullName} (${m.teamRole})`, value: m.id }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsRuleModalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Rule</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
