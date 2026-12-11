import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Globe,
  CheckCircle2,
  Clock,
  Briefcase,
  Plus,
  Search,
  ExternalLink,
  RotateCw,
  ChevronRight,
  Filter,
} from 'lucide-react';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';
import { useWebsiteStore } from '../../store/useWebsiteStore';

interface DashboardStats {
  totalWebsites: number;
  completedScans: number;
  pendingScans: number;
  failedScans: number;
  configuredBusinesses: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  recentWebsites: any[];
}

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [websites, setWebsites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const toast = useToast();
  const navigate = useNavigate();
  const { websites: globalWebsites, selectedWebsiteId, selectWebsite } = useWebsiteStore();
  const activeWebsite = globalWebsites.find((w) => w.id === selectedWebsiteId);

  const loadData = useCallback(async () => {
    try {
      const [statsRes, listRes] = await Promise.all([
        apiClient.get('/api/websites/stats'),
        apiClient.get('/api/websites', {
          params: {
            search: search || undefined,
            scanStatus: statusFilter || undefined,
            limit: 10,
          },
        }),
      ]);
      setStats(statsRes.data.data);
      setWebsites(listRes.data.data);
    } catch {
      toast.error('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTriggerScan = async (websiteId: string) => {
    try {
      await apiClient.post(`/api/scanner/${websiteId}/scan`);
      toast.success('Website scan initiated');
      loadData();
    } catch {
      toast.error('Failed to trigger scan.');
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Workspace Overview
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Monitor registered websites, scan pipelines, and business configurations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} leftIcon={<RotateCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate('/websites/new')} leftIcon={<Plus className="h-3.5 w-3.5" />}>
            Add Website
          </Button>
        </div>
      </div>

      {/* Active Website Context Strip */}
      {activeWebsite && (
        <Card className="p-4 border-blue-200/80 dark:border-blue-500/20 bg-blue-50/40 dark:bg-blue-950/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
              <Globe className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-zinc-900 dark:text-white truncate">
                  Active Website: {activeWebsite.name}
                </span>
                <Badge variant="info" size="sm" className="font-mono">
                  {activeWebsite.domain}
                </Badge>
              </div>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Analytics, AI Intelligence, and Notification views stay locked to this website across reloads.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => navigate('/analytics')}>
              Analytics
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate('/ai')}>
              AI Intelligence
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate(`/websites/${activeWebsite.id}`)}>
              Details
            </Button>
          </div>
        </Card>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Total Websites</p>
            <h3 className="text-2xl font-semibold text-zinc-900 dark:text-white mt-1 tabular-nums">
              {stats?.totalWebsites ?? 0}
            </h3>
          </div>
          <div className="h-9 w-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-600 dark:text-zinc-300 shrink-0">
            <Globe className="h-4 w-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Completed Scans</p>
            <h3 className="text-2xl font-semibold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
              {stats?.completedScans ?? 0}
            </h3>
          </div>
          <div className="h-9 w-9 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
            <CheckCircle2 className="h-4 w-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Pending Scans</p>
            <h3 className="text-2xl font-semibold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
              {stats?.pendingScans ?? 0}
            </h3>
          </div>
          <div className="h-9 w-9 rounded-lg bg-amber-50 dark:bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
            <Clock className="h-4 w-4" />
          </div>
        </Card>

        <Card className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Configured</p>
            <h3 className="text-2xl font-semibold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
              {stats?.configuredBusinesses ?? 0}
            </h3>
          </div>
          <div className="h-9 w-9 rounded-lg bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0">
            <Briefcase className="h-4 w-4" />
          </div>
        </Card>
      </div>

      {/* Websites Table Card */}
      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <CardTitle>Registered Websites</CardTitle>
            <CardDescription>Web properties belonging to your current organization.</CardDescription>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full md:w-auto">
            <div className="w-full sm:w-56">
              <Input
                placeholder="Search websites..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-3.5 w-3.5" />}
              />
            </div>

            <div className="flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-800 rounded-md px-2.5 h-9 bg-white dark:bg-zinc-950 text-xs text-zinc-700 dark:text-zinc-200">
              <Filter className="h-3.5 w-3.5 text-zinc-400 shrink-0" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer w-full"
              >
                <option value="" className="bg-white dark:bg-zinc-900">All statuses</option>
                <option value="COMPLETED" className="bg-white dark:bg-zinc-900">Completed</option>
                <option value="SCANNING" className="bg-white dark:bg-zinc-900">Scanning</option>
                <option value="ANALYZING" className="bg-white dark:bg-zinc-900">Analyzing</option>
                <option value="PENDING" className="bg-white dark:bg-zinc-900">Pending</option>
                <option value="FAILED" className="bg-white dark:bg-zinc-900">Failed</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-2">
          {loading ? (
            <div className="py-12 flex items-center justify-center text-zinc-500 dark:text-zinc-400 text-xs">
              <div className="h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mr-2.5" />
              <span>Loading websites...</span>
            </div>
          ) : websites.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <div className="h-10 w-10 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto text-zinc-500">
                <Globe className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">No websites registered</h4>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                  Register a website to inspect its structure, classify its industry, and enable visitor tracking.
                </p>
              </div>
              <Button size="sm" onClick={() => navigate('/websites/new')} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                Add your first website
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[680px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">Website</th>
                    <th className="py-3 px-4">Industry</th>
                    <th className="py-3 px-4">Scan Status</th>
                    <th className="py-3 px-4">Configuration</th>
                    <th className="py-3 px-4">Created</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs">
                  {websites.map((w) => (
                    <tr key={w.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-zinc-900 dark:text-white">{w.name}</div>
                        <a
                          href={w.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-zinc-500 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 inline-flex items-center gap-1 mt-0.5"
                        >
                          <span>{w.domain}</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-zinc-700 dark:text-zinc-300 font-medium">
                          {w.businessProfile?.industry?.name || 'Pending'}
                        </span>
                        {w.businessProfile?.subIndustry && (
                          <p className="text-[11px] text-zinc-500">{w.businessProfile.subIndustry}</p>
                        )}
                      </td>

                      <td className="py-3 px-4">{getScanBadge(w.scanStatus)}</td>

                      <td className="py-3 px-4">
                        {w.isConfigured ? (
                          <Badge variant="success">Finalized</Badge>
                        ) : (
                          <Badge variant="outline">Draft</Badge>
                        )}
                      </td>

                      <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {new Date(w.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {w.id !== selectedWebsiteId ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                selectWebsite(w.id);
                                toast.success(`Switched active website to ${w.domain}`);
                              }}
                            >
                              Select
                            </Button>
                          ) : (
                            <Badge variant="info" size="sm">Active</Badge>
                          )}
                          {(w.scanStatus === 'PENDING' || w.scanStatus === 'FAILED') && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleTriggerScan(w.id)}
                              leftIcon={<RotateCw className="h-3 w-3" />}
                            >
                              Scan
                            </Button>
                          )}

                          <Link to={`/websites/${w.id}`}>
                            <Button variant="ghost" size="sm" rightIcon={<ChevronRight className="h-3.5 w-3.5" />}>
                              View
                            </Button>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
