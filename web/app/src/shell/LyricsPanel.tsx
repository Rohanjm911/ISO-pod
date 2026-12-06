// Registers <am-lyrics>.
import '@uimaxbai/am-lyrics/am-lyrics.js';
import { Check, ChevronDown, Download, Languages, Loader2, Minus, Plus, Settings2, Share2, Speech } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useCanvas } from '@/data/spotify/canvas';
import { getBridge } from '@/extension/bridge';
import { Menu, MenuHeader, MenuItem, MenuSeparator } from '@/components/Menu';
import { LyricClock } from '@/lyrics/clock';
import { onUngrantedChange, ungrantedOrigins } from '@/lyrics/http';
import { shareOrDownloadLyricCard } from '@/lyrics/lyricCard';
import { parseTtml } from '@/lyrics/parse';
import type { SourceState } from '@/lyrics/repository';
import { enabledSources, useLyricsSettings, type LyricRevealEffect } from '@/lyrics/settings';
import { sourceById, type LyricsSourceId } from '@/lyrics/sources';
import { translateTexts, translateTtml } from '@/lyrics/translate';
import { useLyrics, useLyricsUi } from '@/lyrics/useLyrics';
import { getAudio, getPlayhead, usePlayer } from '@/state/player';
import { useThemeSettings } from '@/lib/theme';
import { useUi, type AppUiMode } from '@/state/ui';
import { LyricsSettings } from './LyricsSettings';

type AmLyricsElement = HTMLElement & {
  currentTime: number;
  ttml?: string;
  interpolate: boolean;
  autoScroll: boolean;
  highlightColor: string;
  fontFamily?: string;
  noAutoAlternates?: boolean;
  showTranslation?: boolean;
  showRomanization?: boolean;
  downloadFormat?: string;
  toggleRomanization?: () => void;
  toggleTranslation?: () => void;
  downloadLyrics?: () => void;
  fetchLyrics?: () => void;
  requestUpdate?: () => void;
  updateComplete?: Promise<unknown>;
};

/**
 * am-lyrics' own footer offers to fetch from its own providers; ours decide
 * (prompt §10.2). It stays in the layout, only unseen: am-lyrics measures its
 * scroll range to the footer, and `display: none` collapsed that range to zero,
 * so the lyrics never scrolled.
 */
const HIDE_FOOTER = '.lyrics-footer { visibility: hidden !important; pointer-events: none !important; }';

/** The phone's lyric typeface (@font-face in styles/global.css), then the app's. */
const LYRIC_FONT = "'ISOpod SF Pro Display', 'DM Sans', system-ui, sans-serif";

function lyricFontForUi(uiMode: AppUiMode): string {
  switch (uiMode) {
    case 'editorial':
      return "'Playfair Display', Georgia, 'Times New Roman', serif";
    case 'secondary':
      return "'Space Grotesk', 'DM Sans', 'Arial Black', system-ui, sans-serif";
    case 'bento':
      return "-apple-system, BlinkMacSystemFont, 'ISOpod SF Pro Display', 'DM Sans', system-ui, sans-serif";
    case 'retro':
      return "'Lucida Grande', 'Trebuchet MS', 'ISOpod SF Pro Display', system-ui, sans-serif";
    case 'anime':
      return "'M PLUS Rounded 1c', 'ISOpod SF Pro Display', 'DM Sans', system-ui, sans-serif";
    default:
      return LYRIC_FONT;
  }
}

