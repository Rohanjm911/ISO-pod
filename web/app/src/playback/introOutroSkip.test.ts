import { describe, expect, it } from 'vitest';
import {
  detectIntroOutroFromLyrics,
  findActiveSkipSegment,
  isYouTubeMusicSource,
  mergeSegments,
  segmentKey,
  type SkipSegment,
} from './introOutroSkip';
import type { LyricLine } from '@/lyrics/model';

const line = (timeMs: number, endMs: number, text: string): LyricLine => ({
  timeMs,
  words: [{ startMs: timeMs, endMs, text, syllables: [] }],
  text,
  sungUntilMs: endMs,
  background: null,
  alignment: 'start',
});

describe('introOutroSkip', () => {
  it('merges overlapping or adjacent skip segments', () => {
    const merged = mergeSegments([
      { startSec: 0, endSec: 18, category: 'intro', source: 'sponsorblock' },
      { startSec: 18.8, endSec: 32, category: 'music_offtopic', source: 'sponsorblock' },
      { startSec: 210, endSec: 240, category: 'outro', source: 'sponsorblock' },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0]!.startSec).toBe(0);
    expect(merged[0]!.endSec).toBe(32);
    expect(merged[1]!.startSec).toBe(210);
  });

  it('detects only long outro credits from synced lyrics and never skips intros', () => {
    const lines: LyricLine[] = [
      line(28_000, 32_000, 'First sung line'),
      line(90_000, 95_000, 'Chorus line'),
      line(175_000, 180_000, 'Final sung line'),
    ];
    // 220s total duration -> 28s intro (kept) and 40s trailing credits (skipped)
    const segments = detectIntroOutroFromLyrics(lines, 220);
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ category: 'outro', source: 'lyrics', endSec: 220 });
    expect(segments[0]!.startSec).toBeCloseTo(183.5, 1);
  });

  it('ignores normal short musical intros and outros', () => {
    const lines: LyricLine[] = [
      line(8_000, 12_000, 'Starts quickly'),
      line(170_000, 175_000, 'Ends near track end'),
    ];
    const segments = detectIntroOutroFromLyrics(lines, 182);
    expect(segments).toHaveLength(0);
  });

  it('matches active outro segment once and respects skippedKeys', () => {
    const segments: SkipSegment[] = [
      { startSec: 195, endSec: 225, category: 'outro', source: 'sponsorblock' },
    ];
    const skipped = new Set<string>();
    const active = findActiveSkipSegment(segments, 196.2, skipped);
    expect(active).not.toBeNull();
    skipped.add(segmentKey(active!));
    expect(findActiveSkipSegment(segments, 200, skipped)).toBeNull();
  });

  it('enables auto-skip only for YouTube Music source tracks', () => {
    expect(isYouTubeMusicSource('dQw4w9WgXcQ', 'YTMUSIC')).toBe(true);
    expect(isYouTubeMusicSource('dQw4w9WgXcQ', 'VISIONOS')).toBe(true);
    expect(isYouTubeMusicSource('dQw4w9WgXcQ', 'WEB')).toBe(true);
    expect(isYouTubeMusicSource('dQw4w9WgXcQ', 'Tidal')).toBe(false);
    expect(isYouTubeMusicSource('dQw4w9WgXcQ', 'Audius')).toBe(false);
    expect(isYouTubeMusicSource('audius:12345', 'Audius')).toBe(false);
    expect(isYouTubeMusicSource('itunes:98765', 'iTunes Preview')).toBe(false);
    expect(isYouTubeMusicSource('addon:qobuz:111', 'Qobuz')).toBe(false);
    expect(isYouTubeMusicSource('local:track-1', 'Local')).toBe(false);
  });
});
