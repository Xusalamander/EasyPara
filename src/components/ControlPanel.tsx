import type { ColorStop, ComboMode, CompositionConfig, StrandConfig } from '../types';
import { suggestMinRadius } from '../spiral';

interface Props {
  config: CompositionConfig;
  onChange: (next: CompositionConfig) => void;
}

const PRESET_COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#264653', '#a8dadc', '#ffffff'];

function updateStrand(config: CompositionConfig, id: string, patch: Partial<StrandConfig>): CompositionConfig {
  return {
    ...config,
    strands: config.strands.map((s) => (s.id === id ? { ...s, ...patch } : s)),
  };
}

function makeStrand(index: number): StrandConfig {
  return {
    id: `strand-${Date.now()}-${index}`,
    label: `耗材 ${index + 1}`,
    colorStops: [
      { color: PRESET_COLORS[index % PRESET_COLORS.length], lengthMm: 5 },
      { color: PRESET_COLORS[(index + 1) % PRESET_COLORS.length], lengthMm: 5 },
    ],
    comboMode: 'alternate',
    twist: { enabled: false, freqPerMm: 0.05, amplitudeMm: 1 },
    scatter: { enabled: false, density: 5, shapes: ['circle'], sizeMm: 0.6 },
  };
}

export default function ControlPanel({ config, onChange }: Props) {
  const { spiral, strands } = config;

  const setSpiral = (patch: Partial<typeof spiral>) =>
    onChange({ ...config, spiral: { ...spiral, ...patch } });

  const addStrand = () => {
    if (strands.length >= 4) return;
    onChange({ ...config, strands: [...strands, makeStrand(strands.length)] });
  };

  const removeStrand = (id: string) => {
    if (strands.length <= 1) return;
    onChange({ ...config, strands: strands.filter((s) => s.id !== id) });
  };

  const suggestedRadius = suggestMinRadius(strands.length, spiral.filamentDiameterMm);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <fieldset>
        <legend>阿基米德螺线参数 (r = a + bθ)</legend>
        <label>
          初始半径 a (mm)
          <input
            type="number"
            step={0.1}
            value={spiral.a}
            onChange={(e) => setSpiral({ a: Number(e.target.value) })}
          />
        </label>
        <label>
          扩张率 b (mm/rad)
          <input
            type="number"
            step={0.01}
            value={spiral.b}
            onChange={(e) => setSpiral({ b: Number(e.target.value) })}
          />
        </label>
        <label>
          总圈数
          <input
            type="number"
            step={0.5}
            min={0.5}
            value={spiral.totalTurns}
            onChange={(e) => setSpiral({ totalTurns: Number(e.target.value) })}
          />
        </label>
        <label>
          层高 (mm / 每圈抬升)
          <input
            type="number"
            step={0.01}
            min={0.01}
            value={spiral.layerHeightMm}
            onChange={(e) => setSpiral({ layerHeightMm: Number(e.target.value) })}
          />
        </label>
        <label>
          耗材直径 (mm)
          <input
            type="number"
            step={0.05}
            min={0.1}
            value={spiral.filamentDiameterMm}
            onChange={(e) => setSpiral({ filamentDiameterMm: Number(e.target.value) })}
          />
        </label>
        {strands.length > 1 && (
          <p style={{ fontSize: 12, opacity: 0.7 }}>
            提示：同轴 {strands.length} 股建议初始半径 a ≥ {suggestedRadius.toFixed(2)} mm 以避免碰撞
          </p>
        )}
      </fieldset>

      <div>
        <button onClick={addStrand} disabled={strands.length >= 4}>
          + 添加耗材股 (最多 4 色拼色)
        </button>
      </div>

      {strands.map((strand) => (
        <StrandPanel
          key={strand.id}
          strand={strand}
          canRemove={strands.length > 1}
          onChange={(patch) => onChange(updateStrand(config, strand.id, patch))}
          onRemove={() => removeStrand(strand.id)}
        />
      ))}
    </div>
  );
}

