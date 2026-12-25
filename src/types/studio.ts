export type GestureType = 'IDLE' | 'FIST' | 'PINCH' | 'OPEN_PALM' | 'VICTORY'

export type StudioMode = '3D_OBJECT' | 'UI_WIREFRAME'

export type InputMode = 'MOUSE' | 'AIR_CAM'

export type StrokeThickness = 'THIN' | 'MEDIUM' | 'BOLD'

export type CameraStatus = 'idle' | 'loading' | 'active' | 'denied' | 'error'

export type StrokeColor = '#FF4D00' | '#00F0FF' | '#C9A84C' | '#34D399'

export type ViewMode = 'COMPILED' | 'XRAY' | 'RAW'

export type CompileSource = 'GEMINI_VISION' | 'LOCAL_ENGINE'

export type DemoPresetId = 'chronometer' | 'lamp' | 'fintech'

export type PartShape =
  | 'box'
  | 'cylinder'
  | 'sphere'
  | 'torus'
  | 'torusKnot'
  | 'capsule'
  | 'cone'
  | 'ring'
  | 'dome'
  | 'wedge'
  | 'arch'

export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface StrokeData {
  id: string
  points: Vec3[]
  color: StrokeColor
  radius: number
  mode: StudioMode
  createdAt: number
}

export interface CompiledMaterial {
  color: string
  metalness: number
  roughness: number
  transmission: number
  emissive: string
  emissiveIntensity?: number
}

export interface CompiledPart {
  name: string
  shape: PartShape
  position: [number, number, number]
  rotation: [number, number, number]
  scale: [number, number, number]
  material: CompiledMaterial
}

export interface Compiled3DModel {
  name: string
  category: string
  description: string
  dimensions: string
  inferredIntent?: string
  confidence?: number
  alternatives?: string[]
  parts: CompiledPart[]
}

export interface CompiledUI {
  title: string
  summary: string
  htmlPreview: string
  reactCode: string
}

export interface MaterialOverrides {
  metalness: number
  roughness: number
  emissiveGlow: number
}

export interface CompileResult {
  mode: StudioMode
  source: CompileSource
  model?: Compiled3DModel
  ui?: CompiledUI
  promptHint: string
  fallbackReason?: string | null
  compiledAt: number
}

export interface SwatchOption {
  hex: StrokeColor
  name: string
  glow: string
}

export const SWATCHES: readonly SwatchOption[] = [
  { hex: '#FF4D00', name: 'Orange', glow: 'rgba(255, 77, 0, 0.55)' },
  { hex: '#00F0FF', name: 'Cyan', glow: 'rgba(0, 240, 255, 0.55)' },
  { hex: '#C9A84C', name: 'Gold', glow: 'rgba(201, 168, 76, 0.55)' },
  { hex: '#34D399', name: 'Emerald', glow: 'rgba(52, 211, 153, 0.55)' },
] as const

// Sleeker laser light ribbon radii (~40% slimmer than Phase 1 initial tubes)
export const THICKNESS_MAP: Record<
  StrokeThickness,
  { label: string; radius: number; dotSize: number }
> = {
  THIN: { label: 'FINE', radius: 0.018, dotSize: 4 },
  MEDIUM: { label: 'STD', radius: 0.032, dotSize: 7 },
  BOLD: { label: 'BOLD', radius: 0.055, dotSize: 11 },
}

export const THICKNESS_ORDER: readonly StrokeThickness[] = [
  'THIN',
  'MEDIUM',
  'BOLD',
] as const

export const GESTURE_META: Record<
  GestureType,
  { label: string; color: string; hint: string }
> = {
  IDLE: { label: 'IDLE', color: '#94A3B8', hint: 'Hovering reticle' },
  FIST: { label: 'RETICLE', color: '#E2E8F0', hint: 'Cursor tracking' },
  PINCH: { label: 'PINCH DRAW', color: '#FF4D00', hint: 'Sculpting stroke' },
  OPEN_PALM: { label: 'ORBIT', color: '#00F0FF', hint: 'Orbiting stage' },
  VICTORY: { label: 'COMPILE LOCK', color: '#C9A84C', hint: 'Hold to compile' },
}

export interface ToastNotice {
  id: number
  title: string
  detail: string
  accent: string
}

export interface DemoPresetMeta {
  id: DemoPresetId
  label: string
  mode: StudioMode
  badge: string
  accent: StrokeColor
  description: string
}

export const DEMO_PRESETS: readonly DemoPresetMeta[] = [
  {
    id: 'chronometer',
    label: 'Obsidian Chronometer',
    mode: '3D_OBJECT',
    badge: '3D',
    accent: '#C9A84C',
    description: 'Tourbillon case, sapphire bezel & radial indices',
  },
  {
    id: 'lamp',
    label: 'Bauhaus Desk Lamp',
    mode: '3D_OBJECT',
    badge: '3D',
    accent: '#FF4D00',
    description: 'Articulated brass arm, slate plinth & warm dome',
  },
  {
    id: 'fintech',
    label: 'Fintech Telemetry Card',
    mode: 'UI_WIREFRAME',
    badge: 'UI',
    accent: '#00F0FF',
    description: 'Live dark-mode sparkline KPIs & trade feed',
  },
] as const

export const DEFAULT_MATERIAL_OVERRIDES: MaterialOverrides = {
  metalness: 0.72,
  roughness: 0.24,
  emissiveGlow: 1.0,
}

export const MIN_STROKE_POINT_DIST = 0.06
