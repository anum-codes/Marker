/**
 * Deterministic seeded rough hand-drawn shape & gesture generator.
 * Produces organic marker wobble without runtime randomness jitter.
 */

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function roughLinePath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seedKey: string,
  wobble = 2.2
): string {
  const rand = seededRandom(hashSeed(seedKey));
  const mx = (x1 + x2) / 2 + (rand() - 0.5) * wobble * 2;
  const my = (y1 + y2) / 2 + (rand() - 0.5) * wobble * 2;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export function roughRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  seedKey: string
): string {
  const rand = seededRandom(hashSeed(seedKey));
  const jitter = () => (rand() - 0.5) * 3.5;
  const tl = [x + jitter(), y + jitter()];
  const tr = [x + w + jitter(), y + jitter()];
  const br = [x + w + jitter(), y + h + jitter()];
  const bl = [x + jitter(), y + h + jitter()];
  return [
    `M ${tl[0].toFixed(1)} ${tl[1].toFixed(1)}`,
    `Q ${((tl[0] + tr[0]) / 2).toFixed(1)} ${(y + jitter()).toFixed(1)}, ${tr[0].toFixed(1)} ${tr[1].toFixed(1)}`,
    `Q ${(x + w + jitter()).toFixed(1)} ${((tr[1] + br[1]) / 2).toFixed(1)}, ${br[0].toFixed(1)} ${br[1].toFixed(1)}`,
    `Q ${((br[0] + bl[0]) / 2).toFixed(1)} ${(y + h + jitter()).toFixed(1)}, ${bl[0].toFixed(1)} ${bl[1].toFixed(1)}`,
    `Q ${(x + jitter()).toFixed(1)} ${((bl[1] + tl[1]) / 2).toFixed(1)}, ${tl[0].toFixed(1)} ${tl[1].toFixed(1)}`,
  ].join(' ');
}

export function roughCircleLoopPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seedKey: string
): string {
  const rand = seededRandom(hashSeed(seedKey));
  const steps = 20;
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps + 2; i++) {
    const angle = (i / steps) * Math.PI * 2 - Math.PI / 3;
    const rScale = 1 + (rand() - 0.5) * 0.08 + (i > steps ? 0.04 : 0);
    pts.push([
      cx + Math.cos(angle) * rx * rScale,
      cy + Math.sin(angle) * ry * rScale,
    ]);
  }
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}, ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d;
}

export function roughUnderlinePath(
  x: number,
  y: number,
  width: number,
  seedKey: string
): string {
  const rand = seededRandom(hashSeed(seedKey));
  const y1 = y + (rand() - 0.5) * 2;
  const yMid = y - 2.5 + (rand() - 0.5) * 2;
  const y2 = y + (rand() - 0.5) * 2;
  return `M ${x.toFixed(1)} ${y1.toFixed(1)} Q ${(x + width * 0.5).toFixed(1)} ${yMid.toFixed(1)}, ${(x + width).toFixed(1)} ${y2.toFixed(1)}`;
}

export function roughArrowPaths(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seedKey: string,
  curved = false
): { shaft: string; head: string } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  const headLen = Math.min(16, Math.max(10, len * 0.14));

  const cx = (x1 + x2) / 2 + (curved ? -dy * 0.18 : 0);
  const cy = (y1 + y2) / 2 + (curved ? dx * 0.18 : 0);
  const shaft = curved
    ? `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`
    : roughLinePath(x1, y1, x2, y2, seedKey, 2.5);

  const a1 = angle - Math.PI * 0.82;
  const a2 = angle + Math.PI * 0.82;
  const h1x = x2 + Math.cos(a1) * headLen;
  const h1y = y2 + Math.sin(a1) * headLen;
  const h2x = x2 + Math.cos(a2) * headLen;
  const h2y = y2 + Math.sin(a2) * headLen;
  const head = `M ${h1x.toFixed(1)} ${h1y.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${h2x.toFixed(1)} ${h2y.toFixed(1)}`;

  return { shaft, head };
}
