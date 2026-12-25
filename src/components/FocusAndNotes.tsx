import { Pause, Play, RotateCcw, StickyNote, Timer } from 'lucide-react';
import { useEffect, useState } from 'react';

interface FocusAndNotesProps {
  scratchpad: string;
  onChangeScratchpad: (value: string) => void;
}

const PRESETS = [
  { label: '২৫ মি. ফোকাস', seconds: 25 * 60 },
  { label: '১৫ মি. স্প্রিন্ট', seconds: 15 * 60 },
  { label: '৫ মি. বিরতি', seconds: 5 * 60 },
];

export function FocusAndNotes({ scratchpad, onChangeScratchpad }: FocusAndNotesProps) {
  const [durationSeconds, setDurationSeconds] = useState(25 * 60);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  const selectPreset = (sec: number) => {
    setIsRunning(false);
    setDurationSeconds(sec);
    setSecondsLeft(sec);
  };

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="rm-card rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <Timer className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h2 className="font-display text-base font-bold">ফোকাস টাইমার (Pomodoro)</h2>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => {
            const active = durationSeconds === preset.seconds;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => selectPreset(preset.seconds)}
                className="rounded-lg border px-2.5 py-1 text-xs font-semibold transition"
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
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="my-7 text-center">
          <div className="font-mono-num text-5xl font-bold tracking-tight">
            {minutes}:{seconds}
          </div>
          {secondsLeft === 0 && (
            <p className="mt-2 text-xs font-semibold" style={{ color: 'var(--rm-pine)' }}>
              সময় শেষ! একটু বিরতি নিন।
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
            {isRunning ? 'বিরতি' : 'শুরু করুন'}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(durationSeconds);
            }}
            className="rm-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            <RotateCcw className="h-4 w-4" />
            রিসেট
          </button>
        </div>
      </div>

      <div className="rm-card flex flex-col rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <StickyNote className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
            <h2 className="font-display text-base font-bold">কুইক নোটস (Scratchpad)</h2>
          </div>
          <span className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
            অটো-সেভ হয়
          </span>
        </div>

        <textarea
          value={scratchpad}
          onChange={(e) => onChangeScratchpad(e.target.value)}
          placeholder="হঠাৎ মনে পড়া আইডিয়া, বাজারের হিসাব বা যেকোনো নোট এখানে লিখে রাখুন..."
          rows={8}
          className="rm-input w-full flex-1 resize-none rounded-xl p-3.5 text-sm leading-relaxed"
        />
      </div>
    </div>
  );
}
