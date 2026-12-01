import { create } from 'zustand';
import { usePlayer } from './player';

export type NetworkToastKind = 'slow' | 'offline' | 'online';

export const NETWORK_JOKES: readonly string[] = [
  'Wi-Fi aaj paidal chal ke gaane la raha hai… thoda chai-pani break le lo ☕📶',
  'Signal itna weak hai ki lagta hai router bhi gym skip kar raha hai 🏋️‍♂️🐢',
  'Gaana buffer ho raha hai ya kabootar parcel se aa raha hai? 🕊️🎵',
  'Internet aaj Monday morning jaisa slow chal raha hai… bas thoda push kar rahe hain 🦥🌐',
  'Network speed dekh ke lagta hai router ne bhi weekend chutti le li hai 🏖️📡',
  'Gaana raste me traffic jam me phansa hai — green signal milte hi bajega 🚦🎧',
  'Buffering… shayad data packets ko auto-rickshaw nahi mila 🛺📶',
  'Aaj net snail-mode me hai — par tension mat le, hum full track laake rahenge 🐌⚡',
  'Router ko ek cup kadak chai pila do, speed thodi thik ho jayegi ☕📡',
  'Ping itna high hai ki gaana space station se ghoom ke aa raha hai 🛸🎶',
  'Internet thoda sust hai aaj — tab tak ek deep breath le lo, track load ho raha hai 🧘‍♂️🌐',
  'Signal bars aaj chhupam-chhupai khel rahe hain… milte hi beat drop hoga 👀🎵',
];

export const OFFLINE_JOKES: readonly string[] = [
  'Internet itna mar gaya hai ki router bhi "RIP" bol raha hai 💀📶',
  'Wi-Fi gayab! Lagta hai padosi ne password change kar diya 🤡🔑',
  'Network pura off hai bhai — ab sirf bathroom singer ban ke gaa lo 🚿🎤',
  'Internet gaya tel lene! Shayad cable chooha chaba gaya 🐀🔌',
  'No Internet! Router ko jaldi CPR do, shayad zinda ho jaye 🚑📡',
  'Data khatam ya Wi-Fi ne breakup kar liya? Zero signal hai bro 💔🌐',
  'Offline ho gaye! Ab hawa me haath hilake Bluetooth dhoondo ✋📡',
  'Net itna dead hai ki dinosaur game bhi bura maan ke chala gaya 🦖💨',
  'Internet bilkul gayab — lagta hai tower pe bijli gir gayi ⚡🗼',
  'Zero network! Router ki aarti utaaro, tabhi gaana chalega 🪔📶',
];

export const ONLINE_JOKES: readonly string[] = [
  // Funny
  'Wi-Fi zinda ho gaya bro! Router ne finally kadak coffee pi li ☕📶',
  'Signal wapas aa gaye! Ab firse non-stop gaane bajao 🚀🎶',
  'Internet is back! Lagta hai padosi ne router wapas ON kar diya 😂🔑',
  'Network connected! Kabootar aakhir kar full-speed delivery leke pahunch gaya 🕊️⚡',
  'Aa gaya net! Ab buffering ka rona band, full volume pe bajne do 🔊✨',
  // Sarcastic
  'Lo aa gaya internet… ab yeh mat bolna "bhool gaya kaunsa gaana sun raha tha" 😏🎵',
  'Waah, tower wale ko yaad aa gaya ki bill bhara hua hai 🙄📡',
  'Wi-Fi wapas aa gaya! Ab firse 10 tabs khol ke speed slow kar lena 🤡🌐',
  'Zinda ho gaya router! Thodi der aur rukta toh bathroom singer ban hi gaye the tum 🚿😂',
  'Back online! Chalo ab check karo phone ki battery kitni bachi hai 🔋🙃',
];

const NETWORK_POOLS: Record<NetworkToastKind, readonly string[]> = {
  slow: NETWORK_JOKES,
  offline: OFFLINE_JOKES,
  online: ONLINE_JOKES,
};

const networkBags: Record<NetworkToastKind, number[]> = {
  slow: [],
  offline: [],
  online: [],
};

const lastNetworkIdx: Record<NetworkToastKind, number> = {
  slow: -1,
  offline: -1,
  online: -1,
};