function lyricRevealCss(effect: LyricRevealEffect | 'off', accent: string): string {
  if (effect === 'off') {
    return `
      .lyrics-line {
        transition: opacity 220ms ease !important;
        transform: none !important;
      }
      .lyrics-line.active:not(.lyrics-gap),
      .lyrics-line.lyrics-activest:not(.lyrics-gap) {
        animation: none !important;
        transform: none !important;
        text-shadow: none !important;
      }
    `;
  }

  const noTransitionRule = `
    .lyrics-line.active:not(.lyrics-gap),
    .lyrics-line.lyrics-activest:not(.lyrics-gap) {
      transition: background-color 180ms ease !important;
      will-change: transform, opacity, filter;
    }
  `;

  switch (effect) {
    case 'fluid':
      return `${noTransitionRule}
        @keyframes isopod-fluid-reveal {
          0% {
            opacity: 0.25;
            transform: scale(0.97) translate3d(0, 10px, 0);
            -webkit-filter: blur(2px);
            filter: blur(2px);
          }
          100% {
            opacity: 1;
            transform: scale(1.032) translate3d(0, 0, 0);
            -webkit-filter: blur(0px);
            filter: blur(0px);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-fluid-reveal 460ms cubic-bezier(0.16, 1, 0.3, 1) both !important;
          text-shadow: 0 0 18px rgba(255, 255, 255, 0.42), 0 0 38px rgba(255, 255, 255, 0.16) !important;
        }
      `;
    case 'typewriter':
      return `
        @keyframes isopod-typewriter-wipe {
          0% {
            -webkit-clip-path: inset(0 100% 0 0);
            clip-path: inset(0 100% 0 0);
            opacity: 0.65;
          }
          100% {
            -webkit-clip-path: inset(0 0% 0 0);
            clip-path: inset(0 0% 0 0);
            opacity: 1;
          }
        }
        @keyframes isopod-typewriter-caret {
          0%, 49% { border-right-color: ${accent}; }
          50%, 100% { border-right-color: transparent; }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transition: opacity 120ms ease !important;
          transform: scale(1.025) translate3d(0, 0, 0) !important;
          filter: none !important;
        }
        .lyrics-line.active:not(.lyrics-gap) .lyrics-line-container,
        .lyrics-line.lyrics-activest:not(.lyrics-gap) .lyrics-line-container {
          display: inline-block;
          max-width: 100%;
          border-radius: 0 !important;
          border-right: 2.5px solid ${accent};
          padding-right: 6px;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
          animation:
            isopod-typewriter-wipe 620ms cubic-bezier(0.22, 1, 0.36, 1) both,
            isopod-typewriter-caret 720ms step-end infinite;
          text-shadow: 0 0 14px rgba(255, 255, 255, 0.45) !important;
          text-shadow: 0 0 14px color-mix(in srgb, ${accent} 45%, transparent) !important;
        }
      `;
    case 'karaoke':
      return `
        @keyframes isopod-karaoke-enter {
          0% { opacity: 0.4; transform: scale(0.97) translate3d(0, 6px, 0); }
          100% { opacity: 1; transform: scale(1.04) translate3d(0, -1px, 0); }
        }
        @keyframes isopod-karaoke-sweep {
          0% { transform: scaleX(0) translateZ(0); opacity: 0.4; }
          100% { transform: scaleX(1) translateZ(0); opacity: 1; }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transition: opacity 140ms ease !important;
          animation: isopod-karaoke-enter 360ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 18px rgba(255, 255, 255, 0.52) !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 55%, rgba(255,255,255,0.4)) !important;
        }
        .lyrics-line.active:not(.lyrics-gap) .lyrics-line-container,
        .lyrics-line.lyrics-activest:not(.lyrics-gap) .lyrics-line-container {
          position: relative;
          display: inline-block;
          max-width: 100%;
          padding-bottom: 4px;
        }
        .lyrics-line.active:not(.lyrics-gap) .lyrics-line-container::after,
        .lyrics-line.lyrics-activest:not(.lyrics-gap) .lyrics-line-container::after {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 2.5px;
          border-radius: 999px;
          background: ${accent};
          background: linear-gradient(90deg, ${accent}, color-mix(in srgb, ${accent} 35%, #ffffff));
          transform-origin: left center;
          animation: isopod-karaoke-sweep 520ms cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .lyrics-line.active .lyplus-word.active,
        .lyrics-line.active .lyrics-word.active,
        .lyrics-line.active .lyrics-syllable.active {
          transform: scale(1.06) translate3d(0, -1.5px, 0);
          text-shadow: 0 0 16px ${accent} !important;
        }
      `;
    case 'cinematic':
      return `${noTransitionRule}
        @keyframes isopod-cinematic-focus {
          0% {
            opacity: 0.2;
            -webkit-filter: blur(6px);
            filter: blur(6px);
            transform: scale(0.94) translate3d(0, 10px, 0);
          }
          100% {
            opacity: 1;
            -webkit-filter: blur(0px);
            filter: blur(0px);
            transform: scale(1.035) translate3d(0, 0, 0);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-cinematic-focus 580ms cubic-bezier(0.16, 1, 0.3, 1) both !important;
          text-shadow: 0 0 24px rgba(255, 255, 255, 0.55) !important;
          text-shadow:
            0 0 24px color-mix(in srgb, ${accent} 45%, rgba(255,255,255,0.45)),
            0 0 48px color-mix(in srgb, ${accent} 25%, transparent) !important;
        }
      `;
    case 'kinetic':
      return `${noTransitionRule}
        @keyframes isopod-kinetic-pop {
          0% {
            opacity: 0.3;
            transform: translate3d(-14px, 8px, 0) scale(0.92);
          }
          65% {
            opacity: 1;
            transform: translate3d(5px, -2px, 0) scale(1.06);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1.035);
          }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-kinetic-pop 460ms cubic-bezier(0.34, 1.56, 0.64, 1) both !important;
          text-shadow: 0 0 18px rgba(255, 255, 255, 0.45) !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 50%, rgba(255,255,255,0.35)) !important;
        }
      `;
    case 'neon':
      return `${noTransitionRule}
        @keyframes isopod-neon-ignite {
          0% { opacity: 0.25; transform: scale(0.97) translateZ(0); filter: brightness(0.8); }
          18% { opacity: 0.95; filter: brightness(1.35); }
          32% { opacity: 0.45; filter: brightness(0.9); }
          50% { opacity: 1; filter: brightness(1.45); }
          100% { opacity: 1; transform: scale(1.035) translateZ(0); filter: brightness(1.1); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-neon-ignite 540ms ease-out both !important;
          text-shadow:
            0 0 10px #fff,
            0 0 22px ${accent},
            0 0 42px ${accent} !important;
        }
      `;
    case 'wave':
      return `${noTransitionRule}
        @keyframes isopod-wave-float {
          0% { opacity: 0.25; transform: translate3d(0, 12px, 0) rotate(-1.2deg) scale(0.96); }
          55% { opacity: 1; transform: translate3d(0, -3px, 0) rotate(0.6deg) scale(1.045); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-wave-float 560ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 6px 24px color-mix(in srgb, ${accent} 55%, transparent) !important;
        }
      `;
    case 'flip':
      return `${noTransitionRule}
        @keyframes isopod-3d-flip {
          0% { opacity: 0.15; transform: perspective(600px) rotateX(62deg) translate3d(0, 10px, 0) scale(0.95); }
          70% { opacity: 1; transform: perspective(600px) rotateX(-6deg) translate3d(0, -1px, 0) scale(1.04); }
          100% { opacity: 1; transform: perspective(600px) rotateX(0deg) translate3d(0, 0, 0) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center bottom;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
          animation: isopod-3d-flip 520ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 4px 20px color-mix(in srgb, ${accent} 45%, rgba(0,0,0,0.4)) !important;
        }
      `;
    case 'glitch':
      return `${noTransitionRule}
        @keyframes isopod-cyber-glitch {
          0% { opacity: 0.35; transform: translate3d(-4px, 2px, 0) skewX(-6deg); text-shadow: -3px 0 #00f0ff, 3px 0 #ff0055; }
          25% { opacity: 0.9; transform: translate3d(4px, -2px, 0) skewX(5deg); text-shadow: 3px 0 #00f0ff, -3px 0 #ff0055; }
          50% { opacity: 0.85; transform: translate3d(-2px, 1px, 0) skewX(-2deg); text-shadow: -2px 0 #34d399, 2px 0 ${accent}; }
          100% { opacity: 1; transform: translate3d(0, 0, 0) skewX(0deg) scale(1.035); text-shadow: 0 0 18px color-mix(in srgb, ${accent} 55%, #00f0ff); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-cyber-glitch 420ms steps(4, end) both !important;
        }
      `;
    case 'spotlight':
      return `${noTransitionRule}
        @keyframes isopod-spotlight-sweep {
          0% { opacity: 0.3; transform: scale(0.96) translateZ(0); filter: brightness(0.85); }
          50% { opacity: 1; transform: scale(1.05) translateZ(0); filter: brightness(1.35); }
          100% { opacity: 1; transform: scale(1.035) translateZ(0); filter: brightness(1); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-spotlight-sweep 560ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 26px rgba(255, 255, 255, 0.72), 0 0 40px ${accent} !important;
        }
      `;
    case 'elastic':
      return `${noTransitionRule}
        @keyframes isopod-elastic-bounce {
          0% { opacity: 0.25; transform: scale(0.84, 1.18) translate3d(0, 8px, 0); }
          45% { opacity: 1; transform: scale(1.08, 0.94) translate3d(0, -3px, 0); }
          75% { opacity: 1; transform: scale(0.99, 1.03) translate3d(0, 1px, 0); }
          100% { opacity: 1; transform: scale(1.035, 1.035) translate3d(0, 0, 0); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-elastic-bounce 540ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 52%, rgba(255,255,255,0.4)) !important;
        }
      `;
    case 'curtain':
      return `${noTransitionRule}
        @keyframes isopod-curtain-split {
          0% { opacity: 0.2; -webkit-clip-path: inset(0 50% 0 50%); clip-path: inset(0 50% 0 50%); transform: scale(0.97); }
          100% { opacity: 1; -webkit-clip-path: inset(0 0% 0 0%); clip-path: inset(0 0% 0 0%); transform: scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-curtain-split 480ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.35)) !important;
        }
      `;
    case 'ember':
      return `${noTransitionRule}
        @keyframes isopod-ember-rise {
          0% { opacity: 0.2; transform: translate3d(0, 14px, 0) scale(0.94); filter: saturate(1.4); }
          60% { opacity: 1; transform: translate3d(0, -2px, 0) scale(1.045); filter: saturate(1.25); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1.035); filter: saturate(1); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-ember-rise 560ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 4px 18px rgba(255, 120, 40, 0.65), 0 0 30px ${accent} !important;
        }
      `;
    case 'ripple':
      return `${noTransitionRule}
        @keyframes isopod-ripple-echo {
          0% { opacity: 0.25; transform: scale(0.91); text-shadow: 0 0 0 transparent; }
          50% { opacity: 1; transform: scale(1.055); text-shadow: 0 0 32px ${accent}, 0 0 60px rgba(255,255,255,0.45); }
          100% { opacity: 1; transform: scale(1.035); text-shadow: 0 0 18px color-mix(in srgb, ${accent} 50%, rgba(255,255,255,0.35)); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-ripple-echo 560ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
        }
      `;
    case 'prism':
      return `${noTransitionRule}
        @keyframes isopod-prism-shift {
          0% { opacity: 0.3; transform: translate3d(0, 6px, 0) scale(0.96); filter: hue-rotate(-90deg) saturate(1.5); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1.035); filter: hue-rotate(0deg) saturate(1); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-prism-shift 600ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: -2px 0 rgba(56, 189, 248, 0.55), 2px 0 rgba(236, 72, 153, 0.55), 0 0 22px ${accent} !important;
        }
      `;
    case 'drop':
      return `${noTransitionRule}
        @keyframes isopod-gravity-drop {
          0% { opacity: 0.15; transform: translate3d(0, -16px, 0) scale(1.06); }
          70% { opacity: 1; transform: translate3d(0, 3px, 0) scale(1.02); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-gravity-drop 460ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 6px 20px color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.3)) !important;
        }
      `;
    case 'zoom':
      return `${noTransitionRule}
        @keyframes isopod-cinema-zoom {
          0% { opacity: 0.25; letter-spacing: 0.06em; transform: scale(1.1) translateZ(0); }
          100% { opacity: 1; letter-spacing: normal; transform: scale(1.035) translateZ(0); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-cinema-zoom 520ms cubic-bezier(0.16, 1, 0.3, 1) both !important;
          text-shadow: 0 0 22px color-mix(in srgb, ${accent} 52%, rgba(255,255,255,0.4)) !important;
        }
      `;
    case 'swing':
      return `${noTransitionRule}
        @keyframes isopod-pendulum-swing {
          0% { opacity: 0.25; transform: rotateZ(-3.5deg) translate3d(0, 6px, 0) scale(0.96); }
          55% { opacity: 1; transform: rotateZ(1.4deg) translate3d(0, -1px, 0) scale(1.04); }
          100% { opacity: 1; transform: rotateZ(0deg) translate3d(0, 0, 0) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center top;
          animation: isopod-pendulum-swing 540ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.35)) !important;
        }
      `;
    case 'shimmer':
      return `${noTransitionRule}
        @keyframes isopod-silk-shimmer {
          0% { opacity: 0.3; filter: brightness(0.9); transform: scale(0.97); }
          45% { opacity: 1; filter: brightness(1.45); transform: scale(1.045); }
          100% { opacity: 1; filter: brightness(1.05); transform: scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-silk-shimmer 580ms ease-out both !important;
          text-shadow: 0 0 22px rgba(255, 255, 255, 0.65), 0 0 36px ${accent} !important;
        }
      `;
    case 'slideLeft':
      return `${noTransitionRule}
        @keyframes isopod-side-glide {
          0% { opacity: 0.2; transform: translate3d(22px, 0, 0) scale(0.96); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-side-glide 440ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.35)) !important;
        }
      `;
    case 'heartbeat':
      return `${noTransitionRule}
        @keyframes isopod-beat-thump {
          0% { opacity: 0.3; transform: scale(0.94); }
          30% { opacity: 1; transform: scale(1.08); }
          52% { opacity: 1; transform: scale(1.01); }
          74% { opacity: 1; transform: scale(1.06); }
          100% { opacity: 1; transform: scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-beat-thump 560ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 24px ${accent} !important;
        }
      `;
    case 'blurSlide':
      return `${noTransitionRule}
        @keyframes isopod-motion-blur {
          0% { opacity: 0.2; transform: translate3d(-24px, 0, 0); -webkit-filter: blur(5px); filter: blur(5px); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1.035); -webkit-filter: blur(0px); filter: blur(0px); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-motion-blur 460ms cubic-bezier(0.16, 1, 0.3, 1) both !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.35)) !important;
        }
      `;
    case 'mirrorFlip':
      return `${noTransitionRule}
        @keyframes isopod-mirror-flip {
          0% { opacity: 0.2; transform: perspective(600px) rotateY(48deg) scale(0.95); }
          100% { opacity: 1; transform: perspective(600px) rotateY(0deg) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          -webkit-backface-visibility: hidden;
          backface-visibility: hidden;
          animation: isopod-mirror-flip 500ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 0 18px color-mix(in srgb, ${accent} 48%, rgba(255,255,255,0.35)) !important;
        }
      `;
    case 'stamp':
      return `${noTransitionRule}
        @keyframes isopod-impact-stamp {
          0% { opacity: 0.15; transform: scale(1.22); }
          65% { opacity: 1; transform: scale(0.97); }
          100% { opacity: 1; transform: scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          transform-origin: center center;
          animation: isopod-impact-stamp 420ms cubic-bezier(0.22, 1, 0.36, 1) both !important;
          text-shadow: 0 4px 20px ${accent} !important;
        }
      `;
    case 'floatUp':
      return `${noTransitionRule}
        @keyframes isopod-feather-float {
          0% { opacity: 0.15; transform: translate3d(0, 18px, 0) scale(0.97); }
          100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1.035); }
        }
        .lyrics-line.active:not(.lyrics-gap),
        .lyrics-line.lyrics-activest:not(.lyrics-gap) {
          animation: isopod-feather-float 620ms cubic-bezier(0.16, 1, 0.3, 1) both !important;
          text-shadow: 0 0 22px rgba(255, 255, 255, 0.48) !important;
        }
      `;
    default:
      return '';
  }
}

