import { Pause, Play, RotateCcw, StickyNote, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pickText } from '../i18n';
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
  const [durationSeconds, setDurationSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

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
  };

  return (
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

        <div className="my-6 flex flex-col items-center justify-center">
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
        </div>

        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((prev) => !prev)}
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
  );
}
