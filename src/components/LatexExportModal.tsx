import React, { useMemo, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { ChallengeTask, TriangleConstraint } from '../types/geometry';
import { generateWorksheetLatex, MPM2D_CHALLENGES } from '../data/challenges';

interface LatexExportModalProps {
  open: boolean;
  onClose: () => void;
  activeTask: ChallengeTask | null;
  customConstraint: TriangleConstraint;
  isCustomView: boolean;
}

export const LatexExportModal: React.FC<LatexExportModalProps> = ({
  open,
  onClose,
  activeTask,
  customConstraint,
  isCustomView,
}) => {
  const [scope, setScope] = useState<'current' | 'all'>('current');
  const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
  const [copied, setCopied] = useState(false);

  const latexSource = useMemo(() => {
    if (scope === 'all') {
      return generateWorksheetLatex(
        MPM2D_CHALLENGES.map((t) => ({
          title: t.title,
          constraint: t.constraint,
          reflectionPrompt: t.reflectionPrompt,
        })),
        includeAnswerKey
      );
    }

    const singleTask =
      isCustomView || !activeTask
        ? {
            title: `Custom ${customConstraint.type} Triangle Construction`,
            constraint: customConstraint,
            reflectionPrompt:
              'Verify your side lengths and interior angles using the Cosine Law or Sine Law.',
          }
        : {
            title: activeTask.title,
            constraint: activeTask.constraint,
            reflectionPrompt: activeTask.reflectionPrompt,
          };

    return generateWorksheetLatex([singleTask], includeAnswerKey);
  }, [scope, includeAnswerKey, activeTask, customConstraint, isCustomView]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(latexSource);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback copy via temporary textarea
      const el = document.createElement('textarea');
      el.value = latexSource;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="latex-export-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="latex-export-title" className="text-lg font-semibold text-slate-900">
              Teacher Worksheet Export (LaTeX)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Copy-ready Ontario MPM2D worksheet with metric (SI) constraints and optional answer key.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setScope('current')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  scope === 'current'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Current Problem
              </button>
              <button
                type="button"
                onClick={() => setScope('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  scope === 'all'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Full 7-Task Set
              </button>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeAnswerKey}
                onChange={(e) => setIncludeAnswerKey(e.target.checked)}
                className="w-4 h-4 accent-sky-700 rounded"
              />
              <span>Include teacher answer key (Cosine &amp; Sine Law values)</span>
            </label>
          </div>

          <pre className="w-full h-72 overflow-auto p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-800 leading-relaxed whitespace-pre-wrap">
            {latexSource}
          </pre>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied LaTeX' : 'Copy LaTeX'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
