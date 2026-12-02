import type { DetectedExtension } from '@bitchord/shared/bridge';
import { create } from 'zustand';
import { isVideoOrMissingArt, resolveAutoAlbumArt } from '@/data/apple/albumArt';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { useAddons } from '@/data/sources/addonsStore';
import { isExternalTrackId } from '@/data/sources/externalSources';
import type { Track } from '@/data/music/types';
import { extensionQueryKey } from '@/extension/useExtension';
import { artworkAtPixels } from '@/lib/artwork';
import { getProxyUrl } from '@/lib/iosProxy';
import { isIosDevice } from '@/lib/platform';
import { queryClient } from '@/lib/queryClient';
import { useVideo } from '@/state/video';
import { extendStation } from '@/playback/queue/builder';
import {
  applyJump,
  asEntry,
  BACK_RESTARTS_AFTER_SEC,
  buildContextQueue,
  buildOneOffQueue,
  playedUserQueueIndices,
  sectionedOrder,
  shuffledStartingOrder,
  shuffledUpcomingOrder,
  upcomingUserQueueIndices,
  userQueueInsertionIndex,
  type QueueEntry,
  type QueueSource,
} from '@/playback/queue/timeline';
import { trackLog } from '@/playback/trackLog';
import {
  attachAudioToHiddenHost,
  getKeepAliveAudioUrl,
  registerBackgroundLifecycle,
  setBackgroundKeepAlive,
  unlockBackgroundKeepAlive,
} from '@/playback/backgroundAudio';
import type { LoadedTrack, StreamStats, YouTubeEngine } from '@/playback/youtube/engine';
import type { AutomixGraph, AutoDJSnapshot } from '@/playback/automix';
import {
  detectSkipSegments,
  findActiveSkipSegment,
  isYouTubeMusicSource,
  segmentKey,
  type SkipSegment,
} from '@/playback/introOutroSkip';
import {
  applyEqualizerVolumes,
  connectAudioElementToEqualizer,
  getActiveAnalyser,
  getAudioContext,
  isEqualizerDeckRouted,
  resumeAudioContext,
} from '@/state/equalizer';
import { registerDacTargets, useDacAudio } from '@/state/dacAudio';

export interface NowPlaying {
  videoId: string;
  title: string;
  artist: string;
  /** Largest available; size it for display with sizedArtwork(). */
  artworkUrl: string | null;
  durationSec: number;
  /** "251 opus 140kbps via VISIONOS", once known; for the debug panel. */
  streamInfo: string | null;
  /** The audio stream field by field, once known; for stats for nerds. */
  stream: (StreamStats & { client: string }) | null;
}

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'buffering' | 'error';
export type RepeatMode = 'off' | 'all' | 'one';

/** Crossfade lengths offered, in seconds; 0 is off. */
export const CROSSFADE_CHOICES = [0, 2, 3, 6, 9, 12] as const;

interface Settings {
  shuffle: boolean;
  repeat: RepeatMode;
  /** Keep playing similar music (YouTube Music radio) when the queue runs out. */
  autoplay: boolean;
  volume: number;
  muted: boolean;
  crossfadeSec: number;
  /** AutoMix: beat-matched, phrase-aligned DJ blends between tracks (playback/automix). Overrides crossfadeSec. */
  automix: boolean;
  /** AutoMix's blend length, in bars: a maximum, shortened for weak beat grids. */
  automixBars: number;
  /** Stats for nerds: the stream's codec, bitrate and sample rate, and what Automix is doing, under the artist. */
  showNerdStats: boolean;
  /** Automatically detect and skip music-video intros, skits, and end credits. */
  skipIntroOutro: boolean;
}

interface PlayerState extends Settings {
  /** The whole timeline: what played, what plays, what's next (playback/queue/timeline.ts). */
  queue: QueueEntry[];
  /** The playing entry in [queue]; -1 when nothing is loaded. */
  index: number;
  nowPlaying: NowPlaying | null;
  status: PlayerStatus;
  error: string | null;
  /** Bumped whenever the audio element in front changes (crossfade swaps them). */
  deck: number;
  /** AutoMix's loop, while it runs: what it plans and when. */
  automixState: AutoDJSnapshot | null;
  /** A loop mix is playing from its decks: read the position from getPlayhead(), not the element. */
  mixing: boolean;

  /** Plays [tracks] as the context (an album, a playlist), from [startIndex]. */
  playTracks: (tracks: Track[], startIndex: number, source: QueueSource) => void;
  /** Plays one song on its own (search, home); AutoPlay carries on after it. */
  playTrack: (track: Track, source: QueueSource) => void;
  /** Plays a bare video id (the Debug page). */
  playVideo: (videoId: string, hint?: Partial<Omit<NowPlaying, 'videoId'>>) => Promise<void>;
  playNext: (tracks: Track[], source?: QueueSource | null) => void;
  addToQueue: (tracks: Track[], source?: QueueSource | null) => void;
  /** Tapping a row in Up Next (QueueTimeline.computeJumpOrder). */
  jumpTo: (index: number) => void;
  removeAt: (index: number) => void;
  /** Moves an upcoming row; both indices are into [queue] and after the playing one. */
  move: (from: number, to: number) => void;
  /** "Clear": the upcoming hand-queued tracks. The album or playlist and AutoPlay stay. */
  clearUpNext: () => void;
  next: () => void;
  previous: () => void;
  togglePlay: () => void;
  seek: (seconds: number) => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setAutoplay: (on: boolean) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setCrossfade: (seconds: number) => void;
  setAutomix: (on: boolean) => void;
  setAutomixBars: (bars: number) => void;
  setShowNerdStats: (on: boolean) => void;
  setSkipIntroOutro: (on: boolean) => void;
  smartShuffleQueue: () => void;
  deduplicateQueue: () => number;
  sortUpcomingQueue: (by: 'title' | 'artist' | 'duration') => void;
}

// ---- Settings, kept across visits ---------------------------------------------------

const SETTINGS_KEY = 'isopod:player';
const SESSION_KEY = 'isopod:playback-session';
const MAX_SAVED_QUEUE = 40;
const DEFAULT_SETTINGS: Settings = {
  shuffle: false,
  repeat: 'off',
  autoplay: true,
  volume: 1,
  muted: false,
  crossfadeSec: 6,
  automix: true,
  automixBars: 16,
  showNerdStats: false,
  skipIntroOutro: true,
};

interface SavedSession {
  queue: QueueEntry[];
  index: number;
  nowPlaying: NowPlaying;
  positionSec: number;
}

let resumeState: { videoId: string; positionSec: number } | null = null;
let lastPositionSaveAt = 0;

function loadPlaybackSession(): Omit<SavedSession, 'positionSec'> & { status: PlayerStatus } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Partial<SavedSession> | null;
    if (!raw || !Array.isArray(raw.queue) || typeof raw.index !== 'number' || !raw.nowPlaying?.videoId) return null;
    if (raw.index < 0 || raw.index >= raw.queue.length) return null;
    const pos = typeof raw.positionSec === 'number' && Number.isFinite(raw.positionSec) && raw.positionSec > 0 ? raw.positionSec : 0;
    resumeState = pos > 0 ? { videoId: raw.nowPlaying.videoId, positionSec: pos } : null;
    return { queue: raw.queue, index: raw.index, nowPlaying: raw.nowPlaying, status: 'paused' };
  } catch {
    return null;
  }
}

export function getResumePositionSec(videoId: string | null | undefined): number {
  if (!videoId || resumeState?.videoId !== videoId) return 0;
  return resumeState.positionSec;
}

function persistPlaybackSession(explicitPosSec?: number): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const { queue, index, nowPlaying } = usePlayer.getState();
    if (!nowPlaying?.videoId || index < 0 || index >= queue.length) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    const start = Math.max(0, Math.min(index - 10, queue.length - MAX_SAVED_QUEUE));
    const sliced = queue.slice(start, start + MAX_SAVED_QUEUE);
    const savedIndex = index - start;
    const audio = getAudio();
    const fallback = resumeState?.videoId === nowPlaying.videoId ? resumeState.positionSec : 0;
    const rawPos = explicitPosSec ?? (audio && Number.isFinite(audio.currentTime) && audio.currentTime > 0 ? audio.currentTime : fallback);
    const positionSec = Math.max(0, Math.floor(rawPos));
    localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({ queue: sliced, index: savedIndex, nowPlaying, positionSec } satisfies SavedSession),
    );
  } catch {
    // Ignore quota / private browsing storage failures.
  }
}

