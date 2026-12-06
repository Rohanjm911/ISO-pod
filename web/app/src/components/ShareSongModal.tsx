import { Check, Copy, Download, Image as ImageIcon, Loader2, Music2, Share2, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Artwork } from '@/components/music/Artwork';
import type { Track } from '@/data/music/types';
import { shareOrDownloadLyricCard } from '@/lyrics/lyricCard';
import { parseTtml } from '@/lyrics/parse';
import { useLyrics } from '@/lyrics/useLyrics';
import { usePlayer } from '@/state/player';

const CARD_THEMES = [
  { id: 'crimson', label: 'Crimson', accent: '#fa243c', stops: ['#230811', '#3b0b1a'] as [string, string] },
  { id: 'emerald', label: 'Spotify Green', accent: '#1db954', stops: ['#071e12', '#0b3620'] as [string, string] },
  { id: 'violet', label: 'Midnight Violet', accent: '#8b5cf6', stops: ['#130b29', '#25144a'] as [string, string] },
  { id: 'ocean', label: 'Ocean Cyan', accent: '#0ea5e9', stops: ['#071926', '#0c2d45'] as [string, string] },
  { id: 'sunset', label: 'Sunset Gold', accent: '#f97316', stops: ['#241106', '#3d1c0a'] as [string, string] },
  { id: 'obsidian', label: 'Obsidian', accent: '#a1a1aa', stops: ['#111113', '#1d1d22'] as [string, string] },
] as const;

const ART_SIZES = [
  { id: 'compact', label: 'Small', boxClass: 'size-12', displayWidth: 120 },
  { id: 'medium', label: 'Medium', boxClass: 'size-16', displayWidth: 226 },
  { id: 'large', label: 'Large', boxClass: 'size-24', displayWidth: 544 },
] as const;

type ArtSizeId = (typeof ART_SIZES)[number]['id'];

