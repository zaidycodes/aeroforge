import { audioFx } from './audioFx'
import { appendStrokePointIfFarEnough, trackingState } from './trackingState'
import {
  MIN_STROKE_POINT_DIST,
  type DemoPresetId,
  type StrokeColor,
  type StudioMode,
  type Vec3,
} from '../types/studio'

interface DemoStrokeBlueprint {
  color: StrokeColor
  points: Vec3[]
}

export interface GhostDemoBlueprint {
  id: DemoPresetId
  mode: StudioMode
  hint: string
  strokes: DemoStrokeBlueprint[]
}

function circlePoints(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  segments = 32,
): Vec3[] {
  const pts: Vec3[] = []
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2
    pts.push({
      x: cx + Math.cos(a) * rx,
      y: cy + Math.sin(a) * ry,
      z: cz,
    })
  }
  return pts
}

function roundedRectPoints(
  cx: number,
  cy: number,
  w: number,
  h: number,
  z = 0,
): Vec3[] {
  const hw = w / 2
  const hh = h / 2
  const segsPerEdge = 4
  const corners: Vec3[] = [
    { x: cx - hw, y: cy + hh, z },
    { x: cx + hw, y: cy + hh, z },
    { x: cx + hw, y: cy - hh, z },
    { x: cx - hw, y: cy - hh, z },
  ]
  const pts: Vec3[] = []
  for (let i = 0; i < 4; i += 1) {
    const a = corners[i]
    const b = corners[(i + 1) % 4]
    for (let s = 0; s < segsPerEdge; s += 1) {
      const t = s / segsPerEdge
      pts.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z,
      })
    }
  }
  pts.push({ ...corners[0] })
  return pts
}

