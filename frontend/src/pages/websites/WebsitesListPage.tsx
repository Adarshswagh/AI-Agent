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

export const WebsitesListPage: React.FC = () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [websites, setWebsites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [scanStatus, setScanStatus] = useState('');
  const [isConfigured, setIsConfigured] = useState('');

  // Delete modal state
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
      toast.error('Failed to load websites list.');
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
      toast.success('Scanner job initiated!');
      loadWebsites();
    } catch {
      toast.error('Failed to start scanner.');
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await apiClient.delete(`/api/websites/${deleteId}`);
      toast.success('Website deleted successfully.');
      setDeleteId(null);
      loadWebsites();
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
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">Registered Websites</h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage your crawled domain properties, scanning pipelines, and dynamic profiles.
          </p>
        </div>
        <Button onClick={() => navigate('/websites/new')} leftIcon={<Plus className="h-4 w-4" />}>
          Register New Website
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="w-full md:w-72">
            <Input
              placeholder="Search websites by name, URL..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="h-3.5 w-3.5" />}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 border border-slate-800 rounded-lg px-2.5 py-1.5 bg-slate-900 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={scanStatus}
                onChange={(e) => setScanStatus(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-slate-900">All Scan Statuses</option>
                <option value="COMPLETED" className="bg-slate-900">Completed</option>
                <option value="SCANNING" className="bg-slate-900">Scanning</option>
                <option value="ANALYZING" className="bg-slate-900">Analyzing</option>
                <option value="PENDING" className="bg-slate-900">Pending</option>
                <option value="FAILED" className="bg-slate-900">Failed</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 border border-slate-800 rounded-lg px-2.5 py-1.5 bg-slate-900 text-xs">
              <select
                value={isConfigured}
                onChange={(e) => setIsConfigured(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="" className="bg-slate-900">All Configurations</option>
                <option value="true" className="bg-slate-900">Finalized</option>
                <option value="false" className="bg-slate-900">Draft / Pending</option>
              </select>
            </div>

            <Button variant="outline" size="sm" onClick={loadWebsites} leftIcon={<RotateCw className="h-3.5 w-3.5" />}>
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-4">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-400">Loading websites...</div>
          ) : websites.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <Globe className="h-10 w-10 text-slate-600 mx-auto" />
              <h4 className="text-sm font-semibold text-white">No websites found</h4>
              <p className="text-xs text-slate-400">Try adjusting your filters or register a new business domain.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] uppercase font-bold text-slate-400 tracking-wider">
                    <th className="py-3 px-4">Domain Property</th>
                    <th className="py-3 px-4">Industry / Vertical</th>
                    <th className="py-3 px-4">Scan State</th>
                    <th className="py-3 px-4">Schema Status</th>
                    <th className="py-3 px-4">Date Added</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/40 text-xs">
                  {websites.map((w) => (
                    <tr key={w.id} className="hover:bg-slate-800/20 transition-colors">
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-white block">{w.name}</span>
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

                      <td className="py-3.5 px-4 font-medium text-slate-300">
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
                              Manage
                            </Button>
                          </Link>

                          <button
                            onClick={() => setDeleteId(w.id)}
                            className="p-2 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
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

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title="Delete Website"
        description="Are you sure you want to delete this website? This action will permanently remove all crawled pages, AI profile data, and dynamic attribute records."
      >
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => setDeleteId(null)}>
            Cancel
          </Button>
          <Button variant="danger" isLoading={isDeleting} onClick={handleDelete}>
            Confirm Deletion
          </Button>
        </div>
      </Modal>
    </div>
  );
};
