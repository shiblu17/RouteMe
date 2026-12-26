import {
  BellOff,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  StickyNote,
  Timer,
  Unlock,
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

interface FocusAndNotesProps {
  locale: Locale;
  scratchpad: string;
  todayFocusMinutes: number;
  focusDailyGoalMin: number;
  onChangeScratchpad: (value: string) => void;
  onCompleteSession: (minutes: number) => void;
}

const PRESETS = [
  { id: 'focus', bn: '২৫ মি. ফোকাস', en: '25m Focus', seconds: 25 * 60 },
  { id: 'sprint', bn: '১৫ মি. স্প্রিন্ট', en: '15m Sprint', seconds: 15 * 60 },
  { id: 'break', bn: '৫ মি. বিরতি', en: '5m Break', seconds: 5 * 60 },
];

export function FocusAndNotes({
  locale,
  scratchpad,
  todayFocusMinutes,
  focusDailyGoalMin,
  onChangeScratchpad,
  onCompleteSession,
}: FocusAndNotesProps) {
  const isNative = isNativeAlarmSupported();
  const [durationSeconds, setDurationSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  // Strict Focus Lock options
  const [strictLock, setStrictLock] = useState(true);
  const [autoDnd, setAutoDnd] = useState(true);
  const [pinScreen, setPinScreen] = useState(true);
  const [dndGranted, setDndGranted] = useState(false);
  const [distractions, setDistractions] = useState(0);
  const [showExitConfirm, setShowExitConfirm] = useState(false);

  useEffect(() => {
    if (!isNative) return;
    const refresh = () => {
      getNativeDndStatus().then((st) => setDndGranted(st.granted));
    };
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [isNative]);

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          if (durationSeconds >= 10 * 60) {
            onCompleteSession(Math.round(durationSeconds / 60));
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning, durationSeconds, onCompleteSession]);

  // Sync native DND + Screen Pinning + Keep Screen On
  useEffect(() => {
    if (!isNative) return;
    const shouldLock = isRunning && strictLock;
    setNativeFocusMode(shouldLock, autoDnd && dndGranted, pinScreen);
    return () => {
      setNativeFocusMode(false, false, false);
    };
  }, [isNative, isRunning, strictLock, autoDnd, dndGranted, pinScreen]);

  // Distraction counter if user switches away during Strict Focus
  useEffect(() => {
    if (!isRunning || !strictLock) return;
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        setDistractions((c) => c + 1);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [isRunning, strictLock]);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  const progress = durationSeconds === 0 ? 0 : (durationSeconds - secondsLeft) / durationSeconds;
  const radius = 74;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - progress * circumference;

  const selectPreset = (sec: number) => {
    setIsRunning(false);
    setDurationSeconds(sec);
    setSecondsLeft(sec);
    setDistractions(0);
    setShowExitConfirm(false);
  };

  const handleStartToggle = () => {
    if (!isRunning) {
      if (secondsLeft === 0) {
        setSecondsLeft(durationSeconds);
      }
      setDistractions(0);
      setShowExitConfirm(false);
      setIsRunning(true);
    } else {
      setIsRunning(false);
    }
  };

  const handleUnlockExit = () => {
    setIsRunning(false);
    setShowExitConfirm(false);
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
                  onClick={() => selectPreset(preset.seconds)}
                  className="rm-press rounded-lg border px-2.5 py-1 text-xs font-semibold"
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

          {/* Strict Focus & Phone Lock Options */}
          <div
            className="mt-4 space-y-2 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: 'var(--rm-paper)',
              borderColor: 'var(--rm-line)',
            }}
          >
            <label className="flex cursor-pointer items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-semibold">
                <Lock className="h-3.5 w-3.5" style={{ color: 'var(--rm-brand)' }} />
                {pickText(locale, 'স্ট্রিক্ট ফোকাস লক (ফুলস্ক্রিন)', 'Strict Focus Lock')}
              </span>
              <input
                type="checkbox"
                checked={strictLock}
                onChange={(e) => setStrictLock(e.target.checked)}
                className="h-4 w-4 rounded accent-[#C84B31]"
              />
            </label>

            {isNative && (
              <>
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-medium">
                    <BellOff className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
                    {pickText(locale, 'অটো Do Not Disturb (মিউট)', 'Auto Do Not Disturb')}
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
              </>
            )}
          </div>

          <div className="my-5 flex flex-col items-center justify-center">
            <div
              className={`relative flex h-44 w-44 items-center justify-center rounded-full ${
                isRunning ? 'rm-focus-pulse' : ''
              }`}
            >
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
                  style={{ color: isRunning ? 'var(--rm-brand)' : 'var(--rm-muted)' }}
                >
                  {secondsLeft === 0
                    ? pickText(locale, 'সম্পন্ন', 'Done')
                    : isRunning
                      ? pickText(locale, 'চলছে', 'Focusing')
                      : pickText(locale, 'প্রস্তুত', 'Ready')}
                </span>
              </div>
            </div>

            {secondsLeft === 0 && (
              <p className="rm-pop mt-3 text-xs font-semibold" style={{ color: 'var(--rm-pine)' }}>
                {pickText(locale, 'সময় শেষ! একটু বিরতি নিন।', 'Session complete! Take a quick break.')}
              </p>
            )}
            {distractions > 0 && secondsLeft === 0 && (
              <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--rm-ochre)' }}>
                {pickText(
                  locale,
                  `মনোযোগ ভেঙেছে: ${distractions} বার`,
                  `Distractions logged: ${distractions}`,
                )}
              </p>
            )}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleStartToggle}
              className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-semibold"
            >
              {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isRunning ? pickText(locale, 'বিরতি', 'Pause') : pickText(locale, 'শুরু করুন', 'Start')}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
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

      {/* Fullscreen Distraction-Free Strict Focus Lock Overlay */}
      {isRunning && strictLock && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-between px-6 py-10 text-[#FFFDF9]"
          style={{ backgroundColor: '#161412' }}
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{ backgroundColor: 'rgba(200,75,49,0.22)', color: '#F0A28E' }}
            >
              <Lock className="h-3.5 w-3.5" />
              {pickText(locale, 'স্ট্রিক্ট ফোকাস মোড চালু', 'Strict Focus Lock Active')}
            </span>
            {isNative && autoDnd && dndGranted && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                style={{ backgroundColor: 'rgba(45,106,79,0.28)', color: '#9BD6B8' }}
              >
                <BellOff className="h-3 w-3" />
                {pickText(locale, 'DND মিউট', 'DND Muted')}
              </span>
            )}
          </div>

          <div className="flex flex-col items-center gap-5">
            <div className="rm-focus-pulse relative flex h-60 w-60 items-center justify-center rounded-full">
              <svg className="h-60 w-60 -rotate-90" viewBox="0 0 176 176">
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
                  className="transition-all duration-700 ease-linear"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono-num text-5xl font-bold tracking-tight">
                  {minutes}:{seconds}
                </span>
                <span className="mt-2 text-xs tracking-widest uppercase text-[#B9AFA2]">
                  {pickText(locale, 'মনোযোগ ধরে রাখো', 'Stay Focused')}
                </span>
              </div>
            </div>

            {distractions > 0 ? (
              <p
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: 'rgba(180,105,14,0.28)', color: '#F3CB87' }}
              >
                <ShieldAlert className="h-4 w-4" />
                {pickText(
                  locale,
                  `সতর্কতা! আপনি ${distractions} বার অ্যাপ থেকে বের হয়েছেন`,
                  `Warning: you left the app ${distractions} time(s)`,
                )}
              </p>
            ) : (
              <p className="max-w-xs text-center text-xs text-[#A8A095]">
                {pickText(
                  locale,
                  'টাইমার শেষ না হওয়া পর্যন্ত অন্য অ্যাপে যাবেন না। নোটিফিকেশন বিরক্ত করবে না।',
                  'Stay on this screen until the timer finishes. Distractions are locked out.',
                )}
              </p>
            )}
          </div>

          <div className="w-full max-w-xs">
            {showExitConfirm ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowExitConfirm(false)}
                  className="flex-1 rounded-xl border border-white/20 py-2.5 text-xs font-bold text-[#FFFDF9]"
                >
                  {pickText(locale, 'চালিয়ে যাই', 'Keep Focusing')}
                </button>
                <button
                  type="button"
                  onClick={handleUnlockExit}
                  className="flex-1 rounded-xl py-2.5 text-xs font-bold text-[#FFFDF9]"
                  style={{ backgroundColor: '#C84B31' }}
                >
                  {pickText(locale, 'আনলক করুন', 'Unlock Now')}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowExitConfirm(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/5 py-2.5 text-xs font-semibold text-[#D6CEC2] hover:bg-white/10"
              >
                <Unlock className="h-3.5 w-3.5" />
                {pickText(locale, 'আগে বন্ধ করুন', 'Exit Focus Early')}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
