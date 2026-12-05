import { useEffect, useState } from 'react';
import { artworkAtPixels } from './artwork';

export interface ArtworkColor {
  /** The background colour behind the page ("joe colour", report §3). */
  background: string;
  /** Whether text on it should be light (a dark colour) or dark. */
  dark: boolean;
}

const cache = new Map<string, ArtworkColor>();

/**
 * The artwork's average colour, drawn from a tiny copy of it on a canvas.
 * YouTube's image hosts send `Access-Control-Allow-Origin: *`, so the canvas
 * stays readable without the extension.
 */
async function measure(url: string): Promise<ArtworkColor> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.decoding = 'async';
  // 60px: a size YouTube's pages request, so the CDN has it cached (lib/artwork.ts).
  image.src = artworkAtPixels(url, 60);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(image, 0, 0, 8, 8);
  const { data } = context.getImageData(0, 0, 8, 8);
  let r = 0;
  let g = 0;
  let b = 0;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
  }
  const n = data.length / 4;
  [r, g, b] = [r / n, g / n, b / n];
  // Apple darkens the colour behind its dark layout; keep text legible.
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  const dark = luminance < 0.6;
  const k = dark ? Math.min(1, 0.55 / Math.max(luminance, 0.05)) * 0.6 : 1;
  const scale = (v: number) => Math.round(dark ? Math.min(v * k, 90) : v);
  return { background: `rgb(${scale(r)}, ${scale(g)}, ${scale(b)})`, dark };
}

export interface VibrantAccent {
  hex: string;
  rgb: string;
}

const accentCache = new Map<string, VibrantAccent>();

export async function extractVibrantAccent(url: string): Promise<VibrantAccent | null> {
  const cached = accentCache.get(url);
  if (cached) return cached;

  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.referrerPolicy = 'no-referrer';
  image.decoding = 'async';
  image.src = artworkAtPixels(url, 60);
  await image.decode();

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 12;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, 12, 12);
  const { data } = ctx.getImageData(0, 0, 12, 12);

  let bestScore = -1;
  let best = [250, 36, 60];
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max - min;
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    // Prefer vibrant mid-tone colors so white text on accent buttons stays crisp
    const lumWeight = lum >= 0.16 && lum <= 0.72 ? 1 : 0.35;
    const score = sat * lumWeight;
    if (score > bestScore) {
      bestScore = score;
      best = [r, g, b];
    }
  }

  // Clamp overly dark or overly bright picks
  let [r, g, b] = best as [number, number, number];
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (lum < 0.22) {
    const boost = 0.28 / Math.max(lum, 0.05);
    r = Math.min(255, Math.round(r * boost));
    g = Math.min(255, Math.round(g * boost));
    b = Math.min(255, Math.round(b * boost));
  } else if (lum > 0.74) {
    const dim = 0.62 / lum;
    r = Math.round(r * dim);
    g = Math.round(g * dim);
    b = Math.round(b * dim);
  }

  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  const result: VibrantAccent = {
    hex: `#${toHex(r)}${toHex(g)}${toHex(b)}`,
    rgb: `${r}, ${g}, ${b}`,
  };
  accentCache.set(url, result);
  return result;
}

export function useArtworkColor(url: string | null | undefined): ArtworkColor | null {
  const [color, setColor] = useState<ArtworkColor | null>(() => (url ? cache.get(url) ?? null : null));
  useEffect(() => {
    if (!url) return setColor(null);
    const known = cache.get(url);
    if (known) return setColor(known);
    let live = true;
    measure(url)
      .then((measured) => {
        cache.set(url, measured);
        if (live) setColor(measured);
      })
      .catch(() => {
        // An unreadable image leaves the page in its normal colours.
      });
    return () => {
      live = false;
    };
  }, [url]);
  return color;
}