const CROSSFADE_AUTO_MIGRATION_KEY = 'isopod:crossfade-auto-v1';
const AUTOMIX_APPLE_MIGRATION_KEY = 'isopod:automix-apple-v1';

function loadSettings(): Settings {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}') as Partial<Settings>;
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    if (!localStorage.getItem(CROSSFADE_AUTO_MIGRATION_KEY)) {
      localStorage.setItem(CROSSFADE_AUTO_MIGRATION_KEY, '1');
      if (parsed.crossfadeSec === 0 && !parsed.automix) {
        merged.crossfadeSec = 6;
      }
    }
    if (!localStorage.getItem(AUTOMIX_APPLE_MIGRATION_KEY)) {
      localStorage.setItem(AUTOMIX_APPLE_MIGRATION_KEY, '1');
      merged.automix = true;
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(state: Settings) {
  const { shuffle, repeat, autoplay, volume, muted, crossfadeSec, automix, automixBars, showNerdStats, skipIntroOutro } = state;
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({ shuffle, repeat, autoplay, volume, muted, crossfadeSec, automix, automixBars, showNerdStats, skipIntroOutro }),
  );
}

// ---- Decks: two engines, so a crossfade can play the next track under this one ------------

interface Deck {
  engine: YouTubeEngine;
  audio: HTMLAudioElement;
  /** The crossfade's share of the volume, 0–1. */
  gain: number;
}

let audioElements: [HTMLAudioElement, HTMLAudioElement] | null = null;
let audioUnlocked = false;
let userPausedPlayback = false;
let decks: Deck[] | null = null;
let decksPromise: Promise<Deck[]> | null = null;
let active = 0;

function isRealMediaSrc(src: string | undefined): boolean {
  return Boolean(src && !src.startsWith('data:audio/wav'));
}

function ensureAudioElements(): [HTMLAudioElement, HTMLAudioElement] {
  if (!audioElements) {
    audioElements = [0, 1].map(() => {
      const audio = new Audio();
      audio.preload = 'auto';
      // Media from another origin is silent inside an AudioContext unless it
      // is fetched with CORS (prompt §6, the Web Audio caveat).
      audio.crossOrigin = 'anonymous';
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      attachAudioToHiddenHost(audio);
      return audio;
    }) as [HTMLAudioElement, HTMLAudioElement];
  } else {
    for (const audio of audioElements) attachAudioToHiddenHost(audio);
  }
  return audioElements;
}

/**
 * iOS Safari requires HTMLAudioElement activation via an actual `.play()` inside
 * a synchronous user tap before async network calls (InnerTube / player resolution) finish.
 */
function unlockAudioOnGesture() {
  if (!isIosDevice()) {
    resumeAudioContext();
    if (graph && (graph.ctx.state === 'suspended' || (graph.ctx.state as string) === 'interrupted')) {
      void graph.ctx.resume();
    }
  }
  unlockBackgroundKeepAlive();
  if (audioUnlocked || typeof Audio === 'undefined') return;
  audioUnlocked = true;
  const silentUrl = getKeepAliveAudioUrl();
  for (const audio of ensureAudioElements()) {
    if (!audio.currentSrc && !audio.src) {
      audio.src = silentUrl;
      void audio
        .play()
        .then(() => {
          if (audio.src === silentUrl) audio.pause();
        })
        .catch(() => {});
    }
  }
}

/** The audio element in front, if playback has started at least once. */
export function getAudio(): HTMLAudioElement | null {
  return decks?.[active]?.audio ?? null;
}

/**
 * Where the song in front is, in seconds, and whether it's moving. Its
 * element, except while a loop mix plays it from a deck: then the mix's own
 * beat clock, which loops and follows the tempo ramp (the element is paused
 * underneath). The lyrics and the seek bars read this.
 */
export function getPlayhead(): { sec: number; paused: boolean } | null {
  const audio = getAudio();
  const { mixing, nowPlaying } = usePlayer.getState();
  if (mixing && graph && nowPlaying) {
    const sec = graph.dj.mixPlayhead(nowPlaying.videoId);
    if (sec !== null) return { sec, paused: false };
  }
  if (audio) return { sec: audio.currentTime, paused: audio.paused };
  if (nowPlaying && resumeState?.videoId === nowPlaying.videoId) {
    return { sec: resumeState.positionSec, paused: true };
  }
  return null;
}

/** The running Automix blend's beat (phase 0 on the beat), for the seek bar's pulse; null between blends. */
export function getMixBeat(): { phase: number | null } | null {
  return graph?.dj.mixBeat() ?? null;
}

function getDecks(): Promise<Deck[]> {
  const elements = ensureAudioElements();
  decksPromise ??= (async () => {
    // Shaka, YouTube.js and googlevideo are the heavy part of the app; they
    // load on the first play, not with the page (prompt §3).
    const { YouTubeEngine } = await import('@/playback/youtube/engine');
    decks = elements.map((audio, n) => {
      const engine = new YouTubeEngine(audio);
      const deck: Deck = { engine, audio, gain: 1 };
      // On iOS/iPadOS Safari, createMediaElementSource() routes playback through Web Audio,
      // which iOS suspends as soon as Safari goes to the background or screen locks.
      if (!isIosDevice()) {
        connectAudioElementToEqualizer(audio, n);
      }
      engine.onFatal = (videoId, message) => {
        if (decks?.[active] !== deck) return;
        trackLog.e(`stopped: ${message}`, videoId);
        usePlayer.setState({ status: 'error', error: message });
      };
      engine.onRecovered = (track) => {
        if (decks?.[active] !== deck) return;
        // Keep YouTube Music's title and artist: without the queue's track the
        // video's own ("Doja Cat - Woman" by "dojacatVEVO") would replace them.
        const { queue, index } = usePlayer.getState();
        const entry = queue[index];
        applyTrack(track, entry?.track.videoId === track.videoId ? entry.track : undefined);
      };
      bindElement(deck, n);
      return deck;
    });
    // Wire up Web Audio graph & external DAC sink routing
    registerDacTargets(elements, getAudioContext);
    if (!isIosDevice()) {
      void ensureAutomix();
    }
    applyVolumes();
    // For browser-driven tests: the elements aren't in the DOM.
    if (import.meta.env.DEV) Object.defineProperty(window, '__bcAudio', { get: getAudio, configurable: true });
    return decks;
  })();
  return decksPromise;
}

export function syncDacVolume(): void {
  applyVolumes();
}

function applyVolumes() {
  const { volume, muted } = usePlayer.getState();
  const { dacDirectMode, lockUnityVolume } = useDacAudio.getState();
  const rawLevel = muted ? 0 : Math.min(1, Math.max(0, volume));
  // In DAC Direct + Unity Volume Lock mode, keep digital gain at 1.0 (0 dB) for bit-transparent output
  const level = !muted && dacDirectMode && lockUnityVolume ? 1 : rawLevel;

  // 1. Update Web Audio Equalizer & Automix master/deck gains first
  const faders = (decks ?? []).map((d) => d.gain);
  const eqApplied = applyEqualizerVolumes(level, faders);
  if (graph) {
    const now = graph.ctx.currentTime;
    graph.master.gain.setTargetAtTime(level, now, 0.015);
    (decks ?? []).forEach((deck, n) => {
      graph!.decks[n]!.fader.gain.setTargetAtTime(deck.gain, now, 0.015);
    });
  }

  // 2. Keep native HTMLAudioElement at unity (1.0) only for decks actually routed through Web Audio,
  // while still updating IframePlayerAdapter (which defines an own `volume` property) and unrouted decks.
  (decks ?? []).forEach((deck, index) => {
    const isIframe = Object.prototype.hasOwnProperty.call(deck.audio, 'volume');
    const deckWebAudio = Boolean(graph) || (eqApplied && isEqualizerDeckRouted(index));
    deck.audio.volume = isIframe || !deckWebAudio ? level * deck.gain : 1;
    deck.audio.muted = muted;
  });
}

// ---- AutoMix (playback/automix): the two decks routed through Web Audio, mixed like a DJ ----

