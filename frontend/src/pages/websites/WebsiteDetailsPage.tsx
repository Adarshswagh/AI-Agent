import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  Globe,
  ExternalLink,
  RotateCw,
  Sparkles,
  Layers,
  Settings as SettingsIcon,
  Clock,
  Save,
  Check,
} from 'lucide-react';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { Badge } from '../../components/ui/Badge';
import { DynamicFormRenderer, DynamicField } from '../../components/common/DynamicFormRenderer';
import { useToast } from '../../components/ui/Toast';

export const WebsiteDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [website, setWebsite] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'scans' | 'attributes' | 'settings'>('overview');

  // Dynamic attributes state
  const [dynamicFields, setDynamicFields] = useState<DynamicField[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [isSavingAttributes, setIsSavingAttributes] = useState(false);

  // Settings state
  const [editName, setEditName] = useState('');
  const [editBusinessName, setEditBusinessName] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [isSavingSettings, setIsSavingSettings] = useState(false);

  const toast = useToast();

  const loadWebsite = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiClient.get(`/api/websites/${id}`);
      const data = res.data.data;
      setWebsite(data);
      setEditName(data.name || '');
      setEditBusinessName(data.businessName || '');
      setEditCountry(data.country || '');
      setEditDesc(data.description || '');

      // Load dynamic fields
      const fieldsRes = await apiClient.get(`/api/business-fields/website/${id}`);
      setDynamicFields(fieldsRes.data.data);

      const valObj: Record<string, unknown> = {};
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data.fieldValues?.forEach((fv: any) => {
        valObj[fv.fieldKey] = fv.value;
      });
      setFieldValues(valObj);
    } catch {
      toast.error('Failed to load website details.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadWebsite();
  }, [loadWebsite]);

  const handleTriggerScan = async () => {
    if (!id) return;
    try {
      await apiClient.post(`/api/scanner/${id}/scan`);
      toast.success('Scanner job initiated!');
      loadWebsite();
    } catch {
      toast.error('Failed to start scanner.');
    }
  };

  const handleSaveAttributes = async () => {
    if (!id) return;
    setIsSavingAttributes(true);
    try {
      await apiClient.post(`/api/business-fields/website/${id}/values`, {
        values: fieldValues,
      });
      toast.success('Dynamic attributes updated successfully!');
      loadWebsite();
    } catch {
      toast.error('Failed to save attributes.');
    } finally {
      setIsSavingAttributes(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setIsSavingSettings(true);
    try {
      await apiClient.patch(`/api/websites/${id}`, {
        name: editName,
        businessName: editBusinessName,
        country: editCountry,
        description: editDesc,
      });
      toast.success('Website details updated successfully!');
      loadWebsite();
    } catch {
      toast.error('Failed to update settings.');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleAddCustomField = async (field: DynamicField) => {
    if (!id) return;
    const res = await apiClient.post(`/api/business-fields/website/${id}/custom`, field);
    setDynamicFields([...dynamicFields, res.data.data]);
    toast.success('Custom field created!');
  };

  if (loading || !website) {
    return (
      <div className="py-24 text-center text-xs text-slate-400">
        <div className="h-6 w-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <span>Loading website profile...</span>
      </div>
    );
  }

  const profile = website.businessProfile;

  return (
    <div className="space-y-6 text-left">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-md">
        <div className="flex items-start gap-4">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-blue-500/20">
            <Globe className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-white">{website.name}</h1>
              {website.isConfigured ? (
                <Badge variant="success">Finalized</Badge>
              ) : (
                <Badge variant="outline">Draft Configuration</Badge>
              )}
            </div>
            <a
              href={website.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-blue-400 hover:underline inline-flex items-center gap-1 mt-0.5"
            >
              <span>{website.url}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleTriggerScan}
            leftIcon={<RotateCw className="h-3.5 w-3.5" />}
          >
            Re-Scan Website
          </Button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex gap-2 border-b border-slate-800 pb-2">
        {[
          { key: 'overview', label: 'Overview & AI Profile', icon: Sparkles },
          { key: 'scans', label: 'Scan History', icon: Clock },
          { key: 'attributes', label: 'Dynamic Attributes', icon: Layers },
          { key: 'settings', label: 'Website Settings', icon: SettingsIcon },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as typeof activeTab)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                isActive
                  ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-white'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>AI Business Intelligence Profile</CardTitle>
                  {profile?.confidenceScore && (
                    <Badge variant="info">
                      {Math.round(profile.confidenceScore * 100)}% Confidence
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Synthesized from website crawling, semantic analysis, and classification engines.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 space-y-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Business Summary</h4>
                  <p className="text-sm text-white leading-relaxed">
                    {profile?.businessDescription || website.description || 'No business description registered.'}
                  </p>
                </div>

                {profile?.aiEvidence && (
                  <div className="p-4 rounded-xl border border-slate-800/80 bg-slate-950/40 text-xs space-y-1">
                    <span className="font-semibold text-slate-400 uppercase text-[10px]">Classification Evidence</span>
                    <p className="text-slate-300 italic">{profile.aiEvidence}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Detected Categories</h4>
                  <div className="flex flex-wrap gap-2">
                    {profile?.selectedCategories && (profile.selectedCategories as string[]).length > 0 ? (
                      (profile.selectedCategories as string[]).map((c: string) => (
                        <Badge key={c} variant="info" size="md">
                          {c}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">No categories assigned.</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Classification Metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <p className="text-slate-500 font-bold uppercase text-[10px]">Primary Industry</p>
                  <p className="text-white font-semibold mt-0.5">{profile?.industry?.name || 'Pending'}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-bold uppercase text-[10px]">Sub-Industry</p>
                  <p className="text-white font-semibold mt-0.5">{profile?.subIndustry || 'General'}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-bold uppercase text-[10px]">Business Type</p>
                  <p className="text-white font-semibold mt-0.5">{profile?.businessType || 'Standard'}</p>
                </div>
                <div>
                  <p className="text-slate-500 font-bold uppercase text-[10px]">Operating Country</p>
                  <p className="text-white font-semibold mt-0.5">{website.country || 'Not specified'}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: Scan History */}
      {activeTab === 'scans' && (
        <Card>
          <CardHeader>
            <CardTitle>Crawling & Inspection History</CardTitle>
            <CardDescription>
              Chronological log of SSRF-safe crawling jobs executed on this domain.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {website.scans?.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">No scans executed yet.</p>
            ) : (
              <div className="space-y-4">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {website.scans?.map((scan: any) => (
                  <div key={scan.id} className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            scan.status === 'COMPLETED' ? 'success' : scan.status === 'FAILED' ? 'danger' : 'info'
                          }
                        >
                          {scan.status}
                        </Badge>
                        <span className="text-xs text-slate-400">
                          {new Date(scan.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {scan.pagesCrawled} page{scan.pagesCrawled === 1 ? '' : 's'} crawled
                      </span>
                    </div>

                    {scan.title && (
                      <p className="text-xs text-white font-semibold">
                        Page Title: <span className="font-normal text-slate-300">{scan.title}</span>
                      </p>
                    )}

                    {scan.errorMessage && (
                      <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs font-mono">
                        Error: {scan.errorMessage}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: Dynamic Attributes */}
      {activeTab === 'attributes' && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Dynamic Attribute Schema</CardTitle>
              <CardDescription>
                Customize attributes and manage business data for this website.
              </CardDescription>
            </div>
            <Button
              size="sm"
              isLoading={isSavingAttributes}
              onClick={handleSaveAttributes}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Save Attributes
            </Button>
          </CardHeader>
          <CardContent>
            <DynamicFormRenderer
              fields={dynamicFields}
              values={fieldValues}
              onChange={(key, val) => setFieldValues((prev) => ({ ...prev, [key]: val }))}
              onAddCustomField={handleAddCustomField}
            />
          </CardContent>
        </Card>
      )}

      {/* TAB 4: Settings */}
      {activeTab === 'settings' && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle>Website Configuration Settings</CardTitle>
            <CardDescription>Update general metadata and tenant identifiers.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-4">
              <Input
                label="Website Name"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
              />

              <Input
                label="Legal Business Name"
                value={editBusinessName}
                onChange={(e) => setEditBusinessName(e.target.value)}
              />

              <Input
                label="Country"
                value={editCountry}
                onChange={(e) => setEditCountry(e.target.value)}
              />

              <Textarea
                label="Description"
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={3}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" isLoading={isSavingSettings} leftIcon={<Check className="h-4 w-4" />}>
                  Save Changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
