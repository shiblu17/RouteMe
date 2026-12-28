import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { pickText } from '../i18n';
import { getLocalDateKey, toLocalDateKeyFromIso } from '../timeUtils';
import type {
  ClassConfirmation,
  ClassRoutineItem,
  ExamCountdown,
  FocusSession,
  Habit,
  Locale,
  Task,
} from '../types';

const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ.', 'শুক্র', 'শনি'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface MonthlyTimelineViewProps {
  selectedDate: string;
  locale: Locale;
  tasks: Task[];
  habits: Habit[];
  focusSessions: FocusSession[];
  exams: ExamCountdown[];
  classRoutine?: ClassRoutineItem[];
  classConfirmations: ClassConfirmation[];
  onSelectDateAndOpenTimeline: (dateKey: string) => void;
}

export function MonthlyTimelineView({
  selectedDate,
  locale,
  tasks,
  habits,
  focusSessions,
  exams,
  classRoutine = [],
  classConfirmations,
  onSelectDateAndOpenTimeline,
}: MonthlyTimelineViewProps) {
  const realTodayKey = getLocalDateKey();
  const [viewYear, setViewYear] = useState(() => Number(selectedDate.slice(0, 4)) || new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (Number(selectedDate.slice(5, 7)) || new Date().getMonth() + 1) - 1);

  const monthPrefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
  const monthLabel = useMemo(() => {
    const dt = new Date(viewYear, viewMonth, 1);
    return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'bn-BD', {
      month: 'long',
      year: 'numeric',
    }).format(dt);
  }, [viewYear, viewMonth, locale]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goTodayMonth = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
  };

  const firstDayDow = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const dayCells = useMemo(() => {
    const cells: (null | {
      dateKey: string;
      dayNum: number;
      tasksTotal: number;
      tasksDone: number;
      classCount: number;
      routineCount: number;
      habitDoneCount: number;
      focusMin: number;
      hasExam: boolean;
    })[] = [];

    for (let i = 0; i < firstDayDow; i++) cells.push(null);

    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${monthPrefix}-${String(d).padStart(2, '0')}`;
      const dayTasks = tasks.filter(
        (t) =>
          (!t.recurrence || t.recurrence === 'none') &&
          (t.dueDate || toLocalDateKeyFromIso(t.createdAt, dateKey)) === dateKey,
      );
      const tasksDone = dayTasks.filter((t) => t.completed).length;
      const classCount = classConfirmations.filter((cf) => cf.date === dateKey).length;
      const cellDow = new Date(viewYear, viewMonth, d).getDay();
      const routineCount = classRoutine.filter((cr) => cr.dayOfWeek === cellDow).length;
      const habitDoneCount = habits.filter((h) =>
        h.completedDates && h.completedDates.length > 0
          ? h.completedDates.includes(dateKey)
          : h.lastCompletedDate === dateKey,
      ).length;
      const focusMin = focusSessions
        .filter((s) => s.date === dateKey)
        .reduce((sum, s) => sum + s.minutes, 0);
      const hasExam = exams.some((ex) => ex.examDate === dateKey);

      cells.push({
        dateKey,
        dayNum: d,
        tasksTotal: dayTasks.length,
        tasksDone,
        classCount,
        routineCount,
        habitDoneCount,
        focusMin,
        hasExam,
      });
    }
    return cells;
  }, [firstDayDow, daysInMonth, monthPrefix, tasks, classConfirmations, classRoutine, habits, focusSessions, exams, viewYear, viewMonth]);

  const monthTotals = useMemo(() => {
    const realCells = dayCells.filter((c): c is NonNullable<typeof c> => Boolean(c));
    return {
      tasksDone: realCells.reduce((s, c) => s + c.tasksDone, 0),
      tasksTotal: realCells.reduce((s, c) => s + c.tasksTotal, 0),
      classes: realCells.reduce((s, c) => s + c.classCount, 0),
      focusMin: realCells.reduce((s, c) => s + c.focusMin, 0),
      exams: exams.filter((ex) => ex.examDate.startsWith(monthPrefix)).length,
    };
  }, [dayCells, exams, monthPrefix]);

  const weekdays = locale === 'en' ? WEEKDAYS_EN : WEEKDAYS_BN;

  return (
    <div className="rm-card space-y-4 rounded-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h3 className="font-display text-sm font-bold">{monthLabel}</h3>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={goPrevMonth}
            aria-label="Previous month"
            className="rm-btn-secondary rm-press rounded-lg p-1.5"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={goTodayMonth}
            className="rm-btn-secondary rm-press rounded-lg px-2.5 py-1 text-[11px] font-bold"
          >
            {pickText(locale, 'আজ', 'Today')}
          </button>
          <button
            type="button"
            onClick={goNextMonth}
            aria-label="Next month"
            className="rm-btn-secondary rm-press rounded-lg p-1.5"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Month Totals Strip */}
      <div className="grid grid-cols-4 gap-2 text-center">
        {[
          {
            label: pickText(locale, 'টাস্ক', 'Tasks'),
            val: `${monthTotals.tasksDone}/${monthTotals.tasksTotal}`,
            color: 'var(--rm-brand)',
          },
          {
            label: pickText(locale, 'ক্লাস', 'Classes'),
            val: String(monthTotals.classes),
            color: 'var(--rm-ochre)',
          },
          {
            label: pickText(locale, 'ফোকাস', 'Focus'),
            val: `${monthTotals.focusMin}m`,
            color: 'var(--rm-pine)',
          },
          {
            label: pickText(locale, 'পরীক্ষা', 'Exams'),
            val: String(monthTotals.exams),
            color: '#3A6B82',
          },
        ].map((st) => (
          <div
            key={st.label}
            className="rounded-xl border px-2 py-2"
            style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
          >
            <p className="font-mono-num text-xs font-bold" style={{ color: st.color }}>
              {st.val}
            </p>
            <p className="text-[10px]" style={{ color: 'var(--rm-muted)' }}>
              {st.label}
            </p>
          </div>
        ))}
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {weekdays.map((w) => (
          <div key={w} className="text-[10px] font-bold" style={{ color: 'var(--rm-muted)' }}>
            {w}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1">
        {dayCells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} />;
          const isSelected = cell.dateKey === selectedDate;
          const isToday = cell.dateKey === realTodayKey;
          const hasActivity =
            cell.tasksTotal > 0 || cell.classCount > 0 || cell.focusMin > 0 || cell.habitDoneCount > 0;
          const allTasksDone = cell.tasksTotal > 0 && cell.tasksDone === cell.tasksTotal;

          return (
            <button
              key={cell.dateKey}
              type="button"
              onClick={() => onSelectDateAndOpenTimeline(cell.dateKey)}
              className="rm-press flex min-h-[52px] flex-col items-center justify-between rounded-xl border px-1 py-1.5 text-center transition"
              style={{
                backgroundColor: isSelected
                  ? 'var(--rm-brand-soft)'
                  : cell.hasExam
                    ? 'color-mix(in srgb, var(--rm-brand) 10%, var(--rm-paper))'
                    : hasActivity
                      ? 'var(--rm-paper)'
                      : 'transparent',
                borderColor: isSelected
                  ? 'var(--rm-brand)'
                  : cell.hasExam
                    ? 'var(--rm-brand)'
                    : isToday
                      ? 'var(--rm-ink)'
                      : 'var(--rm-line)',
              }}
            >
              <span
                className="font-mono-num text-[11px] font-bold leading-none"
                style={{
                  color: isSelected || cell.hasExam ? 'var(--rm-brand)' : isToday ? 'var(--rm-ink)' : 'var(--rm-ink)',
                }}
              >
                {cell.dayNum}
              </span>

              <div className="flex flex-wrap items-center justify-center gap-0.5">
                {cell.tasksTotal > 0 && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: allTasksDone ? 'var(--rm-pine)' : 'var(--rm-brand)' }}
                    title={`Tasks: ${cell.tasksDone}/${cell.tasksTotal}`}
                  />
                )}
                {(cell.classCount > 0 || cell.routineCount > 0) && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--rm-ochre)',
                      opacity: cell.classCount > 0 ? 1 : 0.4,
                    }}
                    title={
                      cell.classCount > 0
                        ? `Confirmed classes: ${cell.classCount}`
                        : `Scheduled routine: ${cell.routineCount}`
                    }
                  />
                )}
                {cell.focusMin > 0 && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: 'var(--rm-pine)' }}
                    title={`Focus: ${cell.focusMin}m`}
                  />
                )}
                {cell.hasExam && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: '#C84B31' }}
                    title="Exam Day"
                  />
                )}
              </div>

              {cell.tasksTotal > 0 || cell.classCount > 0 ? (
                <span className="font-mono-num text-[9px] leading-none" style={{ color: 'var(--rm-muted)' }}>
                  {cell.tasksTotal + cell.classCount}
                </span>
              ) : (
                <span className="h-[9px]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5 text-[10px]" style={{ borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--rm-brand)' }} />
            {pickText(locale, 'টাস্ক/পরীক্ষা', 'Tasks/Exam')}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--rm-ochre)' }} />
            {pickText(locale, 'ক্লাস', 'Classes')}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--rm-pine)' }} />
            {pickText(locale, 'সম্পন্ন/ফোকাস', 'Done/Focus')}
          </span>
        </div>
        <span>{pickText(locale, 'তারিখে ট্যাপ → টাইমলাইন', 'Tap a date → Timeline')}</span>
      </div>
    </div>
  );
}
