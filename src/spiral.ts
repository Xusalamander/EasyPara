import type {
  ColorStop,
  ComboMode,
  CompositionConfig,
  FiberConfig,
  FiberPoint,
  FiberResult,
  FitWarning,
  GenerationResult,
  PathPoint,
  SpeckleDot,
} from './types';

const THETA_STEP = 0.05; // radians, resolution of the spiral sampling

function hexToRgb(hex: string): [number, number, number] {
  const m = hex.replace('#', '');
  const n = parseInt(m.length === 3 ? m.split('').map((c) => c + c).join('') : m, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function lerpColor(c1: string, c2: string, t: number): string {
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

/** Build the Archimedean-spiral centerline that the rope travels along. */
function buildCenterline(spiral: CompositionConfig['spiral']): PathPoint[] {
  const { a, b, totalTurns, layerHeightMm } = spiral;
  const thetaMax = totalTurns * Math.PI * 2;

  const raw: { x: number; y: number; z: number; s: number }[] = [];
  let s = 0;
  let prev: { x: number; y: number; z: number } | null = null;

  for (let theta = 0; theta <= thetaMax; theta += THETA_STEP) {
    const r = a + b * theta;
    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta);
    const z = layerHeightMm * (theta / (Math.PI * 2));

    if (prev) {
      s += Math.sqrt((x - prev.x) ** 2 + (y - prev.y) ** 2 + (z - prev.z) ** 2);
    }
    raw.push({ x, y, z, s });
    prev = { x, y, z };
  }

  // tangents via central differences, with stable fallback at the endpoints
  return raw.map((p, i) => {
    const before = raw[Math.max(0, i - 1)];
    const after = raw[Math.min(raw.length - 1, i + 1)];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const dz = after.z - before.z;
    const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
    return { ...p, tx: dx / len, ty: dy / len, tz: dz / len };
  });
}

/** Build a stable normal/binormal pair perpendicular to the tangent, for orienting the cross-section. */
function frameAt(p: PathPoint): { nx: number; ny: number; nz: number; bx: number; by: number; bz: number } {
  // pick "up" as whichever world axis is least aligned with the tangent
  const upX = Math.abs(p.tz) < 0.9 ? 0 : 1;
  const upY = Math.abs(p.tz) < 0.9 ? 0 : 0;
  const upZ = Math.abs(p.tz) < 0.9 ? 1 : 0;

  // normal = tangent x up
  let nx = p.ty * upZ - p.tz * upY;
  let ny = p.tz * upX - p.tx * upZ;
  let nz = p.tx * upY - p.ty * upX;
  const nlen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
  nx /= nlen;
  ny /= nlen;
  nz /= nlen;

  // binormal = tangent x normal
  const bx = p.ty * nz - p.tz * ny;
  const by = p.tz * nx - p.tx * nz;
  const bz = p.tx * ny - p.ty * nx;

  return { nx, ny, nz, bx, by, bz };
}

interface BuildOptions {
  centerline: PathPoint[];
  fiberCount: number;
  filamentRadiusMm: number;
  twist: CompositionConfig['filament']['twist'];
}

/** Radius of each fiber's own cross-section so that `count` of them pack inside the rope. */
export function fiberRadius(filamentRadiusMm: number, count: number): number {
  if (count <= 1) return filamentRadiusMm;
  // fibers sit on a circle of radius (filamentRadius - fiberRadius); their own radius
  // must also be small enough that neighbours on that circle don't overlap
  const orbitFactor = Math.sin(Math.PI / count);
  return filamentRadiusMm / (1 + 1 / orbitFactor);
}

function buildFiberPath(fiber: FiberConfig, index: number, opts: BuildOptions): FiberResult {
  const { centerline, fiberCount, filamentRadiusMm, twist } = opts;
  const fRadius = fiberRadius(filamentRadiusMm, fiberCount);
  const orbitRadius = filamentRadiusMm - fRadius;
  const phaseOffset = (index * Math.PI * 2) / fiberCount;
  const freq = twist.enabled ? twist.freqPerMm : 0;

  const path: FiberPoint[] = centerline.map((p) => {
    const { nx, ny, nz, bx, by, bz } = frameAt(p);
    const angle = phaseOffset + 2 * Math.PI * freq * p.s;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    return {
      x: p.x + orbitRadius * (cosA * nx + sinA * bx),
      y: p.y + orbitRadius * (cosA * ny + sinA * by),
      z: p.z + orbitRadius * (cosA * nz + sinA * bz),
      s: p.s,
      tx: p.tx,
      ty: p.ty,
      tz: p.tz,
      color: colorAt(fiber.colorStops, p.s, fiber.comboMode),
    };
  });

  return { fiber, path, fiberRadiusMm: fRadius };
}

function buildSpeckles(
  scatter: CompositionConfig['scatter'],
  totalLength: number,
  filamentRadiusMm: number,
): SpeckleDot[] {
  if (!scatter.enabled || scatter.shapes.length === 0 || scatter.colors.length === 0) return [];

  const count = Math.round((totalLength / 100) * scatter.density);
  const dots: SpeckleDot[] = [];
  const maxRadius = Math.max(filamentRadiusMm - scatter.sizeMm / 2, 0.05);

  for (let i = 0; i < count; i++) {
    dots.push({
      // sqrt keeps the distribution uniform across the disc area, not biased to the centre
      radiusMm: Math.sqrt(Math.random()) * maxRadius,
      angleRad: Math.random() * Math.PI * 2,
      s: Math.random() * totalLength,
      shape: scatter.shapes[Math.floor(Math.random() * scatter.shapes.length)],
      sizeMm: scatter.sizeMm,
      color: scatter.colors[Math.floor(Math.random() * scatter.colors.length)],
    });
  }

  return dots;
}

function checkFit(filamentRadiusMm: number, fiberCount: number, scatterSizeMm: number): FitWarning[] {
  const warnings: FitWarning[] = [];
  const fRadius = fiberRadius(filamentRadiusMm, fiberCount);

  if (fRadius <= 0.01) {
    warnings.push({
      message: `耗材直径过小，无法容纳 ${fiberCount} 根纤维而不发生重叠，请增大直径或减少颜色数`,
    });
  }
  if (scatterSizeMm > filamentRadiusMm) {
    warnings.push({ message: '杂点尺寸大于耗材半径，将被自动收缩到截面内部' });
  }
  return warnings;
}

export function generateComposition(config: CompositionConfig): GenerationResult {
  const { spiral, filament, fibers, scatter } = config;
  const filamentRadiusMm = filament.diameterMm / 2;

  const centerline = buildCenterline(spiral);
  const totalLength = centerline.length ? centerline[centerline.length - 1].s : 0;

  const fiberResults = fibers.map((fiber, i) =>
    buildFiberPath(fiber, i, { centerline, fiberCount: fibers.length, filamentRadiusMm, twist: filament.twist }),
  );

  const speckles = buildSpeckles(scatter, totalLength, filamentRadiusMm);
  const warnings = checkFit(filamentRadiusMm, fibers.length, scatter.sizeMm);

  return { centerline, fibers: fiberResults, speckles, filamentRadiusMm, warnings };
}

/** Blended axial color of the rope at arc length `s` — used to color the exported solid model. */
export function compositeColorAt(fibers: FiberConfig[], s: number): string {
  if (fibers.length === 0) return '#888888';
  let r = 0;
  let g = 0;
  let b = 0;
  for (const fiber of fibers) {
    const c = colorAt(fiber.colorStops, s, fiber.comboMode);
    const [cr, cg, cb] = hexToRgb(c.startsWith('#') ? c : rgbStringToHex(c));
    r += cr;
    g += cg;
    b += cb;
  }
  r = Math.round(r / fibers.length);
  g = Math.round(g / fibers.length);
  b = Math.round(b / fibers.length);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function rgbStringToHex(rgb: string): string {
  const m = rgb.match(/\d+/g);
  if (!m) return '#888888';
  const [r, g, b] = m.map(Number);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
