import React, { useState, useEffect, useCallback } from 'react';
import { Building2, Users, UserPlus, Check, Mail } from 'lucide-react';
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

  const [orgName, setOrgName] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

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
      toast.success('Organization updated');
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
      toast.success('Member added');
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
      <div className="py-20 text-center text-xs text-zinc-500">
        Loading organization settings...
      </div>
    );
  }

  const isOwnerOrAdmin = organization?.role === 'OWNER' || organization?.role === 'ADMIN';

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
          Workspace Settings
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Manage your organization profile and team access permissions.
        </p>
      </div>

      {/* Organization Details */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
            <CardTitle>Organization Profile</CardTitle>
          </div>
          <CardDescription>
            Workspace slug: <span className="font-mono text-zinc-700 dark:text-zinc-300">{currentOrg?.slug}</span>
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
              label="Contact / Billing Email"
              type="email"
              disabled={!isOwnerOrAdmin}
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
            />

            {isOwnerOrAdmin && (
              <Button type="submit" size="sm" isLoading={isUpdating} leftIcon={<Check className="h-3.5 w-3.5" />}>
                Save changes
              </Button>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Team Members */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-zinc-500 dark:text-zinc-400" />
              <CardTitle>Team Members</CardTitle>
            </div>
            <CardDescription>
              Users with access to this workspace and its registered websites.
            </CardDescription>
          </div>

          {isOwnerOrAdmin && (
            <Button size="sm" onClick={() => setIsInviteOpen(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
              Add member
            </Button>
          )}
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {currentOrg?.members?.map((m: any) => (
              <div key={m.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 flex items-center justify-center font-semibold uppercase shrink-0">
                    {m.user?.fullName?.charAt(0) || 'U'}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-zinc-900 dark:text-white truncate">{m.user?.fullName}</p>
                    <p className="text-zinc-500 dark:text-zinc-400 text-[11px] truncate">{m.user?.email}</p>
                  </div>
                </div>

                <Badge variant={m.role === 'OWNER' ? 'purple' : m.role === 'ADMIN' ? 'info' : 'outline'}>
                  {m.role}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Modal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        title="Add organization member"
        description="Grant an existing user access to this workspace."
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
            label="Role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value)}
            options={[
              { label: 'Member (Read & Scan)', value: 'MEMBER' },
              { label: 'Admin (Manage & Configure)', value: 'ADMIN' },
            ]}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isInviting}>
              Add member
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
