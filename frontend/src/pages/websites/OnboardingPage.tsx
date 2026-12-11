import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Globe,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  RotateCw,
  Building2,
  Check,
  Plus,
  X,
  Layers,
  Tag,
} from 'lucide-react';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { Badge } from '../../components/ui/Badge';
import { DynamicFormRenderer, DynamicField } from '../../components/common/DynamicFormRenderer';
import { useToast } from '../../components/ui/Toast';
import { useWebsiteStore } from '../../store/useWebsiteStore';

export const OnboardingPage: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const toast = useToast();
  const navigate = useNavigate();
  const { loadWebsites: refreshGlobalWebsites, selectWebsite } = useWebsiteStore();

  // Step 1: Website Registration state
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [country, setCountry] = useState('United States');
  const [description, setDescription] = useState('');
  const [websiteId, setWebsiteId] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // Step 2: Live Scanning state
  const [scanStatus, setScanStatus] = useState<string>('PENDING');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [latestScan, setLatestScan] = useState<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [businessProfile, setBusinessProfile] = useState<any>(null);

  // Step 3 & 4: Industry & Categories state
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [allIndustries, setAllIndustries] = useState<any[]>([]);
  const [selectedIndustrySlug, setSelectedIndustrySlug] = useState('');
  const [subIndustry, setSubIndustry] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [categories, setCategories] = useState<string[]>([]);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // Step 5: Dynamic Fields state
  const [dynamicFields, setDynamicFields] = useState<DynamicField[]>([]);
  const [fieldValues, setFieldValues] = useState<Record<string, unknown>>({});

  // Step 6: Final Review & Saving
  const [isFinalizing, setIsFinalizing] = useState(false);

  useEffect(() => {
    apiClient.get('/api/industries').then((res) => {
      setAllIndustries(res.data.data);
    });
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;

    if (websiteId && (currentStep === 2 || scanStatus === 'QUEUED' || scanStatus === 'SCANNING' || scanStatus === 'ANALYZING')) {
      interval = setInterval(async () => {
        try {
          const res = await apiClient.get(`/api/scanner/${websiteId}/status`);
          const data = res.data.data;
          setScanStatus(data.scanStatus);
          setLatestScan(data.latestScan);
          setBusinessProfile(data.businessProfile);

          if (data.scanStatus === 'COMPLETED') {
            clearInterval(interval);
            if (data.businessProfile) {
              const prof = data.businessProfile;
              setSelectedIndustrySlug(prof.industry?.slug || 'other');
              setSubIndustry(prof.subIndustry || '');
              setBusinessType(prof.businessType || '');
              setCategories(prof.selectedCategories || []);
            }
            toast.success('Website scan and industry classification complete');
          } else if (data.scanStatus === 'FAILED') {
            clearInterval(interval);
            toast.error(data.latestScan?.errorMessage || 'Scan failed.');
          }
        } catch {
          // Ignore polling errors
        }
      }, 2000);
    }

    return () => clearInterval(interval);
  }, [websiteId, currentStep, scanStatus, toast]);

  useEffect(() => {
    if (websiteId && currentStep === 5) {
      apiClient.get(`/api/business-fields/website/${websiteId}`).then((res) => {
        setDynamicFields(res.data.data);
        const initialVals: Record<string, unknown> = {};
        res.data.data.forEach((f: DynamicField & { currentValue?: unknown }) => {
          if (f.currentValue !== null && f.currentValue !== undefined) {
            initialVals[f.fieldKey] = f.currentValue;
          }
        });
        setFieldValues((prev) => ({ ...initialVals, ...prev }));
      });
    }
  }, [websiteId, currentStep]);

  const handleRegisterWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsRegistering(true);

    try {
      const res = await apiClient.post('/api/websites', {
        url,
        name: name || undefined,
        businessName: businessName || undefined,
        country,
        description,
      });

      const newId = res.data.data.id;
      setWebsiteId(newId);
      await refreshGlobalWebsites(undefined, true);
      selectWebsite(newId);

      await apiClient.post(`/api/scanner/${newId}/scan`);
      setScanStatus('QUEUED');
      setCurrentStep(2);
      toast.success('Website registered. Scan queued.');
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      toast.error((err as any).response?.data?.error?.message || 'Failed to register website.');
    } finally {
      setIsRegistering(false);
    }
  };

  const handleAddCategory = () => {
    if (!newCategoryInput.trim()) return;
    if (!categories.includes(newCategoryInput.trim())) {
      setCategories([...categories, newCategoryInput.trim()]);
    }
    setNewCategoryInput('');
  };

  const handleRemoveCategory = (cat: string) => {
    setCategories(categories.filter((c) => c !== cat));
  };

  const handleAddCustomField = async (field: DynamicField) => {
    if (!websiteId) return;
    const res = await apiClient.post(`/api/business-fields/website/${websiteId}/custom`, field);
    setDynamicFields([...dynamicFields, res.data.data]);
    toast.success('Custom field created');
  };

  const handleFinalize = async (isDraft = false) => {
    if (!websiteId) return;
    setIsFinalizing(true);

    try {
      const chosenInd = allIndustries.find((i) => i.slug === selectedIndustrySlug);

      await apiClient.post(`/api/business-configurations/website/${websiteId}`, {
        businessName: businessName || name,
        country,
        businessDescription: description || businessProfile?.businessDescription,
        industryId: chosenInd?.id || undefined,
        subIndustry,
        businessType,
        selectedCategories: categories,
        dynamicFieldValues: fieldValues,
        isDraft,
      });

      toast.success(isDraft ? 'Draft saved' : 'Configuration finalized');
      navigate(`/websites/${websiteId}`);
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      toast.error((err as any).response?.data?.error?.message || 'Failed to save configuration.');
    } finally {
      setIsFinalizing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 text-left">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
          Add Website
        </h1>
        <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Register your domain, inspect public pages, classify your business, and configure attributes.
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2 border-y border-zinc-200 dark:border-zinc-800 py-3 overflow-x-auto no-scrollbar text-xs font-medium">
        {[
          { num: 1, label: 'Website Details' },
          { num: 2, label: 'Site Scan' },
          { num: 3, label: 'Industry' },
          { num: 4, label: 'Categories' },
          { num: 5, label: 'Attributes' },
          { num: 6, label: 'Review' },
        ].map((s) => (
          <div
            key={s.num}
            className={`flex items-center gap-2 px-3 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors ${
              currentStep === s.num
                ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                : currentStep > s.num
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <span
              className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-semibold ${
                currentStep > s.num
                  ? 'bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400'
                  : currentStep === s.num
                  ? 'bg-white/20 dark:bg-zinc-900/15'
                  : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {currentStep > s.num ? '✓' : s.num}
            </span>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      {/* STEP 1 */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 1: Website Details</CardTitle>
            <CardDescription>
              Provide your public website URL to inspect pages and set up tracking.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegisterWebsite} className="space-y-4">
              <Input
                label="Website URL"
                type="url"
                placeholder="https://example.com"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                helperText="Publicly accessible URL (private IPs and localhost are blocked)"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Website Name"
                  placeholder="e.g. Acme Store"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />

                <Input
                  label="Business Name"
                  placeholder="e.g. Acme Corporation"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  options={[
                    { label: 'United States', value: 'United States' },
                    { label: 'India', value: 'India' },
                    { label: 'United Kingdom', value: 'United Kingdom' },
                    { label: 'Canada', value: 'Canada' },
                    { label: 'Australia', value: 'Australia' },
                    { label: 'Germany', value: 'Germany' },
                    { label: 'Global / Multi-region', value: 'Global' },
                  ]}
                />

                <Input
                  label="Contact Email (Optional)"
                  type="email"
                  placeholder="support@example.com"
                />
              </div>

              <Textarea
                label="Business Description (Optional)"
                placeholder="Brief summary of products or services..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" isLoading={isRegistering} rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Register & Scan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* STEP 2 */}
      {currentStep === 2 && (
        <Card className="text-center py-6">
          <CardHeader className="text-center">
            <CardTitle>Step 2: Website Scanning</CardTitle>
            <CardDescription>
              Inspecting public pages, navigation links, and page metadata.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 max-w-lg mx-auto">
            <div className="p-6 sm:p-8 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-4">
              {scanStatus === 'COMPLETED' ? (
                <div className="h-12 w-12 bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 rounded-lg flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
              ) : scanStatus === 'FAILED' ? (
                <div className="h-12 w-12 bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 rounded-lg flex items-center justify-center mx-auto">
                  <AlertCircle className="h-6 w-6" />
                </div>
              ) : (
                <div className="h-12 w-12 bg-blue-100 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 rounded-lg flex items-center justify-center mx-auto">
                  <RotateCw className="h-6 w-6 animate-spin" />
                </div>
              )}

              <div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                  {scanStatus === 'COMPLETED'
                    ? 'Scan Complete'
                    : scanStatus === 'ANALYZING'
                    ? 'Analyzing website content...'
                    : scanStatus === 'SCANNING'
                    ? 'Crawling public pages...'
                    : scanStatus === 'FAILED'
                    ? 'Scan failed'
                    : 'Queued for scanning...'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 break-all">{url}</p>
              </div>

              {latestScan && (
                <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs">
                  <div className="p-2.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <p className="text-[11px] text-zinc-500">Pages Crawled</p>
                    <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 tabular-nums">
                      {latestScan.pagesCrawled || 1}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <p className="text-[11px] text-zinc-500">Page Title</p>
                    <p className="font-semibold text-zinc-900 dark:text-white mt-0.5 truncate">
                      {latestScan.title || 'Extracted'}
                    </p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setCurrentStep(1)}>
                Edit URL
              </Button>

              {scanStatus === 'COMPLETED' && (
                <Button onClick={() => setCurrentStep(3)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Continue
                </Button>
              )}

              {scanStatus === 'FAILED' && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={async () => {
                    try {
                      await apiClient.post(`/api/scanner/${websiteId}/retry`);
                      setScanStatus('QUEUED');
                      toast.success('Scan re-queued');
                    } catch (err: any) {
                      toast.error(err?.response?.data?.message || 'Failed to retry scan');
                    }
                  }}
                  leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                >
                  Retry scan
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3 */}
      {currentStep === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 3: Industry Classification</CardTitle>
            <CardDescription>
              Review the suggested industry or choose the best fit for your business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {businessProfile && (
              <div className="rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <span className="text-xs font-semibold text-zinc-900 dark:text-white">Detected Classification</span>
                  </div>
                  <Badge variant="info">
                    {Math.round((businessProfile.confidenceScore || 0.8) * 100)}% confidence
                  </Badge>
                </div>
                <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {businessProfile.businessDescription || 'Classified based on extracted page content.'}
                </p>
                {businessProfile.aiEvidence && (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Evidence: {businessProfile.aiEvidence}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2.5">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                Select Industry
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {allIndustries.map((ind) => {
                  const isSelected = selectedIndustrySlug === ind.slug;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => setSelectedIndustrySlug(ind.slug)}
                      className={`p-3 rounded-lg border text-left transition-colors cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-500/10 text-zinc-900 dark:text-white'
                          : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Building2 className={`h-4 w-4 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-zinc-400'}`} />
                        {isSelected && <Check className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />}
                      </div>
                      <span className="text-xs font-medium">{ind.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Sub-Industry"
                placeholder="e.g. Consumer Electronics, Real Estate"
                value={subIndustry}
                onChange={(e) => setSubIndustry(e.target.value)}
              />

              <Input
                label="Business Model"
                placeholder="e.g. D2C, B2B SaaS, Services"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
              />
            </div>

            <div className="flex justify-between pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <Button variant="outline" onClick={() => setCurrentStep(2)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={() => setCurrentStep(4)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Next: Categories
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4 */}
      {currentStep === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 4: Business Categories</CardTitle>
            <CardDescription>
              Add or remove product and service categories for this business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                Active Categories
              </label>

              <div className="flex flex-wrap gap-2 min-h-12 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                {categories.length === 0 ? (
                  <span className="text-xs text-zinc-500">No categories added yet.</span>
                ) : (
                  categories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-medium"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat)}
                        className="text-blue-500 hover:text-blue-800 dark:hover:text-white cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <Input
                placeholder="Type category name..."
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCategory();
                  }
                }}
              />
              <Button type="button" variant="outline" onClick={handleAddCategory} leftIcon={<Plus className="h-4 w-4" />}>
                Add
              </Button>
            </div>

            <div className="flex justify-between pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <Button variant="outline" onClick={() => setCurrentStep(3)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={() => setCurrentStep(5)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Next: Attributes
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 5 */}
      {currentStep === 5 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 5: Dynamic Business Attributes</CardTitle>
            <CardDescription>
              Fields generated for <span className="font-medium text-blue-600 dark:text-blue-400">{selectedIndustrySlug}</span>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <DynamicFormRenderer
              fields={dynamicFields}
              values={fieldValues}
              onChange={(key, val) => setFieldValues((prev) => ({ ...prev, [key]: val }))}
              onAddCustomField={handleAddCustomField}
            />

            <div className="flex justify-between pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <Button variant="outline" onClick={() => setCurrentStep(4)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={() => setCurrentStep(6)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Review & Save
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 6 */}
      {currentStep === 6 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 6: Review Configuration</CardTitle>
            <CardDescription>
              Verify details before finalizing your business profile.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 font-medium">
                  <Globe className="h-3.5 w-3.5" />
                  <span>Website Profile</span>
                </div>
                <p className="text-zinc-900 dark:text-white font-semibold text-sm">{name}</p>
                <p className="text-zinc-500 break-all">{url}</p>
                <p className="text-zinc-500">Country: {country}</p>
              </div>

              <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1.5">
                <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 font-medium">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Industry & Categories</span>
                </div>
                <p className="text-zinc-900 dark:text-white font-semibold text-sm capitalize">{selectedIndustrySlug}</p>
                <p className="text-zinc-500">Sub-Industry: {subIndustry || 'General'}</p>
                <div className="flex flex-wrap gap-1 pt-1">
                  {categories.map((c) => (
                    <Badge key={c} size="sm" variant="outline">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-3">
              <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400 text-xs font-medium">
                <Layers className="h-3.5 w-3.5" />
                <span>Configured Attributes</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                {Object.entries(fieldValues).map(([k, v]) => (
                  <div key={k} className="p-2.5 rounded-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <p className="text-[11px] text-zinc-500 font-mono">{k}</p>
                    <p className="font-medium text-zinc-900 dark:text-white truncate mt-0.5">{String(v)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <Button variant="outline" onClick={() => setCurrentStep(5)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Button
                  variant="outline"
                  isLoading={isFinalizing}
                  onClick={() => handleFinalize(true)}
                >
                  Save draft
                </Button>
                <Button
                  isLoading={isFinalizing}
                  onClick={() => handleFinalize(false)}
                  rightIcon={<Check className="h-4 w-4" />}
                >
                  Finalize & Save
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
