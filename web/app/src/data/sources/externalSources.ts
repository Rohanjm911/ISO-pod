import { best, type MatchCandidate, type MatchTarget } from '@/data/match/trackMatcher';
import { searchSongs } from '@/data/music/api';
import type { Track } from '@/data/music/types';
import { siteRateLimiter } from '@/lib/rateLimiter';
import type { ResolvedAddonStream } from './addonClient';

const AUDIUS_BASE = 'https://discoveryprovider.audius.co/v1';
const ITUNES_BASE = 'https://itunes.apple.com';
const HIFI_MIRRORS = [
  'https://triton.squid.wtf',
  'https://api.monochrome.tf',
];
const TIMEOUT_MS = 4000;
const HIFI_TIMEOUT_MS = 3200;

interface AudiusRawTrack {
  id?: string;
  title?: string;
  duration?: number;
  genre?: string;
  user?: { name?: string; handle?: string };
  artwork?: { '150x150'?: string; '480x480'?: string; '1000x1000'?: string };
}

interface ItunesRawTrack {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
}

export function isExternalTrackId(videoId: string): boolean {
  return videoId.startsWith('audius:') || videoId.startsWith('itunes:');
}

export function buildAudiusStreamUrl(trackId: string): string {
  return `${AUDIUS_BASE}/tracks/${encodeURIComponent(trackId)}/stream?app_name=ISO-pod`;
}

/** Search full-length streamable tracks from Audius Discovery Network. */
export async function searchAudiusTracks(query: string, limit = 15): Promise<Track[]> {
  if (!query.trim() || typeof fetch !== 'function') return [];
  try {
    const url = `${AUDIUS_BASE}/tracks/search?query=${encodeURIComponent(query)}&app_name=ISO-pod`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusRawTrack[] };
    const rows = Array.isArray(json.data) ? json.data : [];

    return rows
      .filter((r) => Boolean(r.id && r.title) && (typeof r.duration !== 'number' || r.duration === 0 || r.duration >= 45))
      .slice(0, limit)
      .map((r): Track => ({
        videoId: `audius:${r.id}`,
        title: r.title!,
        artists: [{ name: r.user?.name || r.user?.handle || 'Unknown Artist', id: null }],
        album: r.genre ? { name: r.genre, id: null } : null,
        durationSec: typeof r.duration === 'number' && r.duration > 0 ? Math.round(r.duration) : null,
        explicit: false,
        thumbnail: r.artwork?.['480x480'] ?? r.artwork?.['150x150'] ?? null,
        index: null,
        plays: null,
      }));
  } catch {
    return [];
  }
}

/** Fetch trending full-length streamable tracks from Audius Discovery Network. */
export async function fetchAudiusTrendingTracks(limit = 16, genre?: string): Promise<Track[]> {
  if (typeof fetch !== 'function') return [];
  try {
    const params = new URLSearchParams({ app_name: 'ISO-pod', limit: String(limit) });
    if (genre) params.set('genre', genre);
    const url = `${AUDIUS_BASE}/tracks/trending?${params.toString()}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return [];
    const json = (await res.json()) as { data?: AudiusRawTrack[] };
    const rows = Array.isArray(json.data) ? json.data : [];

    return rows
      .filter((r) => Boolean(r.id && r.title) && (typeof r.duration !== 'number' || r.duration === 0 || r.duration >= 45))
      .slice(0, limit)
      .map((r): Track => ({
        videoId: `audius:${r.id}`,
        title: r.title!,
        artists: [{ name: r.user?.name || r.user?.handle || 'Unknown Artist', id: null }],
        album: r.genre ? { name: r.genre, id: null } : null,
        durationSec: typeof r.duration === 'number' && r.duration > 0 ? Math.round(r.duration) : null,
        explicit: false,
        thumbnail: r.artwork?.['480x480'] ?? r.artwork?.['150x150'] ?? null,
        index: null,
        plays: null,
      }));
  } catch {
    return [];
  }
}

interface ItunesRssEntry {
  id?: { attributes?: { 'im:id'?: string } };
  'im:name'?: { label?: string };
  'im:artist'?: { label?: string };
  'im:collection'?: { 'im:name'?: { label?: string } };
  'im:image'?: Array<{ label?: string }>;
}

/** Fetch live Top Songs chart from Apple iTunes RSS feed (no API key or extension required). */
export async function fetchItunesChartTracks(country: 'in' | 'us' = 'in', limit = 16): Promise<Track[]> {
  if (typeof fetch !== 'function') return [];
  try {
    const url = `${ITUNES_BASE}/${country}/rss/topsongs/limit=${limit}/json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return [];
    const json = (await res.json()) as { feed?: { entry?: ItunesRssEntry[] } };
    const entries = Array.isArray(json.feed?.entry) ? json.feed.entry : [];

    return entries
      .filter((e) => Boolean(e.id?.attributes?.['im:id'] && e['im:name']?.label))
      .slice(0, limit)
      .map((e): Track => {
        const id = e.id!.attributes!['im:id']!;
        const images = e['im:image'] ?? [];
        const rawArt = images[images.length - 1]?.label ?? null;
        return {
          videoId: `itunes:${id}`,
          title: e['im:name']!.label!,
          artists: [{ name: e['im:artist']?.label || 'Unknown Artist', id: null }],
          album: e['im:collection']?.['im:name']?.label
            ? { name: e['im:collection']['im:name'].label, id: null }
            : null,
          durationSec: null,
          explicit: false,
          thumbnail: rawArt ? rawArt.replace(/\d+x\d+bb/, '600x600bb') : null,
          index: null,
          plays: null,
        };
      });
  } catch {
    return [];
  }
}

