import { describe, expect, it } from 'vitest';
import {
  LessonScriptSchema,
  Scene,
  validateAndRepairScene,
} from '../lesson-schema/schema.ts';
import {
  RECURSION_SHOWCASE_LESSON,
  SEASONS_REFERENCE_LESSON,
  SHOWCASE_LESSONS,
  URDU_PHOTOSYNTHESIS_LESSON,
  VACCINE_SHOWCASE_LESSON,
} from '../lesson-schema/seasons-fixture.ts';
import {
  LANDSCAPE_STAGE,
  PORTRAIT_STAGE,
  boxesOverlap,
  solveSceneLayout,
  splitOverflowingScene,
} from '../layout/solver.ts';
import {
  buildFallbackWordTimings,
  compileSceneTimeline,
  evaluateStageAtTime,
} from '../stage-engine/timeline.ts';
import { sanitizeVectorSvg } from '../visuals/svg-sanitizer.ts';
import {
  createInitialSrsCard,
  scheduleSrsReview,
  updateConceptMastery,
} from '../learner-model/fsrs.ts';
import {
  alignWordsToWavBuffer,
  parseWavBuffer,
  stitchSegmentWavClips,
} from '../tts/aligner.ts';
import { cleanForSpeech } from '../tts/speech-text.ts';
import {
  GOLDEN_EVAL_CATALOG,
  evaluateLessonProgrammatically,
} from '../../../server/evals.ts';
import { formatApiErrorMessage } from '../../../server/gemini.ts';