function lyricAnimationsForUi(
  uiMode: AppUiMode,
  revealEffect: LyricRevealEffect | 'off' = 'fluid',
  accent = '#fa243c',
  focusCurrentLine = true,
): string {
  const reduced =
    '@media (prefers-reduced-motion: reduce) { .lyrics-container, .lyrics-line, .lyrics-line.active, .lyrics-line.lyrics-activest, .lyrics-line.active::after, .lyrics-line.lyrics-activest::after { animation: none !important; transition: none !important; transform: none !important; clip-path: none !important; } }';
  const baseStage = `
    @keyframes lp-stage-in {
      from { opacity: 0; transform: translate3d(0, 8px, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    .lyrics-container {
      scroll-behavior: smooth;
      animation: lp-stage-in 380ms cubic-bezier(0.16, 1, 0.3, 1) both;
    }
    .lyrics-translation-container,
    .lyrics-romanization-container {
      display: block !important;
      opacity: 0.88 !important;
      color: var(--lyplus-text-secondary, rgba(255, 255, 255, 0.78)) !important;
      font-size: 0.62em !important;
      line-height: 1.35 !important;
      margin-top: 6px !important;
      font-weight: 500 !important;
    }
  `;
  const focusOnlyCss = focusCurrentLine
    ? `
      .lyrics-container:has(.lyrics-line.active, .lyrics-line.lyrics-activest, .lyrics-gap.active) .lyrics-line:not(.active):not(.lyrics-activest):not(.lyrics-gap.active) {
        opacity: 0 !important;
        pointer-events: none !important;
        -webkit-filter: blur(4px) !important;
        filter: blur(4px) !important;
        transform: scale(0.94) !important;
      }
    `
    : '';
  const effectOverride = lyricRevealCss(revealEffect, accent) + focusOnlyCss;
  switch (uiMode) {
    case 'secondary':
      return `
        ${baseStage}
        .lyrics-line {
          transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, border-color 220ms ease, background-color 220ms ease !important;
          border-left: 4px solid transparent;
          border-radius: 8px;
          padding: 6px 12px;
        }
        .lyrics-line.active,
        .lyrics-line.lyrics-activest {
          transform: translate3d(8px, -2px, 0) scale(1.03);
          border-left-color: #2563EB;
          background-color: rgba(37, 99, 235, 0.1);
          text-shadow: none !important;
        }
        ${effectOverride}
        ${reduced}
      `;
    case 'editorial':
      return `
        ${baseStage}
        .lyrics-line {
          transition: transform 460ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease, border-color 340ms ease, letter-spacing 380ms ease !important;
          border-left: 3px solid transparent;
          padding: 5px 14px;
        }
        .lyrics-line.active,
        .lyrics-line.lyrics-activest {
          transform: translate3d(10px, 0, 0) scale(1.025);
          border-left-color: #DC2626;
          letter-spacing: -0.01em;
          text-shadow: none !important;
        }
        ${effectOverride}
        ${reduced}
      `;
    case 'bento':
      return `
        ${baseStage}
        .lyrics-line {
          transition: transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 320ms ease, background-color 320ms ease, box-shadow 320ms ease !important;
          border-radius: 16px;
          padding: 7px 14px;
        }
        .lyrics-line.active,
        .lyrics-line.lyrics-activest {
          transform: scale(1.03) translate3d(0, -2px, 0);
          background-color: rgba(0, 102, 204, 0.12);
          box-shadow: 0 4px 16px rgba(0, 102, 204, 0.12);
          text-shadow: none !important;
        }
        ${effectOverride}
        ${reduced}
      `;
    case 'retro':
      return `
        ${baseStage}
        .lyrics-line {
          transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease, background 240ms ease, box-shadow 240ms ease !important;
          border-radius: 10px;
          padding: 6px 12px;
        }
        .lyrics-line.active,
        .lyrics-line.lyrics-activest {
          transform: scale(1.02) translate3d(3px, 0, 0);
          background: linear-gradient(180deg, rgba(91, 176, 255, 0.28), rgba(20, 110, 245, 0.16));
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45), 0 2px 8px rgba(20, 110, 245, 0.15);
          text-shadow: none !important;
        }
        ${effectOverride}
        ${reduced}
      `;
    case 'anime':
      return `
        ${baseStage}
        .lyrics-line {
          transition: transform 400ms cubic-bezier(0.16, 1, 0.3, 1), opacity 340ms ease, text-shadow 340ms ease, border-color 320ms ease !important;
          border-left: 3px solid transparent;
          padding: 5px 12px;
        }
        .lyrics-line.active,
        .lyrics-line.lyrics-activest {
          transform: translate3d(10px, -2px, 0) scale(1.045);
          border-left-color: #FF3E8A;
          text-shadow: 0 0 20px rgba(255, 62, 138, 0.7), 0 0 42px rgba(0, 210, 255, 0.4) !important;
        }
        ${effectOverride}
        ${reduced}
      `;
    default:
      return `
        ${baseStage}
        .lyrics-line {
          transition: transform 460ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease, text-shadow 400ms ease !important;
        }
        .lyrics-line.active,
        .lyrics-line.lyrics-activest {
          transform: scale(1.038) translate3d(0, 0, 0);
          text-shadow: 0 0 24px rgba(255, 255, 255, 0.55), 0 0 48px color-mix(in srgb, ${accent} 32%, transparent) !important;
        }
        ${effectOverride}
        ${reduced}
      `;
  }
}

