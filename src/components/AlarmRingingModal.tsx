import { BellRing } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import type { AlarmChallengeType, AlarmItem, Locale } from '../types';

export interface AlarmChallenge {
  question: string;
  answer: string;
  hint: string;
}

const QUIZ_POOL: Record<Locale, AlarmChallenge[]> = {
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

const RIDDLE_POOL: Record<Locale, AlarmChallenge[]> = {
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

export function createAlarmChallenge(type: AlarmChallengeType, locale: Locale): AlarmChallenge {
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

interface AlarmRingingModalProps {
  alarm: AlarmItem;
  challenge: AlarmChallenge;
  locale: Locale;
  onSolved: (alarmId: string) => void;
}

export function AlarmRingingModal({
  alarm,
  challenge,
  locale,
  onSolved,
}: AlarmRingingModalProps) {
  const [userAnswer, setUserAnswer] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const handleSolve = (e: FormEvent) => {
    e.preventDefault();
    const normalized = userAnswer.trim().toLowerCase();
    if (normalized === challenge.answer.toLowerCase()) {
      setUserAnswer('');
      setErrorMsg('');
      onSolved(alarm.id);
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

  return (
    <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div
        key={shakeKey}
        className={`rm-card rm-modal-in w-full max-w-md rounded-2xl p-6 text-center shadow-2xl ${
          errorMsg ? 'rm-shake' : ''
        }`}
      >
        <div
          className="mx-auto mb-3 flex h-16 w-16 animate-bounce items-center justify-center rounded-full"
          style={{
            backgroundColor: 'var(--rm-brand-soft)',
            color: 'var(--rm-brand)',
          }}
        >
          <BellRing className="h-8 w-8" />
        </div>
        <h3 className="font-display text-xl font-bold">{alarm.label}</h3>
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
          <p className="font-mono-num text-2xl font-bold">{challenge.question}</p>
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
  );
}
