export interface Point {
  x: number;
  y: number;
}

export interface ArcInput {
  radius: number;
  startAngleDeg: number;
  endAngleDeg: number;
  dotAngleDeg: number;
  value: string;
  label: string;
}

export interface ComputedArc {
  radius: number;
  start: Point;
  end: Point;
  dot: Point;
  path: string;
  length: number;
  valueNumber: string;
  valueSuffix: string;
  label: string;
}

export const ARC_CENTER: Point = { x: -110, y: 300 };

export const HERO_ARC_STATS: ArcInput[] = [
  {
    radius: 330,
    startAngleDeg: -92,
    endAngleDeg: 16,
    dotAngleDeg: -46,
    value: '10+',
    label: 'YEARS REAL',
  },
  {
    radius: 395,
    startAngleDeg: -56,
    endAngleDeg: 60,
    dotAngleDeg: 2,
    value: '40+',
    label: 'USE FORMS',
  },
  {
    radius: 460,
    startAngleDeg: -14,
    endAngleDeg: 72,
    dotAngleDeg: 44,
    value: '95%',
    label: 'REPEAT MEMBERS',
  },
];

export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function polarToCartesian(center: Point, radius: number, angleDeg: number): Point {
  const rad = degToRad(angleDeg);
  return {
    x: Number((center.x + radius * Math.cos(rad)).toFixed(3)),
    y: Number((center.y + radius * Math.sin(rad)).toFixed(3)),
  };
}

export function splitStatValue(value: string): { numberPart: string; suffix: string } {
  const match = value.match(/^([0-9.,]+)(.*)$/);
  if (!match) {
    return { numberPart: value, suffix: '' };
  }
  return {
    numberPart: match[1],
    suffix: match[2],
  };
}

export function computeArcSpec(input: ArcInput, center: Point = ARC_CENTER): ComputedArc {
  const start = polarToCartesian(center, input.radius, input.startAngleDeg);
  const end = polarToCartesian(center, input.radius, input.endAngleDeg);
  const dot = polarToCartesian(center, input.radius, input.dotAngleDeg);
  const deltaDeg = Math.abs(input.endAngleDeg - input.startAngleDeg);
  const largeArcFlag = deltaDeg > 180 ? 1 : 0;
  const sweepFlag = input.endAngleDeg >= input.startAngleDeg ? 1 : 0;
  const length = Number((input.radius * degToRad(deltaDeg)).toFixed(3));
  const { numberPart, suffix } = splitStatValue(input.value);

  return {
    radius: input.radius,
    start,
    end,
    dot,
    path: `M ${start.x} ${start.y} A ${input.radius} ${input.radius} 0 ${largeArcFlag} ${sweepFlag} ${end.x} ${end.y}`,
    length,
    valueNumber: numberPart,
    valueSuffix: suffix,
    label: input.label,
  };
}

export function computeGridParallaxTarget(
  clientPos: number,
  viewportSize: number,
  amplitude = 16
): number {
  if (viewportSize <= 0) return 0;
  const normalized = Math.min(1, Math.max(0, clientPos / viewportSize));
  return (normalized - 0.5) * amplitude;
}

export function lerp(current: number, target: number, factor: number): number {
  return current + (target - current) * factor;
}