function readLyricColors(uiMode: AppUiMode): { highlight: string; base: string; muted: string; accent: string } {
  if (typeof document === 'undefined') {
    return { highlight: '#ffffff', base: 'rgba(255,255,255,0.92)', muted: 'rgba(255,255,255,0.45)', accent: '#fa243c' };
  }
  const styles = getComputedStyle(document.documentElement);
  const keyAccent = styles.getPropertyValue('--keyColor').trim() || '#fa243c';
  const themeAccent =
    uiMode === 'secondary'
      ? '#2563EB'
      : uiMode === 'editorial'
        ? '#DC2626'
        : uiMode === 'bento'
          ? '#0066CC'
          : uiMode === 'retro'
            ? '#146EF5'
            : uiMode === 'anime'
              ? '#FF3E8A'
              : keyAccent;
  if (uiMode === 'primary') {
    return { highlight: '#ffffff', base: 'rgba(255,255,255,0.92)', muted: 'rgba(255,255,255,0.45)', accent: themeAccent };
  }
  const ink = styles.getPropertyValue('--systemPrimary').trim() || '#ffffff';
  const muted = styles.getPropertyValue('--systemSecondary').trim() || 'rgba(255,255,255,0.55)';
  return {
    highlight: uiMode === 'editorial' || uiMode === 'bento' || uiMode === 'retro' || uiMode === 'anime' ? themeAccent : ink,
    base: ink,
    muted,
    accent: themeAccent,
  };
}

let lyricFont: Promise<void> | null = null;
let lyricFontLoaded = false;

/**
 * Both weights, fetched once. am-lyrics measures its lines for the scroll and
 * the wipe, so it's only built once the face is in: built earlier, it laid
 * out in the fallback and then jumped when the font arrived. A slow network
 * gives up after 1.5 s and lets the fallback show.
 */
function loadLyricFont(): Promise<void> {
  lyricFont ??= Promise.race([
    Promise.all([document.fonts.load(`700 28px ${LYRIC_FONT}`), document.fonts.load(`400 28px ${LYRIC_FONT}`)]),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ])
    .catch(() => undefined)
    .then(() => {
      lyricFontLoaded = true;
    });
  return lyricFont;
}

function useLyricFont(): boolean {
  const [ready, setReady] = useState(lyricFontLoaded);
  useEffect(() => {
    if (!ready) void loadLyricFont().then(() => setReady(true));
  }, [ready]);
  return ready;
}

/**
 * am-lyrics fades the four lines either side of the current one (0.7, 0.58,
 * 0.46) and leaves every line past them at its base 0.8, so the fifth line on
 * came back brighter. Those stay at the farthest step. Gaps keep their own
 * opacity, and the library's !important rules (scrolling by hand, unsynced
 * lyrics) still win.
 */
const FAR_LINES =
  '.lyrics-line:not(.active):not(.pre-active):not(.lyrics-activest):not(.post-active-line):not(.next-active-line)' +
  ':not(.prev-2):not(.prev-3):not(.next-2):not(.next-3):not(.lyrics-gap) { opacity: 0.46; }';

const HIDE_HEADER = `
  /* Made by Rohan JM aka TheRedDragon */
  .lyrics-header {
    display: none !important;
  }
`;

/**
 * Apple Music-inspired fluid line transitions: active line gently scales with
 * a soft luminous radiosity aura, inactive lines step cleanly in opacity without
 * muddy blur, syllable highlights illuminate smoothly, and hover provides tactile feedback.
 */
