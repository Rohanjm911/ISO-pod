<div align="center">

<img src="web/app/public/logo.png" alt="ISO pod Logo" width="112" height="112" />

# ISO pod

**Pure Sound. Pocket Hi-Fi.**  
Open-source, multi-source Hi-Fi music streaming web app built for iOS, Android, tablets, and desktop browsers — zero subscriptions required.

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg?style=flat-square)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React 19](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![pnpm](https://img.shields.io/badge/pnpm-F69220?style=flat-square&logo=pnpm&logoColor=white)](https://pnpm.io/)

[Overview](#overview) · [Features](#features) · [Architecture](#audio-pipeline--architecture) · [Project Structure](#project-structure) · [Quick Start](#quick-start) · [Deployment](#deployment) · [Changelog](CHANGELOG.md)

</div>

---

## Overview

**ISO pod** combines built-in **Hi-Res Lossless FLAC** fetching, **USB DAC** bit-transparent routing, **beat-matched AutoMix**, **26 rainbow visualizers**, **25 lyric reveal effects**, and **6 full-app UI themes** in a fast, installable PWA.

- **Multi-Source Audio:** Built-in Hi-Res Lossless FLAC (`HI_RES_LOSSLESS` / `24-bit`), YouTube Music, Audius (`320 kbps`), iTunes charts, and custom audio addons.
- **Hardware-First Output:** Cross-platform USB DAC `setSinkId` routing (`44.1–192 kHz`), DAC Direct Mode (EQ/DSP bypass), Unity Volume Lock (`0 dB`), Bluetooth AVRCP controls, and background playback on iOS, iPadOS, Android, and desktop.
- **Personalization & Insights:** 6 switchable UI modes (**Glassmorphism**, **Neo-Brutalism**, **Editorial Magazine**, **Bento Grids**, **Retro iPod**, **Anime Studio**), Replay & Listening Stats (`/replay`), and an adaptive local taste engine.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend & UI** | React 19, TypeScript, Tailwind CSS v4, React Router, Lucide Icons |
| **State & Storage** | Zustand, TanStack Query, IndexedDB (`idb`), CacheStorage |
| **Audio & DSP** | Web Audio API, Shaka Player, HLS.js, ONNX Runtime Web, Essentia.js, Signalsmith Stretch |
| **Edge, Backend & Tooling** | Vite, Vitest, pnpm workspaces, Vercel Edge Functions, Cloudflare Workers, Go (Listen Together) |

---

## Features

### Audio, Hardware & Playback
- **Hi-Res Lossless & USB DAC:** Zero-setup Auto FLAC resolver, `setSinkId` routing for USB-C dongles and desktop DACs (`AB13X`, `CX31993`, `CS43131`, `ES90xx`, `AKM`), auto-switch on hotplug, DAC Direct Mode, and Unity Volume Lock (`0 dB`).
- **Bluetooth & Background Play:** Bluetooth connect/disconnect detection (filtering `HFP`/`Hands-Free` drops), BLE GATT battery readout, MediaSession AVRCP controls, `navigator.audioSession.type = 'playback'` for iOS/iPadOS 17+, and inaudible `8 kHz` PCM keep-alive.
- **AutoMix, Crossfade & Studio DSP:** Beat-phase aligned AutoMix (`6s` default), `0s–12s` crossfade slider, **Slowed + Reverb**, **Nightcore**, `0.70x–1.50x` playback speed, synthesized **Studio Reverb**, **Smart Volume Leveling**, and a **10-Band EQ** (`32 Hz – 16 kHz`) with 14 presets and JSON import/export.

### Visuals, Lyrics & Themes
- **6 UI Modes & Ambient Glow:** Switch between **Glassmorphism**, **Neo-Brutalism**, **Editorial Magazine**, **Bento Grids**, **Retro iPod**, and **Anime Studio**, each with locked palettes, custom typography, theme-matched boot chimes, and **Ambient Album Glow** (`Intensity` & `Blur` controls).
- **Word-Timed Lyrics & 25 Reveal FX:** Keyless Spotify/Musixmatch fallbacks, **English & Hinglish** translation, per-song sync offset (`-100ms / +100ms`), `1080×1080` **Share Lyric Quote Card (PNG)** export, and 25 text reveal animations.
- **26 Rainbow Visualizers:** Beat-synced canvas visualizers (`bars`, `wave`, `particles`, `aurora`, `dna`, `kaleidoscope`, `galaxy`, and more) with `document.hidden` battery pause.

### Discovery, Queue, Widgets & Social
- **Adaptive Taste Engine & Replay (`/replay`):** Tracks completions (`>= 72%`), early skips (`< 35%`), favorites, and time-of-day habits to power **Your Sound**, **On Repeat**, and same-genre **Endless Radio**.
- **Smart Queue & Playlists:** Smart Shuffle (Space Artists), Remove Duplicates, Sort by Title/Artist/Duration, Save Queue as Playlist, Library Backup/Restore (`.json`), One-Tap Mood Mixes, and built-in Spotify/YTM/Deezer/Apple playlist importing.
- **Listen Together & Diagnostics:** Real-time party playback sync (Go WebSocket server), Discord Rich Presence, Sleep Timer (20s fade-out), Picture-in-Picture, and an in-app **Report a Bug** modal.

> Full chronological history of all 76 milestones is available in [CHANGELOG.md](CHANGELOG.md).

---

## Gestures, Widgets & Shortcuts

### Touch & Mouse Gestures

| Surface | Swipe Left / Right | Swipe Up | Swipe Down | Double-Tap | Mouse Wheel |
|---|---|---|---|---|---|
| **Mobile Pill** (`MobilePlayerBar`) | Next / Previous | Open Full-Screen | — | — | — |
| **Desktop / Tablet Pill** (`PlayerBar`) | Next / Previous | Open Full-Screen | Toggle Lyrics | Play / Pause | Volume ± |
| **Full-Screen Player** | Next / Previous | Toggle Lyrics | Close Full-Screen | Play / Pause | Volume ± |
| **Home-Screen Widget** (`/widget`) | Next / Previous | Open Full-Screen | — | Play / Pause | Volume ± |

### Global Keyboard Shortcuts (`?` for Cheat-Sheet)

| Key | Action | Key | Action |
| :---: | :--- | :---: | :--- |
| `Space` | Play / Pause | `←` / `→` | Seek `-10s` / `+10s` |
| `M` | Mute / Unmute | `L` | Toggle Lyrics Panel |
| `Q` | Toggle Up Next Queue | `F` | Toggle Full-Screen Player |
| `S` | Toggle Shuffle | `/` | Focus Search |

### Home-Screen Widgets (`/widget`)
- **Now Playing Widget** (`/widget?mode=player&lyrics=1`): Compact card with artwork, transport controls, Live Synced Lyrics toggle, and gestures.
- **Mood Mixes Widget** (`/widget?mode=moods`): One-tap **Late Night**, **Workout**, **Chill Drive**, **Focus**, and **Feel Good** stations.
- Pin via Safari **Share → Add to Home Screen** (iOS/iPadOS) or Chrome **⋮ → Add to Home screen** / PWA App Shortcuts (Android).

---

## Audio Pipeline & Architecture

### Stream Resolution Priority
```text
Track Request
  ├─► 1. Custom Audio Addons (24-bit Hi-Res / FLAC priority)
  ├─► 2. Built-in Hi-Res Lossless (HI_RES_LOSSLESS → LOSSLESS)
  ├─► 3. YouTube Music (highest bitrate DASH: FLAC/ALAC → 256k AAC → Opus)
  └─► 4. Audius (320 kbps MP3) / iTunes Fallback
```

### Audio DSP & Routing Flow

```mermaid
flowchart LR
  S["Stream Source (FLAC / YouTube / Audius)"] --> EQ["10-Band EQ + Bass Boost"]
  EQ --> FX["Speed (0.7x–1.5x) + Studio Reverb + Loudness Leveling"]
  FX --> XF["0s–12s Crossfade / Beat-Matched AutoMix"]
  XF --> DAC["Auto USB DAC / Bluetooth Stereo (setSinkId / Direct Mode)"]
```

---

## Project Structure

```text
ISO-pod/
├── api/                  # Vercel Edge Functions (/api/proxy, /api/feedback)
├── backend/              # Go WebSocket server for Listen Together
├── web/
│   ├── app/              # Main React + Vite PWA (@bitchord/app)
│   ├── extension/        # Browser extension for direct/CORS-free fetching (@bitchord/extension)
│   ├── shared/           # Shared bridge protocol & types (@bitchord/shared)
│   ├── ios-proxy/        # Cloudflare Worker proxy for iOS/Safari
│   ├── api/              # Mirror of root Vercel Edge Functions
│   └── fixtures/         # Recorded API fixtures for tests
├── vercel.json           # Root Vercel build, rewrites & security headers
├── CHANGELOG.md          # Full 76-milestone changelog
└── LICENSE               # GNU GPL v3.0
```

---

## Quick Start

**Prerequisites:** Node.js `>= 22`, `pnpm` (or `npx pnpm@9.15.9`), and Go (optional, only for `backend/`).

```bash
# 1. Clone the repository
git clone https://github.com/theRedDragonEmperor/ISO-pod.git
cd ISO-pod

# 2. Install workspace dependencies
npx --yes pnpm@9.15.9 --dir web install

# 3. Start the local development server
npx --yes pnpm@9.15.9 --dir web dev
# → http://127.0.0.1:5173
```

### Development & Verification

```bash
# Typecheck all workspace packages (shared, extension, app)
npx --yes pnpm@9.15.9 --dir web typecheck

# Run full web test suite (35 test files, 248 tests)
npx --yes pnpm@9.15.9 --dir web test

# Production build
npx --yes pnpm@9.15.9 --dir web build

# Go backend tests (from backend/)
cd backend && go test ./...
```

---

## Deployment

### 1. Frontend & Edge Functions (Vercel)
Root [vercel.json](vercel.json) is preconfigured to install and build `@bitchord/app` (`web/app/dist`), route `/api/*` to Edge Functions (`api/proxy.js`, `api/feedback.js`), and serve SPA fallbacks.
- Optional env vars: `GITHUB_FEEDBACK_TOKEN`, `GITHUB_FEEDBACK_REPO`, `GITHUB_FEEDBACK_BRANCH` (for `/api/feedback`).

### 2. iOS CORS Proxy (Cloudflare Workers)
Deploy `web/ios-proxy/worker.js` using Wrangler:
```bash
cd web/ios-proxy
npx wrangler deploy
```

### 3. Listen Together Server (Go / Render)
Use [backend/render.yaml](backend/render.yaml) (single instance, `go build -o server .`, health check `/healthz`) or run locally:
```bash
cd backend
go run .
```

---

## Security

- **HTTP Security Headers:** [vercel.json](vercel.json) enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, and `Permissions-Policy` (with `usb=(self)` for WebUSB DACs).
- **Edge Proxy Hardening (`/api/proxy`):** Enforces `https:` only, host allowlisting, manual redirect validation (up to 3 hops), URL/body/range size caps, `Set-Cookie` header stripping, and sliding-window per-IP rate limiting.
- **Input & Import Validation:** `/api/feedback` enforces a `64 KB` payload cap and Markdown/HTML escaping; library backup (`.json`) and EQ preset (`.json`) imports enforce size caps, schema/numeric clamping, and safe image URL schemes.

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Verify changes: `npx --yes pnpm@9.15.9 --dir web typecheck && npx --yes pnpm@9.15.9 --dir web test`
4. Open a Pull Request

---

## License

GNU General Public License v3.0 — see [LICENSE](LICENSE) for details.
