import {
  BellOff,
  Lock,
  PhoneCall,
  Play,
  RotateCcw,
  ShieldAlert,
  StickyNote,
  Timer,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { pickText } from '../i18n';
import {
  getNativeDndStatus,
  isNativeAlarmSupported,
  requestNativeDndPermission,
  setNativeFocusMode,
} from '../nativeAlarm';
import type { Locale } from '../types';

const LOCK_END_KEY = 'routeme.focus.lockEndAt';
const LOCK_DUR_KEY = 'routeme.focus.lockDurationSec';

interface FocusAndNotesProps {
  locale: Locale;
  scratchpad: string;
  todayFocusMinutes: number;
  focusDailyGoalMin: number;
  onChangeScratchpad: (value: string) => void;
  onCompleteSession: (minutes: number, distractions: number) => void;
}

const PRESETS = [
  { id: 'focus', bn: '২৫ মি. ফোকাস', en: '25m Focus', seconds: 25 * 60 },
  { id: 'sprint', bn: '১৫ মি. স্প্রিন্ট', en: '15m Sprint', seconds: 15 * 60 },
  { id: 'deep', bn: '৪৫ মি. ডিপ', en: '45m Deep', seconds: 45 * 60 },
  { id: 'break', bn: '৫ মি. বিরতি', en: '5m Break', seconds: 5 * 60 },
];

function readSavedLock(): { endAt: number; durationSec: number } | null {
  try {
    const endAt = Number(localStorage.getItem(LOCK_END_KEY) || '0');
    const durationSec = Number(localStorage.getItem(LOCK_DUR_KEY) || '0');
    if (endAt > Date.now() && durationSec > 0) {
      return { endAt, durationSec };
    }
    localStorage.removeItem(LOCK_END_KEY);
    localStorage.removeItem(LOCK_DUR_KEY);
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveLock(endAt: number | null, durationSec = 0): void {
  try {
    if (endAt && durationSec > 0) {
      localStorage.setItem(LOCK_END_KEY, String(endAt));
      localStorage.setItem(LOCK_DUR_KEY, String(durationSec));
    } else {
      localStorage.removeItem(LOCK_END_KEY);
      localStorage.removeItem(LOCK_DUR_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function FocusAndNotes({
  locale,
  scratchpad,
  todayFocusMinutes,
  focusDailyGoalMin,
  onChangeScratchpad,
  onCompleteSession,
}: FocusAndNotesProps) {
  const isNative = isNativeAlarmSupported();

  const [initialLock] = useState(readSavedLock);
  const [durationSeconds, setDurationSeconds] = useState(
    initialLock ? initialLock.durationSec : 25 * 60,
  );
  const [lockEndAt, setLockEndAt] = useState<number | null>(initialLock ? initialLock.endAt : null);
  const [secondsLeft, setSecondsLeft] = useState(() =>
    initialLock ? Math.max(0, Math.ceil((initialLock.endAt - Date.now()) / 1000)) : 25 * 60,
  );
  const [isRunning, setIsRunning] = useState(Boolean(initialLock));

  // Hard Focus Lock options
  const [autoDnd, setAutoDnd] = useState(true);
  const [pinScreen, setPinScreen] = useState(true);
  const [dndGranted, setDndGranted] = useState(false);
  const [distractions, setDistractions] = useState(0);

  useEffect(() => {
    if (!isNative) return;
    const refresh = () => {
      getNativeDndStatus().then((st) => setDndGranted(st.granted));
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [isNative]);

  // Exact wall-clock countdown tick (survives app switch / screen off)
  useEffect(() => {
    if (!isRunning || !lockEndAt) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((lockEndAt - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) {
        saveLock(null);
        setLockEndAt(null);
        setIsRunning(false);
        if (durationSeconds >= 10 * 60) {
          onCompleteSession(Math.round(durationSeconds / 60), distractions);
        }
      }
    };
    tick();
    const interval = window.setInterval(tick, 500);
    return () => window.clearInterval(interval);
  }, [isRunning, lockEndAt, durationSeconds, distractions, onCompleteSession]);

  // Sync native Hard Lock: Back block + Immersive Fullscreen + Screen Pinning + DND (Calls Allowed)
  useEffect(() => {
    if (!isNative) return;
    setNativeFocusMode(isRunning, autoDnd && dndGranted, pinScreen);
    return () => {
      if (!readSavedLock()) {
        setNativeFocusMode(false, false, false);
      }
    };
  }, [isNative, isRunning, autoDnd, dndGranted, pinScreen]);

  // Track if user tried leaving the app during focus
  useEffect(() => {
    if (!isRunning) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setDistractions((c) => c + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isRunning]);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  const progress = durationSeconds === 0 ? 0 : (durationSeconds - secondsLeft) / durationSeconds;
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - progress * circumference;

  const selectPreset = (sec: number) => {
    if (isRunning) return;
    setDurationSeconds(sec);
    setSecondsLeft(sec);
    setDistractions(0);
  };

  const handleStartHardLock = () => {
    if (isRunning) return;
    const targetDur = secondsLeft > 0 ? secondsLeft : durationSeconds;
    const endAt = Date.now() + targetDur * 1000;
    setDurationSeconds(targetDur);
    setSecondsLeft(targetDur);
    setDistractions(0);
    saveLock(endAt, targetDur);
    setLockEndAt(endAt);
    setIsRunning(true);
  };

  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rm-card rounded-2xl p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Timer className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
              <h2 className="font-display text-base font-bold">
                {pickText(locale, 'ফোকাস টাইমার (Pomodoro)', 'Focus Timer')}
              </h2>
            </div>
            <span
              className="font-mono-num rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
              style={{
                backgroundColor: 'var(--rm-pine-soft)',
                borderColor: 'color-mix(in srgb, var(--rm-pine) 30%, transparent)',
                color: 'var(--rm-pine)',
              }}
            >
              {todayFocusMinutes}/{focusDailyGoalMin}m
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => {
              const active = durationSeconds === preset.seconds;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() => selectPreset(preset.seconds)}
                  className="rm-press rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--rm-ink)',
                          borderColor: 'var(--rm-ink)',
                          color: 'var(--rm-paper)',
                        }
                      : {
                          backgroundColor: 'var(--rm-paper)',
                          borderColor: 'var(--rm-line)',
                          color: 'var(--rm-muted)',
                        }
                  }
                >
                  {locale === 'en' ? preset.en : preset.bn}
                </button>
              );
            })}
          </div>

          {/* Hard Lock Warning & Native Options */}
          <div
            className="mt-4 space-y-2 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--rm-brand-soft)',
              borderColor: 'color-mix(in srgb, var(--rm-brand) 32%, transparent)',
            }}
          >
            <div className="flex items-start gap-2">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rm-brand)' }} />
              <p className="leading-snug">
                <strong style={{ color: 'var(--rm-brand)' }}>
                  {pickText(locale, 'নো-এক্সিট হার্ড লক:', 'No-Exit Hard Lock:')}
                </strong>{' '}
                {pickText(
                  locale,
                  'একবার শুরু করলে টাইমার শেষ না হওয়া পর্যন্ত অ্যাপের ভেতরে বা বাইরে বের হওয়ার কোনো বাটন থাকবে না। শুধু কল আসলে ধরা যাবে।',
                  'Once started, there is no exit/pause button until the timer hits 00:00. Incoming calls remain allowed.',
                )}
              </p>
            </div>

            {isNative && (
              <div className="space-y-1.5 border-t pt-2" style={{ borderColor: 'var(--rm-line)' }}>
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <BellOff className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
                    {pickText(locale, 'অটো DND (শুধু কল চালু থাকবে)', 'Auto DND (Calls Allowed)')}
                  </span>
                  <input
                    type="checkbox"
                    checked={autoDnd}
                    onChange={(e) => setAutoDnd(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#C84B31]"
                  />
                </label>

                {autoDnd && !dndGranted && (
                  <button
                    type="button"
                    onClick={requestNativeDndPermission}
                    className="rm-press inline-flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: 'var(--rm-ochre-soft)',
                      borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                      color: 'var(--rm-ochre)',
                    }}
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {pickText(locale, 'DND অনুমতি দিন', 'Grant DND Permission')}
                  </button>
                )}

                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Lock className="h-3.5 w-3.5" style={{ color: 'var(--rm-pine)' }} />
                    {pickText(locale, 'Android স্ক্রিন পিনিং', 'Pin App to Screen')}
                  </span>
                  <input
                    type="checkbox"
                    checked={pinScreen}
                    onChange={(e) => setPinScreen(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#C84B31]"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="my-5 flex flex-col items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center rounded-full">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 176 176">
                <circle
                  cx="88"
                  cy="88"
                  r={radius}
                  fill="none"
                  stroke="var(--rm-line)"
                  strokeWidth="7"
                />
                <circle
                  cx="88"
                  cy="88"
                  r={radius}
                  fill="none"
                  stroke={secondsLeft === 0 ? 'var(--rm-pine)' : 'var(--rm-brand)'}
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-700 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-4xl font-bold tracking-tight">
                  {minutes}:{seconds}
                </span>
                <span
                  className="mt-1 text-[10px] font-semibold uppercase tracking-widest"
                  style={{ color: secondsLeft === 0 ? 'var(--rm-pine)' : 'var(--rm-muted)' }}
                >
                  {secondsLeft === 0
                    ? pickText(locale, 'সম্পন্ন', 'Done')
                    : pickText(locale, 'প্রস্তুত', 'Ready')}
                </span>
              </div>
            </div>

            {secondsLeft === 0 && (
              <p className="rm-pop mt-3 text-xs font-semibold" style={{ color: 'var(--rm-pine)' }}>
                {pickText(
                  locale,
                  'অসাধারণ! সেশন শেষ — এখন স্ক্রিন আনলক হয়েছে।',
                  'Session complete! Screen is now unlocked.',
                )}
              </p>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleStartHardLock}
              className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              <Play className="h-4 w-4" />
              {pickText(locale, 'লক করে শুরু করুন', 'Lock & Start')}
            </button>

            <button
              type="button"
              onClick={() => {
                setSecondsLeft(durationSeconds);
                setDistractions(0);
              }}
              className="rm-btn-secondary rm-press inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <RotateCcw className="h-4 w-4" />
              {pickText(locale, 'রিসেট', 'Reset')}
            </button>
          </div>
        </div>

        <div className="rm-card flex flex-col rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
              <h2 className="font-display text-base font-bold">
                {pickText(locale, 'কুইক নোটস', 'Quick Notes')}
              </h2>
            </div>
            <span className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              {pickText(locale, 'অটো-সেভ হয়', 'Auto-saved')}
            </span>
          </div>

          <textarea
            value={scratchpad}
            onChange={(e) => onChangeScratchpad(e.target.value)}
            placeholder={pickText(
              locale,
              'হঠাৎ মনে পড়া আইডিয়া, বাজারের হিসাব বা যেকোনো নোট এখানে লিখে রাখুন...',
              'Jot down quick ideas, grocery notes, or reminders here...',
            )}
            rows={9}
            className="rm-input w-full flex-1 resize-none rounded-xl p-3.5 text-sm leading-relaxed"
          />
        </div>
      </div>

      {/* UNBREAKABLE FULLSCREEN STRICT FOCUS LOCK (NO EXIT, NO PAUSE, NO RESET — CALLS ONLY) */}
      {isRunning && (
        <div
          className="fixed inset-0 z-[9999] flex select-none flex-col items-center justify-between px-6 py-12 text-[#FFFDF9]"
          style={{ backgroundColor: '#0F0E0D', touchAction: 'none' }}
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold tracking-wide"
              style={{ backgroundColor: 'rgba(200,75,49,0.28)', color: '#F5B09E' }}
            >
              <Lock className="h-3.5 w-3.5" />
              {pickText(locale, 'সম্পূর্ণ লক • বের হওয়া যাবে না', 'HARD LOCKED • NO EXIT')}
            </span>

            <span
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold"
              style={{ backgroundColor: 'rgba(45,106,79,0.32)', color: '#A6DFC0' }}
            >
              <PhoneCall className="h-3 w-3" />
              {pickText(locale, 'শুধু কল ধরা যাবে', 'Calls Only')}
            </span>

            {isNative && autoDnd && dndGranted && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold"
                style={{ backgroundColor: 'rgba(180,105,14,0.3)', color: '#F3CB87' }}
              >
                <BellOff className="h-3 w-3" />
                {pickText(locale, 'DND মিউট', 'DND Muted')}
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-6">
            <div className="rm-focus-pulse relative flex h-64 w-64 items-center justify-center rounded-full">
              <svg className="h-64 w-64 -rotate-90" viewBox="0 0 176 176">
                <circle
                  cx="88"
                  cy="88"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,253,249,0.12)"
                  strokeWidth="6"
                />
                <circle
                  cx="88"
                  cy="88"
                  r={radius}
                  fill="none"
                  stroke="#E88B72"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-6xl font-bold tracking-tight">
                  {minutes}:{seconds}
                </span>
                <span className="mt-2 text-xs tracking-widest uppercase text-[#B9AFA2]">
                  {pickText(locale, 'ফোকাস চলছে', 'Deep Focus')}
                </span>
              </div>
            </div>

            {distractions > 0 ? (
              <p
                className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                style={{ backgroundColor: 'rgba(180,105,14,0.3)', color: '#F3CB87' }}
              >
                <ShieldAlert className="h-4 w-4" />
                {pickText(
                  locale,
                  `আপনি ${distractions} বার বের হওয়ার চেষ্টা করেছেন`,
                  `Escape attempt detected: ${distractions}`,
                )}
              </p>
            ) : (
              <p className="max-w-xs text-center text-xs leading-relaxed text-[#A8A095]">
                {pickText(
                  locale,
                  'টাইমার ০০:০০ না হওয়া পর্যন্ত এই স্ক্রিন থেকে বের হওয়া যাবে না। মনোযোগ দিয়ে কাজ শেষ করুন।',
                  'This screen unlocks automatically at 00:00. Stay locked in and finish strong.',
                )}
              </p>
            )}
          </div>

          <div className="text-center text-[11px] font-medium tracking-wide text-[#7E766C]">
            {pickText(
              locale,
              'অটোমেটিক আনলক হবে সময় শেষ হলেই',
              'Unlocks automatically when timer completes',
            )}
          </div>
        </div>
      )}
    </>
  );
}
