import { GoogleGenAI } from '@google/genai'
import {
  generateLocalFallback,
  type StrokeSummary,
} from './localFallback'
import type {
  Compiled3DModel,
  CompiledPart,
  CompiledUI,
  CompileSource,
  DemoPresetId,
  MaterialOverrides,
  PartShape,
  StrokeData,
  StudioMode,
} from '../types/studio'

const ALLOWED_SHAPES = new Set<PartShape>([
  'box',
  'cylinder',
  'sphere',
  'torus',
  'torusKnot',
  'capsule',
  'cone',
  'ring',
  'dome',
  'wedge',
  'arch',
])

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-2.5-flash'] as const

const GEMINI_TIMEOUT_MS = 18000

function computeClosedLoops(strokes: readonly StrokeData[]): number {
  let count = 0
  for (const s of strokes) {
    const pts = s.points
    if (pts.length < 4) continue
    let pathLen = 0
    let minX = Infinity
    let maxX = -Infinity
    let minY = Infinity
    let maxY = -Infinity
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i]
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
      if (i > 0) {
        const prev = pts[i - 1]
        pathLen += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)
      }
    }
    const diag = Math.hypot(maxX - minX, maxY - minY)
    const start = pts[0]
    const end = pts[pts.length - 1]
    const closeDist = Math.hypot(end.x - start.x, end.y - start.y)
    if (pathLen > 0.55 && diag > 0.2 && closeDist < Math.max(0.28, diag * 0.3)) {
      count += 1
    }
  }
  return count
}

function computeSymmetry(strokes: readonly StrokeData[], cx: number, halfW: number): number {
  const bins = 8
  const left = new Array<number>(bins).fill(0)
  const right = new Array<number>(bins).fill(0)
  const inv = halfW > 0.05 ? 1 / halfW : 1
  for (const s of strokes) {
    for (const p of s.points) {
      const rel = (p.x - cx) * inv
      const idx = Math.min(bins - 1, Math.max(0, Math.floor(Math.abs(rel) * bins)))
      if (rel < 0) left[idx] += 1
      else right[idx] += 1
    }
  }
  let dot = 0
  let normL = 0
  let normR = 0
  for (let i = 0; i < bins; i += 1) {
    dot += left[i] * right[i]
    normL += left[i] * left[i]
    normR += right[i] * right[i]
  }
  if (normL === 0 || normR === 0) return 0
  return Number((dot / (Math.sqrt(normL) * Math.sqrt(normR))).toFixed(2))
}

export function summarizeStrokes(strokes: readonly StrokeData[]): StrokeSummary {
  if (strokes.length === 0) {
    return {
      strokeCount: 0,
      totalPoints: 0,
      dominantColor: '#00F0FF',
      width: 0,
      height: 0,
      depth: 0,
      aspectRatio: 1,
      closedLoops: 0,
      symmetry: 0,
    }
  }

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  let totalPoints = 0
  const colorCounts = new Map<string, number>()

  for (const s of strokes) {
    colorCounts.set(s.color, (colorCounts.get(s.color) ?? 0) + s.points.length)
    for (const p of s.points) {
      totalPoints += 1
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
      if (p.z < minZ) minZ = p.z
      if (p.z > maxZ) maxZ = p.z
    }
  }

  let dominantColor = '#00F0FF'
  let bestCount = -1
  for (const [hex, count] of colorCounts.entries()) {
    if (count > bestCount) {
      bestCount = count
      dominantColor = hex
    }
  }

  const width = Math.max(0.01, maxX - minX)
  const height = Math.max(0.01, maxY - minY)
  const depth = Math.max(0.01, maxZ - minZ)
  const closedLoops = computeClosedLoops(strokes)
  const symmetry = computeSymmetry(strokes, (minX + maxX) * 0.5, width * 0.5)

  return {
    strokeCount: strokes.length,
    totalPoints,
    dominantColor,
    width: Number(width.toFixed(2)),
    height: Number(height.toFixed(2)),
    depth: Number(depth.toFixed(2)),
    aspectRatio: Number((width / height).toFixed(2)),
    closedLoops,
    symmetry,
  }
}

