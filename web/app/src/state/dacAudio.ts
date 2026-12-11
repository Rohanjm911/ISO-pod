import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isIosDevice } from '@/lib/platform';

// Made by Rohan JM aka TheRedDragon
export type DacSampleRate = 'native' | 44100 | 48000 | 88200 | 96000 | 176400 | 192000;

export type DacRoutingStatus = 'default' | 'routed' | 'unsupported' | 'error';

export type AudioDeviceKind =
  | 'dac'
  | 'dac-disconnected'
  | 'bluetooth'
  | 'bluetooth-disconnected'
  | 'jack'
  | 'jack-disconnected'
  | 'system';

export const DAC_CONNECT_JOKES: readonly string[] = [
  // Funny
  'Kaano ki lottery lag gayi bro! Studio clarity unlocked 🎧✨',
  'Ab har beat crystal-clear bajegi — normal earphones sharma jayenge 🔊💎',
  'Hi-Res DAC active! Ab normal track ko bhi VIP studio treatment milega 🎛️🔥',
  'Zero distortion, pure Hi-Fi vibes! Tera DAC aag lagane ke mood me hai ⚡🎧',
  'Audiophile mode ON — ab background me chammach girne ki awaaz bhi HD me aayegi 👑🎶',
  // Sarcastic
  'Waah ameer log, DAC lag gaya! Ab 128kbps waale gaane me bhi studio dhundhna 🧐🎛️',
  'DAC connect ho gaya — ab bas yeh mat bolna ki "bhai treble thoda kam lag raha hai" 🙄🎧',
  'Congrats! Ab tu har dost ko bolega "bro lossless suna kar, alag hi farak hota hai" 💅🔊',
  'External DAC laga ke aise bajega jaise khud AR Rahman mix kar ke gaye ho 🎹😏',
  'Haan bhai, kaano me sone ki taar lag gayi ab — normal speakers se toh ab nafrat hogi na? 😒✨',
];

export const DAC_DISCONNECT_JOKES: readonly string[] = [
  // Funny
  'DAC nikaal liya? Ab wapas normal duniya ke saste speakers me aaja 😅🔌',
  'DAC disconnected! Kaano ka VIP Hi-Res pass abhi expire ho gaya 🎫💔',
  'USB DAC gaya! Lagta hai cable hil gayi ya pocket me chal pada 🔌🐛',
  'Studio break over — ab phone/laptop ke built-in speaker se kaam chala lo 📢👀',
  'Dongle nikla aur saari studio feel hawa ho gayi — jaldi wapas lagao yaar 🫠🎧',
  // Sarcastic
  'Kya hua audiophile sahab? Cable hil gayi ya reality check mil gaya? 😏🔌',
  'DAC out! Chalo ab wapas aam insaanon ki tarah flat sound suno bina nakhre ke 🤡📢',
  'Hi-Res trip khatam! Ab kaan bolege "yeh kya tin-dabba baja diya wapas?" 🙄🎵',
  'Loose USB port + mehenga DAC = har 5 minute me mini heart attack 💀🔌',
  'Bye-bye golden ears… ab saste speaker me hi bass dhoondhte raho 🤷‍♂️🎶',
];

export const BLUETOOTH_CONNECT_JOKES: readonly string[] = [
  // Funny
  'No wires, no tension! Bluetooth jud gaya — ab room me moonwalk karte suno 🕺🎧',
  'Wireless mode ON! Wire uljhane ka zamana gaya, bass full swing pe hai 🔵🎶',
  'Bluetooth connected! Ab phone jeb me aur vibe seedha dimaag me 🚀✨',
  'Wireless magic active — ab chai banate-banate concert feel lo ☕🎧',
  'Pair ho gaya bro! Bas itna check kar lena padosi ke TV se connect na hua ho 😂🔊',
  // Sarcastic
  'Waah wireless azaadi! Bas 2 ghante baad charger dhoondhte mat rona phir 🔋😏',
  'Bluetooth jud toh gaya… ab audiophile log aake bolenge "bro compression sunai de raha hai" 🙄🔵',
  'Audio delay sirf 200ms hai, par tere dance steps match karne ke liye kaafi hai 💃😂',
  'Wire kaat ke cool ban gaye, ab battery % dekh ke roz anxiety hogi 🔋😬',
  'Connected! Ab duniya bhar ki calls aayengi jab sabse mast beat drop hone wala hoga 📞🙃',
];

export const BLUETOOTH_DISCONNECT_JOKES: readonly string[] = [
  // Funny
  'Bluetooth gaya! Lagta hai range se bahar chale gaye ya battery ne haath khade kar diye 🔋😅',
  'Wireless link toot gaya! Ab achanak sabko pata chalega tum kya sun rahe the 👀📢',
  'Bluetooth disconnected! Earbuds ne kaha "aaj ke liye itna hi bro" 🫠🎧',
  'Signal bye-bye! Charge pe lagao ya case khol ke wapas bulao unko 🔌🔵',
  'Wireless break! Wapas phone/laptop speakers ke bharose aa gaye hum 😅🎵',
  // Sarcastic
  'Aur kar lo 1% battery pe ignore — lo, mar gaye earbuds aakhir me 💀🔋',
  'Wireless ka yehi rona hai, wire wale kam se kam bina charge ke bajte toh hain 🙄🔌',
  'Surprise speaker mode! Pura kamra ab tumhara guilty-pleasure gaana sunega 😳📢',
  'Do deewar door kya gaye, Bluetooth ne turant breakup kar liya 💔📡',
  'Case me daalo jaldi, warna ek kaan bajega aur doosra sirf moral support dega 😂🎧',
];

export const JACK_CONNECT_JOKES: readonly string[] = [
  // Funny
  '3.5mm / AUX wired jack connected! Zero latency, pure analog vibes 🎧🔌',
  'Wired headphones lag gaye — no battery tension, no Bluetooth drama, bas crisp sound! 🎵⚡',
  'AUX / 3.5mm link active! Old-school wired clarity abhi bhi undefeated hai 😎🎧',
  'Seedha taar, seedha pyaar! Zero-delay analog beats chalne wali hain 🔥🔌',
  'Wired gang rise up! Jack plug hote hi compression ki chhutti ho gayi 🎶✨',
  // Sarcastic
  'Dongle ya jack, bas cable hilana mat — warna ek kaan gaana aur doosra silence bajayega 😏🔌',
  'Waah wired purist! Bluetooth walon ko bolna "bhai latency feel hoti hai mujhe" 🙄🎧',
  '3.5mm zindabaad! Kam se kam 2 ghante baad charging case toh nahi dhoondhna padega 🔋😂',
  'Ab pocket me phone rakho toh cable ka yoga mat karwana 🤦‍♂️🔌',
  'Analog power ON! Ab sirf ek hi darr hai — darwaze ke handle me wire na atak jaye 💀🎧',
];

export const JACK_DISCONNECT_JOKES: readonly string[] = [
  // Funny
  '3.5mm / AUX cable nikal gayi! Wapas phone/laptop speakers par aa gaye 😅🔌',
  'Wired jack unplugged — lagta hai cable halka sa khich gayi! 🎧👀',
  'Wired link toot gaya! Jaldi wapas plug karo warna sabko playlist pata chal jayegi 📢😂',
  // Sarcastic
  'Lo atak gayi na wire kahin? Bola tha sambhal ke chalna 😏🔌',
  'Jack bahar aa gaya — ab achanak se room speaker mode ON ho gaya hai 😳🎵',
];

type JokeKey =
  | 'dac-connect'
  | 'dac-disconnect'
  | 'bt-connect'
  | 'bt-disconnect'
  | 'jack-connect'
  | 'jack-disconnect';

const JOKE_POOLS: Record<JokeKey, readonly string[]> = {
  'dac-connect': DAC_CONNECT_JOKES,
  'dac-disconnect': DAC_DISCONNECT_JOKES,
  'bt-connect': BLUETOOTH_CONNECT_JOKES,
  'bt-disconnect': BLUETOOTH_DISCONNECT_JOKES,
  'jack-connect': JACK_CONNECT_JOKES,
  'jack-disconnect': JACK_DISCONNECT_JOKES,
};

const jokeBags: Record<JokeKey, number[]> = {
  'dac-connect': [],
  'dac-disconnect': [],
  'bt-connect': [],
  'bt-disconnect': [],
  'jack-connect': [],
  'jack-disconnect': [],
};

const lastJokeIndices: Record<JokeKey, number> = {
  'dac-connect': -1,
  'dac-disconnect': -1,
  'bt-connect': -1,
  'bt-disconnect': -1,
  'jack-connect': -1,
  'jack-disconnect': -1,
};

