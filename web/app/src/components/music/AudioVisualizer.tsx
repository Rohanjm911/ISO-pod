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
