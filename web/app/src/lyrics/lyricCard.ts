import { artworkAtPixels } from '@/lib/artwork';

export interface LyricCardPayload {
  title: string;
  artist: string;
  artworkUrl?: string | null;
  lineText: string;
  translationText?: string | null;
  accentColor?: string;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Generates a 1080x1080 Shareable Lyric Quote Card PNG and triggers native share or download.
 */
export async function shareOrDownloadLyricCard(payload: LyricCardPayload): Promise<'shared' | 'downloaded'> {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const accent = payload.accentColor || '#fa243c';
  const bg = ctx.createLinearGradient(0, 0, size, size);
  bg.addColorStop(0, '#0b0c12');
  bg.addColorStop(0.55, '#15121d');
  bg.addColorStop(1, '#08090e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const glow = ctx.createRadialGradient(size * 0.78, size * 0.22, 20, size * 0.78, size * 0.22, 560);
  glow.addColorStop(0, `${accent}55`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  // Header: Artwork + Track Meta
  const pad = 88;
  const artSize = 136;
  const artImg = payload.artworkUrl ? await loadImage(artworkAtPixels(payload.artworkUrl, 512)) : null;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, artSize, artSize, 24);
  ctx.clip();
  if (artImg) {
    ctx.drawImage(artImg, pad, pad, artSize, artSize);
  } else {
    ctx.fillStyle = `${accent}44`;
    ctx.fillRect(pad, pad, artSize, artSize);
  }
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.title.slice(0, 42), pad + artSize + 32, pad + 58);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.font = '500 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(payload.artist.slice(0, 48), pad + artSize + 32, pad + 104);

  // Lyric Quote
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 58px system-ui, -apple-system, sans-serif';
  const lyricLines = wrapText(ctx, `“${payload.lineText.trim()}”`, size - pad * 2).slice(0, 6);
  let y = 360;
  for (const line of lyricLines) {
    ctx.fillText(line, pad, y);
    y += 74;
  }

  if (payload.translationText?.trim()) {
    y += 18;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.font = '500 34px system-ui, -apple-system, sans-serif';
    const transLines = wrapText(ctx, payload.translationText.trim(), size - pad * 2).slice(0, 3);
    for (const line of transLines) {
      ctx.fillText(line, pad, y);
      y += 46;
    }
  }

  // Footer watermark
  ctx.fillStyle = accent;
  ctx.fillRect(pad, size - 130, 56, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('ISO pod • Hi-Res Lyrics', pad, size - 84);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Failed to encode lyric card');

  const safeName = `${payload.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 36) || 'lyric'}-card.png`;
  const file = new File([blob], safeName, { type: 'image/png' });

  if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] }) && navigator.share) {
    try {
      await navigator.share({
        files: [file],
        title: `${payload.title} — ${payload.artist}`,
        text: payload.lineText,
      });
      return 'shared';
    } catch {
      // User cancelled or share unavailable; fall back to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}
