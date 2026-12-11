import { LayoutTemplate, Moon, Palette, PictureInPicture, Share2, Sliders, SlidersHorizontal } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Menu, MenuHeader, MenuItem } from '@/components/Menu';
import {
  BackwardIcon,
  ForwardIcon,
  LyricsActiveIcon,
  LyricsIcon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  RepeatOneIcon,
  ShuffleIcon,
  UpNextIcon,
} from '@/components/icons/Transport';
import { FavoriteButton } from '@/components/music/FavoriteButton';
import { TrackMenu } from '@/components/music/TrackMenu';
import { isIosDevice } from '@/lib/platform';
import { usePlayer } from '@/state/player';
import { formatSleepTimerRemaining, useSleepTimer } from '@/state/sleepTimer';
import { FULLSCREEN_PLAYER_MODES, PLAYER_STYLES, useUi } from '@/state/ui';
import { Lcd } from './Lcd';
import { usePlayerGestures } from './usePlayerGestures';
import { fadeForVolume, VolumeControl } from './VolumeControl';

const control =
  'grid place-items-center rounded-full disabled:opacity-35 transition-[transform,background-color,color,opacity] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-108 active:scale-92';
// Shuffle and repeat: secondary, and the key colour when on, as Apple's toggles.
const toggle = `${control} size-7 text-secondary aria-pressed:text-key aria-pressed:bg-key/12 hover:bg-primary/8`;
const transport = `${control} size-8 text-primary hover:bg-primary/8`;
const primaryTransport = `${control} size-8 bg-primary/10 text-primary hover:bg-primary/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]`;
const action =
  'grid size-7 place-items-center rounded-full text-primary aria-pressed:text-key aria-pressed:bg-key/12 hover:bg-primary/8 transition-[transform,background-color,color] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:scale-108 active:scale-92';
// The actions the volume level slides in over: they fade out while it's open.
const fading = `${action} ${fadeForVolume}`;

const ios = isIosDevice();
// made by TheRedDragon

/** Sleek contextual popover for audio and UI tools on landscape/compact views. */
function QuickToolsMenu({ className }: { className?: string }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const setSleepTimerOpen = useUi((s) => s.setSleepTimerOpen);
  const setEqualizerOpen = useUi((s) => s.setEqualizerOpen);
  const setThemeModalOpen = useUi((s) => s.setThemeModalOpen);
  const toggleMiniPlayer = useUi((s) => s.toggleMiniPlayer);
  const miniPlayerOpen = useUi((s) => s.miniPlayerOpen);
  const playerStyle = useUi((s) => s.playerStyle);
  const setPlayerStyle = useUi((s) => s.setPlayerStyle);
  const timerPreset = useSleepTimer((s) => s.preset);
  const timerRemainingSec = useSleepTimer((s) => s.remainingSec);
  const close = useCallback(() => setAnchor(null), []);

  const cyclePlayerStyle = () => {
    const idx = PLAYER_STYLES.findIndex((s) => s.id === playerStyle);
    const next = PLAYER_STYLES[(idx + 1) % PLAYER_STYLES.length]!;
    setPlayerStyle(next.id);
  };

  return (
    <>
      <button
        className={`${className} relative`}
        aria-label="Audio & Display Tools"
        title="Audio & Display Tools"
        aria-haspopup="menu"
        aria-expanded={anchor !== null}
        data-open={anchor !== null || undefined}
        onClick={(e) => {
          e.stopPropagation();
          setAnchor(anchor ? null : e.currentTarget);
        }}
      >
        <SlidersHorizontal size={16} />
        {timerPreset !== 'off' && (
          <span className="absolute top-1 right-0.5 size-1.5 rounded-full bg-key" />
        )}
      </button>
      {anchor && (
        <Menu anchor={anchor} placement="above-end" onClose={close} label="Audio & Playback Tools">
          <MenuHeader>Audio & Display</MenuHeader>
          <MenuItem
            icon={<Moon size={15} />}
            onSelect={() => {
              close();
              setSleepTimerOpen(true);
            }}
            trailing={
              timerPreset !== 'off' ? (
                <span className="text-key text-xs font-semibold uppercase">{timerPreset}</span>
              ) : undefined
            }
          >
            Sleep Timer
          </MenuItem>
          <MenuItem
            icon={<Sliders size={15} />}
            onSelect={() => {
              close();
              setEqualizerOpen(true);
            }}
          >
            Equalizer & Bass
          </MenuItem>
          <MenuItem
            icon={<Palette size={15} />}
            onSelect={() => {
              close();
              setThemeModalOpen(true);
            }}
          >
            Themes & Colors
          </MenuItem>
          <MenuItem
            icon={<LayoutTemplate size={15} />}
            onSelect={() => {
              cyclePlayerStyle();
            }}
            trailing={
              <span className="text-key text-xs font-semibold">
                {PLAYER_STYLES.find((s) => s.id === playerStyle)?.label ?? playerStyle}
              </span>
            }
          >
            Player Style
          </MenuItem>
          <MenuItem
            icon={<PictureInPicture size={15} />}
            onSelect={() => {
              close();
              toggleMiniPlayer();
            }}
          >
            {miniPlayerOpen ? 'Close Mini Player' : 'Mini Player'}
          </MenuItem>
        </Menu>
      )}
    </>
  );
}