export function getGhostDemoBlueprint(id: DemoPresetId): GhostDemoBlueprint {
  if (id === 'chronometer') {
    return {
      id: 'chronometer',
      mode: '3D_OBJECT',
      hint: 'Obsidian Tourbillon Chronometer watch',
      strokes: [
        // Outer bezel ring
        { color: '#C9A84C', points: circlePoints(0, 2.05, 0.08, 0.96, 0.96, 36) },
        // Inner luminous dial ring
        { color: '#00F0FF', points: circlePoints(0, 2.05, 0.12, 0.72, 0.72, 28) },
        // Watch hands (10:10 iconic pose)
        {
          color: '#FF4D00',
          points: [
            { x: -0.34, y: 2.34, z: 0.18 },
            { x: 0, y: 2.05, z: 0.18 },
            { x: 0.48, y: 2.32, z: 0.18 },
          ],
        },
        // Side winding crown
        {
          color: '#C9A84C',
          points: [
            { x: 0.96, y: 2.15, z: 0 },
            { x: 1.18, y: 2.15, z: 0 },
            { x: 1.18, y: 1.95, z: 0 },
            { x: 0.96, y: 1.95, z: 0 },
          ],
        },
        // Top & bottom strap lugs
        {
          color: '#34D399',
          points: [
            { x: -0.46, y: 2.94, z: -0.04 },
            { x: -0.4, y: 3.44, z: -0.18 },
            { x: 0.4, y: 3.44, z: -0.18 },
            { x: 0.46, y: 2.94, z: -0.04 },
          ],
        },
        {
          color: '#34D399',
          points: [
            { x: -0.46, y: 1.16, z: -0.04 },
            { x: -0.4, y: 0.66, z: -0.18 },
            { x: 0.4, y: 0.66, z: -0.18 },
            { x: 0.46, y: 1.16, z: -0.04 },
          ],
        },
      ],
    }
  }

  if (id === 'lamp') {
    return {
      id: 'lamp',
      mode: '3D_OBJECT',
      hint: 'Bauhaus Cantilever Desk Lamp',
      strokes: [
        // Heavy circular base ellipse
        {
          color: '#C9A84C',
          points: Array.from({ length: 28 }, (_, i) => {
            const a = (i / 27) * Math.PI * 2
            return {
              x: -0.32 + Math.cos(a) * 0.72,
              y: 1.0,
              z: Math.sin(a) * 0.48,
            }
          }),
        },
        // Articulated double cantilever arm
        {
          color: '#FF4D00',
          points: [
            { x: -0.32, y: 1.08, z: 0 },
            { x: -0.52, y: 1.78, z: 0 },
            { x: -0.68, y: 2.45, z: 0 },
            { x: -0.1, y: 2.86, z: 0 },
            { x: 0.52, y: 3.16, z: 0 },
          ],
        },
        // Conical flared dome shade silhouette
        {
          color: '#00F0FF',
          points: [
            { x: 0.52, y: 3.12, z: 0 },
            { x: 0.08, y: 2.52, z: 0 },
            { x: 0.62, y: 2.38, z: 0.2 },
            { x: 1.24, y: 2.32, z: 0 },
            { x: 0.52, y: 3.12, z: 0 },
          ],
        },
        // Warm aperture glow beam lines
        {
          color: '#C9A84C',
          points: [
            { x: 0.34, y: 2.32, z: 0 },
            { x: 0.5, y: 1.72, z: 0 },
          ],
        },
        {
          color: '#C9A84C',
          points: [
            { x: 0.92, y: 2.26, z: 0 },
            { x: 1.26, y: 1.66, z: 0 },
          ],
        },
      ],
    }
  }

  // Fintech Telemetry Card (UI Wireframe)
  return {
    id: 'fintech',
    mode: 'UI_WIREFRAME',
    hint: 'Fintech Telemetry Card',
    strokes: [
      // Outer card bezel
      { color: '#00F0FF', points: roundedRectPoints(0, 2.05, 3.6, 2.55, 0) },
      // Header bar divider
      {
        color: '#C9A84C',
        points: [
          { x: -1.55, y: 2.86, z: 0.02 },
          { x: 1.55, y: 2.86, z: 0.02 },
        ],
      },
      // Ascending telemetry sparkline chart
      {
        color: '#34D399',
        points: [
          { x: -1.45, y: 1.85, z: 0.04 },
          { x: -1.0, y: 2.04, z: 0.04 },
          { x: -0.58, y: 1.92, z: 0.04 },
          { x: -0.1, y: 2.34, z: 0.04 },
          { x: 0.4, y: 2.22, z: 0.04 },
          { x: 0.95, y: 2.56, z: 0.04 },
          { x: 1.45, y: 2.66, z: 0.04 },
        ],
      },
      // 3 KPI pill boxes
      { color: '#00F0FF', points: roundedRectPoints(-1.02, 1.42, 0.88, 0.36, 0.02) },
      { color: '#00F0FF', points: roundedRectPoints(0, 1.42, 0.88, 0.36, 0.02) },
      { color: '#00F0FF', points: roundedRectPoints(1.02, 1.42, 0.88, 0.36, 0.02) },
      // Action CTA button bar
      { color: '#FF4D00', points: roundedRectPoints(0, 0.98, 2.95, 0.24, 0.03) },
    ],
  }
}

export interface DemoPlayerCallbacks {
  onStrokeColorSync: (color: StrokeColor) => void
  onStrokeCommit: (points: Vec3[], color: StrokeColor) => void
  onComplete: (blueprint: GhostDemoBlueprint) => void
}

let activeDemoRaf: number | null = null

export function stopGhostDemo(): void {
  if (activeDemoRaf !== null) {
    cancelAnimationFrame(activeDemoRaf)
    activeDemoRaf = null
  }
  trackingState.demoPlaying = false
  trackingState.isDrawing = false
  trackingState.activeStroke = []
  trackingState.activeStrokeVersion += 1
}

/**
 * Animates a glowing 3D ghost reticle sketching the selected judge demo over ~2.2 seconds,
 * inserting points through the mutable `trackingState` buffer with subtle Web Audio ticks,
 * then automatically triggers the Laser Scan + Compile + Morph pipeline.
 */