let graph: AutomixGraph | null = null;
let graphPromise: Promise<AutomixGraph | null> | null = null;
/** The track AutoMix loaded on the back deck, for the handoff. */
let mixLoaded: { videoId: string; track: LoadedTrack } | null = null;
/**
 * A loop mix is running: the decks carry the sound and both elements are
 * paused or started by the mix, so their pause, waiting and ended events
 * aren't the user's and mustn't move the player.
 */
let holding = false;

/** Builds the Web Audio graph and the mix loop over the decks, once. */
function ensureAutomix(): Promise<AutomixGraph | null> {
  const all = decks;
  if (!all) return Promise.resolve(null);
  graphPromise ??= import('@/playback/automix').then(({ createAutomixGraph, analyzer }) => {
    const built = createAutomixGraph(
      all.map((d) => d.audio),
      (routed) => ({
        front: () => routed[active]!,
        back: () => routed[1 - active]!,
        current: () => {
          // A party doesn't mix: every member would blend on their own clock (the phone stops too).
          if (partyHooks?.inParty()) return null;
          const { queue, index, status } = usePlayer.getState();
          const entry = queue[index];
          return entry && status === 'playing' ? queued(entry) : null;
        },
        next: () => {
          const plan = planNext(true);
          return plan?.kind === 'index' ? queued(plan.queue[plan.index]!) : null;
        },
        loadBack: async (videoId) => {
          const back = all[1 - active]!;
          back.gain = 1;
          applyVolumes();
          try {
            const track = await back.engine.load(videoId, { autoplay: false });
            mixLoaded = { videoId, track };
            return true;
          } catch (error) {
            if (!(error instanceof Error && error.name === 'SupersededError')) {
              trackLog.w(`automix couldn't load the next track: ${String(error)}`, videoId);
            }
            return false;
          }
        },
        handoff: automixHandoff,
        sungSpans,
        hold: (on) => {
          holding = on;
          usePlayer.setState(on ? { status: 'playing', mixing: true } : { mixing: false });
        },
        finished: () => {
          void all[1 - active]!.engine.stop().catch(() => {});
        },
      }),
      (snap) => usePlayer.setState({ automixState: snap }),
    );
    graph = built;
    applyVolumes();
    if (import.meta.env.DEV) Object.assign(window, { __bcAutomix: built, __bcAnalyzer: analyzer });
    return built;
  });
  return graphPromise;
}

function queued(entry: QueueEntry) {
  return { videoId: entry.track.videoId, title: entry.track.title, artist: artistNames(entry.track) };
}

/** How long the loop mix waits for a song's lyrics before planning from the vocal mask alone. */
const LYRICS_WAIT_MS = 8000;

/**
 * Where a queued song is sung, from its synced lyrics (the same lookup, and
 * cache, as the lyrics panel). Null when it has no synced lyrics or they
 * don't arrive in time; the loop mix then falls back on the vocal mask.
 */
async function sungSpans(videoId: string) {
  const { queue } = usePlayer.getState();
  const track = queue.find((e) => e.track.videoId === videoId)?.track;
  if (!track) return null;
  const [{ lookupLyrics }, { endMs, hasKnownEnd, isGap }, { sungSpansFromLines }] = await Promise.all([
    import('@/lyrics/repository'),
    import('@/lyrics/model'),
    import('@/playback/automix'),
  ]);
  const found = await Promise.race([
    lookupLyrics({
      videoId,
      title: track.title,
      artist: artistNames(track),
      durationMs: Math.round((track.durationSec ?? 0) * 1000),
      album: track.album?.name ?? null,
    }).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), LYRICS_WAIT_MS)),
  ]);
  if (!found?.synced) return null;
  return sungSpansFromLines(
    found.lines.map((l) => ({ timeMs: l.timeMs, endMs: hasKnownEnd(l) ? endMs(l) : null, blank: isGap(l) })),
  );
}

/** The blend's midpoint: the incoming track is the one playing now, as far as everything else knows. */
function automixHandoff() {
  if (!decks) return;
  const loaded = mixLoaded;
  mixLoaded = null;
  const plan = planNext(true);
  const entry = plan?.kind === 'index' ? plan.queue[plan.index] : undefined;
  if (!plan || plan.kind !== 'index' || !entry || !loaded || entry.track.videoId !== loaded.videoId) {
    trackLog.w('automix handoff found the queue moved; playing on', loaded?.videoId ?? null);
    graph?.dj.cancel();
    return;
  }
  active = 1 - active;
  usePlayer.setState((s) => ({ queue: plan.queue, index: plan.index, deck: s.deck + 1, status: 'playing' }));
  applyTrack(loaded.track, entry.track);
  afterTrackStarted();
  intent();
}

/** Starts or stops the mix loop to match the setting; the first start builds the graph. */
function syncAutomix() {
  if (!usePlayer.getState().automix) {
    graph?.dj.stop();
    return;
  }
  void ensureAutomix().then((g) => {
    const { automix, automixBars } = usePlayer.getState();
    if (!g || !automix) return;
    void g.ctx.resume();
    g.dj.transitionBars = automixBars;
    g.dj.start();
  });
}

function extensionReady(videoId?: string): boolean {
  if (videoId && isExternalTrackId(videoId)) return true;
  const detected = queryClient.getQueryData<DetectedExtension | null>(extensionQueryKey);
  return !!detected?.info.capabilities.includes('yt') || !!getProxyUrl() || useAddons.getState().addons.some((a) => a.enabled);
}

const hintForTrack = (track: Track) => ({
  title: track.title,
  artist: artistNames(track),
  album: track.album?.name ?? null,
  durationSec: track.durationSec ?? null,
});

const artistNames = (track: Track) => track.artists.map((a) => a.name).join(', ');

function hintOf(track: Track): NowPlaying {
  return {
    videoId: track.videoId,
    title: track.title,
    artist: artistNames(track),
    artworkUrl: track.thumbnail,
    durationSec: track.durationSec ?? 0,
    streamInfo: null,
    stream: null,
  };
}

// ---- Listen Together's two doors (playback/PartySync.kt) ----------------------------
//
// Every user action reports an intent through [partyHooks]; that is how the
// party hears about it. What the party does to this player goes through
// [partyPlayer] instead, which reports nothing, so a correction can never
// come back around as a control.

export interface PartyHooks {
  /** The user did something to playback, or the queue moved on by itself. */
  onIntent(): void;
  /** True when a resume must wait for the party's scheduled start (partySync starts it). */
  shouldDeferPlay(): boolean;
  /** A listener in a host-locked party: play/pause is theirs alone. True when handled. */
  onLockedTransport(playing: boolean): boolean;
  /** In a party, AutoPlay is the party's: one elected member tops up the shared queue. */
  inParty(): boolean;
}

let partyHooks: PartyHooks | null = null;
export function setPartyHooks(hooks: PartyHooks | null): void {
  partyHooks = hooks;
}
const intent = () => partyHooks?.onIntent();

// ---- Store ------------------------------------------------------------------------

/** Each load gets a number; an answer for an older one is dropped. */
let loadToken = 0;
/** Canonical positions of the queue before shuffle, for turning it off again. */
let canonical: Map<string, number> | null = null;

const initialSession = typeof localStorage === 'undefined' ? null : loadPlaybackSession();

let lastPreviousClick = 0;

