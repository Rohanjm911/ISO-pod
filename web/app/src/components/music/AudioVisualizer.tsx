import { useEffect, useRef } from 'react';
import { getActiveAnalyser } from '@/playback/automix';
import { getMixBeat, getPlayhead, usePlayer } from '@/state/player';
import type { VisualizerMode } from '@/state/ui';

interface AudioVisualizerProps {
  mode?: VisualizerMode;
  className?: string;
  barCount?: number;
  interactive?: boolean;
}

export function AudioVisualizer({
  mode = 'bars',
  className = 'w-full h-24',
  barCount = 36,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (mode === 'off') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = 0;
    let height = 0;

    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.resetTransform?.();
      ctx.scale(dpr, dpr);
    };

    handleResize();
    const observer = new ResizeObserver(handleResize);
    observer.observe(canvas);

    // Audio frequency buffer
    const freqBuffer = new Uint8Array(128);
    // Smooth interpolator for bars / spectrum bins
    const smoothedValues = new Float32Array(Math.max(barCount, 48)).fill(0);
    // Expanding shockwave rings for 'pulse' mode
    const shockwaves: { progress: number; hue: number; strength: number }[] = [];

    let phase = 0;
    let hueOffset = 0;
    let bassAvg = 0.15;
    let beatPunch = 0;
    let lastBeatSec = -1;

    const makeRainbowGradient = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      alpha = 0.92,
      shift = 0,
    ) => {
      const grad = ctx.createLinearGradient(x0, y0, x1, y1);
      const stops = 6;
      for (let s = 0; s <= stops; s++) {
        const t = s / stops;
        const hue = (hueOffset + shift + t * 320) % 360;
        grad.addColorStop(t, `hsla(${hue.toFixed(0)}, 92%, 62%, ${alpha})`);
      }
      return grad;
    };

    const render = () => {
      if (document.hidden) {
        animationFrameId = 0;
        return;
      }
      animationFrameId = requestAnimationFrame(render);
      if (width === 0 || height === 0) return;

      const playerState = usePlayer.getState();
      const isPlaying = playerState.status === 'playing';
      const playhead = getPlayhead();
      const mixBeat = getMixBeat();

      // Read Web Audio Analyser if available
      const analyser = getActiveAnalyser();
      let hasRealAudio = false;

      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(freqBuffer);
        for (let i = 0; i < 40; i++) {
          if (freqBuffer[i]! > 6) {
            hasRealAudio = true;
            break;
          }
        }
      }

      const baseSec = playhead?.sec ?? 0;

      // Compute real-time bass / mid / high energies + kick beat onset detector
      let bassEnergy = 0;
      let midEnergy = 0;
      let highEnergy = 0;

      if (isPlaying && hasRealAudio) {
        for (let i = 0; i < 6; i++) bassEnergy += freqBuffer[i]! / 255;
        bassEnergy /= 6;
        for (let i = 6; i < 20; i++) midEnergy += freqBuffer[i]! / 255;
        midEnergy /= 14;
        for (let i = 20; i < 44; i++) highEnergy += freqBuffer[i]! / 255;
        highEnergy /= 24;

        bassAvg = bassAvg * 0.92 + bassEnergy * 0.08;
        if (bassEnergy > Math.max(0.24, bassAvg * 1.18)) {
          const hit = Math.min(1, (bassEnergy - bassAvg) * 3.2 + 0.45);
          if (hit > beatPunch) {
            beatPunch = hit;
            if (mode === 'pulse' && shockwaves.length < 6) {
              shockwaves.push({ progress: 0, hue: hueOffset % 360, strength: hit });
            }
          }
        }
      } else if (isPlaying) {
        // Fallback beat-grid sync (tracks playhead / mixBeat phase when audio is cross-origin or iframe)
        const beatPhase =
          mixBeat?.phase !== null && mixBeat?.phase !== undefined
            ? mixBeat.phase
            : (baseSec * 2) % 1; // 120 BPM fallback locked to playhead
        const beatIndex = Math.floor(baseSec * 2);
        if (beatIndex !== lastBeatSec && beatPhase < 0.25) {
          lastBeatSec = beatIndex;
          beatPunch = 0.85;
          if (mode === 'pulse' && shockwaves.length < 6) {
            shockwaves.push({ progress: 0, hue: hueOffset % 360, strength: 0.8 });
          }
        }
        bassEnergy = Math.max(0.15, Math.pow(1 - beatPhase, 2.2) * 0.85);
        midEnergy = 0.35 + Math.sin(baseSec * 5.5) * 0.25;
        highEnergy = 0.3 + Math.cos(baseSec * 8.2) * 0.22;
      }

      // Decay beat punch smoothly every frame
      beatPunch *= isPlaying ? 0.88 : 0.8;
      const beatBoost = beatPunch * 0.35 + (mixBeat?.phase !== null && mixBeat?.phase !== undefined ? Math.sin(mixBeat.phase * Math.PI) * 0.15 : 0);

      phase += isPlaying ? 0.045 + bassEnergy * 0.065 : 0.006;
      hueOffset = (hueOffset + (isPlaying ? 0.9 + beatPunch * 2.4 : 0.18)) % 360;

      ctx.clearRect(0, 0, width, height);

      const getBinNorm = (index: number, count: number): number => {
        if (!isPlaying) return 0.03;
        if (hasRealAudio) {
          const binIndex = Math.min(freqBuffer.length - 1, Math.floor((index / Math.max(1, count)) * 46));
          const raw = freqBuffer[binIndex]! / 255;
          return Math.min(1, raw * (0.92 + beatPunch * 0.32));
        }
        const beatEnv = Math.pow(Math.max(0, 1 - ((baseSec * 2) % 1)), 1.8);
        const f1 = Math.sin(baseSec * 6.2 + index * 0.42 + phase);
        const f2 = Math.cos(baseSec * 9.4 - index * 0.55);
        const f3 = Math.sin(phase * 1.8 + (index % 6) * 1.1);
        const harmonic = (f1 * 0.45 + f2 * 0.35 + f3 * 0.2 + 1) / 2;
        return Math.max(0.08, Math.min(0.98, harmonic * 0.72 + beatEnv * 0.32 + beatBoost * 0.4));
      };

      if (mode === 'bars') {
        const gap = 3;
        const totalGap = gap * (barCount - 1);
        const barWidth = Math.max(2, (width - totalGap) / barCount);

        for (let i = 0; i < barCount; i++) {
          const targetNorm = getBinNorm(i, barCount);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (targetNorm - prev) * 0.28;
          smoothedValues[i] = nextVal;

          const barHeight = Math.max(3, nextVal * (height - 4));
          const x = i * (barWidth + gap);
          const y = height - barHeight;
          const hue = (hueOffset + (i / barCount) * 300) % 360;

          const barGrad = ctx.createLinearGradient(x, height, x, y);
          barGrad.addColorStop(0, `hsla(${hue}, 90%, 48%, 0.35)`);
          barGrad.addColorStop(0.65, `hsla(${(hue + 24) % 360}, 95%, 60%, 0.92)`);
          barGrad.addColorStop(1, '#ffffff');

          ctx.fillStyle = barGrad;
          ctx.beginPath();
          const r = Math.min(barWidth / 2, 4);
          ctx.roundRect(x, y, barWidth, barHeight, [r, r, 0, 0]);
          ctx.fill();

          if (isPlaying && barHeight > 8) {
            ctx.fillStyle = `hsla(${(hue + 40) % 360}, 100%, 82%, 0.95)`;
            ctx.beginPath();
            ctx.roundRect(x, y, barWidth, 2, [1, 1, 0, 0]);
            ctx.fill();
          }
        }
      } else if (mode === 'wave') {
        const layers = 3;
        const energies = [bassEnergy, midEnergy, highEnergy];
        for (let l = 0; l < layers; l++) {
          ctx.beginPath();
          const energy = energies[l] ?? 0.3;
          const lPhase = phase * (l === 0 ? 1.1 : l === 1 ? -0.9 : 1.45) + l * 1.9;
          const amp = isPlaying
            ? Math.min(height * 0.44, height * (0.18 + energy * 0.28 + beatPunch * 0.16) * (1 - l * 0.14))
            : 3;

          for (let x = 0; x <= width; x += 3) {
            const progress = x / width;
            const envelope = Math.sin(progress * Math.PI);
            const freq = 0.016 + l * 0.009;
            const mod = Math.sin(x * freq + lPhase) * Math.cos(x * 0.006 + lPhase * 0.55);
            const y = height / 2 + mod * amp * envelope;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }

          ctx.strokeStyle = makeRainbowGradient(0, 0, width, 0, l === 0 ? 0.95 : l === 1 ? 0.72 : 0.5, l * 90);
          ctx.lineWidth = l === 0 ? 2.6 + beatPunch * 1.2 : l === 1 ? 1.8 : 1.3;
          ctx.shadowColor = `hsla(${(hueOffset + l * 110) % 360}, 95%, 60%, ${isPlaying ? 0.55 : 0})`;
          ctx.shadowBlur = isPlaying ? 8 + beatPunch * 6 : 0;
          ctx.stroke();
          ctx.shadowBlur = 0;
        }
      } else if (mode === 'particles') {
        const dotCount = Math.min(barCount, 36);
        const step = width / dotCount;

        for (let i = 0; i < dotCount; i++) {
          const targetNorm = getBinNorm(i, dotCount);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (targetNorm - prev) * 0.28;
          smoothedValues[i] = nextVal;

          const cx = i * step + step / 2;
          const cy = height - nextVal * (height - 10) - 5;
          const radius = Math.max(2, nextVal * (4.5 + beatPunch * 2.5));
          const hue = (hueOffset + (i / dotCount) * 320) % 360;

          ctx.fillStyle = isPlaying ? `hsla(${hue}, 95%, 65%, 0.96)` : 'rgba(255, 255, 255, 0.22)';
          ctx.shadowColor = `hsla(${hue}, 95%, 60%, 0.85)`;
          ctx.shadowBlur = isPlaying ? 8 + beatPunch * 8 : 0;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      } else if (mode === 'mirror') {
        const half = Math.max(6, Math.floor(barCount / 2));
        const gap = 2.5;
        const totalBars = half * 2;
        const barWidth = Math.max(2, (width - gap * (totalBars - 1)) / totalBars);
        const centerY = height / 2;

        for (let i = 0; i < half; i++) {
          const targetNorm = getBinNorm(i, half);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (targetNorm - prev) * 0.3;
          smoothedValues[i] = nextVal;

          const halfH = Math.max(2, nextVal * (centerY - 2));
          const hue = (hueOffset + (i / half) * 280) % 360;
          const leftX = width / 2 - (i + 1) * (barWidth + gap) + gap / 2;
          const rightX = width / 2 + i * (barWidth + gap) + gap / 2;

          for (const bx of [leftX, rightX]) {
            const g = ctx.createLinearGradient(bx, centerY - halfH, bx, centerY + halfH);
            g.addColorStop(0, `hsla(${(hue + 40) % 360}, 95%, 72%, 0.95)`);
            g.addColorStop(0.5, '#ffffff');
            g.addColorStop(1, `hsla(${hue}, 95%, 58%, 0.95)`);
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.roundRect(bx, centerY - halfH, barWidth, halfH * 2, Math.min(barWidth / 2, 3));
            ctx.fill();
          }
        }
      } else if (mode === 'pulse') {
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width * 0.46, height * 0.95);

        // Update & draw expanding rainbow shockwaves on beats
        for (let s = shockwaves.length - 1; s >= 0; s--) {
          const sw = shockwaves[s]!;
          sw.progress += 0.035;
          if (sw.progress >= 1) {
            shockwaves.splice(s, 1);
            continue;
          }
          const r = 4 + sw.progress * maxR;
          const alpha = (1 - sw.progress) * 0.85 * sw.strength;
          ctx.strokeStyle = `hsla(${sw.hue}, 95%, 65%, ${alpha})`;
          ctx.lineWidth = 2.2 * (1 - sw.progress * 0.5);
          ctx.beginPath();
          ctx.ellipse(cx, cy, r * 2.2, r * 0.88, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Beat-synced central rainbow core + horizontal pulse line
        const coreWidth = width * (0.28 + bassEnergy * 0.42 + beatPunch * 0.22);
        const coreGrad = makeRainbowGradient(cx - coreWidth / 2, cy, cx + coreWidth / 2, cy, 0.95);
        ctx.strokeStyle = coreGrad;
        ctx.lineWidth = 2.5 + beatPunch * 2.5;
        ctx.lineCap = 'round';
        ctx.shadowColor = `hsla(${hueOffset}, 95%, 62%, 0.85)`;
        ctx.shadowBlur = isPlaying ? 10 + beatPunch * 10 : 0;
        ctx.beginPath();
        ctx.moveTo(cx - coreWidth / 2, cy);
        ctx.lineTo(cx + coreWidth / 2, cy);
        ctx.stroke();
        ctx.shadowBlur = 0;
      } else if (mode === 'prism') {
        const pts = Math.min(barCount, 32);
        const step = width / (pts - 1);
        const cy = height / 2;

        ctx.beginPath();
        ctx.moveTo(0, cy);
        for (let i = 0; i < pts; i++) {
          const targetNorm = getBinNorm(i, pts);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (targetNorm - prev) * 0.28;
          smoothedValues[i] = nextVal;
          const envelope = Math.sin((i / (pts - 1)) * Math.PI);
          const offset = nextVal * (cy - 2) * envelope;
          ctx.lineTo(i * step, cy - offset);
        }
        for (let i = pts - 1; i >= 0; i--) {
          const envelope = Math.sin((i / (pts - 1)) * Math.PI);
          const offset = (smoothedValues[i] ?? 0) * (cy - 2) * envelope;
          ctx.lineTo(i * step, cy + offset);
        }
        ctx.closePath();

        ctx.fillStyle = makeRainbowGradient(0, 0, width, 0, isPlaying ? 0.55 + beatPunch * 0.25 : 0.15);
        ctx.fill();
        ctx.strokeStyle = makeRainbowGradient(0, 0, width, 0, 0.95, 45);
        ctx.lineWidth = 1.6 + beatPunch * 0.8;
        ctx.stroke();
      } else if (mode === 'radial') {
        const cx = width / 2;
        const cy = height / 2;
        const baseR = Math.min(width, height) * (0.18 + beatPunch * 0.08);
        const rays = Math.min(barCount, 36);
        const maxRay = Math.min(width * 0.45, height * 0.46) - baseR;

        // Glowing beat-reactive core
        const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, baseR * 1.4);
        coreGrad.addColorStop(0, `hsla(${hueOffset}, 95%, 68%, ${0.45 + beatPunch * 0.35})`);
        coreGrad.addColorStop(1, `hsla(${(hueOffset + 90) % 360}, 95%, 55%, 0)`);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * 1.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, (width / rays) * 0.22);
        for (let i = 0; i < rays; i++) {
          const targetNorm = getBinNorm(i, rays);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (targetNorm - prev) * 0.34;
          smoothedValues[i] = nextVal;

          const angle = (i / rays) * Math.PI * 2 + (isPlaying ? baseSec * 0.35 : 0);
          const len = Math.max(2, nextVal * Math.max(4, maxRay));
          const x1 = cx + Math.cos(angle) * baseR;
          const y1 = cy + Math.sin(angle) * baseR;
          const x2 = cx + Math.cos(angle) * (baseR + len);
          const y2 = cy + Math.sin(angle) * (baseR + len);
          const hue = (hueOffset + (i / rays) * 360) % 360;
          ctx.strokeStyle = `hsla(${hue}, 95%, ${55 + beatPunch * 15}%, ${isPlaying ? 0.9 : 0.25})`;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (mode === 'helix') {
        const pts = Math.min(barCount, 28);
        const step = width / (pts - 1);
        const cy = height / 2;
        const amp = Math.max(4, cy - 3);

        for (let i = 0; i < pts; i++) {
          const targetNorm = getBinNorm(i, pts);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (targetNorm - prev) * 0.3;
          smoothedValues[i] = nextVal;

          const x = i * step;
          const phase = i * 0.42 + (isPlaying ? baseSec * 4.2 : 0);
          const yOffset = Math.sin(phase) * amp * (0.35 + nextVal * 0.72);
          const hue = (hueOffset + (i / pts) * 300) % 360;

          // Connecting rung
          ctx.strokeStyle = `hsla(${hue}, 92%, 62%, ${isPlaying ? 0.42 + beatPunch * 0.3 : 0.15})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, cy - yOffset);
          ctx.lineTo(x, cy + yOffset);
          ctx.stroke();

          // Strand A & B nodes
          const r = 1.6 + nextVal * 2.2 + beatPunch * 0.8;
          ctx.fillStyle = `hsla(${hue}, 95%, 64%, ${isPlaying ? 0.95 : 0.3})`;
          ctx.beginPath();
          ctx.arc(x, cy - yOffset, r, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `hsla(${(hue + 140) % 360}, 95%, 64%, ${isPlaying ? 0.95 : 0.3})`;
          ctx.beginPath();
          ctx.arc(x, cy + yOffset, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'matrix') {
        const cols = Math.min(barCount, 24);
        const gap = Math.max(2, width * 0.008);
        const colW = Math.max(3, (width - (cols - 1) * gap) / cols);
        const cellH = Math.max(2, Math.floor(height / 7));
        const cellGap = 1.5;
        const maxRows = Math.max(3, Math.floor(height / (cellH + cellGap)));

        for (let i = 0; i < cols; i++) {
          const targetNorm = getBinNorm(i, cols);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = targetNorm > prev ? prev + (targetNorm - prev) * 0.55 : prev * 0.86;
          smoothedValues[i] = nextVal;

          const activeRows = Math.max(isPlaying ? 1 : 0, Math.round(nextVal * maxRows));
          const x = i * (colW + gap);
          const hue = (hueOffset + (i / cols) * 320) % 360;

          for (let r = 0; r < activeRows; r++) {
            const y = height - (r + 1) * (cellH + cellGap);
            const isPeak = r === activeRows - 1;
            ctx.fillStyle = isPeak
              ? `hsla(${(hue + 35) % 360}, 100%, 76%, 0.98)`
              : `hsla(${hue}, 94%, ${52 + (r / maxRows) * 18}%, 0.88)`;
            ctx.beginPath();
            ctx.roundRect(x, y, colW, cellH, 1.5);
            ctx.fill();
          }
        }
      } else if (mode === 'aurora') {
        const layers = 3;
        const pts = 24;
        const step = width / (pts - 1);
        for (let l = 0; l < layers; l++) {
          const baseHue = (hueOffset + l * 75) % 360;
          const grad = ctx.createLinearGradient(0, 0, width, height);
          grad.addColorStop(0, `hsla(${baseHue}, 95%, 60%, ${0.28 + beatPunch * 0.16})`);
          grad.addColorStop(0.5, `hsla(${(baseHue + 60) % 360}, 95%, 62%, ${0.34 + beatPunch * 0.18})`);
          grad.addColorStop(1, `hsla(${(baseHue + 120) % 360}, 95%, 58%, ${0.22 + beatPunch * 0.14})`);

          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let i = 0; i < pts; i++) {
            const norm = getBinNorm(i, pts);
            const sway = Math.sin(i * 0.45 + baseSec * (1.8 + l * 0.6) + l * 1.4) * 0.25 + 0.45;
            const y = height - (norm * 0.65 + sway * (0.28 + beatPunch * 0.3)) * (height * (0.88 - l * 0.14));
            ctx.lineTo(i * step, Math.max(1, Math.min(height, y)));
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fillStyle = grad;
          ctx.fill();
        }
      } else if (mode === 'orbit') {
        const cx = width / 2;
        const cy = height / 2;
        const rings = 3;
        for (let r = 0; r < rings; r++) {
          const rx = Math.max(10, (width * 0.14) * (r + 1) * (1 + beatPunch * 0.15));
          const ry = Math.max(4, (height * 0.14) * (r + 1) * (1 + beatPunch * 0.15));
          const hue = (hueOffset + r * 95) % 360;
          ctx.strokeStyle = `hsla(${hue}, 92%, 62%, ${isPlaying ? 0.45 + beatPunch * 0.35 : 0.18})`;
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx, ry, (r % 2 === 0 ? 1 : -1) * 0.25, 0, Math.PI * 2);
          ctx.stroke();

          const angle = baseSec * (1.8 + r * 0.9) * (r % 2 === 0 ? 1 : -1) + r * 2.1;
          const sx = cx + Math.cos(angle) * rx;
          const sy = cy + Math.sin(angle) * ry;
          ctx.fillStyle = `hsla(${(hue + 40) % 360}, 98%, 70%, ${isPlaying ? 0.98 : 0.35})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.2 + beatPunch * 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'waterfall') {
        const rows = 4;
        const pts = Math.min(barCount, 28);
        const step = width / (pts - 1);
        for (let r = 0; r < rows; r++) {
          const hue = (hueOffset + r * 70) % 360;
          const baseY = height * (0.35 + r * 0.16);
          ctx.beginPath();
          for (let i = 0; i < pts; i++) {
            const norm = getBinNorm((i + r * 3) % pts, pts);
            const y = baseY - norm * (height * (0.38 - r * 0.05)) * (0.75 + beatPunch * 0.35);
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(i * step, Math.max(1, y));
          }
          ctx.strokeStyle = `hsla(${hue}, 95%, 64%, ${isPlaying ? 0.9 - r * 0.14 : 0.22})`;
          ctx.lineWidth = 2.1 - r * 0.3;
          ctx.stroke();
        }
      } else if (mode === 'kaleidoscope') {
        const cx = width / 2;
        const cy = height / 2;
        const petals = 8;
        const maxR = Math.min(width, height) * 0.44;
        for (let p = 0; p < petals; p++) {
          const norm = getBinNorm(p * 2, petals * 2);
          const angle = (p / petals) * Math.PI * 2 + (isPlaying ? baseSec * 0.7 : 0);
          const radius = Math.max(4, (0.35 + norm * 0.65) * maxR * (0.85 + beatPunch * 0.3));
          const hue = (hueOffset + (p / petals) * 360) % 360;
          ctx.fillStyle = `hsla(${hue}, 94%, 62%, ${isPlaying ? 0.55 + beatPunch * 0.25 : 0.18})`;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, radius, angle - 0.18, angle + 0.18);
          ctx.closePath();
          ctx.fill();
        }
      } else if (mode === 'fireflies') {
        const count = 20;
        for (let i = 0; i < count; i++) {
          const norm = getBinNorm(i, count);
          const x = ((Math.sin(i * 1.9 + baseSec * (0.7 + (i % 3) * 0.25)) + 1) * 0.5) * (width - 8) + 4;
          const y = ((Math.cos(i * 2.3 + baseSec * (0.85 + (i % 2) * 0.3)) + 1) * 0.5) * (height - 8) + 4;
          const r = 1.4 + norm * 2.8 + beatPunch * 1.6;
          const hue = (hueOffset + i * 18) % 360;
          ctx.fillStyle = `hsla(${hue}, 96%, 68%, ${isPlaying ? 0.55 + norm * 0.42 : 0.2})`;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'dna') {
        const cols = 14;
        const rows = 4;
        const stepX = width / (cols + 1);
        const stepY = height / (rows + 1);
        for (let c = 1; c <= cols; c++) {
          const norm = getBinNorm(c - 1, cols);
          for (let r = 1; r <= rows; r++) {
            const x = c * stepX;
            const y = r * stepY;
            const radius = 1.1 + norm * 2.2 + beatPunch * 1.1;
            const hue = (hueOffset + c * 22 + r * 35) % 360;
            ctx.fillStyle = `hsla(${hue}, 94%, 64%, ${isPlaying ? 0.45 + norm * 0.5 : 0.16})`;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (mode === 'waveform3d') {
        const ribbons = 3;
        const pts = 32;
        const step = width / (pts - 1);
        for (let r = 0; r < ribbons; r++) {
          const hue = (hueOffset + r * 85) % 360;
          const cy = height * (0.42 + r * 0.14);
          ctx.beginPath();
          for (let i = 0; i < pts; i++) {
            const norm = getBinNorm(i, pts);
            const wave = Math.sin(i * 0.38 + baseSec * (3.2 - r * 0.5) + r) * (0.35 + norm * 0.65);
            const y = cy + wave * (height * 0.28) * (0.8 + beatPunch * 0.3);
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(i * step, y);
          }
          ctx.strokeStyle = `hsla(${hue}, 96%, 64%, ${isPlaying ? 0.9 - r * 0.18 : 0.22})`;
          ctx.lineWidth = 2.1 - r * 0.35;
          ctx.stroke();
        }
      } else if (mode === 'comets') {
        const count = 8;
        for (let i = 0; i < count; i++) {
          const norm = getBinNorm(i * 2, count * 2);
          const speed = 35 + i * 12 + beatPunch * 40;
          const x = ((baseSec * speed + i * (width / count)) % (width + 40)) - 20;
          const y = ((i + 0.5) / count) * (height - 4) + 2;
          const tail = 14 + norm * 28 + beatPunch * 16;
          const hue = (hueOffset + i * 42) % 360;
          const grad = ctx.createLinearGradient(x - tail, y, x, y);
          grad.addColorStop(0, `hsla(${hue}, 95%, 62%, 0)`);
          grad.addColorStop(1, `hsla(${hue}, 98%, 68%, ${isPlaying ? 0.95 : 0.25})`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.8 + norm * 1.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x - tail, y);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      } else if (mode === 'equalizerArc') {
        const cx = width / 2;
        const cy = height - 2;
        const bars = 24;
        const innerR = Math.max(8, height * 0.28);
        const maxLen = Math.max(8, height * 0.64);
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, width / 44);
        for (let i = 0; i < bars; i++) {
          const norm = getBinNorm(i, bars);
          const prev = smoothedValues[i] ?? 0;
          const nextVal = prev + (norm - prev) * 0.35;
          smoothedValues[i] = nextVal;
          const angle = Math.PI + (i / (bars - 1)) * Math.PI;
          const len = Math.max(2, nextVal * maxLen * (0.85 + beatPunch * 0.25));
          const hue = (hueOffset + (i / bars) * 300) % 360;
          ctx.strokeStyle = `hsla(${hue}, 95%, 62%, ${isPlaying ? 0.92 : 0.24})`;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
          ctx.lineTo(cx + Math.cos(angle) * (innerR + len), cy + Math.sin(angle) * (innerR + len));
          ctx.stroke();
        }
      } else if (mode === 'tunnel') {
        const frames = 5;
        for (let f = 0; f < frames; f++) {
          const prog = ((baseSec * 0.7 + f / frames) % 1);
          const w = Math.max(8, width * prog * (0.9 + beatPunch * 0.14));
          const h = Math.max(4, height * prog * (0.9 + beatPunch * 0.14));
          const hue = (hueOffset + f * 64) % 360;
          ctx.strokeStyle = `hsla(${hue}, 95%, 64%, ${isPlaying ? (1 - prog * 0.65) * 0.9 : 0.2})`;
          ctx.lineWidth = 1.4 + (1 - prog) * 1.4;
          ctx.beginPath();
          ctx.roundRect((width - w) / 2, (height - h) / 2, w, h, 6);
          ctx.stroke();
        }
      } else if (mode === 'radar') {
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width * 0.45, height * 0.45);
        for (let ring = 1; ring <= 2; ring++) {
          ctx.strokeStyle = `hsla(${(hueOffset + ring * 90) % 360}, 90%, 60%, 0.28)`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(cx, cy, (maxR * ring) / 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        const sweep = isPlaying ? baseSec * 2.8 : 0;
        ctx.strokeStyle = `hsla(${hueOffset}, 96%, 66%, ${isPlaying ? 0.95 : 0.3})`;
        ctx.lineWidth = 2 + beatPunch * 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(sweep) * maxR, cy + Math.sin(sweep) * maxR);
        ctx.stroke();
      } else if (mode === 'vinyl') {
        const cx = width / 2;
        const cy = height / 2;
        const maxR = Math.min(width * 0.46, height * 0.46);
        const grooves = 4;
        for (let g = 1; g <= grooves; g++) {
          const r = (maxR * g) / grooves * (0.92 + beatPunch * 0.1);
          const hue = (hueOffset + g * 55) % 360;
          ctx.strokeStyle = `hsla(${hue}, 94%, 62%, ${isPlaying ? 0.8 : 0.25})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(cx, cy, r, baseSec * 2.4 + g, baseSec * 2.4 + g + Math.PI * 1.45);
          ctx.stroke();
        }
      } else if (mode === 'lightning') {
        const bolts = 2;
        const segs = 16;
        const step = width / segs;
        for (let b = 0; b < bolts; b++) {
          const hue = (hueOffset + b * 140) % 360;
          ctx.strokeStyle = `hsla(${hue}, 98%, 68%, ${isPlaying ? 0.85 + beatPunch * 0.15 : 0.22})`;
          ctx.lineWidth = 1.5 + beatPunch * 1.1;
          ctx.beginPath();
          for (let i = 0; i <= segs; i++) {
            const norm = getBinNorm(i % segs, segs);
            const jitter = i === 0 || i === segs ? 0 : Math.sin(i * 3.7 + baseSec * 14 + b * 2) * (norm * 0.7 + beatPunch * 0.5) * (height * 0.42);
            const y = height / 2 + jitter;
            if (i === 0) ctx.moveTo(0, y);
            else ctx.lineTo(i * step, Math.max(1, Math.min(height - 1, y)));
          }
          ctx.stroke();
        }
      } else if (mode === 'candles') {
        const cols = Math.min(barCount, 28);
        const step = width / cols;
        for (let i = 0; i < cols; i++) {
          const norm = getBinNorm(i, cols);
          const x = (i + 0.5) * step;
          const y = height - 4 - norm * (height - 8) * (0.85 + beatPunch * 0.25);
          const hue = (hueOffset + (i / cols) * 320) % 360;
          ctx.strokeStyle = `hsla(${hue}, 90%, 60%, ${isPlaying ? 0.38 : 0.15})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, height - 2);
          ctx.lineTo(x, y);
          ctx.stroke();

          ctx.fillStyle = `hsla(${hue}, 96%, 68%, ${isPlaying ? 0.98 : 0.3})`;
          ctx.beginPath();
          ctx.arc(x, y, 2.2 + beatPunch * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'ribbon') {
        const pts = 32;
        const step = width / (pts - 1);
        const cy = height / 2;
        ctx.beginPath();
        for (let i = 0; i < pts; i++) {
          const norm = getBinNorm(i, pts);
          const amp = (norm * 0.55 + 0.2 + beatPunch * 0.25) * (cy - 2);
          const y = cy + Math.sin(i * 0.35 + baseSec * 3.4) * amp;
          if (i === 0) ctx.moveTo(0, y);
          else ctx.lineTo(i * step, y);
        }
        ctx.strokeStyle = makeRainbowGradient(0, 0, width, 0, isPlaying ? 0.95 : 0.28);
        ctx.lineWidth = 3 + beatPunch * 1.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      } else if (mode === 'galaxy') {
        const cx = width / 2;
        const cy = height / 2;
        const stars = 24;
        const maxR = Math.min(width, height) * 0.46;
        for (let i = 0; i < stars; i++) {
          const norm = getBinNorm(i, stars);
          const arm = (i % 3) * ((Math.PI * 2) / 3);
          const angle = arm + (i / stars) * Math.PI * 2.5 + (isPlaying ? baseSec * 1.5 : 0);
          const r = ((i / stars) * maxR) * (0.85 + norm * 0.3 + beatPunch * 0.2);
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r * 0.65;
          const hue = (hueOffset + i * 15) % 360;
          ctx.fillStyle = `hsla(${hue}, 96%, 68%, ${isPlaying ? 0.9 : 0.24})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.3 + norm * 1.8 + beatPunch * 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (mode === 'blocks') {
        const cols = 16;
        const gap = 3;
        const w = Math.max(4, (width - (cols - 1) * gap) / cols);
        for (let i = 0; i < cols; i++) {
          const norm = getBinNorm(i, cols);
          const blockH = Math.max(4, norm * (height * 0.55) + beatPunch * 4);
          const y = (height - blockH) / 2;
          const hue = (hueOffset + (i / cols) * 320) % 360;
          ctx.fillStyle = `hsla(${hue}, 94%, 62%, ${isPlaying ? 0.88 : 0.24})`;
          ctx.beginPath();
          ctx.roundRect(i * (w + gap), y, w, blockH, 3);
          ctx.fill();
        }
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden && animationFrameId === 0) {
        render();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    render();

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      cancelAnimationFrame(animationFrameId);
      observer.disconnect();
    };
  }, [mode, barCount]);

  if (mode === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      className={`block select-none pointer-events-none ${className}`}
      aria-hidden="true"
    />
  );
}
