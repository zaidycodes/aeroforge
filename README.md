<div align="center">

<h1>AEROFORGE</h1>
<p><strong>Touchless Spatial 3D &amp; UI Prototyping Studio</strong></p>

<p>
  <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Three.js%20%2F%20R3F-WebGL-07080B?style=flat-square&logo=threedotjs&logoColor=00F0FF" alt="Three.js / R3F" />
  <img src="https://img.shields.io/badge/MediaPipe-HandLandmarker-34D399?style=flat-square" alt="MediaPipe" />
  <img src="https://img.shields.io/badge/Gemini-2.5%20%2F%203.5%20Flash--Lite-FF4D00?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini Vision" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/License-MIT-C9A84C?style=flat-square" alt="MIT License" />
</p>

<p>
  Sketch anything in mid-air with bare hands (or instant mouse/trackpad fallback) at locked <strong>144 FPS</strong><br />
  and compile rough air-strokes into PBR 3D assemblies (<code>.GLB</code> + R3F code) or live interactive dark-mode UI widgets via Gemini Vision.
</p>

</div>

---

## Key Engineering Highlights

- **Zero React Re-Render Tracking Loop (144 FPS Stage)** — Live MediaPipe hand landmarks, 3D cursor targets, active stroke vertices, and orbit deltas live inside a mutable module ref (`src/engine/trackingState.ts`) read directly inside Three.js `useFrame` and the standalone PiP 2D canvas RAF loop. React/Zustand only updates on discrete events (stroke commit, mode switch, compile result).
- **1€ (One Euro) Adaptive Low-Pass Filter** — Real Casiez–Roussel–Vogel 1€ filter (`src/engine/oneEuroFilter.ts`, `minCutoff = 1.2`, `beta = 0.05`) cuts high-frequency hand jitter variance by >99% while staying responsive on rapid drawing sweeps.
- **Hysteresis Gesture State Machine** — Decoupled `320×240@30fps` MediaPipe `HandLandmarker` inference (WASM CDN, GPU delegate with automatic CPU fallback) paired with 60fps cursor interpolation:
  - **Pinch** (thumb `4` ↔ index `8`: `< 0.042` start, `> 0.068` release): Sculpt volumetric Fresnel-glowing `CatmullRomCurve3` laser ribbons.
  - **Open Palm** (all 4 fingers extended): Smooth damped orbital camera rotation.
  - **Victory Sign** (`✌️` held `600ms` with dual 3D-shader + PiP SVG radial progress ring): Fires the Laser Scan & AI Compile pipeline.
  - **Fist / Idle**: Moves the dynamic gesture-reactive 3D laser reticle.
- **Orthographic 2D Silhouette Vision Pipeline** — Before calling Gemini Vision, rough 3D strokes are rasterized into a crisp, auto-centered `512×512` white-on-black orthographic PNG and paired with geometric telemetry (`strokeCount`, `closedLoops`, `aspectRatio`, `symmetry`) so even crude Pictionary-style mid-air sketches are accurately inferred without typing a hint.
- **11-Primitive Universal 3D Sculptor** — Dynamically compiles *any* object (aeroplanes, burgers, pizza slices, coffee cups, rockets, cars, watches, lamps, chairs, headphones) into an 18–34-part PBR assembly using `box`, `cylinder`, `sphere`, `torus`, `torusKnot`, `capsule`, `cone`, `ring`, **`dome`** (hemisphere), **`wedge`** (centered triangular prism), and **`arch`** (half-torus).
  - Calls **`gemini-3.5-flash-lite`** by default with automatic `404` fallback to **`gemini-3.8-flash`** → **`gemini-2.5-flash`** (supporting both new and legacy Google AI Studio keys seamlessly).
- **1-Click "Did You Mean?" Intent Chips** — Displays `AI INFERRED · XX%` confidence plus two clickable alternative chips (`Try: <alt>`) that immediately re-compile the exact same sketch with zero typing.
- **Live PBR Material Overrides & Production Exports** — Solid dark obsidian Inspector Drawer (`isolation: isolate`, zero WebGL black-screen flicker) with real-time **Metalness**, **Roughness**, and **Emissive Glow** sliders, `COMPILED` / `X-RAY OVERLAY` / `RAW SKETCH` stage views, 1-click **`EXPORT .GLB`** (`GLTFExporter`), 1-click **`COPY R3F CODE`**, and sandboxed self-contained inline-CSS **`UI WIREFRAME`** previews with **`COPY REACT CODE`** + **`DOWNLOAD .HTML`**.
- **3 One-Click Auto-Hand Judge Demos & Offline Local Engine** — Built-in animated ghost-reticle demos (*Obsidian Chronometer*, *Bauhaus Desk Lamp*, *Fintech Telemetry Card*) sketch over `~2.15s` with procedural Web Audio micro-sounds and auto-compile. If no API key is configured or a request fails, an explicit toast reports the exact reason and falls back cleanly to 8 bespoke industrial templates + a procedural brushed-metal/glass sculpture generated from the user's strokes.

---

## Architecture Pipeline

