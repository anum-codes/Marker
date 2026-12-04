import { Region, Scene, VisualElement } from '../lesson-schema/schema.ts';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SolvedElement {
  element: VisualElement;
  box: Box;
  fontSize: number;
  scale: number;
}

export interface LayoutResult {
  stageWidth: number;
  stageHeight: number;
  solved: SolvedElement[];
  hadCollisions: boolean;
  overflowed: boolean;
}

export interface ViewportSpec {
  width: number;
  height: number;
  orientation: 'landscape' | 'portrait';
}

export const LANDSCAPE_STAGE: ViewportSpec = {
  width: 1200,
  height: 675,
  orientation: 'landscape',
};

export const PORTRAIT_STAGE: ViewportSpec = {
  width: 640,
  height: 860,
  orientation: 'portrait',
};

const SAFE_MARGIN = 26;
const MIN_GAP = 14;

function getRegionBox(region: Region, vp: ViewportSpec): Box {
  const usableW = vp.width - SAFE_MARGIN * 2;
  const usableH = vp.height - SAFE_MARGIN * 2;
  const titleH = vp.orientation === 'landscape' ? 80 : 90;
  const footerH = vp.orientation === 'landscape' ? 56 : 64;
  const bodyTop = SAFE_MARGIN + titleH + MIN_GAP;
  const bodyH = usableH - titleH - footerH - MIN_GAP * 2;

  if (vp.orientation === 'portrait') {
    switch (region) {
      case 'title':
        return { x: SAFE_MARGIN, y: SAFE_MARGIN, w: usableW, h: titleH };
      case 'footer':
        return { x: SAFE_MARGIN, y: vp.height - SAFE_MARGIN - footerH, w: usableW, h: footerH };
      case 'top':
      case 'left':
        return { x: SAFE_MARGIN, y: bodyTop, w: usableW, h: bodyH * 0.48 };
      case 'bottom':
      case 'right':
        return { x: SAFE_MARGIN, y: bodyTop + bodyH * 0.52, w: usableW, h: bodyH * 0.48 };
      case 'center':
      default:
        return { x: SAFE_MARGIN, y: bodyTop, w: usableW, h: bodyH };
    }
  }

  switch (region) {
    case 'title':
      return { x: SAFE_MARGIN, y: SAFE_MARGIN, w: usableW, h: titleH };
    case 'footer':
      return { x: SAFE_MARGIN, y: vp.height - SAFE_MARGIN - footerH, w: usableW, h: footerH };
    case 'left':
      return { x: SAFE_MARGIN, y: bodyTop, w: usableW * 0.485, h: bodyH };
    case 'right':
      return { x: SAFE_MARGIN + usableW * 0.505, y: bodyTop, w: usableW * 0.495, h: bodyH };
    case 'top':
      return { x: SAFE_MARGIN, y: bodyTop, w: usableW, h: bodyH * 0.47 };
    case 'bottom':
      return { x: SAFE_MARGIN, y: bodyTop + bodyH * 0.51, w: usableW, h: bodyH * 0.49 };
    case 'center':
    default:
      return { x: SAFE_MARGIN + 12, y: bodyTop, w: usableW - 24, h: bodyH };
  }
}

function estimateDesiredSize(el: VisualElement, regionBox: Box): { w: number; h: number; fontSize: number } {
  if (el.kind === 'handwriting') {
    const textLen = el.props.text.trim().length;
    if (el.region === 'title' || el.props.size === 'title') {
      const fittedSize = textLen <= 26 ? 25 : textLen <= 38 ? 21 : textLen <= 54 ? 18 : 15;
      return {
        w: regionBox.w,
        h: regionBox.h,
        fontSize: fittedSize,
      };
    }
    if (el.region === 'footer' || el.props.size === 'label') {
      const fittedLabelSize = textLen <= 48 ? 14.5 : textLen <= 70 ? 13 : 11.5;
      return {
        w: regionBox.w,
        h: regionBox.h,
        fontSize: fittedLabelSize,
      };
    }

    const baseSize = el.props.size === 'heading' ? 20 : 16;
    const avgCharW = baseSize * 0.58;
    const maxLineW = Math.max(180, regionBox.w - 24);
    const charsPerLine = Math.max(14, Math.floor(maxLineW / avgCharW));
    const lines = Math.max(1, Math.ceil(textLen / charsPerLine));
    const estW =
      el.props.align === 'center'
        ? regionBox.w
        : Math.min(regionBox.w, Math.max(200, textLen * avgCharW + 32));
    const estH = Math.min(regionBox.h, Math.max(48, lines * (baseSize * 1.45) + 22));
    return { w: estW, h: estH, fontSize: baseSize };
  }

  if (el.kind === 'arrow') {
    return { w: 40, h: 40, fontSize: 15 };
  }

  if (el.kind === 'shape') {
    return {
      w: Math.min(regionBox.w, 240),
      h: Math.min(regionBox.h, 170),
      fontSize: 16,
    };
  }

  // Rich components occupy the majority of their assigned region
  return {
    w: regionBox.w,
    h: Math.min(regionBox.h, el.kind === 'table' ? Math.max(220, el.props.rows.length * 46 + 96) : regionBox.h),
    fontSize: 16,
  };
}