function refillJokeBag(length: number, lastIdx: number): number[] {
  const bag = Array.from({ length }, (_, i) => i);
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = bag[i]!;
    bag[i] = bag[j]!;
    bag[j] = tmp;
  }
  if (bag.length > 1 && bag[bag.length - 1] === lastIdx) {
    const swapIdx = Math.floor(Math.random() * (bag.length - 1));
    const tmp = bag[bag.length - 1]!;
    bag[bag.length - 1] = bag[swapIdx]!;
    bag[swapIdx] = tmp;
  }
  return bag;
}

function pickJokeFromPool(key: JokeKey): string {
  const pool = JOKE_POOLS[key];
  let bag = jokeBags[key];
  if (bag.length === 0) {
    bag = refillJokeBag(pool.length, lastJokeIndices[key]);
    jokeBags[key] = bag;
  }
  const idx = bag.pop()!;
  lastJokeIndices[key] = idx;
  return pool[idx]!;
}

/** Picks a random DAC connect or disconnect joke without repeating the immediate previous one. */
export function pickDacJoke(type: 'connect' | 'disconnect', _deviceName?: string): string {
  return pickJokeFromPool(type === 'connect' ? 'dac-connect' : 'dac-disconnect');
}

/** Picks a random Bluetooth connect or disconnect joke without repeating the immediate previous one. */
export function pickBluetoothJoke(type: 'connect' | 'disconnect', _deviceName?: string): string {
  return pickJokeFromPool(type === 'connect' ? 'bt-connect' : 'bt-disconnect');
}

/** Picks a random 3.5mm / AUX jack connect or disconnect joke without repeating the immediate previous one. */
export function pickJackJoke(type: 'connect' | 'disconnect', _deviceName?: string): string {
  return pickJokeFromPool(type === 'connect' ? 'jack-connect' : 'jack-disconnect');
}

export interface AudioOutputDeviceInfo {
  deviceId: string;
  label: string;
  isLikelyDac: boolean;
  isLikelyBluetooth: boolean;
  isLikelyAudioJack: boolean;
  connectionType: AudioDeviceKind;
  /** True when the browser redacted the device label due to missing media permission. */
  labelRedacted?: boolean;
}

const DAC_KEYWORDS = [
  // Generic & Transport
  'dac',
  'amp/dac',
  'dac/amp',
  'usb audio',
  'usb-audio',
  'usb-c audio',
  'type-c audio',
  'usb-c to 3.5',
  'uac1',
  'uac2',
  'spdif',
  's/pdif',
  'optical',
  'toslink',
  'coaxial',
  'asio',
  'wasapi',
  'hi-res',
  'hires',
  'headphone amp',
  'headphone amplifier',
  'line out',
  '24-bit',
  '32-bit',
  '192khz',
  '384khz',
  'dsd',
  'mqa',
  'r2r',
  // Dongles & Chi-Fi / Portable DACs
  'fiio',
  'ifi',
  'topping',
  'smsl',
  's.m.s.l',
  'shanling',
  'hiby',
  'moondrop',
  'truthear',
  'tanchjim',
  'tempotec',
  'hidizs',
  'xduoo',
  'cayin',
  'aune',
  'gustard',
  'singxer',
  'loxjie',
  'sabaj',
  'fosi',
  'aiyima',
  'jcally',
  'ddhifi',
  'questyle',
  'astell',
  'earmen',
  'zorloo',
  'khadas',
  'qudelix',
  'btr',
  'utws',
  'dragonfly',
  'meizu hifi',
  'apple usb-c',
  // Desktop / Audiophile DACs
  'schiit',
  'chord',
  'mojo',
  'qutest',
  'jds labs',
  'geshelli',
  'benchmark',
  'mytek',
  'rme',
  'adi-2',
  'denafrips',
  'holo audio',
  'soekris',
  'cambridge audio',
  'dacmagic',
  'arcam',
  'marantz',
  'denon',
  'rotel',
  'teac',
  'esoteric',
  'walkman',
  'meridian',
  'centrance',
  'burson',
  'audio-gd',
  'yulong',
  'pro-ject',
  'wiim',
  'audioquest',
  // Studio / Pro Audio Interfaces
  'focusrite',
  'scarlett',
  'clarett',
  'audient',
  'motu',
  'universal audio',
  'apollo',
  'presonus',
  'steinberg',
  'behringer',
  'native instruments',
  'komplete',
  'solid state logic',
  'arturia',
  'minifuse',
  'tascam',
  'apogee',
  'antelope',
  'babyface',
  'fireface',
  'm-audio',
  // DAC Chipsets
  'ab13x',
  'cx31993',
  'alc5686',
  'alc4050',
  'alc4080',
  'kt02h20',
  'cs43131',
  'cs43198',
  'cs4398',
  'es90',
  'es92',
  'sabre',
  'ak44',
  'akm',
  'pcm17',
  'pcm51',
  'burr-brown',
  'burr brown',
  'wolfson',
  'wm87',
];

const BUILTIN_INPUT_EXCLUSIONS = [
  'iphone microphone',
  'ipad microphone',
  'macbook',
  'built-in',
  'internal microphone',
  'studio display',
  'display audio',
  'continuity',
];

const BUILTIN_EXCLUSIONS = [
  'realtek(r) audio',
  'built-in',
  'internal speakers',
  'nvidia high definition',
  'amd high definition',
  'intel(r) display audio',
];

const BLUETOOTH_KEYWORDS = [
  'bluetooth',
  'airpods',
  'buds',
  'galaxy buds',
  'oneplus buds',
  'nothing ear',
  'wh-1000',
  'wf-1000',
  'wh-',
  'wf-',
  'srs-xb',
  'linkbuds',
  'bose',
  'soundlink',
  'quietcomfort',
  'qc35',
  'qc45',
  'jbl',
  'beats',
  'powerbeats',
  'boat',
  'airdopes',
  'rockerz',
  'nirvana',
  'noise ',
  'boult',
  'geonix',
  'rovio',
  'cmf',
  'nothing',
  'realme',
  'redmi',
  'xiaomi',
  'oppo',
  'enco',
  'vivo',
  'oneplus',
  'bullets',
  'pixel buds',
  'galaxy',
  'mivi',
  'zebronics',
  'zeb-',
  'ptron',
  'portronics',
  'hammer',
  'crossbeats',
  'ambrane',
  'fire-boltt',
  'sennheiser',
  'marshall',
  'skullcandy',
  'soundcore',
  'anker',
  'edifier',
  'soundpeats',
  'qcy',
  'tozo',
  'jabra',
  'hands-free',
  'hf audio',
  'ag audio',
  'hfp',
  'a2dp',
  'avrcp',
  'wireless',
  'tws',
  'earbuds',
  'neckband',
  'car audio',
  'bt-',
  'bt ',
];

function extractParenInner(label: string): string {
  const m = label.match(/\(([^()]{3,})\)\s*$/);
  return m ? m[1]!.trim() : label.trim();
}