export function ShareSongModal({ track, onClose }: { track: Track | null; onClose: () => void }) {
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const isNowPlaying = Boolean(track && nowPlaying?.videoId === track.videoId);
  const lyricsQuery = useLyrics();

  const [themeId, setThemeId] = useState<string>(CARD_THEMES[0].id);
  const [artSizeId, setArtSizeId] = useState<ArtSizeId>('medium');
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const lines = useMemo(() => {
    if (!isNowPlaying || !lyricsQuery.data?.ttml) return [];
    return parseTtml(lyricsQuery.data.ttml)
      .map((l) => l.text.trim())
      .filter(Boolean);
  }, [isNowPlaying, lyricsQuery.data?.ttml]);

  useEffect(() => {
    setSelectedIndices([]);
    setFeedback(null);
    setCopied(false);
  }, [track?.videoId]);

  if (!track || typeof document === 'undefined') return null;

  const artistName = track.artists.map((a) => a.name).filter(Boolean).join(', ') || 'Unknown Artist';
  const activeTheme = CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0];
  const activeArtSize = ART_SIZES.find((s) => s.id === artSizeId) ?? ART_SIZES[1];
  const selectedLines = selectedIndices
    .slice()
    .sort((a, b) => a - b)
    .map((idx) => lines[idx])
    .filter((t): t is string => Boolean(t));

  const toggleLine = (idx: number) => {
    setSelectedIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= 4) return [...prev.slice(1), idx];
      return [...prev, idx];
    });
  };

  const handleCopyQuote = async () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const quotePart = selectedLines.length > 0 ? `\n\n“${selectedLines.join(' / ')}”` : '';
    const text = `🎵 ${track.title} — ${artistName}${quotePart}\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setFeedback('Song & lyrics snippet copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setFeedback('Clipboard access blocked.');
    }
  };

  const handleShareCard = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const outcome = await shareOrDownloadLyricCard({
        title: track.title,
        artist: artistName,
        artworkUrl: track.thumbnail,
        artworkSize: artSizeId,
        lineText: selectedLines[0] ?? `Listening to ${track.title}`,
        quoteLines: selectedLines.length > 0 ? selectedLines : [`Listening to ${track.title}`],
        accentColor: activeTheme.accent,
        bgStops: activeTheme.stops,
      });
      setFeedback(outcome === 'shared' ? 'Shared via system share sheet!' : 'Song & Lyrics card downloaded (PNG)!');
    } catch {
      setFeedback('Could not generate card.');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/60 p-4 [backdrop-filter:blur(12px)] animate-spring-popup"
      role="dialog"
      aria-modal="true"
      aria-label="Share Song and Lyrics"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-[22px] border border-white/12 bg-page/90 shadow-glass backdrop-blur-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-divider px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[10px] bg-key-bg text-white">
              <Share2 size={15} />
            </span>
            <div>
              <h2 className="type-title-3 text-primary">Share Song &amp; Lyrics</h2>
              <p className="type-caption text-secondary">Select up to 4 lyric lines for your Spotify-style card</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close share modal"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-secondary transition-all hover:bg-quinary hover:text-primary active:scale-95 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 [scrollbar-width:none]">
          {/* Live Spotify-Style Card Preview */}
          <div
            className="relative overflow-hidden rounded-[18px] border border-white/15 p-4 text-white shadow-xl transition-all duration-200 hover:scale-[1.01]"
            style={{
              background: `linear-gradient(135deg, ${activeTheme.stops[0]}, ${activeTheme.stops[1]})`,
            }}
          >
            <div className="mb-3 flex items-center gap-3">
              <div className={`${activeArtSize.boxClass} shrink-0 transition-all duration-200`}>
                <Artwork src={track.thumbnail} displayWidth={activeArtSize.displayWidth} radius="8px" eager />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[14px] font-bold leading-tight">{track.title}</p>
                <p className="truncate text-[12px] text-white/75">{artistName}</p>
              </div>
            </div>
            <div className="min-h-[56px] space-y-1">
              {selectedLines.length > 0 ? (
                selectedLines.map((line, i) => (
                  <p key={i} className="text-[15px] font-extrabold leading-snug tracking-tight">
                    {i === 0 ? `“${line}` : line}
                    {i === selectedLines.length - 1 ? '”' : ''}
                  </p>
                ))
              ) : (
                <p className="text-[14px] font-semibold italic text-white/75">
                  {lines.length > 0 ? 'Tap lyric lines below to add a quote snippet…' : `Listening on ISO pod`}
                </p>
              )}
            </div>
            <div className="mt-3 flex items-center justify-between pt-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/75">
                <span className="inline-block h-1.5 w-4 rounded-full" style={{ background: activeTheme.accent }} />
                ISO pod • Hi-Res
              </span>
              {selectedLines.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIndices([])}
                  className="text-[11px] font-semibold text-white/80 underline hover:text-white"
                >
                  Clear ({selectedLines.length}/4)
                </button>
              )}
            </div>
          </div>

          {/* Card Color Picker */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 type-callout-emphasized text-secondary">
              <Sparkles size={13} /> Card Style
            </span>
            <div className="flex items-center gap-2">
              {CARD_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={`${t.label} card style`}
                  aria-pressed={themeId === t.id}
                  onClick={() => setThemeId(t.id)}
                  className={`size-6 rounded-full border-2 transition-transform ${
                    themeId === t.id ? 'scale-115 border-white' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                  style={{ background: t.accent }}
                />
              ))}
            </div>
          </div>

          {/* Album Art Size Picker */}
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 type-callout-emphasized text-secondary">
              <ImageIcon size={13} /> Album Art Size
            </span>
            <div className="flex items-center gap-1 rounded-[10px] bg-quinary p-1">
              {ART_SIZES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={artSizeId === s.id}
                  onClick={() => setArtSizeId(s.id)}
                  className={`rounded-[7px] px-2.5 py-1 type-caption font-semibold transition-colors ${
                    artSizeId === s.id
                      ? 'bg-key-bg text-white shadow-sm'
                      : 'text-secondary hover:text-primary'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Selective Lyrics Snippet Picker */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 type-callout-emphasized text-secondary">
                <Music2 size={13} /> Select Lyrics Snippet (max 4 lines)
              </span>
              {!isNowPlaying && (
                <span className="type-caption text-tertiary">Play track to load synced lyrics</span>
              )}
            </div>
            {isNowPlaying && lyricsQuery.isPending ? (
              <div className="flex items-center justify-center rounded-[12px] bg-quinary/60 py-6 text-secondary">
                <Loader2 size={18} className="animate-spin" />
              </div>
            ) : lines.length > 0 ? (
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-[12px] border border-divider bg-quinary/50 p-2 [scrollbar-width:none]">
                {lines.map((line, idx) => {
                  const active = selectedIndices.includes(idx);
                  return (
                    <button
                      key={`${idx}-${line}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => toggleLine(idx)}
                      className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-3 py-1.5 text-left text-[13px] transition-colors ${
                        active
                          ? 'bg-key-bg font-semibold text-white'
                          : 'text-primary/85 hover:bg-quaternary'
                      }`}
                    >
                      <span className="leading-snug">{line}</span>
                      {active && <Check size={14} className="shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-[12px] bg-quinary/50 px-3 py-3 text-center type-caption text-secondary">
                No synced lyrics loaded for this track yet — you can still share the Song Card or copy the track quote.
              </p>
            )}
          </div>

          {feedback && (
            <p className="rounded-[8px] bg-[#30d158]/15 px-3 py-2 type-callout text-[#30d158]">{feedback}</p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-divider px-5 py-3">
          <button
            type="button"
            onClick={() => void handleCopyQuote()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-quinary px-3.5 type-callout-emphasized text-primary transition-all hover:bg-quaternary active:scale-95 cursor-pointer"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy Quote'}</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleShareCard()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-key-bg px-4 type-callout-emphasized text-white shadow-sm transition-all hover:opacity-90 active:scale-95 disabled:opacity-50 cursor-pointer"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            <span>{busy ? 'Creating…' : 'Share / Save Card'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
