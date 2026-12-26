import { AlarmClock, BellRing, Brain, Calculator, HelpCircle, Plus, ShieldAlert, Trash2, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { AlarmChallengeType, AlarmItem, Locale } from '../types';

interface AlarmTabProps {
  alarms: AlarmItem[];
  locale: Locale;
  onAddAlarm: (input: Omit<AlarmItem, 'id' | 'solvedCount' | 'lastTriggeredDate'>) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onMarkSolved: (id: string, dateKey: string) => void;
}

interface Challenge {
  question: string;
  answer: string;
  hint: string;
}

const QUIZ_POOL: Record<Locale, Challenge[]> = {
  bn: [
    { question: 'বাংলাদেশের রাজধানী কী?', answer: 'dhaka', hint: 'ইংরেজিতে লিখুন (যেমন: dhaka)' },
    { question: 'সপ্তাহে কত দিন?', answer: '7', hint: 'সংখ্যায় লিখুন' },
    { question: 'পানির রাসায়নিক সংকেত কী?', answer: 'h2o', hint: 'যেমন: h2o' },
  ],
  en: [
    { question: 'Capital of Bangladesh?', answer: 'dhaka', hint: 'Type in lowercase' },
    { question: 'How many days in a week?', answer: '7', hint: 'Enter a number' },
    { question: 'Chemical formula of water?', answer: 'h2o', hint: 'e.g. h2o' },
  ],
};

const RIDDLE_POOL: Record<Locale, Challenge[]> = {
  bn: [
    { question: 'কোন জিনিস যত বাড়ে, তত কম দেখা যায়?', answer: 'darkness', hint: 'অন্ধকার (darkness)' },
    { question: 'কোন জিনিসের হাত আছে, কিন্তু তালি দিতে পারে না?', answer: 'clock', hint: 'ঘড়ি (clock)' },
    { question: 'কী ভাঙলে তবেই ব্যবহার করা যায়?', answer: 'egg', hint: 'ডিম (egg)' },
  ],
  en: [
    { question: 'The more of it there is, the less you see. What is it?', answer: 'darkness', hint: 'One word' },
    { question: 'What has hands, but can’t clap?', answer: 'clock', hint: 'One word' },
    { question: 'What has to be broken before you can use it?', answer: 'egg', hint: 'One word' },
  ],
};

function createChallenge(type: AlarmChallengeType, locale: Locale): Challenge {
  if (type === 'math') {
    const a = Math.floor(Math.random() * 18) + 7;
    const b = Math.floor(Math.random() * 12) + 4;
    const isPlus = Math.random() > 0.35;
    if (isPlus) {
      return {
        question: `${a} + ${b} = ?`,
        answer: String(a + b),
        hint: pickText(locale, 'যোগফল সংখ্যায় লিখুন', 'Type the sum'),
      };
    }
    const big = Math.max(a, b);
    const small = Math.min(a, b);
    return {
      question: `${big} - ${small} = ?`,
      answer: String(big - small),
      hint: pickText(locale, 'বিয়োগফল সংখ্যায় লিখুন', 'Type the difference'),
    };
  }
  const pool = type === 'quiz' ? QUIZ_POOL[locale] : RIDDLE_POOL[locale];
  return pool[Math.floor(Math.random() * pool.length)];
}

export function AlarmTab({
  alarms,
  locale,
  onAddAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onMarkSolved,
}: AlarmTabProps) {
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('06:30');
  const [challengeType, setChallengeType] = useState<AlarmChallengeType>('math');

  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [userAnswer, setUserAnswer] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const beepTimerRef = useRef<number | null>(null);

  const stopAlarmSound = useCallback(() => {
    if (beepTimerRef.current !== null) {
      window.clearInterval(beepTimerRef.current);
      beepTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const startAlarmSound = useCallback(() => {
    stopAlarmSound();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;

      const beep = () => {
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.12, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.35);
      };

      beep();
      beepTimerRef.current = window.setInterval(beep, 700);
    } catch {
      // Browser may block autoplay before interaction
    }
  }, [stopAlarmSound]);

  const triggerAlarm = useCallback(
    (alarm: AlarmItem) => {
      setRingingAlarm(alarm);
      setChallenge(createChallenge(alarm.challengeType, locale));
      setUserAnswer('');
      setErrorMsg('');
      startAlarmSound();
    },
    [locale, startAlarmSound],
  );

  useEffect(() => {
    return () => stopAlarmSound();
  }, [stopAlarmSound]);

  useEffect(() => {
    const checker = window.setInterval(() => {
      if (ringingAlarm) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;
      const todayKey = getLocalDateKey(now);

      const match = alarms.find(
        (a) => a.enabled && a.time === currentTime && a.lastTriggeredDate !== todayKey,
      );
      if (match) {
        triggerAlarm(match);
      }
    }, 10000);

    return () => window.clearInterval(checker);
  }, [alarms, ringingAlarm, triggerAlarm]);

  const handleSubmitNew = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim() || pickText(locale, 'ঘুম থেকে ওঠার অ্যালার্ম', 'Wake-up alarm');
    onAddAlarm({ label: trimmed, time, enabled: true, challengeType });
    setLabel('');
  };

  const handleSolve = (e: FormEvent) => {
    e.preventDefault();
    if (!challenge || !ringingAlarm) return;
    const normalized = userAnswer.trim().toLowerCase();
    if (normalized === challenge.answer.toLowerCase()) {
      stopAlarmSound();
      onMarkSolved(ringingAlarm.id, getLocalDateKey());
      setRingingAlarm(null);
      setChallenge(null);
      setUserAnswer('');
      setErrorMsg('');
    } else {
      setShakeKey((k) => k + 1);
      setErrorMsg(
        pickText(
          locale,
          'ভুল উত্তর! সঠিক উত্তর না দেওয়া পর্যন্ত অ্যালার্ম বন্ধ হবে না।',
          'Wrong answer! Solve it to dismiss the alarm.',
        ),
      );
    }
  };

  const challengeLabel = (type: AlarmChallengeType) => {
    if (type === 'math') return pickText(locale, 'সহজ ম্যাথ', 'Math');
    if (type === 'quiz') return pickText(locale, 'কুইজ', 'Quiz');
    return pickText(locale, 'ধাঁধা', 'Riddle');
  };

  return (
    <div className="space-y-4">
      <div
        className="rounded-2xl border p-4 text-xs"
        style={{
          backgroundColor: 'var(--rm-brand-soft)',
          borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
        }}
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--rm-brand)' }} />
          <p className="leading-relaxed">
            <strong style={{ color: 'var(--rm-brand)' }}>
              {pickText(locale, 'No-Snooze মোড:', 'No-Snooze Mode:')}
            </strong>{' '}
            {pickText(
              locale,
              'এই অ্যালার্মে কোনো Snooze বাটন নেই। চ্যালেঞ্জ সলভ না করা পর্যন্ত অ্যালার্ম বাজতেই থাকবে।',
              'There is no snooze button. The alarm rings until you solve the challenge.',
            )}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmitNew} className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <AlarmClock className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h2 className="font-display text-base font-bold">
            {pickText(locale, 'নতুন No-Snooze অ্যালার্ম', 'New No-Snooze Alarm')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
            className="rm-input font-mono-num rounded-xl px-3 py-2 text-sm font-bold"
          />
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={pickText(locale, 'লেবেল (যেমন: ফজর / সকালের পড়া)', 'Label (e.g. Morning study)')}
            className="rm-input rounded-xl px-3 py-2 text-sm"
          />
          <select
            value={challengeType}
            onChange={(e) => setChallengeType(e.target.value as AlarmChallengeType)}
            className="rm-input rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="math">{pickText(locale, 'সহজ ম্যাথ', 'Math')}</option>
            <option value="quiz">{pickText(locale, 'কুইজ', 'Quiz')}</option>
            <option value="riddle">{pickText(locale, 'ধাঁধা', 'Riddle')}</option>
          </select>
        </div>

        <button
          type="submit"
          className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
        >
          <Plus className="h-4 w-4" />
          {pickText(locale, 'অ্যালার্ম সেট করুন', 'Set Alarm')}
        </button>
      </form>

      <div className="space-y-2.5">
        {alarms.map((alarm) => (
          <div
            key={alarm.id}
            className="rm-card rm-card-interactive flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
          >
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                  color: 'var(--rm-brand)',
                }}
              >
                {alarm.challengeType === 'math' ? (
                  <Calculator className="h-5 w-5" />
                ) : alarm.challengeType === 'quiz' ? (
                  <HelpCircle className="h-5 w-5" />
                ) : (
                  <Brain className="h-5 w-5" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-num text-xl font-bold tracking-tight">
                    {alarm.time}
                  </span>
                  <span
                    className="rounded-md border px-2 py-0.5 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--rm-surface)',
                      borderColor: 'var(--rm-line)',
                      color: 'var(--rm-muted)',
                    }}
                  >
                    {challengeLabel(alarm.challengeType)}
                  </span>
                </div>
                <p className="text-xs" style={{ color: 'var(--rm-muted)' }}>
                  {alarm.label} • {pickText(locale, 'সলভ:', 'Solved:')} {alarm.solvedCount}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => triggerAlarm(alarm)}
                className="rm-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:opacity-85"
                style={{
                  backgroundColor: 'var(--rm-ochre-soft)',
                  borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                  color: 'var(--rm-ochre)',
                }}
              >
                <Volume2 className="h-3.5 w-3.5" />
                {pickText(locale, 'টেস্ট', 'Test')}
              </button>

              <button
                type="button"
                onClick={() => onToggleAlarm(alarm.id)}
                className="rm-press rounded-lg border px-2.5 py-1.5 text-xs font-semibold"
                style={
                  alarm.enabled
                    ? {
                        backgroundColor: 'var(--rm-pine-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-pine) 35%, transparent)',
                        color: 'var(--rm-pine)',
                      }
                    : {
                        backgroundColor: 'var(--rm-surface)',
                        borderColor: 'var(--rm-line)',
                        color: 'var(--rm-muted)',
                      }
                }
              >
                {alarm.enabled ? pickText(locale, 'চালু', 'On') : pickText(locale, 'বন্ধ', 'Off')}
              </button>

              <button
                type="button"
                onClick={() => onDeleteAlarm(alarm.id)}
                aria-label="Delete alarm"
                className="rm-press rounded-lg p-1.5 opacity-60 hover:opacity-100"
                style={{ color: 'var(--rm-brand)' }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {ringingAlarm && challenge && (
        <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div
            key={shakeKey}
            className={`rm-card rm-modal-in w-full max-w-md rounded-2xl p-6 text-center shadow-2xl ${
              errorMsg ? 'rm-shake' : ''
            }`}
          >
            <div
              className="mx-auto mb-3 flex h-14 w-14 animate-bounce items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--rm-brand-soft)',
                color: 'var(--rm-brand)',
              }}
            >
              <BellRing className="h-7 w-7" />
            </div>
            <h3 className="font-display text-xl font-bold">{ringingAlarm.label}</h3>
            <p className="mt-1 text-xs font-semibold" style={{ color: 'var(--rm-brand)' }}>
              {pickText(
                locale,
                'No Snooze! অ্যালার্ম বন্ধ করতে নিচের উত্তর দিন',
                'No Snooze! Solve this to dismiss the alarm',
              )}
            </p>

            <div
              className="my-5 rounded-xl border p-4"
              style={{
                backgroundColor: 'var(--rm-paper)',
                borderColor: 'var(--rm-line)',
              }}
            >
              <p className="font-mono-num text-xl font-bold">{challenge.question}</p>
              <p className="mt-1 text-xs" style={{ color: 'var(--rm-muted)' }}>
                {challenge.hint}
              </p>
            </div>

            <form onSubmit={handleSolve} className="space-y-3">
              <input
                type="text"
                value={userAnswer}
                onChange={(e) => {
                  setUserAnswer(e.target.value);
                  setErrorMsg('');
                }}
                autoFocus
                placeholder={pickText(locale, 'সঠিক উত্তর লিখুন...', 'Type your answer...')}
                className="rm-input w-full rounded-xl px-4 py-3 text-center text-base font-semibold"
              />
              {errorMsg && (
                <p className="text-xs font-semibold" style={{ color: 'var(--rm-brand)' }}>
                  {errorMsg}
                </p>
              )}
              <button
                type="submit"
                className="rm-press w-full rounded-xl py-3 text-sm font-bold text-[#FFFDF9] hover:opacity-90"
                style={{ backgroundColor: 'var(--rm-pine)' }}
              >
                {pickText(locale, 'উত্তর জমা দিন ও অ্যালার্ম বন্ধ করুন', 'Submit & Dismiss Alarm')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
