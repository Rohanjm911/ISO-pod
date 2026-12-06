import { useEffect, useRef } from 'react';
import { Link, Navigate, useParams } from 'react-router';
import { ListMusic } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { CircleLockup, SquareLockup, VideoLockup } from '@/components/music/Lockups';
import { EmptyState, LoadError, LoadMoreError, NeedsExtension } from '@/components/music/States';
import { TrackList } from '@/components/music/TrackList';
import { isLibrarySection, LIBRARY_SECTIONS } from '@/data/music/library';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { useLibrary, useSignedIn, useYouTubeReady } from '@/data/music/queries';
import { useYtAuth } from '@/extension/useYtAuth';
import { PlainSkeleton } from '@/skeletons/PageSkeletons';
import { seeAllGrid, seeAllTracks } from './pageStyles';

/** Asks for the next page when [target] scrolls into view. */
function useLoadMore(onVisible: (() => void) | null) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = target.current;
    if (!node || !onVisible) return;
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && onVisible(), {
      rootMargin: '600px 0px',
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [onVisible]);
  return target;
}

/** A library section (prompt §5.3): Recently Played, Artists, Albums, Songs, Made for You, All Playlists. */
export default function LibraryPage() {
  const section = useParams().section ?? '';
  const { missing } = useYouTubeReady();
  const auth = useYtAuth();
  const signedIn = useSignedIn();
  const localFavorites = useLocalLibrary((s) => s.favorites);
  const localRecent = useLocalLibrary((s) => s.recentTracks);
  const localPlaylists = useLocalLibrary((s) => s.playlists);
  const library = useLibrary(isLibrarySection(section) ? section : 'playlists');
  const loadMore = useLoadMore(
    library.hasNextPage && !library.isFetchingNextPage && !library.isFetchNextPageError
      ? () => void library.fetchNextPage()
      : null,
  );

  if (!isLibrarySection(section)) return <Navigate to="/library" replace />;
  const title = LIBRARY_SECTIONS[section].title;
  if (!signedIn && (section === 'songs' || section === 'recent')) {
    const localTracks = section === 'songs' ? localFavorites : localRecent;
    return (
      <>
        <PageHeader title={title} />
        {localTracks.length > 0 ? (
          <div className={seeAllTracks}>
            <TrackList tracks={localTracks} variant="playlist" source={{ title, type: 'library', id: section }} />
          </div>
        ) : (
          <EmptyState
            title="Nothing here yet"
            detail={
              section === 'songs'
                ? 'Tap the star ★ on any track or Favorite in the menu to save songs to your browser library.'
                : 'Songs you play appear here automatically.'
            }
          />
        )}
      </>
    );
  }
  if (!signedIn && section === 'playlists') return <Navigate to="/library" replace />;
  if (missing) return <NeedsExtension what="your library" />;
  if (auth.state === 'ready' && !signedIn) {
    return (
      <>
        <PageHeader title={title} />
        <EmptyState
          title={title}
          detail={`Personal ${title} syncs with your Google account when the ISO pod desktop extension is active. Your recently played and starred tracks are saved directly in this browser.`}
        />
      </>
    );
  }
  if (library.isError && !library.data) return <LoadError error={library.error} onRetry={() => void library.refetch()} />;
  if (!library.data) return <PlainSkeleton />;

  const grid = library.data.pages.flatMap((page) => page.data.grid);
  const tracks = library.data.pages.flatMap((page) => page.data.tracks);
  return (
    <>
      <PageHeader title={title} />
      {section === 'playlists' && localPlaylists.length > 0 && (
        <section className="mb-6 px-[var(--page-gutter)]" aria-label="Imported and Local Playlists">
          <h2 className="mb-3 type-title-2-emphasized">Imported &amp; Local Playlists</h2>
          <div className="grid grid-cols-5 gap-4 max-xl:grid-cols-4 max-md:grid-cols-2 max-md:gap-3">
            {localPlaylists.map((pl) => {
              const thumb = pl.tracks[0]?.thumbnail;
              return (
                <Link
                  key={pl.id}
                  to={`/library?playlist=${encodeURIComponent(pl.id)}`}
                  className="group flex flex-col gap-2 rounded-[12px] border border-divider/60 bg-quinary/85 p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:bg-quaternary hover:shadow-md"
                >
                  <div className="relative aspect-square w-full overflow-hidden rounded-[8px] bg-quaternary">
                    {thumb ? (
                      <img src={thumb} alt="" className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-tertiary">
                        <ListMusic size={28} aria-hidden />
                      </div>
                    )}
                    <span className="absolute right-1.5 bottom-1.5 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                      {pl.tracks.length}
                    </span>
                  </div>
                  <p className="truncate type-body-emphasized text-primary">{pl.title}</p>
                  <p className="type-caption-1 text-secondary">
                    {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
      {!grid.length && !tracks.length && !(section === 'playlists' && localPlaylists.length > 0) && (
        <EmptyState title="Nothing here yet" />
      )}
      {grid.length > 0 && (
        <ul className={seeAllGrid} data-wide={grid.every((i) => i.wide) || undefined}>
          {grid.map((item, i) => (
            <li key={`${item.id}-${i}`}>
              {item.kind === 'artist' ? (
                <CircleLockup item={item} />
              ) : item.wide ? (
                <VideoLockup item={item} />
              ) : (
                <SquareLockup item={item} />
              )}
            </li>
          ))}
        </ul>
      )}
      {tracks.length > 0 && (
        <div className={seeAllTracks}>
          <TrackList
            tracks={tracks}
            variant="playlist"
            source={{ title, type: 'library', id: section }}
            onNearEnd={
              library.hasNextPage && !library.isFetchingNextPage && !library.isFetchNextPageError
                ? () => void library.fetchNextPage()
                : undefined
            }
          />
        </div>
      )}
      {grid.length > 0 && <div ref={loadMore} aria-hidden="true" />}
      {library.isFetchNextPageError && <LoadMoreError onRetry={() => void library.fetchNextPage()} />}
    </>
  );
}
