import React, { useState, useEffect, useCallback } from 'react';
import { Briefcase, Sparkles, Target, Layers, CheckCircle2 } from 'lucide-react';
import { aiIntelligenceApi, AIHeaderNav, WebsiteOption } from './aiService';
import apiClient from '../../services/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export const BusinessUnderstandingPage: React.FC = () => {
  const [websites, setWebsites] = useState<WebsiteOption[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [context, setContext] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);

  const toast = useToast();

  useEffect(() => {
    apiClient.get('/api/websites').then((res) => {
      const sites = res.data.data || [];
      setWebsites(sites);
      if (sites.length > 0) setSelectedWebsiteId(sites[0].id);
      else setLoading(false);
    });
  }, []);

  const loadContext = useCallback(async () => {
    if (!selectedWebsiteId) return;
    setLoading(true);
    try {
      const res = await aiIntelligenceApi.getBusinessContext(selectedWebsiteId);
      setContext(res.data.data?.context || null);
    } catch {
      setContext(null);
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const handleAnalyze = async () => {
    if (!selectedWebsiteId) return;
    setAnalyzing(true);
    try {
      const res = await aiIntelligenceApi.analyzeBusinessContext(selectedWebsiteId);
      setContext(res.data.data?.context || null);
      const meta = res.data.data?.aiMeta;
      toast.success(
        meta?.is_llm_generated
          ? `Business Context generated via ${meta.provider_used}`
          : 'Business Context built via deterministic engine (configure OPENAI_API_KEY for LLM enrichment)'
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to generate Business Context');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <AIHeaderNav
        title="Business Understanding"
        subtitle="AI-synthesized domain understanding combining crawl output, business config, and dynamic fields."
        websites={websites}
        selectedWebsiteId={selectedWebsiteId}
        onSelectWebsite={setSelectedWebsiteId}
        rightActions={
          <Button
            onClick={handleAnalyze}
            isLoading={analyzing}
            disabled={!selectedWebsiteId}
            size="sm"
            leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          >
            {context ? 'Re-analyze Business' : 'Generate Business Context'}
          </Button>
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading Business Context...</Card>
      ) : !context ? (
        <Card className="p-10 text-center space-y-3">
          <Briefcase className="h-8 w-8 mx-auto text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            No Business Context generated yet
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Click &ldquo;Generate Business Context&rdquo; to synthesize this website&apos;s scanned structure, industry configuration, products, and custom attributes into structured KPIs and goals.
          </p>
          <Button onClick={handleAnalyze} isLoading={analyzing} size="sm">
            Analyze Now
          </Button>
        </Card>
      ) : (
        <div className="space-y-5">
          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Badge variant="info">{context.businessModel}</Badge>
                <Badge variant="outline">Confidence: {Math.round((context.confidenceScore || 0.8) * 100)}%</Badge>
                <Badge variant={context.providerUsed?.includes('fallback') ? 'warning' : 'success'}>
                  {context.providerUsed}
                </Badge>
              </div>
              <span className="text-[11px] text-zinc-500">
                Generated: {new Date(context.generatedAt).toLocaleString()}
              </span>
            </div>
            <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
              {context.industrySummary}
            </p>
            {context.siteStructureSummary && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-2">
                <span className="font-medium text-zinc-700 dark:text-zinc-300">Site Structure: </span>
                {context.siteStructureSummary}
              </p>
            )}
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-blue-600" />
                  <span>Target Audience &amp; Goals</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-2">
                    Target Audience Segments
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(context.targetAudienceJson || []).map((aud: string, i: number) => (
                      <Badge key={i} variant="outline">{aud}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-2">
                    Primary Business Goals
                  </p>
                  <ul className="space-y-1.5 text-xs text-zinc-700 dark:text-zinc-300">
                    {(context.businessGoalsJson || []).map((g: string, i: number) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{g}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-blue-600" />
                  <span>Products, Services &amp; Signals</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-2">
                    Offerings Catalog
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(context.productsAndServicesJson || []).map((item: string, i: number) => (
                      <Badge key={i} variant="info">{item}</Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 mb-2">
                    Dynamic Business Configuration Signals
                  </p>
                  <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                    {(context.configSignalsJson || []).map((sig: string, i: number) => (
                      <li key={i} className="font-mono text-[11px] bg-zinc-50 dark:bg-zinc-900 px-2.5 py-1 rounded border border-zinc-200 dark:border-zinc-800">
                        {sig}
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Industry-Specific KPIs</CardTitle>
              <CardDescription>Recommended success metrics aligned to your business profile.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {(context.kpisJson || []).map((kpi: any, i: number) => (
                  <div key={i} className="p-4 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60 space-y-1.5">
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-white">{kpi.name}</h4>
                    <p className="text-[11px] font-mono text-blue-600 dark:text-blue-400">{kpi.target_focus}</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{kpi.why_it_matters}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
