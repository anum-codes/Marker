# Marker — Interactive 1-on-1 AI Whiteboard Instructor

Marker is an interactive one-on-one whiteboard and chalkboard instructor web application. Learners type or dictate any topic and are taught step by step through synchronized handwriting, hand-drawn diagrams, KaTeX equations, live code execution traces, interactive STEM/economics simulations, 3D scenes, geographic maps, neural voice-over, mid-lesson interruptions, misconception-aware checkpoints, and FSRS spaced repetition.

## Features
- **Synchronized Whiteboard Stage**: Deterministic timestamp-driven player (`requestAnimationFrame` + audio clock) coordinating stroke-by-stroke single-stroke handwriting, rough shapes, diagrams, and active pen gestures (`draw`, `write`, `circle`, `underline`, `highlight`, `point`, `step`, `erase`).
- **Dual Visual Surface**: Warm tactile paper whiteboard default (`#FAF8F3`) and high-contrast slate chalkboard mode (`#14191D`), plus RTL script support (Urdu, Arabic), OpenDyslexic-friendly reading toggle, reduced motion mode, captions, and WCAG 2.2 AA contrast.
- **Rich Visual Toolbox**:
  - Single-stroke SVG vector glyph handwriting + RTL clip-reveal
  - Flowcharts, comparison tables, timelines, and data plots
  - Step-by-step KaTeX equation derivations (`equation`)
  - Live interactive code walkthrough with call stack, variables, and output (`code_walk`)
  - 10 interactive parametric simulations (`seasons_orbit`, `wave_interference`, `pendulum_forces`, `projectile_motion`, `probability_distribution`, `sorting_algorithm`, `neural_forward_pass`, `cell_immune`, `supply_demand`, `optics_refraction`)
  - Three.js 3D models (`earth_tilt`, `water_molecule`, `dna_helix`, `geometric_solids`)
  - Geographic route & coordinate maps (`map`)
  - Strict allow-list sanitized vector SVG fallback (`vector_svg`)
- **Voice & Interruptions**: Neural Gemini TTS (`gemini-3.8-flash-lite-tts`) with PCM WAV energy-envelope word alignment, Web Speech API fallback, and mid-lesson text/voice interruptions that generate contextual mini-scenes before resuming cleanly.
- **Persistence & Spaced Repetition**: Firebase Authentication & Cloud Firestore persistence for lessons, concept mastery, misconception tags, and FSRS review cards.
- **PWA Installable**: Offline-ready service worker and web manifest via `vite-plugin-pwa`.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment secrets (see `.env.example`):
   - `GEMINI_API_KEY`: Server-side Gemini API key (never exposed to client bundles).
3. Run development server on port 3000:
   ```bash
   npm run dev
   ```
4. Run automated tests, typecheck, and production build:
   ```bash
   npm test
   npm run lint
   npm run build
   ```

## Push to GitHub & Deploy

1. Click **Save to GitHub** in AI Studio (or download the project and push with `git init && git add . && git commit -m "Initial commit"`).
2. Because this app includes an Express backend (`server.ts`) for `/api/*` routes, deploy from your GitHub repo to a Node.js host such as **Google Cloud Run**, **Render**, or **Railway**:
   - **Build command**: `npm install && npm run build`
   - **Start command**: `NODE_ENV=production npm start`
   - **Environment variables**: set `GEMINI_API_KEY` (and optional overrides from `.env.example`).
