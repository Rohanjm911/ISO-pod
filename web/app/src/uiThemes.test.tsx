// @vitest-environment happy-dom
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StartupScreen } from '@/components/StartupScreen';
import { ThemeModal } from '@/components/ThemeModal';
import { UiRestartDialog } from '@/components/UiRestartDialog';
import { EqualizerModal } from '@/components/EqualizerModal';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SleepTimerModal } from '@/components/SleepTimerModal';
import { MiniPlayer } from '@/shell/MiniPlayer';
import { MobilePlayerBar } from '@/shell/MobilePlayerBar';
import { PlayerBar } from '@/shell/PlayerBar';
import { useEqualizer } from '@/state/equalizer';
import { usePlayer } from '@/state/player';
import { APP_UI_MODES, PLAYER_STYLES, useUi, type AppUiMode, type PlayerStyle } from '@/state/ui';

describe('UI themes & components', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    sessionStorage.clear();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it('exposes all 6 named UI styles', () => {
    expect(APP_UI_MODES.map((m) => [m.id, m.label])).toEqual([
      ['primary', 'Glassmorphism'],
      ['secondary', 'Neo-Brutalism'],
      ['editorial', 'Editorial Magazine'],
      ['bento', 'Bento Grids'],
      ['retro', 'Retro iPod'],
      ['anime', 'Anime Studio'],
    ]);
  });

  it.each<AppUiMode>(['primary', 'secondary', 'editorial', 'bento', 'retro', 'anime'])(
    'renders StartupScreen cleanly for %s UI mode',
    (mode) => {
      act(() => {
        useUi.setState({ uiMode: mode });
        root.render(<StartupScreen />);
      });
      expect(container.textContent).toContain('ISO pod');
    },
  );

  it('renders ThemeModal and UiRestartDialog and persists UI mode switch', () => {
    const reloadSpy = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...window.location, reload: reloadSpy },
    });

    act(() => {
      useUi.setState({ uiMode: 'primary', pendingUiMode: 'editorial' });
      root.render(
        <>
          <ThemeModal open={true} onClose={() => {}} />
          <UiRestartDialog />
        </>,
      );
    });

    expect(document.body.textContent).toContain('Editorial Magazine');
    expect(document.body.textContent).toContain('Switch App UI');

    act(() => {
      useUi.getState().confirmUiModeSwitchAndRestart();
    });

    expect(localStorage.getItem('isopod:ui-mode')).toBe('editorial');
    expect(document.documentElement.dataset.uiMode).toBe('editorial');
    expect(reloadSpy).toHaveBeenCalledTimes(1);
  });

  it('renders EqualizerModal and updates presets, bands, and bass boost cleanly', () => {
    act(() => {
      root.render(<EqualizerModal open={true} onClose={() => {}} />);
    });
    expect(document.body.textContent).toContain('Sound Equalizer');
    expect(document.body.textContent).toContain('Sub-Bass Booster');

    act(() => {
      useEqualizer.getState().setPreset('bass_boost');
    });
    expect(useEqualizer.getState().preset).toBe('bass_boost');
    expect(useEqualizer.getState().bassBoost).toBe(6);

    act(() => {
      useEqualizer.getState().setBandGain(0, 9.5);
    });
    expect(useEqualizer.getState().gains[0]).toBe(9.5);
    expect(useEqualizer.getState().preset).toBe('custom');

    act(() => {
      useEqualizer.getState().resetEq();
    });
    expect(useEqualizer.getState().preset).toBe('flat');
    expect(useEqualizer.getState().bassBoost).toBe(0);
  });

  it('renders SleepTimerModal cleanly when open', () => {
    act(() => {
      root.render(<SleepTimerModal open={true} onClose={() => {}} />);
    });
    expect(document.body.textContent).toContain('Sleep Timer');
  });

  it.each<PlayerStyle>(PLAYER_STYLES.map((s) => s.id))(
    'renders PlayerBar, MobilePlayerBar, and MiniPlayer cleanly for %s style',
    (style) => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 404 }));
      const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
      act(() => {
        usePlayer.setState({
          nowPlaying: {
            videoId: 'test-track',
            title: 'Test Song',
            artist: 'Test Artist',
            durationSec: 180,
            artworkUrl: '',
            streamInfo: null,
            stream: null,
          },
          status: 'paused',
        });
        useUi.setState({ playerStyle: style, miniPlayerOpen: true });
        root.render(
          <MemoryRouter>
            <QueryClientProvider client={qc}>
              <PlayerBar />
              <MobilePlayerBar />
              <MiniPlayer />
            </QueryClientProvider>
          </MemoryRouter>,
        );
      });
      const styled = container.querySelectorAll(`[data-player-style="${style}"]`);
      expect(styled.length).toBe(3);
      expect(container.textContent).toContain('Test Song');
      qc.clear();
    },
  );
});
