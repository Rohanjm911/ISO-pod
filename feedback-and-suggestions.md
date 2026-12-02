# 🎧 ISO pod — Feedback & Suggestions Log

> Automated log of bug reports, feature ideas, UI suggestions, and live audio diagnostics submitted directly from **ISO pod** (`Feedback & Suggestions`).

| Status Legend | Priority Legend | Report Types |
| :--- | :--- | :--- |
| `🟡 Open` — Pending review / fix<br>`✅ Fixed` — Resolved / implemented | `🟢 Low` — Minor polish<br>`🟠 Medium` — Annoying<br>`🔴 High / Urgent` — Breaks flow | `🐛 Bug Report` • `💡 Feature Idea`<br>`🎨 UI / Design` • `❤️ General` |

---

## 📊 Summary Table

| Status | Submitted (UTC) | Type & Category | Priority | OS | Summary | Device ID | Route | Audio Device |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 🟡 Open | `2026-12-02 19:27` | 🐛 Audio / Playback | 🟠 `Medium` | `Windows` | bohat bakchodi hai boss | `—` | `/home` | Headphones (Audio hs 2.0 headset) (31b2:1132) |
| 🟡 Open | `2026-12-02 19:53` | 🐛 Bug Report • Audio / Playback | 🟠 `Medium` | `Windows` | demo 2 | `83c5eacf-1eea-4310-b1e0-9ce5f57df5d2` | `/home` | Headphones (Audio hs 2.0 headset) (31b2:1132) |

---

## 📝 Detailed Entries

### - [ ] `2026-12-02 19:27 UTC` • 🐛 **Audio / Playback** — bohat bakchodi hai boss

| Field | Value |
| :--- | :--- |
| **Status** | 🟡 `Open` |
| **Timestamp** | `2026-12-02T19:27:08.204Z` |
| **Priority & OS** | 🟠 `Medium` • `Windows` |
| **Device ID** | `—` |
| **Route & Viewport** | `/home` (`1536x695`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `typewriter` |
| **Audio Device** | Headphones (Audio hs 2.0 headset) (31b2:1132) (`DAC Direct: ON`, `Unity Lock: ON`) |
| **Playback** | `paused` — Gehra Hua (From "Dhurandhar") (`WEB` • `AAC` `128kbps` `44100Hz`) |

**Description:**
> _No additional description provided._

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

| Field | Value |
| :--- | :--- |
| **Status** | 🟡 `Open` |
| **Timestamp** | `2026-12-02T19:53:16.145Z` |
| **Priority & OS** | 🟠 `Medium` • `Windows` |
| **Selected Tags** | — |
| **Device ID** | `83c5eacf-1eea-4310-b1e0-9ce5f57df5d2` |
| **Route & Viewport** | `/home` (`1536x695`) |
| **UI & Effects** | `primary` • Visualizer: `bars` • Lyrics FX: `typewriter` |
| **Audio Device** | Headphones (Audio hs 2.0 headset) (31b2:1132) (`sinkId: default`, `DAC Direct: ON`, `Unity Lock: ON`) |
| **Playback** | `paused` — Gehra Hua Eclipsa Audio (`WEB` • `AAC` `128kbps` `44100Hz`) |

**Description:**
> this is just to test the feedback system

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
