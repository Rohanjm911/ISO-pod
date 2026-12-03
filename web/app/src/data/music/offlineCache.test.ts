import { beforeEach, describe, expect, it } from 'vitest';
import { formatBytes, OFFLINE_CACHE_KEY, useOfflineCache } from './offlineCache';
import type { Track } from './types';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
  };
}

const sampleTrack: Track = {
  videoId: 'vid-123',
  title: 'Midnight City',
  artists: [{ name: 'M83', id: null }],
  album: null,
  durationSec: 244,
  explicit: false,
  thumbnail: null,
  index: null,
  plays: null,
};

describe('offlineCache', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
    useOfflineCache.setState({ tracks: [], busyIds: {} });
  });

  it('caches, queries, removes, and clears tracks', async () => {
    await useOfflineCache.getState().cacheTrack(sampleTrack);
    expect(useOfflineCache.getState().isCached('vid-123')).toBe(true);
    expect(localStorage.getItem(OFFLINE_CACHE_KEY)).toContain('Midnight City');

    await useOfflineCache.getState().removeTrack('vid-123');
    expect(useOfflineCache.getState().isCached('vid-123')).toBe(false);

    await useOfflineCache.getState().cacheTrack(sampleTrack);
    await useOfflineCache.getState().clearAll();
    expect(useOfflineCache.getState().tracks).toHaveLength(0);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatBytes(0)).toBe('Metadata');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB');
  });
});
