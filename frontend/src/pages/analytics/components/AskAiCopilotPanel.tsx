import React, { useState } from 'react';
import { Sparkles, Send, X } from 'lucide-react';
import apiClient from '../../../services/api';
import { Button } from '../../../components/ui/Button';
import { Card, CardContent } from '../../../components/ui/Card';

interface AskAiCopilotPanelProps {
  websiteId: string;
  range: string;
}

const QUICK_PROMPTS = [
  'Why is my bounce rate high and which page drops most users?',
  'Which traffic source brings the best engagement and conversions?',
  'How are my conversion funnel and CTAs performing?',
  'Are there any JS errors or slow loading pages?',
];

export const AskAiCopilotPanel: React.FC<AskAiCopilotPanelProps> = ({ websiteId, range }) => {
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState<{
    question: string;
    answer: string;
    highlights: string[];
    suggestedActions: string[];
    provider?: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAsk = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || !websiteId) return;
    if (promptText) setQuestion(promptText);
    setAsking(true);
    setErrorMsg('');
    try {
      const res = await apiClient.post('/api/analytics/ask', {
        websiteId,
        question: q,
        range,
      });
      setResult(res.data.data);
    } catch {
      setErrorMsg('Could not analyze metrics right now. Please try again.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <Card className="border-blue-200/70 dark:border-blue-500/20 bg-gradient-to-r from-blue-50/50 via-white to-white dark:from-blue-950/20 dark:via-zinc-900 dark:to-zinc-900">
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="flex items-center gap-2 shrink-0 text-xs font-semibold text-blue-700 dark:text-blue-400">
            <Sparkles className="h-4 w-4" />
            <span>Ask Analytics AI</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex flex-1 items-center gap-2"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask anything about traffic, bounce rate, funnels, CTAs, or errors..."
              className="flex-1 h-8 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 text-xs text-zinc-900 dark:text-white placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
            />
            <Button
              type="submit"
              size="sm"
              isLoading={asking}
              disabled={!websiteId || question.trim().length < 3}
              leftIcon={<Send className="h-3.5 w-3.5" />}
            >
              Ask
            </Button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => handleAsk(qp)}
              disabled={asking || !websiteId}
              className="px-2.5 py-1 rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            >
              {qp}
            </button>
          ))}
        </div>

        {errorMsg && <p className="text-xs text-rose-600 dark:text-rose-400">{errorMsg}</p>}

        {result && (
          <div className="p-3.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 space-y-2.5 text-xs relative">
            <button
              type="button"
              onClick={() => setResult(null)}
              className="absolute top-2.5 right-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
              aria-label="Close AI answer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <p className="font-medium text-zinc-900 dark:text-white pr-6 leading-relaxed">{result.answer}</p>
            {result.highlights?.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {result.highlights.map((h, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 text-[11px]"
                  >
                    {h}
                  </span>
                ))}
              </div>
            )}
            {result.suggestedActions?.length > 0 && (
              <ul className="space-y-1 text-[11px] text-zinc-600 dark:text-zinc-400 list-disc pl-4">
                {result.suggestedActions.map((act, i) => (
                  <li key={i}>{act}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
