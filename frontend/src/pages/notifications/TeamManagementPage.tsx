import React, { useState, useEffect, useCallback } from 'react';
import { UserPlus, Users, Activity } from 'lucide-react';
import { notificationsApi } from './notificationsApi';
import { NotificationHeaderNav } from './NotificationHeaderNav';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const TeamManagementPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [members, setMembers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [activity, setActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [department, setDepartment] = useState('Sales');
  const [designation, setDesignation] = useState('Sales Executive');
  const [teamRole, setTeamRole] = useState('SALES_EXECUTIVE');
  const [languages, setLanguages] = useState('English, Hindi, Marathi');
  const [maxActiveLeads, setMaxActiveLeads] = useState(25);
  const [saving, setSaving] = useState(false);

  const toast = useToast();

  const loadTeam = useCallback(async () => {
    setLoading(true);
    try {
      const [mRes, aRes] = await Promise.allSettled([
        notificationsApi.listTeamMembers(),
        notificationsApi.getTeamActivity(),
      ]);
      if (mRes.status === 'fulfilled') setMembers(mRes.value.data.data || []);
      if (aRes.status === 'fulfilled') setActivity(aRes.value.data.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTeam();
  }, [loadTeam]);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await notificationsApi.addTeamMember({
        fullName,
        email,
        phoneNumber,
        department,
        designation,
        teamRole,
        languages: languages.split(',').map((s) => s.trim()).filter(Boolean),
        maxActiveLeads: Number(maxActiveLeads),
      });
      toast.success('Team member added to workspace');
      setIsAddOpen(false);
      setFullName('');
      setEmail('');
      setPhoneNumber('');
      await loadTeam();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to add team member');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (memberId: string, nextActive: boolean) => {
    try {
      await notificationsApi.updateTeamMember(memberId, { isActive: nextActive });
      toast.success(`Member ${nextActive ? 'activated' : 'deactivated'}`);
      await loadTeam();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Unable to update member status');
    }
  };

  return (
    <div className="space-y-6 text-left">
      <NotificationHeaderNav
        title="Team Management & RBAC"
        subtitle="Manage sales managers, executives, marketing & support staff with workload capacities and permissions."
        rightActions={
          <Button size="sm" onClick={() => setIsAddOpen(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
            Add Team Member
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-blue-600" />
              <span>Workspace Team ({members.length})</span>
            </CardTitle>
            <CardDescription>Active team members eligible for lead routing &amp; internal notifications.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="py-8 text-center text-xs text-zinc-500">Loading team...</p>
            ) : (
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500">
                      <th className="py-2.5 px-3">Member</th>
                      <th className="py-2.5 px-3">Team Role &amp; Dept</th>
                      <th className="py-2.5 px-3">Languages</th>
                      <th className="py-2.5 px-3 text-center">Workload</th>
                      <th className="py-2.5 px-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {members.map((m: any) => (
                      <tr key={m.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3 px-3">
                          <p className="font-semibold text-zinc-900 dark:text-white">{m.fullName}</p>
                          <p className="text-[11px] text-zinc-500">{m.email}</p>
                          {m.phoneNumber && <p className="text-[11px] font-mono text-zinc-400">{m.phoneNumber}</p>}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant="info" size="sm">{m.teamRole}</Badge>
                          <p className="text-[11px] text-zinc-500 mt-1">
                            {[m.department, m.designation].filter(Boolean).join(' • ') || m.baseRole}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-zinc-600 dark:text-zinc-400">
                          {(m.languages || []).join(', ')}
                        </td>
                        <td className="py-3 px-3 text-center font-mono tabular-nums">
                          {m.activeLeadsCount} / {m.maxActiveLeads}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Button
                            size="sm"
                            variant={m.isActive ? 'outline' : 'secondary'}
                            onClick={() => handleToggleActive(m.id, !m.isActive)}
                          >
                            {m.isActive ? 'Active' : 'Inactive'}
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-zinc-500" />
              <span>Team Activity History</span>
            </CardTitle>
            <CardDescription>Recent lead assignments and follow-up actions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-[420px] overflow-y-auto text-xs">
            {activity.length > 0 ? (
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              activity.map((act: any) => (
                <div key={act.id} className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                  <div className="flex justify-between gap-2 mb-1">
                    <Badge variant="outline" size="sm">{act.activityType}</Badge>
                    <span className="text-[10px] text-zinc-500">{new Date(act.createdAt).toLocaleString()}</span>
                  </div>
                  <p className="text-zinc-800 dark:text-zinc-200">{act.summary}</p>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-zinc-500">No team activity recorded yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add Team Member">
        <form onSubmit={handleAddMember} className="space-y-4">
          <Input label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <Input label="Work Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input label="Phone Number (for SMS / WhatsApp alerts)" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="+919876543210" />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Role"
              value={teamRole}
              onChange={(e) => setTeamRole(e.target.value)}
              options={[
                { label: 'Business Owner', value: 'BUSINESS_OWNER' },
                { label: 'Admin', value: 'ADMIN' },
                { label: 'Sales Manager', value: 'SALES_MANAGER' },
                { label: 'Sales Executive', value: 'SALES_EXECUTIVE' },
                { label: 'Marketing Manager', value: 'MARKETING_MANAGER' },
                { label: 'Support Executive', value: 'SUPPORT_EXECUTIVE' },
              ]}
            />
            <Input label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} />
            <Input label="Max Concurrent Leads" type="number" min={1} value={maxActiveLeads} onChange={(e) => setMaxActiveLeads(Number(e.target.value))} />
          </div>
          <Input label="Preferred Languages (comma-separated)" value={languages} onChange={(e) => setLanguages(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Add Member</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
