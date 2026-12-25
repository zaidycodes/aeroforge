import type { Object3D } from 'three'
import type { GestureType, StrokeColor, StudioMode, Vec3 } from '../types/studio'

export interface NormalizedLandmark {
  x: number
  y: number
  z: number
}

export interface TrackingCallbacks {
  onStrokeCommit: (points: Vec3[]) => void
  onCompileTrigger: () => void
  onGestureChange: (next: GestureType, prev: GestureType) => void
  onPinchStart: () => void
  onPinchCancel: () => void
}

/**
 * Mutable 60fps tracking state read directly inside Three.js `useFrame`
 * and the PiP 2D canvas RAF loop.
 *
 * CRITICAL: Never store or mirror per-frame values from this object in React state.
 */
export interface TrackingState {
  // Raw & filtered hand data
  landmarks: NormalizedLandmark[] | null
  handDetected: boolean
  handedness: string | null
  pinchDistance: number

  // Decoupled cursor interpolation:
  // `targetCursor` updates at ~24–30Hz (MediaPipe) or 60Hz (mouse/demo);
  // `cursor` smoothly interpolates toward `targetCursor` every frame at full 60fps in `useFrame`.
  targetCursor: Vec3
  cursor: Vec3
  rawCursor: Vec3
  cursorVisible: boolean

  // Gesture hysteresis state machine output
  gesture: GestureType
  victoryProgress: number // 0..1 continuous fill over 600ms hold
  victoryTriggeredThisHold: boolean

  // Open-palm orbit accumulator (consumed and cleared each frame inside useFrame)
  orbitDeltaYaw: number
  orbitDeltaPitch: number

  // Active stroke buffer mutated in place (committed to Zustand only on stroke end)
  isDrawing: boolean
  activeStroke: Vec3[]
  activeStrokeVersion: number
  activeStrokeColor: StrokeColor
  activeStrokeRadius: number
  activeStrokeMode: StudioMode

  // Phase 2 laser scan & live WebGL handles (non-reactive refs)
  scanActive: boolean
  scanStartedAt: number
  demoPlaying: boolean
  canvasElement: HTMLCanvasElement | null
  compiledGroup: Object3D | null

  // Live telemetry (written by tracking loop / stage RAF, read directly via DOM refs)
  fps: number
  camActive: boolean
  camLoading: boolean

  // Discrete event callbacks (invoked only on state transitions, never every frame)
  callbacks: TrackingCallbacks | null
}

export const trackingState: TrackingState = {
  landmarks: null,
  handDetected: false,
  handedness: null,
  pinchDistance: 1,

  targetCursor: { x: 0, y: 2.0, z: 0 },
  cursor: { x: 0, y: 2.0, z: 0 },
  rawCursor: { x: 0, y: 2.0, z: 0 },
  cursorVisible: false,

  gesture: 'IDLE',
  victoryProgress: 0,
  victoryTriggeredThisHold: false,

  orbitDeltaYaw: 0,
  orbitDeltaPitch: 0,

  isDrawing: false,
  activeStroke: [],
  activeStrokeVersion: 0,
  activeStrokeColor: '#FF4D00',
  activeStrokeRadius: 0.032,
  activeStrokeMode: '3D_OBJECT',

  scanActive: false,
  scanStartedAt: 0,
  demoPlaying: false,
  canvasElement: null,
  compiledGroup: null,

  fps: 0,
  camActive: false,
  camLoading: false,

  callbacks: null,
}

export function resetTrackingMotion(): void {
  trackingState.landmarks = null
  trackingState.handDetected = false
  trackingState.handedness = null
  trackingState.pinchDistance = 1
  trackingState.gesture = 'IDLE'
  trackingState.victoryProgress = 0
  trackingState.victoryTriggeredThisHold = false
  trackingState.orbitDeltaYaw = 0
  trackingState.orbitDeltaPitch = 0
  trackingState.isDrawing = false
  trackingState.activeStroke = []
  trackingState.activeStrokeVersion += 1
}

export function appendStrokePointIfFarEnough(
  target: Vec3[],
  point: Vec3,
  minDistance = 0.06,
): boolean {
  const len = target.length
  if (len === 0) {
    target.push({ x: point.x, y: point.y, z: point.z })
    return true
  }
  const last = target[len - 1]
  const dx = point.x - last.x
  const dy = point.y - last.y
  const dz = point.z - last.z
  if (dx * dx + dy * dy + dz * dz < minDistance * minDistance) {
    return false
  }
  target.push({ x: point.x, y: point.y, z: point.z })
  return true
}
