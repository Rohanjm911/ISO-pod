import { create } from 'zustand';
import { isBackgroundKeepAliveActive } from '@/playback/backgroundAudio';
import { applySinkToTargets, useDacAudio } from './dacAudio';

export type Gains10 = [number, number, number, number, number, number, number, number, number, number];

export interface CustomEqPreset {
  id: string;
  name: string;
  gains: Gains10;
  bassBoost: number;
}

export interface EqPresetConfig {
  id: string;
  name: string;
  gains: Gains10;
  bassBoost: number;
  isCustom?: boolean;
}

export const FREQ_VALUES = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
export const FREQ_LABELS = ['32 Hz', '64 Hz', '125 Hz', '250 Hz', '500 Hz', '1 kHz', '2 kHz', '4 kHz', '8 kHz', '16 kHz'];
export const SHORT_FREQ_LABELS = ['32', '64', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];

export const POPULAR_PRESETS: EqPresetConfig[] = [
  {
    id: 'flat',
    name: 'Flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoost: 0,
  },
  {
    id: 'bass_boost',
    name: 'Bass Boost',
    gains: [8, 7, 5, 2, 0, 0, 0, 0, 1, 2],
    bassBoost: 6,
  },
  {
    id: 'bass_reducer',
    name: 'Bass Reducer',
    gains: [-6, -5, -3, -1, 0, 0, 0, 0, 0, 0],
    bassBoost: 0,
  },
  {
    id: 'vocal_booster',
    name: 'Vocal Booster',
    gains: [-2, -1, 0, 1, 3, 4, 3, 2, 1, 0],
    bassBoost: 0,
  },
  {
    id: 'treble_booster',
    name: 'Treble Booster',
    gains: [-1, 0, 0, 0, 0, 1, 2, 4, 6, 8],
    bassBoost: 0,
  },
  {
    id: 'electronic',
    name: 'Electronic / EDM',
    gains: [6, 5, 3, 0, -1, 1, 2, 4, 5, 6],
    bassBoost: 4,
  },
  {
    id: 'rock',
    name: 'Rock / Metal',
    gains: [5, 4, 3, 1, -1, -1, 1, 3, 4, 5],
    bassBoost: 3,
  },
  {
    id: 'hip_hop',
    name: 'Hip-Hop / Trap',
    gains: [8, 7, 5, 2, 0, 1, 2, 1, 3, 4],
    bassBoost: 6,
  },
  {
    id: 'pop',
    name: 'Pop',
    gains: [2, 3, 4, 2, 1, 2, 3, 4, 3, 2],
    bassBoost: 2,
  },
  {
    id: 'acoustic',
    name: 'Acoustic / Folk',
    gains: [3, 3, 2, 1, 1, 2, 2, 3, 3, 3],
    bassBoost: 0,
  },
  {
    id: 'classical',
    name: 'Classical',
    gains: [4, 3, 2, 1, 0, 0, 0, 2, 3, 4],
    bassBoost: 0,
  },
  {
    id: 'jazz',
    name: 'Jazz / Blues',
    gains: [3, 3, 2, 1, 1, 1, 0, 1, 2, 3],
    bassBoost: 1,
  },
  {
    id: 'deep_lounge',
    name: 'Deep Lounge',
    gains: [7, 6, 4, 1, -1, 0, 1, 2, 4, 5],
    bassBoost: 5,
  },
  {
    id: 'spoken',
    name: 'Dialogue / Spoken',
    gains: [-8, -6, -3, 0, 2, 4, 4, 3, 1, -1],
    bassBoost: 0,
  },
];

export const EQ_PRESETS = POPULAR_PRESETS;
export type EqPreset = string;

const STORAGE_KEY = 'isopod:equalizer-config-v2';
const CUSTOM_PRESETS_KEY = 'isopod:custom-eq-presets';

export type AudioVibe = 'normal' | 'slowed-reverb' | 'nightcore' | 'custom';

