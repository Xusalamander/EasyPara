import type {
  CollisionWarning,
  ColorStop,
  ComboMode,
  GenerationResult,
  PathPoint,
  ScatterDot,
  SpiralConfig,
  StrandConfig,
  StrandResult,
} from './types';

const THETA_STEP = 0.05; // radians, resolution of the spiral sampling

function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace('#', '');
  const n = parseInt(m.length === 3 ? m.split('').map((c) => c + c).join('') : m, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(c1: string, c2: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(c1);
  const [r2, g2, b2] = hexToRgb(c2);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `rgb(${r}, ${g}, ${b})`;
}

/** Resolve the color at a given arc-length position by cycling through the color stops. */
function colorAt(stops: ColorStop[], s: number, mode: ComboMode): string {
  if (stops.length === 0) return '#888888';
  const cycleLength = stops.reduce((sum, st) => sum + Math.max(st.lengthMm, 0.01), 0);
  let pos = s % cycleLength;

  for (let i = 0; i < stops.length; i++) {
    const len = Math.max(stops[i].lengthMm, 0.01);
    if (pos < len) {
      if (mode === 'gradient') {
        const next = stops[(i + 1) % stops.length];
        return lerpColor(stops[i].color, next.color, pos / len);
      }
      return stops[i].color;
    }
    pos -= len;
  }
  return stops[stops.length - 1].color;
}

interface BuiltPath {
  path: PathPoint[];
}

function buildPath(
  spiral: SpiralConfig,
  strand: StrandConfig,
  strandIndex: number,
  totalStrands: number,
): BuiltPath {
  const { a, b, totalTurns, layerHeightMm } = spiral;
  const thetaMax = totalTurns * Math.PI * 2;
  const phaseOffset = totalStrands > 1 ? (strandIndex * (Math.PI * 2)) / totalStrands : 0;

  const path: PathPoint[] = [];
  let s = 0;
  let prevX: number | null = null;
  let prevY: number | null = null;
  let prevZ: number | null = null;

  for (let theta = 0; theta <= thetaMax; theta += THETA_STEP) {
    const baseR = a + b * theta;
    const angle = theta + phaseOffset;

    let r = baseR;
    if (strand.twist.enabled) {
      r += strand.twist.amplitudeMm * Math.sin(2 * Math.PI * strand.twist.freqPerMm * s);
    }

    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle);
    const z = layerHeightMm * (theta / (Math.PI * 2));

    if (prevX !== null && prevY !== null && prevZ !== null) {
      const dx = x - prevX;
      const dy = y - prevY;
      const dz = z - prevZ;
      s += Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    path.push({ x, y, z, s, color: colorAt(strand.colorStops, s, strand.comboMode) });
    prevX = x;
    prevY = y;
    prevZ = z;
  }

  return { path };
}

function buildScatter(strand: StrandConfig, path: PathPoint[]): ScatterDot[] {
  if (!strand.scatter.enabled || path.length < 2 || strand.scatter.shapes.length === 0) return [];

  const totalLength = path[path.length - 1].s;
  const dotCount = Math.round((totalLength / 100) * strand.scatter.density);
  const dots: ScatterDot[] = [];

  for (let i = 0; i < dotCount; i++) {
    const targetS = Math.random() * totalLength;
    // find nearest sample point (linear scan is fine at this resolution)
    let idx = 0;
    while (idx < path.length - 1 && path[idx].s < targetS) idx++;
    const p = path[idx];
    const prev = path[Math.max(0, idx - 1)];

    // perpendicular offset so dots scatter beside the path rather than on top of it
    const dx = p.x - prev.x;
    const dy = p.y - prev.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const offset = (Math.random() - 0.5) * strand.scatter.sizeMm * 6;

    const shape = strand.scatter.shapes[Math.floor(Math.random() * strand.scatter.shapes.length)];
    const color =
      strand.colorStops[Math.floor(Math.random() * strand.colorStops.length)]?.color ?? '#888888';

    dots.push({
      x: p.x + nx * offset,
      y: p.y + ny * offset,
      shape,
      sizeMm: strand.scatter.sizeMm,
      color,
    });
  }

  return dots;
}

/** Sample matching points (by index) across strands and flag any pair closer than the filament diameter. */
function detectCollisions(results: StrandResult[], filamentDiameterMm: number): CollisionWarning[] {
  const warnings: CollisionWarning[] = [];
  const sampleEvery = 4; // coarse sampling keeps this cheap for many strands/turns

  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const pa = results[i].path;
      const pb = results[j].path;
      const len = Math.min(pa.length, pb.length);
      let worst: CollisionWarning | null = null;

      for (let k = 0; k < len; k += sampleEvery) {
        const a = pa[k];
        const b = pb[k];
        const dist = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2);
        if (dist < filamentDiameterMm && (!worst || dist < worst.distanceMm)) {
          worst = {
            strandA: results[i].strand.label,
            strandB: results[j].strand.label,
            atArcLength: a.s,
            distanceMm: dist,
          };
        }
      }

      if (worst) warnings.push(worst);
    }
  }

  return warnings;
}

export function generateComposition(spiral: SpiralConfig, strands: StrandConfig[]): GenerationResult {
  const results: StrandResult[] = strands.map((strand, idx) => {
    const { path } = buildPath(spiral, strand, idx, strands.length);
    return { strand, path, scatter: buildScatter(strand, path) };
  });

  const collisions = detectCollisions(results, spiral.filamentDiameterMm);
  return { strands: results, collisions };
}

/** Suggested minimum radial gap (a) so coaxial strands don't overlap given their count and diameter. */
export function suggestMinRadius(strandCount: number, filamentDiameterMm: number): number {
  if (strandCount <= 1) return 0;
  // strands sit on a circle of radius `a`, each needs `diameter` clearance from neighbours
  return (filamentDiameterMm / 2) / Math.sin(Math.PI / strandCount);
}
