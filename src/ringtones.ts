import type { AlarmRingtone, Locale } from './types';

export interface RingtoneMeta {
  id: AlarmRingtone;
  bn: string;
  en: string;
}

export const RINGTONES: RingtoneMeta[] = [
  { id: 'classic', bn: 'ক্লাসিক বীপ', en: 'Classic Beep' },
  { id: 'siren', bn: 'সাইরেন পালস', en: 'Siren Pulse' },
  { id: 'radar', bn: 'ডিজিটাল রাডার', en: 'Digital Radar' },
  { id: 'chime', bn: 'শান্ত চাইম', en: 'Gentle Chime' },
  { id: 'bell', bn: 'ওয়ার্ম বেল', en: 'Warm Bell' },
  { id: 'system', bn: 'ফোনের ডিফল্ট', en: 'Phone Default' },
];

export function getRingtoneLabel(id: AlarmRingtone | undefined, locale: Locale): string {
  const found = RINGTONES.find((r) => r.id === (id ?? 'classic')) ?? RINGTONES[0];
  return locale === 'en' ? found.en : found.bn;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  peakGain = 0.16,
) {
  const t0 = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.001, t0);
  gain.gain.linearRampToValueAtTime(peakGain, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export function triggerRingtoneBurst(ctx: AudioContext, ringtone: AlarmRingtone = 'classic'): void {
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  switch (ringtone) {
    case 'siren': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.linearRampToValueAtTime(1140, t + 0.55);
      osc.frequency.linearRampToValueAtTime(660, t + 1.1);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.18);
      break;
    }
    case 'radar':
      playTone(ctx, 1568, 0.0, 0.12, 'triangle', 0.18);
      playTone(ctx, 2093, 0.18, 0.12, 'triangle', 0.16);
      playTone(ctx, 1568, 0.36, 0.12, 'triangle', 0.18);
      break;
    case 'chime':
      playTone(ctx, 523.25, 0.0, 0.5, 'sine', 0.16);
      playTone(ctx, 659.25, 0.25, 0.5, 'sine', 0.15);
      playTone(ctx, 783.99, 0.5, 0.55, 'sine', 0.15);
      playTone(ctx, 1046.5, 0.75, 0.6, 'sine', 0.14);
      break;
    case 'bell':
      playTone(ctx, 440, 0.0, 0.65, 'sine', 0.18);
      playTone(ctx, 880, 0.0, 0.45, 'sine', 0.08);
      playTone(ctx, 554.37, 0.55, 0.65, 'sine', 0.18);
      break;
    case 'system':
    case 'classic':
    default:
      playTone(ctx, 1040, 0.0, 0.14, 'square', 0.14);
      playTone(ctx, 1040, 0.22, 0.14, 'square', 0.14);
      playTone(ctx, 1040, 0.44, 0.14, 'square', 0.14);
      break;
  }
}

export function previewRingtone(ringtone: AlarmRingtone): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    triggerRingtoneBurst(ctx, ringtone);
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1600);
  } catch {
    // Ignore autoplay errors
  }
}
