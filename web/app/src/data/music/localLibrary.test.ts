// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest';
import { readStoredLocalLibrary, useLocalLibrary } from './localLibrary';
import type { Track } from './types';

function makeTrack(id: string, title: string): Track {
  return {
    videoId: id,
    title,
    artists: [{ id: 'a1', name: 'Artist' }],
    album: null,
    durationSec: 210,
    explicit: false,
    thumbnail: 'https://example.com/art.jpg',
    index: null,
    plays: null,
  };
}

describe('localLibrary', () => {
  beforeEach(() => {
    localStorage.removeItem('isopod:local-library');
    localStorage.removeItem('isopod:local-playlists');
    useLocalLibrary.setState({ favorites: [], recentTracks: [], playlists: [] });
  });

  it('toggles favorite tracks and persists them', () => {
    const t = makeTrack('v1', 'Track One');
    const lib = useLocalLibrary.getState();
    expect(lib.toggleFavorite(t)).toBe(true);
    expect(useLocalLibrary.getState().isFavorite('v1')).toBe(true);
    expect(useLocalLibrary.getState().favorites).toHaveLength(1);

    expect(useLocalLibrary.getState().toggleFavorite(t)).toBe(false);
    expect(useLocalLibrary.getState().isFavorite('v1')).toBe(false);
  });

  it('records played tracks newest-first without duplicates', () => {
    const lib = useLocalLibrary.getState();
    lib.recordPlayed(makeTrack('v1', 'First'));
    lib.recordPlayed(makeTrack('v2', 'Second'));
    lib.recordPlayed(makeTrack('v1', 'First'));

    const recent = useLocalLibrary.getState().recentTracks;
    expect(recent.map((t) => t.videoId)).toEqual(['v1', 'v2']);
  });

  it('creates custom playlists and manages tracks cleanly', () => {
    const lib = useLocalLibrary.getState();
    const pl = lib.createPlaylist('Road Trip', makeTrack('v1', 'Song 1'))!;
    expect(pl.title).toBe('Road Trip');
    lib.addToPlaylist(pl.id, makeTrack('v2', 'Song 2'));
    lib.addToPlaylist(pl.id, makeTrack('v1', 'Song 1')); // deduped

    const stored = useLocalLibrary.getState().playlists[0]!;
    expect(stored.tracks.map((t) => t.videoId)).toEqual(['v1', 'v2']);

    lib.removeFromPlaylist(pl.id, 'v1');
    expect(useLocalLibrary.getState().playlists[0]!.tracks.map((t) => t.videoId)).toEqual(['v2']);

    lib.deletePlaylist(pl.id);
    expect(useLocalLibrary.getState().playlists).toHaveLength(0);
  });

  it('persists imported playlists across reopen and recovers from playlists backup key', () => {
    const lib = useLocalLibrary.getState();
    const pl = lib.createPlaylist('Imported Mix', [
      makeTrack('v1', 'Imported Song 1'),
      makeTrack('v2', 'Imported Song 2'),
    ])!;
    expect(pl.tracks).toHaveLength(2);

    // Simulate primary storage missing or cleared while backup key remains
    localStorage.removeItem('isopod:local-library');
    const restored = readStoredLocalLibrary();
    expect(restored.playlists).toHaveLength(1);
    expect(restored.playlists[0]?.title).toBe('Imported Mix');
    expect(restored.playlists[0]?.tracks.map((t) => t.videoId)).toEqual(['v1', 'v2']);
  });

  it('sorts, deduplicates, exports, and restores library backups', () => {
    const lib = useLocalLibrary.getState();
    const pl = lib.createPlaylist('Sort & Backup', [
      makeTrack('v2', 'Zebra'),
      makeTrack('v1', 'Alpha'),
    ])!;
    // Inject a duplicate to verify dedupe
    useLocalLibrary.setState((s) => ({
      playlists: s.playlists.map((p) => (p.id === pl.id ? { ...p, tracks: [...p.tracks, makeTrack('v1', 'Alpha')] } : p)),
    }));
    expect(useLocalLibrary.getState().deduplicatePlaylist(pl.id)).toBe(1);
    useLocalLibrary.getState().sortPlaylist(pl.id, 'title');
    expect(useLocalLibrary.getState().playlists[0]!.tracks.map((t) => t.title)).toEqual(['Alpha', 'Zebra']);

    lib.toggleFavorite(makeTrack('v9', 'Fav Song'));
    const backup = useLocalLibrary.getState().exportLibraryBackup();

    // Clear and restore
    useLocalLibrary.setState({ favorites: [], recentTracks: [], playlists: [] });
    const result = useLocalLibrary.getState().importLibraryBackup(backup);
    expect(result.ok).toBe(true);
    expect(useLocalLibrary.getState().playlists).toHaveLength(1);
    expect(useLocalLibrary.getState().favorites.map((t) => t.videoId)).toEqual(['v9']);
  });
});
