import React, { useState } from 'react';
import { InkColor, VisualElement, WhiteboardSketchItem } from '../../lib/lesson-schema/schema.ts';
import {
  roughArrowPaths,
  roughCircleLoopPath,
  roughLinePath,
  roughRectPath,
} from '../../lib/stage-engine/rough-draw.ts';

interface WhiteboardSketchViewProps {
  element: Extract<VisualElement, { kind: 'whiteboard_sketch' }>;
  progress: number;
  highlightedPartId?: string;
  activeSegmentIndex?: number;
  sceneProgress?: number;
  reducedMotion?: boolean;
  isDark?: boolean;
}

function resolveSketchInk(ink: InkColor | undefined, defaultInk: InkColor, isDark: boolean): string {
  const chosen = ink ?? defaultInk;
  if (isDark) {
    switch (chosen) {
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
  switch (chosen) {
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

function getStrokeEndpoint(item: WhiteboardSketchItem, localProg: number): { x: number; y: number } {
  const p = Math.max(0, Math.min(1, localProg));
  if (item.type === 'arrow' || item.type === 'line' || item.type === 'curve') {
    const x2 = item.x2 ?? item.x + 120;
    const y2 = item.y2 ?? item.y;
    const archY = item.type === 'curve' ? -Math.sin(p * Math.PI) * 28 : 0;
    return {
      x: item.x + (x2 - item.x) * p,
      y: item.y + (y2 - item.y) * p + archY,
    };
  }
  if (item.type === 'circle') {
    const rx = (item.w ?? 88) / 2;
    const ry = (item.h ?? 64) / 2;
    const cx = item.x + rx;
    const cy = item.y + ry;
    const ang = p * Math.PI * 2 - Math.PI / 3;
    return {
      x: cx + Math.cos(ang) * rx,
      y: cy + Math.sin(ang) * ry,
    };
  }
  if (item.type === 'rect' || item.type === 'badge') {
    const w = item.w ?? 120;
    const h = item.h ?? 52;
    if (p < 0.25) return { x: item.x + (p / 0.25) * w, y: item.y };
    if (p < 0.5) return { x: item.x + w, y: item.y + ((p - 0.25) / 0.25) * h };
    if (p < 0.75) return { x: item.x + w - ((p - 0.5) / 0.25) * w, y: item.y + h };
    return { x: item.x, y: item.y + h - ((p - 0.75) / 0.25) * h };
  }
  return {
    x: item.x + Math.min(110, (item.label?.length ?? 8) * 5) * p,
    y: item.y,
  };
}

export const WhiteboardSketchView: React.FC<WhiteboardSketchViewProps> = ({
  element,
  progress,
  highlightedPartId,
  activeSegmentIndex = 0,
  sceneProgress,
  reducedMotion = false,
  isDark = false,
}) => {
  const { title, items } = element.props;
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const total = Math.max(1, items.length);
  const sliceSpan = 1 / total;
  const sketchClock = reducedMotion
    ? 1
    : sceneProgress !== undefined
    ? Math.min(1, Math.max(progress * 0.28, sceneProgress * 1.12))
    : progress;

  let activeTip: { x: number; y: number; color: string } | null = null;
  if (!reducedMotion) {
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const startAt = idx * sliceSpan * 0.85;
      const localProg = Math.max(
        0,
        Math.min(1, (sketchClock - startAt) / Math.max(0.18, sliceSpan * 1.15))
      );
      if (localProg > 0.04 && localProg < 0.97) {
        const tip = getStrokeEndpoint(item, localProg);
        activeTip = { ...tip, color: resolveSketchInk(item.ink, element.ink, isDark) };
      }
    }
  }

  const effectiveFocusId = selectedItemId ?? highlightedPartId;
  const selectedItem = selectedItemId ? items.find((i) => i.id === selectedItemId) : undefined;
  const textFill = isDark ? '#F3F5F7' : '#1A1916';
  const surfaceBg = isDark ? '#192229' : '#FFFEFA';

  return (
    <div
      className="w-full h-full flex flex-col rounded-xl border border-[#D8D1C4] dark:border-[#34404A] bg-[#FFFEFA] dark:bg-[#192229] text-[#1A1916] dark:text-[#F3F5F7] shadow-xs overflow-hidden"
      style={{
        opacity: Math.min(1, progress * 1.4),
        backgroundImage: isDark
          ? 'radial-gradient(rgba(56, 189, 248, 0.1) 1px, transparent 0)'
          : 'radial-gradient(rgba(29, 78, 216, 0.08) 1px, transparent 0)',
        backgroundSize: '18px 18px',
      }}
    >
      {/* Top Marker Whiteboard Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[#EAE4D7] dark:border-[#2C363F] bg-[#F8F5EE] dark:bg-[#222B32]">
        <span dir="auto" className="text-xs font-semibold truncate">
          {title || 'Classroom Marker Sketch'}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          {selectedItemId && (
            <button
              type="button"
              onClick={() => setSelectedItemId(null)}
              className="px-1.5 py-0.5 rounded bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D] text-[10px] font-semibold cursor-pointer"
            >
              Sync
            </button>
          )}
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="w-3.5 h-1.5 rounded-full bg-[#1D4ED8] dark:bg-[#38BDF8]" />
            <span className="w-3.5 h-1.5 rounded-full bg-[#C2410C] dark:bg-[#FB923C]" />
            <span className="w-3.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#4ADE80]" />
          </div>
        </div>
      </div>

      {/* Tactile Dry-Erase Drawing Surface */}
      <div className="relative flex-1 min-h-0 p-2">
        <svg
          viewBox="0 0 480 300"
          className="w-full h-full"
          preserveAspectRatio="xMidYMid meet"
          aria-label={element.altText}
        >
          {items.map((item, idx) => {
            const startAt = idx * sliceSpan * 0.85;
            const localProg = reducedMotion
              ? 1
              : Math.max(0, Math.min(1, (sketchClock - startAt) / Math.max(0.18, sliceSpan * 1.15)));

            if (localProg <= 0.01) return null;

            const stroke = resolveSketchInk(item.ink, element.ink, isDark);
            const isDrawingNow = localProg > 0.04 && localProg < 0.96;
            const autoFocusIdx = Math.min(items.length - 1, Math.round((activeSegmentIndex / 3) * (items.length - 1)));
            const isHighlighted =
              effectiveFocusId === item.id || (!effectiveFocusId && (isDrawingNow || idx === autoFocusIdx));

            if (item.type === 'rect' || item.type === 'badge') {
              const w = item.w ?? 120;
              const h = item.h ?? 52;
              const pathD = roughRectPath(item.x, item.y, w, h, `${element.id}-${item.id}`);
              const isRtl = /[\u0600-\u06FF\u0750-\u077F]/.test(item.label ?? '');
              return (
                <g
                  key={item.id}
                  opacity={Math.min(1, localProg * 1.4)}
                  className="cursor-pointer"
                  onClick={() => setSelectedItemId(item.id)}
                >
                  {isHighlighted && (
                    <rect
                      x={item.x - 4}
                      y={item.y - 4}
                      width={w + 8}
                      height={h + 8}
                      rx={10}
                      fill={stroke}
                      fillOpacity={0.14}
                    />
                  )}
                  <path
                    d={pathD}
                    fill={item.type === 'badge' ? stroke : surfaceBg}
                    fillOpacity={item.type === 'badge' ? 0.12 : 0.85}
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 3.2 : 2.3}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={100 * (1 - localProg)}
                  />
                  {item.label && localProg > 0.35 && (
                    <text
                      x={item.x + w / 2}
                      y={item.y + h / 2 + 4}
                      textAnchor="middle"
                      direction={isRtl ? 'rtl' : 'ltr'}
                      fontSize="13.5"
                      fontWeight="600"
                      fill={textFill}
                    >
                      {item.label}
                    </text>
                  )}
                </g>
              );
            }

            if (item.type === 'circle') {
              const rx = (item.w ?? 88) / 2;
              const ry = (item.h ?? 64) / 2;
              const cx = item.x + rx;
              const cy = item.y + ry;
              const pathD = roughCircleLoopPath(cx, cy, rx, ry, `${element.id}-${item.id}`);
              return (
                <g
                  key={item.id}
                  opacity={Math.min(1, localProg * 1.4)}
                  className="cursor-pointer"
                  onClick={() => setSelectedItemId(item.id)}
                >
                  <path
                    d={pathD}
                    fill={stroke}
                    fillOpacity={isHighlighted ? 0.16 : 0.06}
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 3.2 : 2.4}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={100 * (1 - localProg)}
                  />
                  {item.label && localProg > 0.4 && (
                    <text
                      x={cx}
                      y={cy + 4}
                      textAnchor="middle"
                      fontSize="13"
                      fontWeight="600"
                      fill={textFill}
                    >
                      {item.label}
                    </text>
                  )}
                </g>
              );
            }

            if (item.type === 'arrow' || item.type === 'curve' || item.type === 'line') {
              const x2 = item.x2 ?? item.x + 120;
              const y2 = item.y2 ?? item.y;
              const mx = (item.x + x2) / 2;
              const my = (item.y + y2) / 2;
              if (item.type === 'line') {
                const lineD = roughLinePath(item.x, item.y, x2, y2, `${element.id}-${item.id}`);
                return (
                  <g key={item.id} className="cursor-pointer" onClick={() => setSelectedItemId(item.id)}>
                    <path
                      d={lineD}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray={100}
                      strokeDashoffset={100 * (1 - localProg)}
                    />
                    {item.label && localProg > 0.5 && (
                      <text x={mx} y={my - 8} textAnchor="middle" fontSize="12" fontWeight="600" fill={stroke}>
                        {item.label}
                      </text>
                    )}
                  </g>
                );
              }
              const { shaft, head } = roughArrowPaths(
                item.x,
                item.y,
                x2,
                y2,
                `${element.id}-${item.id}`,
                item.type === 'curve'
              );
              return (
                <g key={item.id} className="cursor-pointer" onClick={() => setSelectedItemId(item.id)}>
                  <path
                    d={shaft}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={2.6}
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={100 * (1 - localProg)}
                  />
                  {localProg > 0.72 && (
                    <path
                      d={head}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={2.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  {!reducedMotion && localProg > 0.85 && (
                    <circle r="3.5" fill={stroke} fillOpacity="0.9">
                      <animateMotion dur="1.7s" repeatCount="indefinite" path={shaft} />
                    </circle>
                  )}
                  {item.label && localProg > 0.5 && (
                    <g transform={`translate(${mx.toFixed(1)}, ${(my - (item.type === 'curve' ? 18 : 10)).toFixed(1)})`}>
                      <rect
                        x={-(item.label.length * 3.4 + 8)}
                        y="-10"
                        width={item.label.length * 6.8 + 16}
                        height="18"
                        rx="5"
                        fill={surfaceBg}
                        stroke={stroke}
                        strokeOpacity="0.35"
                      />
                      <text x="0" y="3" textAnchor="middle" fontSize="11.5" fontWeight="600" fill={stroke}>
                        {item.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            }

            if (item.type === 'check') {
              const size = 20;
              const checkD = `M ${item.x} ${item.y} L ${item.x + size * 0.38} ${item.y + size * 0.45} L ${
                item.x + size
              } ${item.y - size * 0.45}`;
              const checkColor = isDark ? '#4ADE80' : '#15803D';
              return (
                <g
                  key={item.id}
                  opacity={Math.min(1, localProg * 1.4)}
                  className="cursor-pointer"
                  onClick={() => setSelectedItemId(item.id)}
                >
                  <path
                    d={checkD}
                    fill="none"
                    stroke={checkColor}
                    strokeWidth={3.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={100 * (1 - localProg)}
                  />
                  {item.label && localProg > 0.4 && (
                    <text x={item.x + size + 10} y={item.y + 4} fontSize="13.5" fontWeight="600" fill={textFill}>
                      {item.label}
                    </text>
                  )}
                </g>
              );
            }

            const textVal = item.label || '';
            const isRtl = /[\u0600-\u06FF\u0750-\u077F]/.test(textVal);
            return (
              <g
                key={item.id}
                opacity={Math.min(1, localProg * 1.5)}
                className="cursor-pointer"
                onClick={() => setSelectedItemId(item.id)}
              >
                <text
                  x={item.x}
                  y={item.y}
                  textAnchor={item.x > 200 && item.x < 280 ? 'middle' : 'start'}
                  direction={isRtl ? 'rtl' : 'ltr'}
                  fontSize="14"
                  fontWeight="600"
                  fill={stroke}
                >
                  {textVal}
                </text>
                {item.crossedOut && localProg > 0.65 && (
                  <path
                    d={roughLinePath(
                      item.x - 4,
                      item.y - 4,
                      item.x + Math.max(60, textVal.length * 7.2),
                      item.y - 6,
                      `${element.id}-${item.id}-x`
                    )}
                    fill="none"
                    stroke={isDark ? '#FB923C' : '#C2410C'}
                    strokeWidth={2.8}
                    strokeLinecap="round"
                  />
                )}
              </g>
            );
          })}

          {/* Live Dry-Erase Marker Pen Sketching Active Stroke */}
          {activeTip && (
            <g
              transform={`translate(${activeTip.x.toFixed(1)}, ${activeTip.y.toFixed(1)}) rotate(-32)`}
              pointerEvents="none"
            >
              <circle cx="0" cy="0" r="3.5" fill={activeTip.color} />
              <polygon points="0,0 5.5,-11 -3.5,-13" fill={activeTip.color} />
              <rect x="-5" y="-48" width="12" height="36" rx="3" fill={isDark ? '#334155' : '#F2EFE9'} stroke={textFill} strokeWidth="1.2" />
              <rect x="-5" y="-48" width="12" height="10" rx="2" fill={activeTip.color} />
            </g>
          )}
        </svg>

        {selectedItem?.label && (
          <div
            dir="auto"
            className="absolute bottom-2 left-2 right-2 px-2.5 py-1 rounded-lg bg-white/95 dark:bg-[#14191D]/95 border border-[#1D4ED8]/30 dark:border-[#38BDF8]/30 text-[11px] font-medium text-center shadow-sm"
          >
            {selectedItem.label}
          </div>
        )}
      </div>

      {/* Subtle Aluminum Dry-Erase Tray Strip */}
      <div className="h-1.5 bg-gradient-to-r from-[#E2DDD3] via-[#D2CBC0] to-[#E2DDD3] dark:from-[#2C363F] dark:via-[#3B4752] dark:to-[#2C363F]" aria-hidden="true" />
    </div>
  );
};