export const usePlayer = create<PlayerState>()((set, get) => ({
  ...loadSettings(),
  queue: initialSession?.queue ?? [],
  index: initialSession?.index ?? -1,
  nowPlaying: initialSession?.nowPlaying ?? null,
  status: initialSession?.status ?? 'idle',
  error: null,
  deck: 0,
  automixState: null,
  mixing: false,

  playTracks(tracks, startIndex, source) {
    if (!tracks.length) return;
    unlockAudioOnGesture();
    const { queue, index, shuffle } = get();
    const built = buildContextQueue(queue, index, tracks, startIndex, source);
    if (shuffle) {
      canonical = positions(built.timeline);
      set({ queue: shuffledStartingOrder(built.timeline, built.startIndex) });
      void startAt(0);
    } else {
      canonical = null;
      set({ queue: built.timeline });
      void startAt(built.startIndex);
    }
    intent();
  },

  playTrack(track, source) {
    unlockAudioOnGesture();
    const { queue, index } = get();
    canonical = null;
    set({ queue: buildOneOffQueue(queue, index, track, source) });
    void startAt(0);
    void refillAutoplay(true);
    intent();
  },

  async playVideo(videoId, hint = {}) {
    get().playTrack(
      {
        videoId,
        title: hint.title ?? '',
        artists: hint.artist ? [{ name: hint.artist, id: null }] : [],
        album: null,
        durationSec: hint.durationSec ?? null,
        explicit: false,
        thumbnail: hint.artworkUrl ?? null,
        index: null,
        plays: null,
      },
      { title: 'Debug', type: 'other' },
    );
  },

  playNext(tracks, source = null) {
    insertUser(tracks, source, true);
    intent();
  },

  addToQueue(tracks, source = null) {
    insertUser(tracks, source, false);
    intent();
  },

  jumpTo(target) {
    const { queue, index } = get();
    if (target === index) return;
    unlockAudioOnGesture();
    const jumped = applyJump(queue, index, target);
    if (!jumped) return;
    set({ queue: jumped.timeline });
    void startAt(jumped.index);
    intent();
  },

  removeAt(at) {
    const { queue, index } = get();
    if (at === index || at < 0 || at >= queue.length) return;
    set({ queue: queue.filter((_, i) => i !== at), index: at < index ? index - 1 : index });
    void refillAutoplay();
    intent();
  },

  move(from, to) {
    const { queue, index } = get();
    if (from <= index || to <= index || from >= queue.length || to >= queue.length || from === to) return;
    const next = [...queue];
    const [entry] = next.splice(from, 1);
    next.splice(to, 0, entry!);
    set({ queue: next });
    intent();
  },

  clearUpNext() {
    const { queue, index } = get();
    const drop = new Set(upcomingUserQueueIndices(queue.map((e) => e.tier), index));
    set({ queue: queue.filter((_, i) => !drop.has(i)) });
    intent();
  },

  smartShuffleQueue() {
    const { queue, index } = get();
    const head = queue.slice(0, index + 1);
    const upcoming = queue.slice(index + 1);
    if (upcoming.length <= 1) return;

    const spaceByArtist = (items: QueueEntry[]) => {
      const pool = [...items];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j]!, pool[i]!];
      }
      const result: QueueEntry[] = [];
      let lastArtist = head[head.length - 1]?.track.artists[0]?.name.toLowerCase() ?? '';
      while (pool.length > 0) {
        const idx = pool.findIndex((e) => (e.track.artists[0]?.name.toLowerCase() ?? '') !== lastArtist);
        const picked = pool.splice(idx >= 0 ? idx : 0, 1)[0]!;
        result.push(picked);
        lastArtist = picked.track.artists[0]?.name.toLowerCase() ?? '';
      }
      return result;
    };

    const userPart = upcoming.filter((e) => e.tier !== 'autoplay');
    const autoPart = upcoming.filter((e) => e.tier === 'autoplay');
    set({ queue: [...head, ...spaceByArtist(userPart), ...spaceByArtist(autoPart)] });
    intent();
  },

  deduplicateQueue() {
    const { queue, index } = get();
    if (queue.length <= 1) return 0;
    const seen = new Set<string>();
    const head = queue.slice(0, index + 1);
    for (const entry of head) seen.add(entry.track.videoId);
    const filteredUpcoming: QueueEntry[] = [];
    let removed = 0;
    for (const entry of queue.slice(index + 1)) {
      if (seen.has(entry.track.videoId)) {
        removed++;
        continue;
      }
      seen.add(entry.track.videoId);
      filteredUpcoming.push(entry);
    }
    if (removed > 0) {
      set({ queue: [...head, ...filteredUpcoming] });
      intent();
    }
    return removed;
  },

  sortUpcomingQueue(by) {
    const { queue, index } = get();
    const head = queue.slice(0, index + 1);
    const upcoming = queue.slice(index + 1);
    if (upcoming.length <= 1) return;
    const userPart = upcoming.filter((e) => e.tier !== 'autoplay');
    const autoPart = upcoming.filter((e) => e.tier === 'autoplay');
    const cmp = (a: QueueEntry, b: QueueEntry) => {
      if (by === 'title') return a.track.title.localeCompare(b.track.title);
      if (by === 'artist') {
        return (a.track.artists[0]?.name ?? '').localeCompare(b.track.artists[0]?.name ?? '');
      }
      return (a.track.durationSec ?? 0) - (b.track.durationSec ?? 0);
    };
    set({ queue: [...head, ...[...userPart].sort(cmp), ...autoPart] });
    intent();
  },

  next() {
    unlockAudioOnGesture();
    void advance(false).then(intent);
  },

  previous() {
    unlockAudioOnGesture();
    const { index, queue, repeat } = get();
    const audio = getAudio();
    const now = Date.now();
    const isDoubleTap = now - lastPreviousClick < 2000;
    lastPreviousClick = now;

    // If more than 3s in and first tap: seek back to 0.
    // If double tap within 2s OR if near start (<= 3s): jump to previous track!
    if (audio && audio.currentTime > BACK_RESTARTS_AFTER_SEC && !isDoubleTap) {
      get().seek(0);
      intent();
      return;
    }

    if (index > 0) {
      void startAt(index - 1);
    } else if (repeat === 'all' && queue.length > 1) {
      void startAt(queue.length - 1);
    } else if (queue.length > 1) {
      void startAt(queue.length - 1);
    } else {
      get().seek(0);
    }
    intent();
  },

  togglePlay() {
    // A loop mix holds both elements paused: settle it onto a playing song first.
    if (graph?.dj.loopMixing) cancelCrossfade();
    const audio = getAudio();
    const { nowPlaying, status, index } = get();
    if (!nowPlaying) return;
    const resuming = !audio || audio.paused || status === 'error';
    userPausedPlayback = !resuming;
    // A routed graph left suspended (no gesture when it was built) would play silence.
    if (resuming) unlockAudioOnGesture();
    // A listener in a party the host has locked: the press moves this device alone.
    if (partyHooks?.onLockedTransport(resuming)) return;
    if (!audio || status === 'error' || (!isRealMediaSrc(audio.currentSrc) && !isRealMediaSrc(audio.src))) {
      // A stopped, restored, or failed track starts again from where it was.
      const savedSec = resumeState?.videoId === nowPlaying.videoId ? resumeState.positionSec : 0;
      const startSec = audio && audio.currentTime > 0 ? audio.currentTime : savedSec;
      void startAt(index, { startSec });
    } else if (audio.paused) {
      // In a party, a resume waits for the instant the server schedules for everyone.
      if (!partyHooks?.shouldDeferPlay()) void audio.play().catch((e: unknown) => trackLog.w(`play() refused: ${String(e)}`));
    } else {
      cancelCrossfade();
      audio.pause();
    }
    intent();
  },

  seek(seconds) {
    const audio = getAudio();
    if (!audio) return;
    cancelCrossfade();
    const target = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = target;
    persistPlaybackSession(target);
    updatePositionState();
    intent();
  },

  toggleShuffle() {
    const { queue, index, shuffle } = get();
    const head = queue.slice(0, index + 1);
    const upcoming = queue.slice(index + 1);
    if (!shuffle) {
      canonical = positions(queue);
      const order = shuffledUpcomingOrder(upcoming.map((e) => e.tier));
      set({ shuffle: true, queue: [...head, ...order.map((i) => upcoming[i]!)] });
    } else {
      // Back to the order the queue had, by section; tracks added since keep their place at the end.
      const known = canonical ?? new Map<string, number>();
      const restored = upcoming
        .map((entry, i) => ({ i, at: known.get(entry.entryId) ?? Number.MAX_SAFE_INTEGER - upcoming.length + i }))
        .sort((a, b) => a.at - b.at)
        .map((x) => x.i);
      const order = sectionedOrder(restored, upcoming.map((e) => e.tier));
      canonical = null;
      set({ shuffle: false, queue: [...head, ...order.map((i) => upcoming[i]!)] });
    }
    saveSettings(get());
  },

  cycleRepeat() {
    const repeat: RepeatMode = { off: 'all', all: 'one', one: 'off' }[get().repeat] as RepeatMode;
    set({ repeat });
    saveSettings(get());
    if (repeat === 'off') void refillAutoplay(true);
  },

  setAutoplay(autoplay) {
    set({ autoplay });
    saveSettings(get());
    if (autoplay) void refillAutoplay(true);
    else {
      // Turning it off takes the radio out of what's to come.
      const { queue, index } = get();
      set({ queue: queue.filter((e, i) => i <= index || e.tier !== 'autoplay') });
    }
  },

  setVolume(volume) {
    set({ volume: Math.min(1, Math.max(0, volume)), muted: false });
    applyVolumes();
    saveSettings(get());
  },

  toggleMute() {
    const nextMuted = !get().muted;
    let nextVolume = get().volume;
    if (!nextMuted && nextVolume <= 0.01) {
      nextVolume = 0.5;
    }
    set({ muted: nextMuted, volume: nextVolume });
    applyVolumes();
    saveSettings(get());
  },

  setCrossfade(crossfadeSec) {
    set({ crossfadeSec, automix: false });
    saveSettings(get());
    syncAutomix();
  },

  setAutomix(automix) {
    set({ automix, automixState: automix ? get().automixState : null });
    saveSettings(get());
    syncAutomix();
  },

  setAutomixBars(automixBars) {
    set({ automixBars });
    saveSettings(get());
    if (graph) graph.dj.transitionBars = automixBars;
  },


  setShowNerdStats(showNerdStats) {
    set({ showNerdStats });
    saveSettings(get());
  },

  setSkipIntroOutro(skipIntroOutro) {
    set({ skipIntroOutro });
    saveSettings(get());
  },
}));

