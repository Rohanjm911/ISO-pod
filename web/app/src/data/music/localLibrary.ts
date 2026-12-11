import { openDB, type IDBPDatabase } from 'idb';
import { create } from 'zustand';
import { recordFavoriteSignal, recordPlaySignal } from './tasteProfile';
import type { Track } from './types';

export interface LocalPlaylist {
  id: string;
  title: string;
  tracks: Track[];
  createdAt: number;
}

interface SavedLocalLibrary {
  favorites: Track[];
  recentTracks: Track[];
  playlists: LocalPlaylist[];
}

const STORAGE_KEY = 'isopod:local-library';
const PLAYLISTS_BACKUP_KEY = 'isopod:local-playlists';
const LEGACY_STORAGE_KEY = 'bitchord:local-library';
const PLAY_STATS_KEY = 'isopod:play-stats';
const PLAY_CYCLE_KEY = 'isopod:play-cycle-idx';
const IDB_NAME = 'isopod-library';
const IDB_STORE = 'library';
const IDB_KEY = 'state';
const MAX_RECENT = 100;
const MAX_FAVORITES = 500;

interface PlayStat {
  count: number;
  lastPlayed: number;
}

function readPlayCounts(): Record<string, PlayStat> {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PLAY_STATS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, PlayStat>) : {};
  } catch {
    return {};
  }
}

function incrementPlayCount(videoId: string): void {
  if (typeof localStorage === 'undefined' || !videoId) return;
  try {
    const stats = readPlayCounts();
    const prev = stats[videoId];
    stats[videoId] = {
      count: (prev?.count ?? 0) + 1,
      lastPlayed: Date.now(),
    };
    const keys = Object.keys(stats);
    if (keys.length > 250) {
      keys
        .sort((a, b) => (stats[b]?.lastPlayed ?? 0) - (stats[a]?.lastPlayed ?? 0))
        .slice(250)
        .forEach((k) => {
          delete stats[k];
        });
    }
    localStorage.setItem(PLAY_STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage quota errors
  }
}

/** Returns user tracks ranked by repeat count and recency for heavy-rotation recommendations. */
export function getTopRepeatedTracks(tracks: readonly Track[], limit = 12): Track[] {
  if (tracks.length === 0) return [];
  const stats = readPlayCounts();
  const seen = new Set<string>();
  const unique = tracks.filter((t) => {
    if (!t.videoId || seen.has(t.videoId)) return false;
    seen.add(t.videoId);
    return true;
  });
  return unique
    .map((track, idx) => {
      const stat = stats[track.videoId];
      const count = stat?.count ?? 1;
      const recencyBonus = Math.max(0, 1 - idx * 0.04);
      const score = count * 2 + recencyBonus;
      return { track, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.track);
}

/** Rotates through the user's top repeated tracks in a deterministic cycle across refreshes. */
export function nextCyclicSeedTrack(tracks: readonly Track[]): Track | null {
  const pool = getTopRepeatedTracks(tracks, 8);
  if (pool.length === 0) return null;
  if (typeof localStorage === 'undefined') return pool[0] ?? null;
  try {
    const raw = localStorage.getItem(PLAY_CYCLE_KEY);
    const prevIdx = raw ? Number.parseInt(raw, 10) : -1;
    const nextIdx = Number.isFinite(prevIdx) ? (prevIdx + 1) % pool.length : 0;
    localStorage.setItem(PLAY_CYCLE_KEY, String(nextIdx));
    return pool[nextIdx] ?? pool[0] ?? null;
  } catch {
    return pool[0] ?? null;
  }
}

let idbPromise: Promise<IDBPDatabase> | null = null;
function getDb(): Promise<IDBPDatabase> | null {
  if (typeof indexedDB === 'undefined') return null;
  if (!idbPromise) {
    idbPromise = openDB(IDB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      },
    }).catch(() => {
      idbPromise = null;
      throw new Error('IndexedDB unavailable');
    });
  }
  return idbPromise;
}

function validTrack(item: unknown): item is Track {
  if (!item || typeof item !== 'object') return false;
  const t = item as Partial<Track>;
  return typeof t.videoId === 'string' && t.videoId.length > 0 && typeof t.title === 'string';
}

function sanitizeImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|\/|data:image\/)/i.test(trimmed)) return trimmed.slice(0, 2048);
  return '';
}

