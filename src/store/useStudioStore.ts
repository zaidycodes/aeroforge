import { create } from 'zustand'
import { compileSpatialSketch } from '../ai/geminiCompiler'
import { audioFx } from '../engine/audioFx'
import { stopGhostDemo } from '../engine/ghostDemos'
import { trackingState } from '../engine/trackingState'
import {
  DEFAULT_MATERIAL_OVERRIDES,
  THICKNESS_MAP,
  THICKNESS_ORDER,
  type CameraStatus,
  type CompileResult,
  type DemoPresetId,
  type InputMode,
  type MaterialOverrides,
  type StrokeColor,
  type StrokeData,
  type StrokeThickness,
  type StudioMode,
  type ToastNotice,
  type Vec3,
  type ViewMode,
} from '../types/studio'

interface StudioStore {
  mode: StudioMode
  inputMode: InputMode
  color: StrokeColor
  thickness: StrokeThickness
  strokes: StrokeData[]
  muted: boolean
  cameraStatus: CameraStatus
  cameraError: string | null

  // Phase 2 state
  promptHint: string
  isCompiling: boolean
  compileCount: number
  compileResult: CompileResult | null
  viewMode: ViewMode
  drawerOpen: boolean
  materialOverrides: MaterialOverrides
  activeDemoId: DemoPresetId | null
  toast: ToastNotice | null

  setMode: (mode: StudioMode) => void
  setInputMode: (inputMode: InputMode) => void
  setColor: (color: StrokeColor) => void
  cycleThickness: () => void
  setThickness: (thickness: StrokeThickness) => void
  setPromptHint: (hint: string) => void
  setViewMode: (viewMode: ViewMode) => void
  setDrawerOpen: (open: boolean) => void
  updateMaterialOverrides: (patch: Partial<MaterialOverrides>) => void
  resetMaterialOverrides: () => void
  setActiveDemoId: (id: DemoPresetId | null) => void

  addStrokeFromPoints: (points: Vec3[], forcedColor?: StrokeColor) => void
  undoStroke: () => void
  clearStrokes: (silent?: boolean) => void
  toggleMute: () => void
  setCameraStatus: (status: CameraStatus, error?: string | null) => void
  triggerCompile: (options?: {
    demoId?: DemoPresetId | null
    hintOverride?: string
  }) => Promise<void>
  showToast: (
    title: string,
    detail: string,
    accent?: string,
    durationMs?: number,
  ) => void
  dismissToast: (id?: number) => void
}

let toastSeq = 0
let toastTimer: number | null = null
let compileToken = 0