function normalizeBtCoreName(label: string): string {
  const cleaned = label.replace(/^(Default|Communications)\s*-\s*/i, '').trim() || label;
  const inner = extractParenInner(cleaned);
  return inner
    .toLowerCase()
    .replace(/\b(?:hands-free|ag audio|hf audio|hfp|avrcp|a2dp|stereo|bluetooth)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasBluetoothTransportSignature(label: string): boolean {
  const lower = label.toLowerCase().trim();
  if (!lower) return false;
  if (BUILTIN_EXCLUSIONS.some((ex) => lower.includes(ex))) return false;
  if (/\b(?:hands-free|hf audio|ag audio|hfp|a2dp|avrcp|bluetooth)\b/i.test(lower)) return true;
  // Windows A2DP endpoints commonly end with "... Stereo)"
  if (/(?:^|[\s(])stereo(?:\)|$)/i.test(lower)) return true;
  return false;
}

function extractBluetoothSiblingNames(allDevices: ReadonlyArray<Pick<MediaDeviceInfo, 'label'>>): Set<string> {
  const names = new Set<string>();
  for (const d of allDevices) {
    const raw = d.label?.trim() ?? '';
    if (!raw || !hasBluetoothTransportSignature(raw)) continue;
    if (BUILTIN_EXCLUSIONS.some((ex) => raw.toLowerCase().includes(ex))) continue;
    const core = normalizeBtCoreName(raw);
    if (core.length >= 3) names.add(core);
  }
  return names;
}

/** Returns true when an audio output label looks like a Bluetooth headset, earbuds, or speaker. */
export function isLikelyBluetoothDevice(label: string): boolean {
  const lower = label.toLowerCase().trim();
  if (!lower) return false;
  if (BUILTIN_EXCLUSIONS.some((ex) => lower.includes(ex))) return false;
  if (BLUETOOTH_KEYWORDS.some((kw) => lower.includes(kw))) return true;
  // Windows/desktop Bluetooth A2DP suffix (e.g. "Headphones (Device Name Stereo)")
  if (/(?:^|[\s(])stereo(?:\)|$)/i.test(lower)) return true;
  return false;
}

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof (navigator as Navigator & { bluetooth?: { requestDevice?: unknown } }).bluetooth?.requestDevice === 'function';
}

/** Returns true when an audio output label looks like a 3.5mm, AUX, or wired analog headphone/line-out jack. */
export function isLikelyAudioJack(label: string): boolean {
  const lower = label.toLowerCase().trim();
  if (!lower) return false;
  if (isLikelyDacDevice(lower) || isLikelyBluetoothDevice(lower)) return false;
  if (
    lower.includes('nvidia high definition') ||
    lower.includes('amd high definition') ||
    lower.includes('intel(r) display audio') ||
    lower.includes('display audio') ||
    lower.includes('internal speaker') ||
    lower.includes('built-in speaker') ||
    lower.startsWith('speakers (')
  ) {
    return false;
  }
  if (
    /\b(?:3\.5\s*mm|aux|line[\s-]?out|analog|wired\s+headphone|wired\s+headset|earpods|headphone\s+jack|audio\s+jack)\b/i.test(
      lower,
    )
  ) {
    return true;
  }
  if (/\b(?:headphone|headphones|headset|earphone|earphones)\b/i.test(lower)) {
    return true;
  }
  return false;
}

/** Returns true when an audio output label looks like an external USB/desktop/studio DAC or hi-fi interface. */
export function isLikelyDacDevice(label: string): boolean {
  const lower = label.toLowerCase().trim();
  if (!lower) return false;
  if (DAC_KEYWORDS.some((kw) => lower.includes(kw))) return true;
  if (BUILTIN_EXCLUSIONS.some((ex) => lower.includes(ex))) return false;
  // Generic USB / External headphones, headsets, speakers, or dongle adapters
  if (
    lower.includes('usb') &&
    (lower.includes('headphone') ||
      lower.includes('headset') ||
      lower.includes('speaker') ||
      lower.includes('earphone') ||
      lower.includes('adapter') ||
      lower.includes('audio') ||
      lower.includes('dongle'))
  ) {
    return true;
  }
  return false;
}

export function isSinkSelectionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const proto = typeof HTMLMediaElement !== 'undefined' ? (HTMLMediaElement.prototype as { setSinkId?: unknown }) : null;
  const ctxProto = typeof AudioContext !== 'undefined' ? (AudioContext.prototype as { setSinkId?: unknown }) : null;
  return Boolean(proto?.setSinkId || ctxProto?.setSinkId);
}

export function isOsOutputPickerSupported(): boolean {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices) return false;
  return typeof (navigator.mediaDevices as { selectAudioOutput?: unknown }).selectAudioOutput === 'function';
}

export function isWebUsbSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  return typeof (navigator as Navigator & { usb?: { getDevices?: unknown } }).usb?.getDevices === 'function';
}

interface UsbDeviceLike {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  configurations?: Array<{
    interfaces?: Array<{
      alternates?: Array<{ interfaceClass?: number }>;
    }>;
  }>;
}

/** Well-known USB DAC / Audio Interface Vendor IDs (works on Android Chrome & Desktop WebUSB). */
const USB_DAC_VENDOR_IDS = new Set<number>([
  0x05ac, // Apple USB-C / Lightning Audio
  0x0572, // Conexant / Synaptics / AB13X USB-C DAC
  0x2972, // FiiO
  0x20b1, // XMOS (iFi, Topping, SMSL, Focusrite, Chord)
  0x152a, // Thesycon (Topping, SMSL, Gustard, Singxer)
  0x262a, // Savitech (Shanling, Hidizs, TempoTec)
  0x2fc6, // Comtrue USB Audio
  0x2a70, // ESS Sabre USB
  0x0bda, // Realtek ALC4050/ALC4080/ALC5686 USB-C
  0x0d8c, // C-Media USB Audio
  0x1235, // Focusrite Scarlett
  0x0763, // M-Audio
  0x1397, // Behringer
  0x0499, // Yamaha / Steinberg
  0x16d0, // MCS / Open-source DACs
]);

export function isWebUsbAudioDevice(dev: UsbDeviceLike): boolean {
  if (USB_DAC_VENDOR_IDS.has(dev.vendorId)) return true;
  const hasAudioClass = dev.configurations?.some((cfg) =>
    cfg.interfaces?.some((iface) => iface.alternates?.some((alt) => alt.interfaceClass === 1)),
  );
  if (hasAudioClass) return true;
  const combined = `${dev.manufacturerName ?? ''} ${dev.productName ?? ''}`.trim();
  return isLikelyDacDevice(combined);
}

function formatUsbDeviceLabel(dev: UsbDeviceLike): string {
  const parts = [dev.manufacturerName?.trim(), dev.productName?.trim()].filter(Boolean);
  return parts.join(' ') || 'USB Audio DAC';
}

let registeredElements: HTMLAudioElement[] = [];
let getContextFn: (() => AudioContext | null) | null = null;
let deviceListenerAttached = false;

export function registerDacTargets(
  elements: HTMLAudioElement[],
  contextGetter: () => AudioContext | null,
): void {
  registeredElements = elements;
  getContextFn = contextGetter;
  attachDeviceChangeListener();
  void applyCurrentSinkRouting();
}

export async function applySinkToTargets(
  sinkId: string,
  elements: HTMLAudioElement[],
  ctx: AudioContext | null,
): Promise<{ applied: boolean; error: string | null }> {
  const targetId = sinkId === 'default' ? '' : sinkId;
  let anyApplied = false;
  let realError: string | null = null;

  // 1. Route AudioContext first (all decks feed into AudioContext via MediaElementAudioSourceNode)
  if (ctx) {
    const sinkCtx = ctx as AudioContext & { setSinkId?: (id: string) => Promise<void> };
    if (typeof sinkCtx.setSinkId === 'function') {
      try {
        await sinkCtx.setSinkId(targetId);
        anyApplied = true;
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        // AbortError often happens when AudioContext is suspended/idle before first play; don't surface as fatal
        if (name !== 'AbortError') {
          realError = err instanceof Error ? err.message : String(err);
        }
        if (targetId && name !== 'AbortError') {
          try {
            await sinkCtx.setSinkId('');
          } catch {
            // ignore
          }
        }
      }
    }
  }

  // 2. Also route active HTMLAudioElements (skip idle/unloaded elements which throw AbortError in Chromium)
  for (const el of elements) {
    const mediaEl = el as HTMLMediaElement & { setSinkId?: (id: string) => Promise<void> };
    if (typeof mediaEl.setSinkId !== 'function') continue;
    if (!el.currentSrc && !el.src && el.readyState === 0) continue;
    try {
      await mediaEl.setSinkId(targetId);
      anyApplied = true;
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (!anyApplied && name !== 'AbortError') {
        realError = err instanceof Error ? err.message : String(err);
      }
    }
  }

  return { applied: anyApplied, error: anyApplied ? null : realError };
}

let lastAppliedSinkId: string | null = null;

export async function applyCurrentSinkRouting(): Promise<void> {
  const state = useDacAudio.getState();
  if (!state.sinkSupported) {
    useDacAudio.setState({ routingStatus: 'unsupported', routingError: null });
    return;
  }
  // Avoid calling setSinkId('') on active audio elements/AudioContext when already on System Default
  if (state.sinkId === 'default' && (!lastAppliedSinkId || lastAppliedSinkId === 'default')) {
    lastAppliedSinkId = 'default';
    useDacAudio.setState({ routingStatus: 'default', routingError: null });
    return;
  }
  const ctx = getContextFn?.() ?? null;
  if (registeredElements.length === 0 && !ctx) {
    useDacAudio.setState({
      routingStatus: state.sinkId === 'default' ? 'default' : 'routed',
      routingError: null,
    });
    return;
  }
  const { applied, error } = await applySinkToTargets(state.sinkId, registeredElements, ctx);
  if (error && state.sinkId !== 'default') {
    useDacAudio.setState({ routingStatus: 'error', routingError: error });
  } else {
    lastAppliedSinkId = state.sinkId;
    useDacAudio.setState({
      routingStatus: state.sinkId === 'default' ? 'default' : applied ? 'routed' : 'default',
      routingError: null,
    });
  }
}

export interface AudioToastDetails {
  label: string;
  detail: string;
  kind?: AudioDeviceKind;
  batteryPct?: number | null;
  sampleRateHz?: number | null;
  profile?: string | null;
  manufacturer?: string | null;
}

