import { useEffect, useRef, useState } from 'react';
import {
  BackwardIcon,
  ForwardIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  RepeatOneIcon,
  ShuffleIcon,
} from '@/components/icons/Transport';
import { LogoMark } from '@/components/icons/LogoMark';
import { sizedArtwork } from '@/lib/artwork';
import { isIosDevice } from '@/lib/platform';
import { formatDuration } from '@/components/music/links';
import { getActiveAnalyser } from '@/playback/automix';
import { getMixBeat, getPlayhead, usePlayer } from '@/state/player';
import {
  useUi,
  type FullScreenPlayerMode,
  type IpodFinish,
  type IpodGlow,
  type IpodScreen,
} from '@/state/ui';
import { LyricsPanel } from './LyricsPanel';
import { useScrubber } from './useScrubber';

const IPOD_FINISHES: Record<
  IpodFinish,
  {
    label: string;
    shell: string;
    wheel: string;
    wheelText: string;
    center: string;
    accent: string;
  }
> = {
  silver: {
    label: 'Silver',
    shell: 'border-white/70 bg-gradient-to-b from-[#f5f7fa] via-[#e7ebf1] to-[#d6dde7] text-[#111827]',
    wheel: 'border-black/10 bg-gradient-to-b from-[#ffffff] to-[#e5e9f0] shadow-[0_8px_24px_rgba(0,0,0,0.12),inset_0_1px_0_#fff]',
    wheelText: 'text-[#4b5563] hover:text-black',
    center: 'border-black/10 bg-gradient-to-b from-[#e5e9f0] to-[#f8fafc]',
    accent: '#2563eb',
  },
  black: {
    label: 'Space Black',
    shell: 'border-white/15 bg-gradient-to-b from-[#2b2e36] via-[#1b1d23] to-[#111318] text-white',
    wheel: 'border-white/10 bg-gradient-to-b from-[#23262e] to-[#14161b] shadow-[0_10px_28px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]',
    wheelText: 'text-white/70 hover:text-white',
    center: 'border-white/10 bg-gradient-to-b from-[#17191f] to-[#262932]',
    accent: '#38bdf8',
  },
  u2: {
    label: 'U2 Red',
    shell: 'border-white/15 bg-gradient-to-b from-[#25262b] via-[#16171b] to-[#0e0f12] text-white',
    wheel: 'border-red-950/40 bg-gradient-to-b from-[#ef4444] to-[#b91c1c] shadow-[0_10px_28px_rgba(185,28,28,0.4),inset_0_1px_0_rgba(255,255,255,0.28)]',
    wheelText: 'text-white/90 hover:text-white',
    center: 'border-black/40 bg-gradient-to-b from-[#18181b] to-[#27272a]',
    accent: '#ef4444',
  },
  gold: {
    label: 'Champagne',
    shell: 'border-amber-100/70 bg-gradient-to-b from-[#f8ecd1] via-[#ead4a6] to-[#d4b678] text-[#291e09]',
    wheel: 'border-amber-900/15 bg-gradient-to-b from-[#fffaf0] to-[#f1e1be] shadow-[0_8px_24px_rgba(120,83,18,0.18),inset_0_1px_0_#fff]',
    wheelText: 'text-[#6b4f1d] hover:text-[#291e09]',
    center: 'border-amber-900/15 bg-gradient-to-b from-[#ead4a6] to-[#fbf3e1]',
    accent: '#d97706',
  },
  blue: {
    label: 'Cobalt',
    shell: 'border-blue-300/50 bg-gradient-to-b from-[#4f8ff7] via-[#2b6be6] to-[#1d4ed8] text-white',
    wheel: 'border-blue-950/15 bg-gradient-to-b from-[#ffffff] to-[#e6eefb] shadow-[0_8px_24px_rgba(15,23,42,0.25),inset_0_1px_0_#fff]',
    wheelText: 'text-[#1e3a8a]/75 hover:text-[#1e3a8a]',
    center: 'border-blue-900/15 bg-gradient-to-b from-[#dbeafe] to-[#eff6ff]',
    accent: '#2563eb',
  },
};

const IPOD_FINISH_ORDER: readonly IpodFinish[] = ['silver', 'black', 'u2', 'gold', 'blue'];
const IPOD_GLOW_ORDER: readonly IpodGlow[] = ['spectrum', 'pulse', 'off'];

interface StageModeProps {
  mode: Exclude<FullScreenPlayerMode, 'classic'>;
  showLyrics?: boolean;
  onOpenMenu?: () => void;
  gestureHandlers: Record<string, unknown>;
  gestureHint: string | null;
}

function CompactScrubber({
  trackClass = 'bg-white/20',
  fillClass = 'bg-white',
  textClass = 'text-white/65',
}: {
  trackClass?: string;
  fillClass?: string;
  textClass?: string;
}) {
  const { bar, elapsed, remaining, handlers } = useScrubber();
  return (
    <div className="w-full">
      <div
        className={`relative h-[5px] w-full cursor-pointer overflow-hidden rounded-full ${trackClass}`}
        role="slider"
        aria-label="Seek"
        tabIndex={0}
        {...handlers}
      >
        <div ref={bar} className={`h-full origin-left ${fillClass}`} style={{ transform: 'scaleX(0)' }} />
      </div>
      <div className={`mt-1.5 flex justify-between font-mono text-[11px] ${textClass}`}>
        <span ref={elapsed}>0:00</span>
        <span ref={remaining}>-0:00</span>
      </div>
    </div>
  );
}

