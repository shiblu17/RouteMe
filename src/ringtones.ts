import type { AlarmRingtone, Locale } from './types';

export interface RingtoneMeta {
  id: AlarmRingtone;
  bn: string;
  en: string;
}

export const RINGTONES: RingtoneMeta[] = [
  { id: 'rooster', bn: 'মোরগের ডাক (ভোরের)', en: 'Rooster Crow (Morning)' },
  { id: 'ambulance', bn: 'অ্যাম্বুলেন্স সাইরেন', en: 'Ambulance Siren' },
  { id: 'police', bn: 'পুলিশ সাইরেন (ইয়েল্প)', en: 'Police Siren (Yelp)' },
  { id: 'train_horn', bn: 'ট্রেনের হর্ন (গভীর)', en: 'Train Horn (Heavy)' },
  { id: 'airhorn', bn: 'এয়ার হর্ন ব্লাস্ট (খুব জোরে)', en: 'Air Horn Blast (Loud)' },
  { id: 'emergency', bn: 'ইমারজেন্সি অ্যালার্ট (তীব্র)', en: 'Emergency Alert (Intense)' },
  { id: 'tornado', bn: 'টর্নেডো সাইরেন (গভীর)', en: 'Tornado Siren (Heavy)' },
  { id: 'klaxon', bn: 'সাবমেরিন ক্ল্যাক্সন', en: 'Submarine Klaxon' },
  { id: 'heavy_alarm', bn: 'এক্সট্রিম পাওয়ার বীপ', en: 'Extreme Power Beep' },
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

export function triggerRingtoneBurst(
  ctx: AudioContext,
  ringtone: AlarmRingtone = 'classic',
  volumeScale = 1,
): void {
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  const scale = Math.max(0.15, Math.min(1, volumeScale));
  const scaledPlay = (
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType = 'sine',
    peakGain = 0.16,
  ) => playTone(ctx, freq, startOffset, duration, type, peakGain * scale);

  switch (ringtone) {
    case 'rooster': {
      const syllables: [number, number, number, number][] = [
        [0.05, 0.17, 620, 920],
        [0.26, 0.16, 850, 740],
        [0.46, 0.22, 920, 1280],
        [0.72, 0.22, 1180, 1020],
        [0.98, 1.05, 1340, 680],
      ];
      syllables.forEach(([offset, dur, f0, f1]) => {
        const t = ctx.currentTime + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.linearRampToValueAtTime(f1, t + dur);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.03);
      });
      break;
    }
    case 'ambulance': {
      [0.0, 0.4, 0.8, 1.2].forEach((offset, idx) => {
        const f = idx % 2 === 0 ? 680 : 920;
        scaledPlay(f, offset, 0.38, 'sawtooth', 0.14);
        scaledPlay(f * 2, offset, 0.38, 'sine', 0.06);
      });
      break;
    }
    case 'police': {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(650, t);
      for (let i = 0; i < 4; i++) {
        const b = t + i * 0.45;
        osc.frequency.linearRampToValueAtTime(1600, b + 0.225);
        osc.frequency.linearRampToValueAtTime(650, b + 0.45);
      }
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.82);
      break;
    }
    case 'train_horn': {
      [155.56, 196.0, 233.08, 311.13].forEach((f) => {
        scaledPlay(f, 0.0, 1.85, 'sawtooth', 0.09);
      });
      break;
    }
    case 'airhorn': {
      const freqs = [293.66, 369.99, 440.0, 587.33];
      [0.0, 0.68].forEach((offset, idx) => {
        const dur = idx === 0 ? 0.52 : 0.65;
        freqs.forEach((f) => {
          scaledPlay(f, offset, dur, 'sawtooth', 0.085);
          scaledPlay(f * 1.01, offset, dur, 'sawtooth', 0.055);
        });
      });
      break;
    }
    case 'emergency': {
      [0.0, 0.8].forEach((offset) => {
        scaledPlay(853, offset, 0.64, 'sine', 0.16);
        scaledPlay(960, offset, 0.64, 'sine', 0.16);
        scaledPlay(1706, offset, 0.64, 'triangle', 0.07);
      });
      break;
    }
    case 'tornado': {
      const t = ctx.currentTime;
      [1, 1.5].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(340 * mult, t);
        osc.frequency.linearRampToValueAtTime(760 * mult, t + 1.15);
        osc.frequency.linearRampToValueAtTime(340 * mult, t + 2.3);
        gain.gain.setValueAtTime(idx === 0 ? 0.14 : 0.08, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 2.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 2.38);
      });
      break;
    }
    case 'klaxon': {
      [0.0, 0.9].forEach((offset) => {
        const t = ctx.currentTime + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(260, t);
        osc.frequency.linearRampToValueAtTime(780, t + 0.32);
        osc.frequency.linearRampToValueAtTime(300, t + 0.72);
        gain.gain.setValueAtTime(0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.74);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.76);
      });
      break;
    }
    case 'heavy_alarm': {
      for (let i = 0; i < 6; i++) {
        const f = i % 2 === 0 ? 1320 : 1760;
        scaledPlay(f, i * 0.2, 0.1, 'square', 0.19);
        scaledPlay(f * 0.5, i * 0.2, 0.1, 'sawtooth', 0.1);
      }
      break;
    }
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
      scaledPlay(1568, 0.0, 0.12, 'triangle', 0.18);
      scaledPlay(2093, 0.18, 0.12, 'triangle', 0.16);
      scaledPlay(1568, 0.36, 0.12, 'triangle', 0.18);
      break;
    case 'chime':
      scaledPlay(523.25, 0.0, 0.5, 'sine', 0.16);
      scaledPlay(659.25, 0.25, 0.5, 'sine', 0.15);
      scaledPlay(783.99, 0.5, 0.55, 'sine', 0.15);
      scaledPlay(1046.5, 0.75, 0.6, 'sine', 0.14);
      break;
    case 'bell':
      scaledPlay(440, 0.0, 0.65, 'sine', 0.18);
      scaledPlay(880, 0.0, 0.45, 'sine', 0.08);
      scaledPlay(554.37, 0.55, 0.65, 'sine', 0.18);
      break;
    case 'system':
    case 'classic':
    default:
      scaledPlay(1040, 0.0, 0.14, 'square', 0.14);
      scaledPlay(1040, 0.22, 0.14, 'square', 0.14);
      scaledPlay(1040, 0.44, 0.14, 'square', 0.14);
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
    }, ringtone === 'tornado' || ringtone === 'rooster' ? 2500 : 2050);
  } catch {
    // Ignore autoplay errors
  }
}
