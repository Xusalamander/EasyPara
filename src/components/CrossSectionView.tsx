import { useEffect, useRef } from 'react';
import type { GenerationResult } from '../types';

interface Props {
  result: GenerationResult;
  /** arc-length position along the centerline to slice through, mm */
  sliceAtMm: number;
  /** how close (in mm of arc length) a speckle must be to the slice to be shown */
  toleranceMm: number;
}

const PX_PER_MM = 90;

function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: 'circle' | 'square' | 'triangle',
  x: number,
  y: number,
  size: number,
) {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(x, y, size / 2, 0, Math.PI * 2);
  } else if (shape === 'square') {
    ctx.rect(x - size / 2, y - size / 2, size, size);
  } else {
    ctx.moveTo(x, y - size / 2);
    ctx.lineTo(x + size / 2, y + size / 2);
    ctx.lineTo(x - size / 2, y + size / 2);
    ctx.closePath();
  }
  ctx.fill();
}

function nearestIndexByArcLength(samples: { s: number }[], s: number): number {
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s < s) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export default function CrossSectionView({ result, sliceAtMm, toleranceMm }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvas;
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const toPx = (mm: number) => mm * PX_PER_MM;

    // outer filament boundary
    ctx.strokeStyle = '#555';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, toPx(result.filamentRadiusMm), 0, Math.PI * 2);
    ctx.stroke();

    if (result.centerline.length === 0) return;
    const idx = nearestIndexByArcLength(result.centerline, sliceAtMm);
    const center = result.centerline[idx];

    // each fiber's cross-section as a filled circle at its current orbit position
    for (const { path, fiberRadiusMm, fiber } of result.fibers) {
      const p = path[Math.min(idx, path.length - 1)];
      const ox = (p.x - center.x) * PX_PER_MM;
      const oy = (p.y - center.y) * PX_PER_MM;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, toPx(fiberRadiusMm), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(fiber.label, cx + ox, cy + oy + 4);
    }

    // speckles whose arc-length position falls near this slice
    for (const dot of result.speckles) {
      if (Math.abs(dot.s - sliceAtMm) > toleranceMm) continue;
      const x = dot.radiusMm * Math.cos(dot.angleRad);
      const y = dot.radiusMm * Math.sin(dot.angleRad);
      ctx.fillStyle = dot.color;
      drawShape(ctx, dot.shape, cx + toPx(x), cy + toPx(y), toPx(dot.sizeMm));
    }
  }, [result, sliceAtMm, toleranceMm]);

  return (
    <canvas
      ref={canvasRef}
      width={320}
      height={320}
      style={{ borderRadius: 8, border: '1px solid #333', background: '#1a1a1a' }}
    />
  );
}
