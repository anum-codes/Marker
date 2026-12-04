/**
 * True single-stroke vector glyph engine (normalized 0..10 width x 0..14 height cell).
 * Each glyph consists of ordered strokes [[x,y], ...], rendered via SVG path
 * with deterministic dashoffset animation and live marker-tip coordinate tracking.
 */

export type Point2D = [number, number];
export type GlyphStrokes = Point2D[][];

const GLYPH_MAP: Record<string, GlyphStrokes> = {
  A: [[[1, 13], [5, 1], [9, 13]], [[2.4, 9], [7.6, 9]]],
  B: [[[1.5, 1], [1.5, 13]], [[1.5, 1], [6.5, 1], [8, 2.5], [8, 5.2], [6.2, 6.8], [1.5, 6.8]], [[1.5, 6.8], [7, 6.8], [8.5, 8.5], [8.5, 11.2], [6.8, 13], [1.5, 13]]],
  C: [[[8.5, 3], [6.5, 1], [3.5, 1], [1.5, 3.2], [1.5, 10.8], [3.5, 13], [6.5, 13], [8.5, 11]]],
  D: [[[1.5, 1], [1.5, 13]], [[1.5, 1], [5.8, 1], [8.5, 3.8], [8.5, 10.2], [5.8, 13], [1.5, 13]]],
  E: [[[8, 1], [1.5, 1], [1.5, 13], [8, 13]], [[1.5, 6.8], [6.8, 6.8]]],
  F: [[[8, 1], [1.5, 1], [1.5, 13]], [[1.5, 6.8], [6.8, 6.8]]],
  G: [[[8.5, 3], [6.5, 1], [3.5, 1], [1.5, 3.5], [1.5, 10.5], [3.5, 13], [7, 13], [8.5, 11], [8.5, 7.5], [5.5, 7.5]]],
  H: [[[1.5, 1], [1.5, 13]], [[8.5, 1], [8.5, 13]], [[1.5, 6.8], [8.5, 6.8]]],
  I: [[[3, 1], [7, 1]], [[5, 1], [5, 13]], [[3, 13], [7, 13]]],
  J: [[[3, 1], [8, 1]], [[7, 1], [7, 10.5], [5.2, 13], [2.8, 13], [1.5, 11]]],
  K: [[[1.5, 1], [1.5, 13]], [[8.5, 1], [1.5, 7.5], [8.5, 13]]],
  L: [[[1.5, 1], [1.5, 13], [8.5, 13]]],
  M: [[[1, 13], [1, 1], [5, 8], [9, 1], [9, 13]]],
  N: [[[1.5, 13], [1.5, 1], [8.5, 13], [8.5, 1]]],
  O: [[[5, 1], [2, 2.5], [1.2, 7], [2, 11.5], [5, 13], [8, 11.5], [8.8, 7], [8, 2.5], [5, 1]]],
  P: [[[1.5, 13], [1.5, 1], [6.5, 1], [8.5, 2.8], [8.5, 5.5], [6.5, 7.2], [1.5, 7.2]]],
  Q: [[[5, 1], [2, 2.5], [1.2, 7], [2, 11.5], [5, 13], [8, 11.5], [8.8, 7], [8, 2.5], [5, 1]], [[6, 9.8], [9, 13.5]]],
  R: [[[1.5, 13], [1.5, 1], [6.5, 1], [8.5, 2.8], [8.5, 5.5], [6.5, 7.2], [1.5, 7.2]], [[5.5, 7.2], [8.5, 13]]],
  S: [[[8, 2.8], [6, 1], [3, 1.2], [1.6, 3.2], [2.4, 5.8], [7.5, 7.5], [8.4, 10.5], [6.5, 13], [3, 13], [1.4, 11]]],
  T: [[[1, 1], [9, 1]], [[5, 1], [5, 13]]],
  U: [[[1.5, 1], [1.5, 10], [3.2, 13], [6.8, 13], [8.5, 10], [8.5, 1]]],
  V: [[[1.2, 1], [5, 13], [8.8, 1]]],
  W: [[[1, 1], [3, 13], [5, 6], [7, 13], [9, 1]]],
  X: [[[1.5, 1], [8.5, 13]], [[8.5, 1], [1.5, 13]]],
  Y: [[[1.5, 1], [5, 7], [8.5, 1]], [[5, 7], [5, 13]]],
  Z: [[[1.5, 1], [8.5, 1], [1.5, 13], [8.5, 13]]],

  a: [[[7.5, 6.2], [5.5, 5], [3, 5.5], [1.5, 8], [1.8, 11.2], [3.8, 13], [6.2, 12.6], [7.8, 10.5]], [[7.8, 5.2], [7.8, 13]]],
  b: [[[1.8, 1], [1.8, 13]], [[1.8, 7.5], [4, 5.2], [6.8, 5.5], [8.2, 8], [8, 11], [6, 13], [3.5, 13], [1.8, 11]]],
  c: [[[7.8, 6.4], [5.8, 5], [3.2, 5.4], [1.6, 8], [1.8, 11.2], [3.8, 13], [6.4, 13], [8, 11.2]]],
  d: [[[7.8, 1], [7.8, 13]], [[7.8, 7.5], [5.6, 5.2], [2.8, 5.6], [1.5, 8.2], [1.8, 11.4], [3.8, 13], [6.2, 12.8], [7.8, 11]]],
  e: [[[1.6, 9], [8, 9], [8, 6.8], [6, 5], [3.4, 5.2], [1.6, 7.8], [1.8, 11.2], [4, 13], [6.8, 13], [8, 11.4]]],
  f: [[[7.5, 2], [5.8, 1], [4.2, 2], [4.2, 13]], [[2, 5.8], [6.8, 5.8]]],
  g: [[[7.8, 6.2], [5.6, 5], [3, 5.5], [1.6, 8], [2, 11.2], [4.2, 12.8], [6.6, 12.2], [7.8, 10]], [[7.8, 5.2], [7.8, 14.2], [6, 16], [3.2, 16], [1.8, 14.6]]],
  h: [[[1.8, 1], [1.8, 13]], [[1.8, 8], [4, 5.2], [6.8, 5.4], [8, 7.6], [8, 13]]],
  i: [[[5, 5.2], [5, 13]], [[4.8, 2.1], [5.3, 2.5]]],
  j: [[[5.8, 5.2], [5.8, 14.2], [4.2, 16], [2.2, 15.8]], [[5.6, 2.1], [6.1, 2.5]]],
  k: [[[2, 1], [2, 13]], [[7.8, 5.2], [2, 9.4], [8.2, 13]]],
  l: [[[4.5, 1], [4.5, 12], [6.2, 13]]],
  m: [[[1.2, 13], [1.2, 5.2]], [[1.2, 7.4], [3, 5.2], [4.8, 6.8], [4.8, 13]], [[4.8, 7.4], [6.6, 5.2], [8.4, 6.8], [8.4, 13]]],
  n: [[[1.8, 13], [1.8, 5.2]], [[1.8, 7.6], [4, 5.2], [6.8, 5.6], [8, 8], [8, 13]]],
  o: [[[5, 5], [2.4, 6], [1.5, 9], [2.4, 12], [5, 13], [7.6, 12], [8.5, 9], [7.6, 6], [5, 5]]],
  p: [[[1.8, 5.2], [1.8, 16]], [[1.8, 7], [4.2, 5], [7, 5.6], [8.2, 8.2], [7.8, 11.2], [5.6, 13], [3.2, 12.6], [1.8, 10.8]]],
  q: [[[7.8, 5.2], [7.8, 16]], [[7.8, 7], [5.4, 5], [2.8, 5.6], [1.6, 8.4], [2, 11.4], [4.4, 13], [6.6, 12.6], [7.8, 10.8]]],
  r: [[[2.2, 13], [2.2, 5.2]], [[2.2, 7.8], [4.2, 5.4], [6.8, 5.2], [8, 6.4]]],
  s: [[[7.6, 6.2], [5.6, 5], [3, 5.4], [2.2, 7], [3.2, 8.6], [7, 9.6], [7.8, 11.4], [6, 13], [3, 13], [1.8, 11.6]]],
  t: [[[4.5, 1.8], [4.5, 11.6], [5.8, 13], [7.4, 12.6]], [[2.2, 5.4], [7.2, 5.4]]],
  u: [[[1.8, 5.2], [1.8, 10.8], [3.4, 13], [6.2, 12.8], [8, 10.6]], [[8, 5.2], [8, 13]]],
  v: [[[1.6, 5.2], [5, 13], [8.4, 5.2]]],
  w: [[[1.2, 5.2], [3, 13], [5, 7.8], [7, 13], [8.8, 5.2]]],
  x: [[[1.8, 5.2], [8.2, 13]], [[8.2, 5.2], [1.8, 13]]],
  y: [[[1.8, 5.2], [5, 12.2]], [[8.2, 5.2], [4, 15.6], [2, 16]]],
  z: [[[1.8, 5.2], [8.2, 5.2], [1.8, 13], [8.2, 13]]],

  '0': [[[5, 1], [2.2, 2.8], [1.6, 7], [2.2, 11.2], [5, 13], [7.8, 11.2], [8.4, 7], [7.8, 2.8], [5, 1]]],
  '1': [[[3, 3], [5.2, 1], [5.2, 13]], [[2.8, 13], [7.6, 13]]],
  '2': [[[2, 3.6], [3.8, 1.2], [6.8, 1.2], [8.2, 3.4], [7.2, 6.4], [1.8, 13], [8.4, 13]]],
  '3': [[[2, 2.5], [4.5, 1], [7.5, 2], [8, 4.5], [5.2, 6.5], [8, 8.2], [8.2, 11], [5.5, 13], [2.4, 12.4], [1.6, 11]]],
  '4': [[[6.8, 13], [6.8, 1], [1.5, 9], [8.8, 9]]],
  '5': [[[8, 1], [2.4, 1], [2, 6.2], [5.5, 5.6], [8, 7.4], [8.2, 10.6], [6, 13], [2.8, 13], [1.6, 11.4]]],
  '6': [[[7.4, 2.2], [5.2, 1], [2.6, 2.8], [1.8, 7.5], [2.4, 11.6], [5.2, 13], [7.8, 11.4], [8, 8.4], [5.8, 6.8], [2.2, 7.6]]],
  '7': [[[1.6, 1], [8.4, 1], [4, 13]]],
  '8': [[[5, 6.6], [2.4, 5], [2.4, 2.4], [5, 1], [7.6, 2.4], [7.6, 5], [5, 6.6], [2, 8.4], [2, 11.4], [5, 13], [8, 11.4], [8, 8.4], [5, 6.6]]],
  '9': [[[8, 5.4], [6, 7], [3, 6.8], [1.8, 4.6], [2.6, 1.8], [5.4, 1], [8, 2.8], [8.2, 8.4], [6.6, 12.2], [3.6, 13], [2, 12]]],

  '.': [[[4.6, 12.2], [5.4, 12.8]]],
  ',': [[[5.2, 11.8], [4.2, 14.5]]],
  ':': [[[4.8, 5.6], [5.2, 6.2]], [[4.8, 11.8], [5.2, 12.4]]],
  ';': [[[4.8, 5.6], [5.2, 6.2]], [[5.2, 11.8], [4.2, 14.5]]],
  '!': [[[5, 1], [5, 9.5]], [[4.8, 12.2], [5.2, 12.8]]],
  '?': [[[2.4, 3.2], [4.6, 1], [7.4, 1.8], [8, 4.2], [5.2, 7], [5, 9.6]], [[4.8, 12.2], [5.2, 12.8]]],
  '-': [[[2.2, 7.5], [7.8, 7.5]]],
  '+': [[[5, 4], [5, 11]], [[1.8, 7.5], [8.2, 7.5]]],
  '=': [[[2, 5.6], [8, 5.6]], [[2, 9.4], [8, 9.4]]],
  '/': [[[7.8, 1], [2.2, 13]]],
  '|': [[[5, 1], [5, 13]]],
  '(': [[[6.5, 1], [3.8, 4], [3.5, 7.5], [3.8, 11], [6.5, 13.8]]],
  ')': [[[3.5, 1], [6.2, 4], [6.5, 7.5], [6.2, 11], [3.5, 13.8]]],
  '°': [[[5, 1.2], [3.6, 2.2], [3.6, 3.8], [5, 4.8], [6.4, 3.8], [6.4, 2.2], [5, 1.2]]],
  '%': [[[2.6, 2.5], [1.8, 3.5], [2.6, 4.5], [3.4, 3.5], [2.6, 2.5]], [[8, 1.5], [2, 12.5]], [[7.4, 9.5], [6.6, 10.5], [7.4, 11.5], [8.2, 10.5], [7.4, 9.5]]],
  '\'': [[[5.2, 1], [4.6, 4.2]]],
  '’': [[[5.2, 1], [4.6, 4.2]]],
  '&': [[[7.5, 12.6], [2.2, 5.6], [2.8, 2], [5.4, 1.4], [6.4, 3.6], [2, 8.6], [2.4, 12], [5.4, 13], [8.4, 9.6]]],
  '~': [[[1.5, 7.5], [3.5, 6], [6.5, 9], [8.5, 7.5]]],
  '–': [[[1.8, 7.5], [8.2, 7.5]]],
  '—': [[[1, 7.5], [9, 7.5]]],
  '>': [[[2.2, 3.5], [7.8, 7.5], [2.2, 11.5]]],
  '<': [[[7.8, 3.5], [2.2, 7.5], [7.8, 11.5]]],
};

