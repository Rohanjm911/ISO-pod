// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  attachAudioToHiddenHost,
  ensurePlaybackAudioSession,
  getKeepAliveAudioUrl,
  isBackgroundKeepAliveActive,
  setBackgroundKeepAlive,
  unlockBackgroundKeepAlive,
} from './backgroundAudio';

describe('backgroundAudio', () => {
  afterEach(() => {
    setBackgroundKeepAlive(false);
    vi.restoreAllMocks();
  });

  it('sets navigator.audioSession.type to playback when supported', () => {
    const audioSession = { type: 'ambient' };
    Object.defineProperty(navigator, 'audioSession', {
      configurable: true,
      value: audioSession,
    });

    ensurePlaybackAudioSession();
    expect(audioSession.type).toBe('playback');
  });

  it('builds a valid WAV keep-alive URL and attaches audio elements to a hidden DOM host', () => {
    const url = getKeepAliveAudioUrl();
    expect(url.startsWith('data:audio/wav;base64,')).toBe(true);

    const el = new Audio();
    attachAudioToHiddenHost(el);
    expect(document.body.contains(el)).toBe(true);
    expect(el.parentElement?.getAttribute('aria-hidden')).toBe('true');
  });

  it('maintains active state and recovers if keep-alive audio pauses unexpectedly while active', () => {
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

    unlockBackgroundKeepAlive();
    expect(isBackgroundKeepAliveActive()).toBe(true);
    expect(playSpy).toHaveBeenCalled();

    const host = document.body.querySelector('[aria-hidden="true"]');
    const keepAlive = host?.querySelector('audio');
    expect(keepAlive).not.toBeNull();

    const prevCalls = playSpy.mock.calls.length;
    keepAlive?.dispatchEvent(new Event('pause'));
    expect(playSpy.mock.calls.length).toBeGreaterThan(prevCalls);

    setBackgroundKeepAlive(false);
    expect(isBackgroundKeepAliveActive()).toBe(false);
    expect(pauseSpy).toBeDefined();
  });
});