function sanitizeTrack(t: Track): Track {
  return {
    videoId: String(t.videoId).slice(0, 200),
    title: String(t.title).slice(0, 300),
    artists: Array.isArray(t.artists)
      ? t.artists.slice(0, 20).map((a) => ({ id: a?.id ?? null, name: String(a?.name ?? '').slice(0, 200) }))
      : [],
    album: t.album ? { id: t.album.id ?? null, name: String(t.album.name ?? '').slice(0, 200) } : null,
    durationSec: typeof t.durationSec === 'number' && Number.isFinite(t.durationSec) ? t.durationSec : null,
    explicit: Boolean(t.explicit),
    thumbnail: sanitizeImageUrl(t.thumbnail),
    index: typeof t.index === 'number' && Number.isFinite(t.index) ? t.index : null,
    plays: typeof t.plays === 'string' ? t.plays.slice(0, 50) : null,
  };
}

function normalizePlaylists(rawPlaylists: unknown): LocalPlaylist[] {
  if (!Array.isArray(rawPlaylists)) return [];
  return rawPlaylists
    .filter(
      (p): p is LocalPlaylist =>
        !!p &&
        typeof p === 'object' &&
        typeof (p as LocalPlaylist).id === 'string' &&
        typeof (p as LocalPlaylist).title === 'string' &&
        Array.isArray((p as LocalPlaylist).tracks),
    )
    .map((p) => ({
      id: p.id,
      title: p.title,
      tracks: p.tracks.filter(validTrack).map(sanitizeTrack),
      createdAt: typeof p.createdAt === 'number' ? p.createdAt : Date.now(),
    }));
}

function mergePlaylistLists(...lists: LocalPlaylist[][]): LocalPlaylist[] {
  const byId = new Map<string, LocalPlaylist>();
  for (const list of lists) {
    for (const p of list) {
      if (deletedPlaylistIdsDuringBoot.has(p.id)) continue;
      const existing = byId.get(p.id);
      if (!existing || p.tracks.length >= existing.tracks.length) {
        byId.set(p.id, p);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
}

function normalizeStored(raw: Partial<SavedLocalLibrary> | null | undefined): SavedLocalLibrary {
  if (!raw || typeof raw !== 'object') return { favorites: [], recentTracks: [], playlists: [] };
  const favorites = Array.isArray(raw.favorites) ? raw.favorites.filter(validTrack).map(sanitizeTrack) : [];
  const recentTracks = Array.isArray(raw.recentTracks) ? raw.recentTracks.filter(validTrack).map(sanitizeTrack) : [];
  const playlists = normalizePlaylists(raw.playlists);
  return { favorites, recentTracks, playlists };
}

export function readStoredLocalLibrary(): SavedLocalLibrary {
  let primary: SavedLocalLibrary = { favorites: [], recentTracks: [], playlists: [] };
  let legacy: SavedLocalLibrary = { favorites: [], recentTracks: [], playlists: [] };
  let backupPlaylists: LocalPlaylist[] = [];

  if (typeof localStorage === 'undefined') return primary;

  try {
    const rawStr = localStorage.getItem(STORAGE_KEY);
    if (rawStr) primary = normalizeStored(JSON.parse(rawStr) as Partial<SavedLocalLibrary>);
  } catch {
    // ignore corrupt primary storage
  }

  try {
    const legacyStr = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyStr) legacy = normalizeStored(JSON.parse(legacyStr) as Partial<SavedLocalLibrary>);
  } catch {
    // ignore corrupt legacy storage
  }

  try {
    const backupStr = localStorage.getItem(PLAYLISTS_BACKUP_KEY);
    if (backupStr) backupPlaylists = normalizePlaylists(JSON.parse(backupStr));
  } catch {
    // ignore corrupt playlist backup
  }

  return {
    favorites: primary.favorites.length > 0 ? primary.favorites : legacy.favorites,
    recentTracks: primary.recentTracks.length > 0 ? primary.recentTracks : legacy.recentTracks,
    playlists: mergePlaylistLists(legacy.playlists, primary.playlists, backupPlaylists),
  };
}

let idbHydrated = typeof indexedDB === 'undefined';
let idbHydrationPromise: Promise<void> = Promise.resolve();
let idbWriteQueue: Promise<void> = Promise.resolve();
const deletedPlaylistIdsDuringBoot = new Set<string>();

function writeIdb(getStateToSave: () => SavedLocalLibrary): Promise<void> {
  idbWriteQueue = idbWriteQueue
    .then(async () => {
      if (!idbHydrated) {
        await idbHydrationPromise;
      }
      const dbPromise = getDb();
      if (!dbPromise) return;
      const db = await dbPromise;
      const latest = normalizeStored(getStateToSave());
      await db.put(IDB_STORE, latest, IDB_KEY);
    })
    .catch(() => {
      // Ignore IDB errors in restricted environments.
    });
  return idbWriteQueue;
}

function writePlaylistsBackup(playlists: LocalPlaylist[]): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(PLAYLISTS_BACKUP_KEY, JSON.stringify(playlists));
  } catch {
    for (const trackLimit of [200, 50, 15, 5, 0]) {
      try {
        const compact = playlists.map((p) => ({ ...p, tracks: p.tracks.slice(0, trackLimit) }));
        localStorage.setItem(PLAYLISTS_BACKUP_KEY, JSON.stringify(compact));
        return;
      } catch {
        // Try smaller limit
      }
    }
  }
}

