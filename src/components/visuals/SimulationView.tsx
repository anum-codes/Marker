import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { SimulationPreset, VisualElement } from '../../lib/lesson-schema/schema.ts';

type SimProps = {
  element: Extract<VisualElement, { kind: 'sim' }>;
  progress: number;
  isPlaying?: boolean;
  currentTimeMs?: number;
};

export const SimulationView: React.FC<SimProps> = ({
  element,
  progress,
  isPlaying = true,
  currentTimeMs = 0,
}) => {
  const preset: SimulationPreset = element.props.preset;
  const init = element.props.initialParams ?? {};

  const [paramA, setParamA] = useState<number>(
    Number(init.monthIndex ?? init.freq ?? init.angle ?? init.stage ?? init.step ?? init.mean ?? 5)
  );
  const [paramB, setParamB] = useState<number>(
    Number(init.axialTilt ?? init.amplitude ?? init.velocity ?? init.shift ?? init.sigma ?? 23.5)
  );
  const [userInteracted, setUserInteracted] = useState(false);
  const [animPhase, setAnimPhase] = useState(0);

  useEffect(() => {
    if (!isPlaying) return;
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
  }, [isPlaying]);

  const handleSliderA = (val: number) => {
    setUserInteracted(true);
    setParamA(val);
  };

  const handleSliderB = (val: number) => {
    setUserInteracted(true);
    setParamB(val);
  };

  const renderContent = () => {
    switch (preset) {
      case 'seasons_orbit': {
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const autoMonth = !userInteracted && isPlaying ? (5 + animPhase * 0.45) % 12 : paramA;
        const mIdx = Math.max(0, Math.min(11, Math.round(autoMonth) % 12));
        const tilt = Math.max(0, Math.min(45, paramB));
        const orbitAngle = (((userInteracted ? mIdx : autoMonth) - 5) / 12) * Math.PI * 2;
        const ex = 180 + Math.cos(orbitAngle) * 110;
        const ey = 108 + Math.sin(orbitAngle) * 46;
        const northSolarIntensity = Math.round(50 + 42 * Math.cos(orbitAngle) * (tilt / 23.5));
        const southSolarIntensity = Math.round(100 - northSolarIntensity);
        const photonT = (animPhase * 0.85) % 1;
        const px = 180 + (ex - 180) * photonT;
        const py = 108 + (ey - 108) * photonT;

        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 215" className="w-full flex-1">
              <ellipse cx="180" cy="108" rx="110" ry="46" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeDasharray="4 4" />
              <circle cx="180" cy="108" r={22 + Math.sin(animPhase * 4) * 1.2} fill="#F59E0B" />
              <circle cx="180" cy="108" r={31 + Math.sin(animPhase * 4) * 2.5} fill="#F59E0B" fillOpacity="0.16" />
              <text x="180" y="112" textAnchor="middle" fontSize="11" fill="#1A1916" fontWeight="700">Sun</text>
              {/* Animated sunlight ray + photon pulse */}
              <line x1="180" y1="108" x2={ex} y2={ey} stroke="#F59E0B" strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="4 3" />
              <circle cx={px} cy={py} r="3.6" fill="#FBBF24" />
              <g transform={`translate(${ex.toFixed(1)}, ${ey.toFixed(1)})`}>
                <circle cx="0" cy="0" r="16" fill="#0284C7" />
                <path d="M -14 -4 Q 0 -10 14 -2" fill="none" stroke="#4ADE80" strokeWidth="3" />
                <g transform={`rotate(${tilt})`}>
                  <line x1="0" y1="-26" x2="0" y2="26" stroke="#C2410C" strokeWidth="2.5" />
                  <circle cx="0" cy="-26" r="2.5" fill="#C2410C" />
                  <text x="8" y="-20" fontSize="9" fill="currentColor" fontWeight="600">N</text>
                </g>
              </g>
              <text x="14" y="20" fontSize="11" fill="currentColor" fontWeight="600">
                Month: {months[mIdx]} · Axial Tilt: {tilt.toFixed(1)}°
              </text>
              <text x="14" y="202" fontSize="10" fill="currentColor" fillOpacity="0.75">
                North Solar Energy: {northSolarIntensity}% · South Solar Energy: {southSolarIntensity}%
              </text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Orbit Month: {months[mIdx]}</span>
                <input type="range" min={0} max={11} step={1} value={mIdx} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Axial Tilt: {tilt.toFixed(1)}°</span>
                <input type="range" min={0} max={45} step={0.5} value={tilt} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }

      case 'cell_immune': {
        const timeCycleStage = currentTimeMs > 0 ? Math.max(1, Math.min(3, Math.ceil(((animPhase % 9) / 9) * 3))) : Math.max(1, Math.min(3, Math.ceil(progress * 3)));
        const stage = userInteracted ? Math.max(1, Math.min(3, Math.round(paramA))) : timeCycleStage;
        const pulse = Math.sin(animPhase * 4) * 3;
        const stages = [
          { title: '1. Lipid Bubble Entry', desc: 'Protective fat droplet delivers temporary mRNA strand into cytoplasm.' },
          { title: '2. Ribosome Translation', desc: 'Ribosome reads mRNA recipe to assemble harmless surface spike proteins.' },
          { title: '3. Antibody Training', desc: 'Immune cells recognize the spike and store memory antibodies; mRNA degrades.' },
        ];
        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 190" className="w-full flex-1">
              <ellipse cx="180" cy="100" rx="152" ry="74" fill="#0EA5E9" fillOpacity="0.08" stroke="#0284C7" strokeWidth="2" />
              <circle cx="95" cy="105" r="34" fill="#6366F1" fillOpacity="0.16" stroke="#4F46E5" strokeWidth="1.5" strokeDasharray="3 3" />
              <text x="95" y="108" textAnchor="middle" fontSize="10" fill="currentColor">Nucleus (DNA)</text>
              <path
                d={`M 155 112 Q 175 ${95 + pulse} 198 112 T 236 112`}
                fill="none"
                stroke="#C2410C"
                strokeWidth="3"
              />
              <text x="195" y="132" textAnchor="middle" fontSize="10" fill="#C2410C" fontWeight="600">mRNA Recipe</text>
              {stage >= 2 && (
                <g transform={`translate(${Math.sin(animPhase * 2) * 14}, 0)`}>
                  <ellipse cx="195" cy="96" rx="22" ry="12" fill="#15803D" fillOpacity="0.22" stroke="#15803D" strokeWidth="2" />
                  <text x="195" y="78" textAnchor="middle" fontSize="10" fill="#15803D" fontWeight="600">Ribosome</text>
                </g>
              )}
              {stage >= 3 && (
                <g transform={`translate(0, ${Math.cos(animPhase * 3) * 4})`}>
                  <path d="M 272 72 L 282 86 M 282 86 L 294 74 M 282 86 L 282 104" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
                  <text x="282" y="122" textAnchor="middle" fontSize="10" fill="#1D4ED8" fontWeight="600">Antibody</text>
                </g>
              )}
            </svg>
            <div className="flex items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-semibold">{stages[stage - 1].title}: </span>
                <span className="text-[#5C5850] dark:text-[#9AA5B1]">{stages[stage - 1].desc}</span>
              </div>
              <div className="flex gap-1 shrink-0">
                {[1, 2, 3].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleSliderA(s)}
                    className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                      stage === s ? 'bg-[#1D4ED8] text-white' : 'bg-[#F2EFE9] dark:bg-[#222B32]'
                    }`}
                  >
                    Step {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        );
      }

      case 'wave_interference': {
        const freq = Math.max(1, Math.min(6, paramA));
        const amp = Math.max(8, Math.min(34, paramB));
        const phaseShift = animPhase * 3.4;
        const pts1: string[] = [];
        const pts2: string[] = [];
        const ptsSum: string[] = [];
        for (let x = 20; x <= 340; x += 3) {
          const t = (x - 20) / 320;
          const y1 = Math.sin(t * Math.PI * 2 * freq - phaseShift) * (amp * 0.55);
          const y2 = Math.sin(t * Math.PI * 2 * (freq * 1.5) - phaseShift * 1.25) * (amp * 0.45);
          pts1.push(`${x},${(48 + y1).toFixed(1)}`);
          pts2.push(`${x},${(95 + y2).toFixed(1)}`);
          ptsSum.push(`${x},${(148 + y1 + y2).toFixed(1)}`);
        }
        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 190" className="w-full flex-1">
              <line x1="20" y1="48" x2="340" y2="48" stroke="currentColor" strokeOpacity="0.12" />
              <line x1="20" y1="95" x2="340" y2="95" stroke="currentColor" strokeOpacity="0.12" />
              <line x1="20" y1="148" x2="340" y2="148" stroke="currentColor" strokeOpacity="0.18" />
              <polyline fill="none" stroke="#0284C7" strokeWidth="2" points={pts1.join(' ')} />
              <polyline fill="none" stroke="#15803D" strokeWidth="1.8" strokeDasharray="4 2" points={pts2.join(' ')} />
              <polyline fill="none" stroke="#C2410C" strokeWidth="2.8" points={ptsSum.join(' ')} />
              <text x="20" y="18" fontSize="10" fill="#0284C7" fontWeight="600">Wave 1 (f={freq.toFixed(1)} Hz)</text>
              <text x="140" y="18" fontSize="10" fill="#15803D" fontWeight="600">Wave 2 (1.5f)</text>
              <text x="245" y="18" fontSize="10" fill="#C2410C" fontWeight="600">Sum (Superposition)</text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Frequency: {freq.toFixed(1)} Hz</span>
                <input type="range" min={1} max={6} step={0.5} value={freq} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Amplitude: {amp.toFixed(0)} px</span>
                <input type="range" min={8} max={34} step={1} value={amp} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }

      case 'projectile_motion': {
        const angle = Math.max(15, Math.min(80, paramA * 6));
        const vel = Math.max(15, Math.min(45, paramB));
        const rad = (angle * Math.PI) / 180;
        const g = 9.81;
        const tFlight = (2 * vel * Math.sin(rad)) / g;
        const range = vel * Math.cos(rad) * tFlight;
        const maxH = (vel * vel * Math.sin(rad) * Math.sin(rad)) / (2 * g);
        const pathPts: string[] = [];
        for (let i = 0; i <= 28; i++) {
          const t = (i / 28) * tFlight;
          const x = vel * Math.cos(rad) * t;
          const y = vel * Math.sin(rad) * t - 0.5 * g * t * t;
          pathPts.push(`${(28 + x * 1.4).toFixed(1)},${(165 - y * 1.4).toFixed(1)}`);
        }
        const flightFrac = (animPhase * 0.42) % 1;
        const curT = flightFrac * tFlight;
        const ballX = 28 + vel * Math.cos(rad) * curT * 1.4;
        const ballY = 165 - (vel * Math.sin(rad) * curT - 0.5 * g * curT * curT) * 1.4;
        const curVx = vel * Math.cos(rad) * 1.05;
        const curVy = (vel * Math.sin(rad) - g * curT) * 1.05;

        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 185" className="w-full flex-1">
              <defs>
                <marker id="proj-arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#C2410C" />
                </marker>
              </defs>
              <line x1="20" y1="165" x2="340" y2="165" stroke="currentColor" strokeOpacity="0.3" />
              <polyline fill="none" stroke="#1D4ED8" strokeWidth="2.4" strokeDasharray="5 3" points={pathPts.join(' ')} />
              {/* Live velocity vector & horizontal component */}
              <line x1={ballX} y1={ballY} x2={ballX + curVx} y2={ballY} stroke="#15803D" strokeWidth="1.8" />
              <line x1={ballX} y1={ballY} x2={ballX + curVx} y2={ballY - curVy} stroke="#C2410C" strokeWidth="2.4" markerEnd="url(#proj-arr)" />
              <circle cx={ballX} cy={ballY} r="7" fill="#1D4ED8" fillOpacity="0.22" />
              <circle cx={ballX} cy={ballY} r="4.5" fill="#1D4ED8" />
              <text x="20" y="20" fontSize="10.5" fill="currentColor" fontWeight="600">
                Range: {range.toFixed(1)} m · Peak: {maxH.toFixed(1)} m · Air: {tFlight.toFixed(2)} s
              </text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Launch Angle: {angle.toFixed(0)}°</span>
                <input type="range" min={3} max={13} step={1} value={paramA} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Initial Speed: {vel.toFixed(0)} m/s</span>
                <input type="range" min={15} max={45} step={1} value={paramB} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }

      case 'pendulum_forces': {
        const baseTheta = Math.max(-55, Math.min(55, (paramA - 6) * 8));
        const swingAmplitude = Math.abs(baseTheta) > 8 ? Math.abs(baseTheta) : 34;
        const thetaDeg = !userInteracted && isPlaying ? swingAmplitude * Math.cos(animPhase * 2.2) : baseTheta;
        const length = Math.max(70, Math.min(120, paramB * 3));
        const rad = (thetaDeg * Math.PI) / 180;
        const pivotX = 180;
        const pivotY = 24;
        const bobX = pivotX + Math.sin(rad) * length;
        const bobY = pivotY + Math.cos(rad) * length;
        const mgLen = 42;
        const tangX = Math.cos(rad) * (-Math.sin(rad) * mgLen);
        const tangY = -Math.sin(rad) * (-Math.sin(rad) * mgLen);
        const tensionX = -(Math.sin(rad) * mgLen * Math.cos(rad));
        const tensionY = -(Math.cos(rad) * mgLen * Math.cos(rad));

        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 190" className="w-full flex-1">
              <defs>
                <marker id="vec-red" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#C2410C" />
                </marker>
                <marker id="vec-blue" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#1D4ED8" />
                </marker>
                <marker id="vec-green" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#15803D" />
                </marker>
              </defs>
              <line x1="120" y1={pivotY} x2="240" y2={pivotY} stroke="currentColor" strokeOpacity="0.4" strokeWidth="3" />
              <line x1={pivotX} y1={pivotY} x2={pivotX} y2="170" stroke="currentColor" strokeOpacity="0.18" strokeDasharray="4 4" />
              <line x1={pivotX} y1={pivotY} x2={bobX} y2={bobY} stroke="currentColor" strokeWidth="2.2" />
              <line x1={bobX} y1={bobY} x2={bobX + tensionX} y2={bobY + tensionY} stroke="#1D4ED8" strokeWidth="2.5" markerEnd="url(#vec-blue)" />
              <line x1={bobX} y1={bobY} x2={bobX} y2={bobY + mgLen} stroke="#C2410C" strokeWidth="2.5" markerEnd="url(#vec-red)" />
              {Math.abs(thetaDeg) > 3 && (
                <line x1={bobX} y1={bobY} x2={bobX + tangX} y2={bobY + tangY} stroke="#15803D" strokeWidth="2.5" markerEnd="url(#vec-green)" />
              )}
              <circle cx={bobX} cy={bobY} r="11" fill="#1A1916" stroke="#FFFFFF" strokeWidth="2" />
              <text x="16" y="20" fontSize="10" fill="#C2410C" fontWeight="600">Gravity (mg)</text>
              <text x="16" y="34" fontSize="10" fill="#1D4ED8" fontWeight="600">Tension (T)</text>
              <text x="16" y="48" fontSize="10" fill="#15803D" fontWeight="600">Restoring Force (-mg sin θ)</text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Angle θ: {thetaDeg.toFixed(0)}°</span>
                <input type="range" min={0} max={12} step={1} value={paramA} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Cord Length: {length.toFixed(0)} cm</span>
                <input type="range" min={24} max={40} step={1} value={paramB} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }

      case 'probability_distribution': {
        const meanShift = Math.max(-45, Math.min(45, (paramA - 5) * 9));
        const sigma = Math.max(18, Math.min(54, paramB * 1.4));
        const muX = 180 + meanShift;
        const pts: string[] = [];
        for (let x = 25; x <= 335; x += 4) {
          const z = (x - muX) / sigma;
          const y = 152 - Math.exp(-0.5 * z * z) * 112;
          pts.push(`${x},${y.toFixed(1)}`);
        }
        const areaPts = [`${muX - sigma},152`];
        for (let x = Math.max(25, Math.round(muX - sigma)); x <= Math.min(335, Math.round(muX + sigma)); x += 4) {
          const z = (x - muX) / sigma;
          areaPts.push(`${x},${(152 - Math.exp(-0.5 * z * z) * 112).toFixed(1)}`);
        }
        areaPts.push(`${muX + sigma},152`);
        const sampleX = muX + Math.sin(animPhase * 2.7) * sigma * 0.95;
        const sampleZ = (sampleX - muX) / sigma;
        const sampleY = 152 - Math.exp(-0.5 * sampleZ * sampleZ) * 112;

        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 185" className="w-full flex-1">
              <line x1="25" y1="152" x2="335" y2="152" stroke="currentColor" strokeOpacity="0.35" />
              <polygon points={areaPts.join(' ')} fill="#1D4ED8" fillOpacity={0.18 + Math.sin(animPhase * 3) * 0.05} />
              <polyline fill="none" stroke="#1D4ED8" strokeWidth="2.8" points={pts.join(' ')} />
              <line x1={muX} y1="36" x2={muX} y2="152" stroke="#C2410C" strokeWidth="2" strokeDasharray="4 3" />
              <circle cx={sampleX} cy={sampleY} r="4.5" fill="#C2410C" />
              <text x={muX} y="24" textAnchor="middle" fontSize="10" fill="#C2410C" fontWeight="600">Mean (μ)</text>
              <text x={muX} y="168" textAnchor="middle" fontSize="10" fill="#1D4ED8" fontWeight="600">±1σ holds 68.2% of data</text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Mean Shift (μ): {(meanShift / 15).toFixed(1)}</span>
                <input type="range" min={0} max={10} step={1} value={paramA} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Spread (σ): {(sigma / 24).toFixed(2)}</span>
                <input type="range" min={14} max={38} step={1} value={paramB} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }

      case 'neural_forward_pass': {
        const w1 = Math.max(-1, Math.min(2, (paramA - 3) / 3));
        const w2 = Math.max(-1, Math.min(2, (paramB - 18) / 8));
        const h1 = Math.max(0, 0.8 * w1 + 0.3);
        const h2 = Math.max(0, 0.4 * w2 + 0.5);
        const out = 1 / (1 + Math.exp(-(h1 + h2 - 0.8)));
        const sigT = (animPhase * 0.7) % 1;
        const layer1 = sigT < 0.5;
        const localT = layer1 ? sigT * 2 : (sigT - 0.5) * 2;
        const px1 = layer1 ? 75 + (180 - 75) * localT : 180 + (285 - 180) * localT;
        const py1 = layer1 ? 62 + (55 - 62) * localT : 55 + (92 - 55) * localT;
        const px2 = layer1 ? 75 + (180 - 75) * localT : 180 + (285 - 180) * localT;
        const py2 = layer1 ? 125 + (128 - 125) * localT : 128 + (92 - 128) * localT;

        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 185" className="w-full flex-1">
              <line x1="75" y1="62" x2="180" y2="55" stroke={w1 >= 0 ? '#1D4ED8' : '#C2410C'} strokeWidth={Math.max(1.2, Math.abs(w1) * 3)} />
              <line x1="75" y1="125" x2="180" y2="55" stroke="#94A3B8" strokeWidth="1.5" />
              <line x1="75" y1="62" x2="180" y2="128" stroke="#94A3B8" strokeWidth="1.5" />
              <line x1="75" y1="125" x2="180" y2="128" stroke={w2 >= 0 ? '#15803D' : '#C2410C'} strokeWidth={Math.max(1.2, Math.abs(w2) * 3)} />
              <line x1="180" y1="55" x2="285" y2="92" stroke="#1D4ED8" strokeWidth={Math.max(1.5, h1 * 3)} />
              <line x1="180" y1="128" x2="285" y2="92" stroke="#15803D" strokeWidth={Math.max(1.5, h2 * 3)} />
              <circle cx={px1} cy={py1} r="4" fill="#F59E0B" />
              <circle cx={px2} cy={py2} r="4" fill="#38BDF8" />
              <circle cx="75" cy="62" r="16" fill="#F2EFE9" stroke="#1A1916" strokeWidth="2" />
              <text x="75" y="66" textAnchor="middle" fontSize="10" fill="#1A1916" fontWeight="700">x₁=0.8</text>
              <circle cx="75" cy="125" r="16" fill="#F2EFE9" stroke="#1A1916" strokeWidth="2" />
              <text x="75" y="129" textAnchor="middle" fontSize="10" fill="#1A1916" fontWeight="700">x₂=0.4</text>
              <circle cx="180" cy="55" r="18" fill="#1D4ED8" fillOpacity={0.15 + Math.min(0.7, h1 * 0.4)} stroke="#1D4ED8" strokeWidth="2" />
              <text x="180" y="59" textAnchor="middle" fontSize="10" fill="currentColor" fontWeight="700">{h1.toFixed(2)}</text>
              <circle cx="180" cy="128" r="18" fill="#15803D" fillOpacity={0.15 + Math.min(0.7, h2 * 0.4)} stroke="#15803D" strokeWidth="2" />
              <text x="180" y="132" textAnchor="middle" fontSize="10" fill="currentColor" fontWeight="700">{h2.toFixed(2)}</text>
              <circle cx="285" cy="92" r="22" fill="#C2410C" fillOpacity={out * 0.75} stroke="#C2410C" strokeWidth="2.5" />
              <text x="285" y="96" textAnchor="middle" fontSize="11" fill="currentColor" fontWeight="700">ŷ={out.toFixed(2)}</text>
              <text x="75" y="168" textAnchor="middle" fontSize="10" fill="currentColor">Inputs</text>
              <text x="180" y="168" textAnchor="middle" fontSize="10" fill="currentColor">Hidden (ReLU)</text>
              <text x="285" y="168" textAnchor="middle" fontSize="10" fill="currentColor">Sigmoid Output</text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Weight w₁: {w1.toFixed(2)}</span>
                <input type="range" min={0} max={9} step={1} value={paramA} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Weight w₂: {w2.toFixed(2)}</span>
                <input type="range" min={10} max={34} step={1} value={paramB} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }

      case 'supply_demand': {
        const baseShift = Math.max(-35, Math.min(35, paramA * 4 - 20));
        const shift = !userInteracted && isPlaying ? Math.sin(animPhase * 1.4) * 24 : baseShift;
        const eqX = 180 + shift * 0.5;
        const eqY = 100 - shift * 0.35;
        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 190" className="w-full flex-1">
              <line x1="40" y1="20" x2="40" y2="165" stroke="currentColor" strokeOpacity="0.4" />
              <line x1="40" y1="165" x2="320" y2="165" stroke="currentColor" strokeOpacity="0.4" />
              <line x1="70" y1="150" x2="290" y2="45" stroke="#15803D" strokeWidth="2.5" />
              <line x1={70 + shift} y1="45" x2={290 + shift} y2="150" stroke="#1D4ED8" strokeWidth="2.5" />
              <line x1="40" y1={eqY} x2={eqX} y2={eqY} stroke="#C2410C" strokeOpacity="0.45" strokeDasharray="3 3" />
              <line x1={eqX} y1={eqY} x2={eqX} y2="165" stroke="#C2410C" strokeOpacity="0.45" strokeDasharray="3 3" />
              <circle cx={eqX} cy={eqY} r={8 + Math.sin(animPhase * 4) * 2} fill="#C2410C" fillOpacity="0.2" />
              <circle cx={eqX} cy={eqY} r="5.5" fill="#C2410C" stroke="#FFFFFF" strokeWidth="1.5" />
              <text x="48" y="30" fontSize="10" fill="currentColor">Price (P)</text>
              <text x="275" y="180" fontSize="10" fill="currentColor">Quantity (Q)</text>
              <text x={eqX + 8} y={eqY - 6} fontSize="10" fill="#C2410C" fontWeight="600">Equilibrium</text>
            </svg>
            <label className="flex flex-col gap-1 text-xs">
              <span>Demand Shift: {shift >= 0 ? `+${Math.round(shift)}` : Math.round(shift)}</span>
              <input type="range" min={0} max={12} step={1} value={paramA} onChange={(e) => handleSliderA(Number(e.target.value))} />
            </label>
          </div>
        );
      }

      case 'sorting_algorithm': {
        const steps = [
          [48, 18, 62, 28, 84, 38],
          [18, 48, 28, 62, 38, 84],
          [18, 28, 48, 38, 62, 84],
          [18, 28, 38, 48, 62, 84],
        ];
        const autoPass = Math.floor(animPhase / 2.2) % 4;
        const pass = !userInteracted && isPlaying ? autoPass : Math.max(0, Math.min(3, Math.round(paramA) % 4));
        const arr = steps[pass];
        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 175" className="w-full flex-1">
              {arr.map((val, i) => (
                <g key={i}>
                  <rect
                    x={44 + i * 48}
                    y={150 - val * 1.3}
                    width="34"
                    height={val * 1.3}
                    rx={4}
                    fill={pass === 3 ? '#15803D' : i <= pass ? '#C2410C' : '#1D4ED8'}
                    fillOpacity={0.85}
                  />
                  <text x={61 + i * 48} y={165} textAnchor="middle" fontSize="11" fill="currentColor">{val}</text>
                </g>
              ))}
            </svg>
            <label className="flex flex-col gap-1 text-xs">
              <span>Sorting Pass: {pass + 1} / 4</span>
              <input type="range" min={0} max={3} step={1} value={pass} onChange={(e) => handleSliderA(Number(e.target.value))} />
            </label>
          </div>
        );
      }

      case 'optics_refraction':
      default: {
        const angle = Math.max(10, Math.min(75, paramA * 6));
        const n2 = Math.max(1.0, Math.min(2.2, paramB / 15));
        const sin2 = Math.min(0.98, Math.sin((angle * Math.PI) / 180) / n2);
        const angle2 = (Math.asin(sin2) * 180) / Math.PI;
        const xInStart = 180 - Math.sin((angle * Math.PI) / 180) * 75;
        const yInStart = 95 - Math.cos((angle * Math.PI) / 180) * 75;
        const xOutEnd = 180 + Math.sin((angle2 * Math.PI) / 180) * 75;
        const yOutEnd = 95 + Math.cos((angle2 * Math.PI) / 180) * 75;
        const rayT = (animPhase * 0.75) % 1;
        const inSeg = rayT < 0.5;
        const segFrac = inSeg ? rayT * 2 : (rayT - 0.5) * 2;
        const pX = inSeg ? xInStart + (180 - xInStart) * segFrac : 180 + (xOutEnd - 180) * segFrac;
        const pY = inSeg ? yInStart + (95 - yInStart) * segFrac : 95 + (yOutEnd - 95) * segFrac;

        return (
          <div className="flex flex-col gap-2 h-full">
            <svg viewBox="0 0 360 185" className="w-full flex-1">
              <defs>
                <marker id="ray-in" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#C2410C" />
                </marker>
                <marker id="ray-out" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
                  <path d="M0,0 L6,3 L0,6 Z" fill="#15803D" />
                </marker>
              </defs>
              <rect x="20" y="95" width="320" height="75" fill="#0EA5E9" fillOpacity="0.12" />
              <line x1="20" y1="95" x2="340" y2="95" stroke="#0284C7" strokeWidth="2" />
              <line x1="180" y1="20" x2="180" y2="170" stroke="currentColor" strokeOpacity="0.25" strokeDasharray="3 3" />
              <line x1={xInStart} y1={yInStart} x2="180" y2="95" stroke="#C2410C" strokeWidth="3" markerEnd="url(#ray-in)" />
              <line x1="180" y1="95" x2={xOutEnd} y2={yOutEnd} stroke="#15803D" strokeWidth="3" markerEnd="url(#ray-out)" />
              <circle cx={pX} cy={pY} r="4.5" fill={inSeg ? '#F59E0B' : '#38BDF8'} />
              <text x="24" y="34" fontSize="11" fill="currentColor" fontWeight="600">
                Snell’s Law: n₁ sin θ₁ = n₂ sin θ₂ · θ₁={angle.toFixed(0)}° → θ₂={angle2.toFixed(1)}°
              </text>
            </svg>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="flex flex-col gap-1">
                <span>Incident Angle θ₁: {angle.toFixed(0)}°</span>
                <input type="range" min={2} max={12} step={1} value={paramA} onChange={(e) => handleSliderA(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span>Medium Index n₂: {n2.toFixed(2)}</span>
                <input type="range" min={15} max={33} step={1} value={paramB} onChange={(e) => handleSliderB(Number(e.target.value))} />
              </label>
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div
      className="w-full h-full flex flex-col p-3.5 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329] shadow-xs"
      style={{ opacity: Math.min(1, progress * 1.4) }}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7]">
          {element.props.title}
        </span>
        <button
          type="button"
          onClick={() => {
            setUserInteracted(false);
            setParamA(Number(init.monthIndex ?? init.freq ?? init.angle ?? init.stage ?? init.mean ?? 5));
            setParamB(Number(init.axialTilt ?? init.amplitude ?? init.velocity ?? init.sigma ?? 23.5));
          }}
          className="inline-flex items-center gap-1 text-[11px] text-[#5C5850] dark:text-[#9AA5B1] hover:text-[#1A1916] dark:hover:text-[#F3F5F7] cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>
      <div className="flex-1 min-h-0">{renderContent()}</div>
    </div>
  );
};

