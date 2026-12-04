import React, { useId, useState } from 'react';
import { VisualElement } from '../../lib/lesson-schema/schema.ts';

type StructuredProps = {
  element: Extract<VisualElement, { kind: 'flow' | 'table' | 'timeline' | 'graph' }>;
  progress: number;
  highlightedPartId?: string;
  activeSegmentIndex?: number;
  sceneProgress?: number;
};

const INK_BORDER: Record<string, string> = {
  black: 'border-[#1A1916]/25 dark:border-[#F3F5F7]/25',
  blue: 'border-[#1D4ED8]/45 dark:border-[#38BDF8]/45',
  red: 'border-[#C2410C]/45 dark:border-[#FB923C]/45',
  green: 'border-[#15803D]/45 dark:border-[#4ADE80]/45',
};

const INK_BADGE: Record<string, string> = {
  black: 'bg-[#1A1916]/10 text-[#1A1916] dark:bg-[#F3F5F7]/12 dark:text-[#F3F5F7]',
  blue: 'bg-[#1D4ED8]/12 text-[#1D4ED8] dark:bg-[#38BDF8]/15 dark:text-[#38BDF8]',
  red: 'bg-[#C2410C]/12 text-[#C2410C] dark:bg-[#FB923C]/15 dark:text-[#FB923C]',
  green: 'bg-[#15803D]/12 text-[#15803D] dark:bg-[#4ADE80]/15 dark:text-[#4ADE80]',
};

function buildSmoothCurvePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  if (coords.length === 2) {
    return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)} L ${coords[1].x.toFixed(1)} ${coords[1].y.toFixed(1)}`;
  }
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i === 0 ? 0 : i - 1];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[i + 2 < coords.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export const StructuredDiagramView: React.FC<StructuredProps> = ({
  element,
  progress,
  highlightedPartId,
  activeSegmentIndex = 0,
  sceneProgress,
}) => {
  const uid = useId().replace(/:/g, '');
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [selectedPointIdx, setSelectedPointIdx] = useState<number | null>(null);
  const opacity = Math.min(1, progress * 1.4);
  const sweepProgress =
    sceneProgress !== undefined
      ? Math.min(1, Math.max(progress * 0.35, sceneProgress * 1.45))
      : progress;

  if (element.kind === 'flow') {
    const nodes = element.props.nodes;
    const revealed = selectedPartId
      ? nodes.length
      : Math.max(1, Math.min(nodes.length, Math.max(Math.ceil(progress * nodes.length), activeSegmentIndex + 2)));
    const isVertical = element.props.direction === 'vertical';
    const edgeLabels = new Map<string, string>();
    element.props.edges?.forEach((e) => {
      if (e.label) edgeLabels.set(`${e.from}->${e.to}`, e.label);
    });
    const autoFocusIdx = Math.min(nodes.length - 1, activeSegmentIndex);
    const activePart = selectedPartId ?? highlightedPartId;

    return (
      <div
        className={`w-full h-full flex ${
          isVertical ? 'flex-col justify-center items-center' : 'flex-row flex-wrap items-center justify-center'
        } gap-2 p-2.5`}
        style={{ opacity }}
      >
        {nodes.map((node, idx) => {
          const visible = idx < revealed;
          const isHighlighted = activePart ? activePart === node.id : idx === autoFocusIdx;
          const accent = node.accent ?? element.ink;
          const nextNode = nodes[idx + 1];
          const edgeLabel = nextNode
            ? edgeLabels.get(`${node.id}->${nextNode.id}`) ?? element.props.edges?.[idx]?.label
            : undefined;

          return (
            <React.Fragment key={node.id}>
              <button
                type="button"
                data-part={node.id}
                onClick={() => setSelectedPartId((prev) => (prev === node.id ? null : node.id))}
                className={`text-start relative px-3 py-2 rounded-xl border bg-white dark:bg-[#1C2329] shadow-xs transition-all duration-300 min-w-[115px] max-w-[185px] cursor-pointer ${
                  isHighlighted
                    ? 'ring-2 ring-[#C2410C] dark:ring-[#FB923C] border-[#C2410C] scale-[1.03]'
                    : INK_BORDER[accent]
                }`}
                style={{
                  opacity: visible ? 1 : 0.25,
                  transform: visible ? 'translateY(0)' : 'translateY(8px)',
                }}
              >
                <div className="flex items-center gap-2 mb-0.5">
                  <span
                    className={`w-5 h-5 rounded-md font-mono-tabular text-[11px] font-bold flex items-center justify-center shrink-0 ${INK_BADGE[accent]}`}
                  >
                    {idx + 1}
                  </span>
                  <div className="text-xs sm:text-sm font-semibold text-[#1A1916] dark:text-[#F3F5F7] leading-tight">
                    {node.label}
                  </div>
                </div>
                {node.sublabel && (
                  <div className="text-[11px] sm:text-xs text-[#5C5850] dark:text-[#9AA5B1] mt-1 leading-snug">
                    {node.sublabel}
                  </div>
                )}
              </button>

              {idx < nodes.length - 1 && (
                <div
                  className={`flex ${isVertical ? 'flex-row items-center gap-1.5 py-0.5' : 'flex-col items-center gap-0.5'} shrink-0`}
                  style={{ opacity: idx + 1 < revealed ? 1 : 0.25 }}
                >
                  {edgeLabel && (
                    <span className="text-[10px] font-medium text-[#1D4ED8] dark:text-[#38BDF8]">
                      {edgeLabel}
                    </span>
                  )}
                  <svg
                    width={isVertical ? 26 : 34}
                    height={isVertical ? 24 : 18}
                    viewBox={isVertical ? '0 0 26 24' : '0 0 34 18'}
                    className="text-[#1D4ED8] dark:text-[#38BDF8]"
                  >
                    <defs>
                      <marker
                        id={`flow-arr-${uid}-${idx}`}
                        markerWidth="6"
                        markerHeight="6"
                        refX="5"
                        refY="3"
                        orient="auto"
                      >
                        <path d="M0,0 L6,3 L0,6 Z" fill="currentColor" />
                      </marker>
                    </defs>
                    {isVertical ? (
                      <>
                        <line
                          x1="13"
                          y1="2"
                          x2="13"
                          y2="19"
                          stroke="currentColor"
                          strokeWidth="2"
                          markerEnd={`url(#flow-arr-${uid}-${idx})`}
                        />
                        {visible && (
                          <circle cx="13" cy="2" r="2.5" fill="#C2410C">
                            <animate attributeName="cy" values="2;18;2" dur="1.4s" repeatCount="indefinite" />
                          </circle>
                        )}
                      </>
                    ) : (
                      <>
                        <line
                          x1="2"
                          y1="9"
                          x2="29"
                          y2="9"
                          stroke="currentColor"
                          strokeWidth="2"
                          markerEnd={`url(#flow-arr-${uid}-${idx})`}
                        />
                        {visible && (
                          <circle cx="4" cy="9" r="2.5" fill="#C2410C">
                            <animate attributeName="cx" values="4;27;4" dur="1.4s" repeatCount="indefinite" />
                          </circle>
                        )}
                      </>
                    )}
                  </svg>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    );
  }

  if (element.kind === 'table') {
    const visibleRows = Math.max(1, Math.ceil(progress * element.props.rows.length));
    const focusRow = Math.min(visibleRows - 1, activeSegmentIndex);
    return (
      <div
        className="w-full h-full flex flex-col justify-center p-2 overflow-auto"
        style={{ opacity }}
      >
        <div className="rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] overflow-hidden shadow-xs">
          {element.props.caption && (
            <div dir="auto" className="px-3.5 py-2 text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7] border-b border-[#E2DDD3] dark:border-[#2C363F] bg-[#F2EFE9] dark:bg-[#222B32]">
              {element.props.caption}
            </div>
          )}
          <table className="w-full text-start text-xs sm:text-sm" dir="auto">
            <thead>
              <tr className="border-b border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D]">
                {element.props.headers.map((h, i) => (
                  <th
                    key={i}
                    className="px-3.5 py-2.5 font-semibold text-start text-[#1A1916] dark:text-[#F3F5F7]"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {element.props.rows.slice(0, visibleRows).map((row, rIdx) => {
                const isActiveRow = rIdx === focusRow && progress >= 0.9;
                return (
                  <tr
                    key={rIdx}
                    className={`border-b last:border-b-0 border-[#E2DDD3]/70 dark:border-[#2C363F]/70 transition-colors ${
                      isActiveRow
                        ? 'bg-[#1D4ED8]/8 dark:bg-[#38BDF8]/12'
                        : rIdx % 2 === 1
                        ? 'bg-[#FAF8F3]/45 dark:bg-[#14191D]/45'
                        : ''
                    }`}
                  >
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3.5 py-2.5 ${
                          cIdx === 0
                            ? 'font-semibold text-[#1D4ED8] dark:text-[#38BDF8]'
                            : 'text-[#5C5850] dark:text-[#9AA5B1]'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (element.kind === 'timeline') {
    const events = element.props.events;
    const revealed = Math.max(
      1,
      Math.min(events.length, Math.max(Math.ceil(progress * events.length), activeSegmentIndex + 1))
    );
    const activeIdx = Math.min(events.length - 1, activeSegmentIndex);
    return (
      <div className="w-full h-full flex flex-col justify-center p-3 overflow-auto" style={{ opacity }}>
        <div className="relative pl-6 flex flex-col gap-2.5">
          <div
            className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-[#E2DDD3] dark:bg-[#2C363F]"
            aria-hidden="true"
          />
          <div
            className="absolute left-[11px] top-2 w-0.5 bg-[#1D4ED8] dark:bg-[#38BDF8] transition-all duration-300"
            style={{ height: `${Math.min(94, Math.round(sweepProgress * 94))}%` }}
            aria-hidden="true"
          />
          {events.slice(0, revealed).map((ev, i) => {
            const isHighlighted = highlightedPartId ? highlightedPartId === ev.id : i === activeIdx;
            return (
              <div
                key={ev.id}
                data-part={ev.id}
                className={`relative flex items-start gap-3 p-2.5 rounded-xl border bg-white dark:bg-[#1C2329] transition-all ${
                  isHighlighted
                    ? 'border-[#C2410C]/60 dark:border-[#FB923C]/60 ring-1 ring-[#C2410C]/30 shadow-xs'
                    : 'border-[#E2DDD3] dark:border-[#2C363F]'
                }`}
              >
                <span
                  className={`absolute -left-[21px] top-3.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-[#14191D] ${
                    isHighlighted ? 'bg-[#C2410C] dark:bg-[#FB923C]' : 'bg-[#1D4ED8] dark:bg-[#38BDF8]'
                  }`}
                />
                <div className="font-mono-tabular text-xs font-semibold text-[#1D4ED8] dark:text-[#38BDF8] min-w-[72px] pt-0.5 shrink-0">
                  {ev.date}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
                    {ev.title}
                  </div>
                  {ev.detail && (
                    <div className="text-[11px] sm:text-xs text-[#5C5850] dark:text-[#9AA5B1] mt-0.5 leading-relaxed">
                      {ev.detail}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Rich Animated Graph / Plot
  const pts = element.props.points;
  const maxY = Math.max(...pts.map((p) => p.y), 1);
  const minY = Math.min(...pts.map((p) => p.y), 0);
  const rangeY = Math.max(1e-6, maxY - minY);

  const w = 480;
  const h = 250;
  const padL = 48;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coords = pts.map((pt, i) => ({
    x: padL + (i / Math.max(1, pts.length - 1)) * plotW,
    y: padT + plotH - ((pt.y - minY) / rangeY) * plotH,
    raw: pt,
  }));

  const visibleCount = Math.max(1, Math.ceil(sweepProgress * coords.length));
  const curveD = buildSmoothCurvePath(coords);
  const areaD =
    coords.length >= 2
      ? `${curveD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const leadIdx =
    selectedPointIdx !== null
      ? Math.min(coords.length - 1, Math.max(0, selectedPointIdx))
      : Math.min(coords.length - 1, Math.max(0, visibleCount - 1));
  const leadPt = coords[leadIdx];

  return (
    <div
      dir="ltr"
      className="w-full h-full flex flex-col justify-center p-3 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] shadow-xs"
      style={{ opacity }}
    >
      {element.props.title && (
        <div className="flex items-center justify-between gap-2 mb-1 px-1" dir="auto">
          <div className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
            {element.props.title}
          </div>
          {leadPt && (
            <div className="font-mono-tabular text-[11px] font-semibold text-[#C2410C] dark:text-[#FB923C]" dir="ltr">
              {String(leadPt.raw.x)}: {Number.isInteger(leadPt.raw.y) ? leadPt.raw.y : leadPt.raw.y.toFixed(2)}
            </div>
          )}
        </div>
      )}
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full flex-1 min-h-0">
        <defs>
          <linearGradient id={`area-grad-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.02" />
          </linearGradient>
          <clipPath id={`plot-clip-${uid}`}>
            <rect x={padL - 8} y={0} width={(plotW + 16) * Math.min(1, sweepProgress)} height={h} />
          </clipPath>
        </defs>

        {/* Horizontal gridlines + Y ticks */}
        {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
          const gy = padT + plotH * (1 - frac);
          const val = minY + rangeY * frac;
          return (
            <g key={idx}>
              <line
                x1={padL}
                y1={gy}
                x2={w - padR}
                y2={gy}
                stroke="currentColor"
                strokeOpacity={frac === 0 ? 0.3 : 0.1}
                strokeDasharray={frac === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 6}
                y={gy + 3}
                textAnchor="end"
                fontSize="9.5"
                className="fill-[#5C5850] dark:fill-[#9AA5B1] font-mono-tabular"
              >
                {Math.abs(val) >= 100 ? Math.round(val) : Number(val.toFixed(1))}
              </text>
            </g>
          );
        })}

        {/* Vertical axis */}
        <line x1={padL} y1={padT} x2={padL} y2={padT + plotH} stroke="currentColor" strokeOpacity="0.3" />

        {element.props.chartType === 'bar' ? (
          coords.slice(0, visibleCount).map((c, i) => {
            const barW = Math.max(16, plotW / pts.length - 12);
            const x = padL + (i * plotW) / pts.length + 6;
            const barH = Math.max(3, padT + plotH - c.y);
            const isPicked = i === leadIdx;
            return (
              <g key={i} className="cursor-pointer" onClick={() => setSelectedPointIdx(i)}>
                <rect
                  x={x}
                  y={c.y}
                  width={barW}
                  height={barH}
                  rx={5}
                  className={isPicked ? 'fill-[#C2410C] dark:fill-[#FB923C]' : 'fill-[#1D4ED8] dark:fill-[#38BDF8]'}
                  fillOpacity={0.88}
                />
                <text
                  x={x + barW / 2}
                  y={c.y - 5}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="600"
                  className="fill-[#1A1916] dark:fill-[#F3F5F7] font-mono-tabular"
                >
                  {Number.isInteger(c.raw.y) ? c.raw.y : c.raw.y.toFixed(1)}
                </text>
                <text
                  x={x + barW / 2}
                  y={padT + plotH + 14}
                  textAnchor="middle"
                  fontSize="9.5"
                  className="fill-[#5C5850] dark:fill-[#9AA5B1]"
                >
                  {String(c.raw.x).slice(0, 10)}
                </text>
              </g>
            );
          })
        ) : (
          <>
            <g clipPath={`url(#plot-clip-${uid})`}>
              {areaD && <path d={areaD} fill={`url(#area-grad-${uid})`} />}
              <path
                d={curveD}
                fill="none"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-[#1D4ED8] dark:stroke-[#38BDF8]"
              />
            </g>

            {coords.slice(0, visibleCount).map((c, i) => {
              const isLead = i === leadIdx;
              const showTick =
                pts.length <= 8 || i === 0 || i === pts.length - 1 || i % Math.ceil(pts.length / 6) === 0;
              return (
                <g key={i} className="cursor-pointer" onClick={() => setSelectedPointIdx(i)}>
                  {isLead && (
                    <>
                      <line
                        x1={c.x}
                        y1={padT}
                        x2={c.x}
                        y2={padT + plotH}
                        stroke="#C2410C"
                        strokeOpacity="0.35"
                        strokeDasharray="3 3"
                      />
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r={12}
                        className="fill-[#C2410C]/20 dark:fill-[#FB923C]/25"
                      />
                    </>
                  )}
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={isLead ? 5.5 : 4}
                    className={isLead ? 'fill-[#C2410C] dark:fill-[#FB923C]' : 'fill-[#1D4ED8] dark:fill-[#38BDF8]'}
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  {c.raw.label && (
                    <text
                      x={c.x}
                      y={c.y - 9}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      className="fill-[#1A1916] dark:fill-[#F3F5F7]"
                    >
                      {c.raw.label}
                    </text>
                  )}
                  {showTick && (
                    <text
                      x={c.x}
                      y={padT + plotH + 14}
                      textAnchor="middle"
                      fontSize="9.5"
                      className="fill-[#5C5850] dark:fill-[#9AA5B1]"
                    >
                      {String(c.raw.x).slice(0, 10)}
                    </text>
                  )}
                </g>
              );
            })}
          </>
        )}

        {element.props.yLabel && (
          <text
            x={13}
            y={padT + plotH / 2}
            textAnchor="middle"
            fontSize="10"
            transform={`rotate(-90 13 ${padT + plotH / 2})`}
            className="fill-[#5C5850] dark:fill-[#9AA5B1]"
          >
            {element.props.yLabel}
          </text>
        )}
        {element.props.xLabel && (
          <text
            x={padL + plotW / 2}
            y={h - 6}
            textAnchor="middle"
            fontSize="10"
            className="fill-[#5C5850] dark:fill-[#9AA5B1]"
          >
            {element.props.xLabel}
          </text>
        )}
      </svg>
    </div>
  );
};
