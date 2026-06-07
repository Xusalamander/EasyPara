import { compositeColorAt } from './spiral';
import type { CompositionConfig, GenerationResult } from './types';

export interface MeshTriangle {
  v: [number, number, number];
  colorHex: string;
}

export interface SolidMesh {
  vertices: { x: number; y: number; z: number }[];
  triangles: MeshTriangle[];
}

const RING_SEGMENTS = 16;

/**
 * Build a solid tube around the centerline at the filament's outer radius, banded
 * with the axial blended color of the fibers — i.e. the printable 1.75mm rope.
 */
export function buildFilamentMesh(config: CompositionConfig, result: GenerationResult): SolidMesh {
  const { centerline, filamentRadiusMm } = result;
  const vertices: { x: number; y: number; z: number }[] = [];
  const ringStarts: number[] = [];
  const ringColors: string[] = [];

  for (const p of centerline) {
    ringStarts.push(vertices.length);
    ringColors.push(compositeColorAt(config.fibers, p.s));

    // local frame perpendicular to the tangent (mirrors spiral.ts::frameAt, inlined to avoid a circular import)
    const upZ = Math.abs(p.tz) < 0.9 ? 1 : 0;
    const upX = Math.abs(p.tz) < 0.9 ? 0 : 1;
    let nx = p.ty * upZ - p.tz * 0;
    let ny = p.tz * upX - p.tx * upZ;
    let nz = p.tx * 0 - p.ty * upX;
    const nlen = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    nx /= nlen;
    ny /= nlen;
    nz /= nlen;
    const bx = p.ty * nz - p.tz * ny;
    const by = p.tz * nx - p.tx * nz;
    const bz = p.tx * ny - p.ty * nx;

    for (let k = 0; k < RING_SEGMENTS; k++) {
      const angle = (k / RING_SEGMENTS) * Math.PI * 2;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      vertices.push({
        x: p.x + filamentRadiusMm * (cosA * nx + sinA * bx),
        y: p.y + filamentRadiusMm * (cosA * ny + sinA * by),
        z: p.z + filamentRadiusMm * (cosA * nz + sinA * bz),
      });
    }
  }

  const triangles: MeshTriangle[] = [];

  for (let ring = 0; ring < ringStarts.length - 1; ring++) {
    const a0 = ringStarts[ring];
    const a1 = ringStarts[ring + 1];
    const color = ringColors[ring];

    for (let k = 0; k < RING_SEGMENTS; k++) {
      const k2 = (k + 1) % RING_SEGMENTS;
      const v00 = a0 + k;
      const v01 = a0 + k2;
      const v10 = a1 + k;
      const v11 = a1 + k2;
      triangles.push({ v: [v00, v10, v11], colorHex: color });
      triangles.push({ v: [v00, v11, v01], colorHex: color });
    }
  }

  // cap the two open ends with simple triangle fans so the solid is watertight
  const capRing = (ringIndex: number, flip: boolean, color: string) => {
    const start = ringStarts[ringIndex];
    for (let k = 1; k < RING_SEGMENTS - 1; k++) {
      const tri: [number, number, number] = flip
        ? [start, start + k + 1, start + k]
        : [start, start + k, start + k + 1];
      triangles.push({ v: tri, colorHex: color });
    }
  };
  if (ringStarts.length > 1) {
    capRing(0, true, ringColors[0]);
    capRing(ringStarts.length - 1, false, ringColors[ringColors.length - 1]);
  }

  return { vertices, triangles };
}
