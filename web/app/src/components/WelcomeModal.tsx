import { Disc3, Headphones, ListMusic, MessageSquarePlus, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogoMark } from '@/components/icons/LogoMark';
import { markCurrentReleaseSeen, WELCOME_SEEN_KEY } from '@/data/releaseNotes';
import { useUi } from '@/state/ui';

export function WelcomeModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (localStorage.getItem(WELCOME_SEEN_KEY) === '1') return;
    } catch {
      return;
    }
    // Wait for StartupScreen splash to finish before showing the first-time welcome popup.
    const timer = window.setTimeout(() => setOpen(true), 2700);
    return () => window.clearTimeout(timer);
  }, []);

  const dismiss = () => {
    try {
      localStorage.setItem(WELCOME_SEEN_KEY, '1');
      markCurrentReleaseSeen();
    } catch {
      // ignore storage errors
    }
    setOpen(false);
  };

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/60 p-4 [backdrop-filter:blur(12px)] animate-spring-popup"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to ISO pod"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div className="glass-material relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[22px] border border-white/15 p-5 sm:p-6 shadow-glass [scrollbar-width:none]">
        <button
          type="button"
          aria-label="Close welcome popup"
          onClick={dismiss}
          className="absolute top-4 right-4 grid size-8 place-items-center rounded-full text-secondary hover:bg-quinary hover:text-primary"
        >
          <X size={18} />
        </button>

        <div className="mb-4 flex items-center gap-3 pr-8">
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-key-bg text-white shadow-sm">
            <LogoMark size={26} />
          </span>
          <div>
            <h2 className="type-title-2-emphasized text-primary">Welcome to ISO pod</h2>
            <p className="type-caption text-secondary">Pure Sound • Pocket Hi-Fi Experience</p>
          </div>
        </div>

        <p className="mb-4 type-body text-secondary">
          Meet your personal hi-res music player built for audiophile clarity, real-time synced lyrics, and effortless
          music discovery across desktop and mobile.
        </p>

        <div className="space-y-2.5">
          <div className="flex items-start gap-3 rounded-[14px] bg-quinary/65 p-3.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#0a84ff]/15 text-[#0a84ff]">
              <Headphones size={16} />
            </span>
            <div>
              <p className="type-callout-emphasized text-primary">Hi-Res Lossless, DAC &amp; Bluetooth Audio</p>
              <p className="mt-0.5 type-caption text-secondary">
                Automatic USB DAC &amp; Bluetooth headset detection with a 10-band Equalizer, Bass Boost, Automix
                crossfade, and 6 full-app UI themes.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] bg-quinary/65 p-3.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#bf5af2]/15 text-[#bf5af2]">
              <Disc3 size={16} />
            </span>
            <div>
              <p className="type-callout-emphasized text-primary">Synced Lyrics, 26 Visualizers &amp; Share Cards</p>
              <p className="mt-0.5 type-caption text-secondary">
                Sing along with word-by-word lyrics, 25 dynamic lyric FX, real-time audio visualizers, and Spotify-style
                shareable lyric quote cards.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] bg-quinary/65 p-3.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#30d158]/15 text-[#30d158]">
              <ListMusic size={16} />
            </span>
            <div>
              <p className="type-callout-emphasized text-primary">Import Playlists &amp; Replay Stats</p>
              <p className="mt-0.5 type-caption text-secondary">
                Import unlimited playlists from Spotify, YouTube Music, or Deezer — saved locally in your browser across
                sessions alongside your listening stats.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] border border-key/30 bg-key/10 p-3.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-key-bg text-white">
              <MessageSquarePlus size={16} />
            </span>
            <div>
              <p className="type-callout-emphasized text-primary">Feedback &amp; Suggestions</p>
              <p className="mt-0.5 type-caption text-secondary">
                Found a bug or have a feature idea? Open <strong>Sidebar → Feedback &amp; Suggestions</strong> or{' '}
                <strong>Settings → Support &amp; Diagnostics</strong> anytime to send feedback directly to the developer
                with automatic diagnostics.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              dismiss();
              useUi.getState().setBugReportOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-quinary px-3.5 type-callout-emphasized text-primary hover:bg-quaternary"
          >
            <MessageSquarePlus size={14} />
            <span>Feedback &amp; Suggestions</span>
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-key-bg px-4 type-callout-emphasized text-white hover:opacity-90"
          >
            <Sparkles size={14} />
            <span>Start Listening</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
