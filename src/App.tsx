import { useMemo, useState } from 'react';
import ControlPanel from './components/ControlPanel';
import PreviewCanvas from './components/PreviewCanvas';
import { generateComposition } from './spiral';
import type { CompositionConfig } from './types';
import './App.css';

const initialConfig: CompositionConfig = {
  spiral: {
    a: 2,
    b: 0.6,
    totalTurns: 8,
    layerHeightMm: 0.1,
    filamentDiameterMm: 1.75,
  },
  strands: [
    {
      id: 'strand-initial',
      label: '耗材 1',
      colorStops: [
        { color: '#e63946', lengthMm: 5 },
        { color: '#264653', lengthMm: 5 },
      ],
      comboMode: 'alternate',
      twist: { enabled: false, freqPerMm: 0.05, amplitudeMm: 1 },
      scatter: { enabled: false, density: 5, shapes: ['circle'], sizeMm: 0.6 },
    },
  ],
};

export default function App() {
  const [config, setConfig] = useState<CompositionConfig>(initialConfig);
  const [scale, setScale] = useState(15);

  const result = useMemo(() => generateComposition(config.spiral, config.strands), [config]);

  return (
    <div className="app-layout">
      <header>
        <h1>EasyPara · 耗材路径 DIY 设计器</h1>
        <p>基于阿基米德螺线生成耗材路径，支持拼色、扭扭棒、杂点分布与同轴碰撞检测</p>
      </header>
      <main>
        <section className="panel">
          <ControlPanel config={config} onChange={setConfig} />
        </section>
        <section className="preview">
          <div style={{ marginBottom: 8 }}>
            <label>
              预览缩放
              <input
                type="range"
                min={4}
                max={40}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
              />
              {scale}px/mm
            </label>
          </div>
          <PreviewCanvas result={result} scale={scale} />

          {result.collisions.length > 0 && (
            <div className="collision-warning">
              <strong>⚠ 检测到 {result.collisions.length} 处潜在碰撞：</strong>
              <ul>
                {result.collisions.map((c, i) => (
                  <li key={i}>
                    {c.strandA} 与 {c.strandB} 在路径长度 {c.atArcLength.toFixed(1)}mm 处距离仅{' '}
                    {c.distanceMm.toFixed(2)}mm（小于耗材直径）
                  </li>
                ))}
              </ul>
            </div>
          )}
          {result.collisions.length === 0 && config.strands.length > 1 && (
            <p className="collision-ok">✓ 当前同轴布局未检测到碰撞</p>
          )}
        </section>
      </main>
    </div>
  );
}
