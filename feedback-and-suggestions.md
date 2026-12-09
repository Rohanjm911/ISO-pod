# 🎧 ISO pod — Feedback & Suggestions Log

> Automated log of bug reports, feature ideas, UI suggestions, and live audio diagnostics submitted directly from **ISO pod** (`Feedback & Suggestions`).

### 📌 Legend & Guide

- **Status:** `🟡 Open` (Pending review / fix) • `✅ Fixed` (Resolved / implemented)
- **Priority:** `🟢 Low` (Minor polish) • `🟠 Medium` (Annoying) • `🔴 High / Urgent` (Breaks flow)
- **Report Types:** `🐛 Bug Report` • `💡 Feature Idea` • `🎨 UI / Design` • `❤️ General`

---

## 📊 Summary Table

| # | Status | Submitted (UTC) | Type & Category | Priority | OS | Summary | Device ID | Route | Audio Device |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | 🟡 Open | `2026-12-02 19:27` | 🐛 Audio / Playback | 🟠 `Medium` | `Windows` | bohat bakchodi hai boss | `—` | `/home` | Headphones (Audio hs 2.0 headset) (31b2:1132) |
| 2 | 🟡 Open | `2026-12-02 19:53` | 🐛 Bug Report • Audio / Playback | 🟠 `Medium` | `Windows` | demo 2 | `83c5eacf-1eea-4310-b1e0-9ce5f57df5d2` | `/home` | Headphones (Audio hs 2.0 headset) (31b2:1132) |
| 3 | 🟡 Open | `2026-12-09 05:56` | ❤️ Praise / General • Audio / Playback | 🟢 `Low` | `Windows` | asdfghjkl | `6716f0e1-c2e9-460c-80e7-8a10802b44cf` | `/home` | Audio Output 1 |
| 4 | 🟡 Open | `2026-12-09 05:57` | ❤️ Praise / General • Audio / Playback | 🟢 `Low` | `Windows` | rohan jm | `6716f0e1-c2e9-460c-80e7-8a10802b44cf` | `/home` | Audio Output 1 |

---

## 📝 Detailed Entries

