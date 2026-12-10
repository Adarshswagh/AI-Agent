import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import {
  Globe,
  ExternalLink,
  RotateCw,
  Tag,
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

  const [dynamicFields, setDynamicFields] = useState<DynamicField[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});
  const [isSavingAttributes, setIsSavingAttributes] = useState(false);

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
      toast.success('Scan initiated');
      loadWebsite();
    } catch {
      toast.error('Failed to start scan.');
    }
  };

  const handleSaveAttributes = async () => {
    if (!id) return;
    setIsSavingAttributes(true);
    try {
      await apiClient.post(`/api/business-fields/website/${id}/values`, {
        values: fieldValues,
      });
      toast.success('Attributes saved');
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
      toast.success('Settings updated');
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
    toast.success('Custom field created');
  };

  if (loading || !website) {
    return (
      <div className="py-20 text-center text-xs text-zinc-500">
        <div className="h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <span>Loading website profile...</span>
      </div>
    );
  }

  const profile = website.businessProfile;

  return (
    <div className="space-y-6 text-left">
      {/* Page Header */}
      <Card className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0">
            <Globe className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-semibold text-zinc-900 dark:text-white truncate">{website.name}</h1>
              {website.isConfigured ? (
                <Badge variant="success">Finalized</Badge>
              ) : (
                <Badge variant="outline">Draft</Badge>
              )}
            </div>
            <a
              href={website.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 mt-0.5 break-all"
            >
              <span>{website.url}</span>
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={handleTriggerScan}
          leftIcon={<RotateCw className="h-3.5 w-3.5" />}
        >
          Re-scan website
        </Button>
      </Card>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-200 dark:border-zinc-800 overflow-x-auto no-scrollbar pb-2">
        {[
          { key: 'overview', label: 'Overview', icon: Tag },
          { key: 'scans', label: 'Scan History', icon: Clock },
          { key: 'attributes', label: 'Attributes', icon: Layers },
          { key: 'settings', label: 'Settings', icon: SettingsIcon },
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

      {/* TAB 1: Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Business Profile</CardTitle>
                  {profile?.confidenceScore && (
                    <Badge variant="info">
                      {Math.round(profile.confidenceScore * 100)}% confidence
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Generated from website crawling and classification analysis.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1.5">
                  <h4 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Business Summary</h4>
                  <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed">
                    {profile?.businessDescription || website.description || 'No business description registered.'}
                  </p>
                </div>

                {profile?.aiEvidence && (
                  <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/40 text-xs space-y-1">
                    <span className="font-medium text-zinc-500 dark:text-zinc-400">Classification Evidence</span>
                    <p className="text-zinc-700 dark:text-zinc-300">{profile.aiEvidence}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <h4 className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Categories</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {profile?.selectedCategories && (profile.selectedCategories as string[]).length > 0 ? (
                      (profile.selectedCategories as string[]).map((c: string) => (
                        <Badge key={c} variant="info" size="md">
                          {c}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-zinc-500">No categories assigned.</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Metadata</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <p className="text-zinc-500 font-medium">Primary Industry</p>
                  <p className="text-zinc-900 dark:text-white font-semibold mt-0.5">{profile?.industry?.name || 'Pending'}</p>
                </div>
                <div>
                  <p className="text-zinc-500 font-medium">Sub-Industry</p>
                  <p className="text-zinc-900 dark:text-white font-semibold mt-0.5">{profile?.subIndustry || 'General'}</p>
                </div>
                <div>
                  <p className="text-zinc-500 font-medium">Business Type</p>
                  <p className="text-zinc-900 dark:text-white font-semibold mt-0.5">{profile?.businessType || 'Standard'}</p>
                </div>
                <div>
                  <p className="text-zinc-500 font-medium">Country</p>
                  <p className="text-zinc-900 dark:text-white font-semibold mt-0.5">{website.country || 'Not specified'}</p>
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
            <CardTitle>Scan History</CardTitle>
            <CardDescription>
              Log of crawl jobs executed on this domain.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {website.scans?.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-500">No scans executed yet.</p>
            ) : (
              <div className="space-y-3">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {website.scans?.map((scan: any) => (
                  <div key={scan.id} className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            scan.status === 'COMPLETED' ? 'success' : scan.status === 'FAILED' ? 'danger' : 'info'
                          }
                        >
                          {scan.status}
                        </Badge>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {new Date(scan.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <span className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                        {scan.pagesCrawled} page{scan.pagesCrawled === 1 ? '' : 's'} crawled
                      </span>
                    </div>

                    {scan.title && (
                      <p className="text-xs text-zinc-900 dark:text-white font-medium">
                        Title: <span className="font-normal text-zinc-600 dark:text-zinc-300">{scan.title}</span>
                      </p>
                    )}

                    {scan.errorMessage && (
                      <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-mono">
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
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Dynamic Attribute Schema</CardTitle>
              <CardDescription>
                Manage structured business attributes for this website.
              </CardDescription>
            </div>
            <Button
              size="sm"
              isLoading={isSavingAttributes}
              onClick={handleSaveAttributes}
              leftIcon={<Save className="h-3.5 w-3.5" />}
            >
              Save attributes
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
            <CardTitle>Website Settings</CardTitle>
            <CardDescription>Update website metadata and business information.</CardDescription>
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
                label="Business Name"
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
                  Save changes
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
