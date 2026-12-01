// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  initSlowNetworkMonitor,
  isConnectionSlow,
  NETWORK_JOKES,
  OFFLINE_JOKES,
  ONLINE_JOKES,
  pickRandomNetworkJoke,
  pickRandomOfflineJoke,
  pickRandomOnlineJoke,
  playSlowNetworkChime,
  useSlowNetwork,
} from './slowNetwork';

describe('slowNetwork joke monitor', () => {
  const originalAudioContext = window.AudioContext;

  afterEach(() => {
    useSlowNetwork.getState().dismissJoke();
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: originalAudioContext,
    });
  });

  it('detects only very slow connections via NetworkInformation thresholds', () => {
    expect(isConnectionSlow({ effectiveType: '2g' })).toBe(true);
    expect(isConnectionSlow({ effectiveType: 'slow-2g' })).toBe(true);
    expect(isConnectionSlow({ effectiveType: '4g', downlink: 0.3 })).toBe(true);
    expect(isConnectionSlow({ effectiveType: '4g', downlink: 10, rtt: 1600 })).toBe(true);
    expect(isConnectionSlow({ effectiveType: '3g', downlink: 1.0, rtt: 400 })).toBe(false);
    expect(isConnectionSlow({ effectiveType: '4g', downlink: 25, rtt: 40 })).toBe(false);
  });

  it('picks a random network, offline, and online joke without repeating the immediate previous joke', () => {
    expect(NETWORK_JOKES.length).toBeGreaterThanOrEqual(8);
    expect(pickRandomNetworkJoke()).not.toBe(pickRandomNetworkJoke());

    expect(OFFLINE_JOKES.length).toBeGreaterThanOrEqual(8);
    expect(pickRandomOfflineJoke()).not.toBe(pickRandomOfflineJoke());

    expect(ONLINE_JOKES.length).toBeGreaterThanOrEqual(8);
    const o1 = pickRandomOnlineJoke();
    const o2 = pickRandomOnlineJoke();
    expect(ONLINE_JOKES).toContain(o1);
    expect(ONLINE_JOKES).toContain(o2);
    expect(o1).not.toBe(o2);
  });

  it('triggers offline and online reconnect joke popups with distinct chimes', () => {
    const freqs: number[] = [];
    const FakeAudioContext = vi.fn().mockImplementation(function (this: Record<string, unknown>) {
      this.state = 'running';
      this.currentTime = 0;
      this.destination = {};
      this.close = vi.fn().mockResolvedValue(undefined);
      this.createOscillator = vi.fn(() => ({
        type: 'sine',
        frequency: { setValueAtTime: vi.fn((v: number) => freqs.push(v)) },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      }));
      this.createGain = vi.fn(() => ({
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      }));
    });
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      value: FakeAudioContext,
    });

    const stop = initSlowNetworkMonitor();
    try {
      // Online event without prior offline must not fire reconnect toast
      window.dispatchEvent(new Event('online'));
      expect(useSlowNetwork.getState().jokeToast).toBeNull();

      // Offline -> Online fires offline joke + descending chime, then online joke + ascending chime
      window.dispatchEvent(new Event('offline'));
      let toast = useSlowNetwork.getState().jokeToast;
      expect(toast?.kind).toBe('offline');
      expect(OFFLINE_JOKES).toContain(toast?.message);
      expect(freqs[freqs.length - 1]).toBeLessThan(freqs[0]!);

      freqs.length = 0;
      window.dispatchEvent(new Event('online'));
      toast = useSlowNetwork.getState().jokeToast;
      expect(toast?.kind).toBe('online');
      expect(ONLINE_JOKES).toContain(toast?.message);
      expect(freqs[freqs.length - 1]).toBeGreaterThan(freqs[0]!);

      freqs.length = 0;
      playSlowNetworkChime('slow');
      expect(freqs.length).toBe(2);
    } finally {
      stop();
    }
  });
});
