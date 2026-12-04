import { z } from 'zod';

export const InkColorSchema = z.enum(['black', 'blue', 'red', 'green']);
export type InkColor = z.infer<typeof InkColorSchema>;

export const RegionSchema = z.enum([
  'title',
  'left',
  'right',
  'center',
  'top',
  'bottom',
  'footer',
]);
export type Region = z.infer<typeof RegionSchema>;

export const RelationSchema = z.object({
  leftOf: z.string().optional(),
  rightOf: z.string().optional(),
  below: z.string().optional(),
  above: z.string().optional(),
});
export type ElementRelation = z.infer<typeof RelationSchema>;

export const ElementBaseSchema = z.object({
  id: z.string().min(1).max(80),
  region: RegionSchema.default('center'),
  relation: RelationSchema.optional(),
  ink: InkColorSchema.default('black'),
  altText: z.string().min(1).max(400),
});

export const HandwritingElementSchema = ElementBaseSchema.extend({
  kind: z.literal('handwriting'),
  props: z.object({
    text: z.string().min(1).max(240),
    size: z.enum(['title', 'heading', 'body', 'label']).default('body'),
    align: z.enum(['left', 'center', 'right']).default('left'),
    crossedOut: z.boolean().optional(),
  }),
});

export const ShapeElementSchema = ElementBaseSchema.extend({
  kind: z.literal('shape'),
  props: z.object({
    shape: z.enum(['circle', 'rect', 'ellipse', 'sun', 'earth', 'stick_figure', 'bracket', 'checkmark']),
    label: z.string().max(80).optional(),
    fill: z.enum(['none', 'soft', 'highlight']).default('none'),
    tiltDeg: z.number().min(-90).max(90).optional(),
  }),
});

export const ArrowElementSchema = ElementBaseSchema.extend({
  kind: z.literal('arrow'),
  props: z.object({
    fromId: z.string().min(1),
    toId: z.string().min(1),
    label: z.string().max(60).optional(),
    curved: z.boolean().optional(),
  }),
});

export const FlowElementSchema = ElementBaseSchema.extend({
  kind: z.literal('flow'),
  props: z.object({
    direction: z.enum(['horizontal', 'vertical']).default('horizontal'),
    nodes: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1).max(60),
          sublabel: z.string().max(80).optional(),
          accent: InkColorSchema.optional(),
        })
      )
      .min(2)
      .max(6),
    edges: z
      .array(
        z.object({
          from: z.string(),
          to: z.string(),
          label: z.string().max(40).optional(),
        })
      )
      .optional(),
  }),
});

export const TableElementSchema = ElementBaseSchema.extend({
  kind: z.literal('table'),
  props: z.object({
    headers: z.array(z.string().max(50)).min(2).max(5),
    rows: z.array(z.array(z.string().max(80))).min(1).max(6),
    caption: z.string().max(100).optional(),
  }),
});

export const TimelineElementSchema = ElementBaseSchema.extend({
  kind: z.literal('timeline'),
  props: z.object({
    events: z
      .array(
        z.object({
          id: z.string(),
          date: z.string().max(30),
          title: z.string().max(60),
          detail: z.string().max(100).optional(),
        })
      )
      .min(2)
      .max(6),
  }),
});

export const GraphElementSchema = ElementBaseSchema.extend({
  kind: z.literal('graph'),
  props: z.object({
    chartType: z.enum(['function', 'bar', 'line']),
    title: z.string().max(80).optional(),
    xLabel: z.string().max(40).optional(),
    yLabel: z.string().max(40).optional(),
    points: z
      .array(
        z.object({
          x: z.union([z.number(), z.string()]),
          y: z.number(),
          label: z.string().max(30).optional(),
        })
      )
      .min(2)
      .max(24),
  }),
});

export const EquationElementSchema = ElementBaseSchema.extend({
  kind: z.literal('equation'),
  props: z.object({
    steps: z
      .array(
        z.object({
          id: z.string(),
          latex: z.string().min(1).max(200),
          note: z.string().max(100).optional(),
        })
      )
      .min(1)
      .max(6),
  }),
});

export const CodeWalkElementSchema = ElementBaseSchema.extend({
  kind: z.literal('code_walk'),
  props: z.object({
    language: z.string().max(24).default('python'),
    code: z.string().min(1).max(1600),
    frames: z
      .array(
        z.object({
          id: z.string(),
          line: z.number().int().min(1),
          note: z.string().max(140),
          stack: z.array(z.string().max(80)).max(6),
          variables: z.record(z.string(), z.string()).optional(),
          output: z.string().max(200).optional(),
        })
      )
      .min(1)
      .max(12),
  }),
});

export const SimulationPresetSchema = z.enum([
  'seasons_orbit',
  'wave_interference',
  'pendulum_forces',
  'projectile_motion',
  'probability_distribution',
  'sorting_algorithm',
  'neural_forward_pass',
  'cell_immune',
  'supply_demand',
  'optics_refraction',
]);
export type SimulationPreset = z.infer<typeof SimulationPresetSchema>;

export const SimElementSchema = ElementBaseSchema.extend({
  kind: z.literal('sim'),
  props: z.object({
    preset: SimulationPresetSchema,
    title: z.string().max(80),
    initialParams: z.record(z.string(), z.union([z.number(), z.string(), z.boolean()])).default({}),
  }),
});

