import { useQuery } from '@tanstack/react-query';
import { Loader2, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Shelves } from '@/components/music/ShelfView';
import { LoadError, LoadMoreError } from '@/components/music/States';
import { buildMoodMixTracks, MOOD_MIXES, type MoodMixId } from '@/data/music/genreRadio';
import { useHome, useLibrary, useYouTubeReady } from '@/data/music/queries';
import { useLocalLibrary } from '@/data/music/localLibrary';
import type { Shelf, Track } from '@/data/music/types';
import { buildMultiSourceHomeShelves } from '@/data/sources/homeRecommendations';
import { HomeSkeleton } from '@/skeletons/PageSkeletons';
import { ShelfSkeleton } from '@/skeletons/ShelfSkeleton';
import { usePlayer } from '@/state/player';

const RECENT_TITLE = 'Recently Played';
const RECENT_LIMIT = 20;

/**
 * The account's listening history, newest first, one row per song
 * (YtMusicRepository.recentlyPlayed): the first 20, signed in only. The same
 * query as Library's Recently Played, so either page warms the other.
 */
function useRecentlyPlayed(): Track[] {
  const history = useLibrary('recent');
  const localRecent = useLocalLibrary((s) => s.recentTracks);
  const remote = history.data?.pages[0]?.data.tracks ?? [];
  const merged = [...localRecent, ...remote];
  const seen = new Set<string>();
  return merged.filter((t) => !seen.has(t.videoId) && seen.add(t.videoId)).slice(0, RECENT_LIMIT);
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'Good Morning';
  if (hour >= 12 && hour < 17) return 'Good Afternoon';
  if (hour >= 17 && hour < 22) return 'Good Evening';
  return 'Late Night Mix';
}

/** Multi-source Home feed: personalized history + Audius + iTunes + YouTube Music shelves. */
export default function HomePage() {
  const { missing } = useYouTubeReady();
  const home = useHome();
  const recent = useRecentlyPlayed();
  const favorites = useLocalLibrary((s) => s.favorites);
  const playlists = useLocalLibrary((s) => s.playlists);
  const sentinel = useRef<HTMLDivElement>(null);
  const [loadingMood, setLoadingMood] = useState<MoodMixId | null>(null);

  const handlePlayMoodMix = async (moodId: MoodMixId) => {
    if (loadingMood) return;
    setLoadingMood(moodId);
    try {
      const { title, tracks } = await buildMoodMixTracks(moodId);
      if (tracks.length > 0) {
        usePlayer.getState().playTracks(tracks, 0, { title, type: 'library', id: `mood-${moodId}` });
      }
    } finally {
      setLoadingMood(null);
    }
  };

  const moodStrip = (
    <section className="mb-6 px-(--body-gutter)" aria-label="Mood Mixes">
      <div
        className="mb-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-divider/70 px-4 py-3 backdrop-blur-md"
        style={{
          background:
            'linear-gradient(120deg, color-mix(in srgb, var(--keyColor) 14%, transparent), transparent 65%)',
        }}
      >
        <div>
          <div className="type-title-3-emphasized text-primary">{getGreeting()}</div>
          <div className="type-callout text-secondary">Jump into a mood mix or pick up where you left off</div>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold text-secondary">
          <span className="rounded-pill border border-divider bg-quinary/70 px-2.5 py-1">
            {favorites.length} Favorites
          </span>
          <span className="rounded-pill border border-divider bg-quinary/70 px-2.5 py-1">
            {playlists.length} Playlists
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {MOOD_MIXES.map((m) => {
          const busy = loadingMood === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={loadingMood !== null}
              onClick={() => void handlePlayMoodMix(m.id)}
              className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-pill border border-divider bg-quinary/75 px-3.5 py-2 type-callout-emphasized text-primary transition-all duration-200 hover:-translate-y-0.5 hover:border-key/40 hover:bg-quaternary hover:shadow-md active:scale-95 disabled:opacity-60"
            >
              <span aria-hidden>{m.emoji}</span>
              <span>{m.label}</span>
              {busy ? (
                <Loader2 size={13} className="animate-spin text-key" aria-hidden />
              ) : (
                <Play size={12} fill="currentColor" className="text-key" aria-hidden />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );

  const recentSeed = recent[0]?.videoId ?? 'none';
  const multiSource = useQuery({
    queryKey: ['home', 'multi-source', recentSeed, favorites.length, playlists.length],
    queryFn: () => buildMultiSourceHomeShelves({ recentTracks: recent, favorites, playlists }),
    staleTime: 5 * 60_000,
  });

  // Loads the next shelves before the bottom comes into view; after a failed
  // page it waits for Try Again rather than retrying on every scroll.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !home.hasNextPage || home.isFetchNextPageError) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !home.isFetchingNextPage) void home.fetchNextPage();
      },
      { root: document.getElementById('scrollable-page'), rootMargin: '600px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [home.hasNextPage, home.isFetchingNextPage, home.isFetchNextPageError, home.fetchNextPage]);

  const externalShelves = multiSource.data ?? [];

  // Even without the YouTube extension, render multi-source Audius & iTunes recommendations.
  if (missing) {
    if (multiSource.isLoading && externalShelves.length === 0) return <HomeSkeleton />;
    return (
      <>
        <PageHeader title="Home" />
        {moodStrip}
        <Shelves shelves={externalShelves} />
      </>
    );
  }

  // Only a failed first page replaces the feed if external shelves also failed to load.
  if (home.isError && !home.data && externalShelves.length === 0) {
    return (
      <>
        <PageHeader title="Home" />
        <LoadError error={home.error} onRetry={() => void home.refetch()} />
      </>
    );
  }
  if (!home.data && externalShelves.length === 0) return <HomeSkeleton />;

  // Keep Recently Played off the Home screen (still available in Library).
  const ytShelves = (home.data?.pages ?? [])
    .flatMap((page) => page.data)
    .filter((shelf) => shelf.title.trim().toLowerCase() !== RECENT_TITLE.toLowerCase());

  // Interleave multi-source Audius/iTunes recommendations with YouTube Music shelves for variety.
  const mergedShelves: Shelf[] = [];
  if (externalShelves[0]) mergedShelves.push(externalShelves[0]);
  if (ytShelves.length > 0) {
    mergedShelves.push(ytShelves[0]!);
    mergedShelves.push(...externalShelves.slice(1));
    mergedShelves.push(...ytShelves.slice(1));
  } else {
    mergedShelves.push(...externalShelves.slice(1));
  }

  return (
    <>
      <PageHeader title="Home" />
      {moodStrip}
      <Shelves shelves={mergedShelves} />
      <div ref={sentinel} />
      {home.isFetchingNextPage && <ShelfSkeleton kind="square" />}
      {home.isFetchNextPageError && <LoadMoreError onRetry={() => void home.fetchNextPage()} />}
    </>
  );
}
