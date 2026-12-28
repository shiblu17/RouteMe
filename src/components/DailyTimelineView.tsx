import {
  AlarmClock,
  BookOpen,
  CalendarClock,
  Check,
  Clock,
  Flame,
  Layers,
  Navigation,
} from 'lucide-react';
import { TIME_BLOCKS } from '../constants';
import { TIME_BLOCK_LABELS, pickText } from '../i18n';
import { formatClockTime } from '../timeUtils';
import type {
  AlarmItem,
  ClockFormat,
  ExamCountdown,
  Flashcard,
  Habit,
  Locale,
  RouteStop,
  StudyMilestone,
  Task,
  TimeBlock,
} from '../types';

interface DailyTimelineViewProps {
  selectedDate: string;
  locale: Locale;
  clockFormat: ClockFormat;
  tasks: Task[];
  alarms: AlarmItem[];
  milestones: StudyMilestone[];
  habits: Habit[];
  routeStops: RouteStop[];
  exams: ExamCountdown[];
  flashcards: Flashcard[];
  onToggleTask: (id: string) => void;
  onToggleHabitDate: (habitId: string, dateKey: string) => void;
  onToggleStop: (stopId: string) => void;
}

function getTimeBlockFromClock(timeStr: string): TimeBlock {
  const hour = Number(timeStr.split(':')[0] || 0);
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

function formatMinutes(min: number, locale: Locale): string {
  if (min <= 0) return locale === 'en' ? '0m' : '০ মি.';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return locale === 'en' ? `${m}m` : `${m} মি.`;
  if (m === 0) return locale === 'en' ? `${h}h` : `${h} ঘ.`;
  return locale === 'en' ? `${h}h ${m}m` : `${h} ঘ. ${m} মি.`;
}

export function DailyTimelineView({
  selectedDate,
  locale,
  clockFormat,
  tasks,
  alarms,
  milestones,
  habits,
  routeStops,
  exams,
  flashcards,
  onToggleTask,
  onToggleHabitDate,
  onToggleStop,
}: DailyTimelineViewProps) {
  const [y, m, d] = selectedDate.split('-').map(Number);
  const dow = new Date(y, (m || 1) - 1, d || 1).getDay();

  const matchingAlarms = alarms.filter(
    (a) => a.enabled && (!a.repeatDays || a.repeatDays.length === 0 || a.repeatDays.includes(dow)),
  );

  const totalPlannedMin = tasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
  const examsToday = exams.filter((ex) => ex.examDate === selectedDate);
  const dueFlashcardsCount = flashcards.filter((c) => c.nextReviewDate <= selectedDate).length;

  const isHabitDoneOn = (h: Habit, dateKey: string) => {
    if (h.completedDates && h.completedDates.length > 0) {
      return h.completedDates.includes(dateKey);
    }
    return h.lastCompletedDate === dateKey;
  };

  const habitsDoneCount = habits.filter((h) => isHabitDoneOn(h, selectedDate)).length;
  const stopsDoneCount = routeStops.filter((s) => s.completed).length;

  return (
    <div className="rm-card space-y-5 rounded-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h3 className="font-display text-sm font-bold">
            {pickText(locale, 'সকাল → রাত অল-ইন-ওয়ান টাইমলাইন', 'All-in-One Daily Timeline')}
          </h3>
        </div>
        <div className="flex items-center gap-2">
          {totalPlannedMin > 0 && (
            <span
              className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: 'var(--rm-surface)', color: 'var(--rm-ink)' }}
            >
              {pickText(locale, 'প্ল্যানড:', 'Planned:')} {formatMinutes(totalPlannedMin, locale)}
            </span>
          )}
          <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--rm-muted)' }}>
            {selectedDate}
          </span>
        </div>
      </div>

      {/* Exam & Flashcard Top Alerts for selectedDate */}
      {(examsToday.length > 0 || dueFlashcardsCount > 0) && (
        <div className="flex flex-wrap gap-2">
          {examsToday.map((ex) => (
            <div
              key={ex.id}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold"
              style={{
                backgroundColor: 'var(--rm-brand-soft)',
                borderColor: 'color-mix(in srgb, var(--rm-brand) 38%, transparent)',
                color: 'var(--rm-brand)',
              }}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>
                {pickText(locale, `পরীক্ষা: ${ex.title}`, `Exam Today: ${ex.title}`)}
              </span>
            </div>
          ))}
          {dueFlashcardsCount > 0 && (
            <div
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--rm-pine-soft)',
                borderColor: 'color-mix(in srgb, var(--rm-pine) 35%, transparent)',
                color: 'var(--rm-pine)',
              }}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                {pickText(
                  locale,
                  `রিভিশন ফ্ল্যাশকার্ড বাকি: ${dueFlashcardsCount}টি`,
                  `Flashcards due: ${dueFlashcardsCount}`,
                )}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Time Block Stream */}
      <div className="relative space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-[11px] top-3 border-l-2 border-dashed"
          style={{ borderColor: 'color-mix(in srgb, var(--rm-brand) 32%, transparent)' }}
        />

        {TIME_BLOCKS.map((tb) => {
          const Icon = tb.icon;
          const blockAlarms = matchingAlarms
            .filter((a) => getTimeBlockFromClock(a.time) === tb.id)
            .sort((a, b) => a.time.localeCompare(b.time));
          const blockTasks = tasks
            .filter((t) => {
              if (t.scheduledTime) return getTimeBlockFromClock(t.scheduledTime) === tb.id;
              return t.timeBlock === tb.id;
            })
            .sort((a, b) => {
              if (a.scheduledTime && b.scheduledTime) {
                return a.scheduledTime.localeCompare(b.scheduledTime);
              }
              if (a.scheduledTime) return -1;
              if (b.scheduledTime) return 1;
              return 0;
            });
          const blockStudy = milestones
            .filter((ms) => getTimeBlockFromClock(ms.scheduledTime) === tb.id)
            .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
          const hasAny = blockAlarms.length + blockTasks.length + blockStudy.length > 0;

          return (
            <div key={tb.id} className="relative pl-8">
              <span
                className="absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2"
                style={{
                  backgroundColor: hasAny ? 'var(--rm-brand)' : 'var(--rm-card)',
                  borderColor: hasAny ? 'var(--rm-brand)' : 'var(--rm-line)',
                  color: hasAny ? '#FFFDF9' : 'var(--rm-muted)',
                }}
              >
                <Icon className="h-3 w-3" />
              </span>

              <div className="space-y-2">
                <p
                  className="text-xs font-bold uppercase tracking-wider"
                  style={{ color: 'var(--rm-muted)' }}
                >
                  {TIME_BLOCK_LABELS[locale][tb.id]}
                </p>

                {!hasAny ? (
                  <p
                    className="text-[11px] italic"
                    style={{ color: 'var(--rm-muted)', opacity: 0.65 }}
                  >
                    {pickText(locale, 'কিছু সেট করা নেই', 'Free slot')}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {blockAlarms.map((alarm) => (
                      <div
                        key={`al-${alarm.id}`}
                        className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--rm-ochre-soft)',
                          borderColor: 'color-mix(in srgb, var(--rm-ochre) 32%, transparent)',
                        }}
                      >
                        <AlarmClock
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--rm-ochre)' }}
                        />
                        <span
                          className="font-mono-num font-bold"
                          style={{ color: 'var(--rm-ochre)' }}
                        >
                          {formatClockTime(alarm.time, clockFormat)}
                        </span>
                        <span className="truncate font-medium">{alarm.label}</span>
                      </div>
                    ))}

                    {blockTasks.map((task) => (
                      <button
                        key={`tk-${task.id}`}
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition"
                        style={{
                          backgroundColor: task.completed
                            ? 'var(--rm-pine-soft)'
                            : 'var(--rm-paper)',
                          borderColor: 'var(--rm-line)',
                        }}
                      >
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                          style={
                            task.completed
                              ? {
                                  backgroundColor: 'var(--rm-pine)',
                                  borderColor: 'var(--rm-pine)',
                                  color: '#FFFDF9',
                                }
                              : {
                                  borderColor: 'var(--rm-line)',
                                  backgroundColor: 'var(--rm-card)',
                                }
                          }
                        >
                          {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        {task.scheduledTime && (
                          <span
                            className="font-mono-num shrink-0 font-bold"
                            style={{ color: 'var(--rm-brand)' }}
                          >
                            {formatClockTime(task.scheduledTime, clockFormat)}
                          </span>
                        )}
                        <span
                          className={`min-w-0 flex-1 truncate font-medium ${
                            task.completed ? 'line-through opacity-60' : ''
                          }`}
                        >
                          {task.title}
                        </span>
                        {task.estimatedMinutes && (
                          <span
                            className="font-mono-num shrink-0 rounded px-1.5 py-0.5 text-[10px]"
                            style={{
                              backgroundColor: 'var(--rm-surface)',
                              color: 'var(--rm-muted)',
                            }}
                          >
                            {task.estimatedMinutes}m
                          </span>
                        )}
                      </button>
                    ))}

                    {blockStudy.map((ms) => (
                      <div
                        key={`st-${ms.id}`}
                        className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--rm-brand-soft)',
                          borderColor: 'color-mix(in srgb, var(--rm-brand) 28%, transparent)',
                        }}
                      >
                        <BookOpen
                          className="h-3.5 w-3.5 shrink-0"
                          style={{ color: 'var(--rm-brand)' }}
                        />
                        <span
                          className="font-mono-num font-bold"
                          style={{ color: 'var(--rm-brand)' }}
                        >
                          {formatClockTime(ms.scheduledTime, clockFormat)}
                        </span>
                        <span className="truncate font-medium">
                          {ms.subject}: {ms.chapter}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Synced Habits for selectedDate */}
      {habits.length > 0 && (
        <div
          className="space-y-2 border-t pt-4"
          style={{ borderColor: 'var(--rm-line)' }}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <Flame className="h-3.5 w-3.5" style={{ color: 'var(--rm-pine)' }} />
              {pickText(locale, 'এই দিনের হ্যাবিট', 'Habits for this date')}
            </span>
            <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              {habitsDoneCount}/{habits.length}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {habits.map((h) => {
              const done = isHabitDoneOn(h, selectedDate);
              return (
                <button
                  key={`hb-${h.id}`}
                  type="button"
                  onClick={() => onToggleHabitDate(h.id, selectedDate)}
                  className="flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition"
                  style={{
                    backgroundColor: done ? 'var(--rm-pine-soft)' : 'var(--rm-paper)',
                    borderColor: 'var(--rm-line)',
                  }}
                >
                  <span
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                    style={
                      done
                        ? {
                            backgroundColor: 'var(--rm-pine)',
                            borderColor: 'var(--rm-pine)',
                            color: '#FFFDF9',
                          }
                        : { borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-card)' }
                    }
                  >
                    {done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </span>
                  <span className={`truncate font-medium ${done ? 'line-through opacity-60' : ''}`}>
                    {h.title}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Synced Route Stops for selectedDate */}
      {routeStops.length > 0 && (
        <div
          className="space-y-2 border-t pt-4"
          style={{ borderColor: 'var(--rm-line)' }}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold">
              <Navigation className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
              {pickText(locale, 'এই দিনের রুট স্টপ', 'Route Stops')}
            </span>
            <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              {stopsDoneCount}/{routeStops.length}
            </span>
          </div>
          <div className="space-y-1.5">
            {routeStops.map((s) => (
              <button
                key={`rs-${s.id}`}
                type="button"
                onClick={() => onToggleStop(s.id)}
                className="flex w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition"
                style={{
                  backgroundColor: s.completed ? 'var(--rm-pine-soft)' : 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                }}
              >
                <span
                  className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                  style={
                    s.completed
                      ? {
                          backgroundColor: 'var(--rm-pine)',
                          borderColor: 'var(--rm-pine)',
                          color: '#FFFDF9',
                        }
                      : { borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-card)' }
                  }
                >
                  {s.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>
                <span className={`truncate font-medium ${s.completed ? 'line-through opacity-60' : ''}`}>
                  {s.title}
                </span>
                <span className="ml-auto truncate text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                  {s.location}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
