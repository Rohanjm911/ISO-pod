import { setDefaultResultOrder } from 'node:dns';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath, URL } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

// Avoid slow IPv6 connection timeouts before falling back to IPv4 on Windows/local networks.
setDefaultResultOrder('ipv4first');

// The development extension's id, pinned by its manifest `key`
// (web/extension/dev-key/). Read at build time so the page can message it.
function devExtensionId(): string {
  try {
    return readFileSync(new URL('../extension/dev-key/extension-id.txt', import.meta.url), 'utf8').trim();
  } catch {
    return '';
  }
}

const EXACT_PROXY_HOSTS = new Set([
  'music.youtube.com',
  'www.youtube.com',
  'youtube.com',
  'music.apple.com',
  'amp-api.music.apple.com',
  'mobileservice.kugou.com',
  'lyrics.kugou.com',
  'apic.musixmatch.com',
  'www.musixmatch.com',
  'genius.com',
  'api.paxsenix.org',
  'lyrics.paxsenix.org',
  'lyrics-api.binimum.org',
  'lyricsplus.binimum.org',
  'lyricsplus.prjktla.my.id',
  'lyrics-api.boidu.dev',
  'unison.boidu.dev',
  'lrclib.net',
  'lrc.red',
  'translate.googleapis.com',
  'itunes.apple.com',
  'open.spotify.com',
  'api-partner.spotify.com',
  'open.spotifycdn.com',
  'api.deezer.com',
]);

function isAllowedProxyHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return EXACT_PROXY_HOSTS.has(host) || host.endsWith('.googlevideo.com');
}