/** Search track metadata from iTunes Search API as an alternative catalog source. */
export async function searchItunesTracks(query: string, limit = 15): Promise<Track[]> {
  if (!query.trim() || typeof fetch !== 'function') return [];
  try {
    const url = `${ITUNES_BASE}/search?term=${encodeURIComponent(query)}&media=music&entity=song&limit=${limit}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: ItunesRawTrack[] };
    const rows = Array.isArray(json.results) ? json.results : [];

    return rows
      .filter((r) => Boolean(r.trackId && r.trackName))
      .map((r): Track => ({
        videoId: `itunes:${r.trackId}`,
        title: r.trackName!,
        artists: [{ name: r.artistName || 'Unknown Artist', id: null }],
        album: r.collectionName ? { name: r.collectionName, id: null } : null,
        durationSec: typeof r.trackTimeMillis === 'number' ? Math.round(r.trackTimeMillis / 1000) : null,
        explicit: false,
        thumbnail: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : null,
        index: null,
        plays: null,
      }));
  } catch {
    return [];
  }
}

/**
 * Search alternative music sources (Audius full streams + iTunes catalog)
 * when YouTube search is unavailable or needs broader coverage.
 */
export async function searchExternalTracks(query: string, limit = 15): Promise<Track[]> {
  try {
    await siteRateLimiter.acquire('external');
  } catch {
    return [];
  }
  const [audiusRes, itunesRes] = await Promise.allSettled([
    searchAudiusTracks(query, limit),
    searchItunesTracks(query, Math.min(10, limit)),
  ]);

  const combined: Track[] = [];
  const seen = new Set<string>();

  const pushUnique = (tracks: Track[]) => {
    for (const t of tracks) {
      const key = `${t.title.toLowerCase().trim()}__${(t.artists[0]?.name ?? '').toLowerCase().trim()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      combined.push(t);
    }
  };

  if (audiusRes.status === 'fulfilled') pushUnique(audiusRes.value);
  if (itunesRes.status === 'fulfilled') pushUnique(itunesRes.value);

  return combined.slice(0, limit);
}

/**
 * Resolve a full-length YouTube Music videoId for an external/chart track hint
 * so chart songs play full-length instead of 30s preview clips.
 */