/**
 * Generates a crisp, high-contrast 512x512 2D orthographic PNG of the user's strokes
 * (bold white strokes on pure black background, auto-centered and fitted to bounds)
 * so Gemini 2.5 Flash Vision recognizes even crude Pictionary-style air-sketches accurately.
 */
export function rasterizeStrokesTo512Png(
  strokes: readonly StrokeData[],
): string | null {
  if (typeof document === 'undefined' || strokes.length === 0) return null

  const SIZE = 512
  const PAD = 48
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, SIZE, SIZE)

  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const s of strokes) {
    for (const p of s.points) {
      if (p.x < minX) minX = p.x
      if (p.x > maxX) maxX = p.x
      if (p.y < minY) minY = p.y
      if (p.y > maxY) maxY = p.y
    }
  }

  const spanX = Math.max(0.05, maxX - minX)
  const spanY = Math.max(0.05, maxY - minY)
  const scale = (SIZE - PAD * 2) / Math.max(spanX, spanY)
  const cx = (minX + maxX) * 0.5
  const cy = (minY + maxY) * 0.5

  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 10
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (const s of strokes) {
    if (s.points.length < 2) continue
    ctx.beginPath()
    for (let i = 0; i < s.points.length; i += 1) {
      const p = s.points[i]
      const x = SIZE * 0.5 + (p.x - cx) * scale
      const y = SIZE * 0.5 - (p.y - cy) * scale
      if (i === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }

  const url = canvas.toDataURL('image/png')
  return url.startsWith('data:image/png;base64,')
    ? url.slice('data:image/png;base64,'.length)
    : null
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback
  return Math.min(max, Math.max(min, n))
}

function toVec3Tuple(
  raw: unknown,
  fallback: [number, number, number],
  min = -6,
  max = 6,
): [number, number, number] {
  if (!Array.isArray(raw) || raw.length < 3) return fallback
  return [
    clamp(raw[0], min, max, fallback[0]),
    clamp(raw[1], min, max, fallback[1]),
    clamp(raw[2], min, max, fallback[2]),
  ]
}

function safeHex(raw: unknown, fallback: string): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim()
  }
  return fallback
}

function sanitizeAlternatives(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map((v) => v.trim().slice(0, 28))
    .slice(0, 2)
}

function sanitizeCompiled3D(raw: unknown): Compiled3DModel | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (!Array.isArray(obj.parts) || obj.parts.length === 0) return null

  const parts: CompiledPart[] = []
  for (const entry of obj.parts.slice(0, 42)) {
    if (!entry || typeof entry !== 'object') continue
    const p = entry as Record<string, unknown>
    const shapeCandidate = String(p.shape ?? 'box') as PartShape
    const shape: PartShape = ALLOWED_SHAPES.has(shapeCandidate)
      ? shapeCandidate
      : 'box'
    const matRaw = (p.material && typeof p.material === 'object'
      ? p.material
      : {}) as Record<string, unknown>

    parts.push({
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : 'Part',
      shape,
      position: toVec3Tuple(p.position, [0, 0, 0], -3.2, 3.2),
      rotation: toVec3Tuple(p.rotation, [0, 0, 0], -Math.PI * 2, Math.PI * 2),
      scale: toVec3Tuple(p.scale, [0.5, 0.5, 0.5], 0.01, 3.2),
      material: {
        color: safeHex(matRaw.color, '#252E3D'),
        metalness: clamp(matRaw.metalness, 0, 1, 0.65),
        roughness: clamp(matRaw.roughness, 0.04, 1, 0.26),
        transmission: clamp(matRaw.transmission, 0, 0.95, 0),
        emissive: safeHex(matRaw.emissive, '#000000'),
        emissiveIntensity: clamp(matRaw.emissiveIntensity, 0, 2.5, 0.35),
      },
    })
  }

  if (parts.length === 0) return null

  const inferredIntent =
    typeof obj.inferredIntent === 'string' && obj.inferredIntent.trim()
      ? obj.inferredIntent.trim().slice(0, 34)
      : undefined
  const confidence =
    typeof obj.confidence === 'number' && Number.isFinite(obj.confidence)
      ? Math.round(Math.min(100, Math.max(0, obj.confidence)))
      : 88
  const alternatives = sanitizeAlternatives(obj.alternatives)

  return {
    name:
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim()
        : inferredIntent ?? 'Compiled Industrial Concept',
    category:
      typeof obj.category === 'string' && obj.category.trim()
        ? obj.category.trim()
        : 'Industrial Design',
    description:
      typeof obj.description === 'string' && obj.description.trim()
        ? obj.description.trim()
        : 'Synthesized multi-part PBR concept inferred from spatial air-sketch.',
    dimensions:
      typeof obj.dimensions === 'string' && obj.dimensions.trim()
        ? obj.dimensions.trim()
        : '240 × 240 × 180 mm',
    inferredIntent,
    confidence,
    alternatives,
    parts,
  }
}

