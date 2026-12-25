import { useCallback, useEffect, useRef } from 'react'
import { BottomDock } from './components/BottomDock'
import { ErrorBoundary } from './components/ErrorBoundary'
import { HandPipCard } from './components/HandPipCard'
import { ResultDrawer } from './components/ResultDrawer'
import { StudioStage } from './components/StudioStage'
import { ToastBanner } from './components/ToastBanner'
import { TopBar } from './components/TopBar'
import { audioFx } from './engine/audioFx'
import {
  getGhostDemoBlueprint,
  playGhostDemo,
  stopGhostDemo,
} from './engine/ghostDemos'
import { HandTracker } from './engine/handTracker'
import { trackingState } from './engine/trackingState'
import { useStudioStore } from './store/useStudioStore'
import { THICKNESS_MAP, type DemoPresetId } from './types/studio'

export function App() {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const trackerRef = useRef<HandTracker | null>(null)

  useEffect(() => {
    const initial = useStudioStore.getState()
    trackingState.activeStrokeColor = initial.color
    trackingState.activeStrokeRadius = THICKNESS_MAP[initial.thickness].radius
    trackingState.activeStrokeMode = initial.mode
    audioFx.setMuted(initial.muted)

    trackingState.callbacks = {
      onStrokeCommit: (points) => {
        useStudioStore.getState().addStrokeFromPoints(points)
      },
      onCompileTrigger: () => {
        void useStudioStore.getState().triggerCompile()
      },
      onPinchStart: () => {
        audioFx.playPinchStart()
      },
      onPinchCancel: () => {
        // Ignored
      },
      onGestureChange: () => {
        // Handled directly inside 3D cursor & PiP DOM refs
      },
    }

    const tracker = new HandTracker({
      onStatusChange: (status, errorMessage) => {
        const store = useStudioStore.getState()
        store.setCameraStatus(status, errorMessage ?? null)
        if (status === 'denied' || status === 'error') {
          store.setInputMode('MOUSE')
          store.showToast(
            status === 'denied' ? 'CAMERA PERMISSION DENIED' : 'WEBCAM FALLBACK',
            errorMessage ?? 'Switched seamlessly to Mouse Mode.',
            '#FF4D00',
          )
        }
      },
    })
    trackerRef.current = tracker

    return () => {
      stopGhostDemo()
      tracker.stop()
      trackerRef.current = null
      trackingState.callbacks = null
    }
  }, [])

  useEffect(() => {
    const unlock = () => audioFx.unlock()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return
      }
      const store = useStudioStore.getState()
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        store.undoStroke()
      } else if (e.key.toLowerCase() === 'm') {
        store.toggleMute()
      } else if (e.key === '1') {
        store.setMode('3D_OBJECT')
      } else if (e.key === '2') {
        store.setMode('UI_WIREFRAME')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const enableAirCam = useCallback(() => {
    const tracker = trackerRef.current
    const video = videoRef.current
    if (!tracker || !video) return

    useStudioStore.getState().setInputMode('AIR_CAM')
    void tracker.start(video)
  }, [])

  const toggleInputMode = useCallback(() => {
    const store = useStudioStore.getState()
    if (store.inputMode === 'AIR_CAM') {
      trackerRef.current?.stop()
      store.setCameraStatus('idle', null)
      store.setInputMode('MOUSE')
      store.showToast(
        'MOUSE MODE ACTIVE',
        'Left-drag draws laser splines · Right-drag orbits.',
        '#00F0FF',
      )
    } else {
      enableAirCam()
    }
  }, [enableAirCam])

  const handleSelectDemo = useCallback((id: DemoPresetId) => {
    const store = useStudioStore.getState()
    const bp = getGhostDemoBlueprint(id)
    audioFx.unlock()
    store.clearStrokes(true)
    store.setMode(bp.mode)
    store.setActiveDemoId(id)
    store.setPromptHint(bp.hint)
    store.showToast(
      'AUTO-HAND DEMO ACTIVE',
      `Sketching ${bp.hint}…`,
      '#C9A84C',
    )

    playGhostDemo(id, {
      onStrokeColorSync: (color) => {
        useStudioStore.getState().setColor(color)
      },
      onStrokeCommit: (points, color) => {
        useStudioStore.getState().addStrokeFromPoints(points, color)
      },
      onComplete: (completed) => {
        void useStudioStore.getState().triggerCompile({ demoId: completed.id })
      },
    })
  }, [])

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#07080B] font-sans text-zinc-100">
      <ErrorBoundary>
        <StudioStage />
      </ErrorBoundary>

      <TopBar
        onToggleInputMode={toggleInputMode}
        onSelectDemo={handleSelectDemo}
      />
      <HandPipCard videoRef={videoRef} onEnableAirCam={enableAirCam} />
      <ResultDrawer />
      <BottomDock />
      <ToastBanner />
    </main>
  )
}

export default App
