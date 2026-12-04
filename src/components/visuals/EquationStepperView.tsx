import React, { useState } from 'react';
import katex from 'katex';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { VisualElement } from '../../lib/lesson-schema/schema.ts';

type EquationProps = {
  element: Extract<VisualElement, { kind: 'equation' }>;
  activeStep?: number;
  activeSegmentIndex?: number;
  progress: number;
};

export const EquationStepperView: React.FC<EquationProps> = ({
  element,
  activeStep,
  activeSegmentIndex,
  progress,
}) => {
  const steps = element.props.steps;
  const [manualStep, setManualStep] = useState<number | null>(null);

  const syncedStep =
    activeStep !== undefined
      ? activeStep
      : activeSegmentIndex !== undefined
      ? Math.min(steps.length - 1, activeSegmentIndex)
      : Math.max(0, Math.ceil(progress * steps.length) - 1);

  const focusedIdx = Math.min(
    steps.length - 1,
    Math.max(0, manualStep !== null ? manualStep : syncedStep)
  );
  const visibleCount = manualStep !== null ? steps.length : Math.min(steps.length, focusedIdx + 1);

  return (
    <div
      className="w-full h-full flex flex-col rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#FFFFFF]/95 dark:bg-[#1C2329]/95 overflow-hidden shadow-xs"
      style={{ opacity: Math.min(1, progress * 1.5) }}
    >
      {/* Interactive Derivation Controls */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9] dark:bg-[#222B32] text-[11px] shrink-0">
        <span className="font-mono-tabular font-semibold text-[#5C5850] dark:text-[#9AA5B1]">
          Step {focusedIdx + 1} / {steps.length}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous equation step"
            onClick={() => setManualStep(Math.max(0, focusedIdx - 1))}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#1A1916] dark:text-[#F3F5F7] cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next equation step"
            onClick={() => setManualStep(Math.min(steps.length - 1, focusedIdx + 1))}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#1A1916] dark:text-[#F3F5F7] cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          {manualStep !== null && (
            <button
              type="button"
              onClick={() => setManualStep(null)}
              className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D] font-semibold cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Sync
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col justify-center gap-2.5 p-3.5 overflow-auto">
        {steps.slice(0, visibleCount).map((step, idx) => {
          const isFocused = idx === focusedIdx;
          let html = step.latex;
          try {
            html = katex.renderToString(step.latex, {
              throwOnError: false,
              displayMode: true,
            });
          } catch {
            html = step.latex;
          }
          return (
            <button
              key={step.id}
              type="button"
              onClick={() => setManualStep(idx)}
              className={`w-full text-start flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-lg transition-colors cursor-pointer ${
                isFocused
                  ? 'bg-[#1D4ED8]/8 dark:bg-[#38BDF8]/12 border border-[#1D4ED8]/35 dark:border-[#38BDF8]/40'
                  : 'border border-transparent hover:bg-[#FAF8F3] dark:hover:bg-[#14191D]/60'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`font-mono-tabular text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${
                    isFocused
                      ? 'bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D]'
                      : 'text-[#5C5850] dark:text-[#9AA5B1]'
                  }`}
                >
                  {idx + 1}
                </span>
                <div
                  dir="ltr"
                  className="text-base sm:text-lg text-[#1A1916] dark:text-[#F3F5F7] overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              </div>
              {step.note && (
                <span dir="auto" className="text-xs text-[#5C5850] dark:text-[#9AA5B1] sm:text-end shrink-0 max-w-[46%]">
                  {step.note}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