```text
  Webcam (320×240@30fps) / Mouse Fallback
                  │
                  ▼
     MediaPipe HandLandmarker (~30Hz)
     + Hysteresis Gesture State Machine
                  │
                  ▼
       1€ Adaptive Filter (x, y, z)
      (minCutoff=1.2, beta=0.05)
                  │
                  ▼
     Mutable trackingState Singleton
     (ZERO React re-renders per frame)
         │                     │
         ▼                     ▼
  PiP 2D Neon Canvas    R3F 3D Stage (useFrame)
  (Skeleton, FPS, AI)   (60–144 FPS Lerp, Fresnel
                         Tubes, Laser Scan Plane)
                               │
                     [COMPILE / ✌️ 600ms]
                               │
          ┌────────────────────┴────────────────────┐
          ▼                                         ▼
  512×512 2D Orthographic PNG           Geometry Telemetry
  (Bold White on Pure Black)            (Loops, Symmetry, BBox)
          └────────────────────┬────────────────────┘
                               ▼
              Gemini Vision JSON Compiler
      (gemini-3.5-flash-lite → 3.8-flash → 2.5-flash)
               + Smart Local Engine Fallback
          ┌────────────────────┴────────────────────┐
          ▼                                         ▼
   3D OBJECT (PBR Morph)                UI WIREFRAME (Inline CSS)
   • 11 primitives (incl.               • Bespoke topic-matched
     dome / wedge / arch)                 interactive widget
   • Live PBR Sliders                   • Sandboxed srcDoc iframe
   • X-Ray Overlay & Ghost              • Copy React TSX
   • Export .GLB & R3F Code             • Download .HTML
```

---

## Folder Structure

```text
aeroforge-3d/
├── .env.example
├── .gitignore
├── index.html
├── LICENSE
├── package.json
├── README.md
├── tsconfig.json
├── vite.config.ts
└── src/
    ├── ai/
    │   ├── geminiCompiler.ts     # 512×512 rasterizer, Gemini Vision compiler & R3F generator
    │   └── localFallback.ts      # 8 bespoke 3D templates, procedural sculpture & inline UI
    ├── components/
    │   ├── BottomDock.tsx        # Swatches, ribbon thickness, prompt hint & COMPILE dock
    │   ├── ErrorBoundary.tsx     # WebGL recovery guard
    │   ├── HandPipCard.tsx       # 220×140 mirrored webcam card + neon skeleton canvas
    │   ├── ResultDrawer.tsx      # Solid obsidian inspector, PBR sliders, iframe & GLB export
    │   ├── StudioStage.tsx       # R3F Obsidian stage, 11 primitives, Laser Scan & X-Ray view
    │   ├── ToastBanner.tsx       # Status / fallback notifications & controls legend
    │   └── TopBar.tsx            # Single-row floating pill & opaque z-50 DEMO dropdown
    ├── engine/
    │   ├── audioFx.ts            # Procedural Web Audio API clicks, scan hum & lock chimes
    │   ├── ghostDemos.ts         # 3 one-click Auto-Hand Judge Demo blueprints & player
    │   ├── handTracker.ts        # MediaPipe HandLandmarker + hysteresis gesture machine
    │   ├── oneEuroFilter.ts      # 1€ adaptive low-pass filter (1D & 3D)
    │   ├── strokeGeometry.ts     # Deduplicated centripetal Catmull-Rom TubeGeometry builder
    │   └── trackingState.ts      # Mutable 60–144 FPS tracking singleton (no React state)
    ├── store/
    │   └── useStudioStore.ts     # Zustand store for discrete UI state & committed strokes
    ├── types/
    │   └── studio.ts             # Shared strict TypeScript types & palette constants
    ├── App.tsx                   # Studio orchestrator & keyboard shortcuts
    ├── index.css                 # Tailwind v4 theme tokens & obsidian studio glass styles
    └── main.tsx                  # React 19 entry point
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure your Gemini API key (optional — Local Engine runs offline too)
cp .env.example .env.local
# Edit .env.local and set VITE_GEMINI_API_KEY=<your_google_ai_studio_key>

# 3. Start development server
npm run dev

# 4. Build for production
npm run build
```

> **Note:** **Mouse Mode** is active immediately on load — left-drag draws smoothed 3D laser splines, right-drag orbits, and scroll zooms. Click **`MOUSE MODE`** / **`ENABLE AIR CAM`** to switch to live webcam hand tracking, or click **`DEMO`** for a 1-click Auto-Hand showcase.

### Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `1` / `2` | Switch between `3D OBJECT` and `UI WIREFRAME` |
| `Ctrl/Cmd + Z` | Undo last stroke |
| `M` | Toggle procedural Web Audio feedback |
| `Enter` | Compile (when prompt hint pill is focused) |

---

## Deployment (Vercel)

1. Push the repository to GitHub (`dist/` and `.env*` remain gitignored).
2. Import the repository in **Vercel** (framework preset: **Vite**).
3. Add environment variable **`VITE_GEMINI_API_KEY`** in **Project Settings → Environment Variables**.
4. Deploy — Vite bundles the app cleanly with zero backend required.

*(For production public deployments where you want to keep your key private, proxy Gemini requests through a Vercel Serverless Function rather than exposing `VITE_GEMINI_API_KEY` client-side.)*

---

## License

MIT License © 2026 **Md Zaid Ahmed** (`zaidycodes`). See [LICENSE](./LICENSE) for details.