const LYRIC_ANIMATIONS = `
  @keyframes isopod-line-reveal {
    0% {
      opacity: 0.62;
      transform: scale(0.985) translate3d(0, 7px, 0);
      filter: blur(1.5px);
    }
    100% {
      opacity: 1;
      transform: scale(1.032) translate3d(0, 0, 0);
      filter: blur(0px);
    }
  }

  @keyframes isopod-subline-reveal {
    0% {
      opacity: 0;
      transform: translate3d(0, 5px, 0);
    }
    100% {
      opacity: 0.82;
      transform: translate3d(0, 0, 0);
    }
  }

  .lyrics-line {
    transform-origin: left center;
    transition:
      transform 0.46s cubic-bezier(0.16, 1, 0.3, 1),
      opacity 0.4s cubic-bezier(0.16, 1, 0.3, 1),
      filter 0.36s cubic-bezier(0.16, 1, 0.3, 1),
      text-shadow 0.4s cubic-bezier(0.16, 1, 0.3, 1) !important;
    will-change: transform, opacity;
    cursor: pointer;
    border-radius: 10px;
    padding: 4px 8px;
    margin: -4px -8px;
  }

  /* Active Lyric Line: Base focus state (no !important on opacity/filter so @keyframes can animate freely) */
  .lyrics-line.active,
  .lyrics-line.lyrics-activest {
    transform: scale(1.032) translate3d(0, 0, 0);
    opacity: 1;
    filter: blur(0px);
  }

  /* Staggered soft reveal for translation / romanization lines */
  .lyrics-line.active .lyrics-translation,
  .lyrics-line.active .lyrics-romanization,
  .lyrics-line.active .lyrics-translation-container,
  .lyrics-line.active .lyrics-romanization-container,
  .lyrics-line.lyrics-activest .lyrics-translation,
  .lyrics-line.lyrics-activest .lyrics-romanization,
  .lyrics-line.lyrics-activest .lyrics-translation-container,
  .lyrics-line.lyrics-activest .lyrics-romanization-container {
    animation: isopod-subline-reveal 0.38s cubic-bezier(0.16, 1, 0.3, 1) 70ms both;
  }

  /* Immediate neighboring lines: gentle depth & motion cues */
  .lyrics-line.pre-active {
    transform: scale(0.98) translate3d(0, -2px, 0);
    opacity: 0.56 !important;
    filter: none !important;
  }

  .lyrics-line.post-active-line,
  .lyrics-line.next-active-line {
    transform: scale(0.985) translate3d(0, 2px, 0);
    opacity: 0.62 !important;
    filter: none !important;
  }

  /* Farther lines: clean opacity step, no muddy blur */
  .lyrics-line:not(.active):not(.pre-active):not(.lyrics-activest):not(.post-active-line):not(.next-active-line):not(.lyrics-gap) {
    transform: scale(0.965) translate3d(0, 0, 0);
    opacity: 0.34 !important;
    filter: none !important;
  }

  /* Tactile interactive hover: gentle brightening without twitching */
  .lyrics-line:not(.active):hover {
    opacity: 0.85 !important;
    background: rgba(255, 255, 255, 0.05);
  }

  /* Active press feedback on click to seek */
  .lyrics-line:active {
    transform: scale(0.985) translate3d(0, 0, 0) !important;
    transition-duration: 0.1s !important;
  }

  /* Instrumental gap dancing dots: soft gentle pulse */
  .lyrics-gap.active {
    animation: isopod-gap-pulse 1.6s ease-in-out infinite !important;
  }
  @keyframes isopod-gap-pulse {
    0%, 100% {
      opacity: 0.7;
      transform: scale(1);
    }
    50% {
      opacity: 1;
      transform: scale(1.08);
      filter: drop-shadow(0 0 8px rgba(255, 255, 255, 0.5));
    }
  }

  /* Word/syllable reveal: smooth lift + clean glow without boxy edges */
  .lyrics-line .lyplus-word,
  .lyrics-line .lyrics-word,
  .lyrics-line .lyrics-syllable {
    display: inline-block;
    transition:
      transform 0.28s cubic-bezier(0.22, 1, 0.36, 1),
      opacity 0.24s ease,
      text-shadow 0.28s ease !important;
  }

  .lyrics-line.active .lyplus-word.active,
  .lyrics-line.active .lyrics-word.active,
  .lyrics-line.active .lyrics-syllable.active,
  .lyrics-line.lyrics-activest .lyplus-word.active,
  .lyrics-line.lyrics-activest .lyrics-word.active,
  .lyrics-line.lyrics-activest .lyrics-syllable.active {
    transform: translate3d(0, -1.5px, 0);
    text-shadow: 0 0 14px rgba(255, 255, 255, 0.75);
  }

  @media (prefers-reduced-motion: reduce) {
    .lyrics-line,
    .lyrics-line .lyplus-word,
    .lyrics-line .lyrics-word,
    .lyrics-line .lyrics-syllable {
      transition: opacity 0.2s ease !important;
      transform: none !important;
      animation: none !important;
      filter: none !important;
    }
    .lyrics-line.active,
    .lyrics-line.lyrics-activest,
    .lyrics-line.active .lyrics-translation,
    .lyrics-line.active .lyrics-romanization,
    .lyrics-gap.active {
      animation: none !important;
    }
  }
`;

/**
 * The full-screen player's sizing (report §7): its line size, set on the host
 * by breakpoint, replaces all three of am-lyrics' container tiers, and the
 * current line sits a third of the way down. Scoped to `data-full`, so the
 * side panel keeps the library's own sizes.
 */
const FULL_SIZE =
  ':host([data-full]) .lyrics-container { --lyplus-font-size-base: var(--isopod-lyric-size, 34px);' +
  ' --am-lyrics-line-height: 1.2; --am-lyrics-line-spacing: calc(var(--isopod-lyric-size, 34px) * 0.7);' +
  ' --lyrics-scroll-padding-top: 30%; --am-lyrics-inline-padding: 0px; }';

/**
 * am-lyrics, exactly as it is, fed our TTML and a steered clock (prompt §10.2).
 * The clock reads the media time each frame, stamps the reading with when it
 * was taken, and is told about every seek and track change: the "lyric clock
 * dates readings by sample time" lesson. No React state per frame: the time is
 * written straight onto the element.
 */
