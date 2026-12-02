import { create } from 'zustand';
import { LYRICS_SOURCES, orderedSources, type LyricsSourceId } from './sources';

export type LyricRevealEffect =
  | 'fluid'
  | 'typewriter'
  | 'karaoke'
  | 'cinematic'
  | 'kinetic'
  | 'neon'
  | 'wave'
  | 'flip'
  | 'glitch'
  | 'spotlight'
  | 'elastic'
  | 'curtain'
  | 'ember'
  | 'ripple'
  | 'prism'
  | 'drop'
  | 'zoom'
  | 'swing'
  | 'shimmer'
  | 'slideLeft'
  | 'heartbeat'
  | 'blurSlide'
  | 'mirrorFlip'
  | 'stamp'
  | 'floatUp';

export const LYRIC_REVEAL_EFFECTS: readonly { value: LyricRevealEffect; label: string }[] = [
  { value: 'fluid', label: 'Fluid Glow' },
  { value: 'typewriter', label: 'Typewriter' },
  { value: 'karaoke', label: 'Karaoke Sweep' },
  { value: 'cinematic', label: 'Cinematic Blur' },
  { value: 'kinetic', label: 'Kinetic Pop' },
  { value: 'neon', label: 'Neon Flicker' },
  { value: 'wave', label: 'Wave Float' },
  { value: 'flip', label: '3D Flip' },
  { value: 'glitch', label: 'Cyber Glitch' },
  { value: 'spotlight', label: 'Spotlight Beam' },
  { value: 'elastic', label: 'Elastic Bounce' },
  { value: 'curtain', label: 'Curtain Split' },
  { value: 'ember', label: 'Ember Rise' },
  { value: 'ripple', label: 'Ripple Echo' },
  { value: 'prism', label: 'Prism Shift' },
  { value: 'drop', label: 'Gravity Drop' },
  { value: 'zoom', label: 'Cinema Zoom' },
  { value: 'swing', label: 'Pendulum Swing' },
  { value: 'shimmer', label: 'Silk Shimmer' },
  { value: 'slideLeft', label: 'Side Glide' },
  { value: 'heartbeat', label: 'Beat Thump' },
  { value: 'blurSlide', label: 'Motion Blur' },
  { value: 'mirrorFlip', label: 'Mirror Flip' },
  { value: 'stamp', label: 'Impact Stamp' },
  { value: 'floatUp', label: 'Feather Float' },
];

/**
 * Which lyric providers are asked, and in what order (the desktop's lyric
 * settings). Kept in localStorage; a source added in a later build lands
 * where a fresh install would put it (sources.orderedSources).
 */
interface LyricsSettings {
  order: LyricsSourceId[];
  disabled: LyricsSourceId[];
  /** Keep looking past a line-timed answer for a word-timed one (LyricsRepository.prioritizeSyllableSync). */
  preferSyllables: boolean;
  /** Only import/display time-synced lyrics (skips plain text fallbacks like Genius). */
  syncedOnly: boolean;
  /** Automatically translate non-target-language lyrics below each line. */
  autoTranslate: boolean;
  /** Target BCP-47 language code for lyric translation (e.g. 'en', 'hi', 'es'). */
  translateLang: string;
  /** PaxSenix's Spotify and Musixmatch routes need the user's own key. */
  paxsenixKey: string;
  /** Sync timing lead-in offset in ms (e.g. +220ms compensates for audio buffer and vocal lead). */
  syncOffsetMs: number;
  /** Optional per-song custom sync offset overrides keyed by videoId. */
  perSongOffsets: Record<string, number>;
  /** Whether active lyric line text-reveal animations are enabled. */
  revealAnimationsEnabled: boolean;
  /** Selected lyric text-reveal animation preset (theme-aware). */
  revealEffect: LyricRevealEffect;
  /** Show only the currently active lyric line (hides surrounding lines). */
  focusCurrentLine: boolean;
  setEnabled: (id: LyricsSourceId, on: boolean) => void;
  move: (id: LyricsSourceId, by: -1 | 1) => void;
  setPreferSyllables: (on: boolean) => void;
  setSyncedOnly: (on: boolean) => void;
  setAutoTranslate: (on: boolean) => void;
  setTranslateLang: (lang: string) => void;
  setPaxsenixKey: (key: string) => void;
  setSyncOffsetMs: (offset: number) => void;
  setSongSyncOffset: (videoId: string, offsetMs: number | null) => void;
  setRevealAnimationsEnabled: (on: boolean) => void;
  setRevealEffect: (effect: LyricRevealEffect) => void;
  setFocusCurrentLine: (on: boolean) => void;
  reset: () => void;
}