export const Scene3DPresetSchema = z.enum([
  'earth_tilt',
  'water_molecule',
  'dna_helix',
  'geometric_solids',
]);

export const Scene3DElementSchema = ElementBaseSchema.extend({
  kind: z.literal('scene_3d'),
  props: z.object({
    preset: Scene3DPresetSchema,
    title: z.string().max(80),
    axialTiltDeg: z.number().min(-45).max(45).optional(),
    focusPart: z.string().max(60).optional(),
  }),
});

export const MapElementSchema = ElementBaseSchema.extend({
  kind: z.literal('map'),
  props: z.object({
    title: z.string().max(80),
    focusRegion: z.enum(['global', 'mediterranean', 'americas', 'asia', 'europe']),
    markers: z
      .array(
        z.object({
          id: z.string(),
          label: z.string().max(40),
          lat: z.number().min(-90).max(90),
          lon: z.number().min(-180).max(180),
        })
      )
      .max(8),
    routes: z
      .array(
        z.object({
          fromId: z.string(),
          toId: z.string(),
          label: z.string().max(40).optional(),
        })
      )
      .optional(),
  }),
});

export const VectorSvgElementSchema = ElementBaseSchema.extend({
  kind: z.literal('vector_svg'),
  props: z.object({
    title: z.string().max(80).optional(),
    viewBox: z.string().default('0 0 400 260'),
    svgMarkup: z.string().min(10).max(20000),
    partLabels: z.record(z.string(), z.string()).optional(),
  }),
});

export const ImageElementSchema = ElementBaseSchema.extend({
  kind: z.literal('image'),
  props: z.object({
    src: z.string().min(1).max(400),
    title: z.string().max(100).optional(),
    caption: z.string().max(200).optional(),
    hotspots: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().min(1).max(60),
          xPct: z.number().min(0).max(100),
          yPct: z.number().min(0).max(100),
        })
      )
      .max(8)
      .optional(),
  }),
});

export const WhiteboardSketchItemSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['rect', 'circle', 'arrow', 'line', 'curve', 'note', 'badge', 'check']),
  x: z.number().min(0).max(480),
  y: z.number().min(0).max(300),
  w: z.number().min(10).max(460).optional(),
  h: z.number().min(10).max(260).optional(),
  x2: z.number().min(0).max(480).optional(),
  y2: z.number().min(0).max(300).optional(),
  label: z.string().max(90).optional(),
  ink: InkColorSchema.optional(),
  crossedOut: z.boolean().optional(),
});
export type WhiteboardSketchItem = z.infer<typeof WhiteboardSketchItemSchema>;

export const WhiteboardSketchElementSchema = ElementBaseSchema.extend({
  kind: z.literal('whiteboard_sketch'),
  props: z.object({
    title: z.string().max(90).optional(),
    items: z.array(WhiteboardSketchItemSchema).min(2).max(12),
  }),
});

export const InteractiveLabVariableSchema = z.object({
  id: z.string().min(1).max(32),
  label: z.string().min(1).max(50),
  min: z.number(),
  max: z.number(),
  step: z.number().positive().default(1),
  unit: z.string().max(16).default(''),
  defaultValue: z.number(),
});

export const InteractiveLabPresetSchema = z.object({
  id: z.string().min(1).max(32),
  label: z.string().min(1).max(48),
  values: z.record(z.string(), z.number()),
  explanation: z.string().min(1).max(200),
});

export const InteractiveLabReadoutSchema = z.object({
  id: z.string().min(1).max(32),
  label: z.string().min(1).max(48),
  unit: z.string().max(16).default(''),
  base: z.number().default(0),
  weights: z.record(z.string(), z.number()).default({}),
  min: z.number().optional(),
  max: z.number().optional(),
  accent: InkColorSchema.optional(),
});

export const InteractiveLabElementSchema = ElementBaseSchema.extend({
  kind: z.literal('interactive_lab'),
  props: z.object({
    title: z.string().min(1).max(80),
    prompt: z.string().max(140).optional(),
    visualStyle: z
      .enum(['meter_gauge', 'compare_objects', 'curve_explore', 'balance_ratio'])
      .default('compare_objects'),
    variables: z.array(InteractiveLabVariableSchema).min(1).max(3),
    presets: z.array(InteractiveLabPresetSchema).min(2).max(4),
    readouts: z.array(InteractiveLabReadoutSchema).min(1).max(3),
  }),
});

export const VisualElementSchema = z.discriminatedUnion('kind', [
  HandwritingElementSchema,
  ShapeElementSchema,
  ArrowElementSchema,
  FlowElementSchema,
  TableElementSchema,
  TimelineElementSchema,
  GraphElementSchema,
  EquationElementSchema,
  CodeWalkElementSchema,
  SimElementSchema,
  Scene3DElementSchema,
  MapElementSchema,
  VectorSvgElementSchema,
  ImageElementSchema,
  WhiteboardSketchElementSchema,
  InteractiveLabElementSchema,
]);
export type VisualElement = z.infer<typeof VisualElementSchema>;

