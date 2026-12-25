import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Box,
  Camera,
  ChevronDown,
  LayoutGrid,
  MousePointer2,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useStudioStore } from '../store/useStudioStore'
import { DEMO_PRESETS, type DemoPresetId } from '../types/studio'

interface TopBarProps {
  onToggleInputMode: () => void
  onSelectDemo: (id: DemoPresetId) => void
}

export function TopBar({ onToggleInputMode, onSelectDemo }: TopBarProps) {
  const mode = useStudioStore((s) => s.mode)
  const inputMode = useStudioStore((s) => s.inputMode)
  const cameraStatus = useStudioStore((s) => s.cameraStatus)
  const muted = useStudioStore((s) => s.muted)
  const isCompiling = useStudioStore((s) => s.isCompiling)
  const setMode = useStudioStore((s) => s.setMode)
  const toggleMute = useStudioStore((s) => s.toggleMute)

  const [demoOpen, setDemoOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const closeMenu = useCallback(() => setDemoOpen(false), [])

  useEffect(() => {
    if (!demoOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeMenu()
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu()
    }
    window.addEventListener('mousedown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [demoOpen, closeMenu])

  const isAirCam = inputMode === 'AIR_CAM'
  const statusDotColor =
    cameraStatus === 'active'
      ? '#34D399'
      : cameraStatus === 'loading'
        ? '#C9A84C'
        : cameraStatus === 'denied' || cameraStatus === 'error'
          ? '#FF4D00'
          : '#64748B'

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3.5 z-40 flex justify-center px-2 sm:px-3">
      <div className="studio-glass pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 rounded-full px-2.5 py-1.5 whitespace-nowrap sm:gap-2 sm:px-3.5">
        {/* Brand Wordmark */}
        <div className="flex shrink-0 items-center gap-1.5 pr-0.5 sm:gap-2 sm:pr-1">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#FF4D00] shadow-[0_0_10px_rgba(255,77,0,0.9)]"
            aria-hidden="true"
          />
          <span className="font-display text-[12px] font-bold tracking-[0.16em] text-zinc-100 sm:text-[13px] sm:tracking-[0.18em]">
            AEROFORGE
          </span>
          <span className="hidden rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[9px] font-medium tracking-[0.14em] text-zinc-400 lg:inline-block">
            STUDIO v1.0
          </span>
        </div>

        <span className="h-4 w-px shrink-0 bg-white/10" aria-hidden="true" />

        {/* Mode Toggle: 3D OBJECT | UI WIREFRAME */}
        <div
          className="flex shrink-0 items-center rounded-full border border-white/[0.08] bg-black/35 p-0.5"
          role="group"
          aria-label="Workspace mode"
        >
          <button
            type="button"
            onClick={() => setMode('3D_OBJECT')}
            className={`flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[9.5px] font-medium tracking-[0.09em] transition whitespace-nowrap cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px] ${
              mode === '3D_OBJECT'
                ? 'bg-white/[0.13] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Box className="h-3 w-3 shrink-0" />
            <span className="hidden sm:inline">3D OBJECT</span>
            <span className="sm:hidden">3D</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('UI_WIREFRAME')}
            className={`flex items-center gap-1 rounded-full px-2 py-1 font-mono text-[9.5px] font-medium tracking-[0.09em] transition whitespace-nowrap cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px] ${
              mode === 'UI_WIREFRAME'
                ? 'bg-[#00F0FF]/18 text-[#00F0FF] shadow-[inset_0_0_0_1px_rgba(0,240,255,0.3)]'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <LayoutGrid className="h-3 w-3 shrink-0" />
            <span className="hidden sm:inline">UI WIREFRAME</span>
            <span className="sm:hidden">UI</span>
          </button>
        </div>

        <span className="hidden h-4 w-px shrink-0 bg-white/10 sm:block" aria-hidden="true" />

        {/* Input Mode Switch: AIR CAM | MOUSE MODE */}
        <button
          type="button"
          onClick={onToggleInputMode}
          className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 font-mono text-[9.5px] font-medium tracking-[0.09em] transition whitespace-nowrap cursor-pointer sm:gap-1.5 sm:px-2.5 sm:text-[10px] ${
            isAirCam
              ? 'border-[#34D399]/40 bg-[#34D399]/12 text-[#34D399] hover:bg-[#34D399]/20'
              : 'border-white/10 bg-white/[0.05] text-zinc-200 hover:border-white/20 hover:bg-white/[0.09]'
          }`}
          title="Switch between webcam hand tracking and mouse/trackpad drawing"
        >
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{
              backgroundColor: isAirCam ? statusDotColor : '#94A3B8',
              boxShadow: isAirCam ? `0 0 8px ${statusDotColor}` : 'none',
            }}
          />
          {isAirCam ? (
            <Camera className="h-3 w-3 shrink-0" />
          ) : (
            <MousePointer2 className="h-3 w-3 shrink-0" />
          )}
          <span className="hidden md:inline">
            {isAirCam ? 'AIR CAM' : 'MOUSE MODE'}
          </span>
          <span className="md:hidden">{isAirCam ? 'CAM' : 'MOUSE'}</span>
        </button>

        {/* Auto-Hand Judge Demos Dropdown */}
        <div ref={menuRef} className="relative shrink-0">
          <button
            type="button"
            disabled={isCompiling}
            onClick={() => setDemoOpen((o) => !o)}
            className={`flex items-center gap-1 rounded-full border px-2 py-1 font-mono text-[9.5px] font-medium tracking-[0.09em] transition whitespace-nowrap cursor-pointer disabled:opacity-50 sm:gap-1.5 sm:px-2.5 sm:text-[10px] ${
              demoOpen
                ? 'border-[#C9A84C]/60 bg-[#C9A84C]/22 text-[#F5D887]'
                : 'border-[#C9A84C]/30 bg-[#C9A84C]/10 text-[#E4C979] hover:border-[#C9A84C]/55 hover:bg-[#C9A84C]/18'
            }`}
            aria-haspopup="menu"
            aria-expanded={demoOpen}
            title="Play 1-click Auto-Hand Judge Demo"
          >
            <Play className="h-2.5 w-2.5 shrink-0 fill-current" />
            <span>DEMO</span>
            <ChevronDown
              className={`h-3 w-3 shrink-0 transition-transform ${
                demoOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {demoOpen && (
            <div
              role="menu"
              className="absolute right-0 top-[calc(100%+10px)] z-50 w-64 overflow-hidden rounded-2xl border border-white/15 bg-[#0B0D12] p-1.5 shadow-2xl whitespace-normal"
            >
              <div className="px-2.5 py-1.5 font-mono text-[9px] font-medium tracking-[0.16em] text-zinc-500 uppercase">
                Auto-Hand Judge Demos
              </div>
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    closeMenu()
                    onSelectDemo(preset.id)
                  }}
                  className="group flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/[0.07] cursor-pointer"
                >
                  <span
                    className="mt-1 h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: preset.accent,
                      boxShadow: `0 0 8px ${preset.accent}`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[11.5px] font-semibold text-zinc-100 group-hover:text-white">
                        {preset.label}
                      </span>
                      <span
                        className="shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[8px] font-semibold tracking-[0.12em]"
                        style={{
                          borderColor: `${preset.accent}55`,
                          color: preset.accent,
                          backgroundColor: `${preset.accent}14`,
                        }}
                      >
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] leading-snug text-zinc-400">
                      {preset.description}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Subtle Web Audio Mute Toggle (never wraps to row 2) */}
        <button
          type="button"
          onClick={toggleMute}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-300 transition hover:border-white/20 hover:bg-white/[0.09] hover:text-white cursor-pointer"
          aria-label={muted ? 'Unmute audio feedback' : 'Mute audio feedback'}
          title={muted ? 'Unmute micro-sounds (M)' : 'Mute micro-sounds (M)'}
        >
          {muted ? (
            <VolumeX className="h-3.5 w-3.5 text-zinc-500" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </header>
  )
}