const KEY = 'isopod:lyrics';
type Saved = Pick<
  LyricsSettings,
  | 'order'
  | 'disabled'
  | 'preferSyllables'
  | 'syncedOnly'
  | 'autoTranslate'
  | 'translateLang'
  | 'paxsenixKey'
  | 'syncOffsetMs'
  | 'perSongOffsets'
  | 'revealAnimationsEnabled'
  | 'revealEffect'
  | 'focusCurrentLine'
>;

const DEFAULTS: Saved = {
  order: LYRICS_SOURCES.map((s) => s.id),
  disabled: [],
  preferSyllables: false,
  syncedOnly: true,
  autoTranslate: true,
  translateLang: 'en',
  paxsenixKey: '',
  syncOffsetMs: 0,
  perSongOffsets: {},
  revealAnimationsEnabled: true,
  revealEffect: 'fluid',
  focusCurrentLine: true,
};

const KEYLESS_MIGRATION_KEY = 'isopod:lyrics-keyless-v1';
const SYNC_ZERO_MIGRATION_KEY = 'isopod:lyrics-sync-zero-v1';

function load(): Saved {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    const rawLang = saved.translateLang;
    const translateLang = rawLang === 'hinglish' || rawLang === 'hi' ? 'hinglish' : 'en';
    let disabled = saved.disabled ?? DEFAULTS.disabled;
    if (!localStorage.getItem(KEYLESS_MIGRATION_KEY)) {
      localStorage.setItem(KEYLESS_MIGRATION_KEY, '1');
      disabled = disabled.filter((id) => id !== 'paxsenix-spotify' && id !== 'paxsenix-musixmatch');
    }
    let syncOffsetMs = typeof saved.syncOffsetMs === 'number' ? saved.syncOffsetMs : DEFAULTS.syncOffsetMs;
    if (!localStorage.getItem(SYNC_ZERO_MIGRATION_KEY)) {
      localStorage.setItem(SYNC_ZERO_MIGRATION_KEY, '1');
      if (syncOffsetMs === 220) syncOffsetMs = 0;
    }
    return {
      ...DEFAULTS,
      ...saved,
      syncOffsetMs,
      disabled,
      translateLang,
      order: orderedSources(saved.order ?? DEFAULTS.order),
    };
  } catch {
    return DEFAULTS;
  }
}

export const useLyricsSettings = create<LyricsSettings>()((set, get) => {
  const save = (change: Partial<Saved>) => {
    set(change);
    const {
      order,
      disabled,
      preferSyllables,
      syncedOnly,
      autoTranslate,
      translateLang,
      paxsenixKey,
      syncOffsetMs,
      perSongOffsets,
      revealAnimationsEnabled,
      revealEffect,
      focusCurrentLine,
    } = get();
    localStorage.setItem(
      KEY,
      JSON.stringify({
        order,
        disabled,
        preferSyllables,
        syncedOnly,
        autoTranslate,
        translateLang,
        paxsenixKey,
        syncOffsetMs,
        perSongOffsets,
        revealAnimationsEnabled,
        revealEffect,
        focusCurrentLine,
      }),
    );
  };
  return {
    ...load(),
    setEnabled: (id, on) => save({ disabled: on ? get().disabled.filter((d) => d !== id) : [...new Set([...get().disabled, id])] }),
    move: (id, by) => {
      const order = [...get().order];
      const at = order.indexOf(id);
      const to = at + by;
      if (at < 0 || to < 0 || to >= order.length) return;
      [order[at], order[to]] = [order[to]!, order[at]!];
      save({ order });
    },
    setPreferSyllables: (preferSyllables) => save({ preferSyllables }),
    setSyncedOnly: (syncedOnly) => save({ syncedOnly }),
    setAutoTranslate: (autoTranslate) => save({ autoTranslate }),
    setTranslateLang: (translateLang) => save({ translateLang }),
    setPaxsenixKey: (paxsenixKey) => save({ paxsenixKey: paxsenixKey.trim() }),
    setSyncOffsetMs: (syncOffsetMs) => save({ syncOffsetMs }),
    setSongSyncOffset: (videoId, offsetMs) => {
      const next = { ...get().perSongOffsets };
      if (offsetMs === null) {
        delete next[videoId];
      } else {
        next[videoId] = Math.max(-5000, Math.min(5000, Math.round(offsetMs)));
      }
      save({ perSongOffsets: next });
    },
    setRevealAnimationsEnabled: (revealAnimationsEnabled) => save({ revealAnimationsEnabled }),
    setRevealEffect: (revealEffect) => save({ revealEffect }),
    setFocusCurrentLine: (focusCurrentLine) => save({ focusCurrentLine }),
    reset: () => save(DEFAULTS),
  };
});

/** The sources that will be asked, in the order they're asked. */
export function enabledSources(): LyricsSourceId[] {
  const { order, disabled } = useLyricsSettings.getState();
  return order.filter((id) => !disabled.includes(id));
}