function sanitizeCompiledUI(raw: unknown): CompiledUI | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.htmlPreview !== 'string' || !obj.htmlPreview.includes('<')) {
    return null
  }
  // Strip any external Tailwind CDN script tags if returned by model so sandbox stays self-contained
  const safeHtml = obj.htmlPreview.replace(
    /<script[^>]*cdn\.tailwindcss\.com[^>]*><\/script>/gi,
    '',
  )
  return {
    title:
      typeof obj.title === 'string' && obj.title.trim()
        ? obj.title.trim()
        : 'Synthesized UI Component',
    summary:
      typeof obj.summary === 'string' && obj.summary.trim()
        ? obj.summary.trim()
        : 'Interactive dark-mode component inferred from wireframe sketch.',
    htmlPreview: safeHtml,
    reactCode:
      typeof obj.reactCode === 'string' && obj.reactCode.trim()
        ? obj.reactCode
        : '// Self-contained HTML preview available via Download .HTML',
  }
}

function extractJson(text: string): unknown {
  const trimmed = text.trim()
  try {
    return JSON.parse(trimmed)
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
    if (fenced && fenced[1]) {
      return JSON.parse(fenced[1].trim())
    }
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1))
    }
    throw new Error('No valid JSON payload returned.')
  }
}

/** Airtight reading & trimming of VITE_GEMINI_API_KEY (strips accidental quotes/whitespace) */
function readGeminiApiKey(): string {
  const raw = import.meta.env.VITE_GEMINI_API_KEY
  if (typeof raw !== 'string') return ''
  return raw.trim().replace(/^["']+|["']+$/g, '').trim()
}

export interface CompileInput {
  mode: StudioMode
  strokes: readonly StrokeData[]
  canvas: HTMLCanvasElement | null
  promptHint: string
  demoId?: DemoPresetId | null
}

export interface CompileOutput {
  source: CompileSource
  model?: Compiled3DModel
  ui?: CompiledUI
  fallbackReason: string | null
}

export async function compileSpatialSketch(
  input: CompileInput,
): Promise<CompileOutput> {
  const summary = summarizeStrokes(input.strokes)
  const apiKey = readGeminiApiKey()

  // NEVER fail silently when key is missing
  if (!apiKey) {
    const reason = 'ADD VITE_GEMINI_API_KEY — using Local Engine'
    console.warn(`[AEROFORGE] ${reason}`)
    await new Promise((r) => window.setTimeout(r, 1150))
    const fallback = generateLocalFallback({
      mode: input.mode,
      strokes: input.strokes,
      summary,
      hint: input.promptHint,
      demoId: input.demoId,
    })
    return { source: 'LOCAL_ENGINE', fallbackReason: reason, ...fallback }
  }

  // Clean high-contrast 512x512 2D orthographic canvas image of user's bold white strokes on black
  const sketchBase64 = rasterizeStrokesTo512Png(input.strokes)

  const trimmedHint = input.promptHint.trim()
  const hintClause = trimmedHint
    ? `Optional user hint: "${trimmedHint}". Respect this intent closely.`
    : 'No text hint was provided. Infer the object strictly from the silhouette and geometry summary.'

  const summaryBlock = [
    `Stroke count: ${summary.strokeCount}`,
    `Total points: ${summary.totalPoints}`,
    `Closed loops detected: ${summary.closedLoops}`,
    `Aspect ratio (width/height): ${summary.aspectRatio}`,
    `Horizontal symmetry (0=asym, 1=mirror): ${summary.symmetry}`,
    `Bounding box (m): ${summary.width}W × ${summary.height}H × ${summary.depth}D`,
    `Dominant accent color: ${summary.dominantColor}`,
  ].join('\n')

  const systemPrompt =
    input.mode === '3D_OBJECT'
      ? `You are AEROFORGE's Universal 3D Industrial & Concept Sculptor.
The user sketched loosely in mid-air with their bare hand (rough, wobbly, incomplete like Pictionary).
You have ZERO category limits — you can dynamically infer and sculpt LITERALLY ANY real-world 3D object: aeroplanes, burgers, pizza slices, coffee cups, spaceships, sneakers, guitars, animals, buildings, cars, drones, watches, lamps, chairs, headphones, cameras, keyboards, furniture, or characters.

First infer the exact object from the high-contrast sketch silhouette + geometry summary (+ optional hint if provided).
Then autonomously compose ALL missing authentic details into a recognizable, cohesive **18-to-34-part** 3D PBR assembly centered at [0,0,0] spanning roughly [-1.25, 1.25].

Geometry summary:
${summaryBlock}
${hintClause}

Available primitive shapes (exact Three.js geometry axes):
- "box": unit cube [-0.5..0.5], scale [W, H, D]
- "cylinder": vertical Y radius 1 height 1, scale [radius, length, radius] (use for rods/arms/fuselages/pillars/cups)
- "sphere": unit radius 1, scale [rx, ry, rz]
- "dome": UPPER hemisphere (y >= 0, radius 1, DoubleSide) — ideal for burger buns (flip rotation.x=PI for bottom bun or bowl), canopies, domes, lampshades
- "wedge": centered triangular prism spanning [-0.5..0.5] (tip at +Y, flat base at -Y) — ideal for pizza slices, aeroplane wings, delta tail fins, roofs, ramps
- "arch": half-torus arc sweeping +X -> +Y -> -X (radius 1, tube 0.14) — ideal for mug handles (rotate Z=-PI/2), bridges, headphones, spoilers, rainbow arches
- "torus": full ring (radius 1, tube 0.088) — ideal for tires, bezels, donuts, rims
- "torusKnot": intricate sculpted knot — ideal for tourbillons, knots, abstract cores
- "capsule": vertical rounded cylinder — ideal for smooth pods, limbs, cushions
- "cone": vertical cone (tip +Y, base -Y, radius 1, height 1) — ideal for nosecones, ice cream cones, shades
- "ring": thin flat disc annulus (XY plane, DoubleSide) — ideal for glowing apertures, plates, lenses

Material realism guide:
- Food / organic / wood / fabric (burgers, pizza, buns, bread, sneakers, animals): matte tones, metalness 0.0–0.08, roughness 0.65–0.92, realistic warm food/organic colors (e.g. #C88A44 bun, #5E3524 patty, #E5B93A melted cheese, #4E9A38 lettuce, #C93A2B tomato/pepperoni).
- Aircraft / vehicles / gadgets / architecture: brushed aluminum/titanium (#CBD5E1, #94A3B8, #2A3344), metalness 0.80–0.96, roughness 0.16–0.32.
- Cockpits / screens / lenses / liquids: glass transmission 0.7–0.88, roughness 0.04–0.08.
- Subtle emissive accents only where appropriate (engine glow, headlights, nav beacons, screen glow).

Return ONLY valid JSON with this exact shape:
{
  "inferredIntent": "Short 1-3 word object label",
  "confidence": 0-100,
  "alternatives": ["Plausible Alt 1", "Plausible Alt 2"],
  "name": "Refined Concept Name",
  "category": "Domain · Style",
  "description": "Concise 1-sentence description",
  "dimensions": "e.g. 420 × 380 × 120 mm",
  "parts": [
    {
      "name": string,
      "shape": "box" | "cylinder" | "sphere" | "torus" | "torusKnot" | "capsule" | "cone" | "ring" | "dome" | "wedge" | "arch",
      "position": [number, number, number],
      "rotation": [number, number, number],
      "scale": [number, number, number],
      "material": {
        "color": "#RRGGBB",
        "metalness": 0..1,
        "roughness": 0.04..1,
        "transmission": 0..0.92,
        "emissive": "#RRGGBB",
        "emissiveIntensity": 0..2.2
      }
    }
  ]
}`
      : `You are AEROFORGE's Bespoke Spatial UI Wireframe compiler.
The user drew a crude mid-air UI wireframe (wobbly boxes, lines, icons, squiggles).
Generate a **100% bespoke, domain-matched, interactive dark-mode UI widget** that directly matches the user's sketch and topic!
Examples:
- "aeroplane" / flight sketch -> Live Flight Tracker Card (flight number, origin -> destination route bar, altitude/speed KPIs, gate/ETA toggle).
- "pizza" / food sketch -> Artisan Food Order & Customization Card (size selector, toppings toggles, live price total, Order button).
- "coffee" / cup sketch -> Pour-Over Brew Timer / Café Order Card (ratio controls, interactive timer start/pause).
- "music" / guitar / headphones -> Dark-mode Audio Player / Equalizer Widget.
- DO NOT reuse fintech/stock/trading copy unless the user's sketch or hint is explicitly about finance, crypto, or trading!

Geometry summary:
${summaryBlock}
${hintClause}

Return ONLY valid JSON with this exact shape:
{
  "title": string,
  "summary": string,
  "htmlPreview": "Complete self-contained HTML5 document using INLINE <style> CSS and vanilla <script> JS ONLY (NO external Tailwind CDN or external scripts). Background #07080B, clean obsidian card aesthetic, fits cleanly inside 320x310px with zero horizontal or vertical overflow, includes working interactive controls.",
  "reactCode": "Clean React + TypeScript + Tailwind JSX component matching the preview."
}`

  try {
    const ai = new GoogleGenAI({ apiKey })

    const contents = sketchBase64
      ? [
          {
            inlineData: {
              mimeType: 'image/png',
              data: sketchBase64,
            },
          },
          systemPrompt,
        ]
      : systemPrompt

    let rawText: string | undefined
    let lastModelErr: unknown = null

    for (const modelName of GEMINI_MODELS) {
      const controller = new AbortController()
      const timer = window.setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS)
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model: modelName,
            contents,
            config: {
              responseMimeType: 'application/json',
              temperature: 0.35,
            },
          }),
          new Promise<never>((_, reject) =>
            controller.signal.addEventListener('abort', () =>
              reject(new Error('Request timed out after 18s')),
            ),
          ),
        ])
        window.clearTimeout(timer)
        if (response.text) {
          rawText = response.text
          break
        }
        throw new Error(`Empty response from ${modelName}`)
      } catch (modelErr) {
        window.clearTimeout(timer)
        lastModelErr = modelErr
        const msg = modelErr instanceof Error ? modelErr.message : String(modelErr)
        // Only try next model alias on 404/NOT_FOUND availability errors
        if (!/404|NOT_FOUND|no longer available|not found/i.test(msg)) {
          throw modelErr
        }
        console.warn(`[AEROFORGE] Model ${modelName} unavailable, trying fallback model…`)
      }
    }

    if (!rawText) {
      throw lastModelErr ?? new Error('Empty response from Gemini')
    }
    const parsed = extractJson(rawText)

    if (input.mode === '3D_OBJECT') {
      const model = sanitizeCompiled3D(parsed)
      if (!model) throw new Error('Invalid 3D JSON schema returned')
      return { source: 'GEMINI_VISION', model, fallbackReason: null }
    }
    const ui = sanitizeCompiledUI(parsed)
    if (!ui) throw new Error('Invalid UI JSON schema returned')
    return { source: 'GEMINI_VISION', ui, fallbackReason: null }
  } catch (err) {
    const rawMsg =
      err instanceof Error ? err.message : String(err || 'Unknown API error')
    const shortReason = rawMsg.replace(/\s+/g, ' ').slice(0, 72)
    const fallbackReason = `GEMINI API ERROR: ${shortReason} — switched to Local Engine`
    console.error('[AEROFORGE] Gemini API compilation failed:', err)

    const fallback = generateLocalFallback({
      mode: input.mode,
      strokes: input.strokes,
      summary,
      hint: input.promptHint,
      demoId: input.demoId,
    })
    return { source: 'LOCAL_ENGINE', fallbackReason, ...fallback }
  }
}

