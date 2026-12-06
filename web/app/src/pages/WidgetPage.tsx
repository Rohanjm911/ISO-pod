import { Check, Copy, Disc3, ExternalLink, Heart, Maximize2, Radio, Smartphone, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { PrefetchLink } from '@/components/PrefetchLink';
import { BackwardIcon, ForwardIcon, LyricsActiveIcon, LyricsIcon, PauseIcon, PlayIcon } from '@/components/icons/Transport';
import { LogoMark } from '@/components/icons/LogoMark';
import { buildMoodMixTracks, MOOD_MIXES, type MoodMixId } from '@/data/music/genreRadio';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { sizedArtwork } from '@/lib/artwork';
import { useLiveLyricLine } from '@/shell/Lcd';
import { usePlayer } from '@/state/player';
import { usePlayerGestures } from '@/shell/usePlayerGestures';
import { useUi } from '@/state/ui';

type WidgetMode = 'player' | 'compact' | 'lyrics' | 'library' | 'moods';
const WIDGET_LYRICS_KEY = 'isopod:widget-show-lyrics';

export default function WidgetPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawMode = searchParams.get('mode');
  const initialMode: WidgetMode =
    rawMode === 'moods' || rawMode === 'compact' || rawMode === 'lyrics' || rawMode === 'library'
      ? rawMode
      : 'player';
  const [mode, setMode] = useState<WidgetMode>(initialMode);
  const [showLyrics, setShowLyrics] = useState<boolean>(() => {
    const param = searchParams.get('lyrics');
    if (param === '1' || param === '0') return param === '1';
    try {
      return localStorage.getItem(WIDGET_LYRICS_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [loadingMood, setLoadingMood] = useState<MoodMixId | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const status = usePlayer((s) => s.status);
  const playing = status === 'playing' || status === 'buffering';
  const liveLyric = useLiveLyricLine(nowPlaying?.videoId ?? null, playing);
  const favorites = useLocalLibrary((s) => s.favorites);
  const recentTracks = useLocalLibrary((s) => s.recentTracks);
  const quickPlayTracks = [...favorites, ...recentTracks]
    .filter((t, idx, arr) => arr.findIndex((x) => x.videoId === t.videoId) === idx)
    .slice(0, 6);
  const { togglePlay, next, previous, playTracks } = usePlayer.getState();
  const setFullScreen = useUi((s) => s.setFullScreen);
  const setEqualizerOpen = useUi((s) => s.setEqualizerOpen);

  useEffect(() => {
    try {
      localStorage.setItem(WIDGET_LYRICS_KEY, showLyrics ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [showLyrics]);

  const { gestureHint, gestureHandlers } = usePlayerGestures({
    enabled: nowPlaying !== null,
    onSwipeUp: () => {
      setFullScreen(true);
      return 'Full Screen';
    },
  });

  const switchMode = (nextMode: WidgetMode) => {
    setMode(nextMode);
    setSearchParams({ mode: nextMode, lyrics: showLyrics ? '1' : '0' }, { replace: true });
  };

  const toggleLyrics = () => {
    const next = !showLyrics;
    setShowLyrics(next);
    setSearchParams({ mode, lyrics: next ? '1' : '0' }, { replace: true });
  };

  const handleMoodPlay = async (moodId: MoodMixId) => {
    setLoadingMood(moodId);
    try {
      const { title, tracks } = await buildMoodMixTracks(moodId);
      if (tracks.length > 0) {
        playTracks(tracks, 0, { title, type: 'library', id: `mood-${moodId}` });
      }
    } finally {
      setLoadingMood(null);
    }
  };

  const copyWidgetUrl = async () => {
    const url = `${window.location.origin}/widget?mode=${mode}&lyrics=${showLyrics ? '1' : '0'}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto max-w-[680px] animate-fade-in px-4 pb-12 sm:px-6">
      <PageHeader title="Home-Screen Widgets" />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-divider/70 bg-quinary/80 p-1 backdrop-blur-md">
          {(
            [
              { id: 'player', label: 'Now Playing' },
              { id: 'compact', label: 'Square Mini' },
              { id: 'lyrics', label: 'Live Lyrics' },
              { id: 'library', label: 'Quick Play' },
              { id: 'moods', label: 'Mood Mixes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchMode(tab.id)}
              className={`rounded-full px-3 py-1.5 type-caption font-semibold transition cursor-pointer ${
                mode === tab.id ? 'bg-key text-white' : 'text-secondary hover:text-primary'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void copyWidgetUrl()}
          className="inline-flex items-center gap-1.5 rounded-full border border-divider bg-quinary px-3.5 py-1.5 type-caption font-medium text-secondary hover:text-primary cursor-pointer"
        >
          {copiedUrl ? <Check size={14} className="text-key" /> : <Copy size={14} />}
          <span>{copiedUrl ? 'Copied Widget URL' : 'Copy Widget URL'}</span>
        </button>
      </div>

      {/* Live Widget Preview / Standalone Widget Surface */}
      {mode === 'compact' ? (
        <section
          aria-label="Compact Square Mini Widget"
          className="glass-material relative mx-auto aspect-square w-full max-w-[300px] overflow-hidden rounded-[28px] border border-white/15 shadow-glass touch-pan-y select-none"
          {...gestureHandlers}
        >
          {nowPlaying?.artworkUrl ? (
            <img
              src={sizedArtwork(nowPlaying.artworkUrl, 360)}
              alt=""
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center bg-quinary text-tertiary">
              <LogoMark size={48} />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/20" />
          {gestureHint && (
            <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
              {gestureHint}
            </div>
          )}
          <div className="relative z-10 flex h-full flex-col justify-between p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/90 backdrop-blur-md">
                <Disc3 size={11} className={playing ? 'animate-spin' : ''} />
                <span>{playing ? 'Playing' : 'ISO pod'}</span>
              </span>
              {nowPlaying && (
                <button
                  type="button"
                  onClick={() => setFullScreen(true)}
                  aria-label="Open Full Screen"
                  className="grid size-8 place-items-center rounded-full bg-black/45 text-white/90 backdrop-blur-md hover:bg-black/65 cursor-pointer"
                >
                  <Maximize2 size={14} />
                </button>
              )}
            </div>
            <div>
              <h2 className="truncate text-[16px] font-semibold text-white">
                {nowPlaying?.title || 'Nothing Playing'}
              </h2>
              <p className="truncate text-[12px] text-white/75">
                {nowPlaying?.artist || 'Tap Mood Mixes to start'}
              </p>
              <div className="mt-3 flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={!nowPlaying}
                  onClick={previous}
                  aria-label="Previous"
                  className="grid size-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/25 disabled:opacity-40 cursor-pointer"
                >
                  <BackwardIcon size={18} />
                </button>
                <button
                  type="button"
                  disabled={!nowPlaying}
                  onClick={togglePlay}
                  aria-label={playing ? 'Pause' : 'Play'}
                  className="grid size-11 place-items-center rounded-full bg-key text-white shadow-md transition hover:brightness-110 disabled:opacity-40 cursor-pointer"
                >
                  {playing ? <PauseIcon size={20} /> : <PlayIcon size={20} />}
                </button>
                <button
                  type="button"
                  disabled={!nowPlaying}
                  onClick={next}
                  aria-label="Next"
                  className="grid size-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur-md transition hover:bg-white/25 disabled:opacity-40 cursor-pointer"
                >
                  <ForwardIcon size={18} />
                </button>
              </div>
            </div>
          </div>
        </section>
      ) : mode === 'lyrics' ? (
        <section
          aria-label="Live Lyrics Card Widget"
          className="glass-material relative overflow-hidden rounded-[26px] border border-white/15 p-5 shadow-glass touch-pan-y select-none"
          {...gestureHandlers}
        >
          {nowPlaying?.artworkUrl && (
            <img
              src={sizedArtwork(nowPlaying.artworkUrl, 60)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-25 blur-2xl"
            />
          )}
          {gestureHint && (
            <div className="pointer-events-none absolute top-2.5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
              {gestureHint}
            </div>
          )}
          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="size-12 shrink-0 overflow-hidden rounded-[10px] bg-quinary">
                {nowPlaying?.artworkUrl ? (
                  <img src={sizedArtwork(nowPlaying.artworkUrl, 120)} alt="" className="size-full object-cover" />
                ) : (
                  <div className="grid size-full place-items-center text-tertiary">
                    <LogoMark size={20} />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate type-callout-medium text-primary">
                  {nowPlaying?.title || 'Live Lyrics Widget'}
                </div>
                <div className="truncate type-caption text-secondary">
                  {nowPlaying?.artist || 'Play a song to sync lyrics'}
                </div>
              </div>
              <button
                type="button"
                disabled={!nowPlaying}
                onClick={togglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="grid size-10 shrink-0 place-items-center rounded-full bg-key text-white shadow-sm transition hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                {playing ? <PauseIcon size={19} /> : <PlayIcon size={19} />}
              </button>
            </div>

            <div className="mt-4 min-h-[96px] flex flex-col justify-center rounded-[18px] border border-white/10 bg-black/25 px-4 py-4">
              {liveLyric ? (
                <div key={liveLyric.key} className="animate-fade-in space-y-1">
                  <p className="text-[18px] sm:text-[20px] font-semibold leading-snug text-primary">
                    <span className="mr-2 text-key">♪</span>
                    {liveLyric.text}
                  </p>
                  {liveLyric.translation && (
                    <p className="text-[13px] leading-snug text-secondary">{liveLyric.translation}</p>
                  )}
                </div>
              ) : (
                <p className="text-center text-sm text-tertiary">
                  {nowPlaying ? 'Listening for synced lyrics…' : 'Start playback to display live lyrics here.'}
                </p>
              )}
            </div>
          </div>
        </section>
      ) : mode === 'library' ? (
        <section
          aria-label="Favorites and Recent Quick-Play Widget"
          className="glass-material rounded-[26px] border border-white/15 p-5 shadow-glass"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Heart size={16} className="text-key" />
              <h2 className="type-title-3 text-primary">Favorites &amp; Recent Quick-Play</h2>
            </div>
            <PrefetchLink to="/library" className="inline-flex items-center gap-1 type-caption text-key hover:underline">
              <span>Library</span>
              <ExternalLink size={12} />
            </PrefetchLink>
          </div>
          {quickPlayTracks.length === 0 ? (
            <div className="rounded-[16px] border border-white/10 bg-white/[0.04] px-4 py-6 text-center text-sm text-secondary">
              Play or favorite a few tracks first — they will appear here for 1-tap playback.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {quickPlayTracks.map((track, idx) => (
                <button
                  key={track.videoId}
                  type="button"
                  onClick={() =>
                    playTracks(quickPlayTracks, idx, { title: 'Quick-Play Widget', type: 'library', id: 'widget-quick' })
                  }
                  className="group flex items-center gap-2.5 rounded-[16px] border border-white/10 bg-white/[0.05] p-2.5 text-left transition hover:bg-white/[0.1] cursor-pointer"
                >
                  <div className="relative size-11 shrink-0 overflow-hidden rounded-[10px] bg-quinary">
                    {track.thumbnail ? (
                      <img src={sizedArtwork(track.thumbnail, 120)} alt="" className="size-full object-cover" />
                    ) : (
                      <div className="grid size-full place-items-center text-tertiary">
                        <LogoMark size={18} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate type-callout-medium text-primary">{track.title}</div>
                    <div className="truncate type-caption-2 text-tertiary">
                      {track.artists.map((a) => a.name).join(', ') || 'Unknown'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      ) : mode === 'player' ? (
        <section
          aria-label="Now Playing Widget"
          className="glass-material relative overflow-hidden rounded-[26px] border border-white/15 p-4 sm:p-5 shadow-glass touch-pan-y select-none"
          {...gestureHandlers}
        >
          {gestureHint && (
            <div className="pointer-events-none absolute top-2.5 left-1/2 z-20 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3 py-0.5 text-[11px] font-medium text-white backdrop-blur-md">
              {gestureHint}
            </div>
          )}

          <div className="flex items-center gap-4">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-[16px] bg-quinary shadow-md sm:size-24">
              {nowPlaying?.artworkUrl ? (
                <img
                  src={sizedArtwork(nowPlaying.artworkUrl, 240)}
                  alt=""
                  className="size-full object-cover"
                />
              ) : (
                <div className="grid size-full place-items-center text-tertiary">
                  <LogoMark size={32} />
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-key">
                <Disc3 size={13} className={playing ? 'animate-spin' : ''} />
                <span>{playing ? 'Now Playing' : nowPlaying ? 'Paused' : 'Ready'}</span>
              </div>
              <h2 className="mt-1 truncate type-title-3 text-primary">
                {nowPlaying?.title || 'Nothing Playing Yet'}
              </h2>
              <p className="truncate type-callout text-secondary">
                {nowPlaying?.artist || 'Tap Mood Mixes or open Home to start music'}
              </p>
            </div>
          </div>

          {showLyrics && (
            <div className="mt-4 rounded-[14px] border border-white/10 bg-white/[0.04] px-3.5 py-2.5 animate-fade">
              {liveLyric ? (
                <div key={liveLyric.key} className="animate-fade-in">
                  <div className="text-[13px] font-medium leading-snug text-primary">
                    <span className="mr-1.5 text-key">♪</span>
                    {liveLyric.text}
                  </div>
                  {liveLyric.translation && (
                    <div className="mt-0.5 text-[11px] leading-snug text-secondary">{liveLyric.translation}</div>
                  )}
                </div>
              ) : (
                <div className="text-[12px] text-tertiary">
                  {nowPlaying ? 'Listening for synced lyrics…' : 'Play a song to see live lyrics here.'}
                </div>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-4">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                disabled={!nowPlaying}
                onClick={previous}
                aria-label="Previous"
                className="grid size-10 sm:size-11 place-items-center rounded-full bg-white/8 text-primary transition hover:bg-white/15 disabled:opacity-40 cursor-pointer"
              >
                <BackwardIcon size={20} />
              </button>
              <button
                type="button"
                disabled={!nowPlaying}
                onClick={togglePlay}
                aria-label={playing ? 'Pause' : 'Play'}
                className="grid size-11 sm:size-12 place-items-center rounded-full bg-key text-white shadow-sm transition hover:brightness-110 disabled:opacity-40 cursor-pointer"
              >
                {playing ? <PauseIcon size={22} /> : <PlayIcon size={22} />}
              </button>
              <button
                type="button"
                disabled={!nowPlaying}
                onClick={next}
                aria-label="Next"
                className="grid size-10 sm:size-11 place-items-center rounded-full bg-white/8 text-primary transition hover:bg-white/15 disabled:opacity-40 cursor-pointer"
              >
                <ForwardIcon size={20} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={showLyrics}
                onClick={toggleLyrics}
                title={showLyrics ? 'Hide Lyrics in Widget' : 'Show Lyrics in Widget'}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 type-caption font-medium transition cursor-pointer ${
                  showLyrics
                    ? 'border-key/50 bg-key/15 text-key'
                    : 'border-white/12 bg-white/6 text-secondary hover:text-primary'
                }`}
              >
                {showLyrics ? <LyricsActiveIcon size={15} /> : <LyricsIcon size={15} />}
                <span>Lyrics</span>
              </button>
              <button
                type="button"
                onClick={() => setEqualizerOpen(true)}
                className="rounded-full border border-white/12 bg-white/6 px-3 py-1.5 type-caption font-medium text-secondary hover:text-primary cursor-pointer"
              >
                EQ
              </button>
              {nowPlaying && (
                <button
                  type="button"
                  onClick={() => setFullScreen(true)}
                  aria-label="Open Full Screen"
                  className="grid size-9 place-items-center rounded-full border border-white/12 bg-white/6 text-secondary hover:text-primary cursor-pointer"
                >
                  <Maximize2 size={15} />
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Mood Mixes Widget"
          className="glass-material rounded-[26px] border border-white/15 p-5 shadow-glass"
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Radio size={16} className="text-key" />
              <h2 className="type-title-3 text-primary">One-Tap Mood Mixes</h2>
            </div>
            <PrefetchLink to="/home" className="inline-flex items-center gap-1 type-caption text-key hover:underline">
              <span>Full App</span>
              <ExternalLink size={12} />
            </PrefetchLink>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {MOOD_MIXES.map((mood) => {
              const busy = loadingMood === mood.id;
              return (
                <button
                  key={mood.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleMoodPlay(mood.id)}
                  className="flex items-center gap-2.5 rounded-[16px] border border-white/10 bg-white/[0.05] px-3.5 py-3 text-left transition hover:bg-white/[0.1] disabled:opacity-60 cursor-pointer"
                >
                  <span className="text-xl leading-none">{mood.emoji}</span>
                  <div className="min-w-0">
                    <div className="truncate type-callout-medium text-primary">{mood.label}</div>
                    <div className="type-caption-2 text-tertiary">{busy ? 'Loading…' : 'Tap to play'}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* iOS & Android Home-Screen Pinning Guide */}
      <section className="mt-5 rounded-[20px] border border-divider bg-quinary/40 p-4 space-y-2.5">
        <div className="flex items-center gap-2 type-callout-medium text-primary">
          <Smartphone size={16} className="text-key" />
          <span>Add Widget to Your Phone / Tablet Home Screen</span>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 text-xs leading-relaxed text-secondary">
          <div className="rounded-[12px] border border-white/8 bg-white/[0.03] p-3">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-primary">
              <Sparkles size={13} className="text-key" />
              <span>iPhone &amp; iPad (Safari)</span>
            </div>
            Open this widget page in Safari, tap the <strong>Share</strong> icon, and choose{' '}
            <strong>Add to Home Screen</strong>.
          </div>
          <div className="rounded-[12px] border border-white/8 bg-white/[0.03] p-3">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-primary">
              <Sparkles size={13} className="text-key" />
              <span>Android (Chrome)</span>
            </div>
            Open Chrome menu (<strong>⋮</strong>) and tap <strong>Add to Home screen</strong>, or long-press the installed{' '}
            <strong>ISO pod</strong> app icon for quick-launch shortcuts.
          </div>
        </div>
      </section>
    </div>
  );
}
