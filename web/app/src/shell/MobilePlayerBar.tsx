import { useEffect, useRef } from 'react';
import { ForwardIcon, PauseIcon, PlayIcon } from '@/components/icons/Transport';
import { LogoMark } from '@/components/icons/LogoMark';
import { AudioVisualizer } from '@/components/music/AudioVisualizer';
import { VideoSurface } from '@/components/music/VideoSurface';
import { sizedArtwork } from '@/lib/artwork';
import { getPlayhead, usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { useHasVideo } from '@/state/video';
import { usePlayerGestures } from './usePlayerGestures';
// made by TheRedDragon

/**
 * Floating iPhone / compact-iPad Split-View mini-player pill (< 768px),
 * positioned safely above the iOS home indicator.
 */
export function MobilePlayerBar() {
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const status = usePlayer((s) => s.status);
  const playing = status === 'playing' || status === 'buffering';
  const { togglePlay, next } = usePlayer.getState();
  const setFullScreen = useUi((s) => s.setFullScreen);
  const playerStyle = useUi((s) => s.playerStyle);
  const visualizerMode = useUi((s) => s.visualizerMode);
  const showViz = visualizerMode !== 'off';
  const video = useHasVideo(nowPlaying?.videoId);
  const barRef = useRef<HTMLDivElement>(null);
  const { gestureHint, shouldSuppressClick, gestureHandlers } = usePlayerGestures({
    enabled: nowPlaying !== null,
    allowInsideButtons: true,
    onSwipeUp: () => {
      setFullScreen(true);
      return 'Full Screen';
    },
  });

  useEffect(() => {
    let raf = 0;
    let lastUpdate = 0;
    const tick = (now = 0) => {
      const el = barRef.current;
      if (el && (now === 0 || now - lastUpdate >= 66)) {
        lastUpdate = now;
        const head = getPlayhead();
        const dur = nowPlaying?.durationSec ?? 0;
        const ratio = head && dur > 0 ? Math.max(0, Math.min(1, head.sec / dur)) : 0;
        el.style.transform = `scaleX(${ratio})`;
      }
      if (playing) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [nowPlaying?.videoId, nowPlaying?.durationSec, playing, status]);

  if (!nowPlaying) return null;

  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--mobile-tab-bar-height)+var(--safe-bottom)+8px)] z-[calc(var(--z-web-chrome)-1)] hidden px-3 max-md:flex max-md:justify-center"
      style={{
        paddingLeft: 'max(12px, var(--safe-left))',
        paddingRight: 'max(12px, var(--safe-right))',
      }}
    >
      <div
        className={`glass-pill pointer-events-auto relative flex w-full max-w-[540px] items-center gap-2.5 overflow-hidden pr-1.5 pl-2.5 transition-all duration-300 touch-none select-none ${
          playerStyle === 'compact'
            ? 'h-[50px] rounded-full'
            : playerStyle === 'dock'
              ? 'h-(--mini-player-height) rounded-[12px] border border-white/15'
              : playerStyle === 'neon'
                ? 'h-(--mini-player-height) rounded-[18px] border border-key/50 shadow-[0_0_24px_-4px_color-mix(in_srgb,var(--keyColor)_48%,transparent)]'
                : 'h-(--mini-player-height) rounded-[18px]'
        }`}
        data-player-style={playerStyle}
        role="region"
        aria-label="Player"
        {...gestureHandlers}
      >
        {gestureHint && (
          <div
            className="pointer-events-none absolute top-1 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-2.5 py-0.5 text-[11px] font-medium text-white shadow-sm backdrop-blur-md"
            aria-live="polite"
          >
            {gestureHint}
          </div>
        )}
        <button
          className="flex min-w-0 flex-1 items-center gap-2.5 text-start"
          aria-label={`Open full screen player for ${nowPlaying.title}`}
          onClick={() => {
            if (!shouldSuppressClick()) setFullScreen(true);
          }}
        >
          <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-[7px] bg-joe [@media(orientation:landscape)_and_(max-height:540px)]:size-8">
            {nowPlaying.artworkUrl ? (
              <img
                src={sizedArtwork(nowPlaying.artworkUrl, 80)}
                alt=""
                referrerPolicy="no-referrer"
                decoding="async"
                className="size-full object-cover"
              />
            ) : (
              <LogoMark size={20} className="text-tertiary" />
            )}
            {video && <VideoSurface className="absolute inset-0" />}
            {playing && !video && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid place-items-center bg-black/35"
              >
                <span className="flex h-3 items-end gap-[2px]">
                  <span className="w-[2px] rounded-full bg-white animate-pulse" style={{ height: '55%', animationDuration: '680ms' }} />
                  <span className="w-[2px] rounded-full bg-white animate-pulse" style={{ height: '100%', animationDuration: '520ms' }} />
                  <span className="w-[2px] rounded-full bg-white animate-pulse" style={{ height: '70%', animationDuration: '760ms' }} />
                </span>
              </span>
            )}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate type-body-emphasized text-primary">{nowPlaying.title || 'Loading…'}</span>
            <span className="truncate type-callout text-secondary">
              {status === 'error' ? usePlayer.getState().error : nowPlaying.artist || (status === 'loading' ? 'Loading…' : '')}
            </span>
          </span>
        </button>

        {showViz && (
          <div className="pointer-events-none hidden h-7 w-14 shrink-0 overflow-hidden rounded-[6px] sm:block" aria-hidden="true">
            <AudioVisualizer barCount={12} className="h-full w-full" />
          </div>
        )}

        <div className="flex shrink-0 items-center" data-no-gesture>
          <button
            className="grid size-11 place-items-center rounded-full text-primary active:scale-90 [@media(orientation:landscape)_and_(max-height:540px)]:size-9"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={togglePlay}
          >
            {playing ? <PauseIcon size={26} /> : <PlayIcon size={26} />}
          </button>
          <button
            className="grid size-11 place-items-center rounded-full text-primary active:scale-90 disabled:opacity-40 [@media(orientation:landscape)_and_(max-height:540px)]:size-9"
            aria-label="Next"
            disabled={!nowPlaying}
            onClick={next}
          >
            <ForwardIcon size={24} />
          </button>
        </div>

        <div
          className={`pointer-events-none absolute bottom-0 h-[2.5px] overflow-hidden rounded-full bg-white/15 ${
            playerStyle === 'compact' ? 'inset-x-5' : 'inset-x-3'
          }`}
          aria-hidden="true"
        >
          <div
            ref={barRef}
            className="size-full origin-left bg-key shadow-[0_0_8px_var(--keyColor)]"
            style={{ transform: 'scaleX(0)' }}
          />
        </div>
      </div>
    </div>
  );
}