export const useStudioStore = create<StudioStore>((set, get) => ({
  mode: '3D_OBJECT',
  inputMode: 'MOUSE',
  color: '#FF4D00',
  thickness: 'MEDIUM',
  strokes: [],
  muted: false,
  cameraStatus: 'idle',
  cameraError: null,

  promptHint: '',
  isCompiling: false,
  compileCount: 0,
  compileResult: null,
  viewMode: 'COMPILED',
  drawerOpen: false,
  materialOverrides: { ...DEFAULT_MATERIAL_OVERRIDES },
  activeDemoId: null,
  toast: null,

  setMode: (mode) => {
    trackingState.activeStrokeMode = mode
    audioFx.playUiTick()
    set({ mode, viewMode: 'COMPILED' })
  },

  setInputMode: (inputMode) => {
    audioFx.playUiTick()
    set({ inputMode })
  },

  setColor: (color) => {
    trackingState.activeStrokeColor = color
    audioFx.playUiTick()
    set({ color })
  },

  cycleThickness: () => {
    const current = get().thickness
    const idx = THICKNESS_ORDER.indexOf(current)
    const next = THICKNESS_ORDER[(idx + 1) % THICKNESS_ORDER.length]
    trackingState.activeStrokeRadius = THICKNESS_MAP[next].radius
    audioFx.playUiTick()
    set({ thickness: next })
  },

  setThickness: (thickness) => {
    trackingState.activeStrokeRadius = THICKNESS_MAP[thickness].radius
    audioFx.playUiTick()
    set({ thickness })
  },

  setPromptHint: (promptHint) => {
    set({ promptHint })
  },

  setViewMode: (viewMode) => {
    audioFx.playUiTick()
    set({ viewMode })
  },

  setDrawerOpen: (drawerOpen) => {
    audioFx.playUiTick()
    set({ drawerOpen })
  },

  updateMaterialOverrides: (patch) => {
    set((state) => ({
      materialOverrides: { ...state.materialOverrides, ...patch },
    }))
  },

  resetMaterialOverrides: () => {
    audioFx.playUiTick()
    set({ materialOverrides: { ...DEFAULT_MATERIAL_OVERRIDES } })
  },

  setActiveDemoId: (activeDemoId) => {
    set({ activeDemoId })
  },

  addStrokeFromPoints: (points, forcedColor) => {
    if (points.length < 2) return
    const { color, thickness, mode } = get()
    const stroke: StrokeData = {
      id: `stroke_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      points,
      color: forcedColor ?? color,
      radius: THICKNESS_MAP[thickness].radius,
      mode,
      createdAt: Date.now(),
    }
    audioFx.playStrokeEnd()
    set((state) => ({ strokes: [...state.strokes, stroke] }))
  },

  undoStroke: () => {
    const { strokes } = get()
    if (strokes.length === 0) return
    audioFx.playUiTick()
    set({ strokes: strokes.slice(0, -1) })
  },

  clearStrokes: (silent = false) => {
    stopGhostDemo()
    compileToken += 1
    trackingState.scanActive = false
    trackingState.compiledGroup = null
    set({
      strokes: [],
      compileResult: null,
      drawerOpen: false,
      isCompiling: false,
      activeDemoId: null,
      viewMode: 'COMPILED',
    })
    if (!silent) {
      audioFx.playUiTick()
      get().showToast('STAGE CLEARED', 'Ready for new spatial strokes.', '#94A3B8')
    }
  },

  toggleMute: () => {
    const next = !get().muted
    audioFx.setMuted(next)
    if (!next) {
      audioFx.playUiTick()
    }
    set({ muted: next })
  },

  setCameraStatus: (status, error = null) => {
    set({ cameraStatus: status, cameraError: error })
  },

  triggerCompile: async (options) => {
    const { isCompiling, strokes, mode, promptHint, activeDemoId, showToast } =
      get()
    if (isCompiling) return

    const token = ++compileToken
    const demoId = options?.demoId !== undefined ? options.demoId : activeDemoId
    const effectiveHint =
      options?.hintOverride !== undefined ? options.hintOverride : promptHint

    if (options?.hintOverride !== undefined) {
      set({ promptHint: options.hintOverride, activeDemoId: demoId })
    }

    audioFx.playGestureLock()
    audioFx.playScanHum(1450)
    trackingState.scanActive = true
    trackingState.scanStartedAt = performance.now()

    set({ isCompiling: true })

    try {
      const result = await compileSpatialSketch({
        mode,
        strokes,
        canvas: trackingState.canvasElement,
        promptHint: effectiveHint,
        demoId,
      })

      if (token !== compileToken) return

      trackingState.scanActive = false
      audioFx.playMorphComplete()

      set((state) => ({
        isCompiling: false,
        compileCount: state.compileCount + 1,
        compileResult: {
          mode,
          source: result.source,
          model: result.model,
          ui: result.ui,
          promptHint: effectiveHint,
          fallbackReason: result.fallbackReason,
          compiledAt: Date.now(),
        },
        viewMode: 'COMPILED',
        drawerOpen: true,
        materialOverrides: { ...DEFAULT_MATERIAL_OVERRIDES },
      }))

      if (result.fallbackReason) {
        const isMissingKey = result.fallbackReason.startsWith('ADD ')
        showToast(
          isMissingKey ? 'LOCAL ENGINE FALLBACK' : 'GEMINI FALLBACK',
          result.fallbackReason,
          isMissingKey ? '#C9A84C' : '#FF4D00',
          5200,
        )
      } else {
        const title =
          mode === '3D_OBJECT'
            ? result.model?.inferredIntent ?? result.model?.name ?? '3D Model Ready'
            : result.ui?.title ?? 'UI Component Ready'
        showToast(
          'COMPILED · GEMINI VISION',
          `${title} inferred cleanly.`,
          '#34D399',
          3600,
        )
      }
    } catch (err) {
      if (token !== compileToken) return
      trackingState.scanActive = false
      set({ isCompiling: false })
      console.error('[AEROFORGE] Compile failed unexpectedly:', err)
      showToast(
        'COMPILE INTERRUPTED',
        err instanceof Error ? err.message : 'Unable to synthesize sketch.',
        '#FF4D00',
        5000,
      )
    }
  },

  showToast: (title, detail, accent = '#00F0FF', durationMs = 3400) => {
    const id = ++toastSeq
    set({ toast: { id, title, detail, accent } })
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer)
    }
    toastTimer = window.setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null })
      }
      toastTimer = null
    }, durationMs)
  },

  dismissToast: (id) => {
    if (id === undefined || get().toast?.id === id) {
      set({ toast: null })
    }
  },
}))