export function playGhostDemo(
  id: DemoPresetId,
  callbacks: DemoPlayerCallbacks,
): void {
  stopGhostDemo()
  const blueprint = getGhostDemoBlueprint(id)
  const strokes = blueprint.strokes
  const totalDurationMs = 2150
  let startTime: number | null = null

  // Weight stroke timing by vertex count for organic drawing rhythm
  const weights = strokes.map((s) => Math.max(2, s.points.length))
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  const strokeWindows: Array<{ start: number; end: number }> = []
  let acc = 0
  for (const w of weights) {
    const start = (acc / totalWeight) * totalDurationMs
    acc += w
    const end = (acc / totalWeight) * totalDurationMs
    strokeWindows.push({ start, end })
  }

  let currentStrokeIdx = -1
  let lastTickMs = 0

  trackingState.demoPlaying = true
  trackingState.cursorVisible = true
  trackingState.gesture = 'PINCH'

  const samplePolyline = (pts: readonly Vec3[], t: number): Vec3 => {
    const clamped = Math.max(0, Math.min(1, t))
    const scaled = clamped * (pts.length - 1)
    const i0 = Math.floor(scaled)
    const i1 = Math.min(pts.length - 1, i0 + 1)
    const f = scaled - i0
    const a = pts[i0]
    const b = pts[i1]
    return {
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
    }
  }

  const commitActive = (idx: number) => {
    if (idx < 0 || idx >= strokes.length) return
    const lastPt = strokes[idx].points[strokes[idx].points.length - 1]
    if (lastPt && trackingState.activeStroke.length >= 1) {
      trackingState.activeStroke.push({ ...lastPt })
    }
    if (trackingState.activeStroke.length >= 2) {
      const committed = trackingState.activeStroke.map((p) => ({ ...p }))
      callbacks.onStrokeCommit(committed, strokes[idx].color)
    }
    trackingState.activeStroke = []
    trackingState.isDrawing = false
    trackingState.activeStrokeVersion += 1
  }

  const step = (now: number) => {
    if (startTime === null) {
      startTime = now
    }
    const elapsed = now - startTime
    if (elapsed >= totalDurationMs) {
      commitActive(currentStrokeIdx)
      trackingState.demoPlaying = false
      trackingState.gesture = 'IDLE'
      trackingState.cursorVisible = false
      activeDemoRaf = null
      callbacks.onComplete(blueprint)
      return
    }

    let idx = strokeWindows.findIndex((w) => elapsed >= w.start && elapsed <= w.end)
    if (idx === -1) idx = strokes.length - 1

    if (idx !== currentStrokeIdx) {
      commitActive(currentStrokeIdx)
      currentStrokeIdx = idx
      const s = strokes[idx]
      const firstPt = s.points[0]
      trackingState.activeStrokeColor = s.color
      trackingState.isDrawing = true
      trackingState.activeStroke = firstPt ? [{ ...firstPt }] : []
      trackingState.activeStrokeVersion += 1
      callbacks.onStrokeColorSync(s.color)
      audioFx.playPinchStart()
    }

    const win = strokeWindows[idx]
    const localT =
      win.end > win.start ? (elapsed - win.start) / (win.end - win.start) : 1
    const pt = samplePolyline(strokes[idx].points, localT)

    trackingState.targetCursor.x = pt.x
    trackingState.targetCursor.y = pt.y
    trackingState.targetCursor.z = pt.z
    trackingState.cursor.x = pt.x
    trackingState.cursor.y = pt.y
    trackingState.cursor.z = pt.z

    if (
      appendStrokePointIfFarEnough(
        trackingState.activeStroke,
        pt,
        MIN_STROKE_POINT_DIST,
      )
    ) {
      trackingState.activeStrokeVersion += 1
      if (now - lastTickMs > 120) {
        lastTickMs = now
        audioFx.playDemoTick(localT)
      }
    }

    activeDemoRaf = requestAnimationFrame(step)
  }

  activeDemoRaf = requestAnimationFrame(step)
}
