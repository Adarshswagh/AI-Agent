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
    } catch (err) {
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
      toast.success('Website scan initiated!');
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
        return <Badge variant="info">Scanning...</Badge>;
      case 'ANALYZING':
        return <Badge variant="purple">AI Analyzing...</Badge>;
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
      {/* Top Welcome & Actions Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Workspace Overview</h1>
          <p className="text-xs text-slate-400 mt-1">
            Real-time multi-tenant analytics, crawling pipelines, and AI business profiles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} leftIcon={<RotateCw className="h-3.5 w-3.5" />}>
            Refresh
          </Button>
          <Button size="sm" onClick={() => navigate('/websites/new')} leftIcon={<Plus className="h-3.5 w-3.5" />}>
            Register Website
          </Button>
        </div>
      </div>

      {/* Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex items-center justify-between bg-slate-900/50">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Websites</p>
            <h3 className="text-2xl font-bold text-white mt-1">{stats?.totalWebsites ?? 0}</h3>
          </div>
          <div className="h-11 w-11 rounded-xl bg-blue-600/15 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Globe className="h-5 w-5" />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between bg-slate-900/50">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Completed Scans</p>
            <h3 className="text-2xl font-bold text-emerald-400 mt-1">{stats?.completedScans ?? 0}</h3>
          </div>
          <div className="h-11 w-11 rounded-xl bg-emerald-600/15 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between bg-slate-900/50">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">In Progress / Pending</p>
            <h3 className="text-2xl font-bold text-amber-400 mt-1">{stats?.pendingScans ?? 0}</h3>
          </div>
          <div className="h-11 w-11 rounded-xl bg-amber-600/15 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Clock className="h-5 w-5" />
          </div>
        </Card>

        <Card className="p-5 flex items-center justify-between bg-slate-900/50">
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Configured Businesses</p>
            <h3 className="text-2xl font-bold text-purple-400 mt-1">{stats?.configuredBusinesses ?? 0}</h3>
          </div>
          <div className="h-11 w-11 rounded-xl bg-purple-600/15 border border-purple-500/20 flex items-center justify-center text-purple-400">
            <Briefcase className="h-5 w-5" />
          </div>
        </Card>
      </div>

      {/* Website Directory Section */}
      <Card className="border-slate-800/80">
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2 border-b border-slate-800">
          <div>
            <CardTitle>Registered Websites</CardTitle>
            <CardDescription>All business web properties managed in this organization.</CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-56">
              <Input
                placeholder="Search websites..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                leftIcon={<Search className="h-3.5 w-3.5" />}
              />
            </div>

            <div className="flex items-center gap-1.5 border border-slate-800 rounded-lg px-2 py-1 bg-slate-900 text-xs text-slate-300">
              <Filter className="h-3 w-3 text-slate-400" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-xs text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-slate-900">All Statuses</option>
                <option value="COMPLETED" className="bg-slate-900">Completed</option>
                <option value="SCANNING" className="bg-slate-900">Scanning</option>
                <option value="ANALYZING" className="bg-slate-900">Analyzing</option>
                <option value="PENDING" className="bg-slate-900">Pending</option>
                <option value="FAILED" className="bg-slate-900">Failed</option>
              </select>
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {loading ? (
            <div className="py-12 flex justify-center text-slate-400 text-xs">
              <div className="h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mr-2" />
              <span>Loading websites...</span>
            </div>
          ) : websites.length === 0 ? (
            <div className="py-16 text-center space-y-4">
              <div className="h-12 w-12 rounded-full bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                <Globe className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-semibold text-white">No websites registered yet</h4>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Add your business website to begin automated crawler discovery and dynamic AI profile generation.
                </p>
              </div>
              <Button size="sm" onClick={() => navigate('/websites/new')} leftIcon={<Plus className="h-4 w-4" />}>
                Register Your First Website
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800/80 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">Website</th>
                    <th className="py-3 px-4">Industry</th>
                    <th className="py-3 px-4">Scan Status</th>
                    <th className="py-3 px-4">Configuration</th>
                    <th className="py-3 px-4">Created Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-xs">
                  {websites.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-white">{w.name}</div>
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

                      <td className="py-3.5 px-4">
                        <span className="text-slate-300 font-medium">
                          {w.businessProfile?.industry?.name || 'Pending Detection'}
                        </span>
                        {w.businessProfile?.subIndustry && (
                          <p className="text-[10px] text-slate-500">{w.businessProfile.subIndustry}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4">{getScanBadge(w.scanStatus)}</td>

                      <td className="py-3.5 px-4">
                        {w.isConfigured ? (
                          <Badge variant="success">Finalized</Badge>
                        ) : (
                          <Badge variant="outline">Draft / Needs Setup</Badge>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-slate-400">
                        {new Date(w.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {w.scanStatus === 'PENDING' || w.scanStatus === 'FAILED' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleTriggerScan(w.id)}
                              leftIcon={<RotateCw className="h-3 w-3" />}
                            >
                              Scan
                            </Button>
                          ) : null}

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
