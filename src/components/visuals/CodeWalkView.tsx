import React, { useState } from 'react';
import { Play, ChevronLeft, ChevronRight } from 'lucide-react';
import { VisualElement } from '../../lib/lesson-schema/schema.ts';

type CodeWalkProps = {
  element: Extract<VisualElement, { kind: 'code_walk' }>;
  timelineStep?: number;
  progress: number;
};

export const CodeWalkView: React.FC<CodeWalkProps> = ({ element, timelineStep, progress }) => {
  const [manualStep, setManualStep] = useState<number | null>(null);
  const frames = element.props.frames;
  const activeIdx = Math.min(
    frames.length - 1,
    Math.max(0, manualStep !== null ? manualStep : timelineStep ?? 0)
  );
  const frame = frames[activeIdx];
  const lines = element.props.code.split('\n');

  return (
    <div
      className="w-full h-full flex flex-col rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-[#FFFFFF] dark:bg-[#1C2329] overflow-hidden shadow-xs"
      style={{ opacity: Math.min(1, progress * 1.4) }}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9] dark:bg-[#222B32] text-xs">
        <div className="flex items-center gap-2 font-mono-tabular text-[#5C5850] dark:text-[#9AA5B1]">
          <span className="font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
            {element.props.language.toUpperCase()}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Step {activeIdx + 1} / {frames.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous execution step"
            onClick={() => setManualStep(Math.max(0, activeIdx - 1))}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#1A1916] dark:text-[#F3F5F7]"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next execution step"
            onClick={() => setManualStep(Math.min(frames.length - 1, activeIdx + 1))}
            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 text-[#1A1916] dark:text-[#F3F5F7]"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          {manualStep !== null && (
            <button
              type="button"
              onClick={() => setManualStep(null)}
              className="ml-1 px-2 py-0.5 rounded text-[11px] font-medium bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D]"
            >
              Sync
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 min-h-0 overflow-hidden">
        {/* Code Pane */}
        <div className="md:col-span-7 p-3 overflow-auto font-mono-tabular text-xs sm:text-[13px] leading-relaxed border-b md:border-b-0 md:border-r border-[#E2DDD3] dark:border-[#2C363F]">
          {lines.map((line, i) => {
            const lineNum = i + 1;
            const isCurrent = frame.line === lineNum;
            return (
              <div
                key={lineNum}
                className={`flex items-start gap-3 px-2 py-0.5 rounded transition-colors ${
                  isCurrent
                    ? 'bg-[#1D4ED8]/12 dark:bg-[#38BDF8]/18 text-[#1A1916] dark:text-[#F3F5F7] font-medium'
                    : 'text-[#5C5850] dark:text-[#9AA5B1]'
                }`}
              >
                <span className="w-5 text-right select-none opacity-60">{lineNum}</span>
                <span className="w-3 shrink-0 text-[#1D4ED8] dark:text-[#38BDF8]">
                  {isCurrent ? <Play className="w-3 h-3 mt-1 fill-current" /> : null}
                </span>
                <pre className="whitespace-pre-wrap break-all flex-1">{line || ' '}</pre>
              </div>
            );
          })}
        </div>

        {/* Live Stack & Memory Panel */}
        <div className="md:col-span-5 p-3 flex flex-col gap-3 overflow-auto bg-[#FAF8F3]/70 dark:bg-[#14191D]/60 text-xs">
          <div>
            <div className="text-[11px] font-semibold text-[#5C5850] dark:text-[#9AA5B1] mb-1">
              Execution Note
            </div>
            <p className="text-[#1A1916] dark:text-[#F3F5F7] leading-snug">{frame.note}</p>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-[#5C5850] dark:text-[#9AA5B1] mb-1">
              Call Stack
            </div>
            <div className="flex flex-col gap-1 font-mono-tabular">
              {frame.stack.map((item, idx) => (
                <div
                  key={idx}
                  className={`px-2 py-1 rounded border text-[11px] ${
                    idx === frame.stack.length - 1
                      ? 'border-[#1D4ED8]/40 dark:border-[#38BDF8]/40 bg-[#1D4ED8]/8 dark:bg-[#38BDF8]/12 text-[#1A1916] dark:text-[#F3F5F7]'
                      : 'border-[#E2DDD3] dark:border-[#2C363F] text-[#5C5850] dark:text-[#9AA5B1]'
                  }`}
                >
                  {item}
                </div>
              ))}
            </div>
          </div>

          {frame.variables && Object.keys(frame.variables).length > 0 && (
            <div>
              <div className="text-[11px] font-semibold text-[#5C5850] dark:text-[#9AA5B1] mb-1">
                Variables
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono-tabular">
                {Object.entries(frame.variables).map(([k, v]) => (
                  <div
                    key={k}
                    className="px-2 py-1 rounded border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] flex justify-between gap-2"
                  >
                    <span className="text-[#5C5850] dark:text-[#9AA5B1]">{k}</span>
                    <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {frame.output && (
            <div>
              <div className="text-[11px] font-semibold text-[#5C5850] dark:text-[#9AA5B1] mb-1">
                Output
              </div>
              <div className="px-2 py-1.5 rounded bg-[#1A1916] text-[#4ADE80] font-mono-tabular text-[11px]">
                {frame.output}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
