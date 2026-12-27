import { Check, Flame, Pencil, Plus, Repeat, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { Habit, HabitCategory, Locale } from '../types';

const HABIT_CATEGORIES: { id: HabitCategory; bn: string; en: string; color: string }[] = [
  { id: 'routine', bn: 'রুটিন', en: 'Routine', color: 'var(--rm-ink)' },
  { id: 'health', bn: 'স্বাস্থ্য', en: 'Health', color: 'var(--rm-pine)' },
  { id: 'study', bn: 'পড়াশোনা', en: 'Study', color: '#3A6B82' },
  { id: 'faith', bn: 'ইবাদত', en: 'Faith', color: 'var(--rm-ochre)' },
  { id: 'personal', bn: 'ব্যক্তিগত', en: 'Personal', color: 'var(--rm-brand)' },
];

interface HabitTrackerProps {
  habits: Habit[];
  selectedDate: string; // YYYY-MM-DD
  locale: Locale;
  onAddHabit: (title: string, category: HabitCategory) => void;
  onUpdateHabit: (id: string, title: string, category: HabitCategory) => void;
  onToggleHabitDate: (id: string, dateKey: string) => void;
  onDeleteHabit: (id: string) => void;
}

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getHabitDatesSet(habit: Habit): Set<string> {
  if (habit.completedDates && habit.completedDates.length > 0) {
    return new Set(habit.completedDates);
  }
  return new Set(habit.lastCompletedDate ? [habit.lastCompletedDate] : []);
}

export function HabitTracker({
  habits,
  selectedDate,
  locale,
  onAddHabit,
  onUpdateHabit,
  onToggleHabitDate,
  onDeleteHabit,
}: HabitTrackerProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<HabitCategory>('routine');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<HabitCategory>('routine');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddHabit(trimmed, category);
    setTitle('');
  };

  const completedOnSelected = habits.filter((h) => getHabitDatesSet(h).has(selectedDate)).length;

  // Build real Mon–Sun week strip containing selectedDate (zero impure Date calls)
  const anchor = parseDateKey(selectedDate);
  const mondayOffset = (anchor.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - mondayOffset);

  const weekDays = Array.from({ length: 7 }, (_, idx) => {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + idx);
    const key = getLocalDateKey(dt);
    const label =
      locale === 'en'
        ? ['M', 'T', 'W', 'T', 'F', 'S', 'S'][idx]
        : ['সো', 'ম', 'বু', 'বৃ', 'শু', 'শ', 'র'][idx];
    const doneCount = habits.filter((h) => getHabitDatesSet(h).has(key)).length;
    const allDone = habits.length > 0 && doneCount === habits.length;
    return {
      key,
      label,
      isSelected: key === selectedDate,
      doneCount,
      allDone,
    };
  });

  // Compute exact consecutive streak ending at selectedDate (or previous day)
  const getStreakForHabit = (habit: Habit): number => {
    const set = getHabitDatesSet(habit);
    if (set.size === 0) return 0;

    const cursor = parseDateKey(selectedDate);
    if (!set.has(getLocalDateKey(cursor))) {
      cursor.setDate(cursor.getDate() - 1);
      if (!set.has(getLocalDateKey(cursor))) return 0;
    }

    let count = 0;
    while (set.has(getLocalDateKey(cursor))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  };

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
            {completedOnSelected}/{habits.length} {pickText(locale, 'সম্পন্ন', 'done')}
          </span>
        </div>

        {/* Real 7-day weekly consistency strip backed by completedDates[] */}
        <div
          className="mb-3.5 grid grid-cols-7 gap-1.5 rounded-xl border px-2.5 py-2.5 text-center"
          style={{
            backgroundColor: 'var(--rm-paper)',
            borderColor: 'var(--rm-line)',
          }}
        >
          {weekDays.map((day) => {
            const hasSome = day.doneCount > 0;
            return (
              <div
                key={day.key}
                title={`${day.key}: ${day.doneCount}/${habits.length}`}
                className="flex flex-col items-center gap-1.5"
              >
                <span
                  className="text-[10px] font-semibold"
                  style={{ color: day.isSelected ? 'var(--rm-brand)' : 'var(--rm-muted)' }}
                >
                  {day.label}
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full border transition-all ${
                    day.allDone ? 'rm-pop' : ''
                  }`}
                  style={
                    day.allDone
                      ? {
                          backgroundColor: 'var(--rm-pine)',
                          borderColor: 'var(--rm-pine)',
                          color: '#fffdf9',
                        }
                      : hasSome
                        ? {
                            backgroundColor: 'var(--rm-pine-soft)',
                            borderColor: 'var(--rm-pine)',
                            color: 'var(--rm-pine)',
                          }
                        : day.isSelected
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
                  {day.allDone ? (
                    <Check className="h-3 w-3 stroke-[3]" />
                  ) : hasSome ? (
                    <span className="text-[9px] font-bold leading-none">{day.doneCount}</span>
                  ) : null}
                </span>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="flex gap-2">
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
          </div>
          <div className="flex flex-wrap gap-1.5">
            {HABIT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className="rm-press rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                style={
                  category === cat.id
                    ? { backgroundColor: cat.color, borderColor: cat.color, color: '#FFFDF9' }
                    : { backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }
                }
              >
                {locale === 'en' ? cat.en : cat.bn}
              </button>
            ))}
          </div>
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
            const isDoneOnDate = getHabitDatesSet(habit).has(selectedDate);
            const activeStreak = getStreakForHabit(habit);
            const catMeta =
              HABIT_CATEGORIES.find((c) => c.id === (habit.category ?? 'routine')) ??
              HABIT_CATEGORIES[0];
            const isEditing = editingId === habit.id;

            return (
              <div
                key={habit.id}
                className={`rounded-2xl border p-4 transition-all duration-200 ${
                  isDoneOnDate ? '' : 'rm-card rm-card-interactive'
                }`}
                style={
                  isDoneOnDate
                    ? {
                        backgroundColor: 'var(--rm-pine-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-pine) 32%, transparent)',
                      }
                    : undefined
                }
              >
                {isEditing ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const trimmed = editTitle.trim();
                      if (!trimmed) return;
                      onUpdateHabit(habit.id, trimmed, editCategory);
                      setEditingId(null);
                    }}
                    className="space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        autoFocus
                        className="rm-input flex-1 rounded-lg px-2.5 py-1.5 text-sm"
                      />
                      <button type="submit" className="rm-btn-primary rounded-lg p-1.5" aria-label="Save">
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rm-btn-secondary rounded-lg p-1.5"
                        aria-label="Cancel"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {HABIT_CATEGORIES.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setEditCategory(cat.id)}
                          className="rounded-full border px-2 py-0.5 text-[10px] font-semibold"
                          style={
                            editCategory === cat.id
                              ? { backgroundColor: cat.color, borderColor: cat.color, color: '#FFFDF9' }
                              : { backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }
                          }
                        >
                          {locale === 'en' ? cat.en : cat.bn}
                        </button>
                      ))}
                    </div>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleHabitDate(habit.id, selectedDate)}
                      className="rm-press flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                          isDoneOnDate ? 'rm-pop' : ''
                        }`}
                        style={
                          isDoneOnDate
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
                        {isDoneOnDate && <Check className="h-4 w-4 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <span
                          className="block truncate text-sm font-semibold transition-colors"
                          style={{ color: isDoneOnDate ? 'var(--rm-pine)' : 'var(--rm-ink)' }}
                        >
                          {habit.title}
                        </span>
                        <span
                          className="text-[10px] font-semibold"
                          style={{ color: catMeta.color }}
                        >
                          {locale === 'en' ? catMeta.en : catMeta.bn}
                        </span>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`font-mono-num inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                          isDoneOnDate && activeStreak > 0 ? 'rm-pop' : ''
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
                        onClick={() => {
                          setEditingId(habit.id);
                          setEditTitle(habit.title);
                          setEditCategory(habit.category ?? 'routine');
                        }}
                        aria-label="Edit habit"
                        className="rm-press rounded-lg p-1.5 opacity-60 hover:opacity-100"
                        style={{ color: 'var(--rm-ink)' }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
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
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
