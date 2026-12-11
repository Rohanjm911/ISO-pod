/**
 * Vercel Edge Function: /api/feedback
 * Appends user bug reports and suggestions with timestamps directly to
 * `feedback-and-suggestions.md` in the GitHub repository using
 * `process.env.GITHUB_FEEDBACK_TOKEN`.
 */

export const config = {
  runtime: 'edge',
};

const DEFAULT_REPO = 'Rohanjm911/ISO-pod';
const DEFAULT_BRANCH = 'main';
const TARGET_FILE = 'feedback-and-suggestions.md';
const RATE_WINDOW_MS = 10 * 60_000;
const RATE_MAX = 10;
const MAX_FEEDBACK_BYTES = 64 * 1024; // 64 KB

const ipBuckets = new Map();

function getClientIp(req) {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'unknown';
}

function isRateLimited(ip) {
  const now = Date.now();
  const prev = (ipBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX) {
    ipBuckets.set(ip, prev);
    return true;
  }
  prev.push(now);
  ipBuckets.set(ip, prev);
  if (ipBuckets.size > 500) {
    const oldestKey = ipBuckets.keys().next().value;
    if (oldestKey) ipBuckets.delete(oldestKey);
  }
  return false;
}

function encodeBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function decodeBase64Utf8(b64) {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed' }, 405);
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return jsonResponse({ ok: false, error: 'Too many feedback submissions. Please try again later.' }, 429);
  }

  const rawToken = process.env.GITHUB_FEEDBACK_TOKEN || '';
  const token = rawToken
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/^GITHUB_FEEDBACK_TOKEN\s*=\s*/i, '')
    .replace(/^Bearer\s+/i, '')
    .trim();
  if (!token) {
    return jsonResponse({ ok: false, fallback: 'github_issue', error: 'Feedback token not configured on server.' }, 503);
  }

  const contentLen = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(contentLen) && contentLen > MAX_FEEDBACK_BYTES) {
    return jsonResponse({ ok: false, error: 'Feedback payload too large.' }, 413);
  }

  let body;
  try {
    const rawText = await req.text();
    if (rawText.length > MAX_FEEDBACK_BYTES) {
      return jsonResponse({ ok: false, error: 'Feedback payload too large.' }, 413);
    }
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON payload' }, 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse({ ok: false, error: 'Invalid feedback payload' }, 400);
  }

  const sanitizeMarkdown = (val) =>
    String(val ?? '')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/```/g, '\\`\\`\\`')
      .replace(/\b(javascript|vbscript|data):/gi, '$1\\:');

  const category = sanitizeMarkdown(String(body?.category || 'Other').slice(0, 60).replace(/[\r\n]+/g, ' '));
  const title = sanitizeMarkdown(String(body?.title || '').trim().slice(0, 140).replace(/[\r\n]+/g, ' '));
  const description = sanitizeMarkdown(String(body?.description || '').trim().slice(0, 3000));
  const diagnostics = body?.diagnostics && typeof body.diagnostics === 'object' && !Array.isArray(body.diagnostics) ? body.diagnostics : null;

  if (!title && !description) {
    return jsonResponse({ ok: false, error: 'Please enter a summary or description.' }, 400);
  }

  const repo = process.env.GITHUB_FEEDBACK_REPO || DEFAULT_REPO;
  const branch = process.env.GITHUB_FEEDBACK_BRANCH || DEFAULT_BRANCH;
  const apiUrl = `https://api.github.com/repos/${repo}/contents/${TARGET_FILE}`;
  const ghHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ISO-pod-Feedback-Bot',
    'Content-Type': 'application/json',
  };

  let existingContent = '# ISO pod — Feedback & Suggestions Log\n\n---\n\n## Entries\n';
  let existingSha;

  const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers: ghHeaders });
  if (getRes.ok) {
    const fileData = await getRes.json();
    existingSha = fileData.sha;
    if (fileData.content) {
      existingContent = decodeBase64Utf8(fileData.content);
    }
  } else if (getRes.status !== 404) {
    return jsonResponse({ ok: false, error: `GitHub read failed (${getRes.status})` }, 502);
  }

  const escapeCell = (val) =>
    sanitizeMarkdown(val)
      .replace(/\|/g, '\\|')
      .replace(/[\r\n]+/g, ' ')
      .trim() || '—';

  const timestamp = new Date().toISOString();
  const shortTime = `${timestamp.slice(0, 10)} ${timestamp.slice(11, 16)}`;
  const deviceId = diagnostics?.deviceId || '—';
  const priority = diagnostics?.priority || 'Medium';
  const platform = diagnostics?.platform || '—';
  const tags = Array.isArray(diagnostics?.tags) && diagnostics.tags.length > 0 ? diagnostics.tags.join(', ') : '—';
  const route = diagnostics?.route || '/';
  const viewport = diagnostics?.viewport || 'unknown';
  const uiMode = diagnostics?.ui?.uiMode || 'default';
  const vizMode = diagnostics?.ui?.visualizerMode || 'bars';
  const lyricFx = diagnostics?.ui?.lyricRevealEffect || 'none';
  const audioSinkId = diagnostics?.audioDevice?.deviceId || 'default';
  const deviceLabel = diagnostics?.audioDevice?.label || 'System Default';
  const dacDirect = diagnostics?.audioDevice?.dacDirectMode ? 'ON' : 'OFF';
  const unityLock = diagnostics?.audioDevice?.lockUnityVolume ? 'ON' : 'OFF';
  const track = diagnostics?.playback?.track;
  const playbackSummary = track
    ? `${diagnostics?.playback?.status || 'idle'} — ${track.title || 'Unknown'} (${track.client || '?'} • ${track.codec || '?'} ${track.bitrateKbps ? `${track.bitrateKbps}kbps` : ''} ${track.sampleRateHz ? `${track.sampleRateHz}Hz` : ''})`.replace(/\s+/g, ' ').trim()
    : diagnostics?.playback?.status || 'idle';

  const priorityIcon = priority === 'High' ? '🔴' : priority === 'Low' ? '🟢' : '🟠';
  const typeIcon = category.includes('Feature')
    ? '💡'
    : category.includes('UI')
      ? '🎨'
      : category.includes('General') || category.includes('Praise')
        ? '❤️'
        : '🐛';

  let baseContent = existingContent;
  const summaryIdx =
    baseContent.indexOf('## 📊 Summary Table') !== -1
      ? baseContent.indexOf('## 📊 Summary Table')
      : baseContent.indexOf('## Summary Table');

  let rowNum = 1;
  if (summaryIdx !== -1) {
    const endIdx = baseContent.indexOf('\n---\n', summaryIdx);
    const tableSlice = endIdx !== -1 ? baseContent.slice(summaryIdx, endIdx) : baseContent.slice(summaryIdx);
    const existingRows = tableSlice
      .split('\n')
      .filter((line) => line.trim().startsWith('|') && !line.includes('Submitted (UTC)') && !line.includes(':---')).length;
    rowNum = existingRows + 1;
  }

  const tableRow = `| ${rowNum} | 🟡 Open | \`${shortTime}\` | ${typeIcon} ${escapeCell(category)} | ${priorityIcon} \`${escapeCell(priority)}\` | \`${escapeCell(platform)}\` | ${escapeCell(title || 'Feedback')} | \`${escapeCell(deviceId)}\` | \`${escapeCell(route)}\` | ${escapeCell(deviceLabel)} |`;

  const descriptionBullets = description
    ? description
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `  - ${l}`)
    : ['  - _No additional description provided._'];

  const entryLines = [
    '',
    `### - [ ] \`${shortTime} UTC\` • ${typeIcon} **${category}** — ${title || 'Feedback'}`,
    '',
    '- **Status:** 🟡 `Open`',
    `- **Priority & OS:** ${priorityIcon} \`${escapeCell(priority)}\` • \`${escapeCell(platform)}\``,
    `- **Selected Tags:** ${escapeCell(tags)}`,
    `- **Device ID:** \`${escapeCell(deviceId)}\``,
    '- **Description:**',
    ...descriptionBullets,
    '',
    '| Field | Value |',
    '| :--- | :--- |',
    `| **Timestamp** | \`${timestamp}\` |`,
    `| **Route & Viewport** | \`${escapeCell(route)}\` (\`${escapeCell(viewport)}\`) |`,
    `| **UI & Effects** | \`${escapeCell(uiMode)}\` • Visualizer: \`${escapeCell(vizMode)}\` • Lyrics FX: \`${escapeCell(lyricFx)}\` |`,
    `| **Audio Device** | ${escapeCell(deviceLabel)} (\`sinkId: ${escapeCell(audioSinkId)}\`, \`DAC Direct: ${dacDirect}\`, \`Unity Lock: ${unityLock}\`) |`,
    `| **Playback** | ${escapeCell(playbackSummary)} |`,
  ];

  if (diagnostics) {
    const diagJson = JSON.stringify(diagnostics, null, 2).slice(0, 4000).replace(/```/g, '\\`\\`\\`');
    entryLines.push(
      '',
      '<details>',
      '<summary>🔍 Raw Diagnostics &amp; Logs</summary>',
      '',
      '```json',
      diagJson,
      '```',
      '',
      '</details>',
    );
  }

  entryLines.push('', '---');

  if (summaryIdx !== -1) {
    const detailedIdx = baseContent.indexOf('\n---\n', summaryIdx);
    if (detailedIdx !== -1) {
      baseContent = `${baseContent.slice(0, detailedIdx).trimEnd()}\n${tableRow}\n${baseContent.slice(detailedIdx)}`;
    }
  } else {
    const tableBlock = [
      '## 📊 Summary Table',
      '',
      '| # | Status | Submitted (UTC) | Type & Category | Priority | OS | Summary | Device ID | Route | Audio Device |',
      '| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |',
      tableRow,
      '',
      '---',
      '',
    ].join('\n');
    baseContent = `${baseContent.trimEnd()}\n\n${tableBlock}`;
  }

  const updatedContent = `${baseContent.trimEnd()}\n${entryLines.join('\n')}\n`;

  const putPayload = {
    message: `feedback: [${category}] ${title || 'User report'} (${timestamp.slice(0, 16)})`,
    content: encodeBase64Utf8(updatedContent),
    branch,
    ...(existingSha ? { sha: existingSha } : {}),
  };

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers: ghHeaders,
    body: JSON.stringify(putPayload),
  });

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    return jsonResponse({ ok: false, error: `GitHub commit failed (${putRes.status})`, detail: errText.slice(0, 200) }, 502);
  }

  const result = await putRes.json();
  return jsonResponse({
    ok: true,
    fileUrl: result?.content?.html_url || `https://github.com/${repo}/blob/${branch}/${TARGET_FILE}`,
    timestamp,
  });
}