// For browser-driven tests, next to __bcAudio.
if (import.meta.env.DEV) {
  Object.assign(window, {
    __bcPlayer: usePlayer,
    // AutoMix's analysis self-test: expect BPM ≈ 123.93 and Camelot 8A.
    __automixSelfTest: () => import('@/playback/automix/analysis/selftest').then((m) => m.analysisSelfTest()),
  });
}

function positions(queue: readonly QueueEntry[]): Map<string, number> {
  return new Map(queue.map((e, i) => [e.entryId, i]));
}

function insertUser(tracks: Track[], source: QueueSource | null, isNext: boolean) {
  if (!tracks.length) return;
  const { queue, index } = usePlayer.getState();
  const entries = tracks.map((t) => asEntry(t, 'user', source));
  if (index < 0) {
    usePlayer.setState({ queue: entries });
    void startAt(0);
    return;
  }
  const at = userQueueInsertionIndex(queue, index, isNext);
  usePlayer.setState({ queue: [...queue.slice(0, at), ...entries, ...queue.slice(at)] });
}

// ---- Loading and moving through the queue -------------------------------------------

/** Loads queue[at] into the deck in front and plays it. `auto` marks a move the player made on its own. */
async function startAt(at: number, { startSec = 0, auto = false, autoplay = true } = {}): Promise<void> {
  if (autoplay) userPausedPlayback = false;
  const state = usePlayer.getState();
  const entry = state.queue[at];
  if (!entry) return;
  resumeState = null;
  cancelCrossfade();
  const token = ++loadToken;

  if (!extensionReady(entry.track.videoId)) {
    usePlayer.setState({
      index: at,
      nowPlaying: { ...hintOf(entry.track), title: entry.track.title || 'Can’t play this here yet' },
      status: 'error',
      error: 'Playback needs the ISO pod extension or an iOS proxy URL in Settings.',
    });
    return;
  }

  const initialNowPlaying = hintOf(entry.track);
  usePlayer.setState({ index: at, nowPlaying: initialNowPlaying, status: 'loading', error: null });
  updateMediaSession(initialNowPlaying);
  void autoImportAlbumArt(initialNowPlaying, entry.track);
  try {
    const all = await getDecks();
    const deck = all[active]!;
    all[1 - active]!.engine.stop().catch(() => {});
    deck.gain = 1;
    applyVolumes();
    const track = await deck.engine.load(entry.track.videoId, { startSec, autoplay, hint: hintForTrack(entry.track) });
    if (token !== loadToken) return;
    if (track.videoId !== entry.track.videoId) {
      entry.track.videoId = track.videoId;
    }
    applyTrack(track, entry.track);
    if (!autoplay) usePlayer.setState({ status: 'paused' });
    void prepareIntroOutroSkip(track, entry.track, startSec);
    afterTrackStarted();
    syncAutomix();
  } catch (error) {
    if (token !== loadToken || (error instanceof Error && error.name === 'SupersededError')) return;
    const message = error instanceof Error ? error.message : String(error);
    usePlayer.setState({ status: 'error', error: message });
    // A track that can't play is skipped to the next candidate (or radio track) so playback doesn't stall.
    if (planNext(true) || usePlayer.getState().autoplay) {
      trackLog.w(`skipping unplayable track: ${message}`, entry.track.videoId);
      setTimeout(() => {
        if (token === loadToken) void advance(true);
      }, 1200);
    }
  }
}

type NextPlan = { kind: 'repeat-one' } | { kind: 'index'; queue: QueueEntry[]; index: number };

/**
 * What comes after the playing track, without doing it. `auto` is a track
 * ending (repeat-one replays it); a Next tap moves on regardless.
 */
function planNext(auto: boolean): NextPlan | null {
  const { queue, index, repeat } = usePlayer.getState();
  if (auto && repeat === 'one') return { kind: 'repeat-one' };
  if (index + 1 < queue.length) return { kind: 'index', queue, index: index + 1 };
  if (repeat !== 'off' && queue.length) {
    // Round again: the hand-queued tracks have had their turn; the context repeats.
    const tiers = queue.map((e) => e.tier);
    const played = new Set(playedUserQueueIndices(tiers, index));
    const kept = queue.filter((e, i) => !played.has(i) && (e.tier !== 'user' || i > index));
    return kept.length ? { kind: 'index', queue: kept, index: 0 } : null;
  }
  return null;
}

async function advance(auto: boolean): Promise<void> {
  unlockAudioOnGesture();
  const { queue: curQueue, index: curIndex, nowPlaying: curPlaying } = usePlayer.getState();
  const finishedTrack = curQueue[curIndex]?.track;
  if (finishedTrack) {
    const audio = getAudio();
    const duration =
      audio && Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : (curPlaying?.durationSec ?? finishedTrack.durationSec ?? 0);
    const currentTime = audio && Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const fraction = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : auto ? 1 : 0;
    void import('@/data/music/tasteProfile').then(({ recordTrackOutcome }) => {
      recordTrackOutcome(finishedTrack, fraction, auto);
    });
  }
  let plan = planNext(auto);
  if (!plan && usePlayer.getState().autoplay) {
    await refillAutoplay(true, true);
    plan = planNext(auto);
  }
  if (!plan) {
    const { queue } = usePlayer.getState();
    if (queue.length > 1) {
      plan = { kind: 'index', queue, index: 0 };
    } else if (queue.length === 1) {
      const audio = getAudio();
      if (audio) {
        audio.currentTime = 0;
        void audio.play();
      }
      return;
    } else {
      if (auto) usePlayer.setState({ status: 'paused' });
      return;
    }
  }
  if (plan.kind === 'repeat-one') {
    const audio = getAudio();
    if (audio) {
      audio.currentTime = 0;
      void audio.play();
    }
    return;
  }
  usePlayer.setState({ queue: plan.queue });
  await startAt(plan.index, { auto });
}

/** Once a track is under way: prune hand-queued tracks already played, and top up AutoPlay. */
function afterTrackStarted() {
  const { queue, index } = usePlayer.getState();
  const played = new Set(playedUserQueueIndices(queue.map((e) => e.tier), index));
  if (played.size) {
    usePlayer.setState({
      queue: queue.filter((_, i) => !played.has(i)),
      index: index - [...played].filter((i) => i < index).length,
    });
  }
  void refillAutoplay();
}

// ---- AutoPlay ---------------------------------------------------------------------

/**
 * How many AutoPlay tracks wait after the playing one (Autoplay.MAX_QUEUED_AUTOPLAY).
 * Topped back up on every track change, as on the phone: a suggestion that
 * starts playing is replaced by a new one at the end, rather than the whole
 * station arriving in one burst once the queue has run dry.
 */
const MAX_QUEUED_AUTOPLAY = 10;
let refilling: Promise<void> | null = null;
/** The track the last top-up was seeded from, so one track isn't asked about twice. */
let autoplaySeed: string | null = null;
/** Seeds that gave nothing new, so the same empty radio isn't asked for again. */
const exhaustedSeeds = new Set<string>();

/**
 * [anySeed]: when the playing track's radio has nothing new left, seed from
 * the latest earlier track in the queue whose radio still might (the empty
 * queue watchdog, ensureAutoplay).
 */
