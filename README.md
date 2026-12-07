<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=180&section=header&text=ISO%20pod&fontSize=46&fontColor=fff&animation=twinkling&fontAlignY=32&desc=Pure%20Sound.%20Pocket%20Hi-Fi.%20%E2%80%A2%20Hi-Res%20Lossless%20%E2%80%A2%20Seamless%20Playback&descAlignY=54&descSize=16&descColor=ccc"/>

<img src="web/app/public/logo.png" alt="ISO pod Logo" width="116" height="116"/>

### **ISO pod** — *Pure Sound. Pocket Hi-Fi.*

<a href="#-features">
  <img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=600&size=18&duration=2600&pause=900&color=FA243C&center=true&vCenter=true&width=720&lines=Pure+Sound.+Pocket+Hi-Fi.;Built-in+Hi-Res+Lossless+FLAC+%E2%80%A2+Auto+USB+DAC+%26+Bluetooth;Slowed+%2B+Reverb+%E2%80%A2+Nightcore+%E2%80%A2+0s%E2%80%9312s+Crossfade+%E2%80%A2+AutoMix;Touch+Gestures+%26+Home-Screen+Widgets+for+iOS+%26+Android;26+Rainbow+Visualizers+%E2%80%A2+25+Lyric+FX+%E2%80%A2+60%2F120fps+Spring+Motion" alt="ISO pod Animated Highlights" />
</a>

