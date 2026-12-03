import { beforeEach, describe, expect, it } from 'vitest';
import {
  CURRENT_RELEASE,
  hasSeenCurrentRelease,
  hasSeenWelcome,
  LAST_SEEN_VERSION_KEY,
  markCurrentReleaseSeen,
  WELCOME_SEEN_KEY,
} from './releaseNotes';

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

describe('releaseNotes', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
    });
  });

  it('tracks seen state per release version', () => {
    expect(hasSeenCurrentRelease()).toBe(false);
    markCurrentReleaseSeen();
    expect(localStorage.getItem(LAST_SEEN_VERSION_KEY)).toBe(CURRENT_RELEASE.version);
    expect(hasSeenCurrentRelease()).toBe(true);
  });

  it('triggers again when stored version differs from current release', () => {
    localStorage.setItem(LAST_SEEN_VERSION_KEY, '1.9.0');
    expect(hasSeenCurrentRelease()).toBe(false);
  });

  it('detects welcome seen flag', () => {
    expect(hasSeenWelcome()).toBe(false);
    localStorage.setItem(WELCOME_SEEN_KEY, '1');
    expect(hasSeenWelcome()).toBe(true);
  });
});