function refillAutoplay(force = false, anySeed = false): Promise<void> {
  const { autoplay, repeat, queue, index } = usePlayer.getState();
  if (!autoplay || repeat !== 'off' || index < 0) return Promise.resolve();
  // A party's AutoPlay goes through the server (party/partySync.ts), never straight onto this queue.
  if (partyHooks?.inParty()) return Promise.resolve();
  const needed = MAX_QUEUED_AUTOPLAY - queue.slice(index + 1).filter((e) => e.tier === 'autoplay').length;
  if (needed <= 0) return Promise.resolve();
  // Seeded from the playing track (loadAutoplayForCurrentTrack), not the queue's tail.
  const playing = queue[index]?.track;
  let seed = playing;
  if (seed && exhaustedSeeds.has(seed.videoId) && anySeed) {
    seed = queue
      .slice(0, index)
      .reverse()
      .find((e) => !exhaustedSeeds.has(e.track.videoId))?.track;
  }
  if (!playing || !seed || exhaustedSeeds.has(seed.videoId)) return Promise.resolve();
  if (!force && autoplaySeed === seed.videoId) return Promise.resolve();
  autoplaySeed = seed.videoId;
  refilling ??= (async () => {
    try {
      const current = usePlayer.getState();
      const { fetchSameGenreTracks } = await import('@/data/music/genreRadio');
      const result = await fetchSameGenreTracks(
        seed,
        current.queue.map((e) => e.track),
        needed,
      );
      const extra = result.tracks;
      if (!extra.length) {
        exhaustedSeeds.add(seed.videoId);
        return;
      }
      const source: QueueSource = {
        title: result.sourceTitle,
        type: 'radio',
        id: `genre_${seed.videoId}`,
      };
      // Still on the same track? One that moved on gets its own top-up.
      const nowState = usePlayer.getState();
      if (nowState.queue[nowState.index]?.track.videoId !== playing.videoId || !nowState.autoplay) {
        autoplaySeed = null;
        return;
      }
      usePlayer.setState({
        queue: [...nowState.queue, ...extra.map((t) => asEntry(t, 'autoplay', source))],
      });
      trackLog.i(`AutoPlay added ${extra.length} tracks from ${result.sourceTitle}`, seed.videoId);
    } catch (error) {
      trackLog.w(`AutoPlay couldn't load same-genre radio: ${String(error)}`, seed.videoId);
      autoplaySeed = null;
    } finally {
      refilling = null;
    }
  })();
  return refilling;
}

/** How often an empty AutoPlay is asked for again while a track plays. */
const EMPTY_RETRY_MS = 15_000;
let lastEmptyRetry = 0;

/**
 * The watchdog for an AutoPlay that is on but has low/empty tracks after the playing
 * track. Called continuously as the track plays.
 */
function ensureAutoplay() {
  const { autoplay, repeat, queue, index, status } = usePlayer.getState();
  if (!autoplay || repeat !== 'off' || index < 0 || status !== 'playing' || partyHooks?.inParty()) return;
  const upcomingCount = queue.slice(index + 1).length;
  if (upcomingCount > 2 || refilling) return;
  const now = Date.now();
  if (now - lastEmptyRetry < EMPTY_RETRY_MS) return;
  lastEmptyRetry = now;
  trackLog.i('AutoPlay is low or empty; refilling same-genre radio', queue[index]?.track.videoId ?? null);
  void refillAutoplay(true, true);
}

// ---- Crossfade ----------------------------------------------------------------------

/**
 * The fade is stepped by a timer, not requestAnimationFrame: Chrome stops
 * frames altogether in a background tab, or a window covered by another,
 * which is where music usually plays from. The new track then sat at volume
 * 0 under the old one's end, silent until the tab was looked at again.
 * Timers keep running there (at most a second apart), and each step works
 * the volumes out from the clock, so a late step only lands further along.
 */
const FADE_STEP_MS = 40;

let fade: { token: number; frame: number; pending: boolean } | null = null;

function cancelCrossfade() {
  // AutoMix's blend or preloaded next track goes the same way as a fade: the deck in front plays on.
  if (graph && (graph.dj.mixing || mixLoaded)) {
    mixLoaded = null;
    graph.dj.cancel();
    if (decks) void decks[1 - active]!.engine.stop().catch(() => {});
  } else graph?.dj.cancel();
  if (!fade) return;
  clearTimeout(fade.frame);
  const wasPending = fade.pending;
  fade = null;
  if (!decks) return;
  // Whichever deck isn't in front stops silently; the one in front plays on at full volume.
  decks[1 - active]!.gain = 0;
  decks[active]!.gain = 1;
  applyVolumes();
  void decks[1 - active]!.engine.stop().catch(() => {});
  if (wasPending) loadToken++;
}

/** Called as the track in front plays: within the crossfade length of its end, start the next one underneath. */
function maybeCrossfade() {
  const state = usePlayer.getState();
  if (!decks || fade || state.automix || !state.crossfadeSec || state.status !== 'playing') return;
  // On iOS Safari, HTMLAudioElement.volume is read-only and background dual-deck switching can hit autoplay locks;
  // let the active deck finish naturally so `ended` advances cleanly on the already-unlocked deck.
  if (isIosDevice() && typeof document !== 'undefined' && document.hidden) return;
  const front = decks[active]!;
  const remaining = front.audio.duration - front.audio.currentTime;
  if (!Number.isFinite(remaining) || remaining > state.crossfadeSec || remaining < 0.4) return;
  const plan = planNext(true);
  if (!plan || plan.kind !== 'index') return;

  const back = decks[1 - active]!;
  const entry = plan.queue[plan.index]!;
  const token = ++loadToken;
  fade = { token, frame: 0, pending: true };
  back.gain = 0;
  applyVolumes();
  trackLog.i(`crossfading into the next track over ${Math.round(remaining)}s`, entry.track.videoId);

  // Align incoming track start to the next beat boundary when beat phase is known (Apple Music-style sync).
  const beatPhase = getMixBeat()?.phase;
  const beatAlignDelayMs =
    beatPhase !== null && beatPhase !== undefined && beatPhase > 0.08
      ? Math.round((1 - beatPhase) * 480)
      : 0;

  back.engine
    .load(entry.track.videoId, { autoplay: true, hint: hintForTrack(entry.track) })
    .then(async (track) => {
      if (beatAlignDelayMs > 0) {
        await new Promise((r) => setTimeout(r, beatAlignDelayMs));
      }
      if (!fade || fade.token !== token || !decks) return;
      fade.pending = false;
      const from = front;
      const to = back;
      // The new track is the one playing now, as far as everything else knows.
      active = 1 - active;
      usePlayer.setState((s) => ({ queue: plan.queue, index: plan.index, deck: s.deck + 1, status: 'playing' }));
      applyTrack(track, entry.track);
      afterTrackStarted();

      const length = Math.max(0.5, Math.min(from.audio.duration - from.audio.currentTime, usePlayer.getState().crossfadeSec)) * 1000;
      const started = performance.now();
      const step = () => {
        if (!fade || fade.token !== token) return;
        const t = Math.min(1, (performance.now() - started) / length);
        // Smooth dipped crossfade curve so two mastered tracks never clash or muddy at the midpoint.
        from.gain = Math.pow(Math.cos((t * Math.PI) / 2), 1.6);
        to.gain = Math.pow(Math.sin((t * Math.PI) / 2), 1.6);
        applyVolumes();
        if (t < 1 && !from.audio.ended) fade.frame = window.setTimeout(step, FADE_STEP_MS);
        else {
          fade = null;
          to.gain = 1;
          from.gain = 0;
          applyVolumes();
          void from.engine.stop().catch(() => {});
        }
      };
      step();
    })
    .catch((error: unknown) => {
      if (!fade || fade.token !== token) return;
      trackLog.w(`crossfade load failed: ${String(error)}; the next track starts when this one ends`, entry.track.videoId);
      fade = null;
      back.gain = 1;
      void back.engine.stop().catch(() => {});
      applyVolumes();
      // If the track in front already ended while this loaded, move on now.
      if (front.audio.ended) void advance(true);
    });
}

