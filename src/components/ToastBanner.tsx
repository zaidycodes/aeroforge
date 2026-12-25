import { X } from 'lucide-react'
import { useStudioStore } from '../store/useStudioStore'

export function ToastBanner() {
  const toast = useStudioStore((s) => s.toast)
  const dismissToast = useStudioStore((s) => s.dismissToast)
  const inputMode = useStudioStore((s) => s.inputMode)
  const drawerOpen = useStudioStore((s) => s.drawerOpen)
  const hasCompileResult = useStudioStore((s) => Boolean(s.compileResult))

  const showBottomRightLegend = !(drawerOpen && hasCompileResult)

  return (
    <>
      {toast && (
        <div
          className={`pointer-events-none fixed bottom-[126px] z-40 flex justify-center px-3 transition-[left,right] duration-300 ${
            drawerOpen && hasCompileResult
              ? 'left-0 right-0 lg:left-[236px] lg:right-[376px]'
              : 'left-0 right-0'
          }`}
        >
          <div
            key={toast.id}
            className="pointer-events-auto flex max-w-[92vw] items-center gap-3 rounded-2xl border bg-[#0C0F16]/95 px-4 py-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.75)]"
            style={{ borderColor: `${toast.accent}55` }}
            role="status"
            aria-live="polite"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: toast.accent,
                boxShadow: `0 0 10px ${toast.accent}`,
              }}
            />
            <div className="min-w-0">
              <div className="font-mono text-[10px] font-semibold tracking-[0.14em] text-zinc-100">
                {toast.title}
              </div>
              <div className="mt-0.5 text-[11px] text-zinc-400">
                {toast.detail}
              </div>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="ml-1 rounded-full p-1 text-zinc-500 transition hover:bg-white/10 hover:text-zinc-200 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle contextual controls legend (bottom-right, hides cleanly when Inspector Drawer is open) */}
      {showBottomRightLegend && (
        <div className="pointer-events-none fixed right-4 bottom-4 z-20 hidden rounded-xl border border-white/[0.06] bg-[#0A0C12]/65 px-3 py-2 backdrop-blur-md lg:block">
          <div className="font-mono text-[8.5px] tracking-[0.14em] text-zinc-500">
            {inputMode === 'MOUSE' ? 'MOUSE CONTROLS' : 'GESTURE KEY'}
          </div>
          {inputMode === 'MOUSE' ? (
            <ul className="mt-1 space-y-0.5 font-mono text-[9.5px] text-zinc-300/90">
              <li>
                <span className="text-[#FF4D00]">LMB</span> Draw laser spline
              </li>
              <li>
                <span className="text-[#00F0FF]">RMB</span> Orbit stage
              </li>
              <li>
                <span className="text-zinc-400">SCR</span> Zoom depth
              </li>
            </ul>
          ) : (
            <ul className="mt-1 space-y-0.5 font-mono text-[9.5px] text-zinc-300/90">
              <li>
                <span className="text-[#FF4D00]">PINCH</span> Draw stroke
              </li>
              <li>
                <span className="text-[#00F0FF]">PALM</span> Orbit stage
              </li>
              <li>
                <span className="text-[#C9A84C]">✌️ 0.6s</span> AI Compile
              </li>
            </ul>
          )}
        </div>
      )}
    </>
  )
}