interface DacAudioState {
  sinkId: string;
  dacDirectMode: boolean;
  lockUnityVolume: boolean;
  autoSwitchToDac: boolean;
  bluetoothControlsEnabled: boolean;
  preferredSampleRate: DacSampleRate;
  devices: AudioOutputDeviceInfo[];
  activeSampleRateHz: number | null;
  activeDeviceLabel: string;
  usbHardwareLabel: string | null;
  bluetoothHardwareLabel: string | null;
  bluetoothBatteryPct: number | null;
  dacConnectedToast: AudioToastDetails | null;
  sinkSupported: boolean;
  osPickerSupported: boolean;
  webUsbSupported: boolean;
  webBluetoothSupported: boolean;
  labelsRedacted: boolean;
  routingStatus: DacRoutingStatus;
  routingError: string | null;
  setOutputDevice: (deviceId: string) => Promise<void>;
  selectViaOsPicker: () => Promise<boolean>;
  pairUsbDac: () => Promise<string | null>;
  pairBluetoothDevice: () => Promise<string | null>;
  dismissDacToast: () => void;
  setDacDirectMode: (enabled: boolean) => void;
  setLockUnityVolume: (enabled: boolean) => void;
  setAutoSwitchToDac: (enabled: boolean) => void;
  setBluetoothControlsEnabled: (enabled: boolean) => void;
  setPreferredSampleRate: (rate: DacSampleRate) => void;
  setActiveSampleRateHz: (hz: number | null) => void;
  refreshDevices: (requestLabelsIfHidden?: boolean, fromHotplug?: boolean) => Promise<AudioOutputDeviceInfo[]>;
}

let bootToastShown = false;
let lastKnownInputIds: Set<string> | null = null;
let lastKnownInputSignatures: Set<string> | null = null;
let lastDefaultOutputGroupId: string | null = null;
let lastCtxSampleRate: number | null = null;
let lastCtxOutputLatency: number | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let manualToastGuard: { kind: AudioDeviceKind; at: number } | null = null;
let startupSplashActive = false;
let splashFallbackTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSplashToast: {
  label: string;
  detail: string;
  kind: AudioDeviceKind;
  extra?: Partial<Omit<AudioToastDetails, 'label' | 'detail' | 'kind'>>;
} | null = null;
let pendingGestureChimeTimer: ReturnType<typeof setTimeout> | null = null;
let pendingGestureChimeCleanup: (() => void) | null = null;

function markManualToast(kind: AudioDeviceKind): void {
  manualToastGuard = { kind, at: Date.now() };
}

function consumeManualToast(kind: AudioDeviceKind): boolean {
  if (!manualToastGuard) return false;
  const fresh = Date.now() - manualToastGuard.at < 2000;
  if (fresh && manualToastGuard.kind === kind) {
    manualToastGuard = null;
    return true;
  }
  if (!fresh) manualToastGuard = null;
  return false;
}

/** Coordinates StartupScreen visibility so boot DAC/Bluetooth popups wait until the splash finishes. */
export function setStartupSplashActive(active: boolean): void {
  startupSplashActive = active;
  if (splashFallbackTimer) {
    clearTimeout(splashFallbackTimer);
    splashFallbackTimer = null;
  }
  if (active) {
    // Safety cap in case StartupScreen unmounts early without flipping active=false
    splashFallbackTimer = setTimeout(() => {
      splashFallbackTimer = null;
      if (startupSplashActive) setStartupSplashActive(false);
    }, 3800);
    return;
  }
  if (pendingSplashToast) {
    const queued = pendingSplashToast;
    pendingSplashToast = null;
    showDacConnectedToast(queued.label, queued.detail, queued.kind, queued.extra);
  }
}

function clearPendingGestureChime(): void {
  if (pendingGestureChimeTimer) {
    clearTimeout(pendingGestureChimeTimer);
    pendingGestureChimeTimer = null;
  }
  if (pendingGestureChimeCleanup) {
    pendingGestureChimeCleanup();
    pendingGestureChimeCleanup = null;
  }
}

function queueGestureChimeFallback(kind: AudioDeviceKind): void {
  if (typeof window === 'undefined') return;
  clearPendingGestureChime();
  const trigger = () => {
    clearPendingGestureChime();
    if (useDacAudio.getState().dacConnectedToast) {
      playAudioDeviceChime(kind, false);
    }
  };
  window.addEventListener('pointerdown', trigger, { passive: true });
  window.addEventListener('keydown', trigger, { passive: true });
  pendingGestureChimeCleanup = () => {
    window.removeEventListener('pointerdown', trigger);
    window.removeEventListener('keydown', trigger);
  };
  pendingGestureChimeTimer = setTimeout(() => {
    clearPendingGestureChime();
  }, 5500);
}

interface ChimeNote {
  freq: number;
  delay: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
}

const DEVICE_CHIMES: Partial<Record<AudioDeviceKind, readonly ChimeNote[]>> = {
  dac: [
    { freq: 523.25, delay: 0, dur: 0.18, type: 'sine', gain: 0.2 }, // C5
    { freq: 659.25, delay: 0.075, dur: 0.2, type: 'sine', gain: 0.2 }, // E5
    { freq: 783.99, delay: 0.15, dur: 0.24, type: 'sine', gain: 0.22 }, // G5
    { freq: 1046.5, delay: 0.225, dur: 0.36, type: 'triangle', gain: 0.16 }, // C6 sparkle
  ],
  'dac-disconnected': [
    { freq: 659.25, delay: 0, dur: 0.16, type: 'triangle', gain: 0.18 }, // E5
    { freq: 523.25, delay: 0.085, dur: 0.18, type: 'sine', gain: 0.2 }, // C5
    { freq: 392.0, delay: 0.17, dur: 0.28, type: 'sine', gain: 0.22 }, // G4
  ],
  bluetooth: [
    { freq: 659.25, delay: 0, dur: 0.18, type: 'sine', gain: 0.2 }, // E5
    { freq: 830.61, delay: 0.08, dur: 0.2, type: 'sine', gain: 0.2 }, // G#5
    { freq: 987.77, delay: 0.16, dur: 0.32, type: 'sine', gain: 0.22 }, // B5
  ],
  'bluetooth-disconnected': [
    { freq: 783.99, delay: 0, dur: 0.16, type: 'sine', gain: 0.2 }, // G5
    { freq: 587.33, delay: 0.09, dur: 0.2, type: 'sine', gain: 0.2 }, // D5
    { freq: 440.0, delay: 0.18, dur: 0.28, type: 'triangle', gain: 0.17 }, // A4
  ],
  jack: [
    { freq: 587.33, delay: 0, dur: 0.16, type: 'sine', gain: 0.18 }, // D5
    { freq: 739.99, delay: 0.08, dur: 0.2, type: 'sine', gain: 0.19 }, // F#5
    { freq: 880.0, delay: 0.16, dur: 0.28, type: 'sine', gain: 0.2 }, // A5
  ],
  'jack-disconnected': [
    { freq: 739.99, delay: 0, dur: 0.16, type: 'triangle', gain: 0.16 }, // F#5
    { freq: 587.33, delay: 0.085, dur: 0.22, type: 'sine', gain: 0.18 }, // D5
  ],
};

function scheduleChimeNotes(ctx: AudioContext, notes: readonly ChimeNote[]): void {
  const now = ctx.currentTime;
  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = n.type ?? 'sine';
    osc.frequency.setValueAtTime(n.freq, now + n.delay);
    gain.gain.setValueAtTime(0.0001, now + n.delay);
    gain.gain.exponentialRampToValueAtTime(n.gain ?? 0.2, now + n.delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.delay);
    osc.stop(now + n.delay + n.dur + 0.02);
  }
}

/** Plays a soft musical connect/disconnect chime matched to DAC or Bluetooth transitions. */
export function playAudioDeviceChime(kind: AudioDeviceKind, queueOnAutoplayBlock = true): void {
  const notes = DEVICE_CHIMES[kind];
  if (!notes || typeof window === 'undefined') return;

  const sharedCtx = getContextFn?.() ?? null;
  if (sharedCtx && sharedCtx.state === 'running') {
    clearPendingGestureChime();
    scheduleChimeNotes(sharedCtx, notes);
    return;
  }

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
            clearPendingGestureChime();
            scheduleChimeNotes(ctx, notes);
            setTimeout(() => void ctx.close?.().catch(() => {}), 900);
          } else {
            void ctx.close?.().catch(() => {});
            if (queueOnAutoplayBlock) queueGestureChimeFallback(kind);
          }
        })
        .catch(() => {
          void ctx.close?.().catch(() => {});
          if (queueOnAutoplayBlock) queueGestureChimeFallback(kind);
        });
      return;
    }
    clearPendingGestureChime();
    scheduleChimeNotes(ctx, notes);
    setTimeout(() => {
      void ctx.close?.().catch(() => {});
    }, 900);
  } catch {
    if (queueOnAutoplayBlock) queueGestureChimeFallback(kind);
  }
}

