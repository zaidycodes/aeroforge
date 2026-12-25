import { Loader2, Sparkles, Trash2, Undo2, Wand2 } from 'lucide-react'
import { useStudioStore } from '../store/useStudioStore'
import { SWATCHES, THICKNESS_MAP } from '../types/studio'

export function BottomDock() {
  const color = useStudioStore((s) => s.color)
  const thickness = useStudioStore((s) => s.thickness)
  const strokeCount = useStudioStore((s) => s.strokes.length)
  const isCompiling = useStudioStore((s) => s.isCompiling)
  const inputMode = useStudioStore((s) => s.inputMode)
  const promptHint = useStudioStore((s) => s.promptHint)
  const mode = useStudioStore((s) => s.mode)
  const drawerOpen = useStudioStore((s) => s.drawerOpen)
  const hasCompileResult = useStudioStore((s) => Boolean(s.compileResult))
  const setColor = useStudioStore((s) => s.setColor)
  const cycleThickness = useStudioStore((s) => s.cycleThickness)
  const undoStroke = useStudioStore((s) => s.undoStroke)
  const clearStrokes = useStudioStore((s) => s.clearStrokes)
  const setPromptHint = useStudioStore((s) => s.setPromptHint)
  const triggerCompile = useStudioStore((s) => s.triggerCompile)

  const thicknessInfo = THICKNESS_MAP[thickness]
  const hasStrokes = strokeCount > 0
  const shiftForDrawer = drawerOpen && hasCompileResult

  return (
    <div
      className={`pointer-events-none fixed bottom-3.5 z-30 flex flex-col items-center gap-1.5 px-2 transition-[left,right] duration-300 sm:px-3 ${
        shiftForDrawer
          ? 'left-0 right-0 lg:left-[236px] lg:right-[376px]'
          : 'left-0 right-0'
      }`}
    >
      {/* Sleek translucent AIR CAM gesture legend bar */}
      {inputMode === 'AIR_CAM' && (
        <div className="flex items-center gap-2 rounded-full border border-[#34D399]/25 bg-[#07080B]/70 px-3 py-1 font-mono text-[9.5px] tracking-[0.06em] text-zinc-200 backdrop-blur-md">
          <span>
            <span className="text-[#FF4D00]">Pinch:</span> Draw
          </span>
          <span className="text-zinc-600">·</span>
          <span>
            <span className="text-[#00F0FF]">Open Palm:</span> Orbit
          </span>
          <span className="text-zinc-600">·</span>
          <span>
            <span className="text-[#C9A84C]">✌️ Hold:</span> Compile
          </span>
        </div>
      )}

      {/* Optional compact prompt-hint input pill */}
      <div
        className={`studio-glass-tight pointer-events-auto flex w-full items-center gap-2 rounded-full px-3 py-1 ${
          shiftForDrawer ? 'max-w-[360px]' : 'max-w-[390px]'
        }`}
      >
        <Wand2 className="h-3 w-3 shrink-0 text-zinc-500" />
        <input
          type="text"
          value={promptHint}
          onChange={(e) => setPromptHint(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !isCompiling) {
              e.preventDefault()
              void triggerCompile()
            }
          }}
          placeholder={
            mode === '3D_OBJECT'
              ? 'Optional hint: e.g. luxury watch, desk lamp, aero drone…'
              : 'Optional hint: e.g. analytics dashboard, fintech card…'
          }
          className="w-full bg-transparent text-[11px] text-zinc-100 placeholder-zinc-500 outline-none"
          aria-label="Optional compile prompt hint"
        />
        {promptHint && (
          <button
            type="button"
            onClick={() => setPromptHint('')}
            className="font-mono text-[9px] text-zinc-500 hover:text-zinc-200 cursor-pointer"
          >
            CLR
          </button>
        )}
      </div>

      {/* Primary Studio Dock */}
      <nav aria-label="Studio toolbar">
        <div
          className={`studio-glass pointer-events-auto flex items-center rounded-full py-1.5 ${
            shiftForDrawer
              ? 'gap-1.5 px-2 sm:px-2.5 xl:gap-2 xl:px-3'
              : 'gap-2 px-3 sm:gap-2.5 sm:px-3.5 sm:py-2'
          }`}
        >
          {/* 4 Signature Color Swatches */}
          <div
            className={`flex items-center ${
              shiftForDrawer ? 'gap-1 xl:gap-1.5' : 'gap-1.5 sm:gap-2'
            }`}
            role="radiogroup"
            aria-label="Stroke color"
          >
            {SWATCHES.map((swatch) => {
              const active = swatch.hex === color
              return (
                <button
                  key={swatch.hex}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`${swatch.name} stroke`}
                  onClick={() => setColor(swatch.hex)}
                  className={`relative flex items-center justify-center rounded-full transition-transform duration-150 hover:scale-110 cursor-pointer ${
                    shiftForDrawer ? 'h-6 w-6 xl:h-7 xl:w-7' : 'h-7 w-7'
                  }`}
                  title={`${swatch.name} (${swatch.hex})`}
                >
                  {active && (
                    <span
                      className="absolute inset-0 rounded-full border-2"
                      style={{
                        borderColor: swatch.hex,
                        boxShadow: `0 0 12px ${swatch.glow}`,
                      }}
                    />
                  )}
                  <span
                    className={`rounded-full transition-transform ${
                      shiftForDrawer ? 'h-3.5 w-3.5 xl:h-4 xl:w-4' : 'h-4 w-4'
                    }`}
                    style={{
                      backgroundColor: swatch.hex,
                      transform: active ? 'scale(0.88)' : 'scale(1)',
                      boxShadow: active
                        ? `0 0 10px ${swatch.glow}`
                        : `inset 0 1px 1px rgba(255,255,255,0.28)`,
                    }}
                  />
                </button>
              )
            })}
          </div>

          <span className="h-5 w-px bg-white/10" aria-hidden="true" />

          {/* Stroke Thickness Toggle */}
          <button
            type="button"
            onClick={cycleThickness}
            className={`flex h-8 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] transition hover:border-white/20 hover:bg-white/[0.09] cursor-pointer ${
              shiftForDrawer
                ? 'min-w-[56px] gap-1.5 px-2 xl:min-w-[68px] xl:gap-2 xl:px-2.5'
                : 'min-w-[70px] gap-2 px-2.5'
            }`}
            title="Cycle laser ribbon thickness (Fine / Std / Bold)"
          >
            <span className="flex h-4 w-4 items-center justify-center">
              <span
                className="rounded-full transition-all duration-150"
                style={{
                  width: thicknessInfo.dotSize,
                  height: thicknessInfo.dotSize,
                  backgroundColor: color,
                  boxShadow: `0 0 8px ${color}88`,
                }}
              />
            </span>
            <span className="font-mono text-[9.5px] font-medium tracking-[0.1em] text-zinc-200 xl:text-[10px]">
              {thicknessInfo.label}
            </span>
          </button>

          <span className="h-5 w-px bg-white/10" aria-hidden="true" />

          {/* Undo & Clear */}
          <div className="flex items-center gap-0.5 xl:gap-1">
            <button
              type="button"
              onClick={undoStroke}
              disabled={!hasStrokes}
              className={`flex items-center justify-center rounded-full border border-transparent text-zinc-300 transition hover:border-white/15 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer ${
                shiftForDrawer ? 'h-7 w-7 xl:h-8 xl:w-8' : 'h-8 w-8'
              }`}
              title="Undo last stroke (Ctrl/Cmd+Z)"
              aria-label="Undo last stroke"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => clearStrokes()}
              disabled={!hasStrokes}
              className={`flex items-center justify-center rounded-full border border-transparent text-zinc-300 transition hover:border-[#FF4D00]/35 hover:bg-[#FF4D00]/12 hover:text-[#FF7A40] disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer ${
                shiftForDrawer ? 'h-7 w-7 xl:h-8 xl:w-8' : 'h-8 w-8'
              }`}
              title="Clear stage & compiled result"
              aria-label="Clear all strokes"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Glowing Primary COMPILE Button */}
          <button
            type="button"
            onClick={() => void triggerCompile()}
            disabled={isCompiling}
            className={`group relative flex h-9 items-center rounded-full bg-gradient-to-r from-[#FF4D00] via-[#FF661A] to-[#C9A84C] font-mono font-semibold text-[#07080B] shadow-[0_0_24px_rgba(255,77,0,0.45),inset_0_1px_0_rgba(255,255,255,0.45)] transition hover:brightness-110 active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 cursor-pointer whitespace-nowrap ${
              shiftForDrawer
                ? 'gap-1.5 px-3 text-[10px] tracking-[0.11em] xl:gap-2 xl:px-4 xl:text-[11px] xl:tracking-[0.14em]'
                : 'gap-2 px-4 text-[11px] tracking-[0.14em]'
            }`}
            title="Compile with Gemini Vision (or hold ✌️ for 600ms)"
          >
            {isCompiling ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 transition-transform group-hover:rotate-12" />
            )}
            <span>{isCompiling ? 'SCANNING' : 'COMPILE'}</span>
            {hasStrokes && !isCompiling && (
              <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-[9px] font-bold leading-none text-[#07080B]">
                {strokeCount}
              </span>
            )}
          </button>
        </div>
      </nav>
    </div>
  )
}