function writeStored(state: SavedLocalLibrary, getLatestState: () => SavedLocalLibrary): void {
  const payload = normalizeStored(state);
  void writeIdb(getLatestState);
  writePlaylistsBackup(payload.playlists);
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // If localStorage hits 5MB quota on large imported playlists, keep IDB full
    // and store progressively smaller track slices in localStorage so playlist
    // metadata (id, title, createdAt) is never lost on synchronous boot.
    for (const trackLimit of [50, 15, 5, 0]) {
      try {
        const compact: SavedLocalLibrary = {
          favorites: payload.favorites.slice(0, trackLimit === 0 ? 25 : 100),
          recentTracks: payload.recentTracks.slice(0, trackLimit === 0 ? 20 : 50),
          playlists: payload.playlists.map((p) => ({ ...p, tracks: p.tracks.slice(0, trackLimit) })),
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
        return;
      } catch {
        // Try smaller limit
      }
    }
  }
}

interface LocalLibraryState extends SavedLocalLibrary {
  toggleFavorite: (track: Track) => boolean;
  isFavorite: (videoId: string) => boolean;
  recordPlayed: (track: Track) => void;
  updateTrackArtwork: (videoId: string, artworkUrl: string) => void;
  createPlaylist: (title: string, initial?: Track | Track[]) => LocalPlaylist | null;
  addToPlaylist: (playlistId: string, track: Track) => void;
  removeFromPlaylist: (playlistId: string, videoId: string) => void;
  sortPlaylist: (playlistId: string, by: 'title' | 'artist' | 'duration') => void;
  deduplicatePlaylist: (playlistId: string) => number;
  exportLibraryBackup: () => string;
  importLibraryBackup: (rawJson: string) => { ok: boolean; message: string };
  deletePlaylist: (playlistId: string) => void;
  clearRecent: () => void;
}

