import React from 'react';
import { VisualElement } from '../../lib/lesson-schema/schema.ts';

type GeoMapProps = {
  element: Extract<VisualElement, { kind: 'map' }>;
  progress: number;
};

function projectLatLon(lat: number, lon: number, width: number, height: number): [number, number] {
  const x = ((lon + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

export const GeoMapView: React.FC<GeoMapProps> = ({ element, progress }) => {
  const w = 440;
  const h = 230;
  const markersById = new Map(
    element.props.markers.map((m) => {
      const [px, py] = projectLatLon(m.lat, m.lon, w, h);
      return [m.id, { ...m, px, py }];
    })
  );

  return (
    <div
      className="w-full h-full flex flex-col p-3 rounded-xl border border-[#E2DDD3] dark:border-[#2C363F] bg-white dark:bg-[#1C2329]"
      style={{ opacity: Math.min(1, progress * 1.4) }}
    >
      <div className="text-xs font-semibold text-[#1A1916] dark:text-[#F3F5F7] mb-1.5">
        {element.props.title}
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full flex-1 rounded-lg bg-[#E0F2FE]/45 dark:bg-[#0F172A] border border-[#E2DDD3] dark:border-[#2C363F]"
      >
        {/* Graticule grid */}
        {[-60, -30, 0, 30, 60].map((lat) => {
          const [, y] = projectLatLon(lat, 0, w, h);
          return (
            <line
              key={lat}
              x1={0}
              y1={y}
              x2={w}
              y2={y}
              stroke="currentColor"
              strokeOpacity={lat === 0 ? 0.28 : 0.1}
              strokeDasharray={lat === 0 ? '4 3' : undefined}
            />
          );
        })}

        {/* Simplified natural continental silhouettes */}
        <g fill="#D6D3C9" className="dark:fill-[#2C363F]" stroke="currentColor" strokeOpacity="0.18">
          <path d="M52,44 L118,38 L138,76 L104,102 L72,94 Z" />
          <path d="M108,118 L142,126 L132,188 L106,178 Z" />
          <path d="M196,42 L248,38 L254,68 L206,72 Z" />
          <path d="M202,78 L256,82 L262,148 L228,166 L204,126 Z" />
          <path d="M254,42 L372,44 L362,108 L294,114 L256,86 Z" />
          <path d="M332,144 L378,146 L372,182 L334,176 Z" />
        </g>

        {/* Routes */}
        {element.props.routes?.map((r, i) => {
          const from = markersById.get(r.fromId);
          const to = markersById.get(r.toId);
          if (!from || !to) return null;
          const cx = (from.px + to.px) / 2;
          const cy = Math.min(from.py, to.py) - 24;
          return (
            <path
              key={i}
              d={`M ${from.px} ${from.py} Q ${cx} ${cy} ${to.px} ${to.py}`}
              fill="none"
              stroke="#C2410C"
              strokeWidth="2.2"
              strokeDasharray="5 3"
            />
          );
        })}

        {/* Markers */}
        {Array.from(markersById.values()).map((m) => (
          <g key={m.id}>
            <circle cx={m.px} cy={m.py} r="5" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="1.5" />
            <text
              x={m.px + 8}
              y={m.py + 3}
              fontSize="10"
              fontWeight="600"
              className="fill-[#1A1916] dark:fill-[#F3F5F7]"
            >
              {m.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};
