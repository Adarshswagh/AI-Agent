import React, { useState, useEffect, useCallback } from 'react';
import { Sliders, Sparkles, Plus, ShieldCheck, Check, X, Trash2 } from 'lucide-react';
import { aiIntelligenceApi, AIHeaderNav, WebsiteOption } from './aiService';
import apiClient from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Textarea } from '../../components/ui/Textarea';
import { useToast } from '../../components/ui/Toast';

export const PersonalizationPage: React.FC = () => {
  const [websites, setWebsites] = useState<WebsiteOption[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [rules, setRules] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [suggesting, setSuggesting] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [targetSegment, setTargetSegment] = useState('NEW_VISITOR');
  const [actionType, setActionType] = useState('CTA_OVERRIDE');
  const [headline, setHeadline] = useState('');
  const [ctaText, setCtaText] = useState('');
  const [relatedPage, setRelatedPage] = useState('/');
  const [creating, setCreating] = useState(false);

  const toast = useToast();

  useEffect(() => {
    apiClient.get('/api/websites').then((res) => {
      const sites = res.data.data || [];
      setWebsites(sites);
      if (sites.length > 0) setSelectedWebsiteId(sites[0].id);
      else setLoading(false);
    });
  }, []);

  const loadRules = useCallback(async () => {
    if (!selectedWebsiteId) return;
    setLoading(true);
    try {
      const res = await aiIntelligenceApi.listPersonalizationRules(selectedWebsiteId);
      setRules(res.data.data?.rules || []);
    } catch {
      setRules([]);
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId]);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleSuggest = async () => {
    if (!selectedWebsiteId) return;
    setSuggesting(true);
    try {
      await aiIntelligenceApi.suggestPersonalizationRules(selectedWebsiteId, '30d');
      toast.success('AI personalization suggestions created (awaiting Owner approval)');
      await loadRules();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to suggest rules');
    } finally {
      setSuggesting(false);
    }
  };

  const handleReview = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    try {
      await aiIntelligenceApi.reviewPersonalizationRule(id, decision, decision === 'APPROVED');
      toast.success(`Rule ${decision === 'APPROVED' ? 'approved & activated' : 'rejected'}`);
      await loadRules();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Only workspace Owners/Admins can approve rules');
    }
  };

  const handleToggle = async (id: string, nextState: boolean) => {
    try {
      await aiIntelligenceApi.togglePersonalizationRule(id, nextState);
      toast.success(`Rule ${nextState ? 'enabled' : 'disabled'}`);
      await loadRules();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Rule must be approved before enabling');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await aiIntelligenceApi.deletePersonalizationRule(id);
      toast.success('Rule deleted');
      await loadRules();
    } catch {
      toast.error('Failed to delete rule');
    }
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWebsiteId) return;
    setCreating(true);
    try {
      await aiIntelligenceApi.createPersonalizationRule(selectedWebsiteId, {
        name,
        description,
        targetSegment,
        actionType,
        actionPayload: { headline, ctaText },
        relatedPage: relatedPage || '/',
        conditions: { consentRequired: true },
      });
      toast.success('Custom personalization rule added for review');
      setIsModalOpen(false);
      setName('');
      setDescription('');
      setHeadline('');
      setCtaText('');
      await loadRules();
    } catch (err: any) {
      toast.error(err?.response?.data?.error?.message || 'Failed to create rule');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6 text-left">
      <AIHeaderNav
        title="Dynamic Personalization"
        subtitle="Consent-respecting segment rules with mandatory business owner approval before live activation."
        websites={websites}
        selectedWebsiteId={selectedWebsiteId}
        onSelectWebsite={setSelectedWebsiteId}
        rightActions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsModalOpen(true)}
              disabled={!selectedWebsiteId}
              leftIcon={<Plus className="h-3.5 w-3.5" />}
            >
              Custom Rule
            </Button>
            <Button
              size="sm"
              onClick={handleSuggest}
              isLoading={suggesting}
              disabled={!selectedWebsiteId}
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
            >
              Suggest AI Rules
            </Button>
          </div>
        }
      />

      <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 flex items-start sm:items-center gap-2.5 text-xs text-blue-800 dark:text-blue-200">
        <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" />
        <span>
          <strong>Governance &amp; Privacy Guardrail:</strong> AI-suggested rules start in <code className="font-mono">PENDING_REVIEW</code> and stay disabled until approved by a workspace Owner/Admin. The SDK fetches active rules via <code className="font-mono">WebPilot.getPersonalizations()</code> only when visitor consent is granted.
        </span>
      </div>

      {loading ? (
        <Card className="p-8 text-center text-xs text-zinc-500">Loading personalization rules...</Card>
      ) : rules.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Sliders className="h-8 w-8 mx-auto text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            No personalization rules configured yet
          </h3>
          <p className="text-xs text-zinc-500 max-w-md mx-auto">
            Let AI analyze your visitor device mix, traffic sources, and new/returning ratio to propose privacy-safe personalization rules for your review.
          </p>
          <Button onClick={handleSuggest} isLoading={suggesting} size="sm">
            Suggest Personalization Rules
          </Button>
        </Card>
      ) : (
        <div className="space-y-4">
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {rules.map((rule: any) => (
            <Card key={rule.id} className="p-5 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info" size="sm">{rule.targetSegment}</Badge>
                    <Badge variant="outline" size="sm">{rule.actionType}</Badge>
                    <Badge
                      variant={
                        rule.approvalStatus === 'APPROVED'
                          ? 'success'
                          : rule.approvalStatus === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                      size="sm"
                    >
                      {rule.approvalStatus}
                    </Badge>
                    {rule.isEnabled && <Badge variant="purple" size="sm">LIVE ON SITE</Badge>}
                    {rule.relatedPage && (
                      <span className="font-mono text-[11px] text-zinc-500">{rule.relatedPage}</span>
                    )}
                  </div>
                  <h3 className="text-base font-semibold text-zinc-900 dark:text-white pt-1">{rule.name}</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">{rule.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rule.approvalStatus === 'PENDING_REVIEW' && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => handleReview(rule.id, 'APPROVED')}
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                      >
                        Approve &amp; Enable
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleReview(rule.id, 'REJECTED')}
                        leftIcon={<X className="h-3.5 w-3.5" />}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {rule.approvalStatus === 'APPROVED' && (
                    <Button
                      size="sm"
                      variant={rule.isEnabled ? 'outline' : 'primary'}
                      onClick={() => handleToggle(rule.id, !rule.isEnabled)}
                    >
                      {rule.isEnabled ? 'Disable Rule' : 'Enable Rule'}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleDelete(rule.id)}
                    aria-label="Delete rule"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-zinc-400 hover:text-rose-500" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Payload &amp; Content Preview</p>
                  <pre className="font-mono text-[11px] text-zinc-800 dark:text-zinc-200 overflow-x-auto">
                    {JSON.stringify(rule.actionPayload, null, 2)}
                  </pre>
                </div>
                <div className="p-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/60">
                  <p className="text-[11px] font-medium text-zinc-500 mb-1">Evidence &amp; Rationale</p>
                  <p className="text-zinc-700 dark:text-zinc-300">{rule.reason}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create Custom Personalization Rule"
        description="Rules require approval before they are served through the Tracking SDK."
      >
        <form onSubmit={handleCreateCustom} className="space-y-4">
          <Input
            label="Rule Name"
            required
            placeholder="e.g. Returning Visitor Fast Quote CTA"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Textarea
            label="Description"
            required
            placeholder="Describe who sees this personalization and why"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Target Segment"
              value={targetSegment}
              onChange={(e) => setTargetSegment(e.target.value)}
              options={[
                { label: 'New Visitors', value: 'NEW_VISITOR' },
                { label: 'Returning Visitors', value: 'RETURNING_VISITOR' },
                { label: 'Mobile Devices', value: 'MOBILE' },
                { label: 'Desktop Devices', value: 'DESKTOP' },
                { label: 'Referral Traffic', value: 'REFERRAL' },
                { label: 'High Interest', value: 'HIGH_INTENT' },
              ]}
            />
            <Select
              label="Action Type"
              value={actionType}
              onChange={(e) => setActionType(e.target.value)}
              options={[
                { label: 'CTA Override', value: 'CTA_OVERRIDE' },
                { label: 'Banner Message', value: 'BANNER_MESSAGE' },
                { label: 'Content Recommendation', value: 'CONTENT_RECOMMENDATION' },
                { label: 'Hero Subtitle', value: 'HERO_SUBTITLE' },
              ]}
            />
          </div>
          <Input
            label="Target Page Path"
            value={relatedPage}
            onChange={(e) => setRelatedPage(e.target.value)}
            placeholder="/ or *"
          />
          <Input
            label="Personalized Headline / Message"
            required
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Welcome back — Book a 15-min consultation"
          />
          <Input
            label="Personalized CTA Label"
            required
            value={ctaText}
            onChange={(e) => setCtaText(e.target.value)}
            placeholder="Get Custom Quote"
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={creating}>
              Create Rule
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