function pickFromNetworkPool(kind: NetworkToastKind, fallback: string): string {
  const pool = NETWORK_POOLS[kind];
  if (pool.length === 0) return fallback;
  if (pool.length === 1) return pool[0]!;
  let bag = networkBags[kind];
  if (bag.length === 0) {
    bag = Array.from({ length: pool.length }, (_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i]!;
      bag[i] = bag[j]!;
      bag[j] = tmp;
    }
    if (bag[bag.length - 1] === lastNetworkIdx[kind]) {
      const swap = Math.floor(Math.random() * (bag.length - 1));
      const tmp = bag[bag.length - 1]!;
      bag[bag.length - 1] = bag[swap]!;
      bag[swap] = tmp;
    }
    networkBags[kind] = bag;
  }
  const idx = bag.pop()!;
  lastNetworkIdx[kind] = idx;
  return pool[idx]!;
}

/** Picks a random network joke, never repeating the immediately previous one. */
export function pickRandomNetworkJoke(): string {
  return pickFromNetworkPool('slow', 'Network thoda slow hai…');
}

/** Picks a random savage offline joke, never repeating the immediately previous one. */
export function pickRandomOfflineJoke(): string {
  return pickFromNetworkPool('offline', 'Internet offline hai…');
}

/** Picks a random reconnect joke (funny or sarcastic), never repeating the immediately previous one. */
export function pickRandomOnlineJoke(): string {
  return pickFromNetworkPool('online', 'Internet wapas aa gaya hai!');
}

interface NetworkInformationLike {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  addEventListener?: (type: string, cb: () => void) => void;
  removeEventListener?: (type: string, cb: () => void) => void;
}

export function isConnectionSlow(conn?: NetworkInformationLike | null): boolean {
  if (!conn) return false;
  if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') return true;
  if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.45) return true;
  if (typeof conn.rtt === 'number' && conn.rtt > 1400) return true;
  return false;
}

const NETWORK_CHIME_NOTES: Record<NetworkToastKind, ReadonlyArray<{ freq: number; delay: number; dur: number }>> = {
  slow: [
    { freq: 659.25, delay: 0, dur: 0.32 }, // E5
    { freq: 987.77, delay: 0.11, dur: 0.48 }, // B5
  ],
  offline: [
    { freq: 783.99, delay: 0, dur: 0.18 }, // G5
    { freq: 587.33, delay: 0.09, dur: 0.22 }, // D5
    { freq: 440.0, delay: 0.18, dur: 0.32 }, // A4
  ],
  online: [
    { freq: 659.25, delay: 0, dur: 0.18 }, // E5
    { freq: 830.61, delay: 0.08, dur: 0.22 }, // G#5
    { freq: 987.77, delay: 0.16, dur: 0.36 }, // B5
  ],
};

function scheduleNetworkChime(ctx: AudioContext, notes: ReadonlyArray<{ freq: number; delay: number; dur: number }>): void {
  const now = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.delay);
    gain.gain.setValueAtTime(0.0001, now + n.delay);
    gain.gain.exponentialRampToValueAtTime(0.22, now + n.delay + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.delay);
    osc.stop(now + n.delay + n.dur + 0.02);
  }
}

/** Plays a soft, non-intrusive chime for slow, offline, or online reconnect network popups. */
export function playSlowNetworkChime(kind: NetworkToastKind = 'slow'): void {
  if (typeof window === 'undefined') return;
  const notes = NETWORK_CHIME_NOTES[kind];

  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      void ctx
        .resume?.()
        .then(() => {
          if (ctx.state === 'running') {
            scheduleNetworkChime(ctx, notes);
            setTimeout(() => void ctx.close?.().catch(() => {}), 850);
          } else {
            void ctx.close?.().catch(() => {});
          }
        })
        .catch(() => {
          void ctx.close?.().catch(() => {});
        });
      return;
    }
    scheduleNetworkChime(ctx, notes);
    setTimeout(() => {
      void ctx.close?.().catch(() => {});
    }, 850);
  } catch {
    // Ignore autoplay / audio context restrictions
  }
}

interface SlowNetworkState {
  jokeToast: { message: string; reason: string; kind: NetworkToastKind } | null;
  triggerSlowJoke: (reason: string) => void;
  triggerOfflineJoke: (reason?: string) => void;
  triggerOnlineJoke: (reason?: string) => void;
  dismissJoke: () => void;
}