export interface VectorStrokeSegment {
  d: string;
  length: number;
  points: Point2D[];
}

export interface VectorTextLayout {
  supportsSingleStroke: boolean;
  isRtl: boolean;
  strokes: VectorStrokeSegment[];
  totalLength: number;
  lines: string[];
  lineHeight: number;
}

const NON_LATIN_RX = /[\u0600-\u06FF\u0750-\u077F\u0900-\u097F\u4E00-\u9FFF\u3040-\u30FF\u0980-\u09FF]/;
const RTL_RX = /[\u0600-\u06FF\u0750-\u077F\u0590-\u05FF]/;

function pointsToSmoothPath(pts: Point2D[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} l 0.5 0.5`;
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}, ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

function polylineLength(pts: Point2D[]): number {
  let len = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    len += Math.hypot(dx, dy);
  }
  return Math.max(len, 1);
}

export function wrapTextLines(text: string, maxWidth: number, fontSize: number): string[] {
  const charAdvance = fontSize * 0.56;
  const maxChars = Math.max(10, Math.floor(maxWidth / charAdvance));
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ' ' + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function buildVectorTextLayout(
  text: string,
  originX: number,
  originY: number,
  maxWidth: number,
  fontSize: number,
  align: 'left' | 'center' | 'right' = 'left'
): VectorTextLayout {
  const isRtl = RTL_RX.test(text);
  const supportsSingleStroke = !NON_LATIN_RX.test(text);
  const lines = wrapTextLines(text, maxWidth, fontSize);
  const lineHeight = fontSize * 1.42;

  if (!supportsSingleStroke) {
    return {
      supportsSingleStroke: false,
      isRtl,
      strokes: [],
      totalLength: Math.max(80, text.length * fontSize * 0.5),
      lines,
      lineHeight,
    };
  }

  const scaleX = (fontSize * 0.6) / 10;
  const scaleY = (fontSize * 0.92) / 14;
  const charStep = fontSize * 0.58;
  const strokes: VectorStrokeSegment[] = [];
  let totalLength = 0;

  lines.forEach((line, lineIdx) => {
    const lineW = line.length * charStep;
    let startX = originX;
    if (align === 'center') startX = originX + Math.max(0, (maxWidth - lineW) / 2);
    else if (align === 'right') startX = originX + Math.max(0, maxWidth - lineW);

    const baseY = originY + lineIdx * lineHeight;

    for (let ci = 0; ci < line.length; ci++) {
      const ch = line[ci];
      if (ch === ' ') continue;
      const glyph = GLYPH_MAP[ch] ?? GLYPH_MAP[ch.toUpperCase()] ?? GLYPH_MAP['-'];
      const gx = startX + ci * charStep;
      for (const stroke of glyph) {
        const transformed: Point2D[] = stroke.map(([px, py]) => [
          gx + px * scaleX,
          baseY + py * scaleY,
        ]);
        const len = polylineLength(transformed);
        strokes.push({
          d: pointsToSmoothPath(transformed),
          length: len,
          points: transformed,
        });
        totalLength += len;
      }
    }
  });

  return {
    supportsSingleStroke: true,
    isRtl,
    strokes,
    totalLength: Math.max(totalLength, 1),
    lines,
    lineHeight,
  };
}

/**
 * Computes exact marker tip (x, y) at normalized progress [0..1] along the vector text strokes.
 */
export function sampleMarkerTipOnStrokes(
  strokes: VectorStrokeSegment[],
  totalLength: number,
  progress: number
): Point2D | null {
  if (strokes.length === 0) return null;
  const target = Math.max(0, Math.min(1, progress)) * totalLength;
  let acc = 0;
  for (const s of strokes) {
    if (acc + s.length >= target) {
      const localT = (target - acc) / s.length;
      const pts = s.points;
      if (pts.length === 1) return pts[0];
      const idxF = localT * (pts.length - 1);
      const idx = Math.min(pts.length - 2, Math.floor(idxF));
      const frac = idxF - idx;
      return [
        pts[idx][0] + (pts[idx + 1][0] - pts[idx][0]) * frac,
        pts[idx][1] + (pts[idx + 1][1] - pts[idx][1]) * frac,
      ];
    }
    acc += s.length;
  }
  const last = strokes[strokes.length - 1];
  return last.points[last.points.length - 1];
}
