import { Keyboard, X } from 'lucide-react';
import { createPortal } from 'react-dom';

const SHORTCUT_GROUPS = [
  {
    title: 'Playback & Seeking',
    items: [
      { keys: ['Space'], label: 'Play / Pause' },
      { keys: ['←', '→'], label: 'Seek -10s / +10s' },
      { keys: ['Ctrl / ⌘', '←', '→'], label: 'Previous / Next Track' },
      { keys: ['Ctrl / ⌘', '↑', '↓'], label: 'Volume Up / Down' },
      { keys: ['M'], label: 'Mute / Unmute' },
    ],
  },
  {
    title: 'Panels, Share & Views',
    items: [
      { keys: ['L'], label: 'Toggle Lyrics Panel' },
      { keys: ['Q'], label: 'Toggle Up Next Queue' },
      { keys: ['F'], label: 'Toggle Full-Screen Player' },
      { keys: ['P'], label: 'Toggle Mini Player' },
      { keys: ['S'], label: 'Share Song & Lyrics Card' },
      { keys: ['/'], label: 'Focus Search' },
      { keys: ['?'], label: 'Show / Hide Shortcuts' },
      { keys: ['Esc'], label: 'Close Active Modal / Panel' },
    ],
  },
] as const;

export function KeyboardShortcutsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/60 p-3 sm:p-4 [backdrop-filter:blur(12px)] animate-spring-popup"
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-material flex max-h-[calc(100dvh-24px)] w-full max-w-lg flex-col overflow-hidden rounded-[20px] border border-white/15 shadow-glass">
        <div className="flex items-center justify-between border-b border-divider px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[10px] bg-key-bg text-white">
              <Keyboard size={16} />
            </span>
            <div>
              <h2 className="type-title-3 text-primary">Keyboard Shortcuts</h2>
              <p className="type-caption text-secondary">Quick controls while listening</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close keyboard shortcuts"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-secondary transition-all hover:bg-quinary hover:text-primary active:scale-95 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4 [scrollbar-width:none]">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-2 type-caption-emphasized uppercase tracking-wider text-tertiary">{group.title}</h3>
              <div className="divide-y divide-divider rounded-[12px] bg-quinary/55 border border-divider">
                {group.items.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                    <span className="type-body text-primary">{item.label}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="rounded-[6px] border border-divider bg-quaternary px-2 py-0.5 font-mono text-[11px] font-semibold text-primary shadow-[0_1px_0_rgba(255,255,255,0.12)]"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