/** The floating glass player pill (iPad 768px+ & Desktop). */
export function PlayerBar() {
  const sidePanel = useUi((s) => s.sidePanel);
  const toggleSidePanel = useUi((s) => s.toggleSidePanel);
  const setSleepTimerOpen = useUi((s) => s.setSleepTimerOpen);
  const setEqualizerOpen = useUi((s) => s.setEqualizerOpen);
  const setThemeModalOpen = useUi((s) => s.setThemeModalOpen);
  const toggleMiniPlayer = useUi((s) => s.toggleMiniPlayer);
  const miniPlayerOpen = useUi((s) => s.miniPlayerOpen);
  const playerStyle = useUi((s) => s.playerStyle);
  const setPlayerStyle = useUi((s) => s.setPlayerStyle);
  const timerPreset = useSleepTimer((s) => s.preset);
  const timerRemainingSec = useSleepTimer((s) => s.remainingSec);
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? null);
  // The queue's entry for what's playing: the track menu needs the full track.
  const track = usePlayer((s) => {
    const entry = s.queue[s.index]?.track;
    return entry && entry.videoId === s.nowPlaying?.videoId ? entry : null;
  });
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  const shuffle = usePlayer((s) => s.shuffle);
  const repeat = usePlayer((s) => s.repeat);
  const setFullScreen = useUi((s) => s.setFullScreen);
  const fullScreenPlayerMode = useUi((s) => s.fullScreenConfig.playerMode ?? 'classic');
  const activeModeLabel =
    FULLSCREEN_PLAYER_MODES.find((m) => m.id === fullScreenPlayerMode)?.label ?? 'Classic';
  const { togglePlay, next, previous, toggleShuffle, cycleRepeat } = usePlayer.getState();
  const [volumeOpen, setVolumeOpen] = useState(false);
  const isPanelOpen = sidePanel !== null;
  const { gestureHint, gestureHandlers } = usePlayerGestures({
    enabled: hasTrack,
    onSwipeUp: () => {
      setFullScreen(true);
      return 'Full Screen';
    },
    onSwipeDown: () => {
      toggleSidePanel('lyrics');
      return sidePanel === 'lyrics' ? 'Lyrics Closed' : 'Lyrics';
    },
  });

  const styleClasses = {
    apple: 'h-(--player-pill-height) w-[min(840px,100%)] max-w-[840px] rounded-pill',
    compact: 'h-[48px] md:h-[50px] w-[min(680px,100%)] max-w-[680px] rounded-pill',
    dock: 'h-[56px] md:h-[60px] w-[min(1080px,100%)] max-w-[1080px] rounded-[18px] border border-white/15',
    neon: 'h-(--player-pill-height) w-[min(840px,100%)] max-w-[840px] rounded-pill border border-key/50 shadow-[0_0_28px_-4px_color-mix(in_srgb,var(--keyColor)_45%,transparent)]',
  }[playerStyle];

  return (
    // The side panel overlays the page; the pill re-centres on lg+ screens without crushing iPad Portrait.
    <div
      className="pointer-events-none absolute right-(--safe-right) bottom-[calc(var(--player-bottom-offset)+var(--safe-bottom))] left-[calc(var(--web-navigation-width)+var(--safe-left))] z-[calc(var(--z-web-chrome)-1)] flex justify-center px-2.5 md:px-4 transition-[padding-inline-end] duration-(--duration-panel) ease-panel md:data-[panel-open=true]:pe-[calc(var(--side-panel-width)+16px)] lg:data-[panel-open=true]:pe-[calc(var(--side-panel-width)+20px)] max-md:hidden"
      data-panel-open={isPanelOpen}
    >
      <div
        className={`glass-pill group/pill pointer-events-auto relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center overflow-hidden px-3 md:px-3.5 lg:px-4 transition-[width,height,border-radius,box-shadow] duration-300 touch-none select-none ${styleClasses}`}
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
        <div className="flex shrink-0 items-center justify-between pr-1.5 lg:pr-2.5">
          <button className={`${toggle} max-lg:hidden`} aria-label="Shuffle" aria-pressed={shuffle} onClick={toggleShuffle}>
            <ShuffleIcon size={26} />
          </button>
          <div className="flex items-center gap-0.5 lg:gap-1.5">
            <button className={transport} disabled={!hasTrack} aria-label="Previous" onClick={previous}>
              <BackwardIcon size={24} />
            </button>
            <button className={primaryTransport} disabled={!hasTrack} aria-label={playing ? 'Pause' : 'Play'} onClick={togglePlay}>
              {playing ? <PauseIcon size={24} /> : <PlayIcon size={24} />}
            </button>
            <button className={transport} disabled={!hasTrack} aria-label="Next" onClick={next}>
              <ForwardIcon size={24} />
            </button>
          </div>
          <button
            className={`${toggle} max-lg:hidden`}
            aria-label={repeat === 'one' ? 'Repeat one' : repeat === 'all' ? 'Repeat all' : 'Repeat'}
            aria-pressed={repeat !== 'off'}
            onClick={cycleRepeat}
          >
            {repeat === 'one' ? <RepeatOneIcon size={26} /> : <RepeatIcon size={26} />}
          </button>
        </div>

        <div className="flex h-full min-w-0 flex-1 items-center gap-2 overflow-hidden px-2.5 md:px-3 lg:px-3.5">
          {playing && hasTrack && (
            <span
              aria-hidden="true"
              className="hidden sm:flex h-3.5 shrink-0 items-end gap-[2px] opacity-85"
              title="Playing"
            >
              <span className="w-[2.5px] rounded-full bg-key animate-pulse" style={{ height: '55%', animationDuration: '680ms' }} />
              <span className="w-[2.5px] rounded-full bg-key animate-pulse" style={{ height: '100%', animationDuration: '520ms' }} />
              <span className="w-[2.5px] rounded-full bg-key animate-pulse" style={{ height: '70%', animationDuration: '760ms' }} />
            </span>
          )}
          <div className="h-full min-w-0 flex-1">
            <Lcd />
          </div>
        </div>

        <div
          className="group/actions relative flex shrink-0 items-center justify-end gap-1.5 lg:gap-[9px]"
          data-volume-open={volumeOpen || undefined}
          onPointerLeave={() => setVolumeOpen(false)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setVolumeOpen(false);
          }}
        >
          <FavoriteButton videoId={videoId} className={`${fading} max-lg:hidden`} />
          {track && <TrackMenu track={track} className={`${fading} max-lg:hidden`} placement="above-end" />}

          {/* Quick Tools menu button: shown on compact/landscape or when side panel is open */}
          <div className={isPanelOpen ? 'flex' : 'flex xl:hidden'}>
            <QuickToolsMenu className={fading} />
          </div>

          {/* Direct tool buttons: shown on wide screens when side panel is closed */}
          <div className={isPanelOpen ? 'hidden' : 'hidden xl:flex items-center gap-[7px] sm:gap-[9px]'}>
            {timerPreset !== 'off' ? (
              <button
                className="flex h-7 items-center gap-1 rounded-full bg-key/15 px-2.5 text-[11px] font-semibold text-key transition hover:bg-key/25 cursor-pointer"
                aria-label="Sleep Timer Active"
                title="Sleep Timer — click to adjust"
                onClick={() => setSleepTimerOpen(true)}
              >
                <Moon size={12} />
                <span className="font-mono">{formatSleepTimerRemaining(timerRemainingSec, timerPreset)}</span>
              </button>
            ) : (
              <button
                className={`${fading} relative`}
                aria-label="Sleep Timer"
                title="Sleep Timer"
                onClick={() => setSleepTimerOpen(true)}
              >
                <Moon size={16} />
              </button>
            )}
            <button
              className={fading}
              aria-label="Equalizer"
              title="Equalizer & Bass Boost"
              onClick={() => setEqualizerOpen(true)}
            >
              <Sliders size={16} />
            </button>
            <button
              className={fading}
              aria-label="Theme & Colors"
              title="Themes & Colors"
              onClick={() => setThemeModalOpen(true)}
            >
              <Palette size={16} />
            </button>
            <button
              className={fading}
              aria-label="Switch Player Style"
              title={`Player Style: ${PLAYER_STYLES.find((s) => s.id === playerStyle)?.label ?? playerStyle} (click to switch)`}
              aria-pressed={playerStyle !== 'apple'}
              onClick={() => {
                const idx = PLAYER_STYLES.findIndex((s) => s.id === playerStyle);
                setPlayerStyle(PLAYER_STYLES[(idx + 1) % PLAYER_STYLES.length]!.id);
              }}
            >
              <LayoutTemplate size={16} />
            </button>
            <button
              className={fading}
              aria-label="Mini Player"
              title="Floating Mini Player"
              aria-pressed={miniPlayerOpen}
              onClick={toggleMiniPlayer}
            >
              <PictureInPicture size={16} />
            </button>
            {hasTrack && (
              <button
                className="hidden 2xl:flex h-6 items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2 text-[10px] font-semibold text-secondary transition hover:bg-white/15 hover:text-primary active:scale-95 cursor-pointer"
                aria-label={`Open Full Screen (${activeModeLabel})`}
                title={`Open Full Screen Player (${activeModeLabel} mode)`}
                onClick={() => setFullScreen(true)}
              >
                <span className="size-1.5 rounded-full bg-key" />
                <span>{activeModeLabel}</span>
              </button>
            )}
          </div>

          {/* Always here: the panel itself says whether this track has lyrics, and from where. */}
          {track && (
            <button
              className={fading}
              aria-label="Share Song & Lyrics"
              title="Share Song & Lyrics Card"
              onClick={() => useUi.getState().setShareTrack(track)}
            >
              <Share2 size={16} />
            </button>
          )}
          <button className={fading} aria-label="Lyrics" aria-pressed={sidePanel === 'lyrics'} onClick={() => toggleSidePanel('lyrics')}>
            {sidePanel === 'lyrics' ? <LyricsActiveIcon size={18} /> : <LyricsIcon size={18} />}
          </button>
          <button
            className={fading}
            aria-label="Up Next"
            aria-pressed={sidePanel === 'up-next'}
            onClick={() => toggleSidePanel('up-next')}
          >
            <UpNextIcon size={18} />
          </button>
          {!ios && <VolumeControl open={volumeOpen} onOpen={() => setVolumeOpen(true)} className={action} />}
        </div>
      </div>
    </div>
  );
}