### - [ ] `2026-12-02 19:27 UTC` • 🐛 **Audio / Playback** — bohat bakchodi hai boss

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Windows`
- **Device ID:** `—`
- **Description:**
  - _No additional description provided._

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-02T19:27:08.204Z` |
| **Route & Viewport** | `/home` (`1536x695`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `typewriter` |
| **Audio Device** | Headphones (Audio hs 2.0 headset) (31b2:1132) (`DAC Direct: ON`, `Unity Lock: ON`) |
| **Playback** | `paused` — Gehra Hua (From "Dhurandhar") (`WEB` • `AAC` `128kbps` `44100Hz`) |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2026-12-02T19:26:57.601Z",
  "route": "/home",
  "viewport": "1536x695",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "typewriter"
  },
  "playback": {
    "status": "paused",
    "track": {
      "videoId": "i1o1p_DD6TU",
      "title": "Gehra Hua (From \"Dhurandhar\")",
      "artist": "Shashwat Sachdev, Arijit Singh, Armaan Khan, Irshad Kamil",
      "client": "WEB",
      "codec": "AAC",
      "mode": "direct",
      "bitrateKbps": 128,
      "sampleRateHz": 44100
    }
  },
  "audioDevice": {
    "label": "Headphones (Audio hs 2.0 headset) (31b2:1132)",
    "dacDirectMode": true,
    "lockUnityVolume": true
  },
  "recentLogs": [
    "[info] InnerTube ready in 121ms (WEB 2.20260623.01.00, player skipped)"
  ]
}
```

</details>

---

### - [ ] `2026-12-02 19:53 UTC` • 🐛 **Bug Report • Audio / Playback** — demo 2

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟠 `Medium` • `Windows`
- **Selected Tags:** `—`
- **Device ID:** `83c5eacf-1eea-4310-b1e0-9ce5f57df5d2`
- **Description:**
  - this is just to test the feedback system

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-02T19:53:16.145Z` |
| **Route & Viewport** | `/home` (`1536x695`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `typewriter` |
| **Audio Device** | Headphones (Audio hs 2.0 headset) (31b2:1132) (`sinkId: default`, `DAC Direct: ON`, `Unity Lock: ON`) |
| **Playback** | `paused` — Gehra Hua Eclipsa Audio (`WEB` • `AAC` `128kbps` `44100Hz`) |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2026-12-02T19:52:17.688Z",
  "deviceId": "83c5eacf-1eea-4310-b1e0-9ce5f57df5d2",
  "reportType": "Bug Report",
  "priority": "Medium",
  "platform": "Windows",
  "tags": [],
  "route": "/home",
  "viewport": "1536x695",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "typewriter"
  },
  "playback": {
    "status": "paused",
    "track": {
      "videoId": "NWXrucWPE_E",
      "title": "Gehra Hua Eclipsa Audio",
      "artist": "Shashwat Sachdev, Arijit Singh, Armaan Khan",
      "client": "WEB",
      "codec": "AAC",
      "mode": "direct",
      "bitrateKbps": 128,
      "sampleRateHz": 44100
    }
  },
  "audioDevice": {
    "deviceId": "default",
    "label": "Headphones (Audio hs 2.0 headset) (31b2:1132)",
    "dacDirectMode": true,
    "lockUnityVolume": true
  },
  "recentLogs": [
    "[info] InnerTube ready in 115ms (WEB 2.20260623.01.00, player skipped)"
  ]
}
```

</details>

---

### - [ ] `2026-12-09 05:56 UTC` • ❤️ **Praise / General • Audio / Playback** — asdfghjkl

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟢 `Low` • `Windows`
- **Selected Tags:** —
- **Device ID:** `6716f0e1-c2e9-460c-80e7-8a10802b44cf`
- **Description:**
  - sdfghjklpoiuytwertyui

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-09T05:56:36.510Z` |
| **Route & Viewport** | `/home` (`1239x655`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `fluid` |
| **Audio Device** | Audio Output 1 (`sinkId: default`, `DAC Direct: OFF`, `Unity Lock: OFF`) |
| **Playback** | idle |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2026-12-09T07:26:03.263Z",
  "deviceId": "6716f0e1-c2e9-460c-80e7-8a10802b44cf",
  "reportType": "Praise / General",
  "priority": "Low",
  "platform": "Windows",
  "route": "/home",
  "viewport": "1239x655",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "fluid"
  },
  "playback": {
    "status": "idle",
    "track": null
  },
  "audioDevice": {
    "deviceId": "default",
    "label": "Audio Output 1",
    "dacDirectMode": false,
    "lockUnityVolume": false
  },
  "recentLogs": [
    "[info] InnerTube ready in 1182ms (WEB 2.20261206.00.00, player skipped)"
  ]
}
```

</details>

---

### - [ ] `2026-12-09 05:57 UTC` • ❤️ **Praise / General • Audio / Playback** — rohan jm

- **Status:** 🟡 `Open`
- **Priority & OS:** 🟢 `Low` • `Windows`
- **Selected Tags:** —
- **Device ID:** `6716f0e1-c2e9-460c-80e7-8a10802b44cf`
- **Description:**
  - grout bhar da

| Field | Value |
| :--- | :--- |
| **Timestamp** | `2026-12-09T05:57:33.439Z` |
| **Route & Viewport** | `/home` (`1239x655`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `fluid` |
| **Audio Device** | Audio Output 1 (`sinkId: default`, `DAC Direct: OFF`, `Unity Lock: OFF`) |
| **Playback** | idle |

<details>
<summary>🔍 Raw Diagnostics &amp; Logs</summary>

```json
{
  "timestamp": "2026-12-09T07:26:51.952Z",
  "deviceId": "6716f0e1-c2e9-460c-80e7-8a10802b44cf",
  "reportType": "Praise / General",
  "priority": "Low",
  "platform": "Windows",
  "route": "/home",
  "viewport": "1239x655",
  "userAgent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36",
  "ui": {
    "uiMode": "primary",
    "visualizerMode": "bars",
    "lyricRevealEffect": "fluid"
  },
  "playback": {
    "status": "idle",
    "track": null
  },
  "audioDevice": {
    "deviceId": "default",
    "label": "Audio Output 1",
    "dacDirectMode": false,
    "lockUnityVolume": false
  },
  "recentLogs": [
    "[info] InnerTube ready in 1182ms (WEB 2.20261206.00.00, player skipped)"
  ]
}
```

</details>

---
