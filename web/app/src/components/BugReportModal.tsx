import { Bug, Check, Copy, Download, ExternalLink, Loader2, Send, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTrackLog } from '@/playback/trackLog';
import { useDacAudio } from '@/state/dacAudio';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { useLyricsSettings } from '@/lyrics/settings';

const REPORT_STORAGE_KEY = 'isopod:bug-reports';
const GITHUB_ISSUES_URL = 'https://github.com/Rohanjm911/IOS-pod/issues/new';

const CATEGORIES = [
  'Audio / Playback',
  'Lyrics / Sync',
  'UI / Layout',
  'Playlist Import',
  'DAC / Bluetooth',
  'Suggestion / Feature',
  'Other',
] as const;

interface SavedBugReport {
  id: string;
  createdAt: string;
  category: string;
  title: string;
  description: string;
  diagnostics?: Record<string, unknown>;
}

function saveReportLocally(entry: SavedBugReport): void {
  try {
    const raw = JSON.parse(localStorage.getItem(REPORT_STORAGE_KEY) ?? '[]') as SavedBugReport[];
    const next = [entry, ...(Array.isArray(raw) ? raw : [])].slice(0, 20);
    localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function BugReportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);

  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const status = usePlayer((s) => s.status);
  const uiMode = useUi((s) => s.uiMode);
  const visualizerMode = useUi((s) => s.visualizerMode);
  const revealEffect = useLyricsSettings((s) => s.revealEffect);
  const activeDeviceLabel = useDacAudio((s) => s.activeDeviceLabel);
  const sinkId = useDacAudio((s) => s.sinkId);
  const dacDirectMode = useDacAudio((s) => s.dacDirectMode);
  const lockUnityVolume = useDacAudio((s) => s.lockUnityVolume);
  const logs = useTrackLog((s) => s.lines);

  const clientDeviceId = useMemo(() => {
    if (typeof localStorage === 'undefined') return 'server';
    try {
      const existing = localStorage.getItem('isopod:deviceId') || localStorage.getItem('bitchord:deviceId');
      if (existing) return existing;
      const fresh =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem('isopod:deviceId', fresh);
      return fresh;
    } catch {
      return 'unavailable';
    }
  }, []);

  const diagnostics = useMemo(
    () => ({
      timestamp: new Date().toISOString(),
      deviceId: clientDeviceId,
      route: typeof window !== 'undefined' ? window.location.pathname + window.location.search : '/',
      viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      ui: { uiMode, visualizerMode, lyricRevealEffect: revealEffect },
      playback: {
        status,
        track: nowPlaying
          ? {
              videoId: nowPlaying.videoId,
              title: nowPlaying.title,
              artist: nowPlaying.artist,
              client: nowPlaying.stream?.client ?? null,
              codec: nowPlaying.stream?.codec ?? null,
              mode: nowPlaying.stream?.mode ?? null,
              bitrateKbps: nowPlaying.stream?.bitrateKbps ?? null,
              sampleRateHz: nowPlaying.stream?.sampleRateHz ?? null,
            }
          : null,
      },
      audioDevice: {
        deviceId: sinkId,
        label: activeDeviceLabel,
        dacDirectMode,
        lockUnityVolume,
      },
      recentLogs: logs.slice(-25).map((l) => `[${l.level}] ${l.about ? `(${l.about}) ` : ''}${l.message}`),
    }),
    [
      clientDeviceId,
      uiMode,
      visualizerMode,
      revealEffect,
      status,
      nowPlaying,
      sinkId,
      activeDeviceLabel,
      dacDirectMode,
      lockUnityVolume,
      logs,
    ],
  );

  if (!open || typeof document === 'undefined') return null;

  const buildMarkdown = () => {
    const cleanTitle = title.trim() || `${category} issue`;
    const cleanDesc = description.trim() || '_No details provided._';
    const lines = [
      `### Category\n${category}`,
      `### Description\n${cleanDesc}`,
    ];
    if (includeDiagnostics) {
      lines.push(`### Diagnostics\n\`\`\`json\n${JSON.stringify(diagnostics, null, 2)}\n\`\`\``);
    }
    return { cleanTitle, markdown: lines.join('\n\n') };
  };

  const recordSubmission = () => {
    const { cleanTitle } = buildMarkdown();
    saveReportLocally({
      id: `bug-${Date.now().toString(36)}`,
      createdAt: new Date().toISOString(),
      category,
      title: cleanTitle,
      description: description.trim(),
      diagnostics: includeDiagnostics ? diagnostics : undefined,
    });
  };

  const handleCopy = async () => {
    const { cleanTitle, markdown } = buildMarkdown();
    try {
      await navigator.clipboard.writeText(`# ${cleanTitle}\n\n${markdown}`);
      recordSubmission();
      setCopied(true);
      setSubmittedNote('Bug report copied to clipboard & saved locally.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setSubmittedNote('Clipboard blocked — try Download JSON instead.');
    }
  };

  const handleDownloadJson = () => {
    const { cleanTitle } = buildMarkdown();
    const payload = {
      category,
      title: cleanTitle,
      description: description.trim(),
      diagnostics: includeDiagnostics ? diagnostics : undefined,
    };
    recordSubmission();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `isopod-bug-report-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setSubmittedNote('Diagnostic JSON downloaded.');
  };

  const handleOpenGitHub = () => {
    const { cleanTitle, markdown } = buildMarkdown();
    recordSubmission();
    const params = new URLSearchParams({
      title: `[Bug] ${cleanTitle}`,
      body: markdown.slice(0, 5500),
    });
    window.open(`${GITHUB_ISSUES_URL}?${params.toString()}`, '_blank', 'noopener,noreferrer');
    setSubmittedNote('Opened pre-filled GitHub Issue.');
  };

  const handleSendToFeedbackFile = async () => {
    if (submitting) return;
    const { cleanTitle } = buildMarkdown();
    if (!title.trim() && !description.trim()) {
      setSubmittedNote('Please enter a short summary or description first.');
      return;
    }
    setSubmitting(true);
    setSubmittedNote(null);
    setSubmittedUrl(null);
    recordSubmission();
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category,
          title: cleanTitle,
          description: description.trim(),
          diagnostics: includeDiagnostics ? diagnostics : null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; fileUrl?: string; error?: string };
      if (res.ok && json.ok) {
        setSubmittedNote('Saved directly to feedback-and-suggestions.md on GitHub!');
        setSubmittedUrl(json.fileUrl ?? null);
        setTitle('');
        setDescription('');
      } else {
        setSubmittedNote(
          json.error
            ? `${json.error} Use "GitHub Issue" or "Copy Report" below.`
            : 'Feedback API unavailable locally — use "GitHub Issue" or "Copy Report" below.',
        );
      }
    } catch {
      setSubmittedNote('Could not reach /api/feedback — use "GitHub Issue" or "Copy Report" below.');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/55 p-4 [backdrop-filter:blur(10px)]"
      role="dialog"
      aria-modal="true"
      aria-label="Feedback and Suggestions"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-material flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-[20px] border border-white/15 shadow-glass">
        <div className="flex items-center justify-between border-b border-divider px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[10px] bg-key-bg text-white">
              <Bug size={16} />
            </span>
            <div>
              <h2 className="type-title-3 text-primary">Feedback &amp; Suggestions</h2>
              <p className="type-caption text-secondary">Share ideas or report bugs with live diagnostics</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close bug report"
            onClick={onClose}
            className="grid size-8 place-items-center rounded-full text-secondary hover:bg-quinary hover:text-primary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-5 py-4 [scrollbar-width:none]">
          <div>
            <label className="mb-1.5 block type-callout-emphasized text-secondary">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCategory(cat)}
                    className={`rounded-pill px-3 py-1 type-caption-emphasized transition-colors ${
                      active ? 'bg-key-bg text-white' : 'bg-quinary text-secondary hover:bg-quaternary hover:text-primary'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="bug-title-input" className="mb-1 block type-callout-emphasized text-secondary">
              Summary
            </label>
            <input
              id="bug-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Lyrics out of sync or playback stops on switch"
              className="w-full rounded-[10px] border border-divider bg-quinary px-3 py-2 type-body text-primary placeholder:text-tertiary"
            />
          </div>

          <div>
            <label htmlFor="bug-desc-input" className="mb-1 block type-callout-emphasized text-secondary">
              What happened &amp; steps to reproduce
            </label>
            <textarea
              id="bug-desc-input"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you expected vs. what happened..."
              className="w-full resize-none rounded-[10px] border border-divider bg-quinary px-3 py-2 type-body text-primary placeholder:text-tertiary"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] bg-quinary/70 px-3 py-2.5">
            <div>
              <span className="block type-callout-emphasized text-primary">Attach System &amp; Audio Diagnostics</span>
              <span className="block type-caption text-secondary">
                UI theme ({uiMode}), active stream, DAC state &amp; last {Math.min(25, logs.length)} log lines
              </span>
            </div>
            <input
              type="checkbox"
              checked={includeDiagnostics}
              onChange={(e) => setIncludeDiagnostics(e.target.checked)}
              className="size-4 accent-[var(--keyColor,#fa243c)]"
            />
          </label>

          {submittedNote && (
            <div className="rounded-[8px] bg-[#30d158]/15 px-3 py-2 type-callout text-[#30d158]">
              <p>{submittedNote}</p>
              {submittedUrl && (
                <a
                  href={submittedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex items-center gap-1 underline"
                >
                  <span>View feedback-and-suggestions.md</span>
                  <ExternalLink size={12} />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-divider px-5 py-3">
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-quinary px-3 type-callout-emphasized text-primary hover:bg-quaternary"
          >
            <Download size={14} />
            <span>JSON</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-quinary px-3 type-callout-emphasized text-primary hover:bg-quaternary"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button
            type="button"
            onClick={handleOpenGitHub}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-quinary px-3 type-callout-emphasized text-primary hover:bg-quaternary"
          >
            <ExternalLink size={14} />
            <span>GitHub Issue</span>
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSendToFeedbackFile()}
            className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-key-bg px-3.5 type-callout-emphasized text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            <span>{submitting ? 'Sending…' : 'Send Feedback'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
