import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { OneEuroFilter3D } from './oneEuroFilter'
import {
  appendStrokePointIfFarEnough,
  resetTrackingMotion,
  trackingState,
  type NormalizedLandmark,
} from './trackingState'
import {
  MIN_STROKE_POINT_DIST,
  type CameraStatus,
  type GestureType,
} from '../types/studio'

// Match installed @mediapipe/tasks-vision version in package.json
const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm'
const HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'

// Hysteresis thresholds for Pinch (exact spec)
const PINCH_START_DIST = 0.042
const PINCH_RELEASE_DIST = 0.068

// Victory hold duration (exact spec)
const VICTORY_HOLD_MS = 600

// Decoupled MediaPipe inference cadence (~24–30Hz max so rendering stays locked 50–60fps)
const MIN_DETECT_INTERVAL_MS = 33

// Studio world volume bounds mapped from normalized mirrored webcam coordinates
const WORLD_X_HALF = 4.2
const WORLD_Y_MIN = 0.45
const WORLD_Y_MAX = 4.15
const WORLD_Z_HALF = 2.0

// MediaPipe 21-landmark skeleton connections for the neon PiP overlay
export const HAND_SKELETON_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],         // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8],         // Index
  [5, 9], [9, 10], [10, 11], [11, 12],    // Middle
  [9, 13], [13, 14], [14, 15], [15, 16],  // Ring
  [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [0, 17],                                // Palm base
] as const

export const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20])

interface FingerStates {
  index: boolean
  middle: boolean
  ring: boolean
  pinky: boolean
}