interface SavedEqConfig {
  enabled: boolean;
  preset: string;
  gains: Gains10;
  bassBoost: number;
  bassBoostEnabled: boolean;
  playbackRate?: number;
  reverbLevel?: number;
  preservePitch?: boolean;
  loudnessNormalize?: boolean;
  vibe?: AudioVibe;
}

interface EqualizerStore {
  enabled: boolean;
  preset: string;
  gains: Gains10;
  bassBoost: number; // 0 - 12 dB
  bassBoostEnabled: boolean;
  playbackRate: number; // 0.70 - 1.50
  reverbLevel: number; // 0 - 0.80
  preservePitch: boolean;
  loudnessNormalize: boolean;
  vibe: AudioVibe;
  customPresets: CustomEqPreset[];

  setEnabled: (enabled: boolean) => void;
  setPreset: (presetId: string) => void;
  setBandGain: (index: number, gain: number) => void;
  setAllGains: (gains: Gains10) => void;
  setBassBoost: (boost: number) => void;
  setBassBoostEnabled: (enabled: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setReverbLevel: (level: number) => void;
  setPreservePitch: (preserve: boolean) => void;
  setLoudnessNormalize: (enabled: boolean) => void;
  applyAudioVibe: (vibe: Exclude<AudioVibe, 'custom'>) => void;
  resetEq: () => void;

  saveCustomPreset: (name: string) => CustomEqPreset;
  deleteCustomPreset: (id: string) => void;
  importCustomPreset: (data: string | object) => { success: boolean; message: string; preset?: CustomEqPreset };
  exportPreset: (presetId?: string) => string;
}

function loadSaved(): SavedEqConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.gains) && parsed.gains.length === 10) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return {
    enabled: true,
    preset: 'flat',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    bassBoost: 0,
    bassBoostEnabled: false,
  };
}

function loadCustomPresets(): CustomEqPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function save(config: SavedEqConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

function saveCustomPresetsToDisk(presets: CustomEqPreset[]) {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

// Web Audio chain references
let audioCtx: AudioContext | null = null;
let currentCtx: AudioContext | null = null;
let eqMasterGain: GainNode | null = null;
let deckGains: GainNode[] = [];
let eqFilters: BiquadFilterNode[] = [];
let bassFilter: BiquadFilterNode | null = null;
let reverbConvolver: ConvolverNode | null = null;
let reverbDryGain: GainNode | null = null;
let reverbWetGain: GainNode | null = null;
let limiterNode: DynamicsCompressorNode | null = null;
let loudnessMakeupGain: GainNode | null = null;
let activeAnalyserNode: AnalyserNode | null = null;
const mediaSources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
const playbackElements = new Set<HTMLAudioElement>();

function buildImpulseResponse(ctx: AudioContext, durationSec = 2.1, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(rate * durationSec));
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

export function applyPlaybackSpeedToElement(audio: HTMLAudioElement | null | undefined): void {
  if (!audio) return;
  playbackElements.add(audio);
  const { playbackRate, preservePitch } = useEqualizer.getState();
  const dacBypass = useDacAudio.getState().dacDirectMode;
  const targetRate = dacBypass ? 1 : playbackRate;
  const targetPreserve = dacBypass ? true : preservePitch;
  try {
    if (Math.abs(audio.playbackRate - targetRate) > 0.005) {
      audio.playbackRate = targetRate;
    }
    const pitchEl = audio as HTMLAudioElement & {
      preservesPitch?: boolean;
      mozPreservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
    };
    if ('preservesPitch' in pitchEl) pitchEl.preservesPitch = targetPreserve;
    if ('mozPreservesPitch' in pitchEl) pitchEl.mozPreservesPitch = targetPreserve;
    if ('webkitPreservesPitch' in pitchEl) pitchEl.webkitPreservesPitch = targetPreserve;
  } catch {
    // ignore on proxy/iframe adapters
  }
}

function syncPlaybackSpeedToAllElements(): void {
  playbackElements.forEach((el) => applyPlaybackSpeedToElement(el));
}

export function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx || audioCtx.state === 'closed') {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    const { preferredSampleRate, sinkId } = useDacAudio.getState();
    try {
      audioCtx = new AudioContextClass({
        latencyHint: 'playback',
        ...(preferredSampleRate !== 'native' ? { sampleRate: preferredSampleRate } : {}),
      });
    } catch {
      audioCtx = new AudioContextClass({ latencyHint: 'playback' });
    }
    useDacAudio.getState().setActiveSampleRateHz(audioCtx.sampleRate);
    if (sinkId !== 'default') {
      void applySinkToTargets(sinkId, [], audioCtx);
    }
    audioCtx.addEventListener?.('statechange', () => {
      if (!audioCtx) return;
      if (audioCtx.state === 'running' && eqFilters.length > 0) {
        const { enabled, gains, bassBoost, bassBoostEnabled } = useEqualizer.getState();
        applyWebAudioSettings(enabled, gains, bassBoost, bassBoostEnabled);
      } else if (
        (audioCtx.state === 'suspended' || (audioCtx.state as string) === 'interrupted') &&
        isBackgroundKeepAliveActive()
      ) {
        void audioCtx.resume().catch(() => {});
      }
    });
  }
  return audioCtx;
}

