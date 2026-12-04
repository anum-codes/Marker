import { Cue, CueAction, Scene } from '../lesson-schema/schema.ts';
import { LayoutResult } from '../layout/solver.ts';
import { stripVocalTags } from '../tts/speech-text.ts';

export interface WordTiming {
  segmentId: string;
  wordIndex: number;
  word: string;
  startMs: number;
  endMs: number;
}

export interface CompiledCue {
  cue: Cue;
  startMs: number;
  endMs: number;
}

export interface CompiledSceneTimeline {
  sceneId: string;
  totalDurationMs: number;
  segmentIds: string[];
  wordTimings: WordTiming[];
  cues: CompiledCue[];
}

export interface StageFrameState {
  currentTimeMs: number;
  sceneDurationMs: number;
  elementProgress: Map<string, number>;
  activeStepByElement: Map<string, number>;
  activeGestures: Array<{
    cueId: string;
    action: CueAction;
    targetElementId: string;
    partId?: string;
    progress: number;
  }>;
  markerTip: {
    x: number;
    y: number;
    visible: boolean;
    gesture: CueAction | 'idle';
    targetElementId?: string;
    partId?: string;
  };
  activeSegmentId: string | null;
  activeSegmentIndex: number;
  activeWordIndex: number | null;
}

/**
 * Generates baseline syllable-proportional word timings when server TTS timings
 * are pending or using fallback speech rate.
 */
export function buildFallbackWordTimings(scene: Scene, wordsPerMinute = 155): WordTiming[] {
  const timings: WordTiming[] = [];
  let cursorMs = 200;
  const baseMsPerSyllable = 60000 / (wordsPerMinute * 1.45);

  for (const seg of scene.narrationSegments) {
    const words = stripVocalTags(seg.text).split(/\s+/).filter(Boolean);
    words.forEach((word, idx) => {
      const syllables = Math.max(1, Math.ceil(word.replace(/[^a-zA-Z0-9]/g, '').length / 3.2));
      const dur = Math.max(170, Math.round(syllables * baseMsPerSyllable));
      timings.push({
        segmentId: seg.id,
        wordIndex: idx,
        word,
        startMs: cursorMs,
        endMs: cursorMs + dur,
      });
      cursorMs += dur + 42;
    });
    cursorMs += seg.pauseAfterMs;
  }

  return timings;
}

export function compileSceneTimeline(
  scene: Scene,
  wordTimings: WordTiming[],
  exactAudioDurationMs?: number
): CompiledSceneTimeline {
  const bySegment = new Map<string, WordTiming[]>();
  for (const wt of wordTimings) {
    const arr = bySegment.get(wt.segmentId) ?? [];
    arr.push(wt);
    bySegment.set(wt.segmentId, arr);
  }

  const lastWordEnd = wordTimings.length > 0 ? wordTimings[wordTimings.length - 1].endMs : 3500;
  const totalDurationMs =
    exactAudioDurationMs && exactAudioDurationMs > 400
      ? Math.max(exactAudioDurationMs, lastWordEnd + 120)
      : Math.max(2500, lastWordEnd + 450);

  const compiledCues: CompiledCue[] = scene.cues.map((cue) => {
    const segWords = bySegment.get(cue.at.segmentId) ?? [];
    let startMs = 250;
    if (segWords.length > 0) {
      if (cue.at.wordIndex === 'start') {
        startMs = segWords[0].startMs;
      } else if (cue.at.wordIndex === 'end') {
        startMs = segWords[segWords.length - 1].endMs;
      } else {
        const clampedIdx = Math.min(segWords.length - 1, Math.max(0, cue.at.wordIndex));
        startMs = segWords[clampedIdx].startMs;
      }
    }

    const defaultDur =
      cue.do === 'write'
        ? 1100
        : cue.do === 'draw'
        ? 1150
        : cue.do === 'point'
        ? 1450
        : cue.do === 'step'
        ? 750
        : 900;
    const dur = cue.durationMs ?? defaultDur;
    return {
      cue,
      startMs,
      endMs: Math.min(totalDurationMs, startMs + dur),
    };
  });

  compiledCues.sort((a, b) => a.startMs - b.startMs);

  // Instant Visual Presence: ensure the primary body/center visual starts appearing at the opening
  // of the scene rather than leaving the viewer staring at a blank canvas for 10 seconds.
  const heroEl =
    scene.elements.find((e) => e.region !== 'title' && e.region !== 'footer' && e.kind !== 'handwriting') ??
    scene.elements.find((e) => e.region !== 'title' && e.region !== 'footer');
  if (heroEl) {
    const heroDrawCue = compiledCues.find(
      (c) => c.cue.targetElementId === heroEl.id && (c.cue.do === 'draw' || c.cue.do === 'write')
    );
    if (heroDrawCue && heroDrawCue.startMs > 2200) {
      const originalStart = heroDrawCue.startMs;
      heroDrawCue.startMs = 250;
      heroDrawCue.endMs = Math.min(totalDurationMs, 1450);
      compiledCues.push({
        cue: {
          id: `${heroDrawCue.cue.id}-focus`,
          at: heroDrawCue.cue.at,
          do: 'highlight',
          targetElementId: heroEl.id,
        },
        startMs: originalStart,
        endMs: Math.min(totalDurationMs, originalStart + 1000),
      });
      compiledCues.sort((a, b) => a.startMs - b.startMs);
    }
  }

  return {
    sceneId: scene.id,
    totalDurationMs,
    segmentIds: scene.narrationSegments.map((s) => s.id),
    wordTimings,
    cues: compiledCues,
  };
}

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