function fmtTuple(t: [number, number, number]): string {
  return `[${t.map((v) => Number(v.toFixed(3))).join(', ')}]`
}

function shapeToJsx(shape: PartShape): string {
  switch (shape) {
    case 'cylinder':
      return `<cylinderGeometry args={[1, 1, 1, 32]} />`
    case 'sphere':
      return `<sphereGeometry args={[1, 28, 20]} />`
    case 'dome':
      return `<sphereGeometry args={[1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />`
    case 'wedge':
      return `<primitive object={WEDGE_GEOMETRY} attach="geometry" />`
    case 'arch':
      return `<torusGeometry args={[1, 0.14, 18, 48, Math.PI]} />`
    case 'torus':
      return `<torusGeometry args={[1, 0.088, 20, 64]} />`
    case 'torusKnot':
      return `<torusKnotGeometry args={[0.7, 0.22, 64, 12]} />`
    case 'capsule':
      return `<capsuleGeometry args={[1, 1.4, 12, 24]} />`
    case 'cone':
      return `<coneGeometry args={[1, 1, 36]} />`
    case 'ring':
      return `<ringGeometry args={[0.88, 1, 64]} />`
    default:
      return `<boxGeometry args={[1, 1, 1]} />`
  }
}

export function generateR3FCode(
  model: Compiled3DModel,
  overrides: MaterialOverrides,
): string {
  const safeName =
    model.name.replace(/[^a-zA-Z0-9]+/g, '').replace(/^[0-9]+/, '') ||
    'AeroforgeModel'
  const usesWedge = model.parts.some((p) => p.shape === 'wedge')
  const wedgeHeader = usesWedge
    ? `import * as THREE from 'three'

const WEDGE_GEOMETRY = (() => {
  const s = new THREE.Shape()
  s.moveTo(-0.5, -0.5)
  s.lineTo(0.5, -0.5)
  s.lineTo(0, 0.5)
  s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false })
  g.center()
  g.computeVertexNormals()
  return g
})()

`
    : ''

  const meshes = model.parts
    .map((part) => {
      const m = part.material
      const metalness = Number(
        Math.min(1, Math.max(0, m.metalness * 0.4 + overrides.metalness * 0.6)).toFixed(2),
      )
      const roughness = Number(
        Math.min(1, Math.max(0.04, m.roughness * 0.35 + overrides.roughness * 0.65)).toFixed(2),
      )
      const emissiveIntensity = Number(
        ((m.emissiveIntensity ?? 0.35) * overrides.emissiveGlow).toFixed(2),
      )
      const sideProp =
        part.shape === 'ring' || part.shape === 'dome'
          ? ' side={THREE.DoubleSide}'
          : ''
      const matTag =
        m.transmission > 0.05
          ? `<meshPhysicalMaterial color="${m.color}" roughness={${Math.min(0.08, roughness).toFixed(2)}} metalness={0.04} transmission={${m.transmission}} thickness={0.18} ior={1.48} transparent opacity={0.42}${sideProp} />`
          : `<meshStandardMaterial color="${m.color}" metalness={${metalness}} roughness={${roughness}} emissive="${m.emissive}" emissiveIntensity={${emissiveIntensity}}${sideProp} />`

      return `      {/* ${part.name} */}
      <mesh position={${fmtTuple(part.position)}} rotation={${fmtTuple(part.rotation)}} scale={${fmtTuple(part.scale)}}>
        ${shapeToJsx(part.shape)}
        ${matTag}
      </mesh>`
    })
    .join('\n')

  const needsThreeImport =
    !usesWedge && model.parts.some((p) => p.shape === 'ring' || p.shape === 'dome')
  const importLine = needsThreeImport ? `import * as THREE from 'three'\n\n` : ''

  return `// Generated by AEROFORGE Studio v1.0
// ${model.name} (${model.dimensions})
${importLine}${wedgeHeader}export function ${safeName}() {
  return (
    <group name="${safeName}">
${meshes}
    </group>
  )
}
`
}
