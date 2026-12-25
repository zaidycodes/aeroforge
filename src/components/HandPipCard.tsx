import { type RefObject, useEffect, useRef } from 'react'
import { Camera, Loader2, MousePointer2 } from 'lucide-react'
import {
  FINGERTIP_INDICES,
  HAND_SKELETON_CONNECTIONS,
} from '../engine/handTracker'
import { trackingState } from '../engine/trackingState'
import { useStudioStore } from '../store/useStudioStore'
import { GESTURE_META, type GestureType } from '../types/studio'

const PIP_WIDTH = 220
const PIP_HEIGHT = 140
const RING_RADIUS = 12
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

interface HandPipCardProps {
  videoRef: RefObject<HTMLVideoElement | null>
  onEnableAirCam: () => void
}

export function HandPipCard({ videoRef, onEnableAirCam }: HandPipCardProps) {
  const inputMode = useStudioStore((s) => s.inputMode)
  const cameraStatus = useStudioStore((s) => s.cameraStatus)
  const cameraError = useStudioStore((s) => s.cameraError)

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fpsTextRef = useRef<HTMLSpanElement>(null)
  const gestureLabelRef = useRef<HTMLSpanElement>(null)
  const gestureDotRef = useRef<HTMLSpanElement>(null)
  const gesturePillRef = useRef<HTMLDivElement>(null)
  const progressWrapRef = useRef<HTMLDivElement>(null)
  const progressArcRef = useRef<SVGCircleElement>(null)

  // Standalone 60fps 2D canvas + direct DOM telemetry loop (ZERO React re-renders!)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = PIP_WIDTH * dpr
    canvas.height = PIP_HEIGHT * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    let rafId = 0
    let lastFpsUpdate = 0
    let lastGesture: GestureType | null = null
    let lastFrameTs = performance.now()
    let localFps = 0

    const render = (now: number) => {
      rafId = requestAnimationFrame(render)
      ctx.clearRect(0, 0, PIP_WIDTH, PIP_HEIGHT)

      // Smooth fallback FPS counter when webcam is off
      const dt = now - lastFrameTs
      lastFrameTs = now
      if (dt > 0 && dt < 500) {
        const inst = 1000 / dt
        localFps = localFps === 0 ? inst : localFps * 0.9 + inst * 0.1
      }

      // Throttle FPS DOM text update to ~4Hz
      if (now - lastFpsUpdate > 240 && fpsTextRef.current) {
        lastFpsUpdate = now
        const displayFps = trackingState.camActive
          ? trackingState.fps
          : Math.round(localFps)
        fpsTextRef.current.textContent = `${displayFps} FPS`
      }

      // Update active gesture pill strictly on discrete gesture change
      const g = trackingState.gesture
      if (g !== lastGesture) {
        lastGesture = g
        const meta = GESTURE_META[g]
        if (gestureLabelRef.current) {
          gestureLabelRef.current.textContent = meta.label
        }
        if (gestureDotRef.current) {
          gestureDotRef.current.style.backgroundColor = meta.color
          gestureDotRef.current.style.boxShadow = `0 0 8px ${meta.color}`
        }
        if (gesturePillRef.current) {
          gesturePillRef.current.style.borderColor = `${meta.color}55`
        }
      }

      // Update Victory 600ms radial progress ring directly via SVG attribute
      const prog = trackingState.victoryProgress
      const showVictory = g === 'VICTORY' && prog > 0.01
      if (progressWrapRef.current) {
        progressWrapRef.current.style.opacity = showVictory ? '1' : '0'
        progressWrapRef.current.style.transform = showVictory
          ? 'scale(1)'
          : 'scale(0.86)'
      }
      if (progressArcRef.current && showVictory) {
        progressArcRef.current.style.strokeDashoffset = String(
          RING_CIRCUMFERENCE * (1 - prog),
        )
      }

      // Draw crisp mirrored neon hand-skeleton overlay when tracking
      const lm = trackingState.landmarks
      if (!lm || lm.length < 21 || !trackingState.camActive) {
        return
      }

      const boneColor =
        g === 'PINCH'
          ? trackingState.activeStrokeColor
          : g === 'VICTORY'
            ? '#C9A84C'
            : g === 'OPEN_PALM'
              ? '#00F0FF'
              : '#34D399'

      ctx.save()
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      // Neon outer bone glow pass
      ctx.strokeStyle = boneColor
      ctx.globalAlpha = 0.35
      ctx.lineWidth = 4.2
      ctx.beginPath()
      for (const [aIdx, bIdx] of HAND_SKELETON_CONNECTIONS) {
        const a = lm[aIdx]
        const b = lm[bIdx]
        ctx.moveTo((1 - a.x) * PIP_WIDTH, a.y * PIP_HEIGHT)
        ctx.lineTo((1 - b.x) * PIP_WIDTH, b.y * PIP_HEIGHT)
      }
      ctx.stroke()

      // Crisp inner skeleton line pass
      ctx.globalAlpha = 0.94
      ctx.lineWidth = 1.6
      ctx.stroke()

      // Pinch bridge indicator between thumb tip (4) and index tip (8)
      const thumb = lm[4]
      const index = lm[8]
      const tx = (1 - thumb.x) * PIP_WIDTH
      const ty = thumb.y * PIP_HEIGHT
      const ix = (1 - index.x) * PIP_WIDTH
      const iy = index.y * PIP_HEIGHT

      if (trackingState.pinchDistance < 0.095) {
        ctx.beginPath()
        ctx.setLineDash(g === 'PINCH' ? [] : [2, 2])
        ctx.strokeStyle =
          g === 'PINCH' ? trackingState.activeStrokeColor : '#FFFFFF'
        ctx.lineWidth = g === 'PINCH' ? 2.4 : 1.1
        ctx.globalAlpha = g === 'PINCH' ? 1 : 0.65
        ctx.moveTo(tx, ty)
        ctx.lineTo(ix, iy)
        ctx.stroke()
        ctx.setLineDash([])
      }

      // Landmark joints & bright fingertip nodes
      for (let i = 0; i < 21; i += 1) {
        const p = lm[i]
        const x = (1 - p.x) * PIP_WIDTH
        const y = p.y * PIP_HEIGHT
        const isTip = FINGERTIP_INDICES.has(i)

        ctx.beginPath()
        ctx.globalAlpha = isTip ? 1 : 0.85
        ctx.fillStyle = isTip ? '#FFFFFF' : boneColor
        ctx.arc(x, y, isTip ? 2.8 : 1.7, 0, Math.PI * 2)
        ctx.fill()

        if (isTip) {
          ctx.beginPath()
          ctx.globalAlpha = 0.55
          ctx.strokeStyle = boneColor
          ctx.lineWidth = 1.2
          ctx.arc(x, y, 4.9, 0, Math.PI * 2)
          ctx.stroke()
        }
      }

      ctx.restore()
    }

    rafId = requestAnimationFrame(render)
    return () => cancelAnimationFrame(rafId)
  }, [])

  const isVideoVisible = inputMode === 'AIR_CAM' && cameraStatus === 'active'
  const isLoading = inputMode === 'AIR_CAM' && cameraStatus === 'loading'
  const hasError = cameraStatus === 'denied' || cameraStatus === 'error'

  return (
    <aside
      className="studio-glass-tight fixed bottom-[118px] left-3 z-30 overflow-hidden rounded-2xl lg:bottom-4 lg:left-4"
      style={{ width: PIP_WIDTH, height: PIP_HEIGHT }}
      aria-label="Hand tracking monitor"
    >
      {/* Mirrored webcam video feed (always mounted to avoid ref races) */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`absolute inset-0 h-full w-full -scale-x-100 object-cover transition-opacity duration-300 ${
          isVideoVisible ? 'opacity-65' : 'opacity-0'
        }`}
      />

      {/* Subtle vignette / obsidian tint */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isVideoVisible
            ? 'radial-gradient(circle at center, rgba(7,8,11,0.08) 25%, rgba(7,8,11,0.72) 100%)'
            : 'radial-gradient(circle at 50% 42%, rgba(0,240,255,0.07) 0%, rgba(7,8,11,0.92) 78%)',
        }}
      />

      {/* Standby / loading / fallback overlay when camera feed is inactive */}
      {!isVideoVisible && (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-[#00F0FF]" />
              <span className="mt-2 font-mono text-[9.5px] tracking-[0.16em] text-zinc-300">
                INIT MEDIAPIPE
              </span>
              <span className="mt-0.5 font-mono text-[8.5px] text-zinc-500">
                GPU HandLandmarker…
              </span>
            </>
          ) : (
            <>
              <div className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04]">
                {hasError ? (
                  <Camera className="h-3.5 w-3.5 text-[#FF4D00]" />
                ) : (
                  <MousePointer2 className="h-3.5 w-3.5 text-[#00F0FF]" />
                )}
              </div>
              <span className="mt-1.5 font-mono text-[9px] tracking-[0.16em] text-zinc-300">
                {hasError ? 'CAM UNAVAILABLE' : 'MOUSE FALLBACK'}
              </span>
              <p className="mt-0.5 line-clamp-2 max-w-[180px] text-[9.5px] leading-tight text-zinc-500">
                {cameraError ?? 'Left-drag draws · Right-drag orbits'}
              </p>
              <button
                type="button"
                onClick={onEnableAirCam}
                className="pointer-events-auto mt-2 rounded-full border border-[#00F0FF]/35 bg-[#00F0FF]/10 px-2.5 py-0.5 font-mono text-[8.5px] font-medium tracking-[0.14em] text-[#00F0FF] transition hover:bg-[#00F0FF]/20 cursor-pointer"
              >
                ENABLE AIR CAM
              </button>
            </>
          )}
        </div>
      )}

      {/* Neon hand-skeleton 2D canvas overlay */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Top row: live FPS badge + Victory radial progress ring */}
      <div className="pointer-events-none absolute inset-x-2 top-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 rounded-full border border-white/10 bg-black/55 px-2 py-0.5 backdrop-blur-md">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isVideoVisible ? 'bg-[#34D399] animate-pulse-soft' : 'bg-zinc-500'
            }`}
          />
          <span
            ref={fpsTextRef}
            className="font-mono text-[9px] font-medium tracking-[0.08em] text-zinc-200"
          >
            -- FPS
          </span>
        </div>

        {/* Radial Progress Ring (600ms VICTORY Compile Lock) */}
        <div
          ref={progressWrapRef}
          className="relative flex h-7 w-7 items-center justify-center rounded-full bg-black/65 transition-all duration-150"
          style={{ opacity: 0, transform: 'scale(0.86)' }}
        >
          <svg className="h-7 w-7 -rotate-90" viewBox="0 0 30 30">
            <circle
              cx="15"
              cy="15"
              r={RING_RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="2.5"
            />
            <circle
              ref={progressArcRef}
              cx="15"
              cy="15"
              r={RING_RADIUS}
              fill="none"
              stroke="#C9A84C"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE}
            />
          </svg>
          <span className="absolute font-mono text-[7px] font-semibold text-[#C9A84C]">
            AI
          </span>
        </div>
      </div>

      {/* Bottom row: active gesture pill */}
      <div className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-between">
        <div
          ref={gesturePillRef}
          className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-2 py-0.5 backdrop-blur-md transition-colors"
        >
          <span
            ref={gestureDotRef}
            className="h-1.5 w-1.5 rounded-full bg-zinc-400"
          />
          <span
            ref={gestureLabelRef}
            className="font-mono text-[8.5px] font-medium tracking-[0.12em] text-zinc-100"
          >
            IDLE
          </span>
        </div>

        <span className="font-mono text-[8px] tracking-[0.12em] text-zinc-500">
          {isVideoVisible ? 'MIRROR' : '1€ LOCK'}
        </span>
      </div>
    </aside>
  )
}