function buildSyntheticWav(durationSec: number, sampleRate = 24000): Buffer {
  const numSamples = Math.floor(durationSec * sampleRate);
  const buffer = Buffer.alloc(44 + numSamples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + numSamples * 2, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(numSamples * 2, 40);

  // Fill middle 85% with audible sine energy so energy-envelope trimming works
  const startActive = Math.floor(numSamples * 0.05);
  const endActive = Math.floor(numSamples * 0.92);
  for (let i = startActive; i < endActive; i++) {
    const val = Math.round(Math.sin((i / sampleRate) * 440 * 2 * Math.PI) * 8000);
    buffer.writeInt16LE(val, 44 + i * 2);
  }
  return buffer;
}

describe('Lesson Script v1 Schema & Repair', () => {
  it('validates all showcase reference lessons cleanly', () => {
    for (const lesson of SHOWCASE_LESSONS) {
      const parsed = LessonScriptSchema.safeParse(lesson);
      expect(parsed.success).toBe(true);
    }
    expect(SEASONS_REFERENCE_LESSON.scenes.length).toBeGreaterThanOrEqual(4);
    expect(URDU_PHOTOSYNTHESIS_LESSON.metadata.rtl).toBe(true);
    expect(URDU_PHOTOSYNTHESIS_LESSON.scenes.length).toBe(4);
    expect(RECURSION_SHOWCASE_LESSON.scenes.some((s) => s.elements.some((e) => e.kind === 'code_walk'))).toBe(true);
    expect(VACCINE_SHOWCASE_LESSON.scenes.some((s) => s.elements.some((e) => e.kind === 'sim'))).toBe(true);
  });

  it('repairs malformed AI scenes and dangling cue references', () => {
    const malformed = {
      id: '',
      title: 'Broken Scene',
      narrationSegments: [{ id: 'seg-a', text: 'Hello learner.' }],
      elements: [{ id: 'el-1', text: 'Key point' }],
      cues: [{ id: 'cue-bad', at: { segmentId: 'missing-seg', wordIndex: 0 }, do: 'write', targetElementId: 'missing-el' }],
    };
    const res = validateAndRepairScene(malformed);
    expect(res.ok).toBe(true);
    expect(res.repaired).toBe(true);
    expect(res.scene?.cues.some((c) => c.targetElementId === 'el-1')).toBe(true);
    expect(res.scene?.cues.every((c) => c.at.segmentId === 'seg-a')).toBe(true);
  });
});

describe('Adversarial Layout Solver & Scene Splitting', () => {
  it('solves all reference lessons without bounding-box collisions in landscape and portrait', () => {
    for (const lesson of SHOWCASE_LESSONS) {
      for (const scene of lesson.scenes) {
        for (const vp of [LANDSCAPE_STAGE, PORTRAIT_STAGE]) {
          const layout = solveSceneLayout(scene, vp);
          expect(layout.overflowed).toBe(false);
          const nonArrows = layout.solved.filter((s) => s.element.kind !== 'arrow');
          for (let i = 0; i < nonArrows.length; i++) {
            for (let j = i + 1; j < nonArrows.length; j++) {
              expect(boxesOverlap(nonArrows[i].box, nonArrows[j].box, 1)).toBe(false);
            }
            expect(nonArrows[i].box.x).toBeGreaterThanOrEqual(0);
            expect(nonArrows[i].box.y).toBeGreaterThanOrEqual(0);
            expect(nonArrows[i].box.x + nonArrows[i].box.w).toBeLessThanOrEqual(vp.width);
            expect(nonArrows[i].box.y + nonArrows[i].box.h).toBeLessThanOrEqual(vp.height);
          }
        }
      }
    }
  });

  it('splits overcrowded scenes into clean sub-scenes', () => {
    const crowded: Scene = {
      id: 'crowded-1',
      chapterId: 'ch-1',
      title: 'Too Many Items',
      transition: 'erase',
      narrationSegments: [
        { id: 's1', text: 'First half of points.', pauseAfterMs: 300 },
        { id: 's2', text: 'Second half of points.', pauseAfterMs: 300 },
      ],
      elements: Array.from({ length: 8 }, (_, idx) => ({
        id: `el-${idx}`,
        kind: 'handwriting' as const,
        region: idx === 0 ? ('title' as const) : ('center' as const),
        ink: 'black' as const,
        altText: `Item ${idx}`,
        props: {
          text: `Concept block ${idx}: concise whiteboard bullet line`,
          size: idx === 0 ? ('title' as const) : ('body' as const),
          align: 'left' as const,
        },
      })),
      cues: [{ id: 'c0', at: { segmentId: 's1', wordIndex: 'start' }, do: 'write', targetElementId: 'el-0' }],
    };

    const split = splitOverflowingScene(crowded, LANDSCAPE_STAGE);
    expect(split.length).toBe(2);
    expect(split[0].elements.length).toBeLessThan(crowded.elements.length);
    expect(split[1].transition).toBe('page_turn');
  });
});

describe('Deterministic Stage Timeline & WAV Word Alignment', () => {
  it('aligns cue timestamps within < 80ms of target spoken word and evaluates deterministically', () => {
    const scene = SEASONS_REFERENCE_LESSON.scenes[0];
    const wav = buildSyntheticWav(9.0);
    const aligned = alignWordsToWavBuffer(wav, scene.narrationSegments);

    expect(aligned.durationMs).toBeGreaterThanOrEqual(8900);
    expect(aligned.wordTimings.length).toBeGreaterThan(20);

    const timeline = compileSceneTimeline(scene, aligned.wordTimings);
    const layout = solveSceneLayout(scene, LANDSCAPE_STAGE);

    for (const compiledCue of timeline.cues) {
      const segWords = aligned.wordTimings.filter((w) => w.segmentId === compiledCue.cue.at.segmentId);
      const targetWord =
        compiledCue.cue.at.wordIndex === 'start'
          ? segWords[0]
          : compiledCue.cue.at.wordIndex === 'end'
          ? segWords[segWords.length - 1]
          : segWords[Math.min(segWords.length - 1, compiledCue.cue.at.wordIndex)];
      const expectedMs = compiledCue.cue.at.wordIndex === 'end' ? targetWord.endMs : targetWord.startMs;
      expect(Math.abs(compiledCue.startMs - expectedMs)).toBeLessThan(80);
    }

    // Rewind/scrub determinism check
    const frameA = evaluateStageAtTime(timeline, layout, 2400);
    const frameAfterScrub = evaluateStageAtTime(timeline, layout, 5200);
    const frameRewound = evaluateStageAtTime(timeline, layout, 2400);

    expect(frameAfterScrub.currentTimeMs).toBe(5200);
    expect(Array.from(frameRewound.elementProgress.entries())).toEqual(
      Array.from(frameA.elementProgress.entries())
    );
    expect(frameRewound.markerTip).toEqual(frameA.markerTip);
  });

  it('produces fallback word timings for multilingual/RTL text', () => {
    const rtlScene: Scene = {
      id: 'rtl-1',
      chapterId: 'ch-1',
      title: 'موسم',
      transition: 'erase',
      narrationSegments: [{ id: 'seg-1', text: 'زمین سورج کے گرد جھکی ہوئی گردش کرتی ہے۔', pauseAfterMs: 300 }],
      elements: [
        {
          id: 't1',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Urdu title',
          props: { text: 'موسم کیوں بدلتے ہیں؟', size: 'title', align: 'center' },
        },
      ],
      cues: [{ id: 'c1', at: { segmentId: 'seg-1', wordIndex: 'start' }, do: 'write', targetElementId: 't1' }],
    };
    const timings = buildFallbackWordTimings(rtlScene);
    expect(timings.length).toBeGreaterThan(5);
    expect(timings[timings.length - 1].endMs).toBeGreaterThan(timings[0].startMs);
  });
});

describe('SVG Sanitizer Security', () => {
  it('strips script tags, event handlers, foreignObject, and unsafe URLs while preserving part IDs', () => {
    const malicious = `<svg viewBox="0 0 200 100" onload="alert(1)">
      <script>fetch('https://evil.test')</script>
      <foreignObject width="100" height="50"><div>XSS</div></foreignObject>
      <g id="beam-direct" onclick="steal()">
        <rect x="10" y="10" width="40" height="40" fill="url(https://evil.test/x)" stroke="#1D4ED8"/>
      </g>
      <a href="javascript:alert(2)"><text x="20" y="30">Safe Label</text></a>
    </svg>`;

    const result = sanitizeVectorSvg(malicious);
    expect(result.safeMarkup).not.toMatch(/<script/i);
    expect(result.safeMarkup).not.toMatch(/foreignObject/i);
    expect(result.safeMarkup).not.toMatch(/onload=/i);
    expect(result.safeMarkup).not.toMatch(/onclick=/i);
    expect(result.safeMarkup).not.toMatch(/javascript:/i);
    expect(result.safeMarkup).not.toMatch(/https:\/\/evil\.test/i);
    expect(result.partIds).toContain('beam-direct');
    expect(result.rejectedReasons.length).toBeGreaterThanOrEqual(4);
  });
});

describe('FSRS Spaced Repetition, Concept Mastery & Eval Harness', () => {
  it('updates FSRS card intervals across ratings and tracks concept misconceptions', () => {
    const now = 1_700_000_000_000;
    const initial = createInitialSrsCard('axial-tilt', 'Seasons', 'Why is Dec warm in Sydney?', 'Southern tilt', now);
    const good = scheduleSrsReview(initial, 3, now);
    const easy = scheduleSrsReview(good, 4, now);
    const again = scheduleSrsReview(easy, 1, now);

    expect(good.stability).toBeGreaterThan(initial.stability);
    expect(easy.stability).toBeGreaterThan(good.stability);
    expect(again.lapses).toBe(1);
    expect(again.stability).toBeLessThan(easy.stability);

    const missed = updateConceptMastery(undefined, 'axial-tilt', 'Axial Tilt', 'Astronomy', false, 'distance-myth');
    expect(missed.misconceptions).toContain('distance-myth');
    const recovered = updateConceptMastery(missed, 'axial-tilt', 'Axial Tilt', 'Astronomy', true);
    expect(recovered.mastery).toBeGreaterThan(missed.mastery);
  });

  it('maintains >= 60 golden evaluation topics and scores showcase lessons highly', () => {
    expect(GOLDEN_EVAL_CATALOG.length).toBeGreaterThanOrEqual(60);
    for (const lesson of SHOWCASE_LESSONS) {
      const report = evaluateLessonProgrammatically(lesson);
      expect(report.schemaValid).toBe(true);
      expect(report.landscapeOverflowCount).toBe(0);
      expect(report.portraitOverflowCount).toBe(0);
      expect(report.richVisualRatio).toBeGreaterThanOrEqual(0.75);
      expect(report.score).toBeGreaterThanOrEqual(90);
    }
  });

  it('formats raw Gemini 503 and API key JSON payloads into clear user messages', () => {
    const msg503 = formatApiErrorMessage(
      new Error(
        '{"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}'
      )
    );
    expect(msg503).not.toContain('{"error"');
    expect(msg503.toLowerCase()).toContain('busy');

    const msgKey = formatApiErrorMessage(
      new Error('{"error":{"code":403,"message":"API key not valid","status":"PERMISSION_DENIED"}}')
    );
    expect(msgKey).toContain('Settings > Secrets');
  });

  it('preserves rich graph/vector elements and repairs minor cue/number issues instead of falling back to text', () => {
    const richAiScene = {
      id: 'scene-rich',
      chapterId: 'ch-1',
      title: 'Rayleigh Scattering Intensity',
      transition: 'fade',
      narrationSegments: [
        { id: 'seg-1', text: 'Blue wavelengths scatter much more strongly than red light.', pauseAfterMs: 300 },
      ],
      elements: [
        {
          id: 'plot-1',
          kind: 'graph',
          region: 'left',
          ink: 'blue',
          altText: 'Scattering curve',
          props: {
            title: 'Scattering vs Wavelength',
            xLabel: 'Wavelength (nm)',
            yLabel: 'Intensity',
            points: [
              { x: '400', y: '100', label: 'Violet' },
              { x: '450', y: '62', label: 'Blue' },
              { x: '650', y: '14', label: 'Red' },
            ],
          },
        },
        {
          id: 'img-1',
          kind: 'image',
          region: 'right',
          ink: 'black',
          altText: 'Sunlight diagram',
          props: {
            src: '/src/assets/images/diagram_seasons_sunlight_1796154115561.jpg',
            title: 'Atmospheric Beam',
            hotspots: [{ id: 'spot-1', label: 'Direct Beam', x: 50, y: 50 }],
          },
        },
      ],
      cues: [
        { id: 'c1', at: { segmentId: 'seg-1', wordIndex: '0' }, do: 'reveal', targetElementId: 'plot-1' },
        { id: 'c2', at: { segmentId: 'seg-1', wordIndex: '3' }, do: 'focus', targetElementId: 'img-1', partId: 'spot-1' },
      ],
    };

    const repaired = validateAndRepairScene(richAiScene);
    expect(repaired.ok).toBe(true);
    expect(repaired.scene?.elements[0].kind).toBe('graph');
    expect(repaired.scene?.elements[1].kind).toBe('image');
    expect(repaired.scene?.cues[0].do).toBe('draw');
    expect(repaired.scene?.cues[1].do).toBe('point');
  });

  it('allows safe SVG gradients, markers, and animate elements while blocking scripts', () => {
    const richSvg = `<svg viewBox="0 0 320 180">
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38BDF8" />
          <stop offset="100%" stop-color="#1D4ED8" />
        </linearGradient>
        <marker id="head" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 Z" fill="#1D4ED8" />
        </marker>
      </defs>
      <g id="ray-beam">
        <rect x="10" y="10" width="80" height="40" fill="url(#skyGrad)" />
        <line x1="20" y1="90" x2="200" y2="90" stroke="#1D4ED8" marker-end="url(#head)">
          <animate attributeName="opacity" values="0.4;1;0.4" dur="2s" repeatCount="indefinite" />
        </line>
      </g>
      <script>alert('xss')</script>
    </svg>`;

    const sanitized = sanitizeVectorSvg(richSvg);
    expect(sanitized.safeMarkup).toContain('<linearGradient');
    expect(sanitized.safeMarkup).toContain('<marker');
    expect(sanitized.safeMarkup).toContain('<animate');
    expect(sanitized.safeMarkup).not.toMatch(/<script/i);
    expect(sanitized.partIds).toContain('ray-beam');
  });

  it('pulls late hero visual draw cues to scene start so the stage is never empty during opening narration', () => {
    const lateScene: Scene = {
      id: 'late-hero',
      chapterId: 'ch-1',
      title: 'Delayed Diagram',
      transition: 'erase',
      narrationSegments: [
        { id: 'seg-1', text: 'First let us introduce a long opening question with many words here today.', pauseAfterMs: 300 },
        { id: 'seg-2', text: 'Now look at the diagram appearing.', pauseAfterMs: 300 },
      ],
      elements: [
        {
          id: 'el-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Title',
          props: { text: 'Delayed Diagram', size: 'title', align: 'center' },
        },
        {
          id: 'el-main',
          kind: 'graph',
          region: 'center',
          ink: 'blue',
          altText: 'Curve',
          props: {
            chartType: 'line',
            points: [
              { x: '1', y: 10 },
              { x: '2', y: 40 },
            ],
          },
        },
      ],
      cues: [
        { id: 'c1', at: { segmentId: 'seg-1', wordIndex: 0 }, do: 'write', targetElementId: 'el-title' },
        { id: 'c2', at: { segmentId: 'seg-2', wordIndex: 0 }, do: 'draw', targetElementId: 'el-main' },
      ],
    };

    const timings = buildFallbackWordTimings(lateScene);
    const compiled = compileSceneTimeline(lateScene, timings);
    const drawCue = compiled.cues.find((c) => c.cue.targetElementId === 'el-main' && c.cue.do === 'draw');
    expect(drawCue).toBeDefined();
    expect(drawCue!.startMs).toBeLessThanOrEqual(450);
    expect(compiled.segmentIds).toEqual(['seg-1', 'seg-2']);

    const lateFrame = evaluateStageAtTime(compiled, solveSceneLayout(lateScene, LANDSCAPE_STAGE), compiled.totalDurationMs - 600);
    expect(lateFrame.sceneDurationMs).toBe(compiled.totalDurationMs);
    expect(lateFrame.activeSegmentIndex).toBe(1);
  });

  it('normalizes math and chemical symbols into natural spoken words for TTS (English & Urdu)', () => {
    const spoken = cleanForSpeech('Intensity $I \\propto 1/\\lambda^4$ means CO2 and H2O scatter at 45° → blue light');
    expect(spoken).toContain('wavelength to the fourth power');
    expect(spoken).toContain('carbon dioxide');
    expect(spoken).toContain('water');
    expect(spoken).toContain('45 degrees');
    expect(spoken).toContain('leads to');

    const urduSpoken = cleanForSpeech('پودے CO2 اور H2O سے 80% روشنی میں O2 بناتے ہیں', 'ur');
    expect(urduSpoken).toContain('کاربن ڈائی آکسائیڈ');
    expect(urduSpoken).toContain('پانی');
    expect(urduSpoken).toContain('80 فیصد');
    expect(urduSpoken).toContain('آکسیجن');
  });

  it('validates whiteboard_sketch elements and solves long title/footer pairs without overflow', () => {
    const sketchScene = {
      id: 'sketch-1',
      chapterId: 'ch-1',
      title: 'Angular Diameter: The Reality Check & Visual Proof',
      transition: 'erase',
      narrationSegments: [
        { id: 'seg-1', text: 'Look closely right here. <breath> The angle stays identical!', pauseAfterMs: 300 },
      ],
      elements: [
        {
          id: 'el-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Title',
          props: {
            text: 'Angular Diameter: The Reality Check & Visual Proof',
            size: 'title',
            align: 'center',
          },
        },
        {
          id: 'el-sketch',
          kind: 'whiteboard_sketch',
          region: 'center',
          ink: 'blue',
          altText: 'Horizon vs zenith moon ray sketch',
          props: {
            title: 'Live Marker Sketch',
            items: [
              { id: 's1', type: 'circle', x: 40, y: 70, w: 60, h: 60, label: 'Moon', ink: 'red' },
              { id: 's2', type: 'arrow', x: 110, y: 100, x2: 340, y2: 140, label: '0.5 deg cone', ink: 'blue' },
              { id: 's3', type: 'check', x: 350, y: 140, label: 'Same angle!', ink: 'green' },
            ],
          },
        },
        {
          id: 'el-takeaway',
          kind: 'handwriting',
          region: 'footer',
          ink: 'green',
          altText: 'Takeaway',
          props: {
            text: 'Angular size remains constant; perception is the variable',
            size: 'label',
            align: 'center',
          },
        },
      ],
      cues: [
        { id: 'c1', at: { segmentId: 'seg-1', wordIndex: 0 }, do: 'write', targetElementId: 'el-title' },
        { id: 'c2', at: { segmentId: 'seg-1', wordIndex: 2 }, do: 'draw', targetElementId: 'el-sketch' },
      ],
    };

    const repaired = validateAndRepairScene(sketchScene);
    expect(repaired.ok).toBe(true);
    expect(repaired.scene?.elements.some((e) => e.kind === 'whiteboard_sketch')).toBe(true);

    for (const vp of [LANDSCAPE_STAGE, PORTRAIT_STAGE]) {
      const layout = solveSceneLayout(repaired.scene!, vp);
      expect(layout.overflowed).toBe(false);
      const titleBox = layout.solved.find((s) => s.element.id === 'el-title');
      const footerBox = layout.solved.find((s) => s.element.id === 'el-takeaway');
      expect(titleBox!.box.w).toBeGreaterThanOrEqual(vp.width - 70);
      expect(footerBox!.box.w).toBeGreaterThanOrEqual(vp.width - 70);
    }

    const timings = buildFallbackWordTimings(repaired.scene!);
    expect(timings.some((w) => w.word.includes('<breath>'))).toBe(false);
    expect(cleanForSpeech('Wait! <breath> Look here.', 'en', { keepVocalTags: true })).toContain('<breath>');
    expect(cleanForSpeech('Wait! <breath> Look here.', 'en')).not.toContain('<breath>');
  });

  it('stitches multi-segment WAV clips with zero cumulative drift across segments and locks exact timeline duration', () => {
    const segments = [
      { id: 'seg-1', text: 'Look closely at these incoming rays.', pauseAfterMs: 250 },
      { id: 'seg-2', text: 'The angle stays half a degree wide.', pauseAfterMs: 300 },
      { id: 'seg-3', text: 'Only your horizon depth cues change.', pauseAfterMs: 250 },
    ];
    const clips = [
      { segment: segments[0], wavBuffer: buildSyntheticWav(2.4, 24000) },
      { segment: segments[1], wavBuffer: buildSyntheticWav(2.8, 24000) },
      { segment: segments[2], wavBuffer: buildSyntheticWav(2.2, 24000) },
    ];

    const stitched = stitchSegmentWavClips(clips);
    const parsed = parseWavBuffer(stitched.wavBuffer);
    expect(parsed.durationMs).toBe(stitched.durationMs);
    expect(stitched.wordTimings.length).toBe(19);

    const seg1End = stitched.wordTimings.filter((w) => w.segmentId === 'seg-1').slice(-1)[0].endMs;
    const seg2Start = stitched.wordTimings.filter((w) => w.segmentId === 'seg-2')[0].startMs;
    const seg2End = stitched.wordTimings.filter((w) => w.segmentId === 'seg-2').slice(-1)[0].endMs;
    const seg3Start = stitched.wordTimings.filter((w) => w.segmentId === 'seg-3')[0].startMs;

    expect(seg2Start).toBeGreaterThan(seg1End);
    expect(seg3Start).toBeGreaterThan(seg2End);

    const scene = SEASONS_REFERENCE_LESSON.scenes[0];
    const timeline = compileSceneTimeline(scene, stitched.wordTimings, stitched.durationMs);
    expect(timeline.totalDurationMs).toBeGreaterThanOrEqual(stitched.durationMs);

    const frameStart = evaluateStageAtTime(timeline, solveSceneLayout(scene, LANDSCAPE_STAGE), stitched.wordTimings[0].startMs + 5);
    expect(frameStart.activeWordIndex).toBe(0);
    expect(frameStart.activeSegmentId).toBe('seg-1');
  });

  it('validates and repairs interactive_lab smartboard scenes, solves layout cleanly, and drives continuous marker pen gestures', () => {
    const labScene = {
      id: 'lab-1',
      chapterId: 'ch-1',
      title: 'Why Voltage & Resistance Control Current',
      transition: 'fade',
      narrationSegments: [
        { id: 'seg-1', text: 'Push the voltage slider higher and watch electron current jump.', pauseAfterMs: 300 },
        { id: 'seg-2', text: 'Now double the resistance and see how friction chokes the flow.', pauseAfterMs: 300 },
      ],
      elements: [
        {
          id: 'el-title',
          kind: 'handwriting',
          region: 'title',
          ink: 'black',
          altText: 'Title',
          props: { text: 'Ohm Law Interactive Smartboard Lab', size: 'title', align: 'center' },
        },
        {
          id: 'el-lab',
          kind: 'interactive_lab',
          region: 'center',
          ink: 'blue',
          altText: 'Interactive voltage and resistance lab',
          props: {
            title: 'Live Circuit Lab',
            visualMode: 'meter_gauge',
            variables: [
              { id: 'voltage', label: 'Voltage Push', unit: 'V', min: 1, max: 24, step: 1, defaultValue: 12 },
              { id: 'resistance', label: 'Resistance', unit: 'Ω', min: 2, max: 20, step: 2, defaultValue: 6 },
            ],
            presets: [
              { id: 'p1', label: 'Low Push (6V)', values: { voltage: 6, resistance: 6 }, observation: 'Gentle drift current.' },
              { id: 'p2', label: 'High Push (24V)', values: { voltage: 24, resistance: 6 }, observation: 'Current surges 4x.' },
            ],
            readouts: [
              { id: 'flow', label: 'Current Flow', unit: 'A', base: 0, weights: { voltage: 10, resistance: -4 }, color: 'blue' },
              { id: 'heat', label: 'Wire Warmth', unit: 'W', base: 1, weights: { voltage: 6, resistance: 3 }, color: 'red' },
            ],
          },
        },
      ],
      cues: [
        { id: 'c1', at: { segmentId: 'seg-1', wordIndex: 'start' }, do: 'draw', targetElementId: 'el-lab' },
        { id: 'c2', at: { segmentId: 'seg-1', wordIndex: 4 }, do: 'underline', targetElementId: 'el-title' },
        { id: 'c3', at: { segmentId: 'seg-2', wordIndex: 'start' }, do: 'step', targetElementId: 'el-lab', stepIndex: 1 },
        { id: 'c4', at: { segmentId: 'seg-2', wordIndex: 5 }, do: 'circle', targetElementId: 'el-lab' },
      ],
    };

    const repaired = validateAndRepairScene(labScene);
    expect(repaired.ok).toBe(true);
    expect(repaired.scene?.elements.some((e) => e.kind === 'interactive_lab')).toBe(true);

    for (const vp of [LANDSCAPE_STAGE, PORTRAIT_STAGE]) {
      const layout = solveSceneLayout(repaired.scene!, vp);
      expect(layout.overflowed).toBe(false);
    }

    const timings = buildFallbackWordTimings(repaired.scene!);
    const timeline = compileSceneTimeline(repaired.scene!, timings);
    const landscapeLayout = solveSceneLayout(repaired.scene!, LANDSCAPE_STAGE);
    const frameAtStep = evaluateStageAtTime(timeline, landscapeLayout, timeline.totalDurationMs * 0.72);
    expect(frameAtStep.markerTip.visible).toBe(true);
    expect(frameAtStep.activeStepByElement.get('el-lab')).toBe(1);

    const evalReport = evaluateLessonProgrammatically({
      schemaVersion: '1.0',
      id: 'lab-lesson-test',
      metadata: {
        topic: 'Circuit Intuition',
        title: 'Circuit Intuition',
        subject: 'Physics',
        language: 'en',
        rtl: false,
        level: 'high_school',
        assumedPrerequisites: [],
        nextTopics: ['Electric Power'],
        sources: [],
        verified: true,
      },
      chapters: [{ id: 'ch-1', title: 'Circuit Lab', sceneIds: [repaired.scene!.id] }],
      scenes: [repaired.scene!],
    });
    expect(evalReport.schemaValid).toBe(true);
    expect(evalReport.markerGestureCount).toBeGreaterThanOrEqual(2);
    expect(evalReport.landscapeOverflowCount).toBe(0);
    expect(evalReport.portraitOverflowCount).toBe(0);
  });
});