function showDacConnectedToast(
  label: string,
  detail: string,
  kind: AudioDeviceKind = 'dac',
  extra?: Partial<Omit<AudioToastDetails, 'label' | 'detail' | 'kind'>>,
) {
  if (startupSplashActive) {
    pendingSplashToast = { label, detail, kind, extra };
    return;
  }
  if (toastTimer) clearTimeout(toastTimer);
  playAudioDeviceChime(kind);
  const state = useDacAudio.getState();
  useDacAudio.setState({
    dacConnectedToast: {
      label,
      detail,
      kind,
      sampleRateHz: extra?.sampleRateHz ?? state.activeSampleRateHz ?? 48000,
      batteryPct: extra?.batteryPct ?? (kind === 'bluetooth' ? state.bluetoothBatteryPct : null),
      profile: extra?.profile ?? (kind === 'bluetooth' ? 'A2DP • AVRCP' : null),
      manufacturer: extra?.manufacturer ?? null,
    },
  });
  toastTimer = setTimeout(() => {
    useDacAudio.setState({ dacConnectedToast: null });
    toastTimer = null;
  }, 5500);
}

export const isAuxiliaryBtEndpoint = (d: Pick<AudioOutputDeviceInfo, 'deviceId' | 'label'>) =>
  d.deviceId === 'communications' || /\b(?:hands-free|hf audio|ag audio|hfp)\b/i.test(d.label);

/** Picks the best matching active or primary Bluetooth device for display in Settings. */
export function pickPreferredBluetoothDevice(
  devices: AudioOutputDeviceInfo[],
  sinkId?: string,
): AudioOutputDeviceInfo | undefined {
  const btDevices = devices.filter((d) => d.isLikelyBluetooth);
  if (btDevices.length === 0) return undefined;
  if (sinkId && sinkId !== 'default') {
    const selected = btDevices.find((d) => d.deviceId === sinkId);
    if (selected) return selected;
  }
  const defaultBt = btDevices.find((d) => d.deviceId === 'default');
  if (defaultBt && !isAuxiliaryBtEndpoint(defaultBt)) return defaultBt;
  return (
    btDevices.find((d) => d.deviceId !== 'default' && !isAuxiliaryBtEndpoint(d)) ??
    defaultBt ??
    btDevices.find((d) => d.deviceId !== 'communications') ??
    btDevices[0]
  );
}

function findHotplugChange(
  outputs: AudioOutputDeviceInfo[],
  prevDevices: AudioOutputDeviceInfo[],
  match: (d: AudioOutputDeviceInfo) => boolean,
  bootShown: boolean,
): { connected?: AudioOutputDeviceInfo; disconnected?: AudioOutputDeviceInfo } {
  const prevDeviceIds = new Set(prevDevices.map((d) => d.deviceId));
  const prevDefaultDev = prevDevices.find((d) => d.deviceId === 'default');
  const defaultDev = outputs.find((d) => d.deviceId === 'default');
  const prevDefaultMatched = Boolean(prevDefaultDev && match(prevDefaultDev));
  const prevHadPrimaryMatch = prevDevices.some((d) => match(d) && !isAuxiliaryBtEndpoint(d));
  const defaultCore = defaultDev && match(defaultDev) ? normalizeBtCoreName(defaultDev.label) : '';

  const newMatches = outputs.filter((d) => {
    if (!match(d) || d.deviceId === 'communications') return false;
    if (prevHadPrimaryMatch && isAuxiliaryBtEndpoint(d)) return false;
    // Do not fire connect toast solely for an idle background HFP/HF-Audio endpoint unless it is default
    if (
      !prevHadPrimaryMatch &&
      isAuxiliaryBtEndpoint(d) &&
      d.deviceId !== 'default' &&
      !(defaultCore && normalizeBtCoreName(d.label) === defaultCore)
    ) {
      return false;
    }
    return d.deviceId === 'default'
      ? !prevDefaultMatched || !bootShown
      : !prevDeviceIds.has(d.deviceId) || !bootShown;
  });
  const connected =
    newMatches.find((d) => d.deviceId !== 'default' && !isAuxiliaryBtEndpoint(d)) ??
    newMatches.find((d) => d.deviceId !== 'default') ??
    newMatches[0];

  const currentIds = new Set(outputs.filter(match).map((d) => d.deviceId));
  const currentNames = new Set(
    outputs.filter(match).map((d) => cleanAudioDeviceLabel(d.label).toLowerCase()),
  );
  const anyStillMatched = outputs.some(match);

  const disconnected =
    prevDevices.find(
      (d) =>
        match(d) &&
        d.deviceId !== 'default' &&
        !isAuxiliaryBtEndpoint(d) &&
        !currentIds.has(d.deviceId) &&
        !currentNames.has(cleanAudioDeviceLabel(d.label).toLowerCase()),
    ) ??
    (prevDefaultDev &&
    match(prevDefaultDev) &&
    !isAuxiliaryBtEndpoint(prevDefaultDev) &&
    (!defaultDev || !match(defaultDev)) &&
    !currentNames.has(cleanAudioDeviceLabel(prevDefaultDev.label).toLowerCase())
      ? prevDefaultDev
      : !anyStillMatched && prevDefaultDev && match(prevDefaultDev)
        ? prevDefaultDev
        : !anyStillMatched
          ? prevDevices.find((d) => match(d) && d.deviceId !== 'communications')
          : undefined);

  return { connected, disconnected };
}

export function cleanAudioDeviceLabel(label: string): string {
  return label.replace(/^(Default|Communications)\s*-\s*/i, '').trim() || label;
}

export function inferBluetoothProfile(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('hands-free') || lower.includes('hfp')) return 'Hands-Free (HFP)';
  if (lower.includes('headset')) return 'Headset • AVRCP';
  return 'Stereo A2DP • AVRCP';
}

