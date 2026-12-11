import { lazy, Suspense, useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { DacDetectedToast } from '@/components/DacDetectedToast';
import { SlowNetworkToast } from '@/components/SlowNetworkToast';
import { PrefetchLink } from '@/components/PrefetchLink';
import { StartupScreen } from '@/components/StartupScreen';
import { UpdateNotesModal } from '@/components/UpdateNotesModal';
import { WelcomeModal } from '@/components/WelcomeModal';
import { useExtension } from '@/extension/useExtension';
import { useProxyChecking, useProxyUrl } from '@/lib/iosProxy';
import { isIosDevice, isPhoneBrowser } from '@/lib/platform';
import { sizedArtwork } from '@/lib/artwork';
import { extractVibrantAccent } from '@/lib/artworkColor';
import { resumeSession } from '@/party/listenTogether';
import { startPartySync } from '@/party/partySync';
import { useDiscordPresence } from '@/playback/discordPresence';
import { startHistoryReporting } from '@/playback/historyReporting';
import { startLivePresence } from '@/playback/livePresence';
import { initDacAutoDetection, useDacAudio } from '@/state/dacAudio';
import { initSlowNetworkMonitor } from '@/state/slowNetwork';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { Banner, bannerButtonClass } from './Banner';
import { MiniPlayer } from './MiniPlayer';
import { MobilePlayerBar } from './MobilePlayerBar';
import { MobileTabBar } from './MobileTabBar';
import { MobileTopBar } from './MobileTopBar';
import { PlayerBar } from './PlayerBar';
import { SidePanel } from './SidePanel';
import { Sidebar } from './Sidebar';
import { useKeyboardShortcuts } from './useKeyboardShortcuts';

const ios = isIosDevice();
const phone = isPhoneBrowser();
// made by TheRedDragon

// It carries am-lyrics; loaded the first time it opens, as the side panel's lyrics are.
const FullScreenPlayer = lazy(() => import('./FullScreenPlayer').then((m) => ({ default: m.FullScreenPlayer })));
const EqualizerModal = lazy(() => import('@/components/EqualizerModal').then((m) => ({ default: m.EqualizerModal })));
const SleepTimerModal = lazy(() => import('@/components/SleepTimerModal').then((m) => ({ default: m.SleepTimerModal })));
const ThemeModal = lazy(() => import('@/components/ThemeModal').then((m) => ({ default: m.ThemeModal })));
const UiRestartDialog = lazy(() => import('@/components/UiRestartDialog').then((m) => ({ default: m.UiRestartDialog })));
const BugReportModal = lazy(() => import('@/components/BugReportModal').then((m) => ({ default: m.BugReportModal })));
const KeyboardShortcutsModal = lazy(() =>
  import('@/components/KeyboardShortcutsModal').then((m) => ({ default: m.KeyboardShortcutsModal })),
);
const ShareSongModal = lazy(() => import('@/components/ShareSongModal').then((m) => ({ default: m.ShareSongModal })));

function AutoAccentSync() {
  const artworkUrl = usePlayer((s) => s.nowPlaying?.artworkUrl ?? null);
  const autoAccent = useUi((s) => s.autoAccentFromArt);

  useEffect(() => {
    const root = document.documentElement;
    const clear = () => {
      root.style.removeProperty('--keyColor');
      root.style.removeProperty('--keyColor-rgb');
      root.style.removeProperty('--keyColorBG');
      root.style.removeProperty('--keyColor-rollover');
      root.style.removeProperty('--keyColor-pressed');
    };
    if (!autoAccent || !artworkUrl) {
      clear();
      return;
    }
    let cancelled = false;
    void extractVibrantAccent(artworkUrl)
      .then((accent) => {
        if (cancelled || !accent) return;
        root.style.setProperty('--keyColor', accent.hex);
        root.style.setProperty('--keyColor-rgb', accent.rgb);
        root.style.setProperty('--keyColorBG', accent.hex);
        root.style.setProperty('--keyColor-rollover', accent.hex);
        root.style.setProperty('--keyColor-pressed', accent.hex);
      })
      .catch(() => {
        // leave current theme colors intact on CORS/decode errors
      });
    return () => {
      cancelled = true;
    };
  }, [artworkUrl, autoAccent]);

  return null;
}

function AmbientGlowLayer() {
  const artworkUrl = usePlayer((s) => s.nowPlaying?.artworkUrl ?? null);
  const intensity = useUi((s) => s.ambientGlowIntensity);
  const blur = useUi((s) => s.ambientGlowBlur);
  if (!artworkUrl || intensity <= 0) return null;

  // Render at 1/4 viewport dimensions and GPU-scale up to cut blur fill-rate by ~16x on mobile/low-end GPUs.
  const scaledBlur = Math.max(6, Math.round(blur / 4));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden contain-strict transition-opacity duration-500 will-change-[opacity]"
      style={{ opacity: intensity / 100 }}
    >
      <img
        src={sizedArtwork(artworkUrl, 60)}
        alt=""
        decoding="async"
        className="h-1/4 w-1/4 origin-top-left object-cover"
        style={{
          transform: 'translate3d(0, 0, 0) scale(4.6)',
          filter: `blur(${scaledBlur}px) saturate(1.35)`,
        }}
      />
    </div>
  );
}