export function resumeAudioContext(): void {
  const ctx = getAudioContext();
  if (ctx && (ctx.state === 'suspended' || (ctx.state as string) === 'interrupted')) {
    void ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running' && eqFilters.length > 0) {
          const { enabled, gains, bassBoost, bassBoostEnabled } = useEqualizer.getState();
          applyWebAudioSettings(enabled, gains, bassBoost, bassBoostEnabled);
        }
      })
      .catch(() => {});
  }
}

export function getOrCreateMediaElementSource(
  ctx: AudioContext,
  audio: HTMLAudioElement,
): MediaElementAudioSourceNode {
  let source = mediaSources.get(audio);
  if (!source) {
    source = ctx.createMediaElementSource(audio);
    mediaSources.set(audio, source);
  }
  return source;
}

export function getActiveAnalyser(): AnalyserNode | null {
  return activeAnalyserNode;
}

export function ensureEqualizerGraph(ctx: AudioContext): {
  input: AudioNode;
  output: AudioNode;
  analyser: AnalyserNode;
} {
  currentCtx = ctx;

  if (eqFilters.length === 0) {
    const types: BiquadFilterType[] = [
      'lowshelf',
      'peaking',
      'peaking',
      'peaking',
      'peaking',
      'peaking',
      'peaking',
      'peaking',
      'peaking',
      'highshelf',
    ];

    eqFilters = FREQ_VALUES.map((freq, i) => {
      const filter = ctx.createBiquadFilter();
      filter.type = types[i]!;
      filter.frequency.setValueAtTime(freq, ctx.currentTime);
      const q = types[i] === 'peaking' ? 1.414 : 0.707;
      filter.Q.setValueAtTime(q, ctx.currentTime);
      filter.gain.setValueAtTime(0, ctx.currentTime);
      return filter;
    });

    bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowshelf';
    bassFilter.frequency.setValueAtTime(80, ctx.currentTime);
    bassFilter.gain.setValueAtTime(0, ctx.currentTime);

    // Chain: eq0 -> eq1 -> ... -> eq9 -> bassFilter -> [dry + convolver reverb] -> limiter -> makeup -> analyser -> destination
    for (let i = 0; i < eqFilters.length - 1; i++) {
      eqFilters[i]!.connect(eqFilters[i + 1]!);
    }
    eqFilters[eqFilters.length - 1]!.connect(bassFilter);

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    activeAnalyserNode = analyser;

    reverbDryGain = ctx.createGain();
    reverbDryGain.gain.setValueAtTime(1, ctx.currentTime);
    reverbWetGain = ctx.createGain();
    reverbWetGain.gain.setValueAtTime(0, ctx.currentTime);
    loudnessMakeupGain = ctx.createGain();
    loudnessMakeupGain.gain.setValueAtTime(1, ctx.currentTime);

    bassFilter.connect(reverbDryGain);
    if (typeof ctx.createConvolver === 'function') {
      reverbConvolver = ctx.createConvolver();
      reverbConvolver.buffer = buildImpulseResponse(ctx);
      bassFilter.connect(reverbConvolver);
      reverbConvolver.connect(reverbWetGain);
    }

    if (typeof ctx.createDynamicsCompressor === 'function') {
      limiterNode = ctx.createDynamicsCompressor();
      limiterNode.threshold.setValueAtTime(-2, ctx.currentTime);
      limiterNode.knee.setValueAtTime(8, ctx.currentTime);
      limiterNode.ratio.setValueAtTime(4, ctx.currentTime);
      limiterNode.attack.setValueAtTime(0.003, ctx.currentTime);
      limiterNode.release.setValueAtTime(0.15, ctx.currentTime);
      reverbDryGain.connect(limiterNode);
      reverbWetGain.connect(limiterNode);
      limiterNode.connect(loudnessMakeupGain);
    } else {
      reverbDryGain.connect(loudnessMakeupGain);
      reverbWetGain.connect(loudnessMakeupGain);
    }
    loudnessMakeupGain.connect(analyser);
    analyser.connect(ctx.destination);
  }

  return {
    input: eqFilters[0]!,
    output: bassFilter!,
    analyser: activeAnalyserNode!,
  };
}

