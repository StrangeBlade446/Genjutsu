import type { CSSProperties } from 'react';
import { ARC_CENTER, HERO_ARC_STATS, computeArcSpec } from '../utils/heroMath';

const COMPUTED_ARCS = HERO_ARC_STATS.map((item) => computeArcSpec(item, ARC_CENTER));

export function StatsArc() {
  return (
    <div
      className="hidden sm:block absolute inset-y-0 right-0 pointer-events-none z-50"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 380 700"
        preserveAspectRatio="xMaxYMid meet"
        className="h-full w-auto"
      >
        <defs>
          {COMPUTED_ARCS.map((arc, i) => (
            <linearGradient
              key={`grad-${arc.radius}`}
              id={`arc-gradient-${i}`}
              gradientUnits="userSpaceOnUse"
              x1={arc.start.x}
              y1={arc.start.y}
              x2={arc.end.x}
              y2={arc.end.y}
            >
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="22%" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="55%" stopColor="#ffffff" stopOpacity="0.5" />
              <stop offset="85%" stopColor="#ffffff" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>

        {COMPUTED_ARCS.map((arc, i) => {
          const lineDelay = 0.4 + i * 0.22;
          const markDelay = lineDelay + 0.9;
          const ringDelay = markDelay + 0.3;
          const numberDelay = markDelay + 0.15;
          const labelDelay = numberDelay + 0.3;

          return (
            <g key={arc.radius}>
              <path
                d={arc.path}
                fill="none"
                stroke={`url(#arc-gradient-${i})`}
                strokeWidth={1.1}
                className="arc-line"
                style={
                  {
                    '--len': `${arc.length}`,
                    '--line-delay': `${lineDelay.toFixed(2)}s`,
                  } as CSSProperties
                }
              />

              <circle
                cx={arc.dot.x}
                cy={arc.dot.y}
                r={7}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.35}
                strokeWidth={1.1}
                className="arc-ring"
                style={
                  {
                    '--ring-delay': `${ringDelay.toFixed(2)}s`,
                  } as CSSProperties
                }
              />

              <circle
                cx={arc.dot.x}
                cy={arc.dot.y}
                r={3.4}
                fill="#ffffff"
                className="arc-dot"
                style={
                  {
                    '--mark-delay': `${markDelay.toFixed(2)}s`,
                  } as CSSProperties
                }
              />

              <text
                x={arc.dot.x + 16}
                y={arc.dot.y + 4}
                fill="#ffffff"
                fontSize="32"
                fontWeight="400"
                className="arc-text"
                style={
                  {
                    '--text-delay': `${numberDelay.toFixed(2)}s`,
                  } as CSSProperties
                }
              >
                {arc.valueNumber}
                <tspan
                  fontSize="19"
                  dy="-10"
                  style={{ letterSpacing: '-1px' }}
                >
                  {arc.valueSuffix}
                </tspan>
              </text>

              <text
                x={arc.dot.x + 18}
                y={arc.dot.y + 22}
                fill="rgba(255, 255, 255, 0.8)"
                fontSize="8.5"
                fontWeight="600"
                letterSpacing="2px"
                className="arc-text"
                style={
                  {
                    '--text-delay': `${labelDelay.toFixed(2)}s`,
                  } as CSSProperties
                }
              >
                {arc.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