[![GitHub Stars](https://img.shields.io/github/stars/theRedDragonEmperor/ISO-pod?style=for-the-badge&logo=github&color=gold)](https://github.com/theRedDragonEmperor/ISO-pod/stargazers)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![pnpm](https://img.shields.io/badge/pnpm-F69220?style=for-the-badge&logo=pnpm&logoColor=white)](https://pnpm.io/)

<p>
  <a href="#-what-is-iso-pod">Overview</a> &bull;
  <a href="#-tech-stack">Tech Stack</a> &bull;
  <a href="#-features">Features</a> &bull;
  <a href="#-audio-pipeline--architecture">Architecture</a> &bull;
  <a href="#-installation">Installation</a> &bull;
  <a href="#-usage">Usage</a> &bull;
  <a href="#-development">Development</a>
</p>

</div>

---

## ✨ What is ISO pod?

**ISO pod** (*Pure Sound. Pocket Hi-Fi.*) is an open-source, multi-source Hi-Fi music streaming web app built on **BitChord**, engineered for **iOS**, **Android**, tablets, and desktop browsers — with zero subscriptions required. It combines built-in **Hi-Res Lossless FLAC** fetching, **USB DAC** bit-transparent routing, **Apple Music-style beat-matched AutoMix**, **26 rainbow beat visualizers**, **25 lyric reveal animations**, and **6 full-app UI themes**.

> **At a Glance:**
> - **Sources:** Built-in Hi-Res Lossless FLAC, YouTube Music, Audius (320 kbps), iTunes charts, plus custom Hi-Res Audio Addons.
> - **Hardware Audio:** Cross-platform USB DAC `setSinkId` routing (`44.1–192 kHz`), DAC Direct Mode (EQ/DSP bypass), Unity Volume Lock (`0 dB`), Bluetooth AVRCP hardware controls, and background playback for iPhone, iPad, PC & Laptop.
> - **Personalization:** 6 switchable UI styles (**Glassmorphism**, **Neo-Brutalism**, **Editorial Magazine**, **Bento Grids**, **Retro iPod**, **Anime Studio**), theme-distinct Settings panels with live animated previews, Replay & Stats dashboard (`/replay`), and multi-signal taste recommendations.

---

## 🧰 Tech Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind,vitest,pnpm,vercel,cloudflare&perline=8" alt="ISO pod Core Tech Stack" />

</div>

| Layer | Technologies |
|---|---|
| **Frontend & UI** | ![React](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white) ![React Router](https://img.shields.io/badge/React_Router-CA4245?style=flat-square&logo=reactrouter&logoColor=white) ![Lucide](https://img.shields.io/badge/Lucide_Icons-F56565?style=flat-square&logo=lucide&logoColor=white) |
| **State & Persistence** | ![Zustand](https://img.shields.io/badge/Zustand-443E38?style=flat-square&logo=react&logoColor=white) ![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=flat-square&logo=reactquery&logoColor=white) ![IndexedDB](https://img.shields.io/badge/IndexedDB_(idb)-F7DF1E?style=flat-square&logo=javascript&logoColor=black) |
| **Audio, DSP & Streaming** | ![Web Audio API](https://img.shields.io/badge/Web_Audio_API-FF5722?style=flat-square&logo=webaudio&logoColor=white) ![Shaka Player](https://img.shields.io/badge/Shaka_Player-4285F4?style=flat-square&logo=googlechrome&logoColor=white) ![HLS.js](https://img.shields.io/badge/HLS.js-000000?style=flat-square&logo=youtube&logoColor=white) ![ONNX Runtime](https://img.shields.io/badge/ONNX_Runtime_Web-005CED?style=flat-square&logo=onnx&logoColor=white) ![Essentia.js](https://img.shields.io/badge/Essentia.js-8B5CF6?style=flat-square&logo=musicbrainz&logoColor=white) |
| **Build, Edge & Testing** | ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white) ![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=flat-square&logo=vitest&logoColor=white) ![pnpm](https://img.shields.io/badge/pnpm-F69220?style=flat-square&logo=pnpm&logoColor=white) ![Vercel Edge](https://img.shields.io/badge/Vercel_Edge-000000?style=flat-square&logo=vercel&logoColor=white) ![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?style=flat-square&logo=cloudflareworkers&logoColor=white) |

---

## 🚀 Features

### 🎵 Hi-Res Audio, Hardware & Playback
| Icon | Feature | Capabilities |
| :---: | :--- | :--- |
| 🎧 | **Built-in Hi-Res Lossless & USB DAC** | Zero-setup **Auto FLAC (`HI_RES_LOSSLESS` / `24-bit`)** resolver + `setSinkId` routing for USB-C dongles, desktop DACs & interfaces (`AB13X`, `CX31993`, `CS43131`, `ES90xx`, `AKM`); **Auto-Switch When USB DAC Plugged In**, **OS Output Picker**, **DAC Direct Mode** (EQ/DSP bypass), locked **Unity Hardware Volume Lock (`0 dB`)**, `44.1–192 kHz` rates, and hotplug jokes + chimes. |
| 🔵 | **Bluetooth Devices & AVRCP Controls** | Cross-platform Bluetooth connect/disconnect detection (filtering auxiliary `Hands-Free`/`HFP` drops cleanly), theme-matched popups with **Device Name, BLE GATT Battery %, Manufacturer & jokes + chimes**, plus dynamic OS **MediaSession AVRCP** binding (`syncMediaSessionControls()`). |
| 🌙 | **Cross-Platform Background Play** | `navigator.audioSession.type = 'playback'` for iOS/iPadOS 17+, gesture-unlocked inaudible `8 kHz` PCM keep-alive WAV (`volume: 0.0005`), hidden/unfocused (`window.blur`) YouTube IFrame recovery (up to 8 attempts), and lock-screen `MediaSession` syncing. |
| 🎧 | **Apple Music Beat-Matched AutoMix & 0–12s Crossfade** | Enabled by default (`6s` beat-phase aligned Web Audio DJ crossfades) plus a smooth **`0s–12s` Crossfade Slider** in Equalizer & Settings, continuous **Endless Radio** auto-queue, and YouTube intro/outro skipping. |
| 🎛️ | **Slowed + Reverb, Nightcore & Studio DSP** | One-tap **Slowed + Reverb** and **Nightcore** modes, **`0.70x–1.50x`** playback speed slider, synthesized **Studio Reverb** (`ConvolverNode`), **Preserve Vocal Pitch**, and **Smart Volume Leveling** (`DynamicsCompressorNode`). |
| 📱 | **Cross-Device Touch & Mouse Gestures** | Works across **Android, iOS, iPad, tablets & desktop** (`MobilePlayerBar`, `PlayerBar`, `FullScreenPlayer`): **Swipe Left/Right** (Next/Prev), **Swipe Up/Down** (Full-Screen / Lyrics / Close), **Double-Tap** (Play/Pause), and **Scroll** (Volume). |
| 📲 | **iOS & Android Home-Screen Widgets (`/widget`)** | Pin-able **Now Playing Widget** (with **Live Synced Lyrics** toggle & gestures) and **One-Tap Mood Mixes Widget**, plus **Android PWA App Shortcuts** in `manifest.webmanifest`. |
| ⚡ | **Zero-Latency Audio Engine & Offline Cache** | Dual-player Web Audio architecture with instant gapless handoff, strict highest-bitrate/sample-rate codec selection, mid-song stream-drop auto-resume, and **Offline Cache Manager** (`CacheStorage`) in Settings. |

### 🎨 Visuals, Lyrics & Themes
| Icon | Feature | Capabilities |
| :---: | :--- | :--- |
| 🎨 | **6 Full-App UI Styles & Ambient Album Glow** | Switchable **Glassmorphism**, **Neo-Brutalism**, **Editorial Magazine**, **Bento Grids**, **Retro iPod**, and **Anime Studio** themes with locked signature palettes, **Ambient Album Glow** (`Intensity` & `Blur` sliders), compact **Sidebar Account & More** dropdown, and **AMOLED Pitch Black** mode. |
| 🎞️ | **60/120fps GPU-Composited Spring Animations** | Apple-style `cubic-bezier(0.16, 1, 0.3, 1)` spring popups, menus, and page transitions using `translate3d`/`scale3d`/`rotate3d` with `prefers-reduced-motion` support and smooth responsive layouts across phones, tablets, and desktop. |
| 🎤 | **Word-Timed Lyrics, 25 Reveal FX & PNG Cards** | Fixed non-overlapping toolbar, keyless Spotify/Musixmatch fallbacks, **English & Hinglish** translation (including stacked **PlayerBar LCD** & **Focus Mode**), `0 ms` default sync + **per-song sync offset** (`-100ms / +100ms`), **1080×1080 Share Lyric Quote Card (PNG)** generator, and **25** Text Reveal Animations (`Fluid Glow`, `Typewriter`, `Karaoke Sweep`, `Cinematic Blur`, `Kinetic Pop`, `Neon Flicker`, `Wave Float`, `3D Flip`, `Cyber Glitch`, `Spotlight Beam`, `Elastic Bounce`, `Curtain Split`, `Ember Rise`, `Ripple Echo`, `Prism Shift`, `Gravity Drop`, `Cinema Zoom`, `Pendulum Swing`, `Silk Shimmer`, `Side Glide`, `Beat Thump`, `Motion Blur`, `Mirror Flip`, `Impact Stamp`, `Feather Float`). |
| 🎚️ | **10-Band EQ & 26 Rainbow Visualizers** | Dedicated Web Audio biquad pipeline (`32 Hz – 16 kHz`), 14 studio presets, +12 dB sub-bass booster, JSON preset import/export, and **26** beat-synced rainbow canvas visualizers (`bars`, `wave`, `particles`, `mirror`, `pulse`, `prism`, `radial`, `helix`, `matrix`, `aurora`, `orbit`, `waterfall`, `kaleidoscope`, `fireflies`, `dna`, `waveform3d`, `comets`, `equalizerArc`, `tunnel`, `radar`, `vinyl`, `lightning`, `candles`, `ribbon`, `galaxy`, `blocks`). |
| 🔊 | **6 Theme-Matched Startup SFX & Splashes** | Custom Web Audio synthesized boot chimes and animated splashes tailored to each UI mode, with StrictMode dedup, gesture unlock, and `prefers-reduced-motion` support. |

### 🧠 Discovery, Queue, Stats & Social
| Icon | Feature | Capabilities |
| :---: | :--- | :--- |
| 📊 | **Replay & Listening Stats (`/replay`)** | Dedicated stats dashboard showing **Total Plays**, **Completion Rate**, **Favorites**, **Active Visual Setup**, **Top Genres**, **Top Artists**, **Time-of-Day Habits**, and playable **Most Played Tracks**. |
| 🧠 | **Adaptive Music Taste Engine** | Learns from plays, completions (`>= 72%`), early skips (`< 35%`), favorites, playlists, **time-of-day habits**, and session momentum to power **Your Sound**, cyclic **On Repeat**, and Auto-Play radio. |
| 📋 | **Smart Queue, Mood Mixes & Spotify Web Importer** | **Smart Shuffle (Space Artists)**, **Remove Duplicates**, **Sort by Title / Artist / Duration**, **Save Queue as Playlist**, **Library Backup/Restore (`.json`)**, **One-Tap Mood Mixes**, and built-in **Spotify Web Importer** (works even without the desktop extension). |
| ⌨️ | **Global Keyboard Shortcuts & Update Notes** | Press **`?`** anytime for the keyboard cheat-sheet (`Space`, `←/→`, `M`, `L`, `Q`, `F`, `S`, `/`), plus a per-update **What's New Popup** (`UpdateNotesModal`) that persists until accepted & restarted. |
| 👥 | **Listen Together & Discord Presence** | Guest-unlocked cross-device real-time party playback sync (with 45s timeout and an interactive 4-step **How to Use** guide) plus live Discord Rich Presence integration. |
| 🐛 | **Bug Report & Live Diagnostics** | Built-in **Report a Bug** modal (`Sidebar` & `Settings`) with category tags, live UI/audio/DAC/stream diagnostics, recent `trackLog` capture, **Submit on GitHub**, **Copy Report**, and **JSON** export. |
| 📶 | **Network Monitor, Sleep Timer & PiP** | Slow/offline network joke popups + chime, 20-second fade-out Sleep Timer, draggable Floating Mini-Player, native browser Picture-in-Picture, and multi-layer Edge rate limiting. |

---

### 📜 Detailed Implementation Log

<details>
<summary><strong>View Chronological Milestone Log (All 76 Milestones)</strong></summary>

<br/>

| # | Feature | Date & Time | Summary |
|---|---|---|---|
| **0.** | ✨📱 **Audio FX, Gestures, Home-Screen Widgets, Update Popup & 60/120fps Spring Animations (`EqualizerModal.tsx`, `usePlayerGestures.ts`, `WidgetPage.tsx`, `UpdateNotesModal.tsx`, `ThemeModal.tsx`, `SettingsPage.tsx`, `global.css`)** | Dec 4, 2026 • 01:15 IST | Added **Slowed + Reverb**, **Nightcore**, `0.70x–1.50x` speed, Studio Reverb, Smart Volume Leveling, and `0s–12s` Crossfade slider; added **Automatic USB DAC & Bluetooth Stereo switching**; built **Cross-Device Touch/Mouse Gestures** (`PlayerBar`, `MobilePlayerBar`, `FullScreenPlayer`); added **iOS & Android Home-Screen Widgets (`/widget`)** with **Live Lyrics toggle** & PWA App Shortcuts; added **Ambient Album Glow** (`Intensity` & `Blur`), **Offline Cache Manager**, **One-Tap Mood Mixes**, **Save Queue as Playlist**, **Library Backup/Restore (`.json`)**, **Spotify Web Importer**, **Global Keyboard Shortcuts (`?`)**, **Sidebar `Account & More` dropdown**, **Update Notes Modal** (persists until accepted & restarted), fixed all **25 Lyric Reveal FX**, LCD contrast, and upgraded all global animations to GPU-composited spring curves. |
| **1.** | 🐛💾 **Bug Report Modal & Playlist Persistence Fix (`BugReportModal.tsx`, `localLibrary.ts`, `Sidebar.tsx`, `LibraryHomePage.tsx`, `SettingsPage.tsx`)** | Dec 2, 2026 • 20:48 IST | Added **Report a Bug** modal with live UI/stream/DAC diagnostics, recent `trackLog` capture, GitHub Issue pre-fill, Clipboard copy & JSON export; and fixed imported playlists disappearing on reload by serializing IndexedDB writes behind `idbHydrationPromise`, preserving playlist metadata in `localStorage` quota fallbacks, requesting `navigator.storage.persist()`, and linking local playlists in `Sidebar`. |
| **2.** | 🚀🎧 **Built-in Hi-Res FLAC, Smart Queue Tools, Per-Song Lyric Sync + PNG Quote Card & Replay Stats (`/replay`, `externalSources.ts`, `player.ts`, `UpNext.tsx`, `LyricsPanel.tsx`, `lyricCard.ts`, `ReplayPage.tsx`)** | Dec 2, 2026 • 18:26 IST | Added built-in **Hi-Res Lossless (Auto FLAC)** resolver (`resolveBuiltinLosslessStream`) with `builtinLossless` Settings toggle + `24-bit` Hi-Res tier/bitrate priority in `addonClient.ts` and `engine.ts`; added **Smart Shuffle (Space Artists)**, **Remove Duplicates**, and **Sort by Title / Artist / Duration** in `Up Next`; added **per-song lyric sync offset** (`-100ms / +100ms` stepper) and `1080×1080` **Share Lyric Quote Card (PNG)** generator; and launched the **Replay & Stats (`/replay`)** listening dashboard powered by `tasteProfile` and `localLibrary`. |
| **3.** | ✨🌈 **25 Lyric Reveal FX, 26 Rainbow Beat Visualizers & Adaptive SidePanel Layout (`settings.ts`, `AudioVisualizer.tsx`, `SettingsPage.tsx`, `AppShell.tsx`, `PlayerBar.tsx`, `global.css`)** | Dec 1, 2026 • 22:55 IST | Expanded Lyric Text Reveal Animations from 9 to **25** distinct effects across `LyricsPanel`, `Lcd`, and animated Settings previews; expanded beat-synced rainbow visualizers from 10 to **26 + Off** with animated Settings previews; and adapted `AppShell` `<main>` + `PlayerBar` padding when `SidePanel` opens on `md+` screens so content never gets covered. |
| **4.** | ✨🎨 **9 Lyric Reveal FX, 10 Rainbow Visualizers & Full DAC/AVRCP Toggle Wiring (`settings.ts`, `AudioVisualizer.tsx`, `SettingsPage.tsx`, `dacAudio.ts`, `player.ts`, `VolumeControl.tsx`)** | Dec 1, 2026 • 22:28 IST | Added `Neon Flicker`, `Wave Float`, `3D Flip`, `Cyber Glitch` lyric animations and `Radial Sun`, `DNA Helix`, `LED Matrix`, `Aurora Veil` visualizers; wired immediate USB DAC auto-switch on connect/enable, dynamic `syncMediaSessionControls()` OS AVRCP bind/unbind, `EqualizerModal` `syncDacVolume()` on bypass disable, and 100% locked `VolumeControl` slider/wheel when **Unity Hardware Volume Lock (`0 dB`)** is active. |
| **5.** | 🌈🎧 **Beat-Synced Rainbow Visualizers, Theme Settings Panels, Beat-Matched AutoMix & Guest Listen Together (`AudioVisualizer.tsx`, `SettingsPage.tsx`, `player.ts`, `listenTogether.ts`, `Lcd.tsx`, `LyricsPanel.tsx`)** | Dec 1, 2026 • 17:20 IST | Added 6 beat-synced rainbow canvas visualizers with animated Settings preview cards; theme-distinct Settings panels (`primary`, `secondary`, `editorial`, `bento`, `retro`, `anime`); 5 theme-aware Lyric Text Reveal Animations with Focus Mode, stacked LCD translations, and `0 ms` default sync accuracy (`LyricClock` recovery); Apple Music-style beat-matched AutoMix default (`6s` beat-phase alignment); guest-unlocked cross-device Listen Together with a 45s timeout and 4-step guide; window-blur playback recovery; StrictMode startup sound dedup; and compact Full-Screen customizer + landscape SidePanel close (`X`) button. |
| **6.** | 🔊😂 **DAC & Bluetooth Connect/Disconnect Popups, Funny/Sarcastic Jokes & Chimes (`dacAudio.ts`, `DacDetectedToast.tsx`, `dacAudio.test.ts`)** | Nov 29, 2026 • 12:22 IST | Added full connect & disconnect hotplug popups for both USB DACs and Bluetooth headsets/speakers (ignoring false disconnects when auxiliary `Hands-Free`/`HFP` profiles drop and handling single-`default` mobile outputs), added 40 random **funny + sarcastic** Hinglish jokes across 4 Fisher-Yates shuffle bags, and wired synthesized Web Audio connect/disconnect chimes routed to the active audio device. |
| **7.** | 📱💻 **Cross-Platform Background Play for iPhone, iPad, PC & Laptop (`backgroundAudio.ts`, `IframePlayerAdapter.ts`, `player.ts`)** | Nov 29, 2026 • 12:05 IST | Hardened background playback with `navigator.audioSession.type = 'playback'` (iOS/iPadOS 17+), gesture-unlocked inaudible `8 kHz` keep-alive PCM WAV (`volume: 0.0005`) active through `'playing'`, `'loading'`, and `'buffering'`, `document` `resume` / `visibilitychange` / `pageshow` / `focus` lifecycle recovery, lock-screen `MediaSession` state syncing, and expanded hidden-tab YouTube IFrame auto-resume (`bgResumeAttempts < 8`). |
| **8.** | 🔵🔋 **Bluetooth Device Detection, Battery Popup & AVRCP Controls (`dacAudio.ts`, `DacDetectedToast.tsx`, `player.ts`, `SettingsPage.tsx`)** | Nov 28, 2026 • 21:15 IST | Added Bluetooth headset/speaker detection (`AirPods`, `Sony`, `Bose`, `JBL`, `boAt`, etc.), **Pair Bluetooth** with BLE GATT Battery % & Manufacturer readout, theme-matched connect popups, and full MediaSession AVRCP hardware controls (`Play/Pause`, `Next`, `Prev`, `Stop`, `Seek`). |
| **9.** | 📶😄 **Slow & Offline Network Joke Popups + Chime (`slowNetwork.ts`, `SlowNetworkToast.tsx`)** | Nov 28, 2026 • 20:54 IST | Added strict slow-network (`2G`/`< 0.45 Mbps`/`> 1400ms` RTT/`>= 7.5s` buffering, 3-min cooldown) and offline (`window.offline`) monitors with random non-repeating Hinglish jokes and a soft two-tone Web Audio chime. |
| **10.** | 🎚️⏱️ **1–2s Auto-Crossfade & Premature Stream Cutoff Recovery (`player.ts`, `engine.ts`)** | Nov 28, 2026 • 20:30 IST | Enabled end-of-song auto-crossfade by default, prevented 30s previews from overriding full YouTube IFrame streams, and added automatic mid-song stream-drop resume from `currentTime`. |
| **11.** | 🎤🌐 **Non-Overlapping Lyrics Toolbar, EN/Hinglish Translation & Keyless Providers (`LyricsPanel.tsx`, `translate.ts`, `providers.ts`)** | Nov 28, 2026 • 20:25 IST | Moved lyrics controls into a fixed non-overlapping `shrink-0` header above the masked scroller, limited translation to **English** & **Hinglish** (`dt=rm` + Devanagari fallback + 1:1 line alignment), and added keyless fallbacks for `PaxSenix: Spotify` & `PaxSenix: Musixmatch`. |
| **12.** | 📱🎧 **Cross-Platform DAC Auto-Detection & Theme-Matched Toast (`dacAudio.ts`, `DacDetectedToast.tsx`, `AppShell.tsx`)** | Nov 28, 2026 • 19:57 IST | Added boot-time DAC detection across phones, tablets, and computers (`devicechange`, `focus`/`visibilitychange`, WebUSB), fixed `AbortError` on idle `<audio>` elements, locked fixed signature palettes per UI style, and added theme-adaptive DAC popups. |
| **13.** | 🧭⏰ **Adaptive Time-of-Day Habit & Session Momentum Engine (`tasteProfile.ts`, `homeRecommendations.ts`)** | Nov 28, 2026 • 19:30 IST | Added per-time-slot habit tracking (`morning`, `afternoon`, `evening`, `late_night`) and live 8-track session momentum to `computeTasteProfile()` and `scoreCandidate()`. |
| **14.** | 🎧 **Universal USB DAC & Hi-Res Output** | Nov 28, 2026 • 19:22 IST | Universal DAC detection (`AB13X`, `CX31993`, `FiiO`, `iFi`, `Topping`, `Chord`, `Focusrite`, etc.), `setSinkId` on `AudioContext` + active elements, OS Picker, hot-plug auto-switch, DAC Direct Mode, Unity Volume Lock & `44.1–192 kHz`. |
| **15.** | 🎯🧠 **Multi-Signal Precision Music Taste Engine (`tasteProfile.ts`, `player.ts`, `localLibrary.ts`, `homeRecommendations.ts`, `genreRadio.ts`)** | Nov 28, 2026 • 18:37 IST | Built a behavioral taste recognition engine (`isopod:taste-signals`) tracking play counts, natural completions (`>= 72%`), early-skip penalties (`< 35%`), favorites, playlists, and 14-day recency decay; added `scoreCandidate()` precision ranking across **Your Sound**, **More From {Top Artist}**, **On Repeat**, and same-genre Auto-Play radio queues. |
| **16.** | 🧠🔁 **Cyclic Repeated-Song & Genre-Matched Recommendation Engine (`localLibrary.ts`, `homeRecommendations.ts`, `genreRadio.ts`)** | Nov 28, 2026 • 18:24 IST | Added persistent play-count tracking (`isopod:play-stats`), `getTopRepeatedTracks()`, and round-robin `nextCyclicSeedTrack()` in `localLibrary.ts`; upgraded `homeRecommendations.ts` with **On Repeat • Your Heavy Rotation**, cyclic artist mixes, and live genre-matched shelves. |
| **17.** | 🎶⏱️ **Full-Length Track Resolution & Mid-Song Cutoff Fix (`externalSources.ts`, `engine.ts`, `player.ts`)** | Nov 28, 2026 • 18:20 IST | Filtered `< 45s` snippets from Audius feeds, added `resolveFullLengthYouTubeMatch()` in `externalSources.ts` + `engine.ts` to upgrade `itunes:` chart tracks to full-length YouTube Music streams before falling back to 30s previews, and tightened `player.ts` trailing-silence auto-skip. |
| **18.** | 🎞️⚡ **60/120fps GPU-Composited Animation Refinement (`global.css`)** | Nov 28, 2026 • 18:13 IST | Refined all core app animations to use GPU-composited `translate3d()` + `opacity` exclusively for silky-smooth 60/120fps motion across all devices. |
| **19.** | 🎨💎 **Fixed Mass-Appealing Colour Schemes Across All 6 UI Modes (`global.css`, `ui.ts`, `SettingsPage.tsx`, `ThemeModal.tsx`)** | Nov 28, 2026 • 18:03 IST | Locked every UI mode to a cohesive, mass-appealing fixed colour scheme with swatch previews in `ThemeModal` and `SettingsPage`. |
| **20.** | 🔊✨ **6 Special Theme-Matched Startup Sound Effects (`StartupScreen.tsx`)** | Nov 28, 2026 • 17:59 IST | Upgraded `playStartupSound(uiMode)` with 6 bespoke Web Audio sound signatures across all 6 UI themes. |
| **21.** | ✨🎤 **Theme-Matched Lyrics Window Animations (`LyricsPanel.tsx`)** | Nov 28, 2026 • 17:56 IST | Added dynamic Shadow DOM lyric animations (`lyricAnimationsForUi(uiMode)`) inside `LyricsPanel.tsx` for all 6 themes (with `prefers-reduced-motion` support). |
| **22.** | 🔤🎭 **Theme-Matched App-Wide Typography (`global.css`, `index.html`, `LyricsPanel.tsx`)** | Nov 28, 2026 • 17:54 IST | Mapped `--font-family` and display headings across all 6 UI modes (`SF Pro Display`, `Space Grotesk`, `Playfair Display`, `Lucida Grande`, `M PLUS Rounded 1c`). |
| **23.** | ⚡🧠 **Component-Level React Memoization & Canvas Battery Optimization (`Artwork.tsx`, `Lockups.tsx`, `ShelfView.tsx`, `AudioVisualizer.tsx`)** | Nov 28, 2026 • 17:30 IST | Wrapped hot UI components in `React.memo`, added `useEffect` retry-timer cleanup, deduplicated `ShelfScroller` edge state updates, and paused `AudioVisualizer` loops when `document.hidden`. |
| **24.** | 🎨🖥️ **6 Distinct Theme-Transformed Full-Screen Player Designs (`FullScreenPlayer.tsx`)** | Nov 28, 2026 • 17:25 IST | Updated `FullScreenPlayer.tsx` to read `uiMode` dynamically and render 6 unmistakable player designs when switching themes. |
| **25.** | 🎞️🎛️ **Smooth View Transitions & Theme-Matched MiniPlayer/PlayerBar Polish (`PrefetchLink.tsx`, `MiniPlayer.tsx`, `global.css`)** | Nov 28, 2026 • 17:21 IST | Added native View Transitions API route transitions and tailored `PlayerBar` + floating `MiniPlayer` styling across all 6 UI modes. |
| **26.** | 🏠🚫 **Hide Recently Played Shelf on Home Screen (`HomePage.tsx`)** | Nov 28, 2026 • 17:12 IST | Removed the `Recently Played` shelf from `HomePage.tsx` while keeping recent history in **Library** and using it for personalized Home recommendations. |
| **27.** | 🎛️🔊 **Cross-Device 10-Band EQ & Bass Boost Fix (`equalizer.ts`, `EqualizerModal.tsx`)** | Nov 28, 2026 • 17:06 IST | Eliminated parallel double-routing between `eqMasterGain` and AutoMix `Deck`, added `AudioContext` `statechange` + `resume()` gain re-sync, and improved touch targets on vertical band sliders. |
| **28.** | 🎭✨ **Grand All-Theme Startup Screens & Full-Component Theme Styling (`StartupScreen.tsx`, `global.css`)** | Nov 28, 2026 • 15:01 IST | Upgraded all 6 startup screens to grand cinematic intros and styled every UI component to match the active theme. |
| **29.** | 🎨🪟 **Theme-Stylized App UI Look Window & Fixed Colour Schemes (`SettingsPage.tsx`, `ui.ts`)** | Nov 28, 2026 • 14:53 IST | Stylized the **App UI Look** settings window, mode pills, and `Switch UI Style` button to match the active theme. |
| **30.** | 🔊🛠️ **Reliable Startup Boot Chime Audio Unlock (`StartupScreen.tsx`)** | Nov 28, 2026 • 14:50 IST | Fixed intermittent missing startup boot chimes caused by `AudioContext` `resume()` race conditions and `{ once: true }` gesture listeners. |
| **31.** | 🌸⚡ **6th UI Style: Anime Studio (`global.css`, `StartupScreen.tsx`, `LyricsPanel.tsx`)** | Nov 28, 2026 • 14:44 IST | Added the 6th full-app UI style (`anime`: **Anime Studio**) with Sakura Pink & Cyber Cyan cel-shaded manga panel cards and `M PLUS Rounded 1c` typography. |
| **32.** | 🎛️🎧 **5th UI Style: Retro iPod / Skeuomorphic Hardware (`global.css`, `StartupScreen.tsx`, `LyricsPanel.tsx`)** | Nov 28, 2026 • 14:36 IST | Added the 5th full-app UI style (`retro`: **Retro iPod**) with brushed-aluminum metallic surfaces, recessed backlit LCD shelves & Full-Screen Player, and click-wheel boot ticks. |
| **33.** | 📱🔄 **Landscape Mode Optimization Across UI Themes (`tokens.css`, `global.css`)** | Nov 28, 2026 • 00:29 IST | Added `@media (orientation: landscape) and (max-height: 580px)` layout & theme optimizations verified with `uiThemes.test.tsx`. |
| **34.** | 🧼📜 **Global Hidden Scrollbars (`global.css`, `AppShell.tsx`, `UpNext.tsx`)** | Nov 28, 2026 • 00:22 IST | Hid visual scrollbars across the entire app while keeping wheel, touch, and keyboard scrolling completely functional. |
| **35.** | ⚡📦 **Bundle Code-Splitting, Lazy Modals & Scroll Paint Optimization** | Nov 28, 2026 • 00:19 IST | Configured Rolldown `manualChunks`, lazy-loaded on-demand modals, and added `content-visibility: auto` on off-screen shelves. |
| **36.** | 💾⏯️ **Retained Last Played Songs & Playhead on Restart (`player.ts`, `HomePage.tsx`)** | Nov 28, 2026 • 00:16 IST | Preserved `resumeState` playhead across app restarts and merged persisted `localLibrary.recentTracks` into Home & Library. |
| **37.** | ⏭️▶️ **YouTube Music-Only Auto-Skip Intros (`introOutroSkip.ts`, `player.ts`)** | Nov 28, 2026 • 00:11 IST | Restricted SponsorBlock and trailing silence auto-skip strictly to YouTube Music tracks and streams. |
| **38.** | 🔊🎭 **4 Theme-Matched Startup Sound Engines (`StartupScreen.tsx`)** | Nov 28, 2026 • 00:04 IST | Upgraded `playStartupSound(uiMode)` with custom Web Audio signatures for Glassmorphism, Neo-Brutalism, Editorial, and Bento. |
| **39.** | 🪟✨ **Primary UI: Frosted Glassmorphism Upgrade** | Nov 27, 2026 • 23:59 IST | Enhanced Primary UI (`[data-ui-mode="primary"]`) into an Apple-Grade Glassmorphism system with ambient radial aura and `24px–28px` blur. |
| **40.** | 🎵💬 **Single-Line Live Lyrics in PlayerBar LCD** | Nov 27, 2026 • 23:55 IST | Added `useLiveLyricLine()` in `Lcd.tsx` to display active synced lyrics inside the floating PlayerBar subtitle. |
| **41.** | 🎨🎤 **Theme-Adaptive Full-Screen Player & Lyrics Typography** | Nov 27, 2026 • 23:52 IST | Updated `FullScreenPlayer.tsx` and `LyricsPanel.tsx` Shadow DOM so fonts and highlight colors adapt dynamically to the active UI style. |
| **42.** | 🧩🍏 **4th UI Style: Apple-Inspired Bento Grids** | Nov 27, 2026 • 23:46 IST | Added **Bento Grids** (`bento`) UI style with modular rounded tiles and staggered `bento-reveal` animations. |
| **43.** | 📰✒️ **3rd UI Style: Editorial Grid / Magazine** | Nov 27, 2026 • 23:42 IST | Added **Editorial Magazine** (`editorial`) UI style with Playfair Display serif display headlines and print palette. |
| **44.** | 💾🎶 **Unlimited Persistent Imported Playlists (IndexedDB)** | Nov 27, 2026 • 23:39 IST | Upgraded `localLibrary.ts` to store imported playlists, favorites, and recent tracks in **IndexedDB** (`isopod-library` via `idb`). |
| **45.** | 🎬🟨 **Dual-Style Startup Screen & Animations (`StartupScreen.tsx`)** | Nov 27, 2026 • 23:33 IST | Adapted `StartupScreen.tsx` to play distinct splashes for Primary Glassmorphism and Neo-Brutalism Dual-Tone. |
| **46.** | 🏠✨ **Multi-Source Home Recommendations (Audius + iTunes + YTM)** | Nov 27, 2026 • 23:30 IST | Added Trending on Audius (320kbps) and Top Charts (iTunes RSS) shelves alongside YouTube Music on Home. |
| **47.** | 🟨⬛ **Secondary UI: Neo-Brutalism Dual-Tone System** | Nov 27, 2026 • 23:21 IST | Designed **Neo-Brutalism** (`secondary`) across main shell, Settings, Full-Screen Player, and Dual-Tone palettes. |
| **48.** | 🎭🔄 **App UI Look Switcher & Restart Confirmation Flow** | Nov 27, 2026 • 23:06 IST | Added `uiMode` persistence (`isopod:ui-mode`), `ThemeModal` switcher, and `UiRestartDialog.tsx`. |
| **49.** | 🔊✨ **Startup Sound Autoplay Unlock & Full Tail** | Nov 27, 2026 • 22:44 IST | Preserved the 2.45s `AudioContext` tail across splash exit and added gesture-unlock prompt when suspended. |
| **50.** | 🎧🌙 **Background Playback & Lock-Screen Keep-Alive** | Nov 27, 2026 • 22:35 IST | Added `backgroundAudio.ts` keep-alive loop, `MediaSession` lock-screen controls, and hidden iframe auto-resume. |
| **51.** | 💿🔄 **Vinyl Mode Spin & Spindle Fix** | Nov 27, 2026 • 10:24 IST | Fixed vinyl disc rotation with Apple `MotionArtwork` and centered the `z-10` spindle. |
| **52.** | 🛠️📱 **Landscape PlayerBar & Customizer Popover Fix** | Nov 27, 2026 • 10:20 IST | Fixed `PlayerBar.tsx` overflow on compact/landscape widths and prevented Full-Screen Customizer clipping. |
| **53.** | 📱🖥️ **All-Screen Responsive Optimization** | Nov 27, 2026 • 10:13 IST | Added responsive layout tokens in `tokens.css` from small phones (`<=420px`) to ultrawide monitors (`>=1600px`). |
| **54.** | 📐💿 **Full-Screen Vinyl & Card Alignment Fix** | Nov 27, 2026 • 10:03 IST | Fixed `.fullscreen-art` centered card alignment and balanced visualizer bottom spacing. |
| **55.** | 🧹✨ **Complete "BitChord" → "ISO pod" App Scrub** | Nov 27, 2026 • 09:54 IST | Migrated UI copy, extension metadata, `localStorage` keys (`isopod:*`), and service labels to **ISO pod**. |
| **56.** | 🔊🎬 **Dramatic Cinema Startup Sound Engine** | Nov 27, 2026 • 09:44 IST | Built Web Audio synthesizer with dynamics compressor, hall echo, sub-drop, and 6-voice brass chord. |
| **57.** | 🎨💿 **Custom ISO-POD Logo & Icon Suite** | Nov 27, 2026 • 09:42 IST | Generated anti-aliased **ISO-POD** badge icons across all PWA/favicon sizes. |
| **58.** | 🏷️🎧 **App Rebrand to "ISO pod" + Tagline** | Nov 27, 2026 • 09:36 IST | Rebranded app titles, manifest, and headers to **ISO pod — Pure Sound. Pocket Hi-Fi.** |
| **59.** | 🛡️⏱️ **Site-Wide Proxy & Client Rate Limiter** | Nov 27, 2026 • 09:24 IST | Added sliding-window per-IP rate limiting across Vercel Edge, Cloudflare Workers, Vite proxy, and client `rateLimiter.ts`. |
| **60.** | 🎨💿 **Mochy-Style Full-Screen Player Customizer** | Nov 27, 2026 • 01:45 IST | Added live Full-Screen Customizer for Artwork Styles, Backdrops, Stage Layouts, and Visualizer visibility. |
| **61.** | 🎛️✨ **Customizable Player Bar Styles** | Nov 27, 2026 • 01:14 IST | Added 4 live-switchable Player Bar visual styles (`Apple Glass`, `Compact Pill`, `Studio Dock`, `Neon Glow`). |
| **62.** | 🛡️▶️ **Resilient Multi-Tier Playback & Embed Fallback Fix** | Nov 27, 2026 • 00:00 IST | Added multi-candidate YouTube embed fallback, Audius stream fallback, and auto-radio advance on unplayable tracks. |
| **63.** | 🌐🎵 **Multi-Source Built-In Song Fetching & Streaming (Audius + iTunes)** | Nov 26, 2026 • 23:39 IST | Integrated Audius Discovery Network (320kbps MP3) and Apple iTunes Search API into search, radio, and playback. |
| **64.** | 🌟🚀 **Netflix-Style Multi-Color Startup Splash Screen & Sound** | Nov 26, 2026 • 23:52 IST | Built pitch-black spectrum-ribbon `StartupScreen.tsx` with Web Audio `"Ta-Dum"` chime and tap-to-skip. |
| **65.** | ⏩🎬 **Auto-Detect & Skip Intros & End Credits** | Nov 26, 2026 • 23:26 IST | Multi-tier SponsorBlock, synced-lyrics vocal boundary, and silence-tail auto-skipper (`introOutroSkip.ts`). |
| **66.** | ⏭️⏮️ **Next & Previous Transport Buttons Fix** | Nov 26, 2026 • 20:05 IST | Fixed transport enablement, gesture audio unlock, double-tap `previous()`, and continuous `advance()`. |
| **67.** | 📻🎶 **Intelligent Same-Genre Auto-Loading Radio Engine** | Nov 26, 2026 • 19:55 IST | Genre detection + multi-tier same-genre Up Next auto-fill and queue replenishment (`genreRadio.ts`). |
| **68.** | 🔊🔇 **Volume Slider & Mute Toggle Bridge Fix** | Nov 26, 2026 • 19:40 IST | Synchronized `volume` and `muted` across `IframePlayerAdapter`, `HTMLAudioElement`, and Web Audio `eqMasterGain`. |
| **69.** | ⚡🔊 **Studio Equalizer Live DSP Routing Engine Fix** | Nov 26, 2026 • 19:35 IST | Decoupled 10-band EQ into a dedicated Web Audio DSP pipeline with cached `MediaElementAudioSourceNode`s. |
| **70.** | 🎚️ **10-Band Studio Sound Equalizer with Custom Preset Import/Export** | Nov 26, 2026 • 19:05 IST | Upgraded to 10 ISO bands (`32 Hz – 16 kHz`), 14 studio presets, +12 dB Bass Boost, and JSON import/export. |
| **71.** | ✨ **Apple-Grade Micro-Animations & Motion Polish** | Nov 26, 2026 • 18:55 IST | Added artwork radiosity breathing bloom, spring modal popups, and tactile transport button physics. |
| **72.** | ⚡ **Lyrics Animation Polish & Zero-Delay Sync Engine** | Nov 26, 2026 • 18:51 IST | Accelerated `LyricClock` slew rate and added sync offset slider in Lyric Settings. |
| **73.** | 🎛️ **PlayerBar & Landscape Responsive Layout** | Nov 26, 2026 • 18:45 IST | Added dynamic pill expansion, Quick Tools popover, and auto-collapsing utility controls. |
| **74.** | 🎤 **Fluid Apple Music Lyric Animations** | Nov 26, 2026 • 18:37 IST | Added active line elevation, ambient radiosity glow, syllable pop, and dancing gap dots. |
| **75.** | 🖼️ **Floating Mini-Player, Sleep Timer, Visualizer & PiP** | Nov 26, 2026 • 18:13 IST | Initialized draggable floating Mini-Player, 20s fade-out Sleep Timer, canvas Visualizer, and Picture-in-Picture. |

</details>

---

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=rect&color=gradient&customColorList=6,11,20&height=4&animation=fadeIn" width="100%" alt="Animated Gradient Divider" />
</div>

## 📱 Touch Gestures, Home-Screen Widgets & Shortcuts

### Cross-Device Gestures (`Android` • `iOS` • `iPad` • `Tablets` • `Desktop`)

| Surface | Swipe Left / Right | Swipe Up | Swipe Down | Double-Tap | Mouse Wheel |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Mobile Pill** (`MobilePlayerBar`) | Next / Previous | Open Full-Screen | — | — | — |
| **Tablet & Desktop Pill** (`PlayerBar`) | Next / Previous | Open Full-Screen | Toggle Lyrics | Play / Pause | Volume ± |
| **Full-Screen Player** (`FullScreenPlayer`) | Next / Previous | Toggle Lyrics | Close Full-Screen | Play / Pause | Volume ± |
| **Home-Screen Widget** (`/widget`) | Next / Previous | Open Full-Screen | — | Play / Pause | Volume ± |

### Global Keyboard Shortcuts (`?` for Cheat-Sheet)

| Key | Action | Key | Action |
| :---: | :--- | :---: | :--- |
| `Space` | Play / Pause | `←` / `→` | Seek `-10s` / `+10s` |
| `M` | Mute / Unmute | `L` | Toggle Lyrics Panel |
| `Q` | Toggle Up Next Queue | `F` | Toggle Full-Screen Player |
| `S` | Toggle Shuffle | `/` | Focus Search |

### 📲 Home-Screen Widgets (`/widget`)
- **Now Playing Widget** (`/widget?mode=player&lyrics=1`): Compact glass card with artwork, transport controls, **Live Synced Lyrics** toggle, EQ shortcut, and swipe gestures.
- **Mood Mixes Widget** (`/widget?mode=moods`): One-tap **Late Night**, **Workout**, **Chill Drive**, **Focus**, and **Feel Good** stations.
- **Pinning:** Use Safari **Share → Add to Home Screen** on iPhone/iPad, or Chrome **⋮ → Add to Home screen** / long-press the installed **ISO pod** icon on Android for PWA App Shortcuts.

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=rect&color=gradient&customColorList=6,11,20&height=4&animation=fadeIn" width="100%" alt="Animated Gradient Divider" />
</div>

## 🧭 Audio Pipeline & Architecture

### Stream Resolution Priority
```
Track Request
     │
     ├─► 1. Custom Audio Addons (if enabled, 24-bit Hi-Res / FLAC priority)
     │
     ├─► 2. Built-in Hi-Res Lossless (Auto FLAC: HI_RES_LOSSLESS → LOSSLESS)
     │
     ├─► 3. YouTube Music (highest bitrate DASH: FLAC/ALAC → 256k AAC → Opus)
     │
     └─► 4. Audius (320 kbps full MP3) / iTunes Fallback
```

### Audio DSP & Routing Flow

```mermaid
flowchart LR
  S["Stream Source (FLAC / YouTube / Audius)"] --> EQ["10-Band EQ + Bass Boost"]
  EQ --> FX["Speed (0.7x–1.5x) + Studio Reverb + Loudness Leveling"]
  FX --> XF["0s–12s Crossfade / Beat-Matched AutoMix"]
  XF --> DAC["Auto USB DAC / Bluetooth Stereo (setSinkId / Direct Mode)"]
```

### Motion & GPU Architecture
- **Zero Layout Shifts (`CLS = 0`):** Core transitions exclusively animate GPU compositor properties (`translate3d`, `scale3d`, `rotate3d`, `opacity`, `will-change`) with Apple-style `cubic-bezier(0.16, 1, 0.3, 1)` spring curves for 60/120 FPS motion.
- **Ambient Album Glow & Radiosity (`4.5s`):** `60px` thumbnail-backed ambient bloom expands subtly during playback and respects user **Intensity** (`0–100%`) & **Blur** (`24–96px`) controls.
- **Reduced Motion Safe:** Every theme animation, lyric reveal effect, visualizer preview, and startup splash respects `@media (prefers-reduced-motion: reduce)`.

<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=rect&color=gradient&customColorList=6,11,20&height=4&animation=fadeIn" width="100%" alt="Animated Gradient Divider" />
</div>

## 🔧 Installation

```bash
# 1. Clone the repository
git clone https://github.com/theRedDragonEmperor/ISO-pod.git
cd ISO-pod

# 2. Install workspace dependencies
pnpm --dir web install

# 3. Start the development server
pnpm --dir web/app dev
# → http://localhost:5173

# 4. Build for production
pnpm --dir web/app exec vite build
```

### ⚙️ Proxy Configuration

```bash
# Start local preview with built-in proxy (for Spotify / Deezer imports & CORS routes)
npx pnpm@latest --dir web/app exec vite preview --port 5173 --host
```

| Variable | Default | Description |
|---|---|---|
| `API_PROXY_URL` | `http://localhost:5173/api/proxy` | Proxy server endpoint |
| `PROXY_SECRET` | _(none)_ | Optional secret key for authenticated proxy requests |

---

## 📖 Usage

### Importing a Playlist
1. Open **ISO pod** → navigate to **Library** → **Import Playlist**.
2. Paste any playlist URL:
   - `https://open.spotify.com/playlist/...`
   - `https://music.youtube.com/playlist?list=...`
   - `https://www.deezer.com/playlist/...`
   - `https://music.apple.com/.../playlist/...`
3. ISO pod paginates through **all tracks** (no limit) and matches each one strictly across YouTube Music, iTunes metadata, and fallback sources.
4. Your imported playlist is saved in **IndexedDB** (`idb`) and ready to play offline-safe.

---

## 🧪 Development

```bash
# Typecheck all workspace packages (shared, extension, app)
npx pnpm --dir web -r typecheck

# Run full test suite (35 test files, 244 tests)
npx pnpm --dir web/app exec vitest run

# Production build
npx pnpm --dir web/app exec vite build
```

---

## 🤝 Contributing

1. 🍴 Fork the repository
2. 🌿 Create a feature branch: `git checkout -b feature/my-feature`
3. ✅ Verify with typecheck & tests: `npx pnpm --dir web -r typecheck && npx pnpm --dir web/app test -- --run`
4. 📬 Open a Pull Request

---

## 📄 License

MIT License — see [LICENSE](LICENSE) for details.

<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=100&section=footer&animation=twinkling"/>

Made with ❤️ by [theRedDragonEmperor](https://github.com/theRedDragonEmperor)

</div>