function dist2D(a: NormalizedLandmark, b: NormalizedLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function updateFingerExtended(
  wrist: NormalizedLandmark,
  mcp: NormalizedLandmark,
  pip: NormalizedLandmark,
  tip: NormalizedLandmark,
  wasExtended: boolean,
): boolean {
  const tipDist = dist2D(wrist, tip)
  const pipDist = dist2D(wrist, pip)
  const mcpDist = dist2D(wrist, mcp)
  if (pipDist < 1e-4) return wasExtended

  // Hysteresis band prevents flickering near half-bent posture
  if (wasExtended) {
    return tipDist > pipDist * 1.03 && tipDist > mcpDist * 1.12
  }
  return tipDist > pipDist * 1.13 && tipDist > mcpDist * 1.24
}

export interface HandTrackerOptions {
  onStatusChange: (status: CameraStatus, errorMessage?: string | null) => void
}

export class HandTracker {
  private landmarker: HandLandmarker | null = null
  private stream: MediaStream | null = null
  private video: HTMLVideoElement | null = null
  private rafId: number | null = null
  private running = false
  private startToken = 0
  private lastVideoTime = -1
  private lastDetectMs = 0
  private lastFrameTs = 0
  private smoothedFps = 0
  private prevPalmX: number | null = null
  private prevPalmY: number | null = null
  private victoryHoldStartMs: number | null = null
  private fingerStates: FingerStates = {
    index: false,
    middle: false,
    ring: false,
    pinky: false,
  }

  // Real 1€ adaptive low-pass filter (minCutoff=1.2, beta=0.05) on x/y/z
  private readonly cursorFilter = new OneEuroFilter3D(1.2, 0.05, 1.0)
  private readonly onStatusChange: (
    status: CameraStatus,
    errorMessage?: string | null,
  ) => void

  constructor(options: HandTrackerOptions) {
    this.onStatusChange = options.onStatusChange
  }

  public async start(videoElement: HTMLVideoElement): Promise<boolean> {
    this.stop()
    const token = ++this.startToken
    this.video = videoElement
    trackingState.camLoading = true
    this.onStatusChange('loading', null)

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      trackingState.camLoading = false
      this.onStatusChange(
        'error',
        'Webcam API unavailable in this browser context.',
      )
      return false
    }

    // 1. Lightweight 320x240@30fps stream for ultra-fast MediaPipe inference & 50–60fps stage rendering
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 320 },
          height: { ideal: 240 },
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      })
    } catch (err) {
      if (token !== this.startToken) return false
      trackingState.camLoading = false
      const name = err instanceof DOMException ? err.name : ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.onStatusChange(
          'denied',
          'Camera permission denied — Mouse Mode active.',
        )
      } else {
        this.onStatusChange(
          'error',
          'No webcam detected — Mouse Mode active.',
        )
      }
      return false
    }

    if (token !== this.startToken) {
      stream.getTracks().forEach((t) => t.stop())
      return false
    }

    this.stream = stream
    videoElement.srcObject = stream
    videoElement.playsInline = true
    videoElement.muted = true

    try {
      await videoElement.play()
    } catch {
      // Some browsers resolve after loadedmetadata; ignore transient abort
    }

    if (token !== this.startToken) {
      this.stop()
      return false
    }

    // 2. Initialize MediaPipe HandLandmarker (WASM from CDN, GPU delegate w/ CPU fallback)
    try {
      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN)
      if (token !== this.startToken) return false

      try {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_LANDMARKER_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        })
      } catch {
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: HAND_LANDMARKER_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
        })
      }
    } catch (err) {
      if (token !== this.startToken) return false
      this.stop()
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to load MediaPipe HandLandmarker.'
      this.onStatusChange('error', message)
      return false
    }

    if (token !== this.startToken) {
      this.stop()
      return false
    }

    this.cursorFilter.reset()
    this.prevPalmX = null
    this.prevPalmY = null
    this.victoryHoldStartMs = null
    this.lastVideoTime = -1
    this.lastDetectMs = 0
    this.lastFrameTs = performance.now()
    this.smoothedFps = 0

    trackingState.camLoading = false
    trackingState.camActive = true
    trackingState.cursorVisible = true
    this.running = true
    this.onStatusChange('active', null)

    this.loop()
    return true
  }

  public stop(): void {
    this.startToken += 1
    this.running = false

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId)
      this.rafId = null
    }

    if (this.stream) {
      this.stream.getTracks().forEach((track) => track.stop())
      this.stream = null
    }

    if (this.video) {
      this.video.srcObject = null
      this.video = null
    }

    if (this.landmarker) {
      try {
        this.landmarker.close()
      } catch {
        // Safe cleanup
      }
      this.landmarker = null
    }

    this.cursorFilter.reset()
    this.prevPalmX = null
    this.prevPalmY = null
    this.victoryHoldStartMs = null
    this.fingerStates = {
      index: false,
      middle: false,
      ring: false,
      pinky: false,
    }

    if (trackingState.isDrawing && trackingState.activeStroke.length >= 2) {
      const committed = trackingState.activeStroke.map((p) => ({ ...p }))
      trackingState.callbacks?.onStrokeCommit(committed)
    }

    trackingState.camActive = false
    trackingState.camLoading = false
    trackingState.fps = 0
    resetTrackingMotion()
  }

  private loop = (): void => {
    if (!this.running) return
    this.rafId = requestAnimationFrame(this.loop)

    const video = this.video
    const landmarker = this.landmarker
    if (!video || !landmarker || video.readyState < 2) return

    // Do not interfere while an automated ghost judge demo is playing
    if (trackingState.demoPlaying) return

    const nowMs = performance.now()

    // Smooth RAF FPS
    const dtMs = nowMs - this.lastFrameTs
    this.lastFrameTs = nowMs
    if (dtMs > 0 && dtMs < 500) {
      const instFps = 1000 / dtMs
      this.smoothedFps =
        this.smoothedFps === 0 ? instFps : this.smoothedFps * 0.88 + instFps * 0.12
      trackingState.fps = Math.round(this.smoothedFps)
    }

    // Decoupled MediaPipe detection: run only on fresh video frames capped at ~30Hz
    if (
      video.currentTime === this.lastVideoTime ||
      nowMs - this.lastDetectMs < MIN_DETECT_INTERVAL_MS
    ) {
      this.advanceVictoryProgress(nowMs)
      return
    }
    this.lastVideoTime = video.currentTime

    const detectTs = Math.max(nowMs, this.lastDetectMs + 0.5)
    this.lastDetectMs = detectTs

    const result = landmarker.detectForVideo(video, detectTs)
    const hand = result.landmarks?.[0]

    if (!hand || hand.length < 21) {
      this.handleNoHand()
      return
    }

    const handednessLabel = result.handednesses?.[0]?.[0]?.categoryName ?? null
    trackingState.landmarks = hand
    trackingState.handDetected = true
    trackingState.handedness = handednessLabel
    trackingState.cursorVisible = true

    const wrist = hand[0]
    const thumbTip = hand[4]
    const indexTip = hand[8]

    // 1. Map normalized mirrored webcam coords -> studio 3D world coords
    const rawX = (0.5 - indexTip.x) * 2 * WORLD_X_HALF
    const rawY =
      WORLD_Y_MIN + (1 - indexTip.y) * (WORLD_Y_MAX - WORLD_Y_MIN)
    const relDepth = wrist.z - indexTip.z
    const rawZ = Math.max(
      -WORLD_Z_HALF,
      Math.min(WORLD_Z_HALF, relDepth * 10),
    )

    trackingState.rawCursor.x = rawX
    trackingState.rawCursor.y = rawY
    trackingState.rawCursor.z = rawZ

    // 2. Apply real 1€ adaptive filter into targetCursor; Three.js useFrame smoothly
    // interpolates cursor -> targetCursor at locked 60fps.
    this.cursorFilter.filter(
      rawX,
      rawY,
      rawZ,
      nowMs / 1000,
      trackingState.targetCursor,
    )

    // 3. Hysteresis Gesture State Machine
    const pinchDist = dist2D(thumbTip, indexTip)
    trackingState.pinchDistance = pinchDist

    this.fingerStates.index = updateFingerExtended(
      wrist,
      hand[5],
      hand[6],
      hand[8],
      this.fingerStates.index,
    )
    this.fingerStates.middle = updateFingerExtended(
      wrist,
      hand[9],
      hand[10],
      hand[12],
      this.fingerStates.middle,
    )
    this.fingerStates.ring = updateFingerExtended(
      wrist,
      hand[13],
      hand[14],
      hand[16],
      this.fingerStates.ring,
    )
    this.fingerStates.pinky = updateFingerExtended(
      wrist,
      hand[17],
      hand[18],
      hand[20],
      this.fingerStates.pinky,
    )

    const prevGesture = trackingState.gesture
    let nextGesture: GestureType

    const wasPinching = prevGesture === 'PINCH'
    const isPinching = wasPinching
      ? pinchDist <= PINCH_RELEASE_DIST
      : pinchDist < PINCH_START_DIST

    if (isPinching) {
      nextGesture = 'PINCH'
    } else if (
      this.fingerStates.index &&
      this.fingerStates.middle &&
      !this.fingerStates.ring &&
      !this.fingerStates.pinky
    ) {
      nextGesture = 'VICTORY'
    } else if (
      this.fingerStates.index &&
      this.fingerStates.middle &&
      this.fingerStates.ring &&
      this.fingerStates.pinky
    ) {
      nextGesture = 'OPEN_PALM'
    } else if (
      !this.fingerStates.index &&
      !this.fingerStates.middle &&
      !this.fingerStates.ring &&
      !this.fingerStates.pinky
    ) {
      nextGesture = 'FIST'
    } else {
      nextGesture = 'IDLE'
    }

    trackingState.gesture = nextGesture

    if (nextGesture !== prevGesture) {
      this.onGestureTransition(prevGesture, nextGesture, nowMs)
    }

    // 4. Execute active gesture side effects directly in mutable state
    if (nextGesture === 'PINCH') {
      if (!trackingState.isDrawing) {
        trackingState.isDrawing = true
        trackingState.activeStroke = []
        trackingState.activeStrokeVersion += 1
      }
      if (
        appendStrokePointIfFarEnough(
          trackingState.activeStroke,
          trackingState.targetCursor,
          MIN_STROKE_POINT_DIST,
        )
      ) {
        trackingState.activeStrokeVersion += 1
      }
    }

    if (nextGesture === 'OPEN_PALM') {
      const palmX =
        (wrist.x + hand[5].x + hand[9].x + hand[13].x + hand[17].x) / 5
      const palmY =
        (wrist.y + hand[5].y + hand[9].y + hand[13].y + hand[17].y) / 5

      if (this.prevPalmX !== null && this.prevPalmY !== null) {
        const dx = palmX - this.prevPalmX
        const dy = palmY - this.prevPalmY
        if (Math.abs(dx) < 0.14 && Math.abs(dy) < 0.14) {
          trackingState.orbitDeltaYaw += dx * 4.4
          trackingState.orbitDeltaPitch += dy * 3.1
        }
      }
      this.prevPalmX = palmX
      this.prevPalmY = palmY
    } else {
      this.prevPalmX = null
      this.prevPalmY = null
    }

    this.advanceVictoryProgress(nowMs)
  }

  private onGestureTransition(
    prev: GestureType,
    next: GestureType,
    nowMs: number,
  ): void {
    if (prev === 'PINCH' && next !== 'PINCH') {
      if (trackingState.isDrawing) {
        trackingState.isDrawing = false
        if (trackingState.activeStroke.length >= 2) {
          const committed = trackingState.activeStroke.map((p) => ({ ...p }))
          trackingState.callbacks?.onStrokeCommit(committed)
        } else {
          trackingState.callbacks?.onPinchCancel()
        }
        trackingState.activeStroke = []
        trackingState.activeStrokeVersion += 1
      }
    }

    if (next === 'PINCH' && prev !== 'PINCH') {
      trackingState.isDrawing = true
      trackingState.activeStroke = []
      trackingState.activeStrokeVersion += 1
      trackingState.callbacks?.onPinchStart()
    }

    if (next === 'VICTORY') {
      this.victoryHoldStartMs = nowMs
      trackingState.victoryProgress = 0
      trackingState.victoryTriggeredThisHold = false
    } else if (prev === 'VICTORY') {
      this.victoryHoldStartMs = null
      trackingState.victoryProgress = 0
      trackingState.victoryTriggeredThisHold = false
    }

    trackingState.callbacks?.onGestureChange(next, prev)
  }

  private advanceVictoryProgress(nowMs: number): void {
    if (
      trackingState.gesture !== 'VICTORY' ||
      this.victoryHoldStartMs === null
    ) {
      if (trackingState.victoryProgress !== 0) {
        trackingState.victoryProgress = 0
      }
      return
    }

    const elapsed = nowMs - this.victoryHoldStartMs
    const progress = Math.min(1, Math.max(0, elapsed / VICTORY_HOLD_MS))
    trackingState.victoryProgress = progress

    if (progress >= 1 && !trackingState.victoryTriggeredThisHold) {
      trackingState.victoryTriggeredThisHold = true
      trackingState.callbacks?.onCompileTrigger()
    }
  }

  private handleNoHand(): void {
    const prev = trackingState.gesture
    if (prev === 'PINCH' && trackingState.isDrawing) {
      trackingState.isDrawing = false
      if (trackingState.activeStroke.length >= 2) {
        const committed = trackingState.activeStroke.map((p) => ({ ...p }))
        trackingState.callbacks?.onStrokeCommit(committed)
      }
      trackingState.activeStroke = []
      trackingState.activeStrokeVersion += 1
    }

    trackingState.landmarks = null
    trackingState.handDetected = false
    trackingState.handedness = null
    trackingState.pinchDistance = 1
    trackingState.victoryProgress = 0
    trackingState.victoryTriggeredThisHold = false
    this.prevPalmX = null
    this.prevPalmY = null
    this.victoryHoldStartMs = null
    this.cursorFilter.reset()

    if (prev !== 'IDLE') {
      trackingState.gesture = 'IDLE'
      trackingState.callbacks?.onGestureChange('IDLE', prev)
    }
  }
}