export const useDacAudio = create<DacAudioState>()(
  persist(
    (set, get) => ({
      sinkId: 'default',
      dacDirectMode: false,
      lockUnityVolume: false,
      autoSwitchToDac: true,
      bluetoothControlsEnabled: true,
      preferredSampleRate: 'native',
      devices: [],
      activeSampleRateHz: null,
      activeDeviceLabel: 'System Default',
      usbHardwareLabel: null,
      bluetoothHardwareLabel: null,
      bluetoothBatteryPct: null,
      dacConnectedToast: null,
      sinkSupported: isSinkSelectionSupported(),
      osPickerSupported: isOsOutputPickerSupported(),
      webUsbSupported: isWebUsbSupported(),
      webBluetoothSupported: isWebBluetoothSupported(),
      labelsRedacted: false,
      routingStatus: isSinkSelectionSupported() ? 'default' : 'unsupported',
      routingError: null,

      dismissDacToast() {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
        set({ dacConnectedToast: null });
      },

      async pairUsbDac() {
        const navUsb = (navigator as Navigator & {
          usb?: { requestDevice: (opts: { filters: Array<{ classCode?: number }> }) => Promise<UsbDeviceLike> };
        }).usb;
        if (!navUsb?.requestDevice) return null;
        try {
          const dev = await navUsb.requestDevice({ filters: [{ classCode: 1 }] });
          const label = formatUsbDeviceLabel(dev);
          set({ usbHardwareLabel: label });
          bootToastShown = true;
          markManualToast('dac');
          showDacConnectedToast(label, pickDacJoke('connect'), 'dac');
          await get().refreshDevices(false, true);
          return label;
        } catch {
          return null;
        }
      },

      async setOutputDevice(deviceId) {
        const list = get().devices;
        const found = list.find((d) => d.deviceId === deviceId);
        const label =
          deviceId === 'default' ? 'System Default' : (found?.label || 'External Audio Device');
        set({ sinkId: deviceId, activeDeviceLabel: label, routingError: null });
        await applyCurrentSinkRouting();
      },

      async selectViaOsPicker() {
        const mediaDevices = navigator.mediaDevices as MediaDevices & {
          selectAudioOutput?: () => Promise<MediaDeviceInfo>;
        };
        if (typeof mediaDevices?.selectAudioOutput !== 'function') return false;
        try {
          const picked = await mediaDevices.selectAudioOutput();
          if (!picked?.deviceId) return false;
          const label = picked.label?.trim() || 'Selected DAC Output';
          const isDac = isLikelyDacDevice(label);
          const isBt = !isDac && isLikelyBluetoothDevice(label);
          const isJack = !isDac && !isBt && isLikelyAudioJack(label);
          const info: AudioOutputDeviceInfo = {
            deviceId: picked.deviceId,
            label,
            isLikelyDac: isDac,
            isLikelyBluetooth: isBt,
            isLikelyAudioJack: isJack,
            connectionType: isDac ? 'dac' : isBt ? 'bluetooth' : isJack ? 'jack' : 'system',
          };
          const existing = get().devices.filter((d) => d.deviceId !== info.deviceId);
          set({
            devices: [info, ...existing],
            sinkId: info.deviceId,
            activeDeviceLabel: info.label,
            labelsRedacted: false,
            routingError: null,
          });
          if (info.isLikelyDac) {
            bootToastShown = true;
            markManualToast('dac');
            showDacConnectedToast(cleanAudioDeviceLabel(label), pickDacJoke('connect'), 'dac');
          } else if (info.isLikelyBluetooth) {
            bootToastShown = true;
            markManualToast('bluetooth');
            showDacConnectedToast(cleanAudioDeviceLabel(label), pickBluetoothJoke('connect'), 'bluetooth', {
              profile: inferBluetoothProfile(label),
            });
          }
          await applyCurrentSinkRouting();
          return true;
        } catch {
          return false;
        }
      },

      async pairBluetoothDevice() {
        interface BtGattChar {
          readValue: () => Promise<DataView>;
        }
        interface BtGattService {
          getCharacteristic: (uuid: string) => Promise<BtGattChar>;
        }
        interface BtDeviceLike {
          name?: string;
          gatt?: {
            connect: () => Promise<{
              getPrimaryService: (uuid: string) => Promise<BtGattService>;
              disconnect?: () => void;
            }>;
          };
        }
        const navBt = (navigator as Navigator & {
          bluetooth?: {
            requestDevice: (opts: {
              acceptAllDevices: boolean;
              optionalServices?: string[];
            }) => Promise<BtDeviceLike>;
          };
        }).bluetooth;
        if (!navBt?.requestDevice) return null;
        try {
          const dev = await navBt.requestDevice({
            acceptAllDevices: true,
            optionalServices: ['battery_service', 'device_information'],
          });
          const label = dev.name?.trim() || 'Bluetooth Audio Device';
          let batteryPct: number | null = null;
          let manufacturer: string | null = null;

          if (dev.gatt) {
            try {
              const server = await Promise.race([
                dev.gatt.connect(),
                new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 2500)),
              ]);
              try {
                const batSvc = await server.getPrimaryService('battery_service');
                const batChar = await batSvc.getCharacteristic('battery_level');
                const dv = await batChar.readValue();
                const val = dv.getUint8(0);
                if (val >= 0 && val <= 100) batteryPct = val;
              } catch {
                // Device doesn't expose BLE Battery Service
              }
              try {
                const infoSvc = await server.getPrimaryService('device_information');
                const mfgChar = await infoSvc.getCharacteristic('manufacturer_name_string');
                const dv = await mfgChar.readValue();
                const decoded = new TextDecoder().decode(dv.buffer).replace(/\0/g, '').trim();
                if (decoded) manufacturer = decoded;
              } catch {
                // Device doesn't expose Device Information Service
              }
              server.disconnect?.();
            } catch {
              // GATT connect optional; continue with device name
            }
          }

          set({ bluetoothHardwareLabel: label, bluetoothBatteryPct: batteryPct });
          bootToastShown = true;
          markManualToast('bluetooth');
          showDacConnectedToast(label, pickBluetoothJoke('connect'), 'bluetooth', {
            batteryPct,
            manufacturer,
            profile: inferBluetoothProfile(label),
          });
          await get().refreshDevices(false, true);
          return label;
        } catch {
          return null;
        }
      },

      setDacDirectMode(dacDirectMode) {
        set({ dacDirectMode });
      },

      setLockUnityVolume(lockUnityVolume) {
        set({ lockUnityVolume });
      },

      setAutoSwitchToDac(autoSwitchToDac) {
        set({ autoSwitchToDac });
      },

      setBluetoothControlsEnabled(bluetoothControlsEnabled) {
        set({ bluetoothControlsEnabled });
      },

      setPreferredSampleRate(preferredSampleRate) {
        set({ preferredSampleRate });
      },

      setActiveSampleRateHz(activeSampleRateHz) {
        if (get().activeSampleRateHz !== activeSampleRateHz) {
          set({ activeSampleRateHz });
        }
      },

      async refreshDevices(requestLabelsIfHidden = false, fromHotplug = false) {
        const supported = isSinkSelectionSupported();
        const osPickerSupported = isOsOutputPickerSupported();
        const webUsbSupported = isWebUsbSupported();

        // Check already-paired WebUSB audio devices (works on Android Chrome & Desktop)
        let usbLabel: string | null = get().usbHardwareLabel;
        if (webUsbSupported) {
          try {
            const navUsb = (navigator as Navigator & { usb?: { getDevices: () => Promise<UsbDeviceLike[]> } }).usb;
            const usbDevs = (await navUsb?.getDevices()) ?? [];
            const audioUsb = usbDevs.find(isWebUsbAudioDevice);
            usbLabel = audioUsb ? formatUsbDeviceLabel(audioUsb) : null;
          } catch {
            // ignore WebUSB read error
          }
        }

        if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
          set({ sinkSupported: supported, osPickerSupported, webUsbSupported, usbHardwareLabel: usbLabel, devices: [] });
          return [];
        }
        try {
          const prevDevices = get().devices;
          const prevUsbLabel = get().usbHardwareLabel;
          if (!fromHotplug && prevDevices.length === 0) {
            lastKnownInputIds = null;
            lastKnownInputSignatures = null;
            lastDefaultOutputGroupId = null;
          }
          let all = await navigator.mediaDevices.enumerateDevices();
          let rawOutputs = all.filter((d) => d.kind === 'audiooutput');
          let rawInputs = all.filter((d) => d.kind === 'audioinput');
          let hasHiddenLabels =
            rawOutputs.length > 0
              ? rawOutputs.every((d) => !d.label?.trim())
              : rawInputs.length === 0 || rawInputs.every((d) => !d.label?.trim());

          // Unlock output labels automatically if audio permission is already granted,
          // or when the user explicitly clicks Detect/Scan Devices (or first gesture).
          // Note: when requestLabelsIfHidden is true, call getUserMedia immediately without
          // awaiting permissions.query first so Safari preserves the user-activation token.
          let shouldRequestLabels = requestLabelsIfHidden;
          if (!shouldRequestLabels && hasHiddenLabels && navigator.permissions?.query) {
            try {
              const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
              if (perm.state === 'granted') shouldRequestLabels = true;
            } catch {
              // Safari/Firefox may not support querying 'microphone' permission
            }
          }
          if (shouldRequestLabels && hasHiddenLabels && navigator.mediaDevices.getUserMedia) {
            try {
              const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              stream.getTracks().forEach((t) => t.stop());
              all = await navigator.mediaDevices.enumerateDevices();
              rawOutputs = all.filter((d) => d.kind === 'audiooutput');
              rawInputs = all.filter((d) => d.kind === 'audioinput');
              hasHiddenLabels =
                rawOutputs.length > 0
                  ? rawOutputs.every((d) => !d.label?.trim())
                  : rawInputs.length === 0 || rawInputs.every((d) => !d.label?.trim());
            } catch {
              // Permission denied; proceed with available device IDs
            }
          }

          // Cross-match sibling Bluetooth endpoints (e.g. "Headset (Geonix Rovio R16 Hands-Free)"
          // paired with "Headphones (Geonix Rovio R16)") so Stereo outputs never fall back to 'system'.
          const btSiblingNames = extractBluetoothSiblingNames(all);

          // On iOS / iPadOS / macOS Safari where `audiooutput` is empty (`[]`), fall back to inspecting
          // non-built-in `audioinput` devices so AirPods, generic Bluetooth headsets, and USB-C DACs auto-detect.
          const effectiveDevices =
            rawOutputs.length > 0
              ? rawOutputs
              : rawInputs.filter((d) => {
                  const raw = d.label?.trim() ?? '';
                  if (!raw) return false;
                  const lower = raw.toLowerCase();
                  if (BUILTIN_INPUT_EXCLUSIONS.some((ex) => lower.includes(ex))) return false;
                  return true;
                });

          const outputs: AudioOutputDeviceInfo[] = effectiveDevices.map((d, idx) => {
            const rawLabel = d.label?.trim() ?? '';
            const label =
              rawLabel || (d.deviceId === 'default' ? 'System Default' : `Audio Output ${idx + 1}`);
            const dac = isLikelyDacDevice(rawLabel);
            const excluded = BUILTIN_EXCLUSIONS.some((ex) => rawLabel.toLowerCase().includes(ex));
            const bt =
              !dac &&
              (isLikelyBluetoothDevice(rawLabel) ||
                (!excluded && btSiblingNames.size > 0 && btSiblingNames.has(normalizeBtCoreName(rawLabel))) ||
                (rawOutputs.length === 0 && !excluded && /\b(headset|earphone|earbud|bluetooth|wireless)\b/i.test(rawLabel)));
            const jack = !dac && !bt && isLikelyAudioJack(rawLabel);
            return {
              deviceId: d.deviceId || (idx === 0 ? 'default' : `out-${idx}`),
              label,
              isLikelyDac: dac,
              isLikelyBluetooth: bt,
              isLikelyAudioJack: jack,
              connectionType: dac ? 'dac' : bt ? 'bluetooth' : jack ? 'jack' : 'system',
              labelRedacted: !rawLabel && (d.deviceId !== 'default' || hasHiddenLabels),
            };
          });

          const prevSink = get().sinkId;
          const activeMatch = outputs.find((d) => d.deviceId === prevSink);
          const defaultDev = outputs.find((d) => d.deviceId === 'default');
          let nextSink = activeMatch ? prevSink : 'default';
          let nextLabel = cleanAudioDeviceLabel(
            activeMatch?.label ?? defaultDev?.label ?? usbLabel ?? 'System Default',
          );

          // Auto-switch when a physical (non-default, non-communications) USB DAC or Bluetooth Stereo
          // device is newly connected, or when currently on built-in System Default and one is available.
          if (get().autoSwitchToDac) {
            const isPhysicalExternal = (d: AudioOutputDeviceInfo) =>
              d.deviceId !== 'default' &&
              d.deviceId !== 'communications' &&
              !/\b(?:hands-free|ag audio|hf audio|hfp)\b/i.test(d.label);

            const newlyPluggedDac = fromHotplug
              ? outputs.find(
                  (d) => isPhysicalExternal(d) && d.isLikelyDac && !prevDevices.some((p) => p.deviceId === d.deviceId),
                )
              : undefined;
            const newlyPluggedBt = fromHotplug
              ? outputs.find(
                  (d) =>
                    isPhysicalExternal(d) && d.isLikelyBluetooth && !prevDevices.some((p) => p.deviceId === d.deviceId),
                )
              : undefined;
            const newlyPluggedJack = fromHotplug
              ? outputs.find(
                  (d) => isPhysicalExternal(d) && d.isLikelyAudioJack && !prevDevices.some((p) => p.deviceId === d.deviceId),
                )
              : undefined;
            const fallbackDac =
              prevSink === 'default' && !defaultDev?.isLikelyDac
                ? outputs.find((d) => isPhysicalExternal(d) && d.isLikelyDac)
                : undefined;
            const fallbackBt =
              prevSink === 'default' && !defaultDev?.isLikelyDac && !defaultDev?.isLikelyBluetooth
                ? outputs.find((d) => isPhysicalExternal(d) && d.isLikelyBluetooth)
                : undefined;
            const fallbackJack =
              prevSink === 'default' &&
              !defaultDev?.isLikelyDac &&
              !defaultDev?.isLikelyBluetooth &&
              !defaultDev?.isLikelyAudioJack
                ? outputs.find((d) => isPhysicalExternal(d) && d.isLikelyAudioJack)
                : undefined;

            const targetExternal =
              newlyPluggedDac ?? newlyPluggedBt ?? newlyPluggedJack ?? fallbackDac ?? fallbackBt ?? fallbackJack;
            if (targetExternal) {
              nextSink = targetExternal.deviceId;
              nextLabel = cleanAudioDeviceLabel(targetExternal.label);
            } else if (fromHotplug && hasHiddenLabels) {
              // When browser hides device labels (no mic permission yet), still auto-route
              // to a newly connected physical output deviceId on Desktop / Android.
              const newlyPluggedRedacted = outputs.find(
                (d) => isPhysicalExternal(d) && !prevDevices.some((p) => p.deviceId === d.deviceId),
              );
              if (newlyPluggedRedacted) {
                nextSink = newlyPluggedRedacted.deviceId;
                nextLabel = 'External Audio Device';
              }
            }
          }

          set({
            sinkSupported: supported,
            osPickerSupported,
            webUsbSupported,
            usbHardwareLabel: usbLabel,
            devices: outputs,
            sinkId: nextSink,
            activeDeviceLabel: nextLabel,
            labelsRedacted: hasHiddenLabels,
          });

          if (nextSink !== prevSink) {
            await applyCurrentSinkRouting();
          }

          if (fromHotplug || !bootToastShown) {
            const dacChange = findHotplugChange(outputs, prevDevices, (d) => d.isLikelyDac, bootToastShown);
            const btChange = findHotplugChange(outputs, prevDevices, (d) => d.isLikelyBluetooth, bootToastShown);
            const jackChange = findHotplugChange(outputs, prevDevices, (d) => d.isLikelyAudioJack, bootToastShown);
            const showHotplugToast = (
              label: string,
              detail: string,
              kind: AudioDeviceKind,
              extra?: Partial<Omit<AudioToastDetails, 'label' | 'detail' | 'kind'>>,
            ) => {
              if (!consumeManualToast(kind)) {
                showDacConnectedToast(label, detail, kind, extra);
              }
            };

            if (dacChange.connected) {
              bootToastShown = true;
              const cleanDacName = cleanAudioDeviceLabel(dacChange.connected.label);
              showHotplugToast(cleanDacName, pickDacJoke('connect', cleanDacName), 'dac');
            } else if (fromHotplug && dacChange.disconnected) {
              const cleanDacName = cleanAudioDeviceLabel(dacChange.disconnected.label);
              showHotplugToast(cleanDacName, pickDacJoke('disconnect', cleanDacName), 'dac-disconnected');
            } else if (fromHotplug && prevUsbLabel && !usbLabel) {
              const cleanDacName = cleanAudioDeviceLabel(prevUsbLabel);
              showHotplugToast(cleanDacName, pickDacJoke('disconnect', cleanDacName), 'dac-disconnected');
            } else if (btChange.connected) {
              bootToastShown = true;
              const cleanBtName = cleanAudioDeviceLabel(btChange.connected.label);
              showHotplugToast(cleanBtName, pickBluetoothJoke('connect', cleanBtName), 'bluetooth', {
                profile: inferBluetoothProfile(btChange.connected.label),
              });
            } else if (fromHotplug && btChange.disconnected) {
              if (!outputs.some((d) => d.isLikelyBluetooth)) {
                set({ bluetoothHardwareLabel: null, bluetoothBatteryPct: null });
              }
              const cleanBtName = cleanAudioDeviceLabel(btChange.disconnected.label);
              showHotplugToast(cleanBtName, pickBluetoothJoke('disconnect', cleanBtName), 'bluetooth-disconnected');
            } else if (jackChange.connected) {
              bootToastShown = true;
              const cleanJackName = cleanAudioDeviceLabel(jackChange.connected.label);
              showHotplugToast(cleanJackName, pickJackJoke('connect', cleanJackName), 'jack');
            } else if (fromHotplug && jackChange.disconnected) {
              const cleanJackName = cleanAudioDeviceLabel(jackChange.disconnected.label);
              showHotplugToast(cleanJackName, pickJackJoke('disconnect', cleanJackName), 'jack-disconnected');
            } else if (usbLabel && ((fromHotplug && usbLabel !== prevUsbLabel) || !bootToastShown)) {
              bootToastShown = true;
              showHotplugToast(usbLabel, pickDacJoke('connect', usbLabel), 'dac');
            } else if (fromHotplug && hasHiddenLabels) {
              // Redacted-label fallback for Desktop browsers, Android Chrome & iOS Safari:
              // detect newly added output/input deviceIds OR OS default groupId route changes.
              const newlyPluggedRedactedOut = outputs.find(
                (d) =>
                  d.deviceId !== 'default' &&
                  d.deviceId !== 'communications' &&
                  !prevDevices.some((p) => p.deviceId === d.deviceId),
              );
              const currentDefaultGroupId = rawOutputs.find((d) => d.deviceId === 'default')?.groupId || null;
              const defaultGroupChanged =
                lastDefaultOutputGroupId !== null &&
                currentDefaultGroupId !== null &&
                currentDefaultGroupId !== lastDefaultOutputGroupId;

              const currentInputIds = new Set(rawInputs.map((d) => d.deviceId).filter(Boolean));
              const currentInputSignatures = new Set(
                rawInputs.map((d) => `${d.deviceId}|${d.groupId ?? ''}`).filter((s) => s !== '|'),
              );
              const newlyPluggedRedactedIn =
                lastKnownInputIds !== null
                  ? rawInputs.find(
                      (d) =>
                        (d.deviceId && !lastKnownInputIds!.has(d.deviceId)) ||
                        (d.groupId && !lastKnownInputSignatures?.has(`${d.deviceId}|${d.groupId}`)),
                    )
                  : undefined;

              if (newlyPluggedRedactedOut || newlyPluggedRedactedIn || defaultGroupChanged) {
                bootToastShown = true;
                const ctxNow = getContextFn?.() ?? null;
                const ctxRate = ctxNow?.sampleRate ?? null;
                const ctxOutLat =
                  ctxNow && 'outputLatency' in ctxNow
                    ? Number((ctxNow as AudioContext & { outputLatency?: number }).outputLatency ?? 0)
                    : 0;
                const inferredKind: AudioDeviceKind =
                  usbLabel || (ctxRate && ctxRate >= 88200)
                    ? 'dac'
                    : ctxOutLat >= 0.09
                      ? 'bluetooth'
                      : 'jack';
                const inferredTitle =
                  inferredKind === 'bluetooth'
                    ? 'Bluetooth Audio Connected'
                    : inferredKind === 'jack'
                      ? '3.5mm / AUX / External Audio'
                      : 'External USB DAC';
                showHotplugToast(
                  inferredTitle,
                  'Audio route updated automatically. Tap "Show Device Name" to display exact hardware name.',
                  inferredKind,
                );
                void applyCurrentSinkRouting();
              } else if (
                lastKnownInputIds !== null &&
                prevDevices.length > 0 &&
                (outputs.length < prevDevices.length || currentInputIds.size < lastKnownInputIds.size)
              ) {
                showHotplugToast(
                  'External Audio / Bluetooth',
                  pickDacJoke('disconnect'),
                  'dac-disconnected',
                );
                void applyCurrentSinkRouting();
              }
            }
          }
          lastKnownInputIds = new Set(rawInputs.map((d) => d.deviceId).filter(Boolean));
          lastKnownInputSignatures = new Set(
            rawInputs.map((d) => `${d.deviceId}|${d.groupId ?? ''}`).filter((s) => s !== '|'),
          );
          lastDefaultOutputGroupId = rawOutputs.find((d) => d.deviceId === 'default')?.groupId || null;
          return outputs;
        } catch {
          set({ sinkSupported: supported, osPickerSupported, webUsbSupported, usbHardwareLabel: usbLabel });
          return get().devices;
        }
      },
    }),
    {
      name: 'isopod:dac-audio',
      version: 2,
      partialize: (state) => ({
        sinkId: state.sinkId,
        dacDirectMode: state.dacDirectMode,
        lockUnityVolume: state.lockUnityVolume,
        autoSwitchToDac: state.autoSwitchToDac,
        bluetoothControlsEnabled: state.bluetoothControlsEnabled,
        preferredSampleRate: state.preferredSampleRate,
      }),
    },
  ),
);

