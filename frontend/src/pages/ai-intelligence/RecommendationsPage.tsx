import React, { useState, useEffect, useCallback } from 'react';
import { Lightbulb, Sparkles, Check, XCircle, Clock } from 'lucide-react';
import { aiIntelligenceApi, AIHeaderNav, WebsiteOption } from './aiService';
import apiClient from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { useToast } from '../../components/ui/Toast';

export const RecommendationsPage: React.FC = () => {
  const [websites, setWebsites] = useState<WebsiteOption[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const toast = useToast();

  useEffect(() => {
    apiClient.get('/api/websites').then((res) => {
      const sites = res.data.data || [];
      setWebsites(sites);
      if (sites.length > 0) setSelectedWebsiteId(sites[0].id);
      else setLoading(false);
    });
  }, []);

  const loadRecommendations = useCallback(async () => {
    if (!selectedWebsiteId) return;
    setLoading(true);
    try {
      const res = await aiIntelligenceApi.listRecommendations(selectedWebsiteId, {
        priority: priorityFilter !== 'ALL' ? priorityFilter : undefined,
      });
      setRecommendations(res.data.data?.recommendations || []);
    } catch {
      setRecommendations([]);
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId, priorityFilter]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  const handleGenerate = async () => {
    if (!selectedWebsiteId) return;
    setGenerating(true);
    try {
      const res = await aiIntelligenceApi.generateRecommendations(selectedWebsiteId, '30d');
      setRecommendations(res.data.data?.recommendations || []);
      toast.success('Generated data-backed business recommendations');
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to generate recommendations');
    } finally {
      setGenerating(false);
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await aiIntelligenceApi.updateRecommendationStatus(id, status);
      toast.success(`Recommendation marked ${status.toLowerCase().replace('_', ' ')}`);
      await loadRecommendations();
    } catch {
      toast.error('Failed to update recommendation status');
    }
  };

  return (
    <div className="space-y-6 text-left">
      <AIHeaderNav
        title="Recommendations"
        subtitle="Actionable CRO, CTA, content & lead-generation improvements supported by actual site analytics."
        websites={websites}
        selectedWebsiteId={selectedWebsiteId}
        onSelectWebsite={setSelectedWebsiteId}
        rightActions={
          <div className="flex items-center gap-2">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="h-9 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 text-xs text-zinc-800 dark:text-zinc-200"
            >
              <option value="ALL">All Priorities</option>
              <option value="HIGH">High Priority</option>
              <option value="MEDIUM">Medium Priority</option>
              <option value="LOW">Low Priority</option>
            </select>
            <Button
              onClick={handleGenerate}
              isLoading={generating}
              disabled={!selectedWebsiteId}
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Generate Recommendations
            </Button>
          </div>
        }
      />

      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading recommendations...</Card>
      ) : recommendations.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Lightbulb className="h-8 w-8 mx-auto text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            No recommendations generated yet
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Generate prioritized recommendations grounded in your website&apos;s page views, bounce rates, funnel drop-offs, and industry context.
          </p>
          <Button onClick={handleGenerate} isLoading={generating} size="sm">
            Generate Now
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {recommendations.map((rec: any) => (
            <Card key={rec.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        rec.priority === 'HIGH' ? 'danger' : rec.priority === 'MEDIUM' ? 'warning' : 'outline'
                      }
                      size="sm"
                    >
                      {rec.priority} PRIORITY
                    </Badge>
                    <Badge variant="info" size="sm">{rec.category}</Badge>
                    {rec.relatedPage && (
                      <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                        {rec.relatedPage}
                      </span>
                    )}
                    <Badge
                      variant={rec.status === 'APPLIED' ? 'success' : rec.status === 'DISMISSED' ? 'outline' : 'purple'}
                      size="sm"
                    >
                      {rec.status}
                    </Badge>
                  </div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-white pt-1">{rec.title}</h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {rec.status !== 'IN_PROGRESS' && rec.status !== 'APPLIED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleStatusChange(rec.id, 'IN_PROGRESS')}
                      leftIcon={<Clock className="h-3 w-3" />}
                    >
                      In Progress
                    </Button>
                  )}
                  {rec.status !== 'APPLIED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleStatusChange(rec.id, 'APPLIED')}
                      leftIcon={<Check className="h-3 w-3 text-emerald-500" />}
                    >
                      Mark Applied
                    </Button>
                  )}
                  {rec.status !== 'DISMISSED' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleStatusChange(rec.id, 'DISMISSED')}
                      leftIcon={<XCircle className="h-3 w-3 text-zinc-400" />}
                    >
                      Dismiss
                    </Button>
                  )}
                </div>
              </div>

              <p className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">{rec.description}</p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1 text-xs">
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Data Reason</p>
                  <p className="text-zinc-700 dark:text-zinc-300">{rec.reason}</p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Expected Benefit</p>
                  <p className="text-emerald-700 dark:text-emerald-400 font-medium">{rec.expectedBenefit}</p>
                </div>
                <div className="p-3 rounded-lg bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Suggested Action</p>
                  <p className="text-zinc-800 dark:text-zinc-200">{rec.suggestedAction}</p>
                </div>
              </div>

              {rec.supportingData && Object.keys(rec.supportingData).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  <span className="text-zinc-500 font-medium">Supporting Analytics:</span>
                  {Object.entries(rec.supportingData).map(([k, v]) => (
                    <span
                      key={k}
                      className="font-mono px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300"
                    >
                      {k}: {String(v)}
                    </span>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