export function FullScreenStageModes({ mode, showLyrics = false, onOpenMenu, gestureHandlers, gestureHint }: StageModeProps) {
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const status = usePlayer((s) => s.status);
  const playing = status === 'playing' || status === 'buffering';
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const queue = usePlayer((s) => s.queue);
  const index = usePlayer((s) => s.index);
  const { togglePlay, next, previous, toggleShuffle, cycleRepeat, jumpTo, setVolume, seek } = usePlayer.getState();
  const fullScreenConfig = useUi((s) => s.fullScreenConfig);
  const setFullScreenConfig = useUi((s) => s.setFullScreenConfig);
  const ipodFinish: IpodFinish = fullScreenConfig.ipodFinish ?? 'silver';
  const ipodScreen: IpodScreen = fullScreenConfig.ipodScreen ?? 'artwork';
  const ipodGlow: IpodGlow = fullScreenConfig.ipodGlow ?? 'spectrum';
  const finishSpec = IPOD_FINISHES[ipodFinish];

  const [clock, setClock] = useState(() => new Date());
  const [, setProgressTick] = useState(0);
  const [wheelHint, setWheelHint] = useState<string | null>(null);
  const wheelHintTimerRef = useRef<number | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const wheelGlowRef = useRef<HTMLDivElement | null>(null);
  const wheelBloomRef = useRef<HTMLDivElement | null>(null);
  const wheelAngleRef = useRef<number | null>(null);
  const wheelAccumDegRef = useRef<number>(0);
  const wheelMovedRef = useRef<boolean>(false);
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef<boolean>(false);

  const showWheelHint = (label: string) => {
    setWheelHint(label);
    if (wheelHintTimerRef.current !== null) window.clearTimeout(wheelHintTimerRef.current);
    wheelHintTimerRef.current = window.setTimeout(() => setWheelHint(null), 900);
  };

  useEffect(() => {
    return () => {
      if (wheelHintTimerRef.current !== null) window.clearTimeout(wheelHintTimerRef.current);
      if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (mode !== 'bedside') return;
    const id = window.setInterval(() => setClock(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, [mode]);

  useEffect(() => {
    if (mode !== 'ipod' || !playing || ipodScreen !== 'artwork') return;
    const id = window.setInterval(() => {
      if (!document.hidden) setProgressTick((t) => t + 1);
    }, 500);
    return () => window.clearInterval(id);
  }, [mode, playing, ipodScreen]);

  useEffect(() => {
    if (mode !== 'ipod') return;
    if (ipodGlow === 'off') {
      if (wheelGlowRef.current) wheelGlowRef.current.style.opacity = '0';
      if (wheelBloomRef.current) wheelBloomRef.current.style.opacity = '0';
      return;
    }
    const freqBuffer = new Uint8Array(64);
    let rafId = 0;
    let angle = 0;
    let bassAvg = 0.16;
    let beatPunch = 0;
    let lastBeatIdx = -1;
    let settledIdle = false;

    const tick = () => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      rafId = requestAnimationFrame(tick);

      const isPlaying = usePlayer.getState().status === 'playing';
      const analyser = getActiveAnalyser();
      const mixBeat = getMixBeat();
      const baseSec = getPlayhead()?.sec ?? 0;

      let bassEnergy = 0;
      let hasRealAudio = false;

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqBuffer);
        for (let i = 0; i < 24; i++) {
          if ((freqBuffer[i] ?? 0) > 6) {
            hasRealAudio = true;
            break;
          }
        }
      }

      if (isPlaying && hasRealAudio) {
        for (let i = 0; i < 6; i++) bassEnergy += (freqBuffer[i] ?? 0) / 255;
        bassEnergy /= 6;
        bassAvg = bassAvg * 0.9 + bassEnergy * 0.1;
        if (bassEnergy > Math.max(0.22, bassAvg * 1.15)) {
          const hit = Math.min(1, (bassEnergy - bassAvg) * 3.4 + 0.45);
          if (hit > beatPunch) beatPunch = hit;
        }
      } else if (isPlaying) {
        const beatPhase =
          mixBeat?.phase !== null && mixBeat?.phase !== undefined
            ? mixBeat.phase
            : (baseSec * 2) % 1;
        const beatIdx = Math.floor(baseSec * 2);
        if (beatIdx !== lastBeatIdx && beatPhase < 0.25) {
          lastBeatIdx = beatIdx;
          beatPunch = 0.88;
        }
        bassEnergy = Math.max(0.14, Math.pow(1 - beatPhase, 2.2) * 0.85);
      }

      beatPunch *= isPlaying ? 0.87 : 0.78;
      if (!isPlaying && beatPunch < 0.01) {
        if (settledIdle) return;
        settledIdle = true;
      } else {
        settledIdle = false;
        angle = (angle + (isPlaying ? 1.1 + beatPunch * 3.2 + bassEnergy * 1.4 : 0)) % 360;
      }

      const hueA = Math.round(angle);
      const hueB = (hueA + 75) % 360;
      const hueC = (hueA + 165) % 360;
      const hueD = (hueA + 260) % 360;
      const grad =
        ipodGlow === 'pulse'
          ? finishSpec.accent
          : `conic-gradient(from ${angle.toFixed(1)}deg, hsl(${hueA} 92% 62%), hsl(${hueB} 90% 64%), hsl(${hueC} 92% 60%), hsl(${hueD} 88% 62%), hsl(${hueA} 92% 62%))`;

      if (wheelGlowRef.current) {
        wheelGlowRef.current.style.background = grad;
        wheelGlowRef.current.style.opacity = (isPlaying ? 0.35 + beatPunch * 0.65 : 0.18).toFixed(3);
      }
      if (wheelBloomRef.current) {
        wheelBloomRef.current.style.background = grad;
        wheelBloomRef.current.style.opacity = (isPlaying ? 0.14 + beatPunch * 0.56 : 0.06).toFixed(3);
        wheelBloomRef.current.style.transform = `scale(${(1 + beatPunch * 0.055).toFixed(4)})`;
      }
    };

    const onVis = () => {
      if (!document.hidden && rafId === 0) {
        rafId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    rafId = requestAnimationFrame(tick);

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [mode, ipodGlow, finishSpec.accent]);

  if (!nowPlaying) return null;

  const activeHint = wheelHint ?? gestureHint;
  const hintOverlay = activeHint ? (
    <div
      className="pointer-events-none absolute top-3 left-1/2 z-30 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3 py-1 text-xs font-medium text-white shadow-md backdrop-blur-md"
      aria-live="polite"
    >
      {activeHint}
    </div>
  ) : null;

  const safeStagePad =
    'pt-[max(64px,calc(var(--safe-top)+48px))] pb-[max(68px,calc(var(--safe-bottom)+52px))] pl-[max(16px,var(--safe-left))] pr-[max(16px,var(--safe-right))]';

  if (mode === 'turntable') {
    return (
      <div
        key="turntable"
        className={`relative grid h-full w-full items-center justify-center overflow-y-auto overflow-x-hidden [scrollbar-width:none] animate-fade-in ${safeStagePad} touch-none select-none ${
          showLyrics
            ? 'grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:grid-cols-[minmax(0,380px)_minmax(0,38vw)] gap-x-[clamp(28px,5vw,100px)] md:px-[clamp(24px,6vw,110px)] max-md:grid-cols-1 max-md:grid-rows-[auto_minmax(0,1fr)] max-md:gap-y-4'
            : 'grid-cols-[minmax(0,380px)]'
        }`}
        {...gestureHandlers}
      >
        {hintOverlay}
        <div className="flex w-full max-w-[380px] flex-col items-center justify-self-center">
          {/* Spinning Vinyl Platter + Realistic Tonearm & Groove Shine */}
          <div className="relative">
            {/* Ambient album-key glow behind vinyl */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-full blur-2xl transition-opacity duration-700"
              style={{
                background: 'radial-gradient(circle, color-mix(in srgb, var(--keyColor, #f4b860) 40%, transparent) 0%, transparent 70%)',
                opacity: playing ? 0.65 : 0.25,
              }}
            />
            <div
              className={`relative grid place-items-center rounded-full border border-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.7)] ${
                showLyrics
                  ? 'size-[clamp(140px,min(52vw,36dvh),300px)] max-md:size-[clamp(116px,min(42vw,24dvh),190px)]'
                  : 'size-[clamp(150px,min(66vw,38dvh),310px)]'
              }`}
              style={{
                background:
                  'repeating-radial-gradient(circle at center, #1b1713 0px, #1b1713 3px, #2b2319 4px, #16120e 6px)',
                animation: playing ? 'spin 9s linear infinite' : undefined,
              }}
            >
              <div className="relative size-[44%] overflow-hidden rounded-full border-4 border-[#120f0b] shadow-inner">
                {nowPlaying.artworkUrl ? (
                  <img
                    src={sizedArtwork(nowPlaying.artworkUrl, 300)}
                    alt=""
                    className="size-full object-cover"
                  />
                ) : (
                  <div className="grid size-full place-items-center bg-amber-950 text-amber-200">
                    <LogoMark size={28} />
                  </div>
                )}
                <div
                  className="absolute inset-0 m-auto size-4 rounded-full border border-white/40 shadow"
                  style={{ backgroundColor: 'var(--keyColor, #f6c46a)' }}
                />
              </div>
            </div>
            {/* Non-spinning specular groove reflection */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  'conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.12) 28deg, transparent 64deg, transparent 180deg, rgba(255,255,255,0.09) 210deg, transparent 245deg)',
              }}
            />
            {/* Animated Tonearm */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -top-2 -right-3 origin-[20px_20px] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                playing ? 'rotate-[22deg]' : 'rotate-0'
              }`}
            >
              <svg width="72" height="148" viewBox="0 0 72 148" fill="none" className="drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]">
                {/* Pivot base */}
                <circle cx="52" cy="20" r="14" fill="#27272a" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
                <circle cx="52" cy="20" r="6" fill="#d4d4d8" />
                {/* Counterweight */}
                <rect x="47" y="2" width="10" height="9" rx="2" fill="#71717a" />
                {/* Arm tube */}
                <path d="M52 20 L48 96 L30 128" stroke="url(#tonearmGrad)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
                {/* Headshell / Cartridge */}
                <rect x="22" y="122" width="12" height="19" rx="3" transform="rotate(24 28 131)" fill="#18181b" stroke="rgba(255,255,255,0.28)" strokeWidth="1.2" />
                <circle cx="25" cy="137" r="2" fill="var(--keyColor, #f4b860)" />
                <defs>
                  <linearGradient id="tonearmGrad" x1="52" y1="20" x2="30" y2="128" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#e4e4e7" />
                    <stop offset="1" stopColor="#a1a1aa" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
          </div>

          <h2 className="mt-6 w-full truncate text-center text-xl font-bold text-white">{nowPlaying.title}</h2>
          <p className="mt-0.5 w-full truncate text-center text-sm text-white/65">{nowPlaying.artist}</p>

          <div className="mt-5 w-full">
            <CompactScrubber
              trackClass="bg-white/15"
              fillClass="bg-[var(--keyColor,#f4b860)]"
              textClass="text-white/55"
            />
          </div>

          <div className="mt-4 flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={toggleShuffle}
              aria-pressed={shuffle}
              aria-label="Shuffle"
              className={`grid size-9 place-items-center rounded-full transition active:scale-95 cursor-pointer ${
                shuffle ? 'text-[var(--keyColor,#f4b860)]' : 'text-white/65 hover:text-white'
              }`}
            >
              <ShuffleIcon size={20} />
            </button>
            <button
              type="button"
              onClick={previous}
              aria-label="Previous"
              className="grid size-11 place-items-center rounded-full text-white/90 transition hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              <BackwardIcon size={24} />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="grid size-14 place-items-center rounded-full bg-[var(--keyColor,#f4b860)] text-[#111] shadow-[0_8px_28px_color-mix(in_srgb,var(--keyColor,#f4b860)_45%,transparent)] transition hover:scale-105 active:scale-95 cursor-pointer"
            >
              {playing ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next"
              className="grid size-11 place-items-center rounded-full text-white/90 transition hover:bg-white/10 active:scale-95 cursor-pointer"
            >
              <ForwardIcon size={24} />
            </button>
            <button
              type="button"
              onClick={cycleRepeat}
              aria-label="Repeat"
              className={`grid size-9 place-items-center rounded-full transition active:scale-95 cursor-pointer ${
                repeat !== 'off' ? 'text-[var(--keyColor,#f4b860)]' : 'text-white/65 hover:text-white'
              }`}
            >
              {repeat === 'one' ? <RepeatOneIcon size={20} /> : <RepeatIcon size={20} />}
            </button>
          </div>
        </div>
        {showLyrics && (
          <section
            className="flex h-[min(70dvh,640px)] min-h-0 w-full animate-fade-in self-center max-md:h-full max-md:min-h-[180px]"
            aria-label="Lyrics"
          >
            <LyricsPanel variant="full" />
          </section>
        )}
      </div>
    );
  }

  if (mode === 'ipod') {
    const headSec = getPlayhead()?.sec ?? 0;
    const dur = nowPlaying.durationSec ?? 0;
    const pct = dur > 0 ? Math.max(0, Math.min(100, (headSec / dur) * 100)) : 0;
    const screenTitle =
      ipodScreen === 'menu'
        ? 'iPod Menu'
        : ipodScreen === 'lyrics'
          ? 'Live Lyrics'
          : ipodScreen === 'queue'
            ? 'Up Next'
            : 'Now Playing';
    const nextFinish = IPOD_FINISH_ORDER[(IPOD_FINISH_ORDER.indexOf(ipodFinish) + 1) % IPOD_FINISH_ORDER.length]!;
    const nextGlow = IPOD_GLOW_ORDER[(IPOD_GLOW_ORDER.indexOf(ipodGlow) + 1) % IPOD_GLOW_ORDER.length]!;
    const ipodQueueStart = Math.max(0, index);
    const ipodQueueItems = queue.slice(ipodQueueStart, ipodQueueStart + 8);

    return (
      <div
        key="ipod"
        className={`relative flex h-full w-full items-center justify-center overflow-y-auto overflow-x-hidden [scrollbar-width:none] animate-fade-in ${safeStagePad} touch-none select-none`}
        {...gestureHandlers}
      >
        {hintOverlay}
        <div
          className={`my-auto flex w-[min(314px,90vw,54dvh)] min-w-[244px] flex-col items-center rounded-[30px] sm:rounded-[34px] border p-4 sm:p-5 [@media(max-height:680px)]:p-3.5 shadow-[0_28px_80px_rgba(0,0,0,0.62),inset_0_2px_0_rgba(255,255,255,0.45)] transition-colors duration-300 ${finishSpec.shell}`}
        >
          {/* Recessed Dark Glass LCD Bezel */}
          <div className="w-full min-w-0 rounded-[16px] border-[2px] border-black/80 bg-[#0b0e14] p-[2px] shadow-[inset_0_2px_8px_rgba(0,0,0,0.5)]">
            <div
              className={`flex h-[212px] sm:h-[234px] [@media(max-height:680px)]:h-[188px] w-full flex-col overflow-hidden rounded-[13px] ${
                ipodScreen === 'lyrics'
                  ? 'bg-gradient-to-b from-[#131824] to-[#0b0f17] text-white'
                  : 'bg-gradient-to-b from-[#f4f7fb] to-[#e2e8f2] text-[#111827]'
              }`}
            >
              {/* Classic iPod Status Bar */}
              <div
                className={`flex shrink-0 items-center justify-between border-b px-3 py-1 text-[10px] font-bold tracking-wide ${
                  ipodScreen === 'lyrics'
                    ? 'border-white/10 bg-white/5 text-white/80'
                    : 'border-black/10 bg-gradient-to-b from-white/80 to-black/[0.03] text-[#1f2937]'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className={`size-1.5 rounded-full ${playing ? 'bg-emerald-500' : 'bg-amber-400'}`}
                  />
                  {screenTitle}
                </span>
                <div className="flex items-center gap-1.5">
                  {ipodScreen !== 'artwork' && (
                    <button
                      type="button"
                      onClick={() => setFullScreenConfig({ ipodScreen: 'artwork' })}
                      className="rounded px-1 text-[9px] font-semibold opacity-70 hover:opacity-100 cursor-pointer"
                    >
                      Done
                    </button>
                  )}
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-2.5 w-4 items-center rounded-[2px] border p-[1px] ${
                      ipodScreen === 'lyrics' ? 'border-white/40' : 'border-[#374151]/50'
                    }`}
                  >
                    <span className="h-full w-3/4 rounded-[1px] bg-emerald-500" />
                  </span>
                </div>
              </div>

              {/* Screen View 1: Artwork / Now Playing */}
              {ipodScreen === 'artwork' && (
                <div className="flex min-h-0 flex-1 flex-col justify-between p-3 [@media(max-height:680px)]:p-2.5">
                  <div className="mx-auto aspect-square w-[min(56%,18dvh)] overflow-hidden rounded-[10px] border border-black/10 bg-black/10 shadow-[0_6px_18px_rgba(0,0,0,0.18)]">
                    {nowPlaying.artworkUrl ? (
                      <img src={sizedArtwork(nowPlaying.artworkUrl, 300)} alt="" className="size-full object-cover" />
                    ) : (
                      <div className="grid size-full place-items-center text-black/40">
                        <LogoMark size={28} />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 text-center">
                    <div className="truncate text-[13px] font-bold leading-tight text-[#111827]">{nowPlaying.title}</div>
                    <div className="truncate text-[11px] text-[#4b5563]">{nowPlaying.artist}</div>
                  </div>
                  <div className="mt-1.5">
                    <div
                      role="slider"
                      aria-label="Seek"
                      aria-valuemin={0}
                      aria-valuemax={dur || 100}
                      aria-valuenow={Math.floor(headSec)}
                      tabIndex={0}
                      onClick={(e) => {
                        if (!dur) return;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                        seek(ratio * dur);
                      }}
                      className="relative h-1.5 w-full cursor-pointer overflow-hidden rounded-full bg-black/15"
                    >
                      <div
                        className="h-full rounded-full transition-[width] duration-150"
                        style={{ width: `${pct}%`, backgroundColor: finishSpec.accent }}
                      />
                    </div>
                    <div className="mt-1 flex justify-between font-mono text-[10px] text-[#6b7280]">
                      <span>{formatDuration(Math.floor(headSec))}</span>
                      <span>{dur > 0 ? `-${formatDuration(Math.max(0, Math.floor(dur - headSec)))}` : '0:00'}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* Screen View 2: Live Synced Lyrics */}
              {ipodScreen === 'lyrics' && (
                <div className="min-h-0 flex-1 overflow-hidden px-1 py-1">
                  <LyricsPanel variant="panel" />
                </div>
              )}

              {/* Screen View 3: Up Next Queue */}
              {ipodScreen === 'queue' && (
                <div className="min-h-0 flex-1 overflow-y-auto py-1 [scrollbar-width:none]">
                  {ipodQueueItems.map((entry, offset) => {
                    const actualIdx = ipodQueueStart + offset;
                    const isCurrent = actualIdx === index;
                    return (
                      <button
                        key={entry.entryId}
                        type="button"
                        onClick={() => {
                          jumpTo(actualIdx);
                          setFullScreenConfig({ ipodScreen: 'artwork' });
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          isCurrent
                            ? 'text-white font-semibold'
                            : 'text-[#1f2937] hover:bg-black/5'
                        }`}
                        style={isCurrent ? { backgroundColor: finishSpec.accent } : undefined}
                      >
                        <span className="truncate pr-2">{entry.track.title}</span>
                        <span className="shrink-0 text-[10px] opacity-75">›</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Screen View 4: Classic iPod Menu */}
              {ipodScreen === 'menu' && (
                <div className="min-h-0 flex-1 overflow-y-auto py-1 [scrollbar-width:none]">
                  {(
                    [
                      {
                        label: 'Now Playing',
                        value: 'Art',
                        onSelect: () => setFullScreenConfig({ ipodScreen: 'artwork' }),
                      },
                      {
                        label: 'Live Lyrics',
                        value: 'Open',
                        onSelect: () => setFullScreenConfig({ ipodScreen: 'lyrics' }),
                      },
                      {
                        label: 'Up Next',
                        value: `${queue.length}`,
                        onSelect: () => setFullScreenConfig({ ipodScreen: 'queue' }),
                      },
                      {
                        label: 'Chassis Finish',
                        value: finishSpec.label,
                        onSelect: () => setFullScreenConfig({ ipodFinish: nextFinish }),
                      },
                      {
                        label: 'Dial Beat Light',
                        value: ipodGlow === 'spectrum' ? 'Spectrum' : ipodGlow === 'pulse' ? 'Pulse' : 'Off',
                        onSelect: () => setFullScreenConfig({ ipodGlow: nextGlow }),
                      },
                      {
                        label: 'All Player Modes',
                        value: 'Timeline',
                        onSelect: () => onOpenMenu?.(),
                      },
                    ] as const
                  ).map((row, idx) => (
                    <button
                      key={row.label}
                      type="button"
                      onClick={row.onSelect}
                      className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                        idx === 0 ? 'text-white' : 'text-[#1f2937] hover:bg-black/5'
                      }`}
                      style={idx === 0 ? { backgroundColor: finishSpec.accent } : undefined}
                    >
                      <span className="truncate">{row.label}</span>
                      <span className="shrink-0 text-[10px] opacity-75">{row.value} ›</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Interactive iPod Click Wheel (supports rotary circular drag for Volume / iOS Seek + hold to scrub + beat-synced outline light) */}
          <div className="relative mt-5 [@media(max-height:680px)]:mt-3 grid place-items-center">
            <div
              ref={wheelBloomRef}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[6px] rounded-full blur-md"
              style={{
                background: 'conic-gradient(from 0deg, #3b82f6, #a855f7, #ec4899, #f59e0b, #3b82f6)',
                opacity: 0.14,
              }}
            />
            <div
              ref={wheelGlowRef}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-[3.5px] rounded-full"
              style={{
                background: 'conic-gradient(from 0deg, #3b82f6, #a855f7, #ec4899, #f59e0b, #3b82f6)',
                opacity: 0.3,
                WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px))',
                mask: 'radial-gradient(farthest-side, transparent calc(100% - 3.5px), #000 calc(100% - 3px))',
              }}
            />
            <div
              ref={wheelRef}
              data-no-gesture
              aria-label="iPod Click Wheel — drag in a circle for volume or seek"
              onPointerDown={(e) => {
              const el = wheelRef.current;
              if (!el) return;
              const rect = el.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
              // Ignore center select button radius proportionally
              if (dist < rect.width * 0.18) {
                wheelAngleRef.current = null;
                return;
              }
              wheelAngleRef.current = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
              wheelAccumDegRef.current = 0;
              wheelMovedRef.current = false;
              el.setPointerCapture?.(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (wheelAngleRef.current === null || !wheelRef.current) return;
              const rect = wheelRef.current.getBoundingClientRect();
              const cx = rect.left + rect.width / 2;
              const cy = rect.top + rect.height / 2;
              const nextAngle = Math.atan2(e.clientY - cy, e.clientX - cx) * (180 / Math.PI);
              let delta = nextAngle - wheelAngleRef.current;
              if (delta > 180) delta -= 360;
              if (delta < -180) delta += 360;
              wheelAngleRef.current = nextAngle;
              wheelAccumDegRef.current += delta;

              if (Math.abs(wheelAccumDegRef.current) >= 10) {
                wheelMovedRef.current = true;
                const steps = Math.trunc(wheelAccumDegRef.current / 10);
                wheelAccumDegRef.current -= steps * 10;
                if (isIosDevice()) {
                  const cur = getPlayhead()?.sec ?? 0;
                  const target = Math.max(0, Math.min(dur || cur + 300, cur + steps * 2));
                  seek(target);
                  showWheelHint(`Seek ${formatDuration(Math.floor(target))}`);
                } else {
                  const curVol = usePlayer.getState().volume;
                  const nextVol = Math.max(0, Math.min(1, Math.round((curVol + steps * 0.03) * 100) / 100));
                  setVolume(nextVol);
                  showWheelHint(`Volume ${Math.round(nextVol * 100)}%`);
                }
              }
            }}
            onPointerUp={() => {
              wheelAngleRef.current = null;
              window.setTimeout(() => {
                wheelMovedRef.current = false;
              }, 80);
            }}
            onPointerCancel={() => {
              wheelAngleRef.current = null;
              wheelMovedRef.current = false;
            }}
            className={`relative z-10 grid size-[clamp(136px,24dvh,190px)] place-items-center rounded-full border touch-none select-none transition-colors duration-300 ${finishSpec.wheel}`}
          >
            <button
              type="button"
              onClick={() => {
                if (!wheelMovedRef.current) {
                  setFullScreenConfig({ ipodScreen: ipodScreen === 'menu' ? 'artwork' : 'menu' });
                }
              }}
              className={`absolute top-2.5 sm:top-3.5 left-1/2 -translate-x-1/2 text-[10px] sm:text-[11px] font-bold tracking-widest cursor-pointer ${finishSpec.wheelText}`}
            >
              MENU
            </button>
            <button
              type="button"
              onPointerDown={() => {
                holdTriggeredRef.current = false;
                holdTimerRef.current = window.setTimeout(() => {
                  holdTriggeredRef.current = true;
                  const target = Math.max(0, (getPlayhead()?.sec ?? 0) - 10);
                  seek(target);
                  showWheelHint('-10s');
                }, 420);
              }}
              onPointerUp={() => {
                if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
              }}
              onClick={() => {
                if (!wheelMovedRef.current && !holdTriggeredRef.current) previous();
              }}
              aria-label="Previous (hold for -10s)"
              className={`absolute left-3.5 top-1/2 -translate-y-1/2 rounded-full p-2 cursor-pointer ${finishSpec.wheelText}`}
            >
              <BackwardIcon size={18} />
            </button>
            <button
              type="button"
              onPointerDown={() => {
                holdTriggeredRef.current = false;
                holdTimerRef.current = window.setTimeout(() => {
                  holdTriggeredRef.current = true;
                  const target = Math.min(dur || 9999, (getPlayhead()?.sec ?? 0) + 10);
                  seek(target);
                  showWheelHint('+10s');
                }, 420);
              }}
              onPointerUp={() => {
                if (holdTimerRef.current !== null) window.clearTimeout(holdTimerRef.current);
              }}
              onClick={() => {
                if (!wheelMovedRef.current && !holdTriggeredRef.current) next();
              }}
              aria-label="Next (hold for +10s)"
              className={`absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full p-2 cursor-pointer ${finishSpec.wheelText}`}
            >
              <ForwardIcon size={18} />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!wheelMovedRef.current) togglePlay();
              }}
              aria-label={playing ? 'Pause' : 'Play'}
              className={`absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full p-2 cursor-pointer ${finishSpec.wheelText}`}
            >
              {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label="Center Play/Pause"
              className={`size-[clamp(48px,8.5dvh,68px)] rounded-full border shadow-inner transition active:scale-95 cursor-pointer ${finishSpec.center}`}
            />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'poster') {
    return (
      <div
        key="poster"
        className={`relative flex h-full w-full flex-col justify-end overflow-hidden animate-fade-in ${safeStagePad} sm:px-12 touch-none select-none`}
        {...gestureHandlers}
      >
        {nowPlaying.artworkUrl && (
          <img
            src={sizedArtwork(nowPlaying.artworkUrl, 600)}
            alt=""
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 size-full object-cover transition-all duration-700 ease-out ${
              showLyrics ? 'scale-[1.03] opacity-42 blur-[2px]' : 'scale-100 opacity-55'
            }`}
          />
        )}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
            showLyrics
              ? 'bg-gradient-to-t from-black/92 via-black/52 to-black/35'
              : 'bg-gradient-to-t from-black/90 via-black/35 to-black/25'
          }`}
        />
        {hintOverlay}
        {showLyrics && (
          <section
            aria-label="Lyrics"
            className="relative z-10 mx-auto mb-3 min-h-[120px] w-full max-w-[780px] flex-1 animate-fade-in overflow-hidden drop-shadow-[0_2px_18px_rgba(0,0,0,0.75)] [mask-image:linear-gradient(180deg,transparent_0%,#000_16%,#000_82%,transparent_100%)]"
          >
            <LyricsPanel variant="full" />
          </section>
        )}
        <div className="relative z-10 mx-auto w-full max-w-[780px] shrink-0 transition-transform duration-500 ease-out">
          <h2
            className="line-clamp-3 text-[clamp(1.65rem,4.8vw,3.75rem)] [@media(max-height:560px)]:text-2xl font-bold leading-[1.05] tracking-tight text-white"
            style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
          >
            {nowPlaying.title}
          </h2>
          <p className="mt-2 truncate text-xs sm:text-sm font-semibold tracking-[0.18em] text-white/75 uppercase">
            {nowPlaying.artist}
          </p>
          <div className="mt-5 [@media(max-height:560px)]:mt-3">
            <CompactScrubber />
          </div>
          <div className="mt-4 flex items-center gap-4">
            <button
              type="button"
              onClick={previous}
              aria-label="Previous"
              className="grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <BackwardIcon size={20} />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="grid size-12 place-items-center rounded-full bg-white text-black shadow-lg hover:scale-105 transition cursor-pointer"
            >
              {playing ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next"
              className="grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <ForwardIcon size={20} />
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'timeline') {
    const startIdx = Math.max(0, index);
    const items = queue.slice(startIdx, startIdx + 10);
    return (
      <div
        key="timeline"
        className={`relative flex h-full w-full flex-col items-center justify-center animate-fade-in ${safeStagePad}`}
        {...gestureHandlers}
      >
        {hintOverlay}
        <div className="flex max-h-full w-full max-w-[460px] flex-col rounded-[24px] sm:rounded-[26px] border border-white/12 bg-black/55 p-4 sm:p-5 shadow-2xl backdrop-blur-2xl">
          <div className="flex items-center justify-between gap-3 sm:gap-4 border-b border-white/10 pb-3.5 sm:pb-4">
            <div className="min-w-0 flex-1">
              <div className="truncate text-base sm:text-lg font-bold text-white">{nowPlaying.title}</div>
              <div className="truncate text-xs text-white/65">{nowPlaying.artist}</div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={previous}
                  aria-label="Previous"
                  className="grid size-8 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <BackwardIcon size={16} />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause' : 'Play'}
                  className="grid size-9 place-items-center rounded-full bg-key text-white hover:brightness-110 cursor-pointer"
                >
                  {playing ? <PauseIcon size={18} /> : <PlayIcon size={18} />}
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Next"
                  className="grid size-8 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <ForwardIcon size={16} />
                </button>
              </div>
            </div>
            <div className="size-16 sm:size-20 shrink-0 overflow-hidden rounded-[12px] sm:rounded-[14px] bg-white/10 shadow-md">
              {nowPlaying.artworkUrl ? (
                <img src={sizedArtwork(nowPlaying.artworkUrl, 160)} alt="" className="size-full object-cover" />
              ) : (
                <div className="grid size-full place-items-center text-white/40">
                  <LogoMark size={24} />
                </div>
              )}
            </div>
          </div>

          <div className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto pr-1 [scrollbar-width:none]">
            {items.map((entry, offset) => {
              const actualIdx = startIdx + offset;
              const isCurrent = actualIdx === index;
              return (
                <button
                  key={entry.entryId}
                  type="button"
                  onClick={() => jumpTo(actualIdx)}
                  className={`flex w-full items-center gap-3 rounded-[12px] px-3 py-2 text-left transition cursor-pointer ${
                    isCurrent ? 'bg-white/12 text-white' : 'text-white/70 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span
                    className={`size-2 shrink-0 rounded-full ${
                      isCurrent ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-white/25'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold">{entry.track.title}</div>
                    <div className="truncate text-[11px] opacity-70">
                      {entry.track.artists.map((a) => a.name).join(', ')}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'lyrics') {
    return (
      <div key="lyrics" className={`relative flex h-full w-full flex-col items-center animate-fade-in ${safeStagePad}`}>
        {hintOverlay}
        <div
          className="flex w-full max-w-[560px] shrink-0 flex-col items-center text-center touch-none select-none"
          {...gestureHandlers}
        >
          <div className="size-14 sm:size-20 [@media(max-height:560px)]:hidden overflow-hidden rounded-[12px] sm:rounded-[14px] bg-white/10 shadow-lg">
            {nowPlaying.artworkUrl ? (
              <img src={sizedArtwork(nowPlaying.artworkUrl, 160)} alt="" className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-white/40">
                <LogoMark size={24} />
              </div>
            )}
          </div>
          <h2 className="mt-2 truncate max-w-full text-sm sm:text-base font-bold text-white">{nowPlaying.title}</h2>
          <p className="truncate max-w-full text-xs text-white/65">{nowPlaying.artist}</p>
        </div>
        <div className="mt-2 sm:mt-3 min-h-0 w-full max-w-[680px] flex-1 overflow-hidden">
          <LyricsPanel variant="full" />
        </div>
      </div>
    );
  }

  // mode === 'bedside'
  const timeStr = clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const dateStr = clock
    .toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })
    .toUpperCase();

  return (
    <div
      key="bedside"
      className={`relative flex h-full w-full flex-col items-center justify-center overflow-y-auto overflow-x-hidden [scrollbar-width:none] animate-fade-in bg-black/75 ${safeStagePad} touch-none select-none`}
      {...gestureHandlers}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--keyColor, #f4b860) 16%, transparent) 0%, transparent 62%)',
        }}
      />
      {hintOverlay}
      <div className="my-auto flex w-full max-w-[360px] flex-col items-center text-center">
        <div
          className="text-[clamp(2.4rem,min(10vw,11dvh),4.5rem)] font-light tracking-tight text-amber-100/90 leading-none"
          style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
        >
          {timeStr}
        </div>
        <div className="mt-1.5 text-[10px] sm:text-[11px] font-semibold tracking-[0.2em] text-amber-200/45">{dateStr}</div>

        <div className="mt-5 [@media(max-height:660px)]:mt-3 size-[clamp(52px,11dvh,80px)] overflow-hidden rounded-full border border-amber-200/15 bg-amber-950/40 shadow-lg">
          {nowPlaying.artworkUrl ? (
            <img src={sizedArtwork(nowPlaying.artworkUrl, 160)} alt="" className="size-full object-cover opacity-85" />
          ) : (
            <div className="grid size-full place-items-center text-amber-200/40">
              <LogoMark size={24} />
            </div>
          )}
        </div>

        <h2 className="mt-4 w-full truncate text-base font-semibold text-amber-50">{nowPlaying.title}</h2>
        <p className="mt-0.5 w-full truncate text-xs text-amber-100/55">{nowPlaying.artist}</p>

        <div className="mt-5 w-full">
          <CompactScrubber
            trackClass="bg-amber-200/15"
            fillClass="bg-[#f4b860]"
            textClass="text-amber-100/45"
          />
        </div>

        <div className="mt-4 flex items-center justify-center gap-5">
          <button
            type="button"
            onClick={toggleShuffle}
            aria-label="Shuffle"
            className={`grid size-9 place-items-center rounded-full cursor-pointer ${
              shuffle ? 'text-[#f4b860]' : 'text-amber-100/50 hover:text-amber-100'
            }`}
          >
            <ShuffleIcon size={18} />
          </button>
          <button
            type="button"
            onClick={previous}
            aria-label="Previous"
            className="grid size-10 place-items-center rounded-full text-amber-100/80 hover:bg-white/10 cursor-pointer"
          >
            <BackwardIcon size={22} />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="grid size-13 place-items-center rounded-full bg-[#f4b860] text-[#1a1309] shadow-[0_8px_24px_rgba(244,184,96,0.3)] hover:scale-105 transition cursor-pointer"
          >
            {playing ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next"
            className="grid size-10 place-items-center rounded-full text-amber-100/80 hover:bg-white/10 cursor-pointer"
          >
            <ForwardIcon size={22} />
          </button>
          <button
            type="button"
            onClick={cycleRepeat}
            aria-label="Repeat"
            className={`grid size-9 place-items-center rounded-full cursor-pointer ${
              repeat !== 'off' ? 'text-[#f4b860]' : 'text-amber-100/50 hover:text-amber-100'
            }`}
          >
            {repeat === 'one' ? <RepeatOneIcon size={18} /> : <RepeatIcon size={18} />}
          </button>
        </div>
      </div>
    </div>
  );
}
