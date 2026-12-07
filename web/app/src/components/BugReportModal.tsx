import {
  Bug,
  Check,
  Copy,
  Download,
  ExternalLink,
  Heart,
  Lightbulb,
  Loader2,
  Palette,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTrackLog } from '@/playback/trackLog';
import { useDacAudio } from '@/state/dacAudio';
import { usePlayer } from '@/state/player';
import { useUi } from '@/state/ui';
import { useLyricsSettings } from '@/lyrics/settings';

const REPORT_STORAGE_KEY = 'isopod:bug-reports';
const GITHUB_ISSUES_URL = 'https://github.com/theRedDragonEmperor/ISO-pod/issues/new';

const REPORT_TYPES = [
  { id: 'Bug Report', label: 'Bug Report', Icon: Bug },
  { id: 'Feature Request', label: 'Feature Idea', Icon: Lightbulb },
  { id: 'UI / UX Polish', label: 'UI / Design', Icon: Palette },
  { id: 'Praise / General', label: 'General', Icon: Heart },
] as const;

const PRIORITIES = [
  { id: 'Low', label: 'Low', dot: 'bg-[#30d158]' },
  { id: 'Medium', label: 'Medium', dot: 'bg-[#ff9f0a]' },
  { id: 'High', label: 'High', dot: 'bg-[#ff453a]' },
] as const;

const PLATFORMS = ['Windows', 'Android', 'iPhone / iOS', 'macOS / Safari', 'Linux'] as const;

