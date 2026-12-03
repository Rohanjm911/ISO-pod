export interface ReleaseNotes {
  version: string;
  releasedAt: string;
  title: string;
  newFeatures: string[];
  fixedBugs: string[];
}

export const LAST_SEEN_VERSION_KEY = 'isopod:last-seen-version';
export const WELCOME_SEEN_KEY = 'isopod:welcome-seen-v1';

/**
 * Update this object whenever you push a new release.
 * Returning users will see the What's New popup once for each new `version`,
 * and open tabs will detect `/version.json` mismatches and offer a restart.
 */
export const CURRENT_RELEASE: ReleaseNotes = {
  version: '1.9.2',
  releasedAt: '2026-12-04',
  title: 'Audio Effects, Auto DAC & Lyric Fixes',
  newFeatures: [
    'Slowed + Reverb, Nightcore, 0.70x–1.50x Speed Control, Studio Reverb, Preserve Vocal Pitch, and Smart Volume Leveling in the Equalizer.',
    'Automatic USB DAC and Bluetooth Stereo output switching whenever a new audio device connects.',
    'Built-in Spotify Web Importer for playlists and tracks without needing a desktop extension.',
    'One-tap Mood Mixes (Late Night, Workout, Chill Drive, Focus, Feel Good) on Home.',
    'Save Queue as Playlist, Playlist Sort & Dedupe, Library Backup/Restore (.json), and Global Keyboard Shortcuts (press ?).',
  ],
  fixedBugs: [
    'Fixed responsive Lyrics header & toolbar layout across mobile, tablet, and desktop.',
    'Fixed all 25 lyric reveal animations so each style animates smoothly on its screen.',
    'Improved live lyric contrast and vertical centering in the mini player LCD bar.',
  ],
};

export function hasSeenCurrentRelease(): boolean {
  try {
    return localStorage.getItem(LAST_SEEN_VERSION_KEY) === CURRENT_RELEASE.version;
  } catch {
    return true;
  }
}

export function markCurrentReleaseSeen(): void {
  try {
    localStorage.setItem(LAST_SEEN_VERSION_KEY, CURRENT_RELEASE.version);
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function hasSeenWelcome(): boolean {
  try {
    return localStorage.getItem(WELCOME_SEEN_KEY) === '1';
  } catch {
    return true;
  }
}

export async function restartToLoadUpdate(): Promise<void> {
  markCurrentReleaseSeen();
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((reg) => reg.update().catch(() => {})));
    }
  } catch {
    // ignore cache cleanup failures
  }
  window.location.reload();
}