export function connectAudioElementToEqualizer(
  audio: HTMLAudioElement,
  deckIndex: number,
): GainNode | null {
  const ctx = getAudioContext();
  if (!ctx) return null;

  const { input } = ensureEqualizerGraph(ctx);

  if (!eqMasterGain) {
    eqMasterGain = new GainNode(ctx, { gain: 1 });
    eqMasterGain.connect(input);
  }

  let source: MediaElementAudioSourceNode | null = null;
  try {
    source = getOrCreateMediaElementSource(ctx, audio);
  } catch (err) {
    console.warn('ISO pod Equalizer: MediaElementSource init warning:', err);
    return null;
  }

  let deckGain = deckGains[deckIndex];
  if (!deckGain) {
    deckGain = new GainNode(ctx, { gain: 1 });
    deckGains[deckIndex] = deckGain;
    deckGain.connect(eqMasterGain);
  }

  try {
    source.connect(deckGain);
  } catch {
    // already connected
  }

  const { enabled, gains, bassBoost, bassBoostEnabled } = useEqualizer.getState();
  applyWebAudioSettings(enabled, gains, bassBoost, bassBoostEnabled);
  applyPlaybackSpeedToElement(audio);

  return deckGain;
}

export function syncEqualizerForDacMode(): void {
  const { enabled, gains, bassBoost, bassBoostEnabled } = useEqualizer.getState();
  applyWebAudioSettings(enabled, gains, bassBoost, bassBoostEnabled);
}

export function isEqualizerDeckRouted(deckIndex: number): boolean {
  return Boolean(getAudioContext() && eqMasterGain && deckGains[deckIndex]);
}

export function applyEqualizerVolumes(level: number, faderGains: number[]): boolean {
  const ctx = getAudioContext();
  if (!ctx || !eqMasterGain) return false;
  setAudioParamSmooth(ctx, eqMasterGain.gain, level);
  faderGains.forEach((fader, i) => {
    const deckGain = deckGains[i];
    if (deckGain) {
      setAudioParamSmooth(ctx, deckGain.gain, fader);
    }
  });
  return true;
}

