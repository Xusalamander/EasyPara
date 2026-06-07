import type { ColorStop, ComboMode, CompositionConfig, FiberConfig } from '../types';
import { fiberRadius } from '../spiral';

interface Props {
  config: CompositionConfig;
  onChange: (next: CompositionConfig) => void;
}

const PRESET_COLORS = ['#e63946', '#2a9d8f', '#f4a261', '#264653', '#a8dadc', '#ffffff'];

function updateFiber(config: CompositionConfig, id: string, patch: Partial<FiberConfig>): CompositionConfig {
  return {
    ...config,
    fibers: config.fibers.map((f) => (f.id === id ? { ...f, ...patch } : f)),
  };
}

function makeFiber(index: number): FiberConfig {
  return {
    id: `fiber-${Date.now()}-${index}`,
    label: `颜色 ${index + 1}`,
    colorStops: [
      { color: PRESET_COLORS[index % PRESET_COLORS.length], lengthMm: 5 },
      { color: PRESET_COLORS[(index + 1) % PRESET_COLORS.length], lengthMm: 5 },
    ],
    comboMode: 'alternate',
  };
}

export default function ControlPanel({ config, onChange }: Props) {
  const { spiral, filament, fibers, scatter } = config;

  const setSpiral = (patch: Partial<typeof spiral>) =>
    onChange({ ...config, spiral: { ...spiral, ...patch } });
  const setFilament = (patch: Partial<typeof filament>) =>
    onChange({ ...config, filament: { ...filament, ...patch } });
  const setTwist = (patch: Partial<typeof filament.twist>) =>
    setFilament({ twist: { ...filament.twist, ...patch } });
  const setScatter = (patch: Partial<typeof scatter>) =>
    onChange({ ...config, scatter: { ...scatter, ...patch } });

  const addFiber = () => {
    if (fibers.length >= 4) return;
    onChange({ ...config, fibers: [...fibers, makeFiber(fibers.length)] });
  };
  const removeFiber = (id: string) => {
    if (fibers.length <= 1) return;
    onChange({ ...config, fibers: fibers.filter((f) => f.id !== id) });
  };

  const fRadius = fiberRadius(filament.diameterMm / 2, fibers.length);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <fieldset>
        <legend>耗材整体参数</legend>
        <label>
          成品直径 (mm)
          <input
            type="number"
            step={0.05}
            min={0.5}
            value={filament.diameterMm}
            onChange={(e) => setFilament({ diameterMm: Number(e.target.value) })}
          />
        </label>
        <p style={{ fontSize: 12, opacity: 0.7 }}>
          导出 3MF 即生成此直径的耗材实体模型（默认 1.75mm）
        </p>
      </fieldset>

      <fieldset>
        <legend>阿基米德螺线路径 (r = a + bθ)</legend>
        <label>
          初始半径 a (mm)
          <input type="number" step={0.1} value={spiral.a} onChange={(e) => setSpiral({ a: Number(e.target.value) })} />
        </label>
        <label>
          扩张率 b (mm/rad)
          <input type="number" step={0.01} value={spiral.b} onChange={(e) => setSpiral({ b: Number(e.target.value) })} />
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
      </fieldset>

      <fieldset>
        <legend>
          <label>
            <input
              type="checkbox"
              checked={filament.twist.enabled}
              onChange={(e) => setTwist({ enabled: e.target.checked })}
            />
            扭扭棒（麻绳状多色绞合）
          </label>
        </legend>
        <label>
          扭转频率 (转/mm)
          <input
            type="number"
            step={0.01}
            min={0}
            value={filament.twist.freqPerMm}
            disabled={!filament.twist.enabled}
            onChange={(e) => setTwist({ freqPerMm: Number(e.target.value) })}
          />
        </label>
        <p style={{ fontSize: 12, opacity: 0.7 }}>
          {fibers.length} 根纤维绞合，单根纤维直径约 {(fRadius * 2).toFixed(2)} mm
        </p>
      </fieldset>

      <div>
        <button onClick={addFiber} disabled={fibers.length >= 4}>
          + 添加颜色 (最多 4 色绞合)
        </button>
      </div>

      {fibers.map((fiber) => (
        <FiberPanel
          key={fiber.id}
          fiber={fiber}
          canRemove={fibers.length > 1}
          onChange={(patch) => onChange(updateFiber(config, fiber.id, patch))}
          onRemove={() => removeFiber(fiber.id)}
        />
      ))}

      <fieldset>
        <legend>
          <label>
            <input type="checkbox" checked={scatter.enabled} onChange={(e) => setScatter({ enabled: e.target.checked })} />
            内部杂点
          </label>
        </legend>
        <label>
          密度 (个/100mm)
          <input
            type="number"
            step={1}
            min={0}
            value={scatter.density}
            disabled={!scatter.enabled}
            onChange={(e) => setScatter({ density: Number(e.target.value) })}
          />
        </label>
        <label>
          大小 (mm)
          <input
            type="number"
            step={0.05}
            min={0.05}
            value={scatter.sizeMm}
            disabled={!scatter.enabled}
            onChange={(e) => setScatter({ sizeMm: Number(e.target.value) })}
          />
        </label>
        <div>
          形状:
          {(['circle', 'square', 'triangle'] as const).map((shape) => (
            <label key={shape} style={{ display: 'inline-block', marginLeft: 8 }}>
              <input
                type="checkbox"
                checked={scatter.shapes.includes(shape)}
                disabled={!scatter.enabled}
                onChange={(e) => {
                  const shapes = e.target.checked
                    ? [...scatter.shapes, shape]
                    : scatter.shapes.filter((s) => s !== shape);
                  setScatter({ shapes });
                }}
              />
              {shape === 'circle' ? '圆' : shape === 'square' ? '方' : '三角'}
            </label>
          ))}
        </div>
        <div>
          颜色:
          {scatter.colors.map((c, i) => (
            <span key={i} style={{ display: 'inline-flex', alignItems: 'center', marginLeft: 8 }}>
              <input
                type="color"
                value={c}
                disabled={!scatter.enabled}
                onChange={(e) => {
                  const colors = scatter.colors.map((x, idx) => (idx === i ? e.target.value : x));
                  setScatter({ colors });
                }}
              />
              {scatter.colors.length > 1 && (
                <button
                  disabled={!scatter.enabled}
                  onClick={() => setScatter({ colors: scatter.colors.filter((_, idx) => idx !== i) })}
                >
                  ×
                </button>
              )}
            </span>
          ))}
          <button
            disabled={!scatter.enabled || scatter.colors.length >= 6}
            onClick={() => setScatter({ colors: [...scatter.colors, PRESET_COLORS[scatter.colors.length % PRESET_COLORS.length]] })}
            style={{ marginLeft: 8 }}
          >
            + 颜色
          </button>
        </div>
      </fieldset>
    </div>
  );
}