/**
 * Starts global, cross-platform DAC hot-plug detection across:
 * - Desktop & Android: navigator.mediaDevices 'devicechange' + WebUSB 'connect'/'disconnect'
 * - Phones & Tablets (iOS Safari / Android): window 'focus' & document 'visibilitychange'
 */
export function initDacAutoDetection(): () => void {
  if (typeof window === 'undefined') return () => {};

  let followUpTimer: ReturnType<typeof setTimeout> | null = null;
  let secondaryFollowUpTimer: ReturnType<typeof setTimeout> | null = null;
  const runScan = (fromHotplug: boolean) => {
    void useDacAudio.getState().refreshDevices(false, fromHotplug).then(() => applyCurrentSinkRouting());
  };
  const scheduleFollowUp = (delayMs: number, secondDelayMs?: number) => {
    if (followUpTimer) clearTimeout(followUpTimer);
    if (secondaryFollowUpTimer) {
      clearTimeout(secondaryFollowUpTimer);
      secondaryFollowUpTimer = null;
    }
    followUpTimer = setTimeout(() => {
      followUpTimer = null;
      runScan(true);
    }, delayMs);
    if (secondDelayMs) {
      secondaryFollowUpTimer = setTimeout(() => {
        secondaryFollowUpTimer = null;
        runScan(true);
      }, secondDelayMs);
    }
  };

  const onHotplug = () => {
    runScan(true);
    // Windows/macOS/Android/iOS often finish enumerating Bluetooth A2DP / USB DAC endpoints 700-1600ms after devicechange
    scheduleFollowUp(750, 1600);
  };

  const onVisibilityOrFocus = () => {
    if (document.visibilityState === 'visible') {
      runScan(true);
      // Mobile OS Bluetooth A2DP handshake can take 500–1500ms after returning to browser
      scheduleFollowUp(550, 1500);
    }
  };

  const mediaDevices = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  mediaDevices?.addEventListener?.('devicechange', onHotplug);
  window.addEventListener('focus', onVisibilityOrFocus);
  window.addEventListener('pageshow', onVisibilityOrFocus);
  document.addEventListener('visibilitychange', onVisibilityOrFocus);

  // Automatically unlock audio device labels once on first user interaction (no banner prompt needed).
  let autoLabelAttempted = false;
  const tryAutoUnlockLabels = () => {
    if (autoLabelAttempted) return;
    if (!useDacAudio.getState().labelsRedacted) {
      autoLabelAttempted = true;
      return;
    }
    autoLabelAttempted = true;
    void useDacAudio.getState().refreshDevices(true, true).then(() => applyCurrentSinkRouting());
  };
  window.addEventListener('pointerdown', tryAutoUnlockLabels, { once: true, capture: true });
  window.addEventListener('keydown', tryAutoUnlockLabels, { once: true, capture: true });

  // Fallback visible-tab check for browsers that suppress devicechange before mic permission
  const pollTimer = window.setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const ctxNow = getContextFn?.() ?? null;
    let ctxShifted = false;
    if (ctxNow) {
      const rate = ctxNow.sampleRate;
      const lat =
        'outputLatency' in ctxNow
          ? Number((ctxNow as AudioContext & { outputLatency?: number }).outputLatency ?? 0)
          : 0;
      if (lastCtxSampleRate !== null && rate !== lastCtxSampleRate) ctxShifted = true;
      if (lastCtxOutputLatency !== null && Math.abs(lat - lastCtxOutputLatency) >= 0.06) ctxShifted = true;
      lastCtxSampleRate = rate;
      lastCtxOutputLatency = lat;
    }
    void useDacAudio.getState().refreshDevices(false, true);
    if (ctxShifted) {
      void applyCurrentSinkRouting();
    }
  }, 4000);

  // Chrome 110+ AudioContext sinkchange & iOS 17+ audioSession statechange
  const ctxAtInit = getContextFn?.() ?? null;
  const ctxWithEvents = ctxAtInit as (AudioContext & {
    addEventListener?: (type: string, cb: () => void) => void;
    removeEventListener?: (type: string, cb: () => void) => void;
  }) | null;
  ctxWithEvents?.addEventListener?.('sinkchange', onHotplug);

  const audioSession = (typeof navigator !== 'undefined'
    ? (navigator as Navigator & {
        audioSession?: {
          addEventListener?: (type: string, cb: () => void) => void;
          removeEventListener?: (type: string, cb: () => void) => void;
        };
      }).audioSession
    : undefined);
  audioSession?.addEventListener?.('statechange', onHotplug);

  const navUsb = (typeof navigator !== 'undefined'
    ? (navigator as Navigator & {
        usb?: {
          addEventListener?: (type: string, cb: (ev: { device?: UsbDeviceLike }) => void) => void;
          removeEventListener?: (type: string, cb: (ev: { device?: UsbDeviceLike }) => void) => void;
        };
      }).usb
    : undefined);

  const onUsbConnect = (ev: { device?: UsbDeviceLike }) => {
    if (ev.device && isWebUsbAudioDevice(ev.device)) {
      const label = formatUsbDeviceLabel(ev.device);
      useDacAudio.setState({ usbHardwareLabel: label });
      bootToastShown = true;
      markManualToast('dac');
      showDacConnectedToast(label, pickDacJoke('connect'), 'dac');
    }
    onHotplug();
  };

  const onUsbDisconnect = (ev: { device?: UsbDeviceLike }) => {
    const prevLabel = useDacAudio.getState().usbHardwareLabel;
    if ((ev.device && isWebUsbAudioDevice(ev.device)) || prevLabel) {
      const label = ev.device ? formatUsbDeviceLabel(ev.device) : (prevLabel ?? 'USB DAC');
      markManualToast('dac-disconnected');
      showDacConnectedToast(label, pickDacJoke('disconnect'), 'dac-disconnected');
    }
    useDacAudio.setState({ usbHardwareLabel: null });
    onHotplug();
  };

  navUsb?.addEventListener?.('connect', onUsbConnect);
  navUsb?.addEventListener?.('disconnect', onUsbDisconnect);

  // Initial scan at app boot (passive — never calls getUserMedia on random taps/Play clicks,
  // which can hijack the OS audio session or switch Bluetooth to HFP and stop playback at ~0.2s).
  runScan(false);

  return () => {
    if (followUpTimer) clearTimeout(followUpTimer);
    if (secondaryFollowUpTimer) clearTimeout(secondaryFollowUpTimer);
    window.clearInterval(pollTimer);
    mediaDevices?.removeEventListener?.('devicechange', onHotplug);
    window.removeEventListener('focus', onVisibilityOrFocus);
    window.removeEventListener('pageshow', onVisibilityOrFocus);
    document.removeEventListener('visibilitychange', onVisibilityOrFocus);
    navUsb?.removeEventListener?.('connect', onUsbConnect);
    navUsb?.removeEventListener?.('disconnect', onUsbDisconnect);
    ctxWithEvents?.removeEventListener?.('sinkchange', onHotplug);
    audioSession?.removeEventListener?.('statechange', onHotplug);
  };
}

function attachDeviceChangeListener(): void {
  if (deviceListenerAttached) return;
  deviceListenerAttached = true;
  initDacAutoDetection();
}
