import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Globe,
  Sparkles,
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

export const OnboardingPage: React.FC = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const toast = useToast();
  const navigate = useNavigate();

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

  // Load all industries from database on mount
  useEffect(() => {
    apiClient.get('/api/industries').then((res) => {
      setAllIndustries(res.data.data);
    });
  }, []);

  // Poll scan status while in scanning step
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
            // Pre-populate Step 3 data from AI detection
            if (data.businessProfile) {
              const prof = data.businessProfile;
              setSelectedIndustrySlug(prof.industry?.slug || 'other');
              setSubIndustry(prof.subIndustry || '');
              setBusinessType(prof.businessType || '');
              setCategories(prof.selectedCategories || []);
            }
            toast.success('Website crawling and AI industry detection completed!');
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

  // Load dynamic fields when entering Step 5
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

  // Handler 1: Register website and trigger scan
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

      // Trigger actual scan
      await apiClient.post(`/api/scanner/${newId}/scan`);
      setScanStatus('QUEUED');
      setCurrentStep(2);
      toast.success('Website registered! Scanner background job queued.');
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      toast.error((err as any).response?.data?.error?.message || 'Failed to register website.');
    } finally {
      setIsRegistering(false);
    }
  };

  // Handler: Add category tag
  const handleAddCategory = () => {
    if (!newCategoryInput.trim()) return;
    if (!categories.includes(newCategoryInput.trim())) {
      setCategories([...categories, newCategoryInput.trim()]);
    }
    setNewCategoryInput('');
  };

  // Handler: Remove category tag
  const handleRemoveCategory = (cat: string) => {
    setCategories(categories.filter((c) => c !== cat));
  };

  // Handler: Add custom dynamic field
  const handleAddCustomField = async (field: DynamicField) => {
    if (!websiteId) return;
    const res = await apiClient.post(`/api/business-fields/website/${websiteId}/custom`, field);
    setDynamicFields([...dynamicFields, res.data.data]);
    toast.success('Custom dynamic field created!');
  };

  // Handler: Finalize Business Configuration
  const handleFinalize = async (isDraft = false) => {
    if (!websiteId) return;
    setIsFinalizing(true);

    try {
      // Find matching industry ID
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

      toast.success(isDraft ? 'Draft saved!' : 'Business configuration finalized successfully!');
      navigate(`/websites/${websiteId}`);
    } catch (err: unknown) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      toast.error((err as any).response?.data?.error?.message || 'Failed to save configuration.');
    } finally {
      setIsFinalizing(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 text-left">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">Business Website Onboarding</h1>
        <p className="text-xs text-slate-400 mt-1">
          Automated 6-step workflow: URL registration, SSRF-safe crawling, AI industry detection, and dynamic schemas.
        </p>
      </div>

      {/* Step Indicators Bar */}
      <div className="flex items-center justify-between border-y border-slate-800 py-3 overflow-x-auto text-xs font-semibold">
        {[
          { num: 1, label: 'Website Details' },
          { num: 2, label: 'Live Scanner' },
          { num: 3, label: 'Industry AI' },
          { num: 4, label: 'Categories' },
          { num: 5, label: 'Dynamic Fields' },
          { num: 6, label: 'Final Review' },
        ].map((s) => (
          <div
            key={s.num}
            className={`flex items-center gap-2 px-3 py-1 rounded-full whitespace-nowrap transition-colors ${
              currentStep === s.num
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : currentStep > s.num
                ? 'text-emerald-400'
                : 'text-slate-500'
            }`}
          >
            <span
              className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                currentStep > s.num
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : currentStep === s.num
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {currentStep > s.num ? '✓' : s.num}
            </span>
            <span>{s.label}</span>
          </div>
        ))}
      </div>

      {/* STEP 1: Website Details */}
      {currentStep === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 1: Enter Business Website Details</CardTitle>
            <CardDescription>
              Provide your public website URL. Our crawler will inspect public pages to extract content.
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
                helperText="Must be a public website (SSRF protection blocks localhost and private IPs)"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Website Name / Label"
                  placeholder="e.g. Acme Flagship Store"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />

                <Input
                  label="Legal Business Name"
                  placeholder="e.g. Acme Corporation LLC"
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Country of Operation"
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
                  label="Primary Contact Email (Optional)"
                  type="email"
                  placeholder="support@example.com"
                />
              </div>

              <Textarea
                label="Business Description (Optional)"
                placeholder="Brief summary of what your business offers..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" isLoading={isRegistering} rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Register & Begin Scanning
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Real-time Scanning */}
      {currentStep === 2 && (
        <Card className="text-center py-6">
          <CardHeader className="text-center">
            <CardTitle>Step 2: Automated Website Crawling & Inspection</CardTitle>
            <CardDescription>
              WebPilot-Bot is checking robots.txt, discovering navigation links, and compiling structured content.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6 max-w-xl mx-auto">
            {/* Status Visualizer */}
            <div className="p-8 rounded-2xl border border-slate-800 bg-slate-900/60 backdrop-blur-md space-y-4">
              {scanStatus === 'COMPLETED' ? (
                <div className="h-16 w-16 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-2xl flex items-center justify-center mx-auto shadow-xl">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
              ) : scanStatus === 'FAILED' ? (
                <div className="h-16 w-16 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mx-auto shadow-xl">
                  <AlertCircle className="h-8 w-8" />
                </div>
              ) : (
                <div className="h-16 w-16 bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-2xl flex items-center justify-center mx-auto shadow-xl">
                  <RotateCw className="h-8 w-8 animate-spin" />
                </div>
              )}

              <div>
                <h3 className="text-lg font-bold text-white capitalize">
                  {scanStatus === 'COMPLETED'
                    ? 'Scan & Analysis Complete'
                    : scanStatus === 'ANALYZING'
                    ? 'AI Categorization in Progress...'
                    : scanStatus === 'SCANNING'
                    ? 'Crawling Public Web Pages...'
                    : scanStatus === 'FAILED'
                    ? 'Scan Encountered Error'
                    : 'Queued for Worker Execution...'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">Target URL: {url}</p>
              </div>

              {latestScan && (
                <div className="grid grid-cols-2 gap-2 pt-2 text-xs text-slate-300">
                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Pages Crawled</p>
                    <p className="font-semibold text-white mt-0.5">{latestScan.pagesCrawled || 1}</p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Detected Title</p>
                    <p className="font-semibold text-white mt-0.5 truncate">{latestScan.title || 'Extracted'}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4">
              <Button variant="outline" size="sm" onClick={() => setCurrentStep(1)}>
                Edit URL
              </Button>

              {scanStatus === 'COMPLETED' && (
                <Button onClick={() => setCurrentStep(3)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Continue to Industry Detection
                </Button>
              )}

              {scanStatus === 'FAILED' && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => apiClient.post(`/api/scanner/${websiteId}/retry`)}
                  leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                >
                  Retry Scan
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Industry Detection & AI Evidence */}
      {currentStep === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 3: Industry Classification</CardTitle>
            <CardDescription>
              Review the industry identified by AI. You have complete control to accept or modify it.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* AI Recommendation Banner */}
            {businessProfile && (
              <div className="rounded-xl border border-blue-500/30 bg-blue-950/20 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-blue-400" />
                    <span className="text-xs font-bold text-white">AI Identification Recommendation</span>
                  </div>
                  <Badge variant="info">
                    {Math.round((businessProfile.confidenceScore || 0.8) * 100)}% Confidence
                  </Badge>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {businessProfile.businessDescription || 'Identified based on semantic analysis of crawled content.'}
                </p>
                {businessProfile.aiEvidence && (
                  <p className="text-[11px] text-slate-400 italic">
                    Evidence: {businessProfile.aiEvidence}
                  </p>
                )}
              </div>
            )}

            {/* Industry Selector Grid */}
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                Select Industry Vertical
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {allIndustries.map((ind) => {
                  const isSelected = selectedIndustrySlug === ind.slug;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => setSelectedIndustrySlug(ind.slug)}
                      className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? 'border-blue-500 bg-blue-600/15 text-white shadow-lg shadow-blue-900/20'
                          : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <Building2 className={`h-4 w-4 ${isSelected ? 'text-blue-400' : 'text-slate-400'}`} />
                        {isSelected && <Check className="h-4 w-4 text-blue-400" />}
                      </div>
                      <span className="text-xs font-semibold">{ind.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Sub-Industry / Niche"
                placeholder="e.g. Consumer Electronics, Luxury Real Estate"
                value={subIndustry}
                onChange={(e) => setSubIndustry(e.target.value)}
              />

              <Input
                label="Business Model"
                placeholder="e.g. Direct-to-Consumer, B2B SaaS, Retainer"
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
              />
            </div>

            <div className="flex justify-between pt-4 border-t border-slate-800">
              <Button variant="outline" onClick={() => setCurrentStep(2)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={() => setCurrentStep(4)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Next: Business Categories
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 4: Business Categories */}
      {currentStep === 4 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 4: Business Categories</CardTitle>
            <CardDescription>
              Define the categories or service sectors applicable to this business.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-3">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
                Active Categories
              </label>

              <div className="flex flex-wrap gap-2 min-h-12 p-3 rounded-xl border border-slate-800 bg-slate-900/40">
                {categories.length === 0 ? (
                  <span className="text-xs text-slate-500">No categories added yet.</span>
                ) : (
                  categories.map((cat) => (
                    <span
                      key={cat}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/15 border border-blue-500/25 text-blue-300 text-xs font-medium"
                    >
                      <span>{cat}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCategory(cat)}
                        className="text-blue-400 hover:text-white"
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
                placeholder="Type custom category name..."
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

            <div className="flex justify-between pt-4 border-t border-slate-800">
              <Button variant="outline" onClick={() => setCurrentStep(3)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={() => setCurrentStep(5)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Next: Dynamic Fields
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 5: Dynamic Business Fields */}
      {currentStep === 5 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 5: Dynamic Business Attributes</CardTitle>
            <CardDescription>
              Attributes generated for <span className="font-semibold text-blue-400">{selectedIndustrySlug}</span>. Fill in known data or add custom fields.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <DynamicFormRenderer
              fields={dynamicFields}
              values={fieldValues}
              onChange={(key, val) => setFieldValues((prev) => ({ ...prev, [key]: val }))}
              onAddCustomField={handleAddCustomField}
            />

            <div className="flex justify-between pt-4 border-t border-slate-800">
              <Button variant="outline" onClick={() => setCurrentStep(4)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back
              </Button>
              <Button onClick={() => setCurrentStep(6)} rightIcon={<ArrowRight className="h-4 w-4" />}>
                Review & Finalize
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 6: Final Review & Save */}
      {currentStep === 6 && (
        <Card>
          <CardHeader>
            <CardTitle>Step 6: Review & Finalize Business Configuration</CardTitle>
            <CardDescription>
              Review all business data before saving to PostgreSQL. You can update this configuration anytime.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 space-y-2">
                <div className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-wider">
                  <Globe className="h-3.5 w-3.5 text-blue-400" />
                  <span>Website Profile</span>
                </div>
                <p className="text-white font-semibold text-sm">{name}</p>
                <p className="text-slate-400">{url}</p>
                <p className="text-slate-400">Country: {country}</p>
              </div>

              <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 space-y-2">
                <div className="flex items-center gap-2 text-slate-400 font-bold uppercase tracking-wider">
                  <Building2 className="h-3.5 w-3.5 text-purple-400" />
                  <span>Industry & Categories</span>
                </div>
                <p className="text-white font-semibold text-sm capitalize">{selectedIndustrySlug}</p>
                <p className="text-slate-400">Sub-Industry: {subIndustry || 'General'}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {categories.map((c) => (
                    <Badge key={c} size="sm" variant="outline">
                      {c}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Dynamic Attributes Summary */}
            <div className="p-4 rounded-xl border border-slate-800 bg-slate-900/40 space-y-3">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <Layers className="h-3.5 w-3.5 text-emerald-400" />
                <span>Configured Dynamic Attributes</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {Object.entries(fieldValues).map(([k, v]) => (
                  <div key={k} className="p-2 rounded-lg bg-slate-950/60 border border-slate-800">
                    <p className="text-[10px] text-slate-500 uppercase font-bold">{k}</p>
                    <p className="font-semibold text-white truncate">{String(v)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-800">
              <Button variant="outline" onClick={() => setCurrentStep(5)} leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back to Attributes
              </Button>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  variant="outline"
                  isLoading={isFinalizing}
                  onClick={() => handleFinalize(true)}
                >
                  Save as Draft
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