/**
 * The app frame (report §1): glass sidebar, the scrolling page, the floating
 * player pill (or iPhone mini-player), the side panel, and the bottom band when there is one.
 */
export function AppShell() {
  useKeyboardShortcuts();
  useDiscordPresence();
  // Listen Together: pick a party back up after a reload, and keep the player in step with it.
  useEffect(() => {
    resumeSession();
    return startPartySync();
  }, []);
  // Plays into the account's YouTube Music history (Settings › Share Listening Activity).
  useEffect(() => startHistoryReporting(), []);
  // Counts this tab in the "listening now" figure beside the phone and PC apps.
  useEffect(() => startLivePresence(), []);
  // Auto-detects USB DACs across phones, tablets, and computers as soon as connected.
  useEffect(() => initDacAutoDetection(), []);
  // Shows a random network-joke popup when connection is slow or buffering stalls.
  useEffect(() => initSlowNetworkMonitor(), []);
  const extension = useExtension();
  const proxyUrl = useProxyUrl();
  const proxyChecking = useProxyChecking();
  const bannerDismissed = useUi((s) => s.installBannerDismissed);
  const dismissBanner = useUi((s) => s.dismissInstallBanner);
  const fullScreen = useUi((s) => s.fullScreen);
  const sidePanelOpen = useUi((s) => s.sidePanel !== null && !s.fullScreen);
  const sleepTimerOpen = useUi((s) => s.sleepTimerOpen);
  const setSleepTimerOpen = useUi((s) => s.setSleepTimerOpen);
  const equalizerOpen = useUi((s) => s.equalizerOpen);
  const setEqualizerOpen = useUi((s) => s.setEqualizerOpen);
  const themeModalOpen = useUi((s) => s.themeModalOpen);
  const setThemeModalOpen = useUi((s) => s.setThemeModalOpen);
  const bugReportOpen = useUi((s) => s.bugReportOpen);
  const setBugReportOpen = useUi((s) => s.setBugReportOpen);
  const shortcutsOpen = useUi((s) => s.shortcutsOpen);
  const setShortcutsOpen = useUi((s) => s.setShortcutsOpen);
  const shareTrack = useUi((s) => s.shareTrack);
  const setShareTrack = useUi((s) => s.setShareTrack);
  const pendingUiMode = useUi((s) => s.pendingUiMode);
  const labelsRedacted = useDacAudio((s) => s.labelsRedacted);
  const refreshDevices = useDacAudio((s) => s.refreshDevices);
  const [deviceBannerDismissed, setDeviceBannerDismissed] = useState(false);

  const canPromptDeviceLabels =
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
  const deviceBanner =
    labelsRedacted && !deviceBannerDismissed && canPromptDeviceLabels ? (
      <Banner
        title="Detect your connected Bluetooth & USB DAC."
        detail="Allow one-time audio label access so ISO pod matches your current headset/DAC and plays connect/disconnect alerts."
        action={
          <button
            type="button"
            className={bannerButtonClass}
            onClick={() => void refreshDevices(true, true)}
          >
            Detect Device
          </button>
        }
        onDismiss={() => setDeviceBannerDismissed(true)}
      />
    ) : null;

  let banner = null;
  if (ios || phone) {
    if (!proxyUrl && !proxyChecking && !bannerDismissed) {
      banner = (
        <Banner
          title={ios ? 'Connect YouTube streaming for iOS.' : 'Connect YouTube streaming for mobile.'}
          detail="Mobile browsers can’t run desktop extensions. Add your self-hosted iOS/CORS proxy URL in Settings."
          action={
            <PrefetchLink className={bannerButtonClass} to="/settings">
              Set Up Proxy
            </PrefetchLink>
          }
          onDismiss={dismissBanner}
        />
      );
    }
  } else if (extension.state === 'missing' && !proxyUrl && !proxyChecking && !bannerDismissed) {
    banner = (
      <Banner
        title="Play YouTube Music with the ISO pod extension."
        detail="Playback, YouTube Music sign-in, Spotify and Discord need the extension. Addons and lyrics work without it."
        action={
          <PrefetchLink className={bannerButtonClass} to="/extension">
            Get the Extension
          </PrefetchLink>
        }
        onDismiss={dismissBanner}
      />
    );
  }

  return (
    <div className="grid h-dvh grid-rows-[minmax(0,1fr)_auto]">
      {/* The side panel slides in from beyond the right edge; never let it scroll the page. */}
      <div className="relative min-h-0 overflow-hidden">
        <AutoAccentSync />
        <AmbientGlowLayer />
        <Sidebar />
        <MobileTopBar />
        {/* The page scrolls under the fixed sidebar and the floating player. */}
        <main
          id="scrollable-page"
          data-panel-open={sidePanelOpen || undefined}
          className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-y-contain pl-[calc(var(--web-navigation-width)+var(--safe-left))] pr-(--safe-right) transition-[padding-inline-end] duration-(--duration-panel) ease-panel md:data-[panel-open=true]:pr-[calc(var(--side-panel-width)+var(--safe-right))] data-tint:bg-(--page-tint) data-tint:transition-[background-color,padding-inline-end] data-tint:duration-300 data-tint:ease-in max-md:pt-[calc(var(--mobile-top-bar-height)+var(--safe-top))] max-md:pl-(--safe-left)"
        >
          {/* Clears the floating pill / mobile mini-player + bottom tab bar and iOS home indicator. */}
          <div className="min-h-full pb-[calc(var(--player-pill-height)+var(--player-bottom-offset)+var(--safe-bottom)+40px)] max-md:pb-[calc(var(--mobile-tab-bar-height)+var(--mini-player-height)+var(--safe-bottom)+32px)]">
            <Outlet />
          </div>
        </main>
        <PlayerBar />
        <MobilePlayerBar />
        <MobileTabBar />
        <SidePanel />
        <MiniPlayer />
        <DacDetectedToast />
        <SlowNetworkToast />
      </div>
      {(deviceBanner || banner) && (
        <div className="flex flex-col">
          {deviceBanner}
          {banner}
        </div>
      )}
      {sleepTimerOpen && (
        <Suspense fallback={null}>
          <SleepTimerModal open={sleepTimerOpen} onClose={() => setSleepTimerOpen(false)} />
        </Suspense>
      )}
      {equalizerOpen && (
        <Suspense fallback={null}>
          <EqualizerModal open={equalizerOpen} onClose={() => setEqualizerOpen(false)} />
        </Suspense>
      )}
      {themeModalOpen && (
        <Suspense fallback={null}>
          <ThemeModal open={themeModalOpen} onClose={() => setThemeModalOpen(false)} />
        </Suspense>
      )}
      {bugReportOpen && (
        <Suspense fallback={null}>
          <BugReportModal open={bugReportOpen} onClose={() => setBugReportOpen(false)} />
        </Suspense>
      )}
      {shortcutsOpen && (
        <Suspense fallback={null}>
          <KeyboardShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
        </Suspense>
      )}
      {shareTrack && (
        <Suspense fallback={null}>
          <ShareSongModal track={shareTrack} onClose={() => setShareTrack(null)} />
        </Suspense>
      )}
      {pendingUiMode && (
        <Suspense fallback={null}>
          <UiRestartDialog />
        </Suspense>
      )}
      <StartupScreen />
      <WelcomeModal />
      <UpdateNotesModal />
      {fullScreen && (
        <Suspense fallback={null}>
          <FullScreenPlayer />
        </Suspense>
      )}
    </div>
  );
}
