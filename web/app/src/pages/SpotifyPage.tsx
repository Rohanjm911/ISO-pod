import { Download, ListMusic, Loader2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { PageHeader } from '@/components/PageHeader';
import { SquareLockup } from '@/components/music/Lockups';
import { EmptyState, LoadError, stateStyles } from '@/components/music/States';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { importExternalPlaylist, type ImportProgress } from '@/data/music/playlistImport';
import type { MusicItem } from '@/data/music/types';
import { useSpotifyPlaylists } from '@/data/spotify/queries';
import { useExtension } from '@/extension/useExtension';
import { openSpotifySignIn, useRefreshSpotifyAuth, useSetSpotifyConnected, useSpotifyAuth } from '@/extension/useSpotifyAuth';
import { PlainSkeleton } from '@/skeletons/PageSkeletons';
import { seeAllGrid } from './pageStyles';

function SpotifyWebImporter() {
  const playlists = useLocalLibrary((s) => s.playlists);
  const createPlaylist = useLocalLibrary((s) => s.createPlaylist);
  const [url, setUrl] = useState('');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleImport = async (e: FormEvent) => {
    e.preventDefault();
    if (importing || !url.trim()) return;
    setImporting(true);
    setFeedback(null);
    setProgress({ stage: 'fetching', processed: 0, total: 0, matched: 0 });
    try {
      const imported = await importExternalPlaylist(url, setProgress);
      const saved = createPlaylist(imported.title, imported.tracks);
      if (saved) {
        setUrl('');
        setFeedback({
          ok: true,
          message:
            imported.skippedCount > 0
              ? `Imported “${imported.title}” (${imported.tracks.length}/${imported.totalSourceTracks} songs matched).`
              : `Imported “${imported.title}” (${imported.tracks.length} songs).`,
        });
      }
    } catch (err) {
      setFeedback({ ok: false, message: err instanceof Error ? err.message : 'Spotify playlist import failed.' });
    } finally {
      setImporting(false);
      setProgress(null);
    }
  };

  return (
    <>
      <PageHeader title="Spotify" />
      <div className="mx-(--body-gutter) mb-6 rounded-[16px] border border-divider bg-quinary/70 p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <Download size={18} className="text-[#1db954]" aria-hidden />
          <h2 className="type-title-3 text-primary">Import Any Spotify Playlist (No Extension Needed)</h2>
        </div>
        <p className="mb-3 type-callout text-secondary">
          Paste any public Spotify playlist link below to match and play its tracks right here on iOS, Android, or Desktop.
        </p>
        <form onSubmit={handleImport} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            placeholder="https://open.spotify.com/playlist/…"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={importing}
            aria-label="Spotify playlist URL"
            className="h-9 min-w-0 flex-1 rounded-[10px] border border-divider bg-quaternary px-3 type-body text-primary placeholder:text-tertiary"
          />
          <button
            type="submit"
            disabled={importing || !url.trim()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[10px] bg-key-bg px-4 type-callout-emphasized text-white disabled:opacity-50"
          >
            {importing && <Loader2 size={14} className="animate-spin" aria-hidden />}
            <span>{importing ? 'Importing…' : 'Import Playlist'}</span>
          </button>
        </form>
        {progress && (
          <p className="mt-2 type-callout text-secondary">
            {progress.stage === 'fetching'
              ? `Fetching Spotify tracks${progress.processed > 0 ? ` (${progress.processed})` : ''}…`
              : `Matching tracks: ${progress.processed}/${progress.total} (${progress.matched} matched)`}
          </p>
        )}
        {feedback && (
          <p className={`mt-2 type-callout ${feedback.ok ? 'text-[#30d158]' : 'text-key'}`}>{feedback.message}</p>
        )}
      </div>

      {playlists.length > 0 && (
        <section className="mx-(--body-gutter) pb-8" aria-label="Imported Playlists">
          <h3 className="mb-3 type-title-2-emphasized">Your Imported Playlists</h3>
          <div className="grid grid-cols-5 gap-4 max-xl:grid-cols-4 max-md:grid-cols-2 max-md:gap-3">
            {playlists.map((pl) => {
              const thumb = pl.tracks[0]?.thumbnail;
              return (
                <Link
                  key={pl.id}
                  to={`/library?playlist=${encodeURIComponent(pl.id)}`}
                  className="flex flex-col gap-2 rounded-[10px] bg-quinary p-2.5 transition hover:bg-quaternary"
                >
                  <div className="aspect-square w-full overflow-hidden rounded-[8px] bg-quaternary">
                    {thumb ? (
                      <img src={thumb} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-tertiary">
                        <ListMusic size={28} aria-hidden />
                      </div>
                    )}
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
    </>
  );
}

/**
 * Spotify integration page: uses the desktop extension for signed-in Spotify library sync,
 * and falls back to the built-in Spotify Web Playlist Importer everywhere else.
 */
export default function SpotifyPage() {
  const extension = useExtension();
  const auth = useSpotifyAuth();
  const playlists = useSpotifyPlaylists();
  const connect = useSetSpotifyConnected();
  const retry = useRefreshSpotifyAuth();

  if (extension.state === 'missing' || auth.state === 'unavailable') {
    return <SpotifyWebImporter />;
  }
  if (auth.state === 'checking') return <PlainSkeleton />;
  const state = auth.auth;
  if (!state.signedIn) {
    const [title, detail, action] = !state.browserSignedIn
      ? ['Sign in to Spotify', 'ISO pod uses the Spotify account this browser is signed in to, through the extension.', 'Sign In']
      : !state.connected
        ? ['Spotify is disconnected', 'You’re signed in to Spotify in this browser. Connect to see your playlists here.', 'Connect']
        : ['Couldn’t read your Spotify account', state.problem ?? 'Spotify didn’t answer.', 'Try Again'];
    return (
      <>
        <PageHeader title="Spotify" />
        <div className={stateStyles.state}>
          <p className={stateStyles.title}>{title}</p>
          <p className={stateStyles.detail}>{detail}</p>
          <button
            className={stateStyles.button}
            disabled={connect.isPending || retry.isPending}
            onClick={() =>
              !state.browserSignedIn ? openSpotifySignIn() : !state.connected ? connect.mutate(true) : retry.mutate()
            }
          >
            {action}
          </button>
        </div>
      </>
    );
  }
  if (playlists.isError && !playlists.data) return <LoadError error={playlists.error} onRetry={() => void playlists.refetch()} />;
  if (!playlists.data) return <PlainSkeleton />;

  const items: MusicItem[] = playlists.data.map((p) => ({
    kind: 'spotify-playlist',
    id: p.id,
    title: p.name,
    subtitle: p.owner ?? 'Spotify',
    artists: [],
    album: null,
    thumbnail: p.imageUrl,
    wide: false,
    durationSec: null,
    explicit: false,
  }));
  return (
    <>
      <PageHeader title="Spotify" />
      {!items.length && <EmptyState title="No playlists yet" />}
      <ul className={seeAllGrid}>
        {items.map((item) => (
          <li key={item.id}>
            <SquareLockup item={item} />
          </li>
        ))}
      </ul>
    </>
  );
}
