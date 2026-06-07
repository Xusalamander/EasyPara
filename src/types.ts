export type ComboMode = 'alternate' | 'blocks' | 'gradient';

export interface ColorStop {
  color: string;
  /** length along the filament for this color block, in mm */
  lengthMm: number;
}

export interface TwistConfig {
  enabled: boolean;
  /** twists per mm of travel along the path */
  freqPerMm: number;
  /** radial amplitude of the twist oscillation, in mm */
  amplitudeMm: number;
}

export interface ScatterConfig {
  enabled: boolean;
  /** dots per 100mm of path */
  density: number;
  shapes: ('circle' | 'square' | 'triangle')[];
  sizeMm: number;
}

export interface StrandConfig {
  id: string;
  label: string;
  colorStops: ColorStop[];
  comboMode: ComboMode;
  twist: TwistConfig;
  scatter: ScatterConfig;
}

export interface SpiralConfig {
  /** Archimedean spiral r = a + b*theta */
  a: number;
  b: number;
  totalTurns: number;
  /** vertical rise per turn (slicer layer stacking), mm */
  layerHeightMm: number;
  /** filament diameter, mm — used for collision checks */
  filamentDiameterMm: number;
}

export interface CompositionConfig {
  spiral: SpiralConfig;
  /** coaxial strands wound together (2-4 colors combo etc.) */
  strands: StrandConfig[];
}

export interface PathPoint {
  x: number;
  y: number;
  z: number;
  /** arc length travelled so far, mm */
  s: number;
  color: string;
}

export interface CollisionWarning {
  strandA: string;
  strandB: string;
  atArcLength: number;
  distanceMm: number;
}

export interface ScatterDot {
  x: number;
  y: number;
  shape: 'circle' | 'square' | 'triangle';
  sizeMm: number;
  color: string;
}

export interface StrandResult {
  strand: StrandConfig;
  path: PathPoint[];
  scatter: ScatterDot[];
}

export interface GenerationResult {
  strands: StrandResult[];
  collisions: CollisionWarning[];
}