export async function resolveFullLengthYouTubeMatch(hint?: {
  title?: string;
  artist?: string;
  album?: string | null;
  durationSec?: number | null;
}): Promise<string | null> {
  if (!hint?.title) return null;
  try {
    const query = `${hint.title} ${hint.artist ?? ''}`.trim();
    const songs = await searchSongs(query);
    if (!songs.length) return null;
    const target: MatchTarget = {
      title: hint.title,
      artist: hint.artist ?? '',
      durationSec: hint.durationSec ?? null,
      album: hint.album ?? null,
    };
    const candidates: Array<MatchCandidate & { track: Track }> = songs.map((t) => ({
      track: t,
      title: t.title,
      artist: t.artists.map((a) => a.name).join(', '),
      durationSec: t.durationSec,
      album: t.album?.name ?? null,
    }));
    const matched = best(candidates, target);
    return matched?.track.videoId ?? songs[0]?.videoId ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolve a playable audio stream from built-in non-YouTube sources (Audius full MP3,
 * or strict match on Audius for a track hint, with optional iTunes 30s preview fallback).
 */
export async function resolveExternalAudioStream(
  videoId: string,
  hint?: { title?: string; artist?: string; album?: string | null; durationSec?: number | null },
  options?: { allowPreview?: boolean },
): Promise<ResolvedAddonStream | null> {
  if (typeof fetch !== 'function') return null;
  const allowPreview = options?.allowPreview ?? true;

  // 1. Direct Audius track ID
  if (videoId.startsWith('audius:')) {
    const trackId = videoId.slice('audius:'.length);
    if (!trackId) return null;
    let title = hint?.title ?? 'Audius Track';
    let artist = hint?.artist ?? '';
    let artworkUrl: string | null = null;
    let durationSec = hint?.durationSec ?? 0;

    try {
      const res = await fetch(`${AUDIUS_BASE}/tracks/${encodeURIComponent(trackId)}?app_name=ISO-pod`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const json = (await res.json()) as { data?: AudiusRawTrack };
        if (json.data) {
          title = json.data.title ?? title;
          artist = json.data.user?.name ?? artist;
          artworkUrl = json.data.artwork?.['480x480'] ?? json.data.artwork?.['150x150'] ?? null;
          durationSec = json.data.duration ?? durationSec;
        }
      }
    } catch {
      // Stream URL still works directly using hint metadata
    }

    return {
      addonId: 'audius',
      addonName: 'Audius',
      kind: 'url',
      value: buildAudiusStreamUrl(trackId),
      title,
      artist,
      artworkUrl,
      durationSec,
      codec: 'MP3',
      formatLabel: 'MP3 320kbps • Audius',
      bitrateKbps: 320,
      sampleRateHz: 44100,
      bitDepth: null,
    };
  }

  // 2. Match track hint strictly on Audius Discovery Network
  if (hint?.title) {
    const query = `${hint.title} ${hint.artist ?? ''}`.trim();
    const audiusTracks = await searchAudiusTracks(query, 8);
    if (audiusTracks.length > 0) {
      const target: MatchTarget = {
        title: hint.title,
        artist: hint.artist ?? '',
        durationSec: hint.durationSec ?? null,
        album: hint.album ?? null,
      };
      const candidates: Array<MatchCandidate & { track: Track }> = audiusTracks.map((t) => ({
        track: t,
        title: t.title,
        artist: t.artists.map((a) => a.name).join(', '),
        durationSec: t.durationSec,
        album: t.album?.name ?? null,
      }));
      const matched = best(candidates, target);
      if (matched) {
        const trackId = matched.track.videoId.slice('audius:'.length);
        return {
          addonId: 'audius',
          addonName: 'Audius',
          kind: 'url',
          value: buildAudiusStreamUrl(trackId),
          title: matched.track.title,
          artist: matched.artist,
          artworkUrl: matched.track.thumbnail,
          durationSec: matched.track.durationSec ?? 0,
          codec: 'MP3',
          formatLabel: 'MP3 320kbps • Audius',
          bitrateKbps: 320,
          sampleRateHz: 44100,
          bitDepth: null,
        };
      }
    }
  }

  // 3. Direct iTunes lookup fallback (preview stream only when full-length sources are unavailable)
  if (allowPreview && videoId.startsWith('itunes:')) {
    const itunesId = videoId.slice('itunes:'.length);
    try {
      const res = await fetch(`${ITUNES_BASE}/lookup?id=${encodeURIComponent(itunesId)}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) {
        const json = (await res.json()) as { results?: ItunesRawTrack[] };
        const item = json.results?.[0];
        if (item?.previewUrl) {
          return {
            addonId: 'itunes',
            addonName: 'Apple iTunes',
            kind: 'url',
            value: item.previewUrl,
            title: item.trackName ?? hint?.title ?? 'Track',
            artist: item.artistName ?? hint?.artist ?? '',
            artworkUrl: item.artworkUrl100 ? item.artworkUrl100.replace('100x100bb', '600x600bb') : null,
            durationSec: 30,
            codec: 'AAC',
            formatLabel: 'AAC 256kbps • iTunes',
            bitrateKbps: 256,
            sampleRateHz: 44100,
            bitDepth: null,
          };
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

interface HifiTrackHit {
  id?: string | number;
  title?: string;
  duration?: number;
  artist?: { name?: string };
  artists?: Array<{ name?: string }>;
  album?: { title?: string; cover?: string };
}

interface HifiStreamResponse {
  data?: {
    manifest?: string;
    manifestMimeType?: string;
    bitDepth?: number;
    sampleRate?: number;
    audioQuality?: string;
    OriginalTrackUrl?: string;
    url?: string;
  };
  OriginalTrackUrl?: string;
  url?: string;
}

/**
 * Built-in Hi-Res Lossless (FLAC) resolver requiring zero manual addon setup.
 * Races public HiFi/Squid API mirrors with a short timeout and returns null cleanly
 * so playback falls back immediately to YouTube / Audius when unavailable.
 */
export async function resolveBuiltinLosslessStream(hint?: {
  title?: string;
  artist?: string;
  album?: string | null;
  durationSec?: number | null;
}): Promise<ResolvedAddonStream | null> {
  if (!hint?.title || typeof fetch !== 'function') return null;
  const query = `${hint.title} ${hint.artist ?? ''}`.trim();
  if (!query) return null;

  const target: MatchTarget = {
    title: hint.title,
    artist: hint.artist ?? '',
    durationSec: hint.durationSec ?? null,
    album: hint.album ?? null,
  };

  for (const base of HIFI_MIRRORS) {
    try {
      const searchRes = await fetch(`${base}/search/?s=${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(HIFI_TIMEOUT_MS),
      });
      if (!searchRes.ok) continue;
      const searchJson = (await searchRes.json()) as {
        data?: { items?: HifiTrackHit[] };
        items?: HifiTrackHit[];
      };
      const items = searchJson.data?.items ?? searchJson.items ?? [];
      if (!Array.isArray(items) || items.length === 0) continue;

      const candidates: Array<MatchCandidate & { raw: HifiTrackHit }> = items
        .filter((item) => item.id != null && item.title)
        .map((item) => ({
          raw: item,
          title: item.title!,
          artist: item.artists?.map((a) => a.name).filter(Boolean).join(', ') || item.artist?.name || '',
          durationSec: typeof item.duration === 'number' ? item.duration : null,
          album: item.album?.title ?? null,
        }));

      const matched = best(candidates, target);
      if (!matched?.raw.id) continue;

      for (const qualityParam of ['HI_RES_LOSSLESS', 'LOSSLESS']) {
        const trackRes = await fetch(
          `${base}/track/?id=${encodeURIComponent(String(matched.raw.id))}&quality=${qualityParam}`,
          { signal: AbortSignal.timeout(HIFI_TIMEOUT_MS) },
        );
        if (!trackRes.ok) continue;
        const json = (await trackRes.json()) as HifiStreamResponse;
        const payload = json.data ?? json;
        const directUrl = (payload as { OriginalTrackUrl?: string; url?: string }).OriginalTrackUrl ?? (payload as { url?: string }).url;

        if (directUrl && /^https?:\/\//i.test(directUrl)) {
          const sampleRate = json.data?.sampleRate ?? 44100;
          const bitDepth = json.data?.bitDepth ?? (qualityParam === 'HI_RES_LOSSLESS' ? 24 : 16);
          return {
            addonId: 'builtin-hires',
            addonName: 'Hi-Res Lossless',
            kind: 'url',
            value: directUrl,
            title: matched.title,
            artist: matched.artist,
            artworkUrl: null,
            durationSec: matched.durationSec ?? 0,
            codec: 'FLAC',
            formatLabel: `FLAC ${bitDepth}-bit ${Math.round(sampleRate / 1000)}kHz • Hi-Res`,
            bitrateKbps: qualityParam === 'HI_RES_LOSSLESS' ? 2304 : 1411,
            sampleRateHz: sampleRate,
            bitDepth,
          };
        }

        const manifestB64 = json.data?.manifest;
        if (manifestB64) {
          const decoded = atob(manifestB64);
          if (decoded.trim().startsWith('{')) {
            const parsed = JSON.parse(decoded) as { urls?: string[]; codecs?: string };
            const firstUrl = parsed.urls?.[0];
            if (firstUrl && /^https?:\/\//i.test(firstUrl)) {
              const sampleRate = json.data?.sampleRate ?? 44100;
              const bitDepth = json.data?.bitDepth ?? (qualityParam === 'HI_RES_LOSSLESS' ? 24 : 16);
              return {
                addonId: 'builtin-hires',
                addonName: 'Hi-Res Lossless',
                kind: 'url',
                value: firstUrl,
                title: matched.title,
                artist: matched.artist,
                artworkUrl: null,
                durationSec: matched.durationSec ?? 0,
                codec: parsed.codecs?.toUpperCase() || 'FLAC',
                formatLabel: `${parsed.codecs?.toUpperCase() || 'FLAC'} ${bitDepth}-bit ${Math.round(sampleRate / 1000)}kHz • Hi-Res`,
                bitrateKbps: qualityParam === 'HI_RES_LOSSLESS' ? 2304 : 1411,
                sampleRateHz: sampleRate,
                bitDepth,
              };
            }
          } else if (decoded.includes('<MPD')) {
            const sampleRate = json.data?.sampleRate ?? 44100;
            const bitDepth = json.data?.bitDepth ?? (qualityParam === 'HI_RES_LOSSLESS' ? 24 : 16);
            return {
              addonId: 'builtin-hires',
              addonName: 'Hi-Res Lossless',
              kind: 'manifest',
              value: decoded,
              title: matched.title,
              artist: matched.artist,
              artworkUrl: null,
              durationSec: matched.durationSec ?? 0,
              codec: 'FLAC',
              formatLabel: `FLAC ${bitDepth}-bit ${Math.round(sampleRate / 1000)}kHz • Hi-Res`,
              bitrateKbps: qualityParam === 'HI_RES_LOSSLESS' ? 2304 : 1411,
              sampleRateHz: sampleRate,
              bitDepth,
            };
          }
        }
      }
    } catch {
      // Try next mirror or fall back cleanly
    }
  }

  return null;
}