export const NarrationSegmentSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(600),
  pauseAfterMs: z.number().int().min(0).max(3000).default(350),
});
export type NarrationSegment = z.infer<typeof NarrationSegmentSchema>;

export const CueActionSchema = z.enum([
  'draw',
  'write',
  'circle',
  'underline',
  'highlight',
  'point',
  'step',
  'erase',
]);
export type CueAction = z.infer<typeof CueActionSchema>;

export const CueSchema = z.object({
  id: z.string().min(1),
  at: z.object({
    segmentId: z.string().min(1),
    wordIndex: z.union([z.number().int().min(0), z.literal('start'), z.literal('end')]),
  }),
  do: CueActionSchema,
  targetElementId: z.string().min(1),
  partId: z.string().optional(),
  stepIndex: z.number().int().min(0).optional(),
  durationMs: z.number().int().min(150).max(5000).optional(),
});
export type Cue = z.infer<typeof CueSchema>;

export const CheckpointOptionSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1).max(160),
  isCorrect: z.boolean(),
  misconceptionTag: z.string().max(60).optional(),
  feedback: z.string().min(1).max(260),
});

export const CheckpointSchema = z.object({
  id: z.string().min(1),
  type: z.enum(['mcq', 'predict_output', 'short_answer', 'label_diagram', 'explain_back']),
  conceptSlug: z.string().min(1),
  prompt: z.string().min(1).max(280),
  options: z.array(CheckpointOptionSchema).min(2).max(5).optional(),
  rubric: z.string().max(400).optional(),
  expectedAnswer: z.string().max(300).optional(),
  reTeachTip: z.string().min(1).max(400),
});
export type Checkpoint = z.infer<typeof CheckpointSchema>;

export const SceneSchema = z.object({
  id: z.string().min(1),
  chapterId: z.string().min(1),
  title: z.string().min(1).max(120),
  transition: z.enum(['erase', 'page_turn', 'keep']).default('erase'),
  narrationSegments: z.array(NarrationSegmentSchema).min(1).max(8),
  elements: z.array(VisualElementSchema).min(1).max(12),
  cues: z.array(CueSchema).min(1).max(24),
  checkpoint: CheckpointSchema.optional(),
});
export type Scene = z.infer<typeof SceneSchema>;

export const LessonPlanSchema = z.object({
  topic: z.string().min(1),
  title: z.string().min(1),
  subject: z.string().min(1),
  level: z.string().default('general'),
  language: z.string().default('en'),
  rtl: z.boolean().default(false),
  objectives: z.array(z.string()).min(1).max(5),
  analogyChoice: z.string().optional(),
  assumedPrerequisites: z.array(z.string()).default([]),
  visualStrategy: z.array(
    z.object({
      chapterTitle: z.string(),
      visualMode: z.string(),
      rationale: z.string(),
    })
  ),
  sources: z
    .array(
      z.object({
        title: z.string(),
        publisher: z.string(),
        url: z.string().optional(),
        note: z.string().optional(),
      })
    )
    .default([]),
});
export type LessonPlan = z.infer<typeof LessonPlanSchema>;

export const LessonScriptSchema = z.object({
  schemaVersion: z.literal('1.0').default('1.0'),
  id: z.string().min(1),
  metadata: z.object({
    topic: z.string().min(1),
    title: z.string().min(1),
    subject: z.string().default('General'),
    language: z.string().default('en'),
    rtl: z.boolean().default(false),
    level: z.string().default('general'),
    assumedPrerequisites: z.array(z.string()).default([]),
    nextTopics: z.array(z.string()).default([]),
    sources: z
      .array(
        z.object({
          title: z.string(),
          publisher: z.string(),
          url: z.string().optional(),
          note: z.string().optional(),
        })
      )
      .default([]),
    verified: z.boolean().default(true),
    uncertaintyNote: z.string().optional(),
  }),
  chapters: z
    .array(
      z.object({
        id: z.string().min(1),
        title: z.string().min(1),
        sceneIds: z.array(z.string().min(1)).min(1),
      })
    )
    .min(1),
  scenes: z.array(SceneSchema).min(1),
});
export type LessonScript = z.infer<typeof LessonScriptSchema>;

