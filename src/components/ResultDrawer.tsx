import { useState } from 'react'
import {
  Box,
  Check,
  Code2,
  Download,
  PanelRightOpen,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { generateR3FCode } from '../ai/geminiCompiler'
import { trackingState } from '../engine/trackingState'
import { useStudioStore } from '../store/useStudioStore'

export function ResultDrawer() {
  const compileResult = useStudioStore((s) => s.compileResult)
  const drawerOpen = useStudioStore((s) => s.drawerOpen)
  const isCompiling = useStudioStore((s) => s.isCompiling)
  const materialOverrides = useStudioStore((s) => s.materialOverrides)
  const setDrawerOpen = useStudioStore((s) => s.setDrawerOpen)
  const updateMaterialOverrides = useStudioStore((s) => s.updateMaterialOverrides)
  const resetMaterialOverrides = useStudioStore((s) => s.resetMaterialOverrides)
  const triggerCompile = useStudioStore((s) => s.triggerCompile)
  const showToast = useStudioStore((s) => s.showToast)

  const [copied, setCopied] = useState(false)
  const [exporting, setExporting] = useState(false)

  if (!compileResult) return null

  const isGemini = compileResult.source === 'GEMINI_VISION'
  const model = compileResult.model
  const ui = compileResult.ui
  const is3D = compileResult.mode === '3D_OBJECT' && Boolean(model)
  const confidence = model?.confidence ?? 88
  const alternatives = model?.alternatives?.slice(0, 2) ?? []

  const handleCopyCode = async () => {
    const code = is3D && model
      ? generateR3FCode(model, materialOverrides)
      : ui?.reactCode ?? ''
    if (!code) return

    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      showToast(
        is3D ? 'R3F CODE COPIED' : 'REACT CODE COPIED',
        'Ready to paste directly into your project.',
        '#34D399',
      )
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      showToast('COPY BLOCKED', 'Clipboard permission denied in browser.', '#FF4D00')
    }
  }

  const handleExportGlb = () => {
    const group = trackingState.compiledGroup
    if (!group || !model || exporting) return

    setExporting(true)
    const exporter = new GLTFExporter()
    exporter.parse(
      group,
      (output) => {
        setExporting(false)
        if (!(output instanceof ArrayBuffer)) {
          showToast('EXPORT ERROR', 'GLB binary buffer was not returned.', '#FF4D00')
          return
        }
        const blob = new Blob([output], { type: 'model/gltf-binary' })
        const url = URL.createObjectURL(blob)
        const slug = model.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
        const a = document.createElement('a')
        a.href = url
        a.download = `${slug || 'aeroforge-model'}.glb`
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        showToast(
          'GLB EXPORTED',
          `Downloaded ${a.download} (${Math.round(output.byteLength / 1024)} KB).`,
          '#34D399',
        )
      },
      (err) => {
        setExporting(false)
        console.error('GLTFExporter failed:', err)
        showToast('EXPORT FAILED', 'Unable to serialize 3D meshes to GLB.', '#FF4D00')
      },
      { binary: true },
    )
  }

  const handleDownloadHtml = () => {
    if (!ui?.htmlPreview) return
    const blob = new Blob([ui.htmlPreview], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const slug = ui.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
    const a = document.createElement('a')
    a.href = url
    a.download = `${slug || 'aeroforge-ui'}.html`
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    showToast('HTML DOWNLOADED', `Saved ${a.download}.`, '#00F0FF')
  }

  // Collapsed reopen tab when drawer is closed
  if (!drawerOpen) {
    return (
      <button
        type="button"
        onClick={() => setDrawerOpen(true)}
        className="fixed top-16 right-4 z-30 flex items-center gap-2 rounded-full border border-white/15 bg-[#0B0D12] px-3 py-1.5 font-mono text-[10px] font-medium tracking-[0.12em] text-zinc-200 shadow-2xl transition hover:border-white/30 hover:text-white cursor-pointer"
      >
        <PanelRightOpen className="h-3.5 w-3.5 text-[#00F0FF]" />
        <span>INSPECTOR</span>
      </button>
    )
  }

  // Solid dark obsidian surface (no backdrop-blur) with isolation: isolate prevents WebGL compositor black screens
  return (
    <aside
      className="fixed top-[64px] right-3 bottom-3 z-30 flex w-[360px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0B0D12] shadow-[0_24px_60px_rgba(0,0,0,0.8)] sm:right-4 sm:bottom-4"
      style={{ isolation: 'isolate' }}
      aria-label="Compiled result inspector"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.14em]"
              style={{
                borderColor: isGemini ? 'rgba(52,211,153,0.4)' : 'rgba(0,240,255,0.35)',
                backgroundColor: isGemini
                  ? 'rgba(52,211,153,0.12)'
                  : 'rgba(0,240,255,0.1)',
                color: isGemini ? '#34D399' : '#00F0FF',
              }}
            >
              <Sparkles className="h-2.5 w-2.5" />
              {isGemini ? 'GEMINI VISION' : 'LOCAL ENGINE'}
            </span>
            {is3D && (
              <span className="rounded-full border border-[#C9A84C]/40 bg-[#C9A84C]/12 px-2 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.12em] text-[#E4C979]">
                AI INFERRED · {confidence}%
              </span>
            )}
            {!is3D && (
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[8.5px] tracking-[0.12em] text-zinc-400">
                INLINE UI
              </span>
            )}
          </div>
          <h2 className="mt-1.5 truncate font-display text-[15px] font-semibold text-zinc-100">
            {is3D ? model?.name : ui?.title}
          </h2>
          {is3D && model && (
            <div className="mt-0.5 font-mono text-[9.5px] text-zinc-500">
              {model.inferredIntent ? `${model.inferredIntent} · ` : ''}
              {model.dimensions}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Close inspector drawer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* 1-Click Alternative Chips (3D OBJECT mode — zero typing required) */}
      {is3D && alternatives.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.06] bg-[#07090D] px-4 py-2">
          <span className="font-mono text-[8.5px] tracking-[0.12em] text-zinc-500 uppercase">
            Ambiguous?
          </span>
          {alternatives.map((alt) => (
            <button
              key={alt}
              type="button"
              disabled={isCompiling}
              onClick={() =>
                void triggerCompile({ demoId: null, hintOverride: alt })
              }
              className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[9.5px] text-zinc-200 transition hover:border-[#00F0FF]/50 hover:bg-[#00F0FF]/12 hover:text-[#67E8F9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              Try: {alt}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {is3D && model ? (
          <div className="space-y-4">
            <p className="text-[11.5px] leading-relaxed text-zinc-400">
              {model.description}
            </p>

            {/* Live PBR Material Override Sliders */}
            <section className="rounded-xl border border-white/[0.07] bg-black/35 p-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[9.5px] font-medium tracking-[0.14em] text-zinc-300 uppercase">
                  Live Material Overrides
                </span>
                <button
                  type="button"
                  onClick={resetMaterialOverrides}
                  className="inline-flex items-center gap-1 font-mono text-[9px] text-zinc-500 transition hover:text-zinc-200 cursor-pointer"
                  title="Reset sliders"
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  RESET
                </button>
              </div>

              <div className="mt-3 space-y-3">
                <label className="block">
                  <div className="flex justify-between font-mono text-[9.5px] text-zinc-400">
                    <span>METALNESS</span>
                    <span className="text-zinc-200">
                      {Math.round(materialOverrides.metalness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={materialOverrides.metalness}
                    onChange={(e) =>
                      updateMaterialOverrides({
                        metalness: parseFloat(e.target.value),
                      })
                    }
                    className="studio-slider mt-1 w-full accent-[#C9A84C]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between font-mono text-[9.5px] text-zinc-400">
                    <span>ROUGHNESS</span>
                    <span className="text-zinc-200">
                      {Math.round(materialOverrides.roughness * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.04}
                    max={1}
                    step={0.01}
                    value={materialOverrides.roughness}
                    onChange={(e) =>
                      updateMaterialOverrides({
                        roughness: parseFloat(e.target.value),
                      })
                    }
                    className="studio-slider mt-1 w-full accent-[#00F0FF]"
                  />
                </label>

                <label className="block">
                  <div className="flex justify-between font-mono text-[9.5px] text-zinc-400">
                    <span>EMISSIVE GLOW</span>
                    <span className="text-zinc-200">
                      {materialOverrides.emissiveGlow.toFixed(1)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={2.4}
                    step={0.05}
                    value={materialOverrides.emissiveGlow}
                    onChange={(e) =>
                      updateMaterialOverrides({
                        emissiveGlow: parseFloat(e.target.value),
                      })
                    }
                    className="studio-slider mt-1 w-full accent-[#FF4D00]"
                  />
                </label>
              </div>
            </section>

            {/* Parts Manifest */}
            <section>
              <div className="mb-2 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-medium tracking-[0.14em] text-zinc-300 uppercase">
                  <Box className="h-3 w-3 text-[#C9A84C]" />
                  Assembly Manifest
                </span>
                <span className="rounded-full bg-white/[0.06] px-2 py-0.5 font-mono text-[9px] text-zinc-300">
                  {model.parts.length} parts
                </span>
              </div>
              <ul className="max-h-52 space-y-1 overflow-y-auto pr-1">
                {model.parts.map((part, idx) => (
                  <li
                    key={`${part.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-white/[0.05] bg-white/[0.025] px-2.5 py-1.5"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/20"
                        style={{ backgroundColor: part.material.color }}
                      />
                      <span className="truncate text-[11px] text-zinc-200">
                        {part.name}
                      </span>
                    </div>
                    <span className="ml-2 shrink-0 rounded bg-black/40 px-1.5 py-0.5 font-mono text-[8.5px] uppercase text-zinc-400">
                      {part.shape}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        ) : ui ? (
          <div className="flex flex-col gap-3">
            <p className="text-[11px] leading-relaxed text-zinc-400">
              {ui.summary}
            </p>
            {/* Contained fixed-height sandboxed iframe with self-contained inline CSS */}
            <iframe
              title={ui.title}
              srcDoc={ui.htmlPreview}
              sandbox="allow-scripts"
              className="h-[340px] w-full rounded-xl border border-white/10 bg-[#07080B]"
            />
          </div>
        ) : null}
      </div>

      {/* Footer Actions */}
      <div className="grid grid-cols-2 gap-2 border-t border-white/[0.08] bg-[#080A0F] p-3">
        <button
          type="button"
          onClick={() => void handleCopyCode()}
          className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 font-mono text-[9.5px] font-semibold tracking-[0.1em] text-zinc-100 transition hover:bg-white/[0.12] cursor-pointer whitespace-nowrap"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-[#34D399]" />
          ) : (
            <Code2 className="h-3.5 w-3.5 text-[#00F0FF]" />
          )}
          <span>{is3D ? 'COPY R3F CODE' : 'COPY REACT CODE'}</span>
        </button>

        {is3D ? (
          <button
            type="button"
            onClick={handleExportGlb}
            disabled={exporting}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#00F0FF] px-2.5 font-mono text-[9.5px] font-bold tracking-[0.1em] text-[#07080B] transition hover:brightness-110 disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? 'EXPORTING…' : 'EXPORT .GLB'}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#00F0FF] to-[#34D399] px-2.5 font-mono text-[9.5px] font-bold tracking-[0.1em] text-[#07080B] transition hover:brightness-110 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>DOWNLOAD .HTML</span>
          </button>
        )}
      </div>
    </aside>
  )
}
