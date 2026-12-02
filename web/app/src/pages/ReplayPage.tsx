import { BarChart3, Clock, Disc3, Flame, Headphones, Heart, Play, Sparkles, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { PageHeader } from '@/components/PageHeader';
import { Artwork } from '@/components/music/Artwork';
import { formatDuration } from '@/components/music/links';
import { useLocalLibrary } from '@/data/music/localLibrary';
import { computeTasteProfile, readTasteSignals, type HabitSlot } from '@/data/music/tasteProfile';
import { LYRIC_REVEAL_EFFECTS, useLyricsSettings } from '@/lyrics/settings';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';

const SLOT_LABELS: Record<HabitSlot, string> = {
  morning: 'Morning (5 AM – 12 PM)',
  afternoon: 'Afternoon (12 PM – 5 PM)',
  evening: 'Evening (5 PM – 10 PM)',
  late_night: 'Late Night (10 PM – 5 AM)',
};

export default function ReplayPage() {
  const favorites = useLocalLibrary((s) => s.favorites);
  const recentTracks = useLocalLibrary((s) => s.recentTracks);
  const visualizerMode = useUi((s) => s.visualizerMode);
  const revealEffect = useLyricsSettings((s) => s.revealEffect);

  const stats = useMemo(() => {
    const signals = readTasteSignals();
    const profile = computeTasteProfile({ favorites, recentTracks });
    const trackEntries = Object.entries(signals.tracks);
    const totalPlays = trackEntries.reduce((sum, [, s]) => sum + (s.plays || 0), 0);
    const totalCompletions = trackEntries.reduce((sum, [, s]) => sum + (s.completions || 0), 0);
    const completionRate = totalPlays > 0 ? Math.min(100, Math.round((totalCompletions / totalPlays) * 100)) : 0;

    const trackMap = new Map(
      [...recentTracks, ...favorites].map((t) => [t.videoId, t]),
    );
    const topPlayed = trackEntries
      .map(([id, sig]) => ({
        id,
        plays: sig.plays || 0,
        completions: sig.completions || 0,
        track: trackMap.get(id) ?? null,
      }))
      .filter((item) => item.track !== null && item.plays > 0)
      .sort((a, b) => b.plays - a.plays || b.completions - a.completions)
      .slice(0, 10);

    const slotActivity = (['morning', 'afternoon', 'evening', 'late_night'] as HabitSlot[]).map((slot) => {
      const bucket = signals.slots?.[slot];
      const genreSum = Object.values(bucket?.genres ?? {}).reduce((a, b) => a + b, 0);
      const artistSum = Object.values(bucket?.artists ?? {}).reduce((a, b) => a + b, 0);
      return { slot, label: SLOT_LABELS[slot], score: Math.round((genreSum + artistSum) * 10) / 10 };
    });
    const maxSlotScore = Math.max(1, ...slotActivity.map((s) => s.score));

    return {
      profile,
      totalPlays,
      totalCompletions,
      completionRate,
      topPlayed,
      slotActivity,
      maxSlotScore,
    };
  }, [favorites, recentTracks]);

  const activeRevealLabel =
    LYRIC_REVEAL_EFFECTS.find((e) => e.value === revealEffect)?.label ?? revealEffect;

  return (
    <div className="mx-auto max-w-5xl px-page pt-5 pb-12">
      <PageHeader title="Replay & Stats" />
      <p className="mb-6 type-callout text-secondary">
        Your personal listening breakdown powered by local play history, completions, and time-of-day habits.
      </p>

      {/* Top KPI Grid */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-[14px] border border-divider bg-quinary/70 p-4">
          <div className="mb-1 flex items-center gap-2 text-key">
            <Headphones size={16} />
            <span className="type-caption-emphasized uppercase tracking-wider">Total Plays</span>
          </div>
          <p className="type-title-1-emphasized tabular-nums text-primary">{stats.totalPlays}</p>
          <p className="type-caption text-secondary">{stats.totalCompletions} full listens</p>
        </div>

        <div className="rounded-[14px] border border-divider bg-quinary/70 p-4">
          <div className="mb-1 flex items-center gap-2 text-[#30d158]">
            <Flame size={16} />
            <span className="type-caption-emphasized uppercase tracking-wider">Completion</span>
          </div>
          <p className="type-title-1-emphasized tabular-nums text-primary">{stats.completionRate}%</p>
          <p className="type-caption text-secondary">Track finish rate</p>
        </div>

        <div className="rounded-[14px] border border-divider bg-quinary/70 p-4">
          <div className="mb-1 flex items-center gap-2 text-[#ff375f]">
            <Heart size={16} />
            <span className="type-caption-emphasized uppercase tracking-wider">Favorites</span>
          </div>
          <p className="type-title-1-emphasized tabular-nums text-primary">{favorites.length}</p>
          <p className="type-caption text-secondary">Liked tracks saved</p>
        </div>

        <div className="rounded-[14px] border border-divider bg-quinary/70 p-4">
          <div className="mb-1 flex items-center gap-2 text-[#0a84ff]">
            <Sparkles size={16} />
            <span className="type-caption-emphasized uppercase tracking-wider">Active Setup</span>
          </div>
          <p className="truncate type-title-3 text-primary capitalize">{visualizerMode}</p>
          <p className="truncate type-caption text-secondary">Lyrics: {activeRevealLabel}</p>
        </div>
      </div>

      {/* Top Genres & Top Artists */}
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-[16px] border border-divider bg-quinary/60 p-4">
          <h2 className="mb-3 flex items-center gap-2 type-title-3 text-primary">
            <Disc3 size={16} className="text-key" /> Top Genres
          </h2>
          {stats.profile.topGenres.length === 0 ? (
            <p className="type-callout text-secondary">Play a few songs to unlock your genre breakdown.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.profile.topGenres.slice(0, 6).map((g) => {
                const max = stats.profile.topGenres[0]?.score || 1;
                const pct = Math.max(8, Math.round((g.score / max) * 100));
                return (
                  <div key={g.genre}>
                    <div className="mb-1 flex justify-between type-callout">
                      <span className="font-medium text-primary">{g.genre}</span>
                      <span className="tabular-nums text-secondary">{Math.round(g.score)} pts</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-quaternary">
                      <div className="h-full rounded-full bg-key-bg" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-[16px] border border-divider bg-quinary/60 p-4">
          <h2 className="mb-3 flex items-center gap-2 type-title-3 text-primary">
            <UserRound size={16} className="text-key" /> Top Artists
          </h2>
          {stats.profile.topArtists.length === 0 ? (
            <p className="type-callout text-secondary">Your top artists will appear as you listen.</p>
          ) : (
            <div className="space-y-2.5">
              {stats.profile.topArtists.slice(0, 6).map((a) => {
                const max = stats.profile.topArtists[0]?.score || 1;
                const pct = Math.max(8, Math.round((a.score / max) * 100));
                return (
                  <div key={a.artist}>
                    <div className="mb-1 flex justify-between type-callout">
                      <span className="truncate font-medium text-primary capitalize">{a.artist}</span>
                      <span className="tabular-nums text-secondary">{Math.round(a.score)} pts</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-quaternary">
                      <div className="h-full rounded-full bg-[#5e5ce6]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Time-of-Day Listening Habits */}
      <section className="mb-6 rounded-[16px] border border-divider bg-quinary/60 p-4">
        <h2 className="mb-3 flex items-center gap-2 type-title-3 text-primary">
          <Clock size={16} className="text-key" /> Time-of-Day Listening Habits
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {stats.slotActivity.map((item) => {
            const pct = Math.max(4, Math.round((item.score / stats.maxSlotScore) * 100));
            const isNow = item.slot === stats.profile.activeSlot;
            return (
              <div key={item.slot} className="rounded-[10px] bg-quaternary/50 p-3">
                <div className="mb-1.5 flex items-center justify-between type-callout">
                  <span className="font-medium text-primary">
                    {item.label} {isNow && <span className="ml-1 text-[11px] font-semibold text-key">• Now</span>}
                  </span>
                  <span className="tabular-nums text-secondary">{item.score}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-quinary">
                  <div className="h-full rounded-full bg-key-bg" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Most Played Songs */}
      <section className="rounded-[16px] border border-divider bg-quinary/60 p-4">
        <h2 className="mb-3 flex items-center gap-2 type-title-3 text-primary">
          <BarChart3 size={16} className="text-key" /> Most Played Tracks
        </h2>
        {stats.topPlayed.length === 0 ? (
          <p className="type-callout text-secondary">No tracked plays yet. Start playing music to build your Replay chart!</p>
        ) : (
          <div className="divide-y divide-divider">
            {stats.topPlayed.map((item, idx) => {
              const track = item.track!;
              return (
                <div key={track.videoId} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 text-center type-callout-emphasized tabular-nums text-secondary">{idx + 1}</span>
                  <Artwork src={track.thumbnail} displayWidth={40} radius="var(--radius-artwork-small)" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate type-body-emphasized text-primary">{track.title}</p>
                    <p className="truncate type-callout text-secondary">
                      {track.artists.map((a) => a.name).join(', ')}
                    </p>
                  </div>
                  <span className="hidden type-callout tabular-nums text-secondary sm:inline">
                    {item.plays} {item.plays === 1 ? 'play' : 'plays'}
                  </span>
                  <span className="type-callout tabular-nums text-secondary">{formatDuration(track.durationSec)}</span>
                  <button
                    type="button"
                    aria-label={`Play ${track.title}`}
                    onClick={() =>
                      usePlayer.getState().playTracks(
                        stats.topPlayed.map((x) => x.track!),
                        idx,
                        { title: 'Replay Top Tracks', type: 'queue' },
                      )
                    }
                    className="grid size-8 place-items-center rounded-full bg-key-bg text-white hover:opacity-90"
                  >
                    <Play size={13} fill="currentColor" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