function detectDefaultPlatform(): (typeof PLATFORMS)[number] {
  if (typeof navigator === 'undefined') return 'Windows';
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return 'iPhone / iOS';
  if (/android/.test(ua)) return 'Android';
  if (/mac os x|macintosh/.test(ua)) return 'macOS / Safari';
  if (/linux/.test(ua)) return 'Linux';
  return 'Windows';
}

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
  const [reportType, setReportType] = useState<string>(REPORT_TYPES[0].id);
  const [priority, setPriority] = useState<string>('Medium');
  const [platform, setPlatform] = useState<string>(() => detectDefaultPlatform());
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [includeDiagnostics, setIncludeDiagnostics] = useState(true);
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNote, setSubmittedNote] = useState<{ ok: boolean; text: string } | null>(null);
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
      reportType,
      priority,
      platform,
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
      reportType,
      priority,
      platform,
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
      setSubmittedNote({ ok: true, text: 'Bug report copied to clipboard & saved locally.' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setSubmittedNote({ ok: false, text: 'Clipboard blocked — try Download JSON instead.' });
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
    setSubmittedNote({ ok: true, text: 'Diagnostic JSON downloaded.' });
  };

  const handleOpenGitHub = () => {
    const { cleanTitle, markdown } = buildMarkdown();
    recordSubmission();
    const params = new URLSearchParams({
      title: `[${reportType}] ${cleanTitle}`,
      body: markdown.slice(0, 5500),
    });
    window.open(`${GITHUB_ISSUES_URL}?${params.toString()}`, '_blank', 'noopener,noreferrer');
    setSubmittedNote({ ok: true, text: 'Opened pre-filled GitHub Issue.' });
  };

  const handleSendToFeedbackFile = async () => {
    if (submitting) return;
    const effectiveTitle = title.trim() || `${reportType}: ${category}`;
    if (!title.trim() && !description.trim()) {
      setSubmittedNote({ ok: false, text: 'Please enter a short summary or description first.' });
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
          category: `${reportType} • ${category}`,
          title: effectiveTitle,
          description: description.trim(),
          diagnostics: includeDiagnostics ? diagnostics : { deviceId: clientDeviceId, reportType, priority, platform },
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; fileUrl?: string; error?: string };
      if (res.ok && json.ok) {
        setSubmittedNote({ ok: true, text: 'Saved directly to feedback-and-suggestions.md on GitHub!' });
        setSubmittedUrl(json.fileUrl ?? null);
        setTitle('');
        setDescription('');
      } else {
        setSubmittedNote({
          ok: false,
          text: json.error
            ? `${json.error} Use "GitHub Issue" or "Copy Report" below.`
            : 'Feedback API unavailable locally — use "GitHub Issue" or "Copy Report" below.',
        });
      }
    } catch {
      setSubmittedNote({ ok: false, text: 'Could not reach /api/feedback — use "GitHub Issue" or "Copy Report" below.' });
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-(--z-modal) flex items-center justify-center bg-black/60 p-2 sm:p-4 [backdrop-filter:blur(12px)] animate-spring-popup"
      role="dialog"
      aria-modal="true"
      aria-label="Feedback and Suggestions"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-material flex max-h-[calc(100dvh-16px)] sm:max-h-[92dvh] w-full max-w-[min(38rem,100%)] flex-col overflow-hidden rounded-[18px] sm:rounded-[22px] border border-white/15 shadow-glass">
        <div
          className="flex shrink-0 items-center justify-between border-b border-divider px-3.5 py-2.5 sm:px-5 sm:py-3.5"
          style={{
            background: 'linear-gradient(135deg, color-mix(in srgb, var(--keyColor, #fa243c) 18%, transparent), transparent 65%)',
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 sm:size-9 shrink-0 place-items-center rounded-[10px] sm:rounded-[11px] bg-key-bg text-white shadow-sm">
              <Sparkles size={16} />
            </span>
            <div className="min-w-0">
              <h2 className="truncate type-title-3 text-primary">Feedback &amp; Suggestions</h2>
              <p className="truncate type-caption text-secondary">
                Saved with live diagnostics &amp; Device ID
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close bug report"
            onClick={onClose}
            className="grid size-8 shrink-0 place-items-center rounded-full text-secondary hover:bg-quinary hover:text-primary"
          >
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 sm:space-y-3.5 overflow-y-auto overscroll-contain px-3.5 py-3 sm:px-5 sm:py-4 [scrollbar-width:none]">
          {/* Type Pills */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {REPORT_TYPES.map(({ id, label, Icon }) => {
              const active = reportType === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setReportType(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 type-caption-emphasized transition-all ${
                    active
                      ? 'border-key bg-key/15 text-primary'
                      : 'border-transparent bg-quinary text-secondary hover:bg-quaternary hover:text-primary'
                  }`}
                >
                  <Icon size={14} className={active ? 'text-key' : ''} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Compact Select Row: Category, OS, Priority */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block type-caption font-semibold text-secondary">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-divider bg-quinary px-2.5 type-caption text-primary"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block type-caption font-semibold text-secondary">Device / OS</span>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="h-9 w-full rounded-[10px] border border-divider bg-quinary px-2.5 type-caption text-primary"
              >
                {PLATFORMS.map((os) => (
                  <option key={os} value={os}>
                    {os}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="mb-1 block type-caption font-semibold text-secondary">Priority</span>
              <div className="grid h-9 grid-cols-3 gap-1 rounded-[10px] bg-quinary p-1">
                {PRIORITIES.map((p) => {
                  const active = priority === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPriority(p.id)}
                      className={`flex items-center justify-center gap-1 rounded-[7px] px-1.5 text-[11px] sm:text-[12px] font-semibold whitespace-nowrap transition-colors ${
                        active ? 'bg-key-bg text-white' : 'text-secondary hover:text-primary'
                      }`}
                    >
                      <span className={`size-1.5 rounded-full ${active ? 'bg-white' : p.dot}`} />
                      <span>{p.label}</span>
                    </button>
                  );
                })}
              </div>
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
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what you expected vs. what happened..."
              className="w-full min-h-[68px] sm:min-h-[88px] resize-y rounded-[10px] border border-divider bg-quinary px-3 py-2 type-body text-primary placeholder:text-tertiary"
            />
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] bg-quinary/70 px-3 py-2.5">
            <div>
              <span className="block type-callout-emphasized text-primary">Attach System &amp; Audio Diagnostics</span>
              <span className="block type-caption text-secondary">
                Device ID ({clientDeviceId.slice(0, 8)}…), {uiMode} theme, DAC ({activeDeviceLabel}) &amp; last{' '}
                {Math.min(25, logs.length)} logs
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
            <div
              className={`rounded-[10px] px-3 py-2 type-callout ${
                submittedNote.ok ? 'bg-[#30d158]/15 text-[#30d158]' : 'bg-[#ff453a]/15 text-[#ff6961]'
              }`}
            >
              <p>{submittedNote.text}</p>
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

        <div className="flex shrink-0 flex-wrap items-center justify-between sm:justify-end gap-1.5 sm:gap-2 border-t border-divider px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-[9px] sm:rounded-[10px] bg-quinary px-2.5 sm:px-3 type-caption sm:type-callout-emphasized text-primary hover:bg-quaternary"
            >
              <Download size={13} />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-[9px] sm:rounded-[10px] bg-quinary px-2.5 sm:px-3 type-caption sm:type-callout-emphasized text-primary hover:bg-quaternary"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              type="button"
              onClick={handleOpenGitHub}
              className="inline-flex h-8 sm:h-9 items-center gap-1 rounded-[9px] sm:rounded-[10px] bg-quinary px-2.5 sm:px-3 type-caption sm:type-callout-emphasized text-primary hover:bg-quaternary"
            >
              <ExternalLink size={13} />
              <span>GitHub Issue</span>
            </button>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleSendToFeedbackFile()}
            className="inline-flex h-8 sm:h-9 flex-1 sm:flex-none items-center justify-center gap-1.5 rounded-[9px] sm:rounded-[10px] bg-key-bg px-3.5 type-callout-emphasized text-white hover:opacity-90 disabled:opacity-50"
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