function repairVisualElement(el: any, idx: number): VisualElement {
  const id = typeof el?.id === 'string' && el.id.trim() ? el.id.trim().slice(0, 80) : `el-${idx + 1}`;
  const region = RegionSchema.safeParse(el?.region).success ? el.region : idx === 0 ? 'title' : 'center';
  const ink = InkColorSchema.safeParse(el?.ink).success ? el.ink : 'black';
  const altText =
    typeof el?.altText === 'string' && el.altText.trim()
      ? el.altText.trim().slice(0, 400)
      : `Visual element ${id}`;
  const props = el?.props && typeof el.props === 'object' ? el.props : {};
  const kind = String(el?.kind || '');

  const direct = VisualElementSchema.safeParse({ ...el, id, region, ink, altText, props });
  if (direct.success) return direct.data;

  if (kind === 'flow' && Array.isArray(props.nodes) && props.nodes.length >= 2) {
    const nodes = props.nodes.slice(0, 6).map((n: any, nIdx: number) => ({
      id: typeof n?.id === 'string' && n.id.trim() ? n.id.trim() : `n-${nIdx + 1}`,
      label: String(n?.label || `Step ${nIdx + 1}`).slice(0, 60),
      sublabel: typeof n?.sublabel === 'string' && n.sublabel ? n.sublabel.slice(0, 80) : undefined,
      accent: InkColorSchema.safeParse(n?.accent).success ? n.accent : undefined,
    }));
    const nodeIds = new Set(nodes.map((n: any) => n.id));
    const edges = Array.isArray(props.edges)
      ? props.edges
          .filter((e: any) => nodeIds.has(String(e?.from)) && nodeIds.has(String(e?.to)))
          .map((e: any) => ({
            from: String(e.from),
            to: String(e.to),
            label: typeof e?.label === 'string' ? e.label.slice(0, 40) : undefined,
          }))
      : undefined;
    const candidate = {
      id,
      kind: 'flow' as const,
      region,
      ink,
      altText,
      props: {
        direction: props.direction === 'vertical' ? ('vertical' as const) : ('horizontal' as const),
        nodes,
        ...(edges && edges.length > 0 ? { edges } : {}),
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'graph' && Array.isArray(props.points) && props.points.length >= 2) {
    const points = props.points
      .slice(0, 24)
      .map((pt: any, pIdx: number) => {
        const yNum = Number(pt?.y);
        return {
          x: typeof pt?.x === 'number' || typeof pt?.x === 'string' ? pt.x : pIdx + 1,
          y: Number.isFinite(yNum) ? yNum : pIdx + 1,
          label: typeof pt?.label === 'string' ? pt.label.slice(0, 30) : undefined,
        };
      });
    const chartType = ['function', 'bar', 'line'].includes(String(props.chartType))
      ? (props.chartType as 'function' | 'bar' | 'line')
      : 'line';
    const candidate = {
      id,
      kind: 'graph' as const,
      region,
      ink,
      altText,
      props: {
        chartType,
        title: typeof props.title === 'string' ? props.title.slice(0, 80) : undefined,
        xLabel: typeof props.xLabel === 'string' ? props.xLabel.slice(0, 40) : undefined,
        yLabel: typeof props.yLabel === 'string' ? props.yLabel.slice(0, 40) : undefined,
        points,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'table' && Array.isArray(props.headers) && Array.isArray(props.rows)) {
    const headers = props.headers.slice(0, 5).map((h: any) => String(h ?? '').slice(0, 50) || 'Column');
    if (headers.length >= 2 && props.rows.length >= 1) {
      const rows = props.rows.slice(0, 6).map((r: any) => {
        const arr = Array.isArray(r) ? r : [String(r ?? '')];
        return headers.map((_: string, cIdx: number) => String(arr[cIdx] ?? '').slice(0, 80));
      });
      const candidate = {
        id,
        kind: 'table' as const,
        region,
        ink,
        altText,
        props: {
          headers,
          rows,
          caption: typeof props.caption === 'string' ? props.caption.slice(0, 100) : undefined,
        },
      };
      const parsed = VisualElementSchema.safeParse(candidate);
      if (parsed.success) return parsed.data;
    }
  }

  if (kind === 'timeline' && Array.isArray(props.events) && props.events.length >= 2) {
    const events = props.events.slice(0, 6).map((ev: any, eIdx: number) => ({
      id: typeof ev?.id === 'string' && ev.id ? ev.id : `ev-${eIdx + 1}`,
      date: String(ev?.date ?? `Step ${eIdx + 1}`).slice(0, 30),
      title: String(ev?.title ?? 'Milestone').slice(0, 60),
      detail: typeof ev?.detail === 'string' ? ev.detail.slice(0, 100) : undefined,
    }));
    const candidate = { id, kind: 'timeline' as const, region, ink, altText, props: { events } };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'equation' && Array.isArray(props.steps) && props.steps.length >= 1) {
    const steps = props.steps.slice(0, 6).map((st: any, sIdx: number) => ({
      id: typeof st?.id === 'string' && st.id ? st.id : `eq-${sIdx + 1}`,
      latex: String(st?.latex ?? st?.formula ?? 'x = y').slice(0, 200) || 'x = y',
      note: typeof st?.note === 'string' ? st.note.slice(0, 100) : undefined,
    }));
    const candidate = { id, kind: 'equation' as const, region, ink, altText, props: { steps } };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'code_walk' && typeof props.code === 'string' && props.code.trim()) {
    const rawFrames = Array.isArray(props.frames) && props.frames.length > 0
      ? props.frames
      : [{ id: 'f1', line: 1, note: 'Execute line 1', stack: ['main()'] }];
    const frames = rawFrames.slice(0, 12).map((f: any, fIdx: number) => ({
      id: typeof f?.id === 'string' && f.id ? f.id : `f-${fIdx + 1}`,
      line: Math.max(1, Number.parseInt(String(f?.line ?? 1), 10) || 1),
      note: String(f?.note ?? 'Execution step').slice(0, 140),
      stack: Array.isArray(f?.stack) ? f.stack.slice(0, 6).map((s: any) => String(s).slice(0, 80)) : ['main()'],
      variables:
        f?.variables && typeof f.variables === 'object'
          ? Object.fromEntries(Object.entries(f.variables).slice(0, 8).map(([k, v]) => [String(k), String(v)]))
          : undefined,
      output: typeof f?.output === 'string' ? f.output.slice(0, 200) : undefined,
    }));
    const candidate = {
      id,
      kind: 'code_walk' as const,
      region,
      ink,
      altText,
      props: {
        language: typeof props.language === 'string' ? props.language.slice(0, 24) : 'python',
        code: props.code.slice(0, 1600),
        frames,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'vector_svg' && typeof props.svgMarkup === 'string' && props.svgMarkup.trim().length >= 10) {
    let markup = props.svgMarkup.trim();
    const viewBox = typeof props.viewBox === 'string' && props.viewBox.trim() ? props.viewBox.trim() : '0 0 420 260';
    if (!/<svg[\s>]/i.test(markup)) {
      markup = `<svg viewBox="${viewBox}" xmlns="http://www.w3.org/2000/svg">${markup}</svg>`;
    }
    const candidate = {
      id,
      kind: 'vector_svg' as const,
      region,
      ink,
      altText,
      props: {
        title: typeof props.title === 'string' ? props.title.slice(0, 80) : undefined,
        viewBox,
        svgMarkup: markup.slice(0, 20000),
        partLabels:
          props.partLabels && typeof props.partLabels === 'object'
            ? Object.fromEntries(Object.entries(props.partLabels).map(([k, v]) => [String(k), String(v)]))
            : undefined,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'sim') {
    const validPreset = SimulationPresetSchema.safeParse(props.preset).success
      ? props.preset
      : 'wave_interference';
    const candidate = {
      id,
      kind: 'sim' as const,
      region,
      ink,
      altText,
      props: {
        preset: validPreset,
        title: String(props.title ?? 'Interactive Model').slice(0, 80),
        initialParams:
          props.initialParams && typeof props.initialParams === 'object' ? props.initialParams : {},
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'scene_3d') {
    const validPreset = Scene3DPresetSchema.safeParse(props.preset).success
      ? props.preset
      : 'geometric_solids';
    const candidate = {
      id,
      kind: 'scene_3d' as const,
      region,
      ink,
      altText,
      props: {
        preset: validPreset,
        title: String(props.title ?? '3D Visual Model').slice(0, 80),
        axialTiltDeg:
          typeof props.axialTiltDeg === 'number'
            ? Math.max(-45, Math.min(45, props.axialTiltDeg))
            : undefined,
        focusPart: typeof props.focusPart === 'string' ? props.focusPart.slice(0, 60) : undefined,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'map') {
    const validFocus = ['global', 'mediterranean', 'americas', 'asia', 'europe'].includes(
      String(props.focusRegion)
    )
      ? props.focusRegion
      : 'global';
    const markers = Array.isArray(props.markers)
      ? props.markers.slice(0, 8).map((m: any, mIdx: number) => ({
          id: typeof m?.id === 'string' && m.id ? m.id : `m-${mIdx + 1}`,
          label: String(m?.label ?? `Point ${mIdx + 1}`).slice(0, 40),
          lat: Math.max(-90, Math.min(90, Number(m?.lat) || 0)),
          lon: Math.max(-180, Math.min(180, Number(m?.lon) || 0)),
        }))
      : [{ id: 'm-1', label: 'Origin', lat: 30, lon: 15 }];
    const candidate = {
      id,
      kind: 'map' as const,
      region,
      ink,
      altText,
      props: {
        title: String(props.title ?? 'Geographic View').slice(0, 80),
        focusRegion: validFocus,
        markers,
        routes: Array.isArray(props.routes) ? props.routes : undefined,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'image' && typeof props.src === 'string' && props.src.trim()) {
    const hotspots = Array.isArray(props.hotspots)
      ? props.hotspots.slice(0, 8).map((h: any, hIdx: number) => ({
          id: typeof h?.id === 'string' && h.id ? h.id : `spot-${hIdx + 1}`,
          label: String(h?.label ?? `Detail ${hIdx + 1}`).slice(0, 60),
          xPct: Math.max(0, Math.min(100, Number(h?.xPct ?? h?.x ?? 50) || 50)),
          yPct: Math.max(0, Math.min(100, Number(h?.yPct ?? h?.y ?? 50) || 50)),
        }))
      : undefined;
    const candidate = {
      id,
      kind: 'image' as const,
      region,
      ink,
      altText,
      props: {
        src: props.src.trim().slice(0, 400),
        title: typeof props.title === 'string' ? props.title.slice(0, 100) : undefined,
        caption: typeof props.caption === 'string' ? props.caption.slice(0, 200) : undefined,
        ...(hotspots && hotspots.length > 0 ? { hotspots } : {}),
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'whiteboard_sketch' && Array.isArray(props.items) && props.items.length >= 2) {
    const validTypes = ['rect', 'circle', 'arrow', 'line', 'curve', 'note', 'badge', 'check'];
    const items = props.items.slice(0, 12).map((it: any, itIdx: number) => ({
      id: typeof it?.id === 'string' && it.id.trim() ? it.id.trim() : `sk-${itIdx + 1}`,
      type: validTypes.includes(String(it?.type)) ? it.type : 'note',
      x: Math.max(0, Math.min(480, Number(it?.x) || 40)),
      y: Math.max(0, Math.min(300, Number(it?.y) || 40 + itIdx * 40)),
      w: it?.w !== undefined ? Math.max(10, Math.min(460, Number(it.w) || 120)) : undefined,
      h: it?.h !== undefined ? Math.max(10, Math.min(260, Number(it.h) || 56)) : undefined,
      x2: it?.x2 !== undefined ? Math.max(0, Math.min(480, Number(it.x2) || 240)) : undefined,
      y2: it?.y2 !== undefined ? Math.max(0, Math.min(300, Number(it.y2) || 150)) : undefined,
      label: typeof it?.label === 'string' ? it.label.slice(0, 90) : undefined,
      ink: InkColorSchema.safeParse(it?.ink).success ? it.ink : undefined,
      crossedOut: typeof it?.crossedOut === 'boolean' ? it.crossedOut : undefined,
    }));
    const candidate = {
      id,
      kind: 'whiteboard_sketch' as const,
      region,
      ink,
      altText,
      props: {
        title: typeof props.title === 'string' ? props.title.slice(0, 90) : undefined,
        items,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  if (kind === 'interactive_lab' && Array.isArray(props.variables) && props.variables.length >= 1) {
    const variables = props.variables.slice(0, 3).map((v: any, vIdx: number) => {
      const min = Number.isFinite(Number(v?.min)) ? Number(v.min) : 0;
      const rawMax = Number.isFinite(Number(v?.max)) ? Number(v.max) : 100;
      const max = rawMax > min ? rawMax : min + 10;
      const defRaw = Number(v?.defaultValue);
      const defaultValue = Number.isFinite(defRaw)
        ? Math.max(min, Math.min(max, defRaw))
        : Number(((min + max) / 2).toFixed(1));
      const rawStep = Number(v?.step);
      const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : Math.max(0.1, Number(((max - min) / 20).toFixed(2)));
      return {
        id: typeof v?.id === 'string' && v.id.trim() ? v.id.trim().slice(0, 32) : `var_${vIdx + 1}`,
        label: String(v?.label || `Variable ${vIdx + 1}`).slice(0, 50),
        min,
        max,
        step,
        unit: typeof v?.unit === 'string' ? v.unit.slice(0, 16) : '',
        defaultValue,
      };
    });

    const rawPresets = Array.isArray(props.presets) && props.presets.length >= 2
      ? props.presets.slice(0, 4)
      : [
          {
            id: 'preset-low',
            label: 'Low Setting',
            values: Object.fromEntries(variables.map((v: any) => [v.id, v.min])),
            explanation: 'Observe how the system behaves at the lower bound.',
          },
          {
            id: 'preset-high',
            label: 'High Setting',
            values: Object.fromEntries(variables.map((v: any) => [v.id, v.max])),
            explanation: 'Compare the output when the main variable increases.',
          },
        ];

    const presets = rawPresets.map((p: any, pIdx: number) => {
      const vals: Record<string, number> = {};
      variables.forEach((v: any) => {
        const candidateVal = Number(p?.values?.[v.id]);
        vals[v.id] = Number.isFinite(candidateVal)
          ? Math.max(v.min, Math.min(v.max, candidateVal))
          : v.defaultValue;
      });
      return {
        id: typeof p?.id === 'string' && p.id.trim() ? p.id.trim().slice(0, 32) : `preset-${pIdx + 1}`,
        label: String(p?.label || `Case ${pIdx + 1}`).slice(0, 48),
        values: vals,
        explanation: String(p?.explanation || 'Watch the live readout respond to this setting.').slice(0, 200),
      };
    });

    const rawReadouts = Array.isArray(props.readouts) && props.readouts.length >= 1
      ? props.readouts.slice(0, 3)
      : [
          {
            id: 'r-1',
            label: 'Output Response',
            unit: '%',
            base: 10,
            weights: { [variables[0].id]: 90 },
            min: 0,
            max: 100,
            accent: 'blue',
          },
        ];

    const readouts = rawReadouts.map((r: any, rIdx: number) => {
      const weights: Record<string, number> = {};
      if (r?.weights && typeof r.weights === 'object') {
        for (const [k, w] of Object.entries(r.weights)) {
          if (Number.isFinite(Number(w))) weights[String(k)] = Number(w);
        }
      }
      if (Object.keys(weights).length === 0) {
        weights[variables[0].id] = 80;
      }
      return {
        id: typeof r?.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 32) : `ro-${rIdx + 1}`,
        label: String(r?.label || `Metric ${rIdx + 1}`).slice(0, 48),
        unit: typeof r?.unit === 'string' ? r.unit.slice(0, 16) : '',
        base: Number.isFinite(Number(r?.base)) ? Number(r.base) : 0,
        weights,
        min: Number.isFinite(Number(r?.min)) ? Number(r.min) : undefined,
        max: Number.isFinite(Number(r?.max)) ? Number(r.max) : undefined,
        accent: InkColorSchema.safeParse(r?.accent).success ? r.accent : undefined,
      };
    });

    const validStyles = ['meter_gauge', 'compare_objects', 'curve_explore', 'balance_ratio'];
    const visualStyle = validStyles.includes(String(props.visualStyle))
      ? props.visualStyle
      : 'compare_objects';

    const candidate = {
      id,
      kind: 'interactive_lab' as const,
      region,
      ink,
      altText,
      props: {
        title: String(props.title || 'Interactive Classroom Lab').slice(0, 80),
        prompt: typeof props.prompt === 'string' ? props.prompt.slice(0, 140) : undefined,
        visualStyle,
        variables,
        presets,
        readouts,
      },
    };
    const parsed = VisualElementSchema.safeParse(candidate);
    if (parsed.success) return parsed.data;
  }

  return {
    id,
    kind: 'handwriting',
    region,
    ink,
    altText,
    props: {
      text:
        typeof props?.title === 'string' && props.title.trim()
          ? props.title.trim().slice(0, 240)
          : typeof props?.text === 'string' && props.text.trim()
          ? props.text.trim().slice(0, 240)
          : typeof el?.text === 'string' && el.text.trim()
          ? el.text.trim().slice(0, 240)
          : altText.slice(0, 240),
      size: idx === 0 ? 'title' : 'body',
      align: idx === 0 ? 'center' : 'left',
    },
  };
}

function repairCue(rawCue: any, idx: number, fallbackSegId: string, fallbackElId: string): Cue | null {
  if (!rawCue || typeof rawCue !== 'object') return null;
  const rawDo = String(rawCue.do || 'draw').toLowerCase();
  const actionMap: Record<string, CueAction> = {
    write: 'write',
    draw: 'draw',
    circle: 'circle',
    underline: 'underline',
    highlight: 'highlight',
    point: 'point',
    focus: 'point',
    spotlight: 'point',
    step: 'step',
    erase: 'erase',
  };
  const action: CueAction = actionMap[rawDo] ?? 'draw';
  const rawWordIdx = rawCue?.at?.wordIndex;
  const wordIndex: number | 'start' | 'end' =
    rawWordIdx === 'start' || rawWordIdx === 'end'
      ? rawWordIdx
      : typeof rawWordIdx === 'number' && Number.isFinite(rawWordIdx)
      ? Math.max(0, Math.round(rawWordIdx))
      : Number.isFinite(Number(rawWordIdx))
      ? Math.max(0, Math.round(Number(rawWordIdx)))
      : 'start';

  const parsed = CueSchema.safeParse({
    id: typeof rawCue.id === 'string' && rawCue.id.trim() ? rawCue.id.trim() : `cue-${idx + 1}`,
    at: {
      segmentId:
        typeof rawCue?.at?.segmentId === 'string' && rawCue.at.segmentId.trim()
          ? rawCue.at.segmentId.trim()
          : fallbackSegId,
      wordIndex,
    },
    do: action,
    targetElementId:
      typeof rawCue.targetElementId === 'string' && rawCue.targetElementId.trim()
        ? rawCue.targetElementId.trim()
        : fallbackElId,
    partId: typeof rawCue.partId === 'string' && rawCue.partId.trim() ? rawCue.partId.trim() : undefined,
    stepIndex:
      typeof rawCue.stepIndex === 'number' && Number.isFinite(rawCue.stepIndex)
        ? Math.max(0, Math.round(rawCue.stepIndex))
        : undefined,
    durationMs:
      typeof rawCue.durationMs === 'number' && Number.isFinite(rawCue.durationMs)
        ? Math.max(150, Math.min(5000, Math.round(rawCue.durationMs)))
        : undefined,
  });

  return parsed.success ? parsed.data : null;
}

/**
 * Deterministic validation + repair helper for streamed AI scenes.
 * Guarantees cues reference existing elements/segments and trims unsafe counts.
 */
export function validateAndRepairScene(raw: unknown): {
  ok: boolean;
  scene?: Scene;
  repaired: boolean;
  errors: string[];
} {
  const firstPass = SceneSchema.safeParse(raw);
  if (firstPass.success) {
    const cleaned = repairSceneCrossRefs(firstPass.data);
    return { ok: true, scene: cleaned.scene, repaired: cleaned.repaired, errors: [] };
  }

  // Attempt bounded structural repair
  const obj = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const narrationSegments =
    Array.isArray(obj.narrationSegments) && obj.narrationSegments.length > 0
      ? obj.narrationSegments.slice(0, 8).map((s: any, idx: number) => ({
          id: typeof s?.id === 'string' && s.id.trim() ? s.id.trim() : `seg-${idx + 1}`,
          text:
            typeof s?.text === 'string' && s.text.trim()
              ? s.text.trim().slice(0, 600)
              : 'Let us trace this visual carefully step by step.',
          pauseAfterMs:
            typeof s?.pauseAfterMs === 'number'
              ? Math.max(0, Math.min(3000, Math.round(s.pauseAfterMs)))
              : 350,
        }))
      : [{ id: 'seg-1', text: 'Let us walk through this visual together.', pauseAfterMs: 350 }];

  const elements: VisualElement[] =
    Array.isArray(obj.elements) && obj.elements.length > 0
      ? obj.elements.slice(0, 12).map((el: any, idx: number) => repairVisualElement(el, idx))
      : [
          {
            id: 'el-title',
            kind: 'handwriting',
            region: 'title',
            ink: 'black',
            altText: 'Scene heading',
            props: {
              text: typeof obj.title === 'string' && obj.title ? obj.title.slice(0, 120) : 'Core Idea',
              size: 'title',
              align: 'center',
            },
          },
        ];

  const fallbackSegId = narrationSegments[0].id;
  const fallbackElId = elements[0].id;

  const repairedCues = Array.isArray(obj.cues)
    ? obj.cues
        .slice(0, 24)
        .map((c: any, idx: number) => repairCue(c, idx, fallbackSegId, fallbackElId))
        .filter((c): c is Cue => Boolean(c))
    : [];

  const candidate: Record<string, unknown> = {
    id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `scene-${Date.now()}`,
    chapterId: typeof obj.chapterId === 'string' && obj.chapterId.trim() ? obj.chapterId.trim() : 'ch-1',
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim().slice(0, 120) : 'Key Concept',
    transition: ['erase', 'page_turn', 'keep'].includes(String(obj.transition)) ? obj.transition : 'erase',
    narrationSegments,
    elements,
    cues:
      repairedCues.length > 0
        ? repairedCues
        : [
            {
              id: 'cue-auto-1',
              at: { segmentId: fallbackSegId, wordIndex: 'start' },
              do: elements[0].kind === 'handwriting' ? 'write' : 'draw',
              targetElementId: fallbackElId,
            },
          ],
    checkpoint: obj.checkpoint,
  };

  if (candidate.checkpoint && typeof candidate.checkpoint === 'object') {
    const cp = candidate.checkpoint as any;
    const validType = ['mcq', 'predict_output', 'short_answer', 'label_diagram', 'explain_back'].includes(
      String(cp.type)
    )
      ? cp.type
      : 'mcq';
    const repairedCp = {
      id: typeof cp.id === 'string' && cp.id ? cp.id : 'cp-1',
      type: validType,
      conceptSlug: typeof cp.conceptSlug === 'string' && cp.conceptSlug ? cp.conceptSlug : 'core-concept',
      prompt: typeof cp.prompt === 'string' && cp.prompt ? cp.prompt.slice(0, 280) : 'Check your understanding:',
      options: Array.isArray(cp.options)
        ? cp.options.slice(0, 5).map((o: any, oIdx: number) => ({
            id: typeof o?.id === 'string' && o.id ? o.id : `opt-${oIdx + 1}`,
            text: String(o?.text ?? `Option ${oIdx + 1}`).slice(0, 160),
            isCorrect: Boolean(o?.isCorrect),
            misconceptionTag: typeof o?.misconceptionTag === 'string' ? o.misconceptionTag.slice(0, 60) : undefined,
            feedback: String(o?.feedback ?? 'Think carefully about the mechanism we just explored.').slice(0, 260),
          }))
        : undefined,
      rubric: typeof cp.rubric === 'string' ? cp.rubric.slice(0, 400) : undefined,
      expectedAnswer: typeof cp.expectedAnswer === 'string' ? cp.expectedAnswer.slice(0, 300) : undefined,
      reTeachTip:
        typeof cp.reTeachTip === 'string' && cp.reTeachTip
          ? cp.reTeachTip.slice(0, 400)
          : 'Revisit how each step in the visual diagram connects cause to effect.',
    };
    if (CheckpointSchema.safeParse(repairedCp).success) {
      candidate.checkpoint = repairedCp;
    } else {
      delete candidate.checkpoint;
    }
  }

  const repairedPass = SceneSchema.safeParse(candidate);
  if (repairedPass.success) {
    const cleaned = repairSceneCrossRefs(repairedPass.data);
    return { ok: true, scene: cleaned.scene, repaired: true, errors: [] };
  }

  return {
    ok: false,
    repaired: false,
    errors: repairedPass.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
  };
}

function repairSceneCrossRefs(scene: Scene): { scene: Scene; repaired: boolean } {
  let repaired = false;
  const segIds = new Set(scene.narrationSegments.map((s) => s.id));
  const elIds = new Set(scene.elements.map((e) => e.id));
  const fallbackSegId = scene.narrationSegments[0].id;
  const fallbackElId = scene.elements[0].id;

  const fixedCues = scene.cues.map((cue) => {
    let changed = false;
    let segmentId = cue.at.segmentId;
    let targetElementId = cue.targetElementId;
    if (!segIds.has(segmentId)) {
      segmentId = fallbackSegId;
      changed = true;
    }
    if (!elIds.has(targetElementId)) {
      targetElementId = fallbackElId;
      changed = true;
    }
    if (changed) {
      repaired = true;
      return { ...cue, at: { ...cue.at, segmentId }, targetElementId };
    }
    return cue;
  });

  // Ensure every element is drawn at least once
  const drawnIds = new Set(fixedCues.map((c) => c.targetElementId));
  scene.elements.forEach((el, idx) => {
    if (!drawnIds.has(el.id)) {
      repaired = true;
      const seg = scene.narrationSegments[Math.min(idx, scene.narrationSegments.length - 1)];
      fixedCues.push({
        id: `cue-reveal-${el.id}`,
        at: { segmentId: seg.id, wordIndex: 'start' },
        do: el.kind === 'handwriting' ? 'write' : 'draw',
        targetElementId: el.id,
      });
    }
  });

  return {
    scene: { ...scene, cues: fixedCues },
    repaired,
  };
}
