import React, { useMemo, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { InkColor, Scene, VisualElement } from '../lib/lesson-schema/schema.ts';
import {
  LANDSCAPE_STAGE,
  PORTRAIT_STAGE,
  SolvedElement,
  solveSceneLayout,
} from '../lib/layout/solver.ts';
import {
  roughCircleLoopPath,
  roughRectPath,
  roughUnderlinePath,
} from '../lib/stage-engine/rough-draw.ts';
import {
  CompiledSceneTimeline,
  evaluateStageAtTime,
} from '../lib/stage-engine/timeline.ts';
import { sanitizeVectorSvg } from '../lib/visuals/svg-sanitizer.ts';
import { CodeWalkView } from './visuals/CodeWalkView.tsx';
import { EquationStepperView } from './visuals/EquationStepperView.tsx';
import { StructuredDiagramView } from './visuals/StructuredDiagramView.tsx';
import { SimulationView } from './visuals/SimulationView.tsx';
import { Scene3DView } from './visuals/Scene3DView.tsx';
import { GeoMapView } from './visuals/GeoMapView.tsx';
import { WhiteboardSketchView } from './visuals/WhiteboardSketchView.tsx';
import { InteractiveLabView } from './visuals/InteractiveLabView.tsx';

interface StageCanvasProps {
  scene: Scene;
  timeline: CompiledSceneTimeline;
  currentTimeMs: number;
  isDark: boolean;
  isPlaying?: boolean;
  portraitMode?: boolean;
  reducedMotion?: boolean;
  showDebugOverlay?: boolean;
  syncDriftMs?: number;
  audioProvider?: string;
}

function getInkStroke(ink: InkColor, isDark: boolean): string {
  if (isDark) {
    switch (ink) {
      case 'blue':
        return '#38BDF8';
      case 'red':
        return '#FB923C';
      case 'green':
        return '#4ADE80';
      case 'black':
      default:
        return '#F3F5F7';
    }
  }
  switch (ink) {
    case 'blue':
      return '#1D4ED8';
    case 'red':
      return '#C2410C';
    case 'green':
      return '#15803D';
    case 'black':
    default:
      return '#1A1916';
  }
}

export const StageCanvas: React.FC<StageCanvasProps> = ({
  scene,
  timeline,
  currentTimeMs,
  isDark,
  isPlaying = true,
  portraitMode = false,
  reducedMotion = false,
  showDebugOverlay = false,
  syncDriftMs = 0,
  audioProvider = 'ready',
}) => {
  const viewport = portraitMode ? PORTRAIT_STAGE : LANDSCAPE_STAGE;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [manualSvgPart, setManualSvgPart] = useState<Record<string, string | null>>({});
  const [manualHotspot, setManualHotspot] = useState<Record<string, string | null>>({});

  const layout = useMemo(() => solveSceneLayout(scene, viewport), [scene, viewport]);
  const frame = useMemo(
    () => evaluateStageAtTime(timeline, layout, currentTimeMs, reducedMotion),
    [timeline, layout, currentTimeMs, reducedMotion]
  );

  const solvedById = useMemo(
    () => new Map<string, SolvedElement>(layout.solved.map((s) => [s.element.id, s])),
    [layout]
  );

  // Track exact hotspot/part/step coordinates so the teacher's smartboard touch cursor aims right at the active piece
  let pointerTarget = { ...frame.markerTip };
  let pointerCallout: string | null = null;
  const pointGesture = frame.activeGestures.find((g) => g.action === 'point' && g.progress > 0.02);
  if (pointGesture && pointGesture.partId) {
    const targetSolved = solvedById.get(pointGesture.targetElementId);
    if (targetSolved?.element.kind === 'image') {
      const hs = targetSolved.element.props.hotspots?.find((h) => h.id === pointGesture.partId);
      if (hs) {
        pointerTarget = {
          x: targetSolved.box.x + (hs.xPct / 100) * targetSolved.box.w,
          y: targetSolved.box.y + (hs.yPct / 100) * targetSolved.box.h,
          visible: true,
          gesture: 'point',
        };
        pointerCallout = hs.label;
      }
    } else if (targetSolved?.element.kind === 'whiteboard_sketch') {
      const item = targetSolved.element.props.items.find((it) => it.id === pointGesture.partId);
      if (item) {
        const cx =
          item.type === 'arrow' || item.type === 'curve' || item.type === 'line'
            ? (item.x + (item.x2 ?? item.x + 80)) / 2
            : item.x + (item.w ?? 60) * 0.5;
        const cy =
          item.type === 'arrow' || item.type === 'curve' || item.type === 'line'
            ? (item.y + (item.y2 ?? item.y)) / 2
            : item.y + (item.h ?? 30) * 0.5;
        pointerTarget = {
          x: targetSolved.box.x + (Math.max(20, Math.min(460, cx)) / 480) * targetSolved.box.w,
          y: targetSolved.box.y + (Math.max(24, Math.min(280, cy)) / 300) * targetSolved.box.h,
          visible: true,
          gesture: 'point',
        };
        pointerCallout = item.label || null;
      }
    } else if (targetSolved?.element.kind === 'flow') {
      const idx = targetSolved.element.props.nodes.findIndex((n) => n.id === pointGesture.partId);
      if (idx >= 0) {
        const count = targetSolved.element.props.nodes.length;
        const isVert = targetSolved.element.props.direction === 'vertical';
        pointerTarget = {
          x: isVert
            ? targetSolved.box.x + targetSolved.box.w * 0.5
            : targetSolved.box.x + ((idx + 0.5) / count) * targetSolved.box.w,
          y: isVert
            ? targetSolved.box.y + ((idx + 0.5) / count) * targetSolved.box.h
            : targetSolved.box.y + targetSolved.box.h * 0.5,
          visible: true,
          gesture: 'point',
        };
        pointerCallout = targetSolved.element.props.nodes[idx].label;
      }
    } else if (targetSolved?.element.kind === 'vector_svg') {
      const partKeys = Object.keys(targetSolved.element.props.partLabels ?? {});
      const idx = Math.max(0, partKeys.indexOf(pointGesture.partId));
      const count = Math.max(1, partKeys.length);
      pointerTarget = {
        x: targetSolved.box.x + ((idx + 0.5) / count) * targetSolved.box.w,
        y: targetSolved.box.y + targetSolved.box.h * (idx % 2 === 0 ? 0.38 : 0.56),
        visible: true,
        gesture: 'point',
      };
      pointerCallout = targetSolved.element.props.partLabels?.[pointGesture.partId] || null;
    }
  } else if (frame.markerTip.gesture === 'step' && frame.markerTip.targetElementId) {
    const targetSolved = solvedById.get(frame.markerTip.targetElementId);
    const stepIdx = frame.activeStepByElement.get(frame.markerTip.targetElementId) ?? 0;
    if (targetSolved?.element.kind === 'equation') {
      const total = Math.max(1, targetSolved.element.props.steps.length);
      pointerTarget = {
        x: targetSolved.box.x + targetSolved.box.w * 0.65,
        y: targetSolved.box.y + 42 + ((stepIdx + 0.4) / total) * Math.max(80, targetSolved.box.h - 70),
        visible: true,
        gesture: 'step',
      };
    } else if (targetSolved?.element.kind === 'interactive_lab') {
      const presets = targetSolved.element.props.presets;
      const preset = presets[Math.min(presets.length - 1, stepIdx)];
      pointerTarget = {
        x: targetSolved.box.x + targetSolved.box.w * 0.62,
        y: targetSolved.box.y + 24,
        visible: true,
        gesture: 'step',
      };
      pointerCallout = preset?.label || null;
    }
  }

  // Crisp editorial kinetic typography scaled proportionally to the virtual stage (100cqi === viewport.width)
  const renderTypography = (item: SolvedElement, progress: number) => {
    const el = item.element as Extract<VisualElement, { kind: 'handwriting' }>;
    const stroke = getInkStroke(el.ink, isDark);
    const isRtl = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(el.props.text);
    const revealPct = reducedMotion ? 100 : Math.min(100, Math.round(progress * 105));
    const fadeOpacity = reducedMotion ? 1 : Math.min(1, progress * 1.8);
    const slideY = reducedMotion ? 0 : (1 - Math.min(1, progress * 1.4)) * 5;
    const isTitle = el.region === 'title' || el.props.size === 'title';
    const isFooter = el.region === 'footer';
    const isBodyCallout = !isTitle && !isFooter;

    const cqiSize = ((item.fontSize * (isRtl ? 0.88 : 1)) / viewport.width) * 100;
    const minPx = portraitMode ? 10 : isTitle ? 12 : 10;
    const fontSizeExpr = `clamp(${minPx}px, ${cqiSize.toFixed(2)}cqi, ${Math.round(
      item.fontSize * 1.04
    )}px)`;

    const activeClip =
      reducedMotion || progress >= 0.96
        ? undefined
        : isRtl
        ? `inset(-40px 0 -40px ${Math.max(0, 100 - revealPct)}%)`
        : `inset(-40px ${Math.max(0, 100 - revealPct)}% -40px 0)`;

    const style: React.CSSProperties = {
      left: `${(item.box.x / viewport.width) * 100}%`,
      top: `${(item.box.y / viewport.height) * 100}%`,
      width: `${(item.box.w / viewport.width) * 100}%`,
      height: `${(item.box.h / viewport.height) * 100}%`,
      opacity: fadeOpacity,
      transform: `translateY(${slideY.toFixed(1)}px)`,
      color: stroke,
      clipPath: activeClip,
    };

    const alignClass =
      el.props.align === 'center'
        ? 'text-center justify-center'
        : isRtl || el.props.align === 'right'
        ? 'text-right justify-end'
        : 'text-left justify-start';

    const fontWeightClass = isTitle
      ? `${isRtl ? 'font-urdu-display' : 'font-display'} font-bold tracking-tight text-balance`
      : el.props.size === 'heading'
      ? `${isRtl ? 'font-urdu-display' : 'font-display'} font-semibold tracking-tight`
      : 'font-semibold text-balance';

    return (
      <div
        key={el.id}
        style={style}
        dir={isRtl ? 'rtl' : 'ltr'}
        aria-label={el.altText}
        className={`absolute flex items-center ${alignClass} px-2 overflow-visible`}
      >
        <div
          className={`relative ${
            isBodyCallout
              ? 'inline-block max-w-full px-3.5 py-1.5 rounded-xl border border-[#E2DDD3]/90 dark:border-[#2C363F]/90 bg-white/95 dark:bg-[#1C2329]/95 shadow-2xs'
              : isFooter
              ? 'inline-block max-w-full px-3 py-0.5 border-b-2 border-[#15803D]/40 dark:border-[#4ADE80]/40'
              : 'w-full'
          } ${fontWeightClass}`}
          style={{
            fontSize: fontSizeExpr,
            lineHeight: isRtl ? 1.65 : isTitle ? 1.18 : 1.25,
          }}
        >
          <span>{el.props.text}</span>
          {el.props.crossedOut && progress > 0.72 && (
            <span
              className="absolute left-0 right-0 top-1/2 h-[3px] rounded-full bg-[#C2410C] dark:bg-[#FB923C]"
              style={{
                transform: 'translateY(-50%) rotate(-1.2deg)',
                opacity: Math.min(1, (progress - 0.72) * 3.6),
              }}
            />
          )}
        </div>
      </div>
    );
  };

  const renderShapeOrArrow = (item: SolvedElement, progress: number) => {
    const el = item.element;
    const stroke = getInkStroke(el.ink, isDark);

    if (el.kind === 'arrow') {
      const from = solvedById.get(el.props.fromId);
      const to = solvedById.get(el.props.toId);
      if (!from || !to) return null;
      const x1 = from.box.x + from.box.w / 2;
      const y1 = from.box.y + from.box.h / 2;
      const x2 = to.box.x + to.box.w / 2;
      const y2 = to.box.y + to.box.h / 2;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 + (el.props.curved ? -42 : 0);
      const pathD = `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
      const markerId = `vec-arrow-${el.id}`;

      return (
        <g key={el.id} opacity={progress} aria-label={el.altText}>
          <defs>
            <marker id={markerId} markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill={stroke} />
            </marker>
          </defs>
          <path
            d={pathD}
            fill="none"
            stroke={stroke}
            strokeWidth={2.8}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={100 * (1 - progress)}
            markerEnd={progress > 0.7 ? `url(#${markerId})` : undefined}
          />
          {!reducedMotion && progress > 0.85 && (
            <circle r="4" fill={isDark ? '#FB923C' : '#C2410C'}>
              <animateMotion dur="1.8s" repeatCount="indefinite" path={pathD} />
            </circle>
          )}
          {el.props.label && progress > 0.6 && (
            <g transform={`translate(${mx.toFixed(1)}, ${(my - 10).toFixed(1)})`}>
              <rect
                x={-(el.props.label.length * 3.8 + 10)}
                y="-11"
                width={el.props.label.length * 7.6 + 20}
                height="20"
                rx="6"
                fill={isDark ? '#1C2329' : '#FFFFFF'}
                stroke={stroke}
                strokeOpacity="0.4"
              />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="600"
                fill={stroke}
              >
                {el.props.label}
              </text>
            </g>
          )}
        </g>
      );
    }

    if (el.kind === 'shape') {
      const { x, y, w, h } = item.box;
      const cx = x + w / 2;
      const cy = y + h / 2;
      const pathD =
        el.props.shape === 'circle' || el.props.shape === 'ellipse'
          ? roughCircleLoopPath(cx, cy, w * 0.4, h * 0.4, el.id)
          : roughRectPath(x + 8, y + 8, w - 16, h - 16, el.id);
      return (
        <g key={el.id} opacity={progress} aria-label={el.altText}>
          <path
            d={pathD}
            fill={el.props.fill === 'soft' ? stroke : 'none'}
            fillOpacity={el.props.fill === 'soft' ? 0.08 : 0}
            stroke={stroke}
            strokeWidth={2.4}
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray={100}
            strokeDashoffset={100 * (1 - progress)}
          />
          {el.props.label && progress > 0.5 && (
            <text
              x={cx}
              y={cy + 5}
              textAnchor="middle"
              fontSize="14"
              fontWeight="600"
              fill={stroke}
            >
              {el.props.label}
            </text>
          )}
        </g>
      );
    }

    return null;
  };

  const renderHtmlToolboxOverlay = (item: SolvedElement, progress: number) => {
    const el = item.element;
    if (el.kind === 'shape' || el.kind === 'arrow') {
      return null;
    }
    if (el.kind === 'handwriting') {
      return renderTypography(item, progress);
    }

    const gestureForTarget = frame.activeGestures.find((g) => g.targetElementId === el.id);
    const activeStep = frame.activeStepByElement.get(el.id);
    const sceneProgress =
      frame.sceneDurationMs > 0 ? Math.min(1, frame.currentTimeMs / frame.sceneDurationMs) : progress;

    const style: React.CSSProperties = {
      left: `${(item.box.x / viewport.width) * 100}%`,
      top: `${(item.box.y / viewport.height) * 100}%`,
      width: `${(item.box.w / viewport.width) * 100}%`,
      height: `${(item.box.h / viewport.height) * 100}%`,
    };

    let content: React.ReactNode = null;
    if (el.kind === 'code_walk') {
      content = <CodeWalkView element={el} timelineStep={activeStep} progress={progress} />;
    } else if (el.kind === 'equation') {
      content = (
        <EquationStepperView
          element={el}
          activeStep={activeStep}
          activeSegmentIndex={frame.activeSegmentIndex}
          progress={progress}
        />
      );
    } else if (el.kind === 'flow' || el.kind === 'table' || el.kind === 'timeline' || el.kind === 'graph') {
      content = (
        <StructuredDiagramView
          element={el}
          progress={progress}
          highlightedPartId={gestureForTarget?.partId}
          activeSegmentIndex={frame.activeSegmentIndex}
          sceneProgress={sceneProgress}
        />
      );
    } else if (el.kind === 'sim') {
      content = (
        <SimulationView
          element={el}
          progress={progress}
          isPlaying={isPlaying && !reducedMotion}
          currentTimeMs={currentTimeMs}
        />
      );
    } else if (el.kind === 'scene_3d') {
      content = <Scene3DView element={el} progress={progress} isPlaying={isPlaying && !reducedMotion} />;
    } else if (el.kind === 'map') {
      content = <GeoMapView element={el} progress={progress} />;
    } else if (el.kind === 'whiteboard_sketch') {
      content = (
        <WhiteboardSketchView
          element={el}
          progress={progress}
          highlightedPartId={gestureForTarget?.partId}
          activeSegmentIndex={frame.activeSegmentIndex}
          sceneProgress={sceneProgress}
          reducedMotion={reducedMotion}
          isDark={isDark}
        />
      );
    } else if (el.kind === 'interactive_lab') {
      content = (
        <InteractiveLabView
          element={el}
          progress={progress}
          activeStep={activeStep}
          activeSegmentIndex={frame.activeSegmentIndex}
          isPlaying={isPlaying && !reducedMotion}
          reducedMotion={reducedMotion}
        />
      );
    } else if (el.kind === 'image') {
      const hasError = brokenImages[el.id];
      const activeHotspotId = manualHotspot[el.id] ?? gestureForTarget?.partId ?? el.props.hotspots?.[0]?.id;
      content = (
        <div
          className="w-full h-full flex flex-col p-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white/95 dark:bg-[#161D24]/95 overflow-hidden"
          style={{
            opacity: Math.min(1, progress * 1.4),
            transform: reducedMotion ? undefined : `scale(${0.97 + 0.03 * Math.min(1, progress)})`,
          }}
        >
          {el.props.title && (
            <div dir="auto" className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7] mb-1.5 px-1 truncate">
              {el.props.title}
            </div>
          )}
          <div className="relative flex-1 min-h-0 rounded-lg overflow-hidden bg-gradient-to-br from-[#F2EFE9] to-[#E6E0D3] dark:from-[#14191D] dark:to-[#1C2329] flex items-center justify-center">
            {!hasError ? (
              <img
                src={el.props.src}
                alt={el.altText}
                referrerPolicy="no-referrer"
                onError={() => setBrokenImages((prev) => ({ ...prev, [el.id]: true }))}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="p-4 flex flex-col items-center justify-center text-center gap-2 max-w-[260px]">
                <div className="w-10 h-10 rounded-full border border-[#1D4ED8]/30 bg-[#1D4ED8]/10 flex items-center justify-center text-[#1D4ED8] dark:text-[#38BDF8] font-display font-bold text-sm">
                  {(el.props.title || 'M').slice(0, 1).toUpperCase()}
                </div>
                <div className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
                  {el.props.title || 'Reference Illustration'}
                </div>
                <div className="text-[11px] text-[#5C5850] dark:text-[#9AA5B1] leading-snug">
                  {el.altText}
                </div>
              </div>
            )}

            {el.props.hotspots?.map((hs) => {
              const isActive = activeHotspotId === hs.id;
              return (
                <button
                  key={hs.id}
                  type="button"
                  onClick={() =>
                    setManualHotspot((prev) => ({
                      ...prev,
                      [el.id]: prev[el.id] === hs.id ? null : hs.id,
                    }))
                  }
                  style={{ left: `${hs.xPct}%`, top: `${hs.yPct}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group"
                >
                  {isActive && (
                    <span className="absolute inset-0 -m-2.5 rounded-full border-2 border-[#C2410C] dark:border-[#FB923C] animate-ping opacity-75 pointer-events-none" />
                  )}
                  <span
                    className={`block w-4 h-4 rounded-full border-2 border-white shadow-sm transition-transform ${
                      isActive
                        ? 'bg-[#C2410C] dark:bg-[#FB923C] scale-125'
                        : 'bg-[#1D4ED8] dark:bg-[#38BDF8] group-hover:scale-110'
                    }`}
                  />
                  {isActive && (
                    <div className="mt-1.5 px-2.5 py-1 rounded-md bg-[#1A1916] dark:bg-[#F3F5F7] text-white dark:text-[#14191D] text-[11px] font-semibold whitespace-nowrap shadow-md">
                      {hs.label}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
          {el.props.caption && (
            <div dir="auto" className="mt-1.5 text-[11px] text-[#5C5850] dark:text-[#9AA5B1] text-center px-1 truncate">
              {el.props.caption}
            </div>
          )}
        </div>
      );
    } else if (el.kind === 'vector_svg') {
      const sanitized = sanitizeVectorSvg(el.props.svgMarkup);
      const partKeys = Object.keys(el.props.partLabels ?? {});
      const autoPartId =
        partKeys.length > 0 ? partKeys[Math.min(partKeys.length - 1, frame.activeSegmentIndex)] : undefined;
      const chosenManualPart = manualSvgPart[el.id] ?? null;
      const focusPartId = chosenManualPart ?? gestureForTarget?.partId ?? autoPartId;
      const safeHostId = `svg-host-${el.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
      const safeFocusId = focusPartId?.replace(/[^a-zA-Z0-9_-]/g, '');
      const usesLightPalette =
        /stroke\s*=\s*["'](?:white|#fff(?:fff)?|#f8fafc|#e2e8f0|cyan|#38bdf8|yellow|#fde047|#fef08a)["']/i.test(
          sanitized.safeMarkup
        ) ||
        /fill\s*=\s*["'](?:#0f172a|#1e293b|#020617)["']/i.test(sanitized.safeMarkup);
      const safePartSelectors = partKeys
        .map((k) => k.replace(/[^a-zA-Z0-9_-]/g, ''))
        .filter((k) => k && k !== safeFocusId)
        .map((k) => `#${safeHostId} svg [id="${k}"]`)
        .join(', ');
      content = (
        <div
          id={safeHostId}
          className={`w-full h-full flex flex-col p-3 rounded-xl border shadow-xs overflow-hidden ${
            usesLightPalette
              ? 'border-[#1E293B] bg-[#0F172A] text-[#F8FAFC]'
              : 'border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] text-[#1A1916] dark:text-[#F3F5F7]'
          }`}
          style={{
            opacity: Math.min(1, progress * 1.4),
            transform: reducedMotion ? undefined : `scale(${0.97 + 0.03 * Math.min(1, progress)})`,
          }}
        >
          {safeFocusId && !reducedMotion && (
            <style>{`
              ${safePartSelectors ? `${safePartSelectors} { opacity: 0.38; transition: opacity 0.45s ease, filter 0.35s ease; }` : ''}
              #${safeHostId} svg [id="${safeFocusId}"] { opacity: 1; filter: drop-shadow(0 0 9px rgba(56, 189, 248, 0.65)); transition: opacity 0.45s ease, filter 0.35s ease; }
            `}</style>
          )}
          <div dir="auto" className="flex items-center justify-between gap-2 mb-1 px-1 shrink-0">
            <span className="text-xs font-semibold truncate">{el.props.title || 'Interactive Diagram'}</span>
            <div className="flex items-center gap-1.5 shrink-0">
              {focusPartId && el.props.partLabels?.[focusPartId] && (
                <span className="text-[11px] font-semibold text-[#FB923C] truncate max-w-[160px]">
                  {el.props.partLabels[focusPartId]}
                </span>
              )}
              {chosenManualPart && (
                <button
                  type="button"
                  onClick={() => setManualSvgPart((prev) => ({ ...prev, [el.id]: null }))}
                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#38BDF8]/20 text-[#38BDF8] text-[10px] font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Sync
                </button>
              )}
            </div>
          </div>
          <div
            className={`flex-1 min-h-0 flex items-center justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-full [&>svg]:h-full ${
              !reducedMotion ? 'svg-animated-stage' : ''
            }`}
            aria-label={el.altText}
            dangerouslySetInnerHTML={{ __html: sanitized.safeMarkup }}
          />
          {partKeys.length > 0 && (
            <div className="mt-1.5 pt-1.5 border-t border-current/12 flex flex-wrap items-center justify-center gap-1 shrink-0" dir="auto">
              {partKeys.map((pk, idx) => {
                const isSelected = focusPartId === pk;
                return (
                  <button
                    key={pk}
                    type="button"
                    onClick={() =>
                      setManualSvgPart((prev) => ({
                        ...prev,
                        [el.id]: prev[el.id] === pk ? null : pk,
                      }))
                    }
                    className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#38BDF8] text-[#0F172A]'
                        : usesLightPalette
                        ? 'bg-white/10 text-[#E2E8F0] hover:bg-white/20'
                        : 'bg-[#F2EFE9] dark:bg-[#222B32] text-[#1A1916] dark:text-[#F3F5F7] hover:bg-[#1D4ED8]/12'
                    }`}
                  >
                    {idx + 1}. {el.props.partLabels?.[pk]?.slice(0, 26)}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (!content) return null;
    return (
      <div key={el.id} className="absolute pointer-events-auto" style={style}>
        {content}
      </div>
    );
  };

  const getMarkerPenInk = (): string => {
    const g = pointerTarget.gesture;
    if (g === 'circle' || g === 'point') return getInkStroke('red', isDark);
    if (g === 'highlight') return '#EAB308';
    if (g === 'draw' || g === 'step') return getInkStroke('green', isDark);
    return getInkStroke('blue', isDark);
  };

  const markerPenInk = getMarkerPenInk();

  return (
    <div
      ref={stageRef}
      className="relative w-full h-full board-surface-paper rounded-2xl border-2 border-[#D6CFC2] dark:border-[#2C363F] shadow-sm overflow-hidden select-none"
      style={{
        aspectRatio: portraitMode ? '640 / 860' : '16 / 9',
        containerType: 'inline-size',
      }}
      role="region"
      aria-label={`Interactive visual stage: ${scene.title}`}
    >
      {/* Interactive HTML/WebGL/Image/SVG Visual Layer */}
      <div className="absolute inset-0">
        {layout.solved.map((item) => {
          const prog = frame.elementProgress.get(item.element.id) ?? 0;
          if (prog <= 0.01) return null;
          return renderHtmlToolboxOverlay(item, prog);
        })}
      </div>

      {/* Vector Arrows, Teacher Highlighter/Marker Emphasis & Precision Touchboard Cursor */}
      <svg
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <radialGradient id="laser-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={isDark ? '#FB923C' : '#C2410C'} stopOpacity="0.6" />
            <stop offset="65%" stopColor={isDark ? '#FB923C' : '#C2410C'} stopOpacity="0.18" />
            <stop offset="100%" stopColor={isDark ? '#FB923C' : '#C2410C'} stopOpacity="0" />
          </radialGradient>
        </defs>

        {layout.solved.map((item) => {
          const prog = frame.elementProgress.get(item.element.id) ?? 0;
          if (prog <= 0.01) return null;
          if (item.element.kind === 'shape' || item.element.kind === 'arrow') {
            return renderShapeOrArrow(item, prog);
          }
          return null;
        })}

        {/* Teacher Marker Emphasis Overlays: circle, underline, warm highlighter sweep, point */}
        {frame.activeGestures.map((g) => {
          const item = solvedById.get(g.targetElementId);
          if (!item || g.progress <= 0.01) return null;
          const { x, y, w, h } = item.box;
          if (g.action === 'circle') {
            const pathD = roughCircleLoopPath(x + w / 2, y + h / 2, w * 0.52, h * 0.58, g.cueId);
            return (
              <path
                key={g.cueId}
                d={pathD}
                fill="none"
                stroke={getInkStroke('red', isDark)}
                strokeWidth={3}
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={100}
                strokeDashoffset={100 * (1 - g.progress)}
              />
            );
          }
          if (g.action === 'underline') {
            const pathD = roughUnderlinePath(x + 12, y + h + 1, Math.max(40, w - 24), g.cueId);
            return (
              <path
                key={g.cueId}
                d={pathD}
                fill="none"
                stroke={getInkStroke('blue', isDark)}
                strokeWidth={3.2}
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={100}
                strokeDashoffset={100 * (1 - g.progress)}
              />
            );
          }
          if (g.action === 'highlight') {
            return (
              <rect
                key={g.cueId}
                x={x + 6}
                y={y + 6}
                width={Math.max(12, (w - 12) * g.progress)}
                height={Math.max(14, h - 12)}
                rx={10}
                fill={isDark ? '#38BDF8' : '#FACC15'}
                fillOpacity={isDark ? 0.14 : 0.18}
                stroke={isDark ? '#38BDF8' : '#CA8A04'}
                strokeOpacity={0.45}
                strokeWidth={1.6}
              />
            );
          }
          if (g.action === 'point') {
            let cx = x + w * 0.5;
            let cy = y + h * 0.5;
            if (g.partId && item.element.kind === 'image') {
              const hs = item.element.props.hotspots?.find((hSpot) => hSpot.id === g.partId);
              if (hs) {
                cx = x + (hs.xPct / 100) * w;
                cy = y + (hs.yPct / 100) * h;
              }
            } else if (g.partId && item.element.kind === 'flow') {
              const idx = item.element.props.nodes.findIndex((n) => n.id === g.partId);
              if (idx >= 0) {
                const count = item.element.props.nodes.length;
                const isVert = item.element.props.direction === 'vertical';
                cx = isVert ? x + w * 0.5 : x + ((idx + 0.5) / count) * w;
                cy = isVert ? y + ((idx + 0.5) / count) * h : y + h * 0.5;
              }
            } else if (g.partId && item.element.kind === 'vector_svg') {
              const partKeys = Object.keys(item.element.props.partLabels ?? {});
              const idx = Math.max(0, partKeys.indexOf(g.partId));
              const count = Math.max(1, partKeys.length);
              cx = x + ((idx + 0.5) / count) * w;
              cy = y + h * (idx % 2 === 0 ? 0.38 : 0.56);
            }
            const ringR = 14 + Math.sin(g.progress * Math.PI) * 16;
            const fade = Math.max(0.18, 1 - g.progress * 0.6);
            return (
              <g key={g.cueId} opacity={fade}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={ringR}
                  fill="url(#laser-halo)"
                  stroke={getInkStroke('red', isDark)}
                  strokeWidth={2}
                />
                <circle cx={cx} cy={cy} r={4} fill={getInkStroke('red', isDark)} />
              </g>
            );
          }
          return null;
        })}

        {/* Modern Interactive Touchboard Cursor & Smart Laser Stylus */}
        {pointerTarget.visible && !reducedMotion && (
          <g
            className="pointer-smooth"
            style={{
              transform: `translate(${pointerTarget.x.toFixed(1)}px, ${pointerTarget.y.toFixed(1)}px)`,
            }}
            opacity={pointerTarget.gesture === 'idle' ? 0.78 : 0.98}
          >
            {/* Outer touch-pulse ring + glowing laser tip */}
            <circle
              r={pointerTarget.gesture === 'idle' ? 12 : 19}
              fill={markerPenInk}
              fillOpacity={pointerTarget.gesture === 'idle' ? 0.1 : 0.18}
              stroke={markerPenInk}
              strokeOpacity="0.45"
              strokeWidth="1.2"
            />
            <circle r="4.5" fill={markerPenInk} stroke="#FFFFFF" strokeWidth="1.6" />

            {/* Compact presenter stylus silhouette pointing right at (0, 0) */}
            <g transform="translate(3, 3) rotate(-25)">
              <polygon points="0,0 11,4 6,11" fill={markerPenInk} />
              <rect
                x="8"
                y="4"
                width="22"
                height="7"
                rx="3.5"
                transform="rotate(35 8 4)"
                fill={isDark ? '#F3F5F7' : '#1E293B'}
                stroke="#FFFFFF"
                strokeWidth="1"
              />
            </g>

            {/* Active part/step callout chip beside the teacher's cursor */}
            {pointerCallout && pointerTarget.gesture !== 'idle' && (() => {
              const label = pointerCallout.slice(0, 24);
              const badgeW = Math.min(180, Math.max(72, label.length * 7 + 18));
              const offsetX = pointerTarget.x > viewport.width - (badgeW + 26) ? -(badgeW + 12) : 18;
              return (
                <g transform={`translate(${offsetX}, -22)`}>
                  <rect
                    x="0"
                    y="0"
                    width={badgeW}
                    height="22"
                    rx="6"
                    fill={isDark ? '#0F172A' : '#1A1916'}
                    fillOpacity="0.92"
                  />
                  <text
                    x={badgeW / 2}
                    y="14.5"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#FFFFFF"
                  >
                    {label}
                  </text>
                </g>
              );
            })()}
          </g>
        )}
      </svg>

      {/* Optional Sync & Layout Verification Debug Overlay */}
      {showDebugOverlay && (
        <div className="absolute top-3 left-3 px-3 py-2 rounded-lg bg-black/80 text-white font-mono-tabular text-[11px] flex flex-col gap-0.5 pointer-events-none">
          <div>Scene: {scene.id} · {viewport.orientation}</div>
          <div>Clock: {Math.round(currentTimeMs)}ms / {Math.round(timeline.totalDurationMs)}ms</div>
          <div>Audio: {audioProvider} · Drift: {Math.round(syncDriftMs)}ms</div>
          <div>
            Layout: {layout.solved.length} els · Collisions: {layout.hadCollisions ? 'resolved' : '0'} · Overflow: {layout.overflowed ? 'yes' : 'no'}
          </div>
        </div>
      )}
    </div>
  );
};
