'use client';

/**
 * Reusable 6-Axis Hexagonal Skill DNA Radar Chart (Matches Approved Passport & Profile References).
 */

import React from 'react';
import type { SkillDnaAxis } from '@/lib/passport/passport2Model';

interface SkillDnaRadarProps {
  axes: SkillDnaAxis[];
  size?: number;
}

export const SkillDnaRadar: React.FC<SkillDnaRadarProps> = ({ axes, size = 230 }) => {
  const cx = 140;
  const cy = 118;
  const maxR = 66;
  const count = Math.max(6, axes.length);

  const pointAt = (index: number, radius: number) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / count;
    return {
      x: cx + Math.cos(angle) * radius,
      y: cy + Math.sin(angle) * radius,
    };
  };

  const ringPolygons = [0.33, 0.66, 1.0].map((ratio) =>
    Array.from({ length: count })
      .map((_, i) => {
        const p = pointAt(i, maxR * ratio);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ')
  );

  const dataPoints = axes.slice(0, 6).map((a, i) => {
    // Keep tiny visible polygon center even at 0% so the radar feels alive while honestly labeling 0%
    const r = Math.max(6, (Math.max(0, Math.min(100, a.value)) / 100) * maxR);
    return pointAt(i, r);
  });

  const dataPolygon = dataPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  return (
    <svg
      viewBox="0 0 280 236"
      style={{ maxHeight: size }}
      className="w-full h-auto mx-auto select-none"
      role="img"
      aria-label={`Skill DNA radar chart: ${axes.map((a) => `${a.axis} ${a.value}%`).join(', ')}`}
    >
      {/* Concentric Hexagonal Grid */}
      {ringPolygons.map((pts, idx) => (
        <polygon
          key={idx}
          points={pts}
          fill={idx === 2 ? '#F6F4EC' : 'none'}
          stroke="#D7D2C3"
          strokeWidth="1"
        />
      ))}

      {/* Axis Spokes */}
      {axes.slice(0, 6).map((a, i) => {
        const end = pointAt(i, maxR);
        return (
          <line
            key={a.axis}
            x1={cx}
            y1={cy}
            x2={end.x}
            y2={end.y}
            stroke="#D7D2C3"
            strokeWidth="1"
          />
        );
      })}

      {/* Filled Forest-Green Skill DNA Polygon */}
      <polygon
        points={dataPolygon}
        fill="#14543D"
        fillOpacity="0.24"
        stroke="#14543D"
        strokeWidth="2.2"
      />

      {/* Vertex Dots */}
      {dataPoints.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="3.4" fill="#14543D" stroke="#FFFFFF" strokeWidth="1.2" />
      ))}

      {/* Center XPEDITION Emblem */}
      <circle cx={cx} cy={cy} r="10.5" fill="#14543D" stroke="#FFFFFF" strokeWidth="1.5" />
      <text x={cx} y={cy + 3.5} textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="800" fontFamily="sans-serif">
        X
      </text>

      {/* Axis Labels + Percentages */}
      {axes.slice(0, 6).map((a, i) => {
        const labelPos = pointAt(i, maxR + 25);
        const anchor =
          Math.abs(labelPos.x - cx) < 10 ? 'middle' : labelPos.x > cx ? 'start' : 'end';
        const dx = anchor === 'start' ? -4 : anchor === 'end' ? 4 : 0;
        const dy = i === 0 ? -4 : i === 3 ? 8 : 0;
        return (
          <g key={a.axis}>
            <text
              x={labelPos.x + dx}
              y={labelPos.y + dy}
              textAnchor={anchor}
              fill="#142033"
              fontSize="10"
              fontWeight="700"
              fontFamily="sans-serif"
            >
              {a.axis}
            </text>
            <text
              x={labelPos.x + dx}
              y={labelPos.y + dy + 12}
              textAnchor={anchor}
              fill="#14543D"
              fontSize="10"
              fontWeight="800"
              fontFamily="sans-serif"
            >
              {a.value}%
            </text>
          </g>
        );
      })}
    </svg>
  );
};