function setAudioParamSmooth(ctx: AudioContext, param: AudioParam, target: number): void {
  if (ctx.state !== 'running') {
    param.value = target;
    return;
  }
  const now = ctx.currentTime;
  try {
    param.cancelScheduledValues?.(now);
    param.setTargetAtTime(target, now, 0.012);
  } catch {
    param.value = target;
  }
}

function applyWebAudioSettings(
  enabled: boolean,
  gains: Gains10,
  bassBoost: number,
  bassBoostEnabled: boolean,
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (eqFilters.length === 0) {
    ensureEqualizerGraph(ctx);
  }

  resumeAudioContext();
  const dacBypass = useDacAudio.getState().dacDirectMode;
  const effectiveEnabled = enabled && !dacBypass;

  eqFilters.forEach((filter, idx) => {
    const targetGain = effectiveEnabled ? (gains[idx] ?? 0) : 0;
    setAudioParamSmooth(ctx, filter.gain, targetGain);
  });

  if (bassFilter) {
    const targetBass = effectiveEnabled && bassBoostEnabled ? bassBoost : 0;
    setAudioParamSmooth(ctx, bassFilter.gain, targetBass);
  }

  const { reverbLevel, loudnessNormalize } = useEqualizer.getState();
  const wet = !dacBypass ? Math.max(0, Math.min(0.8, reverbLevel)) : 0;
  if (reverbDryGain && reverbWetGain) {
    setAudioParamSmooth(ctx, reverbDryGain.gain, 1 - wet * 0.25);
    setAudioParamSmooth(ctx, reverbWetGain.gain, wet);
  }

  const normalizeOn = loudnessNormalize && !dacBypass;
  if (limiterNode) {
    setAudioParamSmooth(ctx, limiterNode.threshold, normalizeOn ? -16 : -2);
    setAudioParamSmooth(ctx, limiterNode.knee, normalizeOn ? 18 : 8);
    setAudioParamSmooth(ctx, limiterNode.ratio, normalizeOn ? 3.2 : 4);
    setAudioParamSmooth(ctx, limiterNode.attack, normalizeOn ? 0.015 : 0.003);
    setAudioParamSmooth(ctx, limiterNode.release, normalizeOn ? 0.25 : 0.15);
  }
  if (loudnessMakeupGain) {
    setAudioParamSmooth(ctx, loudnessMakeupGain.gain, normalizeOn ? 1.38 : 1);
  }
  syncPlaybackSpeedToAllElements();
}

export function attachEqualizerToContext(
  ctx: AudioContext,
  sourceNode: AudioNode,
  destinationNode?: AudioNode,
): { inputNode: AudioNode; outputNode: AudioNode } {
  const { input, output, analyser } = ensureEqualizerGraph(ctx);
  // Hand off from direct deckGains -> eqMasterGain to AutoMix's Deck -> master -> input
  // so the same MediaElementAudioSourceNode is never routed twice in parallel.
  if (eqMasterGain) {
    try {
      eqMasterGain.disconnect();
    } catch {
      // ignore
    }
  }
  try {
    sourceNode.connect(input);
  } catch {
    // already connected
  }

  if (destinationNode && destinationNode !== analyser) {
    try {
      analyser.connect(destinationNode);
    } catch {
      // already connected
    }
  }

  const { enabled, gains, bassBoost, bassBoostEnabled } = useEqualizer.getState();
  applyWebAudioSettings(enabled, gains, bassBoost, bassBoostEnabled);

  return { inputNode: input, outputNode: output };
}

if (typeof window !== 'undefined') {
  (window as unknown as { __bcEqualizer?: object }).__bcEqualizer = {
    get ctx() {
      return currentCtx;
    },
    get state() {
      return currentCtx?.state;
    },
    get filters() {
      return eqFilters;
    },
    get bassFilter() {
      return bassFilter;
    },
    get master() {
      return eqMasterGain;
    },
    get analyser() {
      return activeAnalyserNode;
    },
    resume: resumeAudioContext,
  };
}