function applyTrack(track: LoadedTrack, from?: Track) {
  const nowPlaying: NowPlaying = {
    videoId: track.videoId,
    // YouTube Music metadata (from the queue) beats the video's own title.
    title: from?.title || track.title,
    // Auto-generated YouTube channels are named "Artist - Topic".
    artist: (from && artistNames(from)) || track.author.replace(/ - Topic$/, ''),
    artworkUrl: from?.thumbnail ?? track.thumbnails[0]?.url ?? null,
    durationSec: track.durationSec || from?.durationSec || 0,
    streamInfo: `${track.format} via ${track.client}`,
    stream: { ...track.stream, client: track.client },
  };
  usePlayer.setState({ nowPlaying, error: null });
  updateMediaSession(nowPlaying);
  useLocalLibrary.getState().recordPlayed(
    from ?? {
      videoId: nowPlaying.videoId,
      title: nowPlaying.title,
      artists: nowPlaying.artist ? [{ id: null, name: nowPlaying.artist }] : [],
      album: null,
      durationSec: nowPlaying.durationSec || null,
      explicit: false,
      thumbnail: nowPlaying.artworkUrl,
      index: null,
      plays: null,
    },
  );
  void autoImportAlbumArt(nowPlaying, from);
  followVideo();
}

let artworkLookupAbort: AbortController | null = null;

async function autoImportAlbumArt(item: NowPlaying, from?: Track): Promise<void> {
  if (!item.videoId || !item.title) return;
  if (!isVideoOrMissingArt(item.artworkUrl, from ? !from.album : false)) return;
  artworkLookupAbort?.abort();
  const controller = new AbortController();
  artworkLookupAbort = controller;
  const cover = await resolveAutoAlbumArt(item.title, item.artist, from?.album?.name ?? null, controller.signal);
  if (!cover || controller.signal.aborted) return;
  useLocalLibrary.getState().updateTrackArtwork(item.videoId, cover);
  usePlayer.setState((s) => {
    if (s.nowPlaying?.videoId !== item.videoId) return s;
    const updated: NowPlaying = { ...s.nowPlaying, artworkUrl: cover };
    updateMediaSession(updated);
    return { nowPlaying: updated };
  });
}

/** A music video's picture follows the deck in front (playback/youtube/videoDeck.ts, loaded with the engine). */
function followVideo() {
  if (useVideo.getState().audioOnly) return;
  const deck = decks?.[active];
  if (!deck) return;
  void import('@/playback/youtube/videoDeck').then((m) => m.followVideo(deck.engine, deck.audio));
}

const endedListeners = new Set<() => void>();
/** Called when the track in front plays to its end, before the queue moves on; a repeat-one loop included. */
export function onTrackEnded(listener: () => void): () => void {
  endedListeners.add(listener);
  return () => endedListeners.delete(listener);
}

// ---- Auto-Detect & Skip Intros / End Credits ---------------------------------------

let activeSkipVideoId: string | null = null;
let activeSkipSegments: SkipSegment[] = [];
const skippedSegmentKeys = new Set<string>();
let hasRealAudioInTrack = false;
let silentTailStartMs = 0;
let silenceAdvanceTriggered = false;
const silenceAnalyserBuf = new Uint8Array(64);

async function prepareIntroOutroSkip(loaded: LoadedTrack, queueTrack: Track, startSec: number): Promise<void> {
  activeSkipVideoId = loaded.videoId;
  activeSkipSegments = [];
  skippedSegmentKeys.clear();
  hasRealAudioInTrack = false;
  silentTailStartMs = 0;
  silenceAdvanceTriggered = false;

  if (!usePlayer.getState().skipIntroOutro || partyHooks?.inParty()) return;
  if (!isYouTubeMusicSource(loaded.videoId, loaded.client)) return;

  const segments = await detectSkipSegments({
    videoId: loaded.videoId,
    title: queueTrack.title || loaded.title,
    artist: artistNames(queueTrack) || loaded.author,
    album: queueTrack.album?.name ?? null,
    durationSec: loaded.durationSec || queueTrack.durationSec || 0,
  });

  // Ensure track hasn't changed while detecting
  if (activeSkipVideoId !== loaded.videoId || !usePlayer.getState().skipIntroOutro) return;
  activeSkipSegments = segments;

  // If fresh start (not resuming mid-track) and an intro segment starts near 0s, jump straight past it
  const audio = getAudio();
  if (audio && startSec <= 1 && audio.currentTime < 6) {
    const intro = findActiveSkipSegment(segments, audio.currentTime, skippedSegmentKeys);
    if (intro && intro.endSec < (audio.duration || loaded.durationSec || Infinity) - 2) {
      skippedSegmentKeys.add(segmentKey(intro));
      trackLog.i(`Auto-skipped ${intro.category} (${intro.source}) -> ${intro.endSec.toFixed(1)}s`, loaded.videoId);
      audio.currentTime = intro.endSec;
    }
  }
}

function maybeSkipIntroOutro(element: HTMLAudioElement): void {
  const { skipIntroOutro, nowPlaying, repeat } = usePlayer.getState();
  if (!skipIntroOutro || !nowPlaying || element.paused || partyHooks?.inParty()) return;
  if (activeSkipVideoId !== nowPlaying.videoId) return;
  if (!isYouTubeMusicSource(nowPlaying.videoId, nowPlaying.stream?.client)) return;

  const duration = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : nowPlaying.durationSec;

  // Tier 1 & 2: SponsorBlock & Synced Lyrics segments
  if (activeSkipSegments.length > 0) {
    const seg = findActiveSkipSegment(activeSkipSegments, element.currentTime, skippedSegmentKeys);
    if (seg) {
      skippedSegmentKeys.add(segmentKey(seg));
      if (duration > 0 && seg.endSec >= duration - 2) {
        trackLog.i(`Auto-skipping ${seg.category} / end credits (${seg.source}) -> next track`, nowPlaying.videoId);
        if (repeat === 'one') {
          element.currentTime = 0;
        } else {
          void advance(true).then(intent);
        }
        return;
      }
      trackLog.i(`Auto-skipped ${seg.category} (${seg.source}) ${seg.startSec.toFixed(1)}s -> ${seg.endSec.toFixed(1)}s`, nowPlaying.videoId);
      element.currentTime = seg.endSec;
      return;
    }
  }

  // Tier 3: Real-time trailing silence / end-credits detection via Web Audio Analyser
  // Guard against buffering/seeking and quiet mid-song bridges by checking only the final 15%.
  const analyser = getActiveAnalyser();
  if (
    !analyser ||
    !duration ||
    duration <= 60 ||
    silenceAdvanceTriggered ||
    element.seeking ||
    element.readyState < HTMLMediaElement.HAVE_FUTURE_DATA
  ) {
    silentTailStartMs = 0;
    return;
  }

  analyser.getByteFrequencyData(silenceAnalyserBuf);
  let maxBin = 0;
  for (let i = 0; i < 32; i++) {
    if (silenceAnalyserBuf[i]! > maxBin) maxBin = silenceAnalyserBuf[i]!;
  }

  if (maxBin > 24) {
    hasRealAudioInTrack = true;
    silentTailStartMs = 0;
    return;
  }

  if (
    hasRealAudioInTrack &&
    maxBin < 3 &&
    element.currentTime > duration * 0.85 &&
    duration - element.currentTime > 6
  ) {
    const now = Date.now();
    if (silentTailStartMs === 0) {
      silentTailStartMs = now;
    } else if (now - silentTailStartMs >= 6000) {
      silenceAdvanceTriggered = true;
      trackLog.i(`Auto-skipping silent end-credits tail at ${element.currentTime.toFixed(1)}s`, nowPlaying.videoId);
      if (repeat === 'one') {
        element.currentTime = 0;
        silenceAdvanceTriggered = false;
        silentTailStartMs = 0;
      } else {
        void advance(true).then(intent);
      }
    }
  } else {
    silentTailStartMs = 0;
  }
}

