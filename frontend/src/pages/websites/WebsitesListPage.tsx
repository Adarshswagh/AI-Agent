import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Globe,
  Plus,
  Search,
  ExternalLink,
  RotateCw,
  Trash2,
  Filter,
  ChevronRight,
} from 'lucide-react';
import apiClient from '../../services/api';
import { Card, CardHeader, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { useWebsiteStore } from '../../store/useWebsiteStore';

export const WebsitesListPage: React.FC = () => {
  const { selectedWebsiteId, selectWebsite, loadWebsites: refreshGlobalWebsites } = useWebsiteStore();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [websites, setWebsites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scanStatus, setScanStatus] = useState('');
  const [isConfigured, setIsConfigured] = useState('');

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const toast = useToast();
  const navigate = useNavigate();

  const loadWebsites = useCallback(async () => {
    try {
      const res = await apiClient.get('/api/websites', {
        params: {
          search: search || undefined,
          scanStatus: scanStatus || undefined,
          isConfigured: isConfigured !== '' ? isConfigured : undefined,
          limit: 30,
        },
      });
      setWebsites(res.data.data);
    } catch {
      toast.error('Failed to load websites.');
    } finally {
      setLoading(false);
    }
  }, [search, scanStatus, isConfigured, toast]);

  useEffect(() => {
    loadWebsites();
  }, [loadWebsites]);

  const handleTriggerScan = async (websiteId: string) => {
    try {
      await apiClient.post(`/api/scanner/${websiteId}/scan`);
      toast.success('Scan started');
      loadWebsites();
    } catch {
      toast.error('Failed to start scan.');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/api/websites/${deleteId}`);
      toast.success('Website deleted.');
      setDeleteId(null);
      loadWebsites();
      refreshGlobalWebsites(undefined, true);
    } catch {
      toast.error('Failed to delete website.');
    } finally {
      setIsDeleting(false);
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
            Websites
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Manage domains, scan statuses, and business configurations.
          </p>
        </div>
        <Button size="sm" onClick={() => navigate('/websites/new')} leftIcon={<Plus className="h-3.5 w-3.5" />}>
          Add Website
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="w-full lg:w-72">
            <Input
              placeholder="Search by name or domain..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-800 rounded-md px-2.5 h-9 bg-white dark:bg-zinc-950 text-xs">
              <Filter className="h-3.5 w-3.5 text-zinc-400" />
              <select
                value={scanStatus}
                onChange={(e) => setScanStatus(e.target.value)}
                className="bg-transparent text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-zinc-900">All scan statuses</option>
                <option value="COMPLETED" className="bg-white dark:bg-zinc-900">Completed</option>
                <option value="SCANNING" className="bg-white dark:bg-zinc-900">Scanning</option>
                <option value="ANALYZING" className="bg-white dark:bg-zinc-900">Analyzing</option>
                <option value="PENDING" className="bg-white dark:bg-zinc-900">Pending</option>
                <option value="FAILED" className="bg-white dark:bg-zinc-900">Failed</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-800 rounded-md px-2.5 h-9 bg-white dark:bg-zinc-950 text-xs">
              <select
                value={isConfigured}
                onChange={(e) => setIsConfigured(e.target.value)}
                className="bg-transparent text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-zinc-900">All configurations</option>
                <option value="true" className="bg-white dark:bg-zinc-900">Finalized</option>
                <option value="false" className="bg-white dark:bg-zinc-900">Draft</option>
              </select>
            </div>

            <Button variant="outline" size="sm" onClick={loadWebsites} leftIcon={<RotateCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-2">
          {loading ? (
            <div className="py-12 text-center text-xs text-zinc-500">Loading websites...</div>
          ) : websites.length === 0 ? (
            <div className="py-14 text-center space-y-2.5">
              <Globe className="h-8 w-8 text-zinc-400 mx-auto" />
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-white">No websites found</h4>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Adjust your search filters or add a new domain.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-4 sm:mx-0">
              <table className="w-full min-w-[700px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">Domain</th>
                    <th className="py-3 px-4">Industry</th>
                    <th className="py-3 px-4">Scan Status</th>
                    <th className="py-3 px-4">Configuration</th>
                    <th className="py-3 px-4">Added</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 text-xs">
                  {websites.map((w) => (
                    <tr key={w.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-zinc-900 dark:text-white">{w.name}</span>
                          {w.id === selectedWebsiteId && (
                            <Badge variant="info" size="sm">Active</Badge>
                          )}
                        </div>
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

                      <td className="py-3 px-4 font-medium text-zinc-700 dark:text-zinc-300">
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

                      <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {new Date(w.createdAt).toLocaleDateString()}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {w.id !== selectedWebsiteId && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                selectWebsite(w.id);
                                toast.success(`Active website switched to ${w.domain}`);
                              }}
                            >
                              Set Active
                            </Button>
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
                              Manage
                            </Button>
                          </Link>

                          <button
                            onClick={() => setDeleteId(w.id)}
                            aria-label={`Delete ${w.name}`}
                            className="p-1.5 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete website"
        description="This permanently removes the website, crawled data, tracking telemetry, and configuration."
      >
        <div className="flex justify-end gap-2 pt-3">
          <Button variant="outline" onClick={() => setDeleteId(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Delete website
          </Button>
        </div>
      </Modal>
    </div>
  );
};