const initial = loadSaved();
const initialCustom = loadCustomPresets();

export const useEqualizer = create<EqualizerStore>()((set, get) => {
  const persistState = (next?: Partial<SavedEqConfig>) => {
    const s = get();
    save({
      enabled: next?.enabled ?? s.enabled,
      preset: next?.preset ?? s.preset,
      gains: next?.gains ?? s.gains,
      bassBoost: next?.bassBoost ?? s.bassBoost,
      bassBoostEnabled: next?.bassBoostEnabled ?? s.bassBoostEnabled,
      playbackRate: next?.playbackRate ?? s.playbackRate,
      reverbLevel: next?.reverbLevel ?? s.reverbLevel,
      preservePitch: next?.preservePitch ?? s.preservePitch,
      loudnessNormalize: next?.loudnessNormalize ?? s.loudnessNormalize,
      vibe: next?.vibe ?? s.vibe,
    });
  };
  const syncAudio = () => {
    const s = get();
    applyWebAudioSettings(s.enabled, s.gains, s.bassBoost, s.bassBoostEnabled);
    syncPlaybackSpeedToAllElements();
  };

  return {
    enabled: initial.enabled,
    preset: initial.preset,
    gains: initial.gains,
    bassBoost: initial.bassBoost,
    bassBoostEnabled: initial.bassBoostEnabled,
    playbackRate: typeof initial.playbackRate === 'number' ? initial.playbackRate : 1,
    reverbLevel: typeof initial.reverbLevel === 'number' ? initial.reverbLevel : 0,
    preservePitch: typeof initial.preservePitch === 'boolean' ? initial.preservePitch : true,
    loudnessNormalize: Boolean(initial.loudnessNormalize),
    vibe: initial.vibe ?? 'normal',
    customPresets: initialCustom,

    setEnabled: (enabled) => {
      set({ enabled });
      persistState({ enabled });
      syncAudio();
    },

  setPreset: (presetId) => {
    const popular = POPULAR_PRESETS.find((x) => x.id === presetId);
    const custom = get().customPresets.find((x) => x.id === presetId);
    const p = popular || custom;

    if (!p) {
      if (presetId === 'custom') {
        set({ preset: 'custom' });
      }
      return;
    }

    const nextGains = [...p.gains] as Gains10;
    const nextBass = p.bassBoost;
    const nextBassEnabled = p.bassBoost > 0;
    const nextEnabled = presetId === 'flat' ? get().enabled : true;

    set({
      enabled: nextEnabled,
      preset: presetId,
      gains: nextGains,
      bassBoost: nextBass,
      bassBoostEnabled: nextBassEnabled,
    });

    save({
      enabled: nextEnabled,
      preset: presetId,
      gains: nextGains,
      bassBoost: nextBass,
      bassBoostEnabled: nextBassEnabled,
    });
    applyWebAudioSettings(nextEnabled, nextGains, nextBass, nextBassEnabled);
  },

  setBandGain: (index, gain) => {
    const clamped = Math.max(-12, Math.min(12, Math.round(gain * 2) / 2));
    const nextGains = [...get().gains] as Gains10;
    nextGains[index] = clamped;

    set({ enabled: true, gains: nextGains, preset: 'custom' });
    const { bassBoost, bassBoostEnabled } = get();
    save({ enabled: true, preset: 'custom', gains: nextGains, bassBoost, bassBoostEnabled });
    applyWebAudioSettings(true, nextGains, bassBoost, bassBoostEnabled);
  },

  setAllGains: (gains) => {
    const clamped = gains.map((g) => Math.max(-12, Math.min(12, Math.round(g * 2) / 2))) as Gains10;
    set({ enabled: true, gains: clamped, preset: 'custom' });
    const { bassBoost, bassBoostEnabled } = get();
    save({ enabled: true, preset: 'custom', gains: clamped, bassBoost, bassBoostEnabled });
    applyWebAudioSettings(true, clamped, bassBoost, bassBoostEnabled);
  },

  setBassBoost: (boost) => {
    const clamped = Math.max(0, Math.min(12, Math.round(boost)));
    const nextEnabled = clamped > 0 ? true : get().enabled;
    set({ enabled: nextEnabled, bassBoost: clamped, bassBoostEnabled: clamped > 0, preset: 'custom' });
    const { gains } = get();
    save({ enabled: nextEnabled, preset: 'custom', gains, bassBoost: clamped, bassBoostEnabled: clamped > 0 });
    applyWebAudioSettings(nextEnabled, gains, clamped, clamped > 0);
  },

  setBassBoostEnabled: (bassBoostEnabled) => {
    const currentBoost = get().bassBoost;
    const nextBoost = bassBoostEnabled && currentBoost === 0 ? 6 : currentBoost;
    const nextEnabled = bassBoostEnabled ? true : get().enabled;
    set({ enabled: nextEnabled, bassBoost: nextBoost, bassBoostEnabled, preset: 'custom' });
    persistState({ enabled: nextEnabled, preset: 'custom', bassBoost: nextBoost, bassBoostEnabled });
    syncAudio();
  },

  setPlaybackRate: (rate) => {
    const clamped = Math.max(0.7, Math.min(1.5, Math.round(rate * 100) / 100));
    set({ playbackRate: clamped, vibe: 'custom' });
    persistState({ playbackRate: clamped, vibe: 'custom' });
    syncAudio();
  },

  setReverbLevel: (level) => {
    const clamped = Math.max(0, Math.min(0.8, Math.round(level * 100) / 100));
    set({ reverbLevel: clamped, vibe: 'custom' });
    persistState({ reverbLevel: clamped, vibe: 'custom' });
    syncAudio();
  },

  setPreservePitch: (preservePitch) => {
    set({ preservePitch, vibe: 'custom' });
    persistState({ preservePitch, vibe: 'custom' });
    syncAudio();
  },

  setLoudnessNormalize: (loudnessNormalize) => {
    set({ loudnessNormalize });
    persistState({ loudnessNormalize });
    syncAudio();
  },

  applyAudioVibe: (vibe) => {
    const presets: Record<Exclude<AudioVibe, 'custom'>, { rate: number; reverb: number; pitch: boolean }> = {
      normal: { rate: 1, reverb: 0, pitch: true },
      'slowed-reverb': { rate: 0.84, reverb: 0.38, pitch: false },
      nightcore: { rate: 1.22, reverb: 0.08, pitch: false },
    };
    const cfg = presets[vibe];
    set({
      playbackRate: cfg.rate,
      reverbLevel: cfg.reverb,
      preservePitch: cfg.pitch,
      vibe,
    });
    persistState({
      playbackRate: cfg.rate,
      reverbLevel: cfg.reverb,
      preservePitch: cfg.pitch,
      vibe,
    });
    syncAudio();
  },

  resetEq: () => {
    get().setPreset('flat');
  },

  saveCustomPreset: (name) => {
    const cleanName = name.trim() || `Custom EQ ${get().customPresets.length + 1}`;
    const newPreset: CustomEqPreset = {
      id: `custom_${Date.now()}`,
      name: cleanName,
      gains: [...get().gains] as Gains10,
      bassBoost: get().bassBoostEnabled ? get().bassBoost : 0,
    };
    const nextCustom = [...get().customPresets, newPreset];
    set({ customPresets: nextCustom, preset: newPreset.id });
    saveCustomPresetsToDisk(nextCustom);
    const { enabled, gains, bassBoost, bassBoostEnabled } = get();
    save({ enabled, preset: newPreset.id, gains, bassBoost, bassBoostEnabled });
    return newPreset;
  },

  deleteCustomPreset: (id) => {
    const nextCustom = get().customPresets.filter((p) => p.id !== id);
    set({ customPresets: nextCustom, preset: get().preset === id ? 'flat' : get().preset });
    saveCustomPresetsToDisk(nextCustom);
    if (get().preset === id) {
      get().setPreset('flat');
    }
  },

  importCustomPreset: (data) => {
    try {
      let parsed: any = data;
      if (typeof data === 'string') {
        if (data.length > 64 * 1024) {
          return { success: false, message: 'Preset file exceeds 64 KB size limit' };
        }
        parsed = JSON.parse(data.trim());
      }
      if (!parsed || typeof parsed !== 'object') {
        return { success: false, message: 'Invalid or empty preset data' };
      }

      let gains: unknown[] = [];
      const rawName = typeof parsed.name === 'string' ? parsed.name.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 60) : '';
      let name = rawName || 'Imported EQ';
      let bassBoost =
        typeof parsed.bassBoost === 'number' && Number.isFinite(parsed.bassBoost)
          ? Math.max(0, Math.min(12, parsed.bassBoost))
          : 0;

      if (Array.isArray(parsed.gains)) {
        gains = parsed.gains;
      } else if (Array.isArray(parsed)) {
        gains = parsed;
      }

      if (gains.length < 5) {
        return { success: false, message: 'Preset must contain at least 5 to 10 frequency band values' };
      }

      const clampGain = (v: unknown): number => {
        const n = Number(v);
        if (!Number.isFinite(n)) return 0;
        return Math.max(-12, Math.min(12, Math.round(n * 2) / 2));
      };

      // If imported preset has 5 bands, interpolate to 10 bands
      let normalizedGains: Gains10;
      if (gains.length === 5) {
        const g = gains.map(clampGain);
        normalizedGains = [g[0]!, g[0]!, g[1]!, g[1]!, g[2]!, g[2]!, g[3]!, g[3]!, g[4]!, g[4]!];
      } else {
        // Take first 10, pad with 0 if needed
        normalizedGains = [
          gains[0] ?? 0,
          gains[1] ?? 0,
          gains[2] ?? 0,
          gains[3] ?? 0,
          gains[4] ?? 0,
          gains[5] ?? 0,
          gains[6] ?? 0,
          gains[7] ?? 0,
          gains[8] ?? 0,
          gains[9] ?? 0,
        ].map(clampGain) as Gains10;
      }

      const newPreset: CustomEqPreset = {
        id: `custom_${Date.now()}`,
        name,
        gains: normalizedGains,
        bassBoost,
      };

      const nextCustom = [...get().customPresets, newPreset];
      set({
        customPresets: nextCustom,
        preset: newPreset.id,
        gains: normalizedGains,
        bassBoost,
        bassBoostEnabled: bassBoost > 0,
      });

      saveCustomPresetsToDisk(nextCustom);
      const { enabled } = get();
      save({ enabled, preset: newPreset.id, gains: normalizedGains, bassBoost, bassBoostEnabled: bassBoost > 0 });
      applyWebAudioSettings(enabled, normalizedGains, bassBoost, bassBoost > 0);

      return { success: true, message: `Successfully imported "${name}"!`, preset: newPreset };
    } catch (e: any) {
      return { success: false, message: `Failed to parse JSON: ${e.message || String(e)}` };
    }
  },

  exportPreset: (presetId) => {
    const targetId = presetId || get().preset;
    const popular = POPULAR_PRESETS.find((x) => x.id === targetId);
    const custom = get().customPresets.find((x) => x.id === targetId);
    const p = popular || custom;

    const exportData = {
      name: p ? p.name : 'Custom EQ',
      frequencies: FREQ_VALUES,
      gains: p ? p.gains : get().gains,
      bassBoost: p ? p.bassBoost : (get().bassBoostEnabled ? get().bassBoost : 0),
      version: '10-band-v2',
    };

    return JSON.stringify(exportData, null, 2);
  },
  };
});