function LyricsView({ ttml, full }: { ttml: string; full: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const element = useRef<AmLyricsElement | null>(null);
  const themeSheetRef = useRef<CSSStyleSheet | null>(null);
  const deck = usePlayer((s) => s.deck);
  const mixing = usePlayer((s) => s.mixing);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId);
  const autoTranslate = useLyricsSettings((s) => s.autoTranslate);
  const translateLang = useLyricsSettings((s) => s.translateLang);
  const syncOffsetMs = useLyricsSettings((s) => s.syncOffsetMs);
  const perSongOffsets = useLyricsSettings((s) => s.perSongOffsets);
  const effectiveOffsetMs = (videoId && perSongOffsets[videoId] !== undefined) ? perSongOffsets[videoId]! : syncOffsetMs;
  const revealAnimationsEnabled = useLyricsSettings((s) => s.revealAnimationsEnabled);
  const revealEffect = useLyricsSettings((s) => s.revealEffect);
  const focusCurrentLine = useLyricsSettings((s) => s.focusCurrentLine);
  const uiMode = useUi((s) => s.uiMode);
  const brutalPalette = useUi((s) => s.brutalPalette);
  const customBrutalPrimary = useUi((s) => s.customBrutalPrimary);
  const customBrutalSecondary = useUi((s) => s.customBrutalSecondary);
  const { scheme, preset, amoled } = useThemeSettings();
  const [displayTtml, setDisplayTtml] = useState(ttml);

  useEffect(() => {
    setDisplayTtml(ttml);
    if (!autoTranslate) return;
    const abort = new AbortController();
    void translateTtml(ttml, translateLang, abort.signal)
      .then((next) => {
        if (!abort.signal.aborted) setDisplayTtml(next);
      })
      .catch(() => {
        // Keep original lyrics visible when translation fails or aborts.
      });
    return () => abort.abort();
  }, [ttml, autoTranslate, translateLang]);

  // Created by hand, with its TTML set before it's attached: am-lyrics starts
  // loading the moment it connects, and through React the properties arrive
  // a beat later, so its first load went to its own providers with no title
  // and finished after ours, wiping it.
  useEffect(() => {
    const el = document.createElement('am-lyrics') as AmLyricsElement;
    el.noAutoAlternates = autoTranslate;
    el.showTranslation = autoTranslate;
    el.ttml = displayTtml;
    el.interpolate = true;
    el.autoScroll = true;
    const colors = readLyricColors(uiMode);
    el.highlightColor = colors.highlight;
    el.fontFamily = lyricFontForUi(uiMode);
    el.className = 'block min-h-0 flex-1 overflow-hidden';
    el.style.setProperty('--am-lyrics-highlight-color', colors.highlight);
    el.style.setProperty('--lyplus-text-primary', colors.base);
    el.style.setProperty('--lyplus-text-secondary', colors.muted);
    el.toggleAttribute('data-full', full);
    const onLineClick = (event: Event) => {
      const timestamp = (event as CustomEvent<{ timestamp: number }>).detail?.timestamp;
      if (typeof timestamp === 'number') usePlayer.getState().seek(timestamp / 1000);
    };
    el.addEventListener('line-click', onLineClick);
    host.current?.append(el);
    element.current = el;
    const unmounted = new AbortController();
    void Promise.resolve(el.updateComplete).then(() => {
      const root = el.shadowRoot;
      if (!root) return;
      const baseCss = HIDE_FOOTER + HIDE_HEADER + FAR_LINES + FULL_SIZE + LYRIC_ANIMATIONS;
      const themeCss = lyricAnimationsForUi(
        uiMode,
        revealAnimationsEnabled ? revealEffect : 'off',
        colors.accent,
        focusCurrentLine,
      );
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(baseCss);
        const themeSheet = new CSSStyleSheet();
        themeSheet.replaceSync(themeCss);
        themeSheetRef.current = themeSheet;
        root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet, themeSheet];
      } catch {
        const baseStyle = document.createElement('style');
        baseStyle.textContent = baseCss;
        const themeStyle = document.createElement('style');
        themeStyle.setAttribute('data-isopod-theme-lyrics', '');
        themeStyle.textContent = themeCss;
        root.append(baseStyle, themeStyle);
      }
    });
    return () => {
      unmounted.abort();
      el.removeEventListener('line-click', onLineClick);
      el.remove();
      element.current = null;
    };
    // Mounted once; a new provider's TTML is handed over below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync lyric font, contrast colors, and reveal effect whenever UI style, palette, theme, or reveal setting changes.
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    const colors = readLyricColors(uiMode);
    el.fontFamily = lyricFontForUi(uiMode);
    el.highlightColor = colors.highlight;
    el.style.setProperty('--am-lyrics-highlight-color', colors.highlight);
    el.style.setProperty('--lyplus-text-primary', colors.base);
    el.style.setProperty('--lyplus-text-secondary', colors.muted);
    const themeCss = lyricAnimationsForUi(
      uiMode,
      revealAnimationsEnabled ? revealEffect : 'off',
      colors.accent,
      focusCurrentLine,
    );
    if (themeSheetRef.current) {
      themeSheetRef.current.replaceSync(themeCss);
    } else {
      const fallbackStyle = el.shadowRoot?.querySelector('style[data-isopod-theme-lyrics]');
      if (fallbackStyle) fallbackStyle.textContent = themeCss;
    }
  }, [uiMode, brutalPalette, customBrutalPrimary, customBrutalSecondary, scheme, preset, amoled, revealAnimationsEnabled, revealEffect, focusCurrentLine]);

  useEffect(() => {
    const el = element.current;
    if (!el) return;
    el.noAutoAlternates = autoTranslate && translateLang === 'hinglish';
    el.showTranslation = autoTranslate;
    if (el.ttml !== displayTtml) {
      el.ttml = displayTtml;
      el.fetchLyrics?.();
    }
    el.requestUpdate?.();
  }, [displayTtml, autoTranslate, translateLang]);

  useEffect(() => {
    const audio = getAudio();
    const el = element.current;
    if (!audio || !el) return;
    if (mixing) {
      // A loop mix plays the song from a deck while its element sits paused:
      // follow the mix's playhead, which loops and moves at the ramped tempo.
      // A loop's wrap (or the handover) is a jump on purpose, not drift to steer out.
      const start = getPlayhead()?.sec ?? audio.currentTime;
      const clock = new LyricClock(start * 1000);
      let discontinuity = 0;
      let last = start;
      let frame = 0;
      const tick = () => {
        const now = performance.now();
        const sec = getPlayhead()?.sec ?? last;
        if (sec < last - 0.15 || sec > last + 1) discontinuity++;
        last = sec;
        const rawMs = clock.frame(now, Math.trunc(sec * 1000), now, discontinuity);
        el.currentTime = Math.max(0, rawMs + effectiveOffsetMs);
        frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(frame);
    }
    const clock = new LyricClock(audio.currentTime * 1000);
    let discontinuity = 0;
    let frame = 0;
    const tick = () => {
      const now = performance.now();
      // The reading and its stamp are taken together.
      const rawMs = clock.frame(now, Math.trunc(audio.currentTime * 1000), now, discontinuity);
      el.currentTime = Math.max(0, rawMs + effectiveOffsetMs);
      frame = requestAnimationFrame(tick);
    };
    const hold = () => {
      cancelAnimationFrame(frame);
      const ms = audio.currentTime * 1000;
      clock.hold(ms, performance.now());
      el.currentTime = Math.max(0, ms + effectiveOffsetMs);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      clock.restart();
      frame = requestAnimationFrame(tick);
    };
    const onSeeking = () => {
      discontinuity++;
      if (audio.paused) hold();
    };
    const onPlaying = () => {
      discontinuity++;
      resume();
    };
    const onVisibility = () => {
      if (!document.hidden && !audio.paused) {
        discontinuity++;
        resume();
      }
    };
    audio.addEventListener('seeking', onSeeking);
    audio.addEventListener('seeked', onSeeking);
    audio.addEventListener('pause', hold);
    audio.addEventListener('waiting', hold);
    audio.addEventListener('play', resume);
    audio.addEventListener('playing', onPlaying);
    document.addEventListener('visibilitychange', onVisibility);
    if (audio.paused) hold();
    else resume();
    return () => {
      cancelAnimationFrame(frame);
      audio.removeEventListener('seeking', onSeeking);
      audio.removeEventListener('seeked', onSeeking);
      audio.removeEventListener('pause', hold);
      audio.removeEventListener('waiting', hold);
      audio.removeEventListener('play', resume);
      audio.removeEventListener('playing', onPlaying);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [deck, videoId, ttml, mixing, effectiveOffsetMs]);

  const setAutoTranslate = useLyricsSettings((s) => s.setAutoTranslate);
  const setTranslateLang = useLyricsSettings((s) => s.setTranslateLang);
  const [romanizedOn, setRomanizedOn] = useState(false);
  const [downloadFmt, setDownloadFmt] = useState('auto');

  // Fixed non-overlapping toolbar sits above the masked lyrics scroller so lines never collide with controls.
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        className={`flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5 pb-2 ${
          full ? 'px-1' : 'px-3.5 pt-1 sm:px-4'
        }`}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            title="Toggle Romanization"
            aria-label="Toggle romanization"
            aria-pressed={romanizedOn}
            onClick={() => {
              const el = element.current;
              if (!el?.toggleRomanization) return;
              el.toggleRomanization();
              setRomanizedOn(Boolean(el.showRomanization));
            }}
            className={`grid size-8 place-items-center rounded-[8px] transition-colors cursor-pointer ${
              romanizedOn ? 'bg-key-bg text-white' : 'text-secondary hover:bg-quinary hover:text-primary'
            }`}
          >
            <Speech size={16} aria-hidden />
          </button>
          <button
            type="button"
            title={autoTranslate ? `Translation on (${translateLang === 'hinglish' ? 'Hinglish' : 'English'})` : 'Turn on lyrics translation'}
            aria-label="Toggle translation"
            aria-pressed={autoTranslate}
            onClick={() => setAutoTranslate(!autoTranslate)}
            className={`inline-flex h-8 items-center gap-1 rounded-[8px] px-2 transition-colors cursor-pointer ${
              autoTranslate ? 'bg-key-bg text-white' : 'text-secondary hover:bg-quinary hover:text-primary'
            }`}
          >
            <Languages size={16} aria-hidden />
            <span className="text-[11px] font-semibold">
              {translateLang === 'hinglish' ? 'Hinglish' : 'EN'}
            </span>
          </button>
          {autoTranslate && (
            <select
              aria-label="Translation language"
              value={translateLang}
              onChange={(e) => setTranslateLang(e.target.value)}
              className="h-8 rounded-[8px] border border-white/15 bg-quinary/70 px-2 text-[11px] font-medium text-primary outline-none hover:bg-quinary cursor-pointer"
            >
              <option value="en">English</option>
              <option value="hinglish">Hinglish</option>
            </select>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <select
            aria-label="Lyrics download format"
            value={downloadFmt}
            onChange={(e) => {
              setDownloadFmt(e.target.value);
              if (element.current) element.current.downloadFormat = e.target.value;
            }}
            className="h-8 rounded-[8px] border border-white/15 bg-quinary/70 px-2.5 type-callout text-primary outline-none hover:bg-quinary cursor-pointer"
          >
            <option value="auto">Auto</option>
            <option value="lrc">LRC</option>
            <option value="ttml">TTML</option>
            <option value="plain">Plain</option>
          </select>
          <button
            type="button"
            title="Download Lyrics"
            aria-label="Download lyrics"
            onClick={() => element.current?.downloadLyrics?.()}
            className="grid size-8 place-items-center rounded-[8px] text-secondary hover:bg-quinary hover:text-primary transition-colors cursor-pointer"
          >
            <Download size={16} aria-hidden />
          </button>
        </div>
      </div>
      <div
        ref={host}
        className={
          full
            ? 'flex min-h-0 flex-1 animate-[fade-in_360ms_ease-out] [mask-image:linear-gradient(180deg,transparent_0px,#000_28px,#000_55%,transparent)]'
            : 'flex min-h-0 flex-1 animate-[fade-in_360ms_ease-out] [mask-image:linear-gradient(180deg,transparent_0px,#000_20px,#000_92%,transparent)]'
        }
      />
    </div>
  );
}

function useUngranted(): string[] {
  return useSyncExternalStore(onUngrantedChange, () => [...ungrantedOrigins].join(','), () => '')
    .split(',')
    .filter(Boolean);
}

const NO_STATES: Partial<Record<LyricsSourceId, SourceState>> = {};

/** The provider picker: which provider these lyrics are from, and the others' answers for this track. */
function ProviderPicker({ current, full }: { current: LyricsSourceId | null; full: boolean }) {
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? '');
  const states = useLyricsUi((s) => s.states[videoId]) ?? NO_STATES;
  const picked = useLyricsUi((s) => s.picked[videoId]);
  const pick = useLyricsUi((s) => s.pick);
  const autoTranslate = useLyricsSettings((s) => s.autoTranslate);
  const translateLang = useLyricsSettings((s) => s.translateLang);
  const setAutoTranslate = useLyricsSettings((s) => s.setAutoTranslate);
  const syncOffsetMs = useLyricsSettings((s) => s.syncOffsetMs);
  const perSongOffsets = useLyricsSettings((s) => s.perSongOffsets);
  const setSongSyncOffset = useLyricsSettings((s) => s.setSongSyncOffset);
  const nowPlaying = usePlayer((s) => s.nowPlaying);
  const lyricsQuery = useLyrics();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [settings, setSettings] = useState(false);
  const [sharingCard, setSharingCard] = useState(false);
  const close = useCallback(() => setAnchor(null), []);
  const label = current ? sourceById(current)?.label : 'Lyrics';
  const activeOffset = (videoId && perSongOffsets[videoId] !== undefined) ? perSongOffsets[videoId]! : syncOffsetMs;

  const handleShareCard = async () => {
    if (!nowPlaying || !lyricsQuery.data?.ttml || sharingCard) return;
    setSharingCard(true);
    try {
      const lines = parseTtml(lyricsQuery.data.ttml);
      const posMs = (getPlayhead()?.sec ?? getAudio()?.currentTime ?? 0) * 1000 + activeOffset;
      let activeIdx = 0;
      for (let i = 0; i < lines.length; i++) {
        if (lines[i]!.timeMs <= posMs) activeIdx = i;
        else break;
      }
      const lineText = lines[activeIdx]?.text || lines[0]?.text || nowPlaying.title;
      let translationText: string | null = null;
      if (autoTranslate && lineText) {
        const [tr] = await translateTexts([lineText], translateLang).catch(() => [null]);
        if (tr && tr.toLowerCase() !== lineText.toLowerCase()) translationText = tr;
      }
      await shareOrDownloadLyricCard({
        title: nowPlaying.title,
        artist: nowPlaying.artist,
        artworkUrl: nowPlaying.artworkUrl,
        lineText,
        translationText,
      });
    } finally {
      setSharingCard(false);
    }
  };

  return (
    // In full screen the picker sits quietly above the lines, shown on hover.
    <div
      className={
        full
          ? 'mx-auto mb-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 rounded-full border border-white/10 bg-black/35 px-3 py-1 backdrop-blur-md opacity-0 transition-opacity duration-200 group-hover/panel:opacity-100 focus-within:opacity-100'
          : 'flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3.5 pt-3.5 pb-1.5 pr-12 sm:px-4 sm:pt-4 sm:pr-13'
      }
    >
      <button
        className="inline-flex min-w-0 max-w-[130px] items-center gap-1 rounded-[8px] px-2 py-1 type-callout-emphasized text-secondary hover:bg-quinary"
        aria-haspopup="menu"
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <span className="truncate">{label}</span>
        <ChevronDown size={14} className="shrink-0" />
      </button>
      <div className="flex shrink-0 items-center gap-1">
        {videoId && (
          <div className="inline-flex h-7 items-center rounded-[8px] bg-quinary/70 px-1 text-[11px] font-medium text-secondary">
            <button
              type="button"
              className="grid size-5 place-items-center rounded hover:bg-quaternary hover:text-primary"
              title="Delay lyrics (-100ms for this song)"
              aria-label="Delay lyrics 100ms"
              onClick={() => setSongSyncOffset(videoId, activeOffset - 100)}
            >
              <Minus size={11} />
            </button>
            <button
              type="button"
              className="min-w-[38px] px-1 text-center tabular-nums hover:text-primary"
              title="Per-song lyric offset (click to reset)"
              onClick={() => setSongSyncOffset(videoId, null)}
            >
              {activeOffset >= 0 ? `+${activeOffset}` : activeOffset}ms
            </button>
            <button
              type="button"
              className="grid size-5 place-items-center rounded hover:bg-quaternary hover:text-primary"
              title="Advance lyrics (+100ms for this song)"
              aria-label="Advance lyrics 100ms"
              onClick={() => setSongSyncOffset(videoId, activeOffset + 100)}
            >
              <Plus size={11} />
            </button>
          </div>
        )}
        {lyricsQuery.data?.ttml && (
          <button
            type="button"
            disabled={sharingCard}
            className="grid size-7 place-items-center rounded-[8px] text-secondary hover:bg-quinary hover:text-primary disabled:opacity-40"
            aria-label="Share lyric card"
            title="Share / Download Lyric Quote Card (PNG)"
            onClick={() => void handleShareCard()}
          >
            <Share2 size={14} />
          </button>
        )}
        <button
          className="grid size-7 place-items-center rounded-[8px] text-secondary hover:bg-quinary"
          aria-label="Lyric settings"
          onClick={() => setSettings(true)}
        >
          <Settings2 size={16} />
        </button>
      </div>
      {anchor && (
        <Menu anchor={anchor} placement="below-end" onClose={close} label="Lyrics provider">
          <MenuItem checked={!picked} onSelect={() => (close(), pick(videoId, null))}>
            Best available
          </MenuItem>
          <MenuSeparator />
          <MenuHeader>Providers</MenuHeader>
          {enabledSources().map((id) => {
            const state = states[id];
            return (
              <MenuItem
                key={id}
                checked={picked === id}
                trailing={
                  state === 'pending' ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : state === 'found' ? (
                    <Check size={13} />
                  ) : state === 'missing' ? (
                    <Minus size={13} />
                  ) : undefined
                }
                onSelect={() => (close(), pick(videoId, id))}
              >
                {sourceById(id)?.label}
              </MenuItem>
            );
          })}
          <MenuSeparator />
          <MenuItem onSelect={() => (close(), setSettings(true))}>Lyric Settings…</MenuItem>
        </Menu>
      )}
      {settings && <LyricsSettings onClose={() => setSettings(false)} />}
    </div>
  );
}

function PermissionNotice({ origins }: { origins: string[] }) {
  const names = origins.map((o) => new URL(o).host.replace(/^www\./, ''));
  return (
    <div className="mx-4 my-1.5 flex items-center gap-2.5 rounded-[10px] bg-quinary px-2.5 py-2 type-callout text-secondary">
      <span>
        {names.slice(0, 2).join(', ')}
        {names.length > 2 ? ` and ${names.length - 2} more` : ''} need the extension’s permission.
      </span>
      <button
        className="flex-none type-callout-emphasized text-key"
        // The notice stays until the extension confirms the grant (checked when this tab comes back).
        onClick={() => void getBridge()?.call('lyrics.requestPermissions', { origins })}
      >
        Allow
      </button>
    </div>
  );
}

/**
 * The track's Spotify Canvas behind the lyrics, dimmed so they stay legible.
 * Muted and looping, it fades in once it can play and pauses with the music.
 *
 * The blur runs on a quarter-size video that is then scaled up 4×: a 3px blur
 * there reads as about 12px on screen for a sixteenth of the pixels, which is
 * what keeps a blurred, playing video cheap. The 5% overscan on each side
 * keeps the soft edges out of view.
 */
function CanvasBackdrop({ url }: { url: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const playing = usePlayer((s) => s.status === 'playing' || s.status === 'buffering');
  useEffect(() => setReady(false), [url]);
  useEffect(() => {
    const el = video.current;
    if (!el || !ready) return;
    if (playing) void el.play().catch(() => undefined);
    else el.pause();
  }, [playing, ready]);
  return (
    <video
      ref={video}
      key={url}
      className="absolute top-[-5%] left-[-5%] -z-1 size-[27.5%] origin-[0_0] scale-400 object-cover opacity-0 blur-[3px] transition-opacity duration-600 [mask-image:linear-gradient(to_bottom,rgb(0_0_0/1),rgb(0_0_0/0.85))] data-ready:opacity-85"
      data-ready={ready || undefined}
      src={url}
      muted
      loop
      playsInline
      preload="auto"
      aria-hidden="true"
      onCanPlay={() => setReady(true)}
      onError={() => setReady(false)}
    />
  );
}

const panel = 'group/panel relative isolate flex min-h-0 flex-1 flex-col overflow-hidden';
// The full-screen player's column (report §7): lines 26px, then 30px from 980px, 36px from 1320px and 42px from 1680px.
const fullSizes =
  '[--isopod-lyric-size:26px] min-[980px]:[--isopod-lyric-size:30px] min-[1320px]:[--isopod-lyric-size:36px] min-[1680px]:[--isopod-lyric-size:42px]';

/**
 * The lyrics, with their provider picker and empty states: the side panel
 * (report §7), and the right-hand column of the full-screen player, where the
 * lines are larger and the player's mesh stands in for the Canvas.
 */
export function LyricsPanel({ variant = 'panel' }: { variant?: 'panel' | 'full' }) {
  const lyrics = useLyrics();
  const hasTrack = usePlayer((s) => s.nowPlaying !== null);
  const videoId = usePlayer((s) => s.nowPlaying?.videoId ?? '');
  // A provider picked by hand that came back with nothing is named in the
  // empty state: the lyrics didn't go missing, this one provider hasn't got them.
  const picked = useLyricsUi((s) => s.picked[videoId]);
  const ungranted = useUngranted();
  const canvas = useCanvas();
  const fontReady = useLyricFont();
  const result = lyrics.data;
  const full = variant === 'full';
  const empty = full
    ? 'flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center type-title-3 text-secondary'
    : 'flex flex-1 flex-col items-center justify-center gap-2 px-6 pb-20 text-center type-[400_12px/16px] text-secondary';
  const emptyTitle = full ? 'type-title-1-emphasized text-primary' : 'type-[600_12px/16px]';

  return (
    <div className={full ? `${panel} ${fullSizes}` : panel}>
      {canvas && variant === 'panel' && <CanvasBackdrop url={canvas} />}
      <ProviderPicker current={result?.source ?? null} full={full} />
      {/* Only worth raising when nothing was found: then the hosts behind the extension might have it. */}
      {ungranted.length > 0 && !result && !lyrics.isFetching && <PermissionNotice origins={ungranted} />}
      {!hasTrack ? (
        <div className={empty}>
          <p className={emptyTitle}>No lyrics available</p>
          <p>Play a song to see its lyrics here.</p>
        </div>
      ) : (lyrics.isPending && lyrics.fetchStatus !== 'idle') || (result && !fontReady) ? (
        <div className={empty}>
          <Loader2 size={20} className="animate-spin" />
        </div>
      ) : result ? (
        <LyricsView ttml={result.ttml} full={full} />
      ) : picked ? (
        <div className={empty}>
          <p className={emptyTitle}>Not on {sourceById(picked)?.label ?? 'this provider'}</p>
          <p>This provider hasn’t got this song. Pick another, or Best available, in the list above.</p>
        </div>
      ) : (
        <div className={empty}>
          <p className={emptyTitle}>No lyrics available</p>
          <p>None of the lyric providers has this song. Try another in the list above.</p>
        </div>
      )}
    </div>
  );
}