function FiberPanel({
  fiber,
  canRemove,
  onChange,
  onRemove,
}: {
  fiber: FiberConfig;
  canRemove: boolean;
  onChange: (patch: Partial<FiberConfig>) => void;
  onRemove: () => void;
}) {
  const setColorStop = (idx: number, patch: Partial<ColorStop>) => {
    const colorStops = fiber.colorStops.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChange({ colorStops });
  };

  const addColorStop = () => {
    if (fiber.colorStops.length >= 4) return;
    onChange({
      colorStops: [
        ...fiber.colorStops,
        { color: PRESET_COLORS[fiber.colorStops.length % PRESET_COLORS.length], lengthMm: 5 },
      ],
    });
  };

  const removeColorStop = (idx: number) => {
    if (fiber.colorStops.length <= 2) return;
    onChange({ colorStops: fiber.colorStops.filter((_, i) => i !== idx) });
  };

  return (
    <fieldset>
      <legend>
        <input value={fiber.label} onChange={(e) => onChange({ label: e.target.value })} style={{ width: 100 }} />
        {canRemove && (
          <button onClick={onRemove} style={{ marginLeft: 8 }}>
            移除
          </button>
        )}
      </legend>

      <div>
        <strong>沿长度拼色 ({fiber.colorStops.length} 段)</strong>
        {fiber.colorStops.map((stop, idx) => (
          <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4 }}>
            <input type="color" value={stop.color} onChange={(e) => setColorStop(idx, { color: e.target.value })} />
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
            {fiber.colorStops.length > 2 && <button onClick={() => removeColorStop(idx)}>×</button>}
          </div>
        ))}
        <button onClick={addColorStop} disabled={fiber.colorStops.length >= 4}>
          + 添加段
        </button>
      </div>

      <label style={{ display: 'block', marginTop: 8 }}>
        换色方式
        <select value={fiber.comboMode} onChange={(e) => onChange({ comboMode: e.target.value as ComboMode })}>
          <option value="alternate">交替换层 (硬边界)</option>
          <option value="blocks">分段块状</option>
          <option value="gradient">渐变过渡</option>
        </select>
      </label>
    </fieldset>
  );
}
