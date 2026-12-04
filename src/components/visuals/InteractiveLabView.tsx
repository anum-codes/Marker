import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { InkColor, VisualElement } from '../../lib/lesson-schema/schema.ts';

interface InteractiveLabViewProps {
  element: Extract<VisualElement, { kind: 'interactive_lab' }>;
  progress: number;
  activeStep?: number;
  activeSegmentIndex?: number;
  isPlaying?: boolean;
  reducedMotion?: boolean;
}

const INK_TEXT: Record<InkColor, string> = {
  black: 'text-[#1A1916] dark:text-[#F3F5F7]',
  blue: 'text-[#1D4ED8] dark:text-[#38BDF8]',
  red: 'text-[#C2410C] dark:text-[#FB923C]',
  green: 'text-[#15803D] dark:text-[#4ADE80]',
};

const INK_HEX: Record<InkColor, string> = {
  black: '#334155',
  blue: '#1D4ED8',
  red: '#C2410C',
  green: '#15803D',
};

export const InteractiveLabView: React.FC<InteractiveLabViewProps> = ({
  element,
  progress,
  activeStep,
  activeSegmentIndex = 0,
  isPlaying = true,
  reducedMotion = false,
}) => {
  const { title, prompt, visualStyle, variables, presets, readouts } = element.props;

  const [manualPresetId, setManualPresetId] = useState<string | null>(null);
  const [manualValues, setManualValues] = useState<Record<string, number> | null>(null);
  const [animPhase, setAnimPhase] = useState(0);

  useEffect(() => {
    if (!isPlaying || reducedMotion) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setAnimPhase((p) => (p + dt) % 120);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, reducedMotion]);

  const syncedPresetIdx = Math.min(
    presets.length - 1,
    Math.max(0, activeStep ?? Math.min(presets.length - 1, Math.floor((activeSegmentIndex / 3) * presets.length)))
  );
  const activePreset =
    (manualPresetId ? presets.find((p) => p.id === manualPresetId) : undefined) ??
    presets[syncedPresetIdx] ??
    presets[0];

  const currentValues = useMemo(() => {
    const out: Record<string, number> = {};
    for (const v of variables) {
      if (manualValues && typeof manualValues[v.id] === 'number') {
        out[v.id] = manualValues[v.id];
      } else if (activePreset && typeof activePreset.values[v.id] === 'number') {
        out[v.id] = activePreset.values[v.id];
      } else {
        out[v.id] = v.defaultValue;
      }
    }
    return out;
  }, [variables, manualValues, activePreset]);

  const normalizedVars = useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of variables) {
      const span = Math.max(1e-6, v.max - v.min);
      map[v.id] = Math.max(0, Math.min(1, (currentValues[v.id] - v.min) / span));
    }
    return map;
  }, [variables, currentValues]);

  const computedReadouts = useMemo(() => {
    return readouts.map((r, idx) => {
      let val = r.base;
      for (const [varId, weight] of Object.entries(r.weights)) {
        const norm = normalizedVars[varId] ?? 0.5;
        val += weight * norm;
      }
      if (typeof r.min === 'number') val = Math.max(r.min, val);
      if (typeof r.max === 'number') val = Math.min(r.max, val);
      const minBound = r.min ?? 0;
      const maxBound =
        r.max ?? Math.max(100, r.base + Object.values(r.weights).reduce((a, b) => a + Math.max(0, b), 0));
      const pct = Math.max(0, Math.min(1, (val - minBound) / Math.max(1e-6, maxBound - minBound)));
      const accent: InkColor = r.accent ?? (idx === 0 ? 'blue' : idx === 1 ? 'red' : 'green');
      return { ...r, value: val, pct, accent };
    });
  }, [readouts, normalizedVars]);

  const isManual = manualPresetId !== null || manualValues !== null;
  const primaryVar = variables[0];
  const primaryNorm = normalizedVars[primaryVar.id] ?? 0.5;
  const secondaryNorm = variables[1] ? normalizedVars[variables[1].id] ?? 0.5 : 0.5;
  const mainReadout = computedReadouts[0];
  const secondReadout = computedReadouts[1];

  const handleSelectPreset = (presetId: string) => {
    const target = presets.find((p) => p.id === presetId);
    setManualPresetId(presetId);
    setManualValues(target ? { ...target.values } : null);
  };

  const handleSliderChange = (varId: string, nextVal: number) => {
    setManualValues((prev) => ({
      ...(prev ?? currentValues),
      [varId]: nextVal,
    }));
  };

  const formatNum = (val?: number) => {
    if (typeof val !== 'number') return '0';
    return Number.isInteger(val) ? String(val) : val.toFixed(1);
  };

  const renderInteractiveSvg = () => {
    const speedFactor = 0.55 + primaryNorm * 1.65;

    if (visualStyle === 'meter_gauge') {
      const pct = mainReadout ? mainReadout.pct : primaryNorm;
      const angleDeg = -90 + pct * 180;
      const rad = ((angleDeg - 90) * Math.PI) / 180;
      const cx = 148;
      const cy = 128;
      const R = 84;
      const nx = cx + Math.cos(rad) * 68;
      const ny = cy + Math.sin(rad) * 68;
      const arcLen = Math.PI * R;
      const filledLen = arcLen * pct;
      const barPct = secondReadout ? secondReadout.pct : secondaryNorm;
      const stateTag = pct >= 0.72 ? 'HIGH' : pct >= 0.36 ? 'ACTIVE' : 'LOW';
      const stateColor = pct >= 0.72 ? '#C2410C' : pct >= 0.36 ? '#1D4ED8' : '#15803D';

      return (
        <svg viewBox="0 0 440 176" className="w-full h-full">
          <defs>
            <linearGradient id="gauge-arc-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#15803D" />
              <stop offset="55%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#C2410C" />
            </linearGradient>
          </defs>

          {/* Subtle instrument backing */}
          <rect x="14" y="12" width="268" height="152" rx="12" fill="currentColor" fillOpacity="0.03" stroke="currentColor" strokeOpacity="0.1" />

          {/* Graduated Tick Marks */}
          {[0, 0.25, 0.5, 0.75, 1].map((tick, idx) => {
            const tAng = ((-90 + tick * 180 - 90) * Math.PI) / 180;
            const x1 = cx + Math.cos(tAng) * (R + 6);
            const y1 = cy + Math.sin(tAng) * (R + 6);
            const x2 = cx + Math.cos(tAng) * (R + 13);
            const y2 = cy + Math.sin(tAng) * (R + 13);
            return <line key={idx} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.8" />;
          })}

          <path
            d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="13"
            strokeLinecap="round"
          />
          <path
            d={`M ${cx - R} ${cy} A ${R} ${R} 0 0 1 ${cx + R} ${cy}`}
            fill="none"
            stroke="url(#gauge-arc-grad)"
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={`${filledLen.toFixed(1)} ${arcLen.toFixed(1)}`}
          />
          <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={stateColor} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx={cx} cy={cy} r="7.5" fill="#1A1916" stroke="#FFFFFF" strokeWidth="2.2" />

          <text x={cx} y="148" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="currentColor">
            {mainReadout?.label}: {formatNum(mainReadout?.value)}{mainReadout?.unit}
          </text>
          <text x={cx} y="29" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={stateColor}>
            ● {stateTag}
          </text>

          {/* Right Animated Energy / Flow Conduit */}
          <rect x="294" y="12" width="132" height="152" rx="12" fill="currentColor" fillOpacity="0.04" stroke="currentColor" strokeOpacity="0.12" />
          <text x="360" y="34" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.82">
            {(secondReadout?.label || primaryVar.label).slice(0, 18)}
          </text>

          {/* Conduit Pipe + Streaming Particles */}
          <rect x="312" y="54" width="96" height="22" rx="11" fill="currentColor" fillOpacity="0.1" stroke={stateColor} strokeOpacity="0.35" />
          <rect x="314" y="56" width={Math.max(10, 92 * barPct)} height="18" rx="9" fill="#15803D" fillOpacity="0.82" />
          {!reducedMotion &&
            [0, 0.33, 0.66].map((offset, idx) => {
              const t = (animPhase * speedFactor * 0.65 + offset) % 1;
              const px = 318 + t * 84;
              return <circle key={idx} cx={px} cy="65" r="3" fill="#FFFFFF" fillOpacity={0.9} />;
            })}

          <text x="360" y="108" textAnchor="middle" fontSize="18" fontWeight="700" fill="#15803D" className="font-mono-tabular">
            {secondReadout ? `${formatNum(secondReadout.value)}${secondReadout.unit}` : `${currentValues[primaryVar.id]}${primaryVar.unit}`}
          </text>
          <text x="360" y="132" textAnchor="middle" fontSize="10" fill="currentColor" fillOpacity="0.65">
            {primaryVar.label}: {currentValues[primaryVar.id]}{primaryVar.unit}
          </text>
        </svg>
      );
    }

    if (visualStyle === 'curve_explore') {
      const amp = 0.42 + secondaryNorm * 0.56;
      const exp = 0.68 + (1 - primaryNorm) * 0.72;
      const livePts: string[] = [];
      const basePts: string[] = [];
      const baseExp = 0.68 + 0.5 * 0.72;

      for (let i = 0; i <= 28; i++) {
        const u = i / 28;
        const px = 50 + u * 352;
        const yLive = Math.min(1, Math.max(0.04, Math.pow(u, exp) * amp));
        const yBase = Math.min(1, Math.max(0.04, Math.pow(u, baseExp) * 0.7));
        livePts.push(`${px.toFixed(1)},${(140 - yLive * 108).toFixed(1)}`);
        basePts.push(`${px.toFixed(1)},${(140 - yBase * 108).toFixed(1)}`);
      }
      const curX = 50 + primaryNorm * 352;
      const curY = 140 - Math.min(1, Math.max(0.04, Math.pow(primaryNorm, exp) * amp)) * 108;
      const areaD = `M 50,140 L ${livePts.join(' L ')} L 402,140 Z`;

      const pulseU = reducedMotion ? primaryNorm : (animPhase * 0.25) % 1;
      const pulseX = 50 + pulseU * 352;
      const pulseY = 140 - Math.min(1, Math.max(0.04, Math.pow(pulseU, exp) * amp)) * 108;

      return (
        <svg viewBox="0 0 440 176" className="w-full h-full">
          <defs>
            <linearGradient id="lab-curve-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1].map((g, i) => (
            <line
              key={i}
              x1="50"
              y1={140 - g * 108}
              x2="404"
              y2={140 - g * 108}
              stroke="currentColor"
              strokeOpacity="0.1"
              strokeDasharray="3 3"
            />
          ))}
          <line x1="50" y1="22" x2="50" y2="142" stroke="currentColor" strokeOpacity="0.34" />
          <line x1="50" y1="140" x2="406" y2="140" stroke="currentColor" strokeOpacity="0.34" />

          {/* Ghost baseline vs Live Shaded Curve */}
          <polyline fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.8" strokeDasharray="5 4" points={basePts.join(' ')} />
          <path d={areaD} fill="url(#lab-curve-fill)" />
          <polyline fill="none" stroke="#1D4ED8" strokeWidth="3.2" strokeLinecap="round" points={livePts.join(' ')} />

          {/* Moving pulse tracer + operating crosshair */}
          {!reducedMotion && <circle cx={pulseX} cy={pulseY} r="3.5" fill="#38BDF8" fillOpacity="0.85" />}
          <line x1={curX} y1="24" x2={curX} y2="140" stroke="#C2410C" strokeOpacity="0.48" strokeDasharray="3 3" />
          <line x1="50" y1={curY} x2={curX} y2={curY} stroke="#C2410C" strokeOpacity="0.48" strokeDasharray="3 3" />
          <circle cx={curX} cy={curY} r="10" fill="#C2410C" fillOpacity="0.18" />
          <circle cx={curX} cy={curY} r="5.5" fill="#C2410C" stroke="#FFFFFF" strokeWidth="1.8" />

          <text x="225" y="164" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.8">
            {primaryVar.label}: {currentValues[primaryVar.id]}{primaryVar.unit} · Dashed = Baseline
          </text>
        </svg>
      );
    }

    if (visualStyle === 'balance_ratio') {
      const leftRatio = mainReadout ? mainReadout.pct : primaryNorm;
      const rightRatio = secondReadout ? secondReadout.pct : 1 - primaryNorm * 0.6;
      const diff = rightRatio - leftRatio;
      const tilt = Math.max(-15, Math.min(15, diff * 26));
      const balanceLabel = Math.abs(diff) < 0.08 ? 'EQUILIBRIUM' : diff > 0 ? 'RIGHT DOMINANT' : 'LEFT DOMINANT';

      return (
        <svg viewBox="0 0 440 176" className="w-full h-full">
          <text x="220" y="22" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1D4ED8">
            ● {balanceLabel}
          </text>
          <polygon points="220,122 200,152 240,152" fill="currentColor" fillOpacity="0.22" />
          <circle cx="220" cy="118" r="6" fill="#1D4ED8" />

          <g transform={`translate(220, 116) rotate(${tilt.toFixed(1)})`}>
            <line x1="-132" y1="0" x2="132" y2="0" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" />
            <rect x="-152" y={-(22 + leftRatio * 60)} width="56" height={22 + leftRatio * 60} rx="7" fill="#1D4ED8" fillOpacity="0.86" />
            <text x="-124" y={-(28 + leftRatio * 60)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">
              {mainReadout ? `${formatNum(mainReadout.value)}${mainReadout.unit}` : 'A'}
            </text>
            <rect x="96" y={-(22 + rightRatio * 60)} width="56" height={22 + rightRatio * 60} rx="7" fill="#C2410C" fillOpacity="0.86" />
            <text x="124" y={-(28 + rightRatio * 60)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#C2410C">
              {secondReadout ? `${formatNum(secondReadout.value)}${secondReadout.unit}` : 'B'}
            </text>
          </g>
          <text x="96" y="168" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor">
            {(mainReadout?.label || primaryVar.label).slice(0, 22)}
          </text>
          <text x="344" y="168" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor">
            {(secondReadout?.label || 'Response').slice(0, 22)}
          </text>
        </svg>
      );
    }

    // Default: dynamic wave/field interactive comparison with animated waves, vectors & particle stream
    const leftAmp = 14 + primaryNorm * 24;
    const rightAmp = 14 + (secondReadout ? secondReadout.pct : secondaryNorm) * 24;
    const pulseR = reducedMotion ? 0 : Math.sin(animPhase * 4) * 4;
    const streamOffset = reducedMotion ? 0.5 : (animPhase * speedFactor * 0.55) % 1;

    return (
      <svg viewBox="0 0 440 176" className="w-full h-full">
        <defs>
          <radialGradient id="lab-left-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.02" />
          </radialGradient>
          <radialGradient id="lab-right-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#C2410C" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#C2410C" stopOpacity="0.02" />
          </radialGradient>
          <marker id="lab-arr" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0 L7,3.5 L0,7 Z" fill="#15803D" />
          </marker>
        </defs>

        {/* Left Cause Zone with pulsing concentric energy halo */}
        <rect x="16" y="14" width="166" height="148" rx="14" fill="#1D4ED8" fillOpacity="0.05" stroke="#1D4ED8" strokeOpacity="0.22" />
        <circle cx="99" cy="78" r={leftAmp + 18 + pulseR} fill="url(#lab-left-glow)" />
        <circle cx="99" cy="78" r={leftAmp + 7} fill="none" stroke="#1D4ED8" strokeOpacity="0.35" strokeDasharray="4 4" />
        <circle cx="99" cy="78" r={leftAmp} fill="#1D4ED8" fillOpacity="0.24" stroke="#1D4ED8" strokeWidth="2.6" />
        <text x="99" y="82" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor" className="font-mono-tabular">
          {mainReadout ? `${formatNum(mainReadout.value)}${mainReadout.unit}` : `${currentValues[primaryVar.id]}${primaryVar.unit}`}
        </text>
        <text x="99" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.85">
          {(mainReadout?.label || primaryVar.label).slice(0, 22)}
        </text>

        {/* Causal Flow Stream with moving particles */}
        <path d="M 188 78 Q 220 56 250 78" fill="none" stroke="#15803D" strokeWidth="2.6" strokeDasharray="5 3" markerEnd="url(#lab-arr)" />
        {!reducedMotion &&
          [0, 0.5].map((off, idx) => {
            const t = (streamOffset + off) % 1;
            const px = 190 + t * 58;
            const py = 78 - Math.sin(t * Math.PI) * 11;
            return <circle key={idx} cx={px} cy={py} r="4" fill="#15803D" />;
          })}
        <text x="220" y="104" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#15803D">
          drives
        </text>

        {/* Right Result Zone with proportional vector bar & halo */}
        <rect x="258" y="14" width="166" height="148" rx="14" fill="#C2410C" fillOpacity="0.05" stroke="#C2410C" strokeOpacity="0.22" />
        <circle cx="341" cy="78" r={rightAmp + 18 - pulseR * 0.7} fill="url(#lab-right-glow)" />
        <circle cx="341" cy="78" r={rightAmp + 7} fill="none" stroke="#C2410C" strokeOpacity="0.35" strokeDasharray="4 4" />
        <circle cx="341" cy="78" r={rightAmp} fill="#C2410C" fillOpacity="0.24" stroke="#C2410C" strokeWidth="2.6" />
        <text x="341" y="82" textAnchor="middle" fontSize="13" fontWeight="700" fill="currentColor" className="font-mono-tabular">
          {secondReadout ? `${formatNum(secondReadout.value)}${secondReadout.unit}` : `${Math.round(primaryNorm * 100)}%`}
        </text>
        <text x="341" y="144" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor" fillOpacity="0.85">
          {(secondReadout?.label || 'Result').slice(0, 22)}
        </text>
      </svg>
    );
  };

  return (
    <div
      className="w-full h-full flex flex-col p-2.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white/95 dark:bg-[#161D24]/95 overflow-hidden"
      style={{ opacity: Math.min(1, progress * 1.4) }}
    >
      {/* Top Header + Scenario Selector Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 shrink-0" dir="auto">
        <div className="flex items-center gap-1.5 min-w-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#1D4ED8] dark:text-[#38BDF8] shrink-0" />
          <span className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7] truncate">
            {title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          {presets.map((preset) => {
            const isActive = activePreset?.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`px-2 py-0.5 rounded-md border text-[10.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[#1D4ED8] dark:border-[#38BDF8] bg-[#1D4ED8] dark:bg-[#38BDF8] text-white dark:text-[#14191D]'
                    : 'border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D] text-[#1A1916] dark:text-[#F3F5F7] hover:border-[#1D4ED8]/50'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
          {isManual && (
            <button
              type="button"
              onClick={() => {
                setManualPresetId(null);
                setManualValues(null);
              }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#1D4ED8]/10 dark:bg-[#38BDF8]/15 text-[#1D4ED8] dark:text-[#38BDF8] text-[10.5px] font-semibold cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Sync
            </button>
          )}
        </div>
      </div>

      {/* Dominant Interactive Physics/Model Canvas (~62% height) */}
      <div className="flex-1 min-h-0 rounded-lg border border-[#EAE4D7] dark:border-[#2C363F] bg-[#FAF8F3]/70 dark:bg-[#0F172A]/85 px-2 py-1 text-[#1A1916] dark:text-[#F3F5F7]">
        {renderInteractiveSvg()}
      </div>

      {/* Compact Control & Readout Deck */}
      <div className="mt-1.5 flex flex-col gap-1.5 shrink-0">
        {activePreset && (
          <div
            dir="auto"
            className="px-2.5 py-1 rounded-md bg-[#1D4ED8]/6 dark:bg-[#38BDF8]/10 text-[10.5px] text-[#1A1916] dark:text-[#F3F5F7] leading-snug truncate"
            title={activePreset.explanation || prompt}
          >
            {activePreset.explanation || prompt}
          </div>
        )}

        <div className={`grid gap-2 ${variables.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {variables.map((v) => (
            <label key={v.id} className="flex flex-col gap-0.5 text-[10.5px]" dir="auto">
              <div className="flex items-center justify-between gap-2 font-medium text-[#1A1916] dark:text-[#F3F5F7]">
                <span className="truncate">{v.label}</span>
                <span className="font-mono-tabular font-semibold text-[#1D4ED8] dark:text-[#38BDF8] shrink-0" dir="ltr">
                  {currentValues[v.id]}
                  {v.unit}
                </span>
              </div>
              <input
                type="range"
                min={v.min}
                max={v.max}
                step={v.step}
                value={currentValues[v.id]}
                aria-label={`${v.label}: ${currentValues[v.id]} ${v.unit}`}
                onChange={(e) => handleSliderChange(v.id, Number(e.target.value))}
                className="w-full accent-[#1D4ED8] dark:accent-[#38BDF8] cursor-pointer"
              />
            </label>
          ))}
        </div>

        <div className={`grid gap-1.5 ${computedReadouts.length >= 3 ? 'grid-cols-3' : computedReadouts.length === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {computedReadouts.map((ro) => (
            <div
              key={ro.id}
              dir="auto"
              className="px-2 py-0.5 rounded-md border border-[#E2DDD3] dark:border-[#2C363F] bg-[#FAF8F3] dark:bg-[#14191D] flex items-center justify-between gap-1.5 text-[10.5px]"
            >
              <span className="truncate text-[#5C5850] dark:text-[#9AA5B1] flex items-center gap-1.5">
                <span className="w-1.5 h-3 rounded-full shrink-0" style={{ backgroundColor: INK_HEX[ro.accent] }} />
                <span className="truncate">{ro.label}</span>
              </span>
              <span className={`font-mono-tabular font-bold shrink-0 ${INK_TEXT[ro.accent]}`} dir="ltr">
                {formatNum(ro.value)}
                {ro.unit}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