function StrandPanel({
  strand,
  canRemove,
  onChange,
  onRemove,
}: {
  strand: StrandConfig;
  canRemove: boolean;
  onChange: (patch: Partial<StrandConfig>) => void;
  onRemove: () => void;
}) {
  const setColorStop = (idx: number, patch: Partial<ColorStop>) => {
    const colorStops = strand.colorStops.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChange({ colorStops });
  };

  const addColorStop = () => {
    if (strand.colorStops.length >= 4) return;
    onChange({
      colorStops: [
        ...strand.colorStops,
        { color: PRESET_COLORS[strand.colorStops.length % PRESET_COLORS.length], lengthMm: 5 },
      ],
    });
  };

  const removeColorStop = (idx: number) => {
    if (strand.colorStops.length <= 2) return;
    onChange({ colorStops: strand.colorStops.filter((_, i) => i !== idx) });
  };

  return (
    <fieldset>
      <legend>
        <input
          value={strand.label}
          onChange={(e) => onChange({ label: e.target.value })}
          style={{ width: 100 }}
        />
        {canRemove && (
          <button onClick={onRemove} style={{ marginLeft: 8 }}>
            移除
          </button>
        )}
      </legend>

      <div>
        <strong>拼色 ({strand.colorStops.length} 色)</strong>
        {strand.colorStops.map((stop, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
            <input
              type="color"
              value={stop.color}
              onChange={(e) => setColorStop(idx, { color: e.target.value })}
            />
            <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              段长(mm，按 0.1mm 层高换层)
              <input
                type="number"
                step={0.1}
                min={0.1}
                value={stop.lengthMm}
                onChange={(e) => setColorStop(idx, { lengthMm: Number(e.target.value) })}
                style={{ width: 70 }}
              />
            </label>
            {strand.colorStops.length > 2 && (
              <button onClick={() => removeColorStop(idx)}>×</button>
            )}
          </div>
        ))}
        <button onClick={addColorStop} disabled={strand.colorStops.length >= 4}>
          + 添加颜色
        </button>
      </div>

      <label style={{ display: 'block', marginTop: 8 }}>
        拼色组合方式
        <select
          value={strand.comboMode}
          onChange={(e) => onChange({ comboMode: e.target.value as ComboMode })}
        >
          <option value="alternate">交替换层 (硬边界)</option>
          <option value="blocks">分段块状</option>
          <option value="gradient">渐变过渡</option>
        </select>
      </label>

      <fieldset style={{ marginTop: 8 }}>
        <legend>
          <label>
            <input
              type="checkbox"
              checked={strand.twist.enabled}
              onChange={(e) => onChange({ twist: { ...strand.twist, enabled: e.target.checked } })}
            />
            扭扭棒效果
          </label>
        </legend>
        <label>
          扭转频率 (转/mm)
          <input
            type="number"
            step={0.01}
            min={0}
            value={strand.twist.freqPerMm}
            disabled={!strand.twist.enabled}
            onChange={(e) =>
              onChange({ twist: { ...strand.twist, freqPerMm: Number(e.target.value) } })
            }
          />
        </label>
        <label>
          扭转幅度 (mm)
          <input
            type="number"
            step={0.1}
            min={0}
            value={strand.twist.amplitudeMm}
            disabled={!strand.twist.enabled}
            onChange={(e) =>
              onChange({ twist: { ...strand.twist, amplitudeMm: Number(e.target.value) } })
            }
          />
        </label>
      </fieldset>

      <fieldset style={{ marginTop: 8 }}>
        <legend>
          <label>
            <input
              type="checkbox"
              checked={strand.scatter.enabled}
              onChange={(e) =>
                onChange({ scatter: { ...strand.scatter, enabled: e.target.checked } })
              }
            />
            杂点分布
          </label>
        </legend>
        <label>
          密度 (个/100mm)
          <input
            type="number"
            step={1}
            min={0}
            value={strand.scatter.density}
            disabled={!strand.scatter.enabled}
            onChange={(e) =>
              onChange({ scatter: { ...strand.scatter, density: Number(e.target.value) } })
            }
          />
        </label>
        <label>
          大小 (mm)
          <input
            type="number"
            step={0.1}
            min={0.1}
            value={strand.scatter.sizeMm}
            disabled={!strand.scatter.enabled}
            onChange={(e) =>
              onChange({ scatter: { ...strand.scatter, sizeMm: Number(e.target.value) } })
            }
          />
        </label>
        <div>
          形状:
          {(['circle', 'square', 'triangle'] as const).map((shape) => (
            <label key={shape} style={{ marginLeft: 8 }}>
              <input
                type="checkbox"
                checked={strand.scatter.shapes.includes(shape)}
                disabled={!strand.scatter.enabled}
                onChange={(e) => {
                  const shapes = e.target.checked
                    ? [...strand.scatter.shapes, shape]
                    : strand.scatter.shapes.filter((s) => s !== shape);
                  onChange({ scatter: { ...strand.scatter, shapes } });
                }}
              />
              {shape === 'circle' ? '圆' : shape === 'square' ? '方' : '三角'}
            </label>
          ))}
        </div>
      </fieldset>
    </fieldset>
  );
}