/**
 * Pure deterministic evaluator: given any timestamp currentTimeMs, computes exact
 * stage visuals, step frames, and marker pen position with smooth easing.
 */
export function evaluateStageAtTime(
  timeline: CompiledSceneTimeline,
  layout: LayoutResult,
  currentTimeMs: number,
  reducedMotion = false
): StageFrameState {
  const elementProgress = new Map<string, number>();
  const activeStepByElement = new Map<string, number>();
  const activeGestures: StageFrameState['activeGestures'] = [];
  const boxMap = new Map(layout.solved.map((s) => [s.element.id, s.box]));

  let activeCue: CompiledCue | null = null;
  let activeCueProgress = 0;

  for (const item of timeline.cues) {
    const { cue, startMs, endMs } = item;
    const rawT =
      currentTimeMs < startMs
        ? 0
        : currentTimeMs >= endMs
        ? 1
        : (currentTimeMs - startMs) / Math.max(1, endMs - startMs);
    const t = reducedMotion ? (currentTimeMs >= startMs ? 1 : 0) : easeOutCubic(rawT);

    if (cue.do === 'write' || cue.do === 'draw') {
      const prev = elementProgress.get(cue.targetElementId) ?? 0;
      elementProgress.set(cue.targetElementId, Math.max(prev, t));
    } else if (cue.do === 'erase') {
      if (t > 0) {
        elementProgress.set(cue.targetElementId, Math.max(0, 1 - t));
      }
    } else if (cue.do === 'step' && currentTimeMs >= startMs) {
      const prevStep = activeStepByElement.get(cue.targetElementId) ?? 0;
      activeStepByElement.set(cue.targetElementId, Math.max(prevStep, cue.stepIndex ?? 0));
    } else if (
      (cue.do === 'circle' || cue.do === 'underline' || cue.do === 'highlight' || cue.do === 'point') &&
      currentTimeMs >= startMs
    ) {
      activeGestures.push({
        cueId: cue.id,
        action: cue.do,
        targetElementId: cue.targetElementId,
        partId: cue.partId,
        progress: cue.do === 'point' ? (currentTimeMs <= endMs + 900 ? t : 0) : t,
      });
    }

    if (currentTimeMs >= startMs && currentTimeMs <= endMs + 120) {
      activeCue = item;
      activeCueProgress = t;
    }
  }

  // Active spoken word & active segment index
  let activeSegmentId: string | null = timeline.segmentIds[0] ?? null;
  let activeWordIndex: number | null = null;
  for (const wt of timeline.wordTimings) {
    if (currentTimeMs >= wt.startMs && currentTimeMs <= wt.endMs) {
      activeSegmentId = wt.segmentId;
      activeWordIndex = wt.wordIndex;
      break;
    }
  }
  if (activeWordIndex === null && timeline.wordTimings.length > 0) {
    for (let i = timeline.wordTimings.length - 1; i >= 0; i--) {
      if (currentTimeMs >= timeline.wordTimings[i].startMs) {
        activeSegmentId = timeline.wordTimings[i].segmentId;
        activeWordIndex = timeline.wordTimings[i].wordIndex;
        break;
      }
    }
  }
  const activeSegmentIndex = Math.max(
    0,
    activeSegmentId ? timeline.segmentIds.indexOf(activeSegmentId) : 0
  );

  // Compute deterministic marker tip coordinates so the instructor marker pen glides naturally
  let markerTip: StageFrameState['markerTip'] = {
    x: layout.stageWidth * 0.85,
    y: layout.stageHeight * 0.86,
    visible: false,
    gesture: 'idle',
  };

  let latestPastCue: CompiledCue | null = null;
  for (const item of timeline.cues) {
    if (currentTimeMs >= item.startMs) latestPastCue = item;
  }

  const chosenCue = activeCue ?? (currentTimeMs > 150 ? latestPastCue : null);
  if (chosenCue && !reducedMotion) {
    const box = boxMap.get(chosenCue.cue.targetElementId);
    if (box) {
      const isActivelyAnimating = Boolean(activeCue);
      const p = isActivelyAnimating ? activeCueProgress : 1;
      const idlePhase = currentTimeMs / 650;
      const wobbleX = isActivelyAnimating ? Math.sin(p * Math.PI * 6) * 2.5 : Math.sin(idlePhase) * 2;
      const wobbleY = isActivelyAnimating ? Math.cos(p * Math.PI * 5) * 2.2 : Math.cos(idlePhase * 1.2) * 2;
      let mx = box.x + box.w * (isActivelyAnimating ? p : 0.85);
      let my = box.y + box.h * 0.45;

      if (chosenCue.cue.do === 'circle') {
        const ang = p * Math.PI * 2 - Math.PI / 3;
        mx = box.x + box.w * 0.5 + Math.cos(ang) * (box.w * 0.52);
        my = box.y + box.h * 0.5 + Math.sin(ang) * (box.h * 0.58);
      } else if (chosenCue.cue.do === 'underline') {
        mx = box.x + Math.max(24, box.w * 0.1) + box.w * 0.8 * p;
        my = box.y + box.h + 2;
      } else if (chosenCue.cue.do === 'highlight') {
        mx = box.x + box.w * (0.12 + 0.78 * p);
        my = box.y + box.h * 0.52;
      } else if (chosenCue.cue.do === 'point' || chosenCue.cue.do === 'step') {
        mx = box.x + box.w * 0.5 + Math.sin(p * Math.PI) * 8;
        my = box.y + box.h * 0.48 - Math.abs(Math.sin(p * Math.PI * 2)) * 8;
      } else if (chosenCue.cue.do === 'write') {
        mx = box.x + box.w * (0.18 + 0.64 * p);
        my = box.y + Math.min(box.h * 0.68, 28 + Math.sin(p * Math.PI * 10) * 4);
      } else if (chosenCue.cue.do === 'draw') {
        mx = box.x + box.w * (0.2 + 0.6 * p);
        my = box.y + box.h * (0.35 + Math.sin(p * Math.PI * 3) * 0.16);
      }

      markerTip = {
        x: mx + wobbleX,
        y: my + wobbleY,
        visible: true,
        gesture: isActivelyAnimating ? chosenCue.cue.do : 'idle',
        targetElementId: chosenCue.cue.targetElementId,
        partId: chosenCue.cue.partId,
      };
    }
  }

  return {
    currentTimeMs,
    sceneDurationMs: timeline.totalDurationMs,
    elementProgress,
    activeStepByElement,
    activeGestures,
    markerTip,
    activeSegmentId,
    activeSegmentIndex,
    activeWordIndex,
  };
}
