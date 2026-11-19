import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Building,
  Globe,
  Activity,
  Clock,
  ExternalLink,
  Search,
  RotateCw,
  Edit2,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const AdminPortalPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'organizations' | 'websites' | 'scans'>('overview');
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
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingUser, setEditingUser] = useState<any | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingOrg, setEditingOrg] = useState<any | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [editingWebsite, setEditingWebsite] = useState<any | null>(null);

  // Delete confirmation state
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
      const [overviewRes, usersRes, orgsRes, websitesRes, scansRes] = await Promise.all([
        apiClient.get('/api/admin/overview'),
        apiClient.get('/api/admin/users'),
        apiClient.get('/api/admin/organizations'),
        apiClient.get('/api/admin/websites'),
        apiClient.get('/api/admin/scans'),
      ]);

      setOverview(overviewRes.data.data);
      setUsers(usersRes.data.data);
      setOrganizations(orgsRes.data.data);
      setWebsites(websitesRes.data.data);
      setScans(scansRes.data.data);
    } catch {
      toast.error('Failed to load Super Admin portal data.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // User Actions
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
      toast.success('User updated successfully in database.');
      setEditingUser(null);
      loadData();
    } catch {
      toast.error('Failed to update user.');
    } finally {
      setActionLoading(false);
    }
  };

  // Organization Actions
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
      toast.success('Organization updated successfully.');
      setEditingOrg(null);
      loadData();
    } catch {
      toast.error('Failed to update organization.');
    } finally {
      setActionLoading(false);
    }
  };

  // Website Actions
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
      toast.success('Website updated successfully.');
      setEditingWebsite(null);
      loadData();
    } catch {
      toast.error('Failed to update website.');
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Action Executor
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setActionLoading(true);
    try {
      if (deleteTarget.type === 'user') {
        await apiClient.delete(`/api/admin/users/${deleteTarget.id}`);
        toast.success(`User "${deleteTarget.name}" deleted from database.`);
      } else if (deleteTarget.type === 'organization') {
        await apiClient.delete(`/api/admin/organizations/${deleteTarget.id}`);
        toast.success(`Organization "${deleteTarget.name}" and all associated data deleted.`);
      } else if (deleteTarget.type === 'website') {
        await apiClient.delete(`/api/admin/websites/${deleteTarget.id}`);
        toast.success(`Website "${deleteTarget.name}" deleted from database.`);
      } else if (deleteTarget.type === 'scan') {
        await apiClient.delete(`/api/admin/scans/${deleteTarget.id}`);
        toast.success('Scan audit record deleted from database.');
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
        return <Badge variant="info">Scanning...</Badge>;
      case 'ANALYZING':
        return <Badge variant="purple">AI Analyzing</Badge>;
      case 'QUEUED':
        return <Badge variant="warning">Queued</Badge>;
      case 'FAILED':
        return <Badge variant="danger">Failed</Badge>;
      default:
        return <Badge variant="outline">Pending</Badge>;
    }
  };

  return (
    <div className="space-y-8 text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-2xl border border-purple-500/30 bg-purple-950/20 backdrop-blur-md">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-xl bg-purple-600/20 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0 shadow-lg shadow-purple-950/40">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-white">Platform Super Admin Control Panel</h1>
              <Badge variant="purple" size="sm">System Wide Access</Badge>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              Global administration view with direct database CRUD operations for all tenants, users, websites, and scans.
            </p>
          </div>
        </div>

        <Button variant="outline" size="sm" onClick={loadData} isLoading={loading} leftIcon={<RotateCw className="h-3.5 w-3.5" />}>
          Refresh Platform Data
        </Button>
      </div>

      {/* Global Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <Card className="p-4 bg-slate-900/60 text-left">
          <p className="text-[10px] uppercase font-bold text-slate-400">Total Users</p>
          <h3 className="text-2xl font-bold text-white mt-1">{overview?.totalUsers ?? 0}</h3>
        </Card>

        <Card className="p-4 bg-slate-900/60 text-left">
          <p className="text-[10px] uppercase font-bold text-slate-400">Organizations</p>
          <h3 className="text-2xl font-bold text-blue-400 mt-1">{overview?.totalOrganizations ?? 0}</h3>
        </Card>

        <Card className="p-4 bg-slate-900/60 text-left">
          <p className="text-[10px] uppercase font-bold text-slate-400">Websites</p>
          <h3 className="text-2xl font-bold text-indigo-400 mt-1">{overview?.totalWebsites ?? 0}</h3>
        </Card>

        <Card className="p-4 bg-slate-900/60 text-left">
          <p className="text-[10px] uppercase font-bold text-slate-400">Total Scans</p>
          <h3 className="text-2xl font-bold text-white mt-1">{overview?.totalScans ?? 0}</h3>
        </Card>

        <Card className="p-4 bg-slate-900/60 text-left">
          <p className="text-[10px] uppercase font-bold text-emerald-400">Successful Scans</p>
          <h3 className="text-2xl font-bold text-emerald-400 mt-1">{overview?.completedScans ?? 0}</h3>
        </Card>

        <Card className="p-4 bg-slate-900/60 text-left">
          <p className="text-[10px] uppercase font-bold text-rose-400">Failed Scans</p>
          <h3 className="text-2xl font-bold text-rose-400 mt-1">{overview?.failedScans ?? 0}</h3>
        </Card>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-3 overflow-x-auto">
        {[
          { key: 'overview', label: 'Platform Summary', icon: Activity },
          { key: 'users', label: `All Users (${users.length})`, icon: Users },
          { key: 'organizations', label: `Organizations (${organizations.length})`, icon: Building },
          { key: 'websites', label: `All Websites (${websites.length})`, icon: Globe },
          { key: 'scans', label: `Scan Audit Stream (${scans.length})`, icon: Clock },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-purple-600/20 text-purple-300 border border-purple-500/30'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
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
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle>Platform User Accounts</CardTitle>
              <CardDescription>Manage user profiles, permissions, verification, and database records.</CardDescription>
            </div>
            <div className="w-64">
              <Input
                placeholder="Search users..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                leftIcon={<Search className="h-3.5 w-3.5" />}
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">User</th>
                    <th className="py-3 px-4">Account Type</th>
                    <th className="py-3 px-4">Workspaces</th>
                    <th className="py-3 px-4">Verified</th>
                    <th className="py-3 px-4">Joined</th>
                    <th className="py-3 px-4 text-right">Database Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {users
                    .filter((u) => u.email.toLowerCase().includes(searchTerm.toLowerCase()) || u.fullName.toLowerCase().includes(searchTerm.toLowerCase()))
                    .map((u) => (
                      <tr key={u.id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-white">{u.fullName}</p>
                          <p className="text-[11px] text-slate-400">{u.email}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          {u.isSuperAdmin ? (
                            <Badge variant="purple">Super Admin</Badge>
                          ) : (
                            <Badge variant="outline">Normal User</Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-300 font-medium">
                          {u.organizationsCount || 1} Workspace(s)
                        </td>
                        <td className="py-3.5 px-4">
                          {u.isEmailVerified ? (
                            <Badge variant="success">Verified</Badge>
                          ) : (
                            <Badge variant="warning">Unverified</Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-slate-300 hover:text-white"
                              onClick={() => setEditingUser({ ...u })}
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-rose-400 hover:bg-rose-950/30 hover:text-rose-300"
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
            <CardTitle>Tenant Organizations</CardTitle>
            <CardDescription>Partitioned multi-tenant workspaces registered across the platform.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">Organization Name</th>
                    <th className="py-3 px-4">Slug Identifier</th>
                    <th className="py-3 px-4">Owner Account</th>
                    <th className="py-3 px-4">Websites</th>
                    <th className="py-3 px-4">Members</th>
                    <th className="py-3 px-4">Created</th>
                    <th className="py-3 px-4 text-right">Database Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {organizations.map((org) => {
                    const ownerMember = org.members?.find((m: { role: string }) => m.role === 'OWNER');
                    return (
                      <tr key={org.id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-white">{org.name}</td>
                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-400">{org.slug}</td>
                        <td className="py-3.5 px-4 text-slate-300">
                          {ownerMember?.user?.fullName || 'N/A'}{' '}
                          <span className="text-[10px] text-slate-500 block">{ownerMember?.user?.email}</span>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-blue-400">{org._count?.websites ?? 0}</td>
                        <td className="py-3.5 px-4 text-slate-300">{org._count?.members ?? 1}</td>
                        <td className="py-3.5 px-4 text-slate-400">{new Date(org.createdAt).toLocaleDateString()}</td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-slate-300 hover:text-white"
                              onClick={() => setEditingOrg({ ...org })}
                            >
                              <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 px-2 text-rose-400 hover:bg-rose-950/30 hover:text-rose-300"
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
            <CardTitle>All Platform Websites</CardTitle>
            <CardDescription>Manage web properties, change scan statuses, or remove invalid domains.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">Website</th>
                    <th className="py-3 px-4">Tenant Workspace</th>
                    <th className="py-3 px-4">Industry</th>
                    <th className="py-3 px-4">Scan State</th>
                    <th className="py-3 px-4">Configuration</th>
                    <th className="py-3 px-4">Registered Date</th>
                    <th className="py-3 px-4 text-right">Database Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40">
                  {websites.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-white">{w.name}</p>
                        <a
                          href={w.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-slate-400 hover:text-blue-400 inline-flex items-center gap-1 mt-0.5"
                        >
                          <span>{w.domain}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>

                      <td className="py-3.5 px-4 text-slate-300 font-medium">
                        {w.organization?.name || 'N/A'}
                      </td>

                      <td className="py-3.5 px-4 text-slate-300">
                        {w.businessProfile?.industry?.name || 'Pending Detection'}
                      </td>

                      <td className="py-3.5 px-4">{getScanBadge(w.scanStatus)}</td>

                      <td className="py-3.5 px-4">
                        {w.isConfigured ? (
                          <Badge variant="success">Finalized</Badge>
                        ) : (
                          <Badge variant="outline">Draft</Badge>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-400">
                        {new Date(w.createdAt).toLocaleDateString()}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-slate-300 hover:text-white"
                            onClick={() => setEditingWebsite({ ...w })}
                          >
                            <Edit2 className="h-3.5 w-3.5 mr-1" /> Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-rose-400 hover:bg-rose-950/30 hover:text-rose-300"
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

      {/* TAB: SCANS AUDIT STREAM */}
      {activeTab === 'scans' && (
        <Card>
          <CardHeader>
            <CardTitle>Global Crawl Audit Stream</CardTitle>
            <CardDescription>Chronological log of crawler activities across all domains. You can purge invalid scan records.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {scans.map((s) => (
                <div key={s.id} className="p-3.5 rounded-xl border border-slate-800 bg-slate-900/40 flex items-center justify-between text-xs hover:border-slate-700 transition-colors">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {getScanBadge(s.status)}
                      <span className="font-semibold text-white">{s.website?.domain || 'Website'}</span>
                      <span className="text-[11px] text-slate-500">
                        ({s.website?.organization?.name || 'Workspace'})
                      </span>
                    </div>
                    {s.title && <p className="text-[11px] text-slate-400">Title: {s.title}</p>}
                    {s.errorMessage && <p className="text-[11px] text-rose-400 font-mono">Error: {s.errorMessage}</p>}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right text-slate-400">
                      <p className="font-semibold text-white">{s.pagesCrawled || 1} page(s)</p>
                      <p className="text-[10px] text-slate-500">{new Date(s.createdAt).toLocaleTimeString()}</p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 px-2 text-rose-400 hover:bg-rose-950/30 hover:text-rose-300"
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
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Recent Registered Websites</CardTitle>
              <CardDescription>Latest domains onboarded across all user accounts.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-slate-800">
                {websites.slice(0, 5).map((w) => (
                  <div key={w.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white">{w.name}</p>
                      <p className="text-[11px] text-slate-400">{w.domain} • {w.organization?.name}</p>
                    </div>
                    <div>{getScanBadge(w.scanStatus)}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Platform Tenant Workspaces</CardTitle>
              <CardDescription>Recently created multi-tenant enterprise accounts.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="divide-y divide-slate-800">
                {organizations.slice(0, 5).map((o) => (
                  <div key={o.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-white">{o.name}</p>
                      <p className="text-[11px] text-slate-400">{o.billingEmail || o.slug}</p>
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
        title="Edit User Account"
        description="Modify user profile and permissions directly in the database."
      >
        {editingUser && (
          <form onSubmit={handleSaveUser} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Full Name</label>
              <Input
                value={editingUser.fullName}
                onChange={(e) => setEditingUser({ ...editingUser, fullName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Email Address</label>
              <Input
                type="email"
                value={editingUser.email}
                onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })}
                required
              />
            </div>
            <div className="flex items-center gap-6 pt-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(editingUser.isEmailVerified)}
                  onChange={(e) => setEditingUser({ ...editingUser, isEmailVerified: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-900 text-blue-600 focus:ring-0"
                />
                Email Verified
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs text-purple-300 font-semibold">
                <input
                  type="checkbox"
                  checked={Boolean(editingUser.isSuperAdmin)}
                  onChange={(e) => setEditingUser({ ...editingUser, isSuperAdmin: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-900 text-purple-600 focus:ring-0"
                />
                Platform Super Admin
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
              <Button type="button" variant="outline" onClick={() => setEditingUser(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={actionLoading}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* EDIT ORGANIZATION MODAL */}
      <Modal
        isOpen={Boolean(editingOrg)}
        onClose={() => setEditingOrg(null)}
        title="Edit Workspace Organization"
        description="Update tenant organization name, slug, and billing info."
      >
        {editingOrg && (
          <form onSubmit={handleSaveOrg} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Organization Name</label>
              <Input
                value={editingOrg.name}
                onChange={(e) => setEditingOrg({ ...editingOrg, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Slug Identifier</label>
              <Input
                value={editingOrg.slug}
                onChange={(e) => setEditingOrg({ ...editingOrg, slug: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Billing / Contact Email</label>
              <Input
                type="email"
                value={editingOrg.billingEmail || ''}
                onChange={(e) => setEditingOrg({ ...editingOrg, billingEmail: e.target.value })}
                placeholder="optional@domain.com"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
              <Button type="button" variant="outline" onClick={() => setEditingOrg(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={actionLoading}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* EDIT WEBSITE MODAL */}
      <Modal
        isOpen={Boolean(editingWebsite)}
        onClose={() => setEditingWebsite(null)}
        title="Edit Website Record"
        description="Update website URL, domain, or scan status."
      >
        {editingWebsite && (
          <form onSubmit={handleSaveWebsite} className="space-y-4 pt-2">
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Website Name</label>
              <Input
                value={editingWebsite.name}
                onChange={(e) => setEditingWebsite({ ...editingWebsite, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Domain</label>
              <Input
                value={editingWebsite.domain}
                onChange={(e) => setEditingWebsite({ ...editingWebsite, domain: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Full URL</label>
              <Input
                type="url"
                value={editingWebsite.url}
                onChange={(e) => setEditingWebsite({ ...editingWebsite, url: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">Scan Status</label>
              <select
                value={editingWebsite.scanStatus}
                onChange={(e) => setEditingWebsite({ ...editingWebsite, scanStatus: e.target.value })}
                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              >
                <option value="PENDING">PENDING</option>
                <option value="QUEUED">QUEUED</option>
                <option value="SCANNING">SCANNING</option>
                <option value="ANALYZING">ANALYZING</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-slate-800">
              <Button type="button" variant="outline" onClick={() => setEditingWebsite(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={actionLoading}>
                Save Changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* CONFIRM DELETE MODAL */}
      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Confirm Database Deletion"
        description="This action is permanent and will delete the record directly from PostgreSQL."
        maxWidth="sm"
      >
        {deleteTarget && (
          <div className="space-y-4 pt-2">
            <div className="p-3 bg-rose-950/30 border border-rose-500/30 rounded-xl flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0" />
              <p className="text-xs text-rose-200">
                Are you sure you want to permanently delete{' '}
                <strong className="text-white underline">{deleteTarget.name}</strong> from the database?
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmDelete} isLoading={actionLoading}>
                Delete Permanently
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