/** The elements' own events are the source of truth for play state; only the deck in front speaks. */
function bindElement(deck: Deck, n: number) {
  const element = deck.audio;
  const inFront = () => active === n;
  const set = (status: PlayerStatus) => {
    if (!inFront() || holding) return;
    if (usePlayer.getState().status === 'error' && status !== 'playing') return;
    usePlayer.setState({ status });
  };
  let bgAutoPauseRecoveries = 0;
  element.addEventListener('playing', () => {
    bgAutoPauseRecoveries = 0;
    set('playing');
  });
  element.addEventListener('pause', () => {
    const isBackgrounded =
      typeof document !== 'undefined' &&
      (document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus()));
    if (
      !element.ended &&
      !userPausedPlayback &&
      isBackgrounded &&
      bgAutoPauseRecoveries < 5 &&
      isRealMediaSrc(element.currentSrc || element.src)
    ) {
      bgAutoPauseRecoveries += 1;
      void element.play().catch(() => {});
      return;
    }
    if (!element.ended) {
      set('paused');
      persistPlaybackSession(element.currentTime);
    }
  });
  element.addEventListener('waiting', () => set('buffering'));
  let recoveredVideoId = '';
  element.addEventListener('ended', () => {
    if (!inFront() || holding) return;
    const np = usePlayer.getState().nowPlaying;
    const expectedDur =
      Number.isFinite(element.duration) && element.duration > 0 ? element.duration : (np?.durationSec ?? 0);
    // Guard against premature HTTP/CDN stream EOF cutting a song off halfway (> 15s before real end)
    if (
      np &&
      expectedDur > 60 &&
      element.currentTime > 5 &&
      expectedDur - element.currentTime > 15 &&
      recoveredVideoId !== np.videoId
    ) {
      recoveredVideoId = np.videoId;
      trackLog.w(
        `stream ended prematurely at ${element.currentTime.toFixed(1)}s / ${expectedDur.toFixed(1)}s; resuming`,
        np.videoId,
      );
      void startAt(usePlayer.getState().index, { startSec: element.currentTime, auto: true });
      return;
    }
    endedListeners.forEach((listener) => listener());
    // The track ran out before the crossfade's next one could start: give up
    // on the fade and play the next track here. Waiting on it was silence for
    // as long as that load took, which on a slow or failing load (each client
    // gets 15 s for first audio) came to half a minute.
    if (fade?.pending) cancelCrossfade();
    // AutoMix's outgoing track ran out before the blend's midpoint (a stall): the incoming one is already playing.
    if (graph?.dj.forceHandoff()) return;
    // The queue moving on by itself is the user's intent, as far as a party is concerned.
    void advance(true).then(intent);
  });
  element.addEventListener('timeupdate', () => {
    if (!inFront()) return;
    maybeSkipIntroOutro(element);
    maybeCrossfade();
    ensureAutoplay();
    const now = Date.now();
    if (now - lastPositionSaveAt >= 3000) {
      lastPositionSaveAt = now;
      persistPlaybackSession(element.currentTime);
    }
  });
  for (const event of ['durationchange', 'ratechange', 'seeked'] as const) {
    element.addEventListener(event, () => {
      if (inFront()) updatePositionState();
    });
  }
  element.addEventListener('play', () => {
    if (inFront() && 'mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
  });
  element.addEventListener('pause', () => {
    if (inFront() && 'mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  });
}

// ---- Media Session (prompt §5.2 step 6) ---------------------------------------------

let lastBoundBtState: boolean | null = null;

/** Bind or clear MediaSession AVRCP hardware action handlers according to Settings. */
export function syncMediaSessionControls(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  const session = navigator.mediaSession;
  const btOn = useDacAudio.getState().bluetoothControlsEnabled;
  if (lastBoundBtState === btOn) return;
  lastBoundBtState = btOn;

  const handle = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
    try {
      session.setActionHandler(action, handler);
    } catch {
      // Not every browser knows every action.
    }
  };

  if (!btOn) {
    for (const action of [
      'play',
      'pause',
      'stop',
      'seekto',
      'seekbackward',
      'seekforward',
      'previoustrack',
      'nexttrack',
    ] as MediaSessionAction[]) {
      handle(action, null);
    }
    return;
  }

  const player = () => usePlayer.getState();
  // Through the store, so a party hears about them like any other press.
  // A loop mix holds the elements paused while it plays: that's playing, for the keys.
  const sounding = () => graph?.dj.loopMixing || getAudio()?.paused === false;
  handle('play', () => !sounding() && player().togglePlay());
  handle('pause', () => sounding() && player().togglePlay());
  handle('stop', () => sounding() && player().togglePlay());
  handle('seekto', (details) => {
    if (details.seekTime !== undefined) player().seek(details.seekTime);
  });
  handle('seekbackward', (details) => player().seek((getAudio()?.currentTime ?? 0) - (details.seekOffset ?? 10)));
  handle('seekforward', (details) => player().seek((getAudio()?.currentTime ?? 0) + (details.seekOffset ?? 10)));
  handle('previoustrack', () => player().previous());
  handle('nexttrack', () => player().next());
}

function updateMediaSession(track: NowPlaying | null) {
  if (!('mediaSession' in navigator)) return;
  const session = navigator.mediaSession;
  if (!track) {
    session.metadata = null;
    return;
  }
  session.metadata = new MediaMetadata({
    title: track.title,
    artist: track.artist,
    artwork: track.artworkUrl
      ? [96, 256, 512].map((px) => ({ src: artworkAtPixels(track.artworkUrl!, px), sizes: `${px}x${px}` }))
      : [],
  });

  syncMediaSessionControls();
}

function updatePositionState() {
  const audio = getAudio();
  if (!audio || !('mediaSession' in navigator) || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: audio.duration,
      playbackRate: audio.playbackRate,
      position: Math.min(audio.currentTime, audio.duration),
    });
  } catch {
    // Position past duration during a seek; the next event corrects it.
  }
}

// ---- The party's door (party/partySync.ts): moves the player, reports nothing ----------

const PARTY_SOURCE: QueueSource = { title: 'Listen Together', type: 'queue' };

export const partyPlayer = {
  /** Puts the party's running order on the player at [index], at [startSec]; starts it only when [play]. */
  load(tracks: Track[], tiers: ('user' | 'autoplay')[], index: number, startSec: number, play: boolean): Promise<void> {
    canonical = null;
    usePlayer.setState({ queue: tracks.map((t, i) => asEntry(t, tiers[i] ?? 'user', PARTY_SOURCE)) });
    return startAt(index, { startSec, autoplay: play });
  },
  play(): void {
    const audio = getAudio();
    if (audio?.paused) void audio.play().catch((e: unknown) => trackLog.w(`party play() refused: ${String(e)}`));
  },
  pause(): void {
    const audio = getAudio();
    if (audio && !audio.paused) {
      cancelCrossfade();
      audio.pause();
    }
  },
  seekTo(seconds: number): void {
    const audio = getAudio();
    if (!audio) return;
    cancelCrossfade();
    audio.currentTime = Math.max(0, seconds);
    updatePositionState();
  },
  /** Replaces everything after the playing track; the playing track is left alone. */
  setUpcoming(tracks: Track[], tiers: ('user' | 'autoplay')[]): void {
    const { queue, index } = usePlayer.getState();
    if (index < 0) return;
    usePlayer.setState({ queue: [...queue.slice(0, index + 1), ...tracks.map((t, i) => asEntry(t, tiers[i] ?? 'user', PARTY_SOURCE))] });
  },
};

if (typeof window !== 'undefined') {
  if (initialSession) updateMediaSession(initialSession.nowPlaying);
  usePlayer.subscribe((state, previous) => {
    if (state.nowPlaying !== previous.nowPlaying || state.queue !== previous.queue || state.index !== previous.index) {
      persistPlaybackSession();
    }
    if (state.status !== previous.status) {
      const keepActive =
        state.status === 'playing' ||
        state.status === 'loading' ||
        state.status === 'buffering' ||
        (!userPausedPlayback &&
          state.status === 'paused' &&
          typeof document !== 'undefined' &&
          (document.hidden || (typeof document.hasFocus === 'function' && !document.hasFocus())));
      setBackgroundKeepAlive(keepActive);
    }
  });
  registerBackgroundLifecycle(() => {
    if (userPausedPlayback) return;
    unlockAudioOnGesture();
    const audio = getAudio();
    if (audio && audio.paused && !audio.ended && isRealMediaSrc(audio.currentSrc || audio.src)) {
      void audio.play().catch(() => {});
    }
    if ('mediaSession' in navigator && usePlayer.getState().status === 'playing') {
      navigator.mediaSession.playbackState = 'playing';
    }
  });
  const saveOnHide = () => {
    if (usePlayer.getState().nowPlaying?.videoId) persistPlaybackSession();
  };
  window.addEventListener('pagehide', saveOnHide);
  window.addEventListener('beforeunload', saveOnHide);
}
