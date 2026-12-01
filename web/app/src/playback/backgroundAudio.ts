/**
 * Cross-platform background playback keep-alive for iPhone (iOS Safari/PWA),
 * iPad (iPadOS), Android, PC, and Laptops.
 *
 * Mobile browsers suspend JS timers and revoke MediaSession lock-screen controls
 * during async track transitions or when playing in the background. Maintaining
 * `navigator.audioSession.type = 'playback'` (iOS/iPadOS 17+) alongside an
 * ultra-quiet 1-second PCM WAV keep-alive loop unlocked inside the initial user
 * gesture preserves the OS audio session across screen locks and tab switches.
 */

let keepAliveAudio: HTMLAudioElement | null = null;
let keepAliveUrl: string | null = null;
let hiddenAudioHost: HTMLDivElement | null = null;
let wantActive = false;
let lifecycleBound = false;
let lastKeepAliveRetryAt = 0;

/** Returns whether background keep-alive is currently expected to stay active. */
export function isBackgroundKeepAliveActive(): boolean {
  return wantActive;
}

/** Returns the cached inaudible 1-second PCM WAV data URL used for iOS element unlocking & keep-alive. */
export function getKeepAliveAudioUrl(): string {
  keepAliveUrl ??= buildSilentWavDataUrl();
  return keepAliveUrl;
}

/**
 * Attaches an HTMLAudioElement to a hidden fixed container in `document.body`
 * so iOS/iPadOS WebKit does not suspend or reap detached media elements in background.
 */
export function attachAudioToHiddenHost(audio: HTMLAudioElement): void {
  if (typeof document === 'undefined' || !document.body) return;
  if (!hiddenAudioHost || !document.body.contains(hiddenAudioHost)) {
    hiddenAudioHost = document.createElement('div');
    hiddenAudioHost.setAttribute('aria-hidden', 'true');
    hiddenAudioHost.style.cssText =
      'position:fixed;bottom:0;left:0;width:1px;height:1px;opacity:0.0001;pointer-events:none;overflow:hidden;z-index:-1;';
    document.body.appendChild(hiddenAudioHost);
  }
  if (audio.parentElement !== hiddenAudioHost) {
    hiddenAudioHost.appendChild(audio);
  }
}

/** Configures iOS 17+ / iPadOS 17+ / Safari audio session to 'playback' for uninterrupted lock-screen audio. */
export function ensurePlaybackAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      nav.audioSession.type = 'playback';
    }
  } catch {
    // Browser does not support AudioSession API
  }
}

/**
 * Builds a minimal 1-second 8kHz mono 8-bit ultra-quiet WAV loop.
 * Uses a sub-threshold +-1 LSB 40 Hz toggle at volume 0.0005 (~-114 dB, 100% inaudible)
 * so iOS/iPadOS WebKit does not treat pure constant 0x80 as empty silence and suspend the session.
 */
function buildSilentWavDataUrl(): string {
  const sampleRate = 8000;
  const numSamples = sampleRate; // 1 second
  const dataSize = numSamples;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const pcm = new Uint8Array(buffer, 44);
  for (let i = 0; i < dataSize; i++) {
    pcm[i] = i % 200 < 100 ? 128 : 129;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]!);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function ensureKeepAliveAudio(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!keepAliveAudio) {
    const audio = new Audio(getKeepAliveAudioUrl());
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.0005; // Inaudible, unmuted keep-alive so iPhone/iPad/Android holds audio focus
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    audio.addEventListener('pause', () => {
      if (!wantActive) return;
      const now = Date.now();
      if (now - lastKeepAliveRetryAt < 200) return;
      lastKeepAliveRetryAt = now;
      void audio.play().catch(() => {});
    });
    attachAudioToHiddenHost(audio);
    keepAliveAudio = audio;
  } else {
    attachAudioToHiddenHost(keepAliveAudio);
  }
  return keepAliveAudio;
}

/**
 * Call inside a synchronous user gesture (play/next/prev) to unlock background keep-alive
 * on iPhone/iPad Safari BEFORE async network calls complete.
 */
export function unlockBackgroundKeepAlive(): void {
  ensurePlaybackAudioSession();
  wantActive = true;
  const audio = ensureKeepAliveAudio();
  if (!audio) return;
  if (audio.paused) {
    void audio.play().catch(() => {});
  }
}

/** Enables or pauses the keep-alive loop based on whether playback is active, loading, or buffering. */
export function setBackgroundKeepAlive(active: boolean): void {
  if (active) ensurePlaybackAudioSession();
  wantActive = active;
  const audio = ensureKeepAliveAudio();
  if (!audio) return;
  if (active) {
    if (audio.paused) void audio.play().catch(() => {});
  } else if (!audio.paused) {
    audio.pause();
  }
}

/** Binds visibility/focus/lifecycle listeners once to keep AudioContext & playback alive across screen locks & tab switches. */
export function registerBackgroundLifecycle(onResumeNeeded: () => void): void {
  if (lifecycleBound || typeof document === 'undefined') return;
  lifecycleBound = true;
  ensurePlaybackAudioSession();

  const handleLifecycle = () => {
    if (!wantActive) return;
    ensurePlaybackAudioSession();
    onResumeNeeded();
    const audio = keepAliveAudio;
    if (audio && audio.paused) {
      void audio.play().catch(() => {});
    }
  };

  document.addEventListener('visibilitychange', handleLifecycle);
  document.addEventListener('resume', handleLifecycle);
  window.addEventListener('pageshow', handleLifecycle);
  window.addEventListener('focus', handleLifecycle);
  window.addEventListener('blur', handleLifecycle);
}
