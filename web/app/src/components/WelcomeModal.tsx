import { Bug, Headphones, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { LogoMark } from '@/components/icons/LogoMark';
import { useUi } from '@/state/ui';

const WELCOME_SEEN_KEY = 'isopod:welcome-seen-v1';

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
      <div className="glass-material relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[22px] border border-white/15 p-5 sm:p-6 shadow-glass [scrollbar-width:none]">
        <button
          type="button"
          aria-label="Close welcome popup"
          onClick={dismiss}
          className="absolute top-4 right-4 grid size-8 place-items-center rounded-full text-secondary hover:bg-quinary hover:text-primary"
        >
          <X size={18} />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-[14px] bg-key-bg text-white shadow-sm">
            <LogoMark size={26} />
          </span>
          <div>
            <h2 className="type-title-2-emphasized text-primary">Welcome to ISO pod</h2>
            <p className="type-caption text-secondary">Pure Sound • Pocket Hi-Fi</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-start gap-3 rounded-[14px] bg-quinary/65 p-3.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-[#0a84ff]/15 text-[#0a84ff]">
              <Headphones size={16} />
            </span>
            <div>
              <p className="type-callout-emphasized text-primary">Hi-Res Lossless, 26 Visualizers &amp; 25 Lyric FX</p>
              <p className="mt-0.5 type-caption text-secondary">
                Connect a USB DAC or Bluetooth headset, customize 6 full-app UI themes, and import unlimited playlists.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[14px] border border-key/30 bg-key/10 p-3.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] bg-key-bg text-white">
              <Bug size={16} />
            </span>
            <div>
              <p className="type-callout-emphasized text-primary">Feedback &amp; Suggestions</p>
              <p className="mt-0.5 type-caption text-secondary">
                Koi bug mile ya naya feature suggestion dena ho? <strong>Sidebar → Feedback &amp; Suggestions</strong> ya{' '}
                <strong>Settings → Support &amp; Diagnostics</strong> se direct feedback bhej sakte ho — live audio logs
                ke saath sidha developer log me save hota hai!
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
            <Bug size={14} />
            <span>Open Feedback Form</span>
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
