import { Check, Flame, Plus, Repeat, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import { getLocalDateKey, getYesterdayDateKey } from '../storage';
import type { Habit, Locale } from '../types';

interface HabitTrackerProps {
  habits: Habit[];
  locale: Locale;
  onAddHabit: (title: string) => void;
  onToggleHabitToday: (id: string) => void;
  onDeleteHabit: (id: string) => void;
}

export function HabitTracker({
  habits,
  locale,
  onAddHabit,
  onToggleHabitToday,
  onDeleteHabit,
}: HabitTrackerProps) {
  const [title, setTitle] = useState('');
  const [todayKey] = useState(() => getLocalDateKey());
  const [yesterdayKey] = useState(() => getYesterdayDateKey());

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddHabit(trimmed);
    setTitle('');
  };

  const completedToday = habits.filter((h) => h.lastCompletedDate === todayKey).length;
  const maxActiveStreak = habits.reduce((max, h) => {
    const active =
      h.lastCompletedDate === todayKey || h.lastCompletedDate === yesterdayKey ? h.streak : 0;
    return Math.max(max, active);
  }, 0);

  const dayLabels =
    locale === 'en'
      ? ['M', 'T', 'W', 'T', 'F', 'S', 'S']
      : ['সো', 'ম', 'বু', 'বৃ', 'শু', 'শ', 'র'];
  const todayIdx = (new Date().getDay() + 6) % 7; // Mon=0 .. Sun=6

  return (
    <div className="space-y-4">
      <div className="rm-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Repeat className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
            <h2 className="font-display text-base font-bold">
              {pickText(locale, 'দৈনন্দিন রুটিন ও অভ্যাস', 'Daily Habits')}
            </h2>
          </div>
          <span
            className="font-mono-num rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--rm-pine-soft)',
              borderColor: 'color-mix(in srgb, var(--rm-pine) 30%, transparent)',
              color: 'var(--rm-pine)',
            }}
          >
            {completedToday}/{habits.length} {pickText(locale, 'আজ সম্পন্ন', 'done today')}
          </span>
        </div>

        {/* 7-day weekly consistency dot strip */}
        <div
          className="mb-3.5 grid grid-cols-7 gap-1.5 rounded-xl border px-2.5 py-2.5 text-center"
          style={{
            backgroundColor: 'var(--rm-paper)',
            borderColor: 'var(--rm-line)',
          }}
        >
          {dayLabels.map((lbl, idx) => {
            const isToday = idx === todayIdx;
            const daysAgo = (todayIdx - idx + 7) % 7;
            const isFilled =
              (isToday && completedToday > 0) ||
              (!isToday && idx < todayIdx && daysAgo <= maxActiveStreak);

            return (
              <div key={`${lbl}-${idx}`} className="flex flex-col items-center gap-1.5">
                <span
                  className="text-[10px] font-semibold"
                  style={{ color: isToday ? 'var(--rm-brand)' : 'var(--rm-muted)' }}
                >
                  {lbl}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                    isFilled ? 'rm-pop' : ''
                  }`}
                  style={
                    isFilled
                      ? {
                          backgroundColor: 'var(--rm-pine)',
                          borderColor: 'var(--rm-pine)',
                          color: '#fffdf9',
                        }
                      : isToday
                        ? {
                            backgroundColor: 'var(--rm-brand-soft)',
                            borderColor: 'var(--rm-brand)',
                          }
                        : {
                            backgroundColor: 'var(--rm-card)',
                            borderColor: 'var(--rm-line)',
                          }
                  }
                >
                  {isFilled && <Check className="h-3 w-3 stroke-[3]" />}
                </span>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={pickText(
              locale,
              'নতুন অভ্যাস যোগ করুন... (যেমন: ৩০ মিনিট হাঁটা)',
              'Add a daily habit... (e.g. Walk 30 mins)',
            )}
            className="rm-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={!title.trim()}
            className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            {pickText(locale, 'যোগ করুন', 'Add')}
          </button>
        </form>
      </div>

      <div className="space-y-2.5">
        {habits.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-10 text-center text-sm"
            style={{ borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }}
          >
            {pickText(locale, 'এখনো কোনো ডেইলি অভ্যাস যোগ করা হয়নি।', 'No daily habits yet.')}
          </div>
        ) : (
          habits.map((habit) => {
            const isDoneToday = habit.lastCompletedDate === todayKey;
            const activeStreak =
              habit.lastCompletedDate === todayKey || habit.lastCompletedDate === yesterdayKey
                ? habit.streak
                : 0;

            return (
              <div
                key={habit.id}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-4 transition-all duration-200 ${
                  isDoneToday ? '' : 'rm-card rm-card-interactive'
                }`}
                style={
                  isDoneToday
                    ? {
                        backgroundColor: 'var(--rm-pine-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-pine) 32%, transparent)',
                      }
                    : undefined
                }
              >
                <button
                  type="button"
                  onClick={() => onToggleHabitToday(habit.id)}
                  className="rm-press flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                      isDoneToday ? 'rm-pop' : ''
                    }`}
                    style={
                      isDoneToday
                        ? {
                            borderColor: 'var(--rm-pine)',
                            backgroundColor: 'var(--rm-pine)',
                            color: '#fffdf9',
                          }
                        : {
                            borderColor: 'color-mix(in srgb, var(--rm-ink) 28%, transparent)',
                            backgroundColor: 'var(--rm-paper)',
                          }
                    }
                  >
                    {isDoneToday && <Check className="h-4 w-4 stroke-[3]" />}
                  </span>
                  <span
                    className="truncate text-sm font-semibold transition-colors"
                    style={{ color: isDoneToday ? 'var(--rm-pine)' : 'var(--rm-ink)' }}
                  >
                    {habit.title}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                      isDoneToday && activeStreak > 0 ? 'rm-pop' : ''
                    }`}
                    style={
                      activeStreak > 0
                        ? {
                            backgroundColor: 'var(--rm-ochre-soft)',
                            borderColor: 'color-mix(in srgb, var(--rm-ochre) 30%, transparent)',
                            color: 'var(--rm-ochre)',
                          }
                        : {
                            backgroundColor: 'var(--rm-surface)',
                            borderColor: 'var(--rm-line)',
                            color: 'var(--rm-muted)',
                          }
                    }
                  >
                    <Flame className="h-3.5 w-3.5" />
                    {activeStreak} {pickText(locale, 'দিন', 'd')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteHabit(habit.id)}
                    aria-label="Delete habit"
                    className="rm-press rounded-lg p-1.5 opacity-60 hover:opacity-100"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