export const useLocalLibrary = create<LocalLibraryState>()((set, get) => {
  const commit = (partial: Partial<SavedLocalLibrary>) => {
    const current = get();
    const next: SavedLocalLibrary = {
      favorites: partial.favorites ?? current.favorites,
      recentTracks: partial.recentTracks ?? current.recentTracks,
      playlists: partial.playlists ?? current.playlists,
    };
    set(next);
    writeStored(next, () => {
      const s = get();
      return { favorites: s.favorites, recentTracks: s.recentTracks, playlists: s.playlists };
    });
  };

  return {
    ...readStoredLocalLibrary(),
    toggleFavorite: (track) => {
      const exists = get().favorites.some((t) => t.videoId === track.videoId);
      const favorites = exists
        ? get().favorites.filter((t) => t.videoId !== track.videoId)
        : [track, ...get().favorites].slice(0, MAX_FAVORITES);
      recordFavoriteSignal(track, !exists);
      commit({ favorites });
      return !exists;
    },
    isFavorite: (videoId) => get().favorites.some((t) => t.videoId === videoId),
    recordPlayed: (track) => {
      if (!track.videoId || !track.title) return;
      const recentTracks = [track, ...get().recentTracks.filter((t) => t.videoId !== track.videoId)].slice(0, MAX_RECENT);
      incrementPlayCount(track.videoId);
      recordPlaySignal(track);
      commit({ recentTracks });
    },
    updateTrackArtwork: (videoId, artworkUrl) => {
      if (!videoId || !artworkUrl) return;
      const patch = (t: Track) => (t.videoId === videoId ? { ...t, thumbnail: artworkUrl } : t);
      const { favorites, recentTracks, playlists } = get();
      const hasAny =
        favorites.some((t) => t.videoId === videoId) ||
        recentTracks.some((t) => t.videoId === videoId) ||
        playlists.some((p) => p.tracks.some((t) => t.videoId === videoId));
      if (!hasAny) return;
      commit({
        favorites: favorites.map(patch),
        recentTracks: recentTracks.map(patch),
        playlists: playlists.map((p) => ({ ...p, tracks: p.tracks.map(patch) })),
      });
    },
    createPlaylist: (rawTitle, initial) => {
      const title = rawTitle.trim();
      if (!title) return null;
      const tracks = Array.isArray(initial) ? initial : initial ? [initial] : [];
      const created: LocalPlaylist = {
        id: `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        tracks,
        createdAt: Date.now(),
      };
      commit({ playlists: [created, ...get().playlists] });
      return created;
    },
    addToPlaylist: (playlistId, track) => {
      const playlists = get().playlists.map((p) => {
        if (p.id !== playlistId) return p;
        if (p.tracks.some((t) => t.videoId === track.videoId)) return p;
        return { ...p, tracks: [...p.tracks, track] };
      });
      commit({ playlists });
    },
    removeFromPlaylist: (playlistId, videoId) => {
      const playlists = get().playlists.map((p) =>
        p.id === playlistId ? { ...p, tracks: p.tracks.filter((t) => t.videoId !== videoId) } : p,
      );
      commit({ playlists });
    },
    sortPlaylist: (playlistId, by) => {
      const playlists = get().playlists.map((p) => {
        if (p.id !== playlistId) return p;
        const tracks = [...p.tracks].sort((a, b) => {
          if (by === 'title') return a.title.localeCompare(b.title);
          if (by === 'artist') {
            const aArt = a.artists.map((x) => x.name).join(', ');
            const bArt = b.artists.map((x) => x.name).join(', ');
            return aArt.localeCompare(bArt);
          }
          return (a.durationSec ?? 0) - (b.durationSec ?? 0);
        });
        return { ...p, tracks };
      });
      commit({ playlists });
    },
    deduplicatePlaylist: (playlistId) => {
      let removed = 0;
      const playlists = get().playlists.map((p) => {
        if (p.id !== playlistId) return p;
        const seen = new Set<string>();
        const unique = p.tracks.filter((t) => {
          const key = t.videoId || `${t.title.toLowerCase()}::${t.artists[0]?.name.toLowerCase() ?? ''}`;
          if (seen.has(key)) {
            removed += 1;
            return false;
          }
          seen.add(key);
          return true;
        });
        return { ...p, tracks: unique };
      });
      if (removed > 0) commit({ playlists });
      return removed;
    },
    exportLibraryBackup: () => {
      const { favorites, recentTracks, playlists } = get();
      return JSON.stringify(
        {
          app: 'ISO pod',
          version: 1,
          exportedAt: new Date().toISOString(),
          favorites,
          recentTracks,
          playlists,
        },
        null,
        2,
      );
    },
    importLibraryBackup: (rawJson) => {
      try {
        if (typeof rawJson !== 'string' || rawJson.length > 10 * 1024 * 1024) {
          return { ok: false, message: 'Backup file is empty or exceeds the 10 MB size limit.' };
        }
        const parsed = JSON.parse(rawJson) as Partial<SavedLocalLibrary>;
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return { ok: false, message: 'Invalid backup JSON structure.' };
        }
        const incoming = normalizeStored(parsed);
        if (
          incoming.favorites.length === 0 &&
          incoming.recentTracks.length === 0 &&
          incoming.playlists.length === 0
        ) {
          return { ok: false, message: 'No valid songs or playlists found in backup file.' };
        }
        const cur = get();
        const favSeen = new Set(cur.favorites.map((t) => t.videoId));
        const favorites = [
          ...cur.favorites,
          ...incoming.favorites.filter((t) => !favSeen.has(t.videoId)),
        ].slice(0, MAX_FAVORITES);

        const recSeen = new Set(cur.recentTracks.map((t) => t.videoId));
        const recentTracks = [
          ...cur.recentTracks,
          ...incoming.recentTracks.filter((t) => !recSeen.has(t.videoId)),
        ].slice(0, MAX_RECENT);

        const playlists = mergePlaylistLists(cur.playlists, incoming.playlists);
        commit({ favorites, recentTracks, playlists });
        return {
          ok: true,
          message: `Restored ${incoming.playlists.length} playlists and ${incoming.favorites.length} liked songs.`,
        };
      } catch {
        return { ok: false, message: 'Invalid backup JSON file.' };
      }
    },
    deletePlaylist: (playlistId) => {
      if (!idbHydrated) deletedPlaylistIdsDuringBoot.add(playlistId);
      commit({ playlists: get().playlists.filter((p) => p.id !== playlistId) });
    },
    clearRecent: () => commit({ recentTracks: [] }),
  };
});

// Hydrate full unlimited playlists/favorites from IndexedDB on app startup
if (typeof indexedDB !== 'undefined') {
  if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
    void navigator.storage.persist().catch(() => {});
  }
  const dbPromise = getDb();
  if (dbPromise) {
    idbHydrationPromise = dbPromise
      .then((db) => db.get(IDB_STORE, IDB_KEY))
      .then((stored) => {
        if (!stored) return;
        const idbState = normalizeStored(stored as Partial<SavedLocalLibrary>);
        const current = useLocalLibrary.getState();
        // Merge IDB playlists with any synchronous localStorage/pre-hydration state (IDB wins for larger track lists)
        const byId = new Map<string, LocalPlaylist>();
        for (const p of current.playlists) {
          if (!deletedPlaylistIdsDuringBoot.has(p.id)) byId.set(p.id, p);
        }
        for (const p of idbState.playlists) {
          if (deletedPlaylistIdsDuringBoot.has(p.id)) continue;
          const existing = byId.get(p.id);
          if (!existing || p.tracks.length >= existing.tracks.length) {
            byId.set(p.id, p);
          }
        }
        const mergedPlaylists = Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
        const mergedFavorites =
          idbState.favorites.length >= current.favorites.length ? idbState.favorites : current.favorites;
        const mergedRecent =
          idbState.recentTracks.length >= current.recentTracks.length ? idbState.recentTracks : current.recentTracks;

        if (
          mergedPlaylists.length !== current.playlists.length ||
          mergedFavorites.length !== current.favorites.length ||
          mergedRecent.length !== current.recentTracks.length ||
          mergedPlaylists.some((p, i) => p.tracks.length !== current.playlists[i]?.tracks.length)
        ) {
          useLocalLibrary.setState({
            playlists: mergedPlaylists,
            favorites: mergedFavorites,
            recentTracks: mergedRecent,
          });
          writePlaylistsBackup(mergedPlaylists);
        }
      })
      .catch(() => {})
      .finally(() => {
        idbHydrated = true;
        deletedPlaylistIdsDuringBoot.clear();
      });
  } else {
    idbHydrated = true;
  }
}

if (typeof window !== 'undefined') {
  const flushOnHide = () => {
    const s = useLocalLibrary.getState();
    writePlaylistsBackup(s.playlists);
    void writeIdb(() => ({
      favorites: s.favorites,
      recentTracks: s.recentTracks,
      playlists: s.playlists,
    }));
  };
  window.addEventListener('pagehide', flushOnHide);
  window.addEventListener('beforeunload', flushOnHide);
}
