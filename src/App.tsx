import { useMemo, useState } from 'react';
import ControlPanel from './components/ControlPanel';
import PreviewCanvas from './components/PreviewCanvas';
import CrossSectionView from './components/CrossSectionView';
import { generateComposition } from './spiral';
import { buildFilamentMesh } from './mesh';
import { buildThreeMF, downloadBlob } from './threemf';
import type { CompositionConfig } from './types';
import './App.css';

const initialConfig: CompositionConfig = {
  spiral: {
    a: 2,
    b: 0.6,
    totalTurns: 8,
    layerHeightMm: 0.1,
  },
  filament: {
    diameterMm: 1.75,
    twist: { enabled: true, freqPerMm: 0.05 },
  },
  fibers: [
    {
      id: 'fiber-initial-1',
      label: '颜色 1',
      colorStops: [
        { color: '#e63946', lengthMm: 5 },
        { color: '#264653', lengthMm: 5 },
      ],
      comboMode: 'alternate',
    },
    {
      id: 'fiber-initial-2',
      label: '颜色 2',
      colorStops: [
        { color: '#f4a261', lengthMm: 5 },
        { color: '#a8dadc', lengthMm: 5 },
      ],
      comboMode: 'alternate',
    },
  ],
  scatter: {
    enabled: true,
    density: 12,
    shapes: ['circle', 'triangle'],
    sizeMm: 0.15,
    colors: ['#ffffff', '#f4a261'],
  },
};

export default function App() {
  const [config, setConfig] = useState<CompositionConfig>(initialConfig);
  const [scale, setScale] = useState(15);
  const [exporting, setExporting] = useState(false);
  const [sliceAtMm, setSliceAtMm] = useState(0);

  const result = useMemo(() => generateComposition(config), [config]);
  const totalLength = result.centerline.length
    ? result.centerline[result.centerline.length - 1].s
    : 0;
  const clampedSlice = Math.min(sliceAtMm, totalLength);

  const handleExport = async () => {
    setExporting(true);
    try {
      const mesh = buildFilamentMesh(config, result);
      const blob = await buildThreeMF(mesh, 'EasyPara filament 1.75mm');
      downloadBlob(blob, 'easypara-filament.3mf');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="app-layout">
      <header>
        <h1>EasyPara · 耗材路径 DIY 设计器</h1>
        <p>基于阿基米德螺线生成耗材路径，支持麻绳状扭扭棒绞合拼色、内部杂点分布，并可导出 3MF 耗材模型</p>
      </header>
      <main>
        <section className="panel">
          <ControlPanel config={config} onChange={setConfig} />
        </section>
        <section className="preview">
          <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 16 }}>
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
            <button onClick={handleExport} disabled={exporting}>
              {exporting ? '生成中…' : '导出 3MF (1.75mm 耗材模型)'}
            </button>
          </div>
          <PreviewCanvas result={result} scale={scale} />

          <div className="cross-section-block">
            <div>
              <h3>横截面预览（端面视角）</h3>
              <p style={{ fontSize: 12, opacity: 0.7 }}>
                直观查看绞合纤维的排布与内部杂点，拖动滑块沿耗材长度扫描
              </p>
              <label>
                截面位置：{clampedSlice.toFixed(1)} / {totalLength.toFixed(1)} mm
                <input
                  type="range"
                  min={0}
                  max={Math.max(totalLength, 0.01)}
                  step={0.1}
                  value={clampedSlice}
                  onChange={(e) => setSliceAtMm(Number(e.target.value))}
                  style={{ width: '100%' }}
                />
              </label>
            </div>
            <CrossSectionView result={result} sliceAtMm={clampedSlice} toleranceMm={1.5} />
          </div>

          {result.warnings.length > 0 && (
            <div className="collision-warning">
              <strong>⚠ 提示：</strong>
              <ul>
                {result.warnings.map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}
          {result.warnings.length === 0 && (
            <p className="collision-ok">✓ 当前绞合参数下纤维互不重叠</p>
          )}
        </section>
      </main>
    </div>
  );
}
