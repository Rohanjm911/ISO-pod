import { create } from 'zustand';
import type { Track } from './types';

export const OFFLINE_CACHE_KEY = 'isopod:offline-tracks-v1';
export const OFFLINE_CACHE_NAME = 'isopod-offline-audio-v1';

export interface OfflineTrackRecord {
  videoId: string;
  title: string;
  artist: string;
  thumbnail: string | null;
  durationSec: number;
  sizeBytes: number;
  cachedAt: number;
  audioUrl: string | null;
}

interface OfflineCacheState {
  tracks: OfflineTrackRecord[];
  busyIds: Record<string, boolean>;
  cacheTrack: (track: Track, audioUrl?: string | null) => Promise<OfflineTrackRecord>;
  removeTrack: (videoId: string) => Promise<void>;
  clearAll: () => Promise<void>;
  isCached: (videoId: string) => boolean;
}

function loadRecords(): OfflineTrackRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem(OFFLINE_CACHE_KEY) ?? '[]');
    return Array.isArray(raw) ? (raw as OfflineTrackRecord[]) : [];
  } catch {
    return [];
  }
}

function saveRecords(tracks: OfflineTrackRecord[]): void {
  try {
    localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(tracks));
  } catch {
    // ignore storage quota errors
  }
}

function cacheRequestKey(videoId: string): string {
  return `https://offline.isopod.local/audio/${encodeURIComponent(videoId)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return 'Metadata';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function getCachedAudioObjectUrl(videoId: string): Promise<string | null> {
  if (typeof window === 'undefined' || !('caches' in window)) return null;
  try {
    const cache = await caches.open(OFFLINE_CACHE_NAME);
    const match = await cache.match(cacheRequestKey(videoId));
    if (!match) return null;
    const blob = await match.blob();
    if (blob.size <= 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export const useOfflineCache = create<OfflineCacheState>()((set, get) => ({
  tracks: typeof localStorage !== 'undefined' ? loadRecords() : [],
  busyIds: {},

  isCached: (videoId) => get().tracks.some((t) => t.videoId === videoId),

  cacheTrack: async (track, audioUrl = null) => {
    set((s) => ({ busyIds: { ...s.busyIds, [track.videoId]: true } }));
    let sizeBytes = 0;

    try {
      if (audioUrl && typeof window !== 'undefined' && 'caches' in window) {
        try {
          const res = await fetch(audioUrl);
          if (res.ok) {
            const clone = res.clone();
            const buf = await res.arrayBuffer();
            sizeBytes = buf.byteLength;
            const cache = await caches.open(OFFLINE_CACHE_NAME);
            await cache.put(cacheRequestKey(track.videoId), clone);
          }
        } catch {
          // Stream may be CORS-protected; still store offline record & thumbnail if available
        }
      }

      const record: OfflineTrackRecord = {
        videoId: track.videoId,
        title: track.title,
        artist: track.artists.map((a) => a.name).join(', ') || 'Unknown Artist',
        thumbnail: track.thumbnail ?? null,
        durationSec: track.durationSec ?? 0,
        sizeBytes,
        cachedAt: Date.now(),
        audioUrl: audioUrl ?? null,
      };

      const next = [record, ...get().tracks.filter((t) => t.videoId !== track.videoId)];
      saveRecords(next);
      set({ tracks: next });
      return record;
    } finally {
      set((s) => {
        const nextBusy = { ...s.busyIds };
        delete nextBusy[track.videoId];
        return { busyIds: nextBusy };
      });
    }
  },

  removeTrack: async (videoId) => {
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        await cache.delete(cacheRequestKey(videoId));
      } catch {
        // ignore cache delete errors
      }
    }
    const next = get().tracks.filter((t) => t.videoId !== videoId);
    saveRecords(next);
    set({ tracks: next });
  },

  clearAll: async () => {
    if (typeof window !== 'undefined' && 'caches' in window) {
      try {
        await caches.delete(OFFLINE_CACHE_NAME);
      } catch {
        // ignore cache clear errors
      }
    }
    saveRecords([]);
    set({ tracks: [] });
  },
}));