export function boxesOverlap(a: Box, b: Box, pad = 6): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

export function solveSceneLayout(scene: Scene, vp: ViewportSpec = LANDSCAPE_STAGE): LayoutResult {
  const placed: SolvedElement[] = [];
  const byId = new Map<string, SolvedElement>();
  let hadCollisions = false;
  let overflowed = false;

  // Order: title first, then anchored/region elements, arrows last
  const ordered = [...scene.elements].sort((a, b) => {
    if (a.region === 'title' && b.region !== 'title') return -1;
    if (b.region === 'title' && a.region !== 'title') return 1;
    if (a.kind === 'arrow' && b.kind !== 'arrow') return 1;
    if (b.kind === 'arrow' && a.kind !== 'arrow') return -1;
    return 0;
  });

  // Group non-arrow elements by region to subdivide when multiple elements share a region
  const regionCounts = new Map<Region, number>();
  for (const el of ordered) {
    if (el.kind === 'arrow') continue;
    regionCounts.set(el.region, (regionCounts.get(el.region) ?? 0) + 1);
  }
  const regionIndex = new Map<Region, number>();

  for (const el of ordered) {
    const rBox = getRegionBox(el.region, vp);

    if (el.kind === 'arrow') {
      const from = byId.get(el.props.fromId);
      const to = byId.get(el.props.toId);
      const box: Box =
        from && to
          ? {
              x: Math.min(from.box.x + from.box.w / 2, to.box.x + to.box.w / 2),
              y: Math.min(from.box.y + from.box.h / 2, to.box.y + to.box.h / 2),
              w: Math.max(24, Math.abs(from.box.x - to.box.x)),
              h: Math.max(24, Math.abs(from.box.y - to.box.y)),
            }
          : { x: rBox.x, y: rBox.y, w: 60, h: 40 };
      const solvedEl: SolvedElement = { element: el, box, fontSize: 15, scale: 1 };
      placed.push(solvedEl);
      byId.set(el.id, solvedEl);
      continue;
    }

    const totalInRegion = regionCounts.get(el.region) ?? 1;
    const idxInRegion = regionIndex.get(el.region) ?? 0;
    regionIndex.set(el.region, idxInRegion + 1);

    const slotHeight = (rBox.h - MIN_GAP * (totalInRegion - 1)) / totalInRegion;
    const slotBox: Box = {
      x: rBox.x,
      y: rBox.y + idxInRegion * (slotHeight + MIN_GAP),
      w: rBox.w,
      h: Math.max(44, slotHeight),
    };

    const desired = estimateDesiredSize(el, slotBox);
    let candidate: Box = {
      x:
        el.kind === 'handwriting' && el.props.align === 'center'
          ? slotBox.x + Math.max(0, (slotBox.w - desired.w) / 2)
          : slotBox.x,
      y: slotBox.y + Math.max(0, (slotBox.h - desired.h) / 2),
      w: Math.min(slotBox.w, desired.w),
      h: Math.min(slotBox.h, desired.h),
    };

    // Apply relational nudge if target already placed
    if (el.relation?.below && byId.has(el.relation.below)) {
      const ref = byId.get(el.relation.below)!;
      candidate.y = Math.max(candidate.y, ref.box.y + ref.box.h + MIN_GAP);
    }
    if (el.relation?.rightOf && byId.has(el.relation.rightOf)) {
      const ref = byId.get(el.relation.rightOf)!;
      candidate.x = Math.max(candidate.x, ref.box.x + ref.box.w + MIN_GAP);
    }

    // Collision detection & resolution against already placed non-arrow elements
    let scale = 1;
    let fontSize = desired.fontSize;
    for (let attempt = 0; attempt < 8; attempt++) {
      const collider = placed.find(
        (p) => p.element.kind !== 'arrow' && boxesOverlap(candidate, p.box, 6)
      );
      if (!collider) break;
      hadCollisions = true;

      // Try shifting down within safe bounds
      const shiftedY = collider.box.y + collider.box.h + MIN_GAP;
      if (shiftedY + candidate.h <= vp.height - SAFE_MARGIN) {
        candidate.y = shiftedY;
      } else {
        // Shrink proportionally if vertical room is tight
        scale = Math.max(0.74, scale * 0.88);
        fontSize = Math.max(13, Math.round(fontSize * 0.9));
        candidate.w = Math.round(candidate.w * 0.9);
        candidate.h = Math.round(candidate.h * 0.88);
        candidate.y = Math.min(candidate.y, vp.height - SAFE_MARGIN - candidate.h);
      }
    }

    // Final stage boundary clamp
    if (candidate.x + candidate.w > vp.width - SAFE_MARGIN) {
      candidate.w = Math.max(120, vp.width - SAFE_MARGIN - candidate.x);
    }
    if (candidate.y + candidate.h > vp.height - SAFE_MARGIN) {
      overflowed = true;
      candidate.h = Math.max(40, vp.height - SAFE_MARGIN - candidate.y);
    }

    // Verify no overlap remains after clamping
    const stillColliding = placed.some(
      (p) => p.element.kind !== 'arrow' && boxesOverlap(candidate, p.box, 2)
    );
    if (stillColliding) {
      overflowed = true;
    }

    const solvedEl: SolvedElement = {
      element: el,
      box: candidate,
      fontSize,
      scale,
    };
    placed.push(solvedEl);
    byId.set(el.id, solvedEl);
  }

  return {
    stageWidth: vp.width,
    stageHeight: vp.height,
    solved: placed,
    hadCollisions,
    overflowed,
  };
}

