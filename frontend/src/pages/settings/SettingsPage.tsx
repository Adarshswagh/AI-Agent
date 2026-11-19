import React, { useState, useEffect, useCallback } from 'react';
import { Building, Users, UserPlus, Check, Mail } from 'lucide-react';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuthStore } from '../../store/useAuthStore';
import { useToast } from '../../components/ui/Toast';

export const SettingsPage: React.FC = () => {
  const { organization, loadOrganizations } = useAuthStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [currentOrg, setCurrentOrg] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Edit org form
  const [orgName, setOrgName] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Invite member modal
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [isInviting, setIsInviting] = useState(false);

  const toast = useToast();

  const loadOrgDetails = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/organizations/current');
      setCurrentOrg(res.data.data.organization);
      setOrgName(res.data.data.organization.name || '');
      setBillingEmail(res.data.data.organization.billingEmail || '');
    } catch {
      toast.error('Failed to load organization settings.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadOrgDetails();
  }, [loadOrgDetails]);

  const handleUpdateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await apiClient.patch('/api/organizations/current', {
        name: orgName,
        billingEmail,
      });
      toast.success('Organization updated successfully.');
      await loadOrganizations();
      await loadOrgDetails();
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      toast.error((err as any).response?.data?.error?.message || 'Failed to update organization.');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsInviting(true);
    try {
      await apiClient.post('/api/organizations/current/members', {
        email: inviteEmail,
        role: inviteRole,
      });
      toast.success('Member added to organization successfully!');
      setIsInviteOpen(false);
      setInviteEmail('');
      loadOrgDetails();
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      toast.error((err as any).response?.data?.error?.message || 'Failed to add member.');
    } finally {
      setIsInviting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-xs text-slate-400">
        Loading organization settings...
      </div>
    );
  }

  const isOwnerOrAdmin = organization?.role === 'OWNER' || organization?.role === 'ADMIN';

  return (
    <div className="max-w-4xl mx-auto space-y-8 text-left">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Organization & Workspace Settings</h1>
        <p className="text-xs text-slate-400 mt-1">
          Manage your multi-tenant workspace credentials, team permissions, and enterprise profile.
        </p>
      </div>

      {/* Organization Details Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2.5">
            <Building className="h-5 w-5 text-blue-400" />
            <CardTitle>Workspace Profile</CardTitle>
          </div>
          <CardDescription>
            Tenant identifier: <span className="font-mono text-slate-300">{currentOrg?.slug}</span>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleUpdateOrg} className="space-y-4 max-w-lg">
            <Input
              label="Organization Name"
              required
              disabled={!isOwnerOrAdmin}
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
            />

            <Input
              label="Billing / Notification Email"
              type="email"
              disabled={!isOwnerOrAdmin}
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
            />

            {isOwnerOrAdmin && (
              <Button type="submit" size="sm" isLoading={isUpdating} leftIcon={<Check className="h-3.5 w-3.5" />}>
                Save Workspace Changes
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Team Members Card */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <Users className="h-5 w-5 text-indigo-400" />
              <CardTitle>Team & Role Access Control</CardTitle>
            </div>
            <CardDescription>
              Users authorized to access this tenant workspace and registered websites.
            </CardDescription>
          </div>

          {isOwnerOrAdmin && (
            <Button size="sm" onClick={() => setIsInviteOpen(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
              Add Member
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-800/60">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {currentOrg?.members?.map((m: any) => (
              <div key={m.id} className="py-3 flex items-center justify-between text-xs">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold uppercase">
                    {m.user?.fullName?.charAt(0) || 'U'}
                  </div>
                  <div>
                    <p className="font-semibold text-white">{m.user?.fullName}</p>
                    <p className="text-slate-400 text-[11px]">{m.user?.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant={m.role === 'OWNER' ? 'purple' : m.role === 'ADMIN' ? 'info' : 'outline'}>
                    {m.role}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Add Member Modal */}
      <Modal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        title="Add Organization Member"
        description="Authorize an existing user to access this tenant workspace."
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <Input
            label="User Email Address"
            type="email"
            placeholder="colleague@company.com"
            required
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
          />

          <Select
            label="Organization Role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            options={[
              { label: 'Member (Read & Scan)', value: 'MEMBER' },
              { label: 'Admin (Full Config & Manage)', value: 'ADMIN' },
            ]}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isInviting}>
              Grant Access
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
