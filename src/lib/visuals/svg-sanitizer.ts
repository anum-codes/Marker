const CANONICAL_SVG_TAGS: Record<string, string> = {
  lineargradient: 'linearGradient',
  radialgradient: 'radialGradient',
  clippath: 'clipPath',
  animatetransform: 'animateTransform',
  animatemotion: 'animateMotion',
};

const CANONICAL_SVG_ATTRS: Record<string, string> = {
  viewbox: 'viewBox',
  gradientunits: 'gradientUnits',
  gradienttransform: 'gradientTransform',
  spreadmethod: 'spreadMethod',
  markerwidth: 'markerWidth',
  markerheight: 'markerHeight',
  refx: 'refX',
  refy: 'refY',
  pathlength: 'pathLength',
  attributename: 'attributeName',
  repeatcount: 'repeatCount',
  keytimes: 'keyTimes',
  calcmode: 'calcMode',
};

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'marker',
  'clippath',
  'pattern',
  'animate',
  'animatetransform',
  'animatemotion',
]);

const ALLOWED_ATTRS = new Set([
  'id',
  'class',
  'data-part',
  'viewbox',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'points',
  'fill',
  'fill-opacity',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-opacity',
  'opacity',
  'transform',
  'text-anchor',
  'dominant-baseline',
  'letter-spacing',
  'font-size',
  'font-weight',
  'font-family',
  'offset',
  'stop-color',
  'stop-opacity',
  'gradientunits',
  'gradienttransform',
  'spreadmethod',
  'marker-start',
  'marker-end',
  'markerwidth',
  'markerheight',
  'refx',
  'refy',
  'orient',
  'pathlength',
  'clip-path',
  'attributename',
  'from',
  'to',
  'values',
  'dur',
  'begin',
  'repeatcount',
  'keytimes',
  'calcmode',
  'type',
  'path',
  'xmlns',
]);

export interface SanitizedSvgResult {
  safeMarkup: string;
  partIds: string[];
  rejectedReasons: string[];
}

/**
 * Strict allow-list SVG sanitizer for generated vector fallback illustrations.
 * Strips scripts, event handlers, foreignObject, external hrefs, and unsafe CSS.
 */
export function sanitizeVectorSvg(rawMarkup: string): SanitizedSvgResult {
  const rejectedReasons: string[] = [];
  let cleaned = rawMarkup.trim();

  // Strip dangerous block elements first
  const dangerousBlocks = [
    /<script[\s\S]*?<\/script>/gi,
    /<foreignObject[\s\S]*?<\/foreignObject>/gi,
    /<iframe[\s\S]*?<\/iframe>/gi,
    /<object[\s\S]*?<\/object>/gi,
    /<embed[\s\S]*?>/gi,
    /<style[\s\S]*?<\/style>/gi,
  ];
  for (const rx of dangerousBlocks) {
    if (rx.test(cleaned)) {
      rejectedReasons.push(`Stripped disallowed block: ${rx.source}`);
      cleaned = cleaned.replace(rx, '');
    }
  }

  // Strip event handlers (onload=, onclick=, etc.) and javascript:/data: URIs
  cleaned = cleaned.replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, () => {
    rejectedReasons.push('Stripped inline event handler');
    return '';
  });
  cleaned = cleaned.replace(/(javascript:|data:text\/html)/gi, () => {
    rejectedReasons.push('Stripped unsafe URI scheme');
    return '';
  });

  const partIds = new Set<string>();

  // Filter tags and attributes token-by-token
  cleaned = cleaned.replace(/<\/?([a-zA-Z0-9:-]+)([^>]*)>/g, (full, tagName: string, attrs: string) => {
    const lowerTag = tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(lowerTag)) {
      rejectedReasons.push(`Removed tag <${lowerTag}>`);
      return '';
    }
    const outTag = CANONICAL_SVG_TAGS[lowerTag] ?? lowerTag;
    if (full.startsWith('</')) {
      return `</${outTag}>`;
    }

    const selfClosing = attrs.trim().endsWith('/');
    const safeAttrs: string[] = [];
    const attrRx = /([a-zA-Z0-9:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let m: RegExpExecArray | null;
    while ((m = attrRx.exec(attrs)) !== null) {
      const attrName = m[1].toLowerCase();
      const attrVal = m[2] ?? m[3] ?? '';
      if (!ALLOWED_ATTRS.has(attrName)) {
        rejectedReasons.push(`Removed attribute ${attrName}`);
        continue;
      }
      if (/url\s*\(\s*https?:/i.test(attrVal)) {
        rejectedReasons.push(`Blocked external url() in ${attrName}`);
        continue;
      }
      if (attrName === 'id' || attrName === 'data-part') {
        if (/^[a-zA-Z0-9_-]{1,64}$/.test(attrVal)) {
          partIds.add(attrVal);
        }
      }
      const escapedVal = attrVal.replace(/"/g, '&quot;');
      const outAttr = CANONICAL_SVG_ATTRS[attrName] ?? attrName;
      safeAttrs.push(`${outAttr}="${escapedVal}"`);
    }

    const attrStr = safeAttrs.length > 0 ? ' ' + safeAttrs.join(' ') : '';
    return `<${outTag}${attrStr}${selfClosing ? ' /' : ''}>`;
  });

  if (!/<svg[\s>]/i.test(cleaned)) {
    cleaned = `<svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg">${cleaned}</svg>`;
  }

  return {
    safeMarkup: cleaned,
    partIds: Array.from(partIds),
    rejectedReasons,
  };
}
