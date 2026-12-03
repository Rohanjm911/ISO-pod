import { Bug, CheckCircle2, RefreshCw, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CURRENT_RELEASE,
  hasSeenCurrentRelease,
  hasSeenWelcome,
  restartToLoadUpdate,
} from '@/data/releaseNotes';

export function UpdateNotesModal() {
  const [open, setOpen] = useState(false);
  const [remoteVersion, setRemoteVersion] = useState<string | null>(null);
  const [restartOnConfirm, setRestartOnConfirm] = useState(true);
  const [restarting, setRestarting] = useState(false);

  // Show once per release version for returning users (new users see WelcomeModal first).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!hasSeenWelcome() || hasSeenCurrentRelease()) return;

    const timer = window.setTimeout(() => setOpen(true), 2700);
    return () => window.clearTimeout(timer);
  }, []);

  // Detect newly deployed builds on open tabs via /version.json
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let cancelled = false;

    const checkForLiveUpdate = async () => {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as { version?: string };
        if (!cancelled && data.version && data.version !== CURRENT_RELEASE.version) {
          setRemoteVersion(data.version);
          setRestartOnConfirm(true);
          setOpen(true);
        }
      } catch {
        // ignore offline / local check errors
      }
    };

    const interval = window.setInterval(checkForLiveUpdate, 5 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void checkForLiveUpdate();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // Defer without marking seen so the popup keeps appearing until accepted & restarted.
  const deferForLater = () => {
    setOpen(false);
  };

  const handleRestart = async () => {
    setRestarting(true);
    await restartToLoadUpdate();
  };

  const handleToggleRestart = () => {
    const next = !restartOnConfirm;
    setRestartOnConfirm(next);
  };

  if (!open || typeof document === 'undefined') return null;

  const isLiveRemoteUpdate = remoteVersion !== null && remoteVersion !== CURRENT_RELEASE.version;

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/60 p-3 pb-[max(12px,var(--safe-bottom))] sm:p-4 [backdrop-filter:blur(12px)] animate-spring-popup"
      role="dialog"
      aria-modal="true"
      aria-label="What's New in ISO pod"
      onClick={(e) => {
        if (e.target === e.currentTarget && !restarting) deferForLater();
      }}
    >
      <div className="glass-material relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[22px] border border-white/15 p-5 sm:p-6 shadow-glass [scrollbar-width:none]">
        <button
          type="button"
          onClick={deferForLater}
          disabled={restarting}
          aria-label="Close update notes"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-secondary transition hover:bg-white/15 hover:text-primary disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 flex items-center gap-3 pr-8">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                {isLiveRemoteUpdate ? `Update v${remoteVersion} Ready` : `v${CURRENT_RELEASE.version}`}
              </span>
              <span className="text-[11px] text-muted">{CURRENT_RELEASE.releasedAt}</span>
            </div>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-primary">
              {isLiveRemoteUpdate ? 'New Update Pushed' : `What's New — ${CURRENT_RELEASE.title}`}
            </h2>
          </div>
        </div>

        {isLiveRemoteUpdate && (
          <div className="mb-4 rounded-xl border border-accent/30 bg-accent/10 px-3.5 py-2.5 text-xs text-primary">
            A newer version (<span className="font-semibold">v{remoteVersion}</span>) is available. Restart the app to load the latest build.
          </div>
        )}

        <div className="space-y-4">
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
              <CheckCircle2 className="h-4 w-4" />
              <span>Updated Features</span>
            </div>
            <ul className="space-y-2 text-[13px] leading-relaxed text-secondary">
              {CURRENT_RELEASE.newFeatures.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
            <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              <Bug className="h-4 w-4" />
              <span>Fixed Bugs</span>
            </div>
            <ul className="space-y-2 text-[13px] leading-relaxed text-secondary">
              {CURRENT_RELEASE.fixedBugs.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Toggle to restart the app and load the updated build */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-primary">
                <RefreshCw className={`h-3.5 w-3.5 text-accent ${restarting ? 'animate-spin' : ''}`} />
                <span>Restart app to load updated build</span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted">
                Clears cached assets and reloads into the latest version.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={restartOnConfirm}
              aria-label="Restart app to load updated build"
              disabled={restarting}
              onClick={handleToggleRestart}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                restartOnConfirm
                  ? 'border-accent bg-accent'
                  : 'border-white/15 bg-white/10'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                  restartOnConfirm ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={deferForLater}
            disabled={restarting}
            className="rounded-full border border-white/12 bg-white/6 px-4 py-2 text-xs font-medium text-secondary transition hover:bg-white/12 hover:text-primary disabled:opacity-40"
          >
            Later
          </button>
          {restartOnConfirm ? (
            <button
              type="button"
              onClick={() => void handleRestart()}
              disabled={restarting}
              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${restarting ? 'animate-spin' : ''}`} />
              <span>{restarting ? 'Restarting…' : 'Accept & Restart App'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={deferForLater}
              className="rounded-full border border-white/15 bg-white/10 px-5 py-2 text-xs font-semibold text-primary transition hover:bg-white/15"
            >
              Remind Me Next Launch
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