function localProxyPlugin(): Plugin {
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const RATE_WINDOW_MS = 60_000;
  const MAX_API_REQS = 120;
  const MAX_MEDIA_REQS = 240;

  const mount = (middlewares: {
    use: (
      path: string,
      fn: (
        req: import('node:http').IncomingMessage,
        res: import('node:http').ServerResponse,
      ) => void,
    ) => void;
  }) => {
    const readTokenFromEnv = (): { token: string; repo: string; branch: string } => {
      let token = process.env.GITHUB_FEEDBACK_TOKEN || '';
      let repo = process.env.GITHUB_FEEDBACK_REPO || 'Rohanjm911/ISO-pod';
      let branch = process.env.GITHUB_FEEDBACK_BRANCH || 'main';
      if (!token) {
        for (const candidate of [
          resolve(process.cwd(), '.env.local'),
          resolve(process.cwd(), '.env'),
          resolve(process.cwd(), '../../.env.local'),
          resolve(process.cwd(), '../../.env'),
        ]) {
          if (!existsSync(candidate)) continue;
          const raw = readFileSync(candidate, 'utf8');
          for (const line of raw.split(/\r?\n/)) {
            const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+?)\s*$/);
            if (!m) continue;
            const val = m[2]!.replace(/^["']|["']$/g, '');
            if (m[1] === 'GITHUB_FEEDBACK_TOKEN' && val) token = val;
            if (m[1] === 'GITHUB_FEEDBACK_REPO' && val) repo = val;
            if (m[1] === 'GITHUB_FEEDBACK_BRANCH' && val) branch = val;
          }
          if (token) break;
        }
      }
      return { token, repo, branch };
    };

    middlewares.use('/api/feedback', async (req, res) => {
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }
      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ ok: false, error: 'Method not allowed' }));
        return;
      }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      let payload: { category?: string; title?: string; description?: string; diagnostics?: unknown } = {};
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
        return;
      }
      const category = String(payload.category || 'Other').slice(0, 60).replace(/[\r\n]+/g, ' ');
      const title = String(payload.title || '').trim().slice(0, 140).replace(/[\r\n]+/g, ' ');
      const description = String(payload.description || '').trim().slice(0, 3000);
      if (!title && !description) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Please enter a summary or description.' }));
        return;
      }
      const diag = payload.diagnostics && typeof payload.diagnostics === 'object'
        ? (payload.diagnostics as Record<string, any>)
        : null;
      const escapeCell = (val: unknown) =>
        String(val ?? '')
          .replace(/\|/g, '\\|')
          .replace(/[\r\n]+/g, ' ')
          .trim() || '—';
      const timestamp = new Date().toISOString();
      const shortTime = `${timestamp.slice(0, 10)} ${timestamp.slice(11, 16)}`;
      const deviceId = diag?.deviceId || '—';
      const priority = diag?.priority || 'Medium';
      const platform = diag?.platform || '—';
      const tags = Array.isArray(diag?.tags) && diag.tags.length > 0 ? diag.tags.join(', ') : '—';
      const route = diag?.route || '/';
      const viewport = diag?.viewport || 'unknown';
      const uiMode = diag?.ui?.uiMode || 'default';
      const vizMode = diag?.ui?.visualizerMode || 'bars';
      const lyricFx = diag?.ui?.lyricRevealEffect || 'none';
      const audioSinkId = diag?.audioDevice?.deviceId || 'default';
      const deviceLabel = diag?.audioDevice?.label || 'System Default';
      const dacDirect = diag?.audioDevice?.dacDirectMode ? 'ON' : 'OFF';
      const unityLock = diag?.audioDevice?.lockUnityVolume ? 'ON' : 'OFF';
      const track = diag?.playback?.track;
      const playbackSummary = track
        ? `${diag?.playback?.status || 'idle'} — ${track.title || 'Unknown'} (${track.client || '?'} • ${track.codec || '?'} ${track.bitrateKbps ? `${track.bitrateKbps}kbps` : ''} ${track.sampleRateHz ? `${track.sampleRateHz}Hz` : ''})`.replace(/\s+/g, ' ').trim()
        : diag?.playback?.status || 'idle';
      const priorityIcon = priority === 'High' ? '🔴' : priority === 'Low' ? '🟢' : '🟠';
      const typeIcon = category.includes('Feature')
        ? '💡'
        : category.includes('UI')
          ? '🎨'
          : category.includes('General') || category.includes('Praise')
            ? '❤️'
            : '🐛';
      const makeTableRow = (rowNum: number) =>
        `| ${rowNum} | 🟡 Open | \`${shortTime}\` | ${typeIcon} ${escapeCell(category)} | ${priorityIcon} \`${escapeCell(priority)}\` | \`${escapeCell(platform)}\` | ${escapeCell(title || 'Feedback')} | \`${escapeCell(deviceId)}\` | \`${escapeCell(route)}\` | ${escapeCell(deviceLabel)} |`;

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
      if (diag) {
        entryLines.push(
          '',
          '<details>',
          '<summary>🔍 Raw Diagnostics &amp; Logs</summary>',
          '',
          '```json',
          JSON.stringify(diag, null, 2).slice(0, 4000),
          '```',
          '',
          '</details>',
        );
      }
      entryLines.push('', '---');
      const block = `${entryLines.join('\n')}\n`;

      const mergeWithTable = (cur: string) => {
        const idx =
          cur.indexOf('## 📊 Summary Table') !== -1
            ? cur.indexOf('## 📊 Summary Table')
            : cur.indexOf('## Summary Table');
        if (idx !== -1) {
          const sep = cur.indexOf('\n---\n', idx);
          if (sep !== -1) {
            const existingRows = cur
              .slice(idx, sep)
              .split('\n')
              .filter((line) => line.trim().startsWith('|') && !line.includes('Submitted (UTC)') && !line.includes(':---')).length;
            const withRow = `${cur.slice(0, sep).trimEnd()}\n${makeTableRow(existingRows + 1)}\n${cur.slice(sep)}`;
            return `${withRow.trimEnd()}\n${block}`;
          }
        }
        return `${cur.trimEnd()}\n${block}`;
      };

      const { token, repo, branch } = readTokenFromEnv();
      const localTarget = resolve(fileURLToPath(new URL('../../feedback-and-suggestions.md', import.meta.url)));
      if (existsSync(localTarget)) {
        const cur = readFileSync(localTarget, 'utf8');
        writeFileSync(localTarget, mergeWithTable(cur), 'utf8');
      }

      if (!token) {
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            localOnly: true,
            fileUrl: `https://github.com/${repo}/blob/${branch}/feedback-and-suggestions.md`,
            timestamp,
          }),
        );
        return;
      }

      try {
        const apiUrl = `https://api.github.com/repos/${repo}/contents/feedback-and-suggestions.md`;
        const ghHeaders = {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'ISO-pod-Feedback-Bot',
          'Content-Type': 'application/json',
        };
        let existingContent = '# ISO pod — Feedback & Suggestions Log\n\n---\n\n## Entries\n';
        let existingSha: string | undefined;
        const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, { headers: ghHeaders });
        if (getRes.ok) {
          const data = (await getRes.json()) as { sha?: string; content?: string };
          existingSha = data.sha;
          if (data.content) existingContent = Buffer.from(data.content, 'base64').toString('utf8');
        }
        const updated = `${existingContent.trimEnd()}\n${block}`;
        const putRes = await fetch(apiUrl, {
          method: 'PUT',
          headers: ghHeaders,
          body: JSON.stringify({
            message: `feedback: [${category}] ${title || 'User report'} (${timestamp.slice(0, 16)})`,
            content: Buffer.from(updated, 'utf8').toString('base64'),
            branch,
            ...(existingSha ? { sha: existingSha } : {}),
          }),
        });
        if (!putRes.ok) {
          res.statusCode = 502;
          res.end(JSON.stringify({ ok: false, error: `GitHub commit failed (${putRes.status})` }));
          return;
        }
        const putJson = (await putRes.json()) as { content?: { html_url?: string } };
        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            fileUrl: putJson.content?.html_url || `https://github.com/${repo}/blob/${branch}/feedback-and-suggestions.md`,
            timestamp,
          }),
        );
      } catch (err) {
        res.statusCode = 502;
        res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Feedback error' }));
      }
    });

    middlewares.use('/api/proxy', async (req, res) => {
      const origin = (req.headers.origin as string | undefined) || '*';
      const setCors = () => {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, HEAD, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', '*');
        res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Type, *');
        res.setHeader('Vary', 'Origin');
      };
      setCors();

      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        res.end();
        return;
      }

      const parsedReq = new globalThis.URL(req.url ?? '/', 'http://localhost');
      if (parsedReq.searchParams.get('health') === '1') {
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ok: true, service: 'bitchord-local-proxy' }));
        return;
      }

      const rawTarget = parsedReq.searchParams.get('url');
      if (!rawTarget) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Missing ?url= parameter' }));
        return;
      }

      let target: globalThis.URL;
      try {
        target = new globalThis.URL(rawTarget);
      } catch {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Invalid target URL' }));
        return;
      }

      if (target.protocol !== 'https:' || !isAllowedProxyHost(target.hostname)) {
        res.statusCode = 403;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: `Host not allowed: ${target.hostname}` }));
        return;
      }

      const now = Date.now();
      const isMedia = Boolean(req.headers.range) || target.hostname.toLowerCase().endsWith('.googlevideo.com');
      const limit = isMedia ? MAX_MEDIA_REQS : MAX_API_REQS;
      const clientIp =
        (typeof req.headers['x-forwarded-for'] === 'string' && req.headers['x-forwarded-for'].split(',')[0]?.trim()) ||
        req.socket.remoteAddress ||
        'local';
      const bucketKey = `${clientIp}:${isMedia ? 'media' : 'api'}`;
      let bucket = rateBuckets.get(bucketKey);
      if (!bucket || bucket.resetAt <= now) {
        bucket = { count: 0, resetAt: now + RATE_WINDOW_MS };
        rateBuckets.set(bucketKey, bucket);
      }
      bucket.count += 1;
      const resetSec = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('X-RateLimit-Limit', String(limit));
      res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
      res.setHeader('X-RateLimit-Reset', String(resetSec));
      if (bucket.count > limit) {
        res.statusCode = 429;
        res.setHeader('Retry-After', String(resetSec));
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Too many requests. Please slow down.', retryAfterSec: resetSec }));
        return;
      }

      const method = (req.method ?? 'GET').toUpperCase();
      const headers = new Headers();
      for (const name of ['accept', 'accept-language', 'content-type', 'range', 'if-range', 'x-goog-api-key', 'x-user-agent']) {
        const val = req.headers[name];
        if (typeof val === 'string') headers.set(name, val);
      }

      const host = target.hostname.toLowerCase();
      if (host === 'music.youtube.com') {
        headers.set('Origin', 'https://music.youtube.com');
        headers.set('Referer', 'https://music.youtube.com/');
        headers.set('X-Origin', 'https://music.youtube.com');
      } else if (host === 'www.youtube.com' || host === 'youtube.com') {
        if (target.pathname.startsWith('/youtubei/') || target.pathname.startsWith('/api/jnn/')) {
          headers.set('Origin', 'https://www.youtube.com');
          headers.set('Referer', 'https://www.youtube.com/');
          headers.set('X-Origin', 'https://www.youtube.com');
        }
      } else if (host.endsWith('.googlevideo.com')) {
        if (target.searchParams.get('c') !== 'VISIONOS') {
          headers.set('Origin', 'https://www.youtube.com');
          headers.set('Referer', 'https://www.youtube.com/');
        }
      } else if (host === 'music.apple.com' || host === 'amp-api.music.apple.com') {
        headers.set('Origin', 'https://music.apple.com');
        headers.set('Referer', 'https://music.apple.com/');
        const auth = req.headers.authorization;
        if (typeof auth === 'string') headers.set('Authorization', auth);
      } else if (host === 'api-partner.spotify.com' || host === 'open.spotify.com') {
        headers.set('Origin', 'https://open.spotify.com');
        headers.set('Referer', 'https://open.spotify.com/');
        const auth = req.headers.authorization;
        if (typeof auth === 'string') headers.set('Authorization', auth);
        const platform = req.headers['app-platform'];
        if (typeof platform === 'string') headers.set('App-Platform', platform);
      }

      let body: Buffer | undefined;
      if (method === 'POST') {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        body = Buffer.concat(chunks);
      }

      try {
        const upstream = await fetch(target.toString(), {
          method,
          headers,
          body: body ? new Uint8Array(body) : undefined,
          redirect: 'follow',
        });
        res.statusCode = upstream.status;
        const encoded = upstream.headers.has('content-encoding');
        upstream.headers.forEach((value, key) => {
          const lower = key.toLowerCase();
          if (
            lower === 'set-cookie' ||
            lower === 'content-security-policy' ||
            lower === 'x-frame-options' ||
            lower === 'content-encoding' ||
            lower === 'transfer-encoding' ||
            (encoded && lower === 'content-length')
          ) {
            return;
          }
          res.setHeader(key, value);
        });
        setCors();
        if (!upstream.body || method === 'HEAD') {
          res.end();
          return;
        }
        Readable.fromWeb(upstream.body as import('node:stream/web').ReadableStream).pipe(res);
      } catch (error) {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
      }
    });
  };

  return {
    name: 'bitchord-local-proxy',
    configureServer(server) {
      mount(server.middlewares);
    },
    configurePreviewServer(server) {
      mount(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localProxyPlugin()],
  define: {
    DEV_EXTENSION_ID: JSON.stringify(devExtensionId()),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // AutoMix's analysis worker (playback/automix): essentia.js's 2021-era
  // Emscripten glue breaks under dep pre-bundling, and the worker is a module.
  optimizeDeps: { exclude: ['essentia.js'] },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 850,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (
            id.includes('/react/') ||
            id.includes('/react-dom/') ||
            id.includes('/react-router/') ||
            id.includes('/scheduler/') ||
            id.includes('\\react\\') ||
            id.includes('\\react-dom\\') ||
            id.includes('\\react-router\\')
          ) {
            return 'vendor-react';
          }
          if (id.includes('@tanstack') || id.includes('zustand') || id.includes('/idb/') || id.includes('\\idb\\')) {
            return 'vendor-state';
          }
          if (id.includes('lucide-react') || id.includes('react-icons')) {
            return 'vendor-icons';
          }
          if (id.includes('youtubei.js') || id.includes('bgutils-js') || id.includes('googlevideo')) {
            return 'vendor-youtube';
          }
        },
      },
    },
  },
  server: {
    // The extension's externally_connectable and DNR rules name this origin
    // exactly, so the port must not drift to 5174 when 5173 is busy.
    port: 5173,
    strictPort: true,
  },
});
