import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Building2,
  Globe,
  Activity,
  Clock,
  ExternalLink,
  Search,
  RotateCw,
  Edit2,
  Trash2,
  AlertTriangle,
  PlugZap,
} from 'lucide-react';
import apiClient from '../../services/api';
import { notificationsApi } from '../notifications/notificationsApi';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const AdminPortalPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'organizations' | 'websites' | 'scans' | 'providers'>('overview');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [overview, setOverview] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [users, setUsers] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [organizations, setOrganizations] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [websites, setWebsites] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [scans, setScans] = useState<any[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [sharedProviders, setSharedProviders] = useState<any[]>([]);
  const [spChannel, setSpChannel] = useState('EMAIL');
  const [spProvider, setSpProvider] = useState('SMTP');
  const [spDisplay, setSpDisplay] = useState('Platform Shared Email');
  const [spQuota, setSpQuota] = useState(1000);
  const [spSenderEmail, setSpSenderEmail] = useState('');
  const [spSecretKey, setSpSecretKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingUser, setEditingUser] = useState<any | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingOrg, setEditingOrg] = useState<any | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingWebsite, setEditingWebsite] = useState<any | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'user' | 'organization' | 'website' | 'scan';
    id: string;
    name: string;
  } | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const toast = useToast();

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [overviewRes, usersRes, orgsRes, websitesRes, scansRes, sharedRes] = await Promise.allSettled([
        apiClient.get('/api/admin/overview'),
        apiClient.get('/api/admin/users'),
        apiClient.get('/api/admin/organizations'),
        apiClient.get('/api/admin/websites'),
        apiClient.get('/api/admin/scans'),
        notificationsApi.listAdminSharedProviders(),
      ]);

      if (overviewRes.status === 'fulfilled') setOverview(overviewRes.value.data.data);
      if (usersRes.status === 'fulfilled') setUsers(usersRes.value.data.data);
      if (orgsRes.status === 'fulfilled') setOrganizations(orgsRes.value.data.data);
      if (websitesRes.status === 'fulfilled') setWebsites(websitesRes.value.data.data);
      if (scansRes.status === 'fulfilled') setScans(scansRes.value.data.data);
      if (sharedRes.status === 'fulfilled') setSharedProviders(sharedRes.value.data.data || []);
    } catch {
      toast.error('Failed to load Admin portal data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setActionLoading(true);
    try {
      await apiClient.put(`/api/admin/users/${editingUser.id}`, {
        fullName: editingUser.fullName,
        email: editingUser.email,
        isEmailVerified: Boolean(editingUser.isEmailVerified),
        isSuperAdmin: Boolean(editingUser.isSuperAdmin),
      });
      toast.success('User updated');
      setEditingUser(null);
      loadData();
    } catch {
      toast.error('Failed to update user.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrg) return;
    setActionLoading(true);
    try {
      await apiClient.put(`/api/admin/organizations/${editingOrg.id}`, {
        name: editingOrg.name,
        slug: editingOrg.slug,
        billingEmail: editingOrg.billingEmail || undefined,
      });
      toast.success('Organization updated');
      setEditingOrg(null);
      loadData();
    } catch {
      toast.error('Failed to update organization.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWebsite) return;
    setActionLoading(true);
    try {
      await apiClient.put(`/api/admin/websites/${editingWebsite.id}`, {
        name: editingWebsite.name,
        url: editingWebsite.url,
        domain: editingWebsite.domain,
        scanStatus: editingWebsite.scanStatus,
      });
      toast.success('Website updated');
      setEditingWebsite(null);
      loadData();
    } catch {
      toast.error('Failed to update website.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      if (deleteTarget.type === 'user') {
        await apiClient.delete(`/api/admin/users/${deleteTarget.id}`);
        toast.success(`User "${deleteTarget.name}" deleted`);
      } else if (deleteTarget.type === 'organization') {
        await apiClient.delete(`/api/admin/organizations/${deleteTarget.id}`);
        toast.success(`Organization "${deleteTarget.name}" deleted`);
      } else if (deleteTarget.type === 'website') {
        await apiClient.delete(`/api/admin/websites/${deleteTarget.id}`);
        toast.success(`Website "${deleteTarget.name}" deleted`);
      } else if (deleteTarget.type === 'scan') {
        await apiClient.delete(`/api/admin/scans/${deleteTarget.id}`);
        toast.success('Scan record deleted');
      }
      setDeleteTarget(null);
      loadData();
    } catch (err: unknown) {
      const errorMsg = (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
      toast.error(errorMsg || 'Failed to delete record.');
    } finally {
      setActionLoading(false);
    }
  };

  const getScanBadge = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return <Badge variant="success">Completed</Badge>;
      case 'SCANNING':
        return <Badge variant="info">Scanning</Badge>;
      case 'ANALYZING':
        return <Badge variant="purple">Analyzing</Badge>;
      case 'QUEUED':
        return <Badge variant="warning">Queued</Badge>;
      case 'FAILED':
        return <Badge variant="danger">Failed</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="h-10 w-10 rounded-lg bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/20 text-violet-600 dark:text-violet-400 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold text-zinc-900 dark:text-white">Platform Admin</h1>
              <Badge variant="purple" size="sm">System-wide</Badge>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Manage all registered users, organizations, websites, and scan audits.
            </p>
          </div>
        </div>

        <Button variant="outline" size="sm" onClick={loadData} isLoading={loading} leftIcon={<RotateCw className="h-3.5 w-3.5" />}>
          Refresh
        </Button>
      </Card>

      {/* Global Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Users</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">{overview?.totalUsers ?? 0}</h3>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Organizations</p>
          <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">{overview?.totalOrganizations ?? 0}</h3>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Websites</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">{overview?.totalWebsites ?? 0}</h3>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Scans</p>
          <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">{overview?.totalScans ?? 0}</h3>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">Completed Scans</p>
          <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">{overview?.completedScans ?? 0}</h3>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">Failed Scans</p>
          <h3 className="text-2xl font-semibold text-rose-600 dark:text-rose-400 mt-1 tabular-nums">{overview?.failedScans ?? 0}</h3>
        </Card>
      </div>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-200 dark:border-zinc-800 pb-2 overflow-x-auto no-scrollbar">
        {[
          { key: 'overview', label: 'Summary', icon: Activity },
          { key: 'users', label: `Users (${users.length})`, icon: Users },
          { key: 'organizations', label: `Organizations (${organizations.length})`, icon: Building2 },
          { key: 'websites', label: `Websites (${websites.length})`, icon: Globe },
          { key: 'scans', label: `Scan Audits (${scans.length})`, icon: Clock },
          { key: 'providers', label: `Shared Providers (${sharedProviders.length})`, icon: PlugZap },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB: USERS */}
      {activeTab === 'users' && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>User Accounts</CardTitle>
              <CardDescription>Manage registered users and permissions.</CardDescription>
            </div>
            <div className="w-full sm:w-64">
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                leftIcon={<Search className="h-3.5 w-3.5" />}
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[680px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Workspaces</th>
                    <th className="py-3 px-4">Verified</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {users
                    .filter((u) => u.email.toLowerCase().includes(searchTerm.toLowerCase()) || u.fullName.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((u) => (
                      <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="py-3 px-4">
                          <p className="font-medium text-zinc-900 dark:text-white">{u.fullName}</p>
                          <p className="text-[11px] text-zinc-500">{u.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          {u.isSuperAdmin ? (
                            <Badge variant="purple">Super Admin</Badge>
                          ) : (
                            <Badge variant="outline">User</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 font-medium tabular-nums">
                          {u.organizationsCount || 1}
                        </td>
                        <td className="py-3 px-4">
                          {u.isEmailVerified ? (
                            <Badge variant="success">Verified</Badge>
                          ) : (
                            <Badge variant="warning">Unverified</Badge>
                          )}
                        </td>
                        <td className="py-3 px-4 text-zinc-500 tabular-nums">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingUser({ ...u })}
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              onClick={() => setDeleteTarget({ type: 'user', id: u.id, name: u.fullName })}
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: ORGANIZATIONS */}
      {activeTab === 'organizations' && (
        <Card>
          <CardHeader>
            <CardTitle>Organizations</CardTitle>
            <CardDescription>Multi-tenant workspaces across the platform.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[700px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">Organization</th>
                    <th className="py-3 px-4">Slug</th>
                    <th className="py-3 px-4">Owner</th>
                    <th className="py-3 px-4">Websites</th>
                    <th className="py-3 px-4">Members</th>
                    <th className="py-3 px-4">Created</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {organizations.map((org) => {
                    const ownerMember = org.members?.find((m: { role: string }) => m.role === 'OWNER');
                    return (
                      <tr key={org.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="py-3 px-4 font-medium text-zinc-900 dark:text-white">{org.name}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-zinc-500">{org.slug}</td>
                        <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                          {ownerMember?.user?.fullName || 'N/A'}
                          <span className="text-[11px] text-zinc-500 block">{ownerMember?.user?.email}</span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-blue-600 dark:text-blue-400 tabular-nums">{org._count?.websites ?? 0}</td>
                        <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 tabular-nums">{org._count?.members ?? 1}</td>
                        <td className="py-3 px-4 text-zinc-500 tabular-nums">{new Date(org.createdAt).toLocaleDateString()}</td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setEditingOrg({ ...org })}
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                              onClick={() => setDeleteTarget({ type: 'organization', id: org.id, name: org.name })}
                            >
                              <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: WEBSITES */}
      {activeTab === 'websites' && (
        <Card>
          <CardHeader>
            <CardTitle>All Websites</CardTitle>
            <CardDescription>Manage registered domains across all tenant workspaces.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[740px] text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">Website</th>
                    <th className="py-3 px-4">Organization</th>
                    <th className="py-3 px-4">Industry</th>
                    <th className="py-3 px-4">Scan Status</th>
                    <th className="py-3 px-4">Configuration</th>
                    <th className="py-3 px-4">Added</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {websites.map((w) => (
                    <tr key={w.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-medium text-zinc-900 dark:text-white">{w.name}</p>
                        <a
                          href={w.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-zinc-500 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1 mt-0.5"
                        >
                          <span>{w.domain}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>

                      <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300 font-medium">
                        {w.organization?.name || 'N/A'}
                      </td>

                      <td className="py-3 px-4 text-zinc-700 dark:text-zinc-300">
                        {w.businessProfile?.industry?.name || 'Pending'}
                      </td>

                      <td className="py-3 px-4">{getScanBadge(w.scanStatus)}</td>

                      <td className="py-3 px-4">
                        {w.isConfigured ? (
                          <Badge variant="success">Finalized</Badge>
                        ) : (
                          <Badge variant="outline">Draft</Badge>
                        )}
                      </td>

                      <td className="py-3 px-4 text-zinc-500 tabular-nums">
                        {new Date(w.createdAt).toLocaleDateString()}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingWebsite({ ...w })}
                          >
                            <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                            onClick={() => setDeleteTarget({ type: 'website', id: w.id, name: w.name })}
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: SCANS */}
      {activeTab === 'scans' && (
        <Card>
          <CardHeader>
            <CardTitle>Scan Audit Log</CardTitle>
            <CardDescription>History of website crawl jobs across all workspaces.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              {scans.map((s) => (
                <div key={s.id} className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {getScanBadge(s.status)}
                      <span className="font-medium text-zinc-900 dark:text-white">{s.website?.domain || 'Website'}</span>
                      <span className="text-[11px] text-zinc-500">
                        ({s.website?.organization?.name || 'Workspace'})
                      </span>
                    </div>
                    {s.title && <p className="text-[11px] text-zinc-500 truncate">Title: {s.title}</p>}
                    {s.errorMessage && <p className="text-[11px] text-rose-600 dark:text-rose-400 font-mono">Error: {s.errorMessage}</p>}
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="sm:text-right text-zinc-500">
                      <p className="font-medium text-zinc-900 dark:text-white tabular-nums">{s.pagesCrawled || 1} page(s)</p>
                      <p className="text-[11px]">{new Date(s.createdAt).toLocaleTimeString()}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                      onClick={() => setDeleteTarget({ type: 'scan', id: s.id, name: `Scan for ${s.website?.domain || 'website'}` })}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB: OVERVIEW */}
      {activeTab === 'providers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Configure Model B Shared Provider</CardTitle>
              <CardDescription>Allow tenant businesses to opt into shared platform credentials with daily limits.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await notificationsApi.saveAdminSharedProvider({
                      channel: spChannel,
                      providerName: spProvider,
                      displayName: spDisplay,
                      dailyQuotaLimit: Number(spQuota),
                      senderConfig: spChannel === 'EMAIL' ? { senderEmail: spSenderEmail } : { senderId: spSenderEmail },
                      credentials: { apiKey: spSecretKey },
                      isActive: true,
                    });
                    toast.success('Shared provider saved & encrypted');
                    setSpSecretKey('');
                    loadData();
                  } catch {
                    toast.error('Failed to save shared provider');
                  }
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block mb-1 font-medium text-zinc-700 dark:text-zinc-300">Channel</label>
                    <select value={spChannel} onChange={(e) => setSpChannel(e.target.value)} className="w-full h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5">
                      <option value="EMAIL">EMAIL</option>
                      <option value="WHATSAPP">WHATSAPP</option>
                      <option value="SMS">SMS</option>
                      <option value="PUSH">PUSH</option>
                    </select>
                  </div>
                  <Input label="Provider Name" value={spProvider} onChange={(e) => setSpProvider(e.target.value)} required />
                </div>
                <Input label="Display Label" value={spDisplay} onChange={(e) => setSpDisplay(e.target.value)} required />
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Sender Email / ID" value={spSenderEmail} onChange={(e) => setSpSenderEmail(e.target.value)} placeholder="noreply@webpilot.ai" />
                  <Input label="Daily Quota Limit" type="number" min={1} value={spQuota} onChange={(e) => setSpQuota(Number(e.target.value))} />
                </div>
                <Input label="API Key / Access Token / Password" type="password" value={spSecretKey} onChange={(e) => setSpSecretKey(e.target.value)} required />
                <Button type="submit">Save Shared Provider</Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Active Shared Providers</CardTitle>
              <CardDescription>Encrypted credentials currently available for Model B tenants.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {sharedProviders.length > 0 ? sharedProviders.map((sp) => (
                <div key={sp.id} className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="info" size="sm">{sp.channel}</Badge>
                      <span className="font-semibold text-zinc-900 dark:text-white">{sp.displayName}</span>
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500 mt-1">
                      {sp.providerName} • Daily limit: {sp.dailyQuotaLimit}
                    </p>
                  </div>
                  <Badge variant={sp.isActive ? 'success' : 'warning'} size="sm">
                    {sp.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>
              )) : (
                <p className="text-zinc-500 py-6 text-center">No Model B shared providers configured yet.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Websites</CardTitle>
              <CardDescription>Latest domains added across workspaces.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {websites.slice(0, 5).map((w) => (
                  <div key={w.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 dark:text-white truncate">{w.name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{w.domain} • {w.organization?.name}</p>
                    </div>
                    <div className="shrink-0">{getScanBadge(w.scanStatus)}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Workspaces</CardTitle>
              <CardDescription>Recently created tenant organizations.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {organizations.slice(0, 5).map((o) => (
                  <div key={o.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-zinc-900 dark:text-white truncate">{o.name}</p>
                      <p className="text-[11px] text-zinc-500 truncate">{o.billingEmail || o.slug}</p>
                    </div>
                    <Badge variant="outline">{o._count?.websites ?? 0} websites</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* EDIT USER MODAL */}
      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Edit user account"
        description="Update user details and system role."
      >
        {editingUser && (
          <form onSubmit={handleSaveUser} className="space-y-4 pt-1">
            <Input
              label="Full Name"
              value={editingUser.fullName}
              onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
              required
            />
            <Input
              label="Email Address"
              type="email"
              value={editingUser.email}
              onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
              required
            />
            <div className="flex flex-wrap items-center gap-5 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={Boolean(editingUser.isEmailVerified)}
                  onChange={(e) => setEditingUser({ ...editingUser, isEmailVerified: e.target.checked })}
                  className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-blue-600 focus:ring-0"
                />
                Email Verified
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-violet-700 dark:text-violet-300 font-medium">
                <input
                  type="checkbox"
                  checked={Boolean(editingUser.isSuperAdmin)}
                  onChange={(e) => setEditingUser({ ...editingUser, isSuperAdmin: e.target.checked })}
                  className="rounded border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-violet-600 focus:ring-0"
                />
                Platform Admin
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={actionLoading}>
                Save changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* EDIT ORGANIZATION MODAL */}
      <Modal
        isOpen={Boolean(editingOrg)}
        onClose={() => setEditingOrg(null)}
        title="Edit organization"
        description="Update organization name, slug, and contact email."
      >
        {editingOrg && (
          <form onSubmit={handleSaveOrg} className="space-y-4 pt-1">
            <Input
              label="Organization Name"
              value={editingOrg.name}
              onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
              required
            />
            <Input
              label="Slug"
              value={editingOrg.slug}
              onChange={(e) => setEditingOrg({ ...editingOrg, slug: e.target.value })}
              required
            />
            <Input
              label="Billing Email"
              type="email"
              value={editingOrg.billingEmail || ''}
              onChange={(e) => setEditingOrg({ ...editingOrg, billingEmail: e.target.value })}
              placeholder="optional@domain.com"
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <Button type="button" variant="outline" onClick={() => setEditingOrg(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={actionLoading}>
                Save changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* EDIT WEBSITE MODAL */}
      <Modal
        isOpen={Boolean(editingWebsite)}
        onClose={() => setEditingWebsite(null)}
        title="Edit website"
        description="Update website metadata or scan status."
      >
        {editingWebsite && (
          <form onSubmit={handleSaveWebsite} className="space-y-4 pt-1">
            <Input
              label="Website Name"
              value={editingWebsite.name}
              onChange={(e) => setEditingWebsite({ ...editingWebsite, name: e.target.value })}
              required
            />
            <Input
              label="Domain"
              value={editingWebsite.domain}
              onChange={(e) => setEditingWebsite({ ...editingWebsite, domain: e.target.value })}
              required
            />
            <Input
              label="URL"
              type="url"
              value={editingWebsite.url}
              onChange={(e) => setEditingWebsite({ ...editingWebsite, url: e.target.value })}
              required
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">Scan Status</label>
              <select
                value={editingWebsite.scanStatus}
                onChange={(e) => setEditingWebsite({ ...editingWebsite, scanStatus: e.target.value })}
                className="h-9 w-full bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-md px-3 text-xs text-zinc-900 dark:text-white"
              >
                <option value="PENDING">PENDING</option>
                <option value="QUEUED">QUEUED</option>
                <option value="SCANNING">SCANNING</option>
                <option value="ANALYZING">ANALYZING</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
              <Button type="button" variant="outline" onClick={() => setEditingWebsite(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={actionLoading}>
                Save changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* CONFIRM DELETE MODAL */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm deletion"
        description="This action permanently removes the record from PostgreSQL."
        maxWidth="sm"
      >
        {deleteTarget && (
          <div className="space-y-4 pt-1">
            <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 rounded-lg flex items-center gap-3">
              <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <p className="text-xs text-rose-700 dark:text-rose-200">
                Permanently delete <strong className="font-semibold">{deleteTarget.name}</strong>?
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete} isLoading={actionLoading}>
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