/**
 * Splits an overcrowded scene into two clean scenes so elements never overlap or clip.
 */
export function splitOverflowingScene(scene: Scene, vp: ViewportSpec = LANDSCAPE_STAGE): Scene[] {
  const layout = solveSceneLayout(scene, vp);
  if (!layout.overflowed && scene.elements.length <= 6) {
    return [scene];
  }

  const titleEl = scene.elements.find((e) => e.region === 'title');
  const bodyEls = scene.elements.filter((e) => e.region !== 'title');
  if (bodyEls.length <= 1) return [scene];

  const mid = Math.ceil(bodyEls.length / 2);
  const firstEls = [...(titleEl ? [titleEl] : []), ...bodyEls.slice(0, mid)];
  const secondEls = [
    ...(titleEl ? [{ ...titleEl, id: `${titleEl.id}-cont` }] : []),
    ...bodyEls.slice(mid),
  ];

  const segMid = Math.max(1, Math.ceil(scene.narrationSegments.length / 2));
  const seg1 = scene.narrationSegments.slice(0, segMid);
  const seg2 = scene.narrationSegments.slice(segMid);
  const safeSeg2 = seg2.length > 0 ? seg2 : [scene.narrationSegments[scene.narrationSegments.length - 1]];

  const firstIds = new Set(firstEls.map((e) => e.id));
  const cues1 = scene.cues.filter((c) => firstIds.has(c.targetElementId));
  const cues2 = scene.cues.filter((c) => !firstIds.has(c.targetElementId));

  return [
    {
      ...scene,
      id: `${scene.id}-a`,
      narrationSegments: seg1,
      elements: firstEls,
      cues: cues1.length > 0 ? cues1 : [{ id: `${scene.id}-ca`, at: { segmentId: seg1[0].id, wordIndex: 'start' }, do: 'draw', targetElementId: firstEls[0].id }],
      checkpoint: undefined,
    },
    {
      ...scene,
      id: `${scene.id}-b`,
      transition: 'page_turn',
      narrationSegments: safeSeg2,
      elements: secondEls,
      cues: cues2.length > 0 ? cues2 : [{ id: `${scene.id}-cb`, at: { segmentId: safeSeg2[0].id, wordIndex: 'start' }, do: 'draw', targetElementId: secondEls[0].id }],
    },
  ];
}
