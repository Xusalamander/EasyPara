import { useEffect, useRef } from 'react';
import type { GenerationResult } from '../types';

interface Props {
  result: GenerationResult;
  /** mm-to-pixel scale */
  scale: number;
}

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

export default function PreviewCanvas({ result, scale }: Props) {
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
    const toPx = (mm: number) => mm * scale;

    for (const { path, scatter } of result.strands) {
      // draw path as connected colored segments
      for (let i = 1; i < path.length; i++) {
        const p0 = path[i - 1];
        const p1 = path[i];
        ctx.strokeStyle = p1.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx + toPx(p0.x), cy + toPx(p0.y));
        ctx.lineTo(cx + toPx(p1.x), cy + toPx(p1.y));
        ctx.stroke();
      }

      for (const dot of scatter) {
        ctx.fillStyle = dot.color;
        drawShape(ctx, dot.shape, cx + toPx(dot.x), cy + toPx(dot.y), toPx(dot.sizeMm));
      }
    }

  }, [result, scale]);

  return (
    <canvas
      ref={canvasRef}
      width={640}
      height={640}
      style={{ borderRadius: 8, border: '1px solid #333', maxWidth: '100%' }}
    />
  );
}
