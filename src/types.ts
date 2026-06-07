export type ComboMode = 'alternate' | 'blocks' | 'gradient';

export interface ColorStop {
  color: string;
  /** length along the filament for this color block, in mm */
  lengthMm: number;
}

/** One colored fiber that gets twisted together with the others into the final rope-like filament. */
export interface FiberConfig {
  id: string;
  label: string;
  colorStops: ColorStop[];
  comboMode: ComboMode;
}

export interface ScatterConfig {
  enabled: boolean;
  /** speckles per 100mm of filament */
  density: number;
  shapes: ('circle' | 'square' | 'triangle')[];
  sizeMm: number;
  colors: string[];
}

export interface SpiralConfig {
  /** Archimedean spiral r = a + b*theta, describing the centerline path */
  a: number;
  b: number;
  totalTurns: number;
  /** vertical rise per turn (slicer layer stacking), mm */
  layerHeightMm: number;
}

export interface FilamentConfig {
  /** finished filament outer diameter, mm (export target is 1.75mm) */
  diameterMm: number;
  /** twisty-rope behaviour: how fast the fibers spiral around the centerline */
  twist: {
    enabled: boolean;
    /** full rotations of the rope per mm of travel */
    freqPerMm: number;
  };
}

export interface CompositionConfig {
  spiral: SpiralConfig;
  filament: FilamentConfig;
  /** 2-4 colored fibers braided together to form the rope cross-section */
  fibers: FiberConfig[];
  /** internal speckles distributed inside the filament's cross-section */
  scatter: ScatterConfig;
}

export interface PathPoint {
  x: number;
  y: number;
  z: number;
  /** arc length travelled so far, mm */
  s: number;
  /** unit tangent of the centerline at this point (for orienting cross-sections) */
  tx: number;
  ty: number;
  tz: number;
}

export interface FiberPoint extends PathPoint {
  color: string;
}

export interface FiberResult {
  fiber: FiberConfig;
  /** helical path of this fiber's core, twisted around the centerline */
  path: FiberPoint[];
  /** radius of this fiber within the rope cross-section, mm */
  fiberRadiusMm: number;
}

export interface SpeckleDot {
  /** position relative to the centerline, in the local cross-section frame (mm) */
  radiusMm: number;
  angleRad: number;
  /** arc-length position along the centerline, mm */
  s: number;
  shape: 'circle' | 'square' | 'triangle';
  sizeMm: number;
  color: string;
}

export interface FitWarning {
  message: string;
}

export interface GenerationResult {
  centerline: PathPoint[];
  fibers: FiberResult[];
  speckles: SpeckleDot[];
  filamentRadiusMm: number;
  warnings: FitWarning[];
}