const COOLDOWN_MS = 180_000;
const MAX_SESSION_JOKES = 3;
let lastShownAt = 0;
let sessionJokeCount = 0;
let dismissTimer: ReturnType<typeof setTimeout> | null = null;

export const useSlowNetwork = create<SlowNetworkState>()((set) => ({
  jokeToast: null,

  triggerSlowJoke(reason) {
    const now = Date.now();
    if (sessionJokeCount >= MAX_SESSION_JOKES || now - lastShownAt < COOLDOWN_MS) return;
    lastShownAt = now;
    sessionJokeCount += 1;
    if (dismissTimer) clearTimeout(dismissTimer);
    playSlowNetworkChime('slow');
    set({
      jokeToast: {
        message: pickRandomNetworkJoke(),
        reason,
        kind: 'slow',
      },
    });
    dismissTimer = setTimeout(() => {
      set({ jokeToast: null });
      dismissTimer = null;
    }, 6000);
  },

  triggerOfflineJoke(reason = 'No Internet • Offline') {
    if (dismissTimer) clearTimeout(dismissTimer);
    playSlowNetworkChime('offline');
    set({
      jokeToast: {
        message: pickRandomOfflineJoke(),
        reason,
        kind: 'offline',
      },
    });
    dismissTimer = setTimeout(() => {
      set({ jokeToast: null });
      dismissTimer = null;
    }, 6500);
  },

  triggerOnlineJoke(reason = 'Back Online • Connected') {
    if (dismissTimer) clearTimeout(dismissTimer);
    playSlowNetworkChime('online');
    set({
      jokeToast: {
        message: pickRandomOnlineJoke(),
        reason,
        kind: 'online',
      },
    });
    dismissTimer = setTimeout(() => {
      set({ jokeToast: null });
      dismissTimer = null;
    }, 6000);
  },

  dismissJoke() {
    if (dismissTimer) {
      clearTimeout(dismissTimer);
      dismissTimer = null;
    }
    set({ jokeToast: null });
  },
}));

/** Monitors NetworkInformation + prolonged audio buffering (>= 7.5s) to show a random joke popup only when genuinely slow. */
export function initSlowNetworkMonitor(): () => void {
  if (typeof window === 'undefined') return () => {};

  const nav = navigator as Navigator & { connection?: NetworkInformationLike };
  const conn = nav.connection;

  const checkConn = () => {
    if (isConnectionSlow(conn)) {
      useSlowNetwork.getState().triggerSlowJoke('Very Slow Network');
    }
  };

  let wasOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  const onOffline = () => {
    wasOffline = true;
    useSlowNetwork.getState().triggerOfflineJoke('Network Offline • Dead');
  };

  const onOnline = () => {
    if (!wasOffline) return;
    wasOffline = false;
    useSlowNetwork.getState().triggerOnlineJoke('Back Online • Connected');
  };

  window.addEventListener('offline', onOffline);
  window.addEventListener('online', onOnline);
  if (wasOffline) {
    setTimeout(onOffline, 1200);
  }

  conn?.addEventListener?.('change', checkConn);
  if (isConnectionSlow(conn)) {
    setTimeout(checkConn, 2500);
  }

  let bufferTimer: ReturnType<typeof setTimeout> | null = null;
  const unsubPlayer = usePlayer.subscribe((state, prev) => {
    if (state.status === 'buffering' && prev.status !== 'buffering') {
      if (bufferTimer) clearTimeout(bufferTimer);
      bufferTimer = setTimeout(() => {
        if (usePlayer.getState().status === 'buffering') {
          useSlowNetwork.getState().triggerSlowJoke('Heavy Buffering • Slow Net');
        }
      }, 7500);
    } else if (state.status !== 'buffering' && bufferTimer) {
      clearTimeout(bufferTimer);
      bufferTimer = null;
    }
  });

  return () => {
    window.removeEventListener('offline', onOffline);
    window.removeEventListener('online', onOnline);
    conn?.removeEventListener?.('change', checkConn);
    unsubPlayer();
    if (bufferTimer) clearTimeout(bufferTimer);
  };
}
