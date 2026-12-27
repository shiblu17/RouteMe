import {
  AlarmClock,
  BarChart3,
  BookOpen,
  CheckSquare,
  Download,
  Flame,
  Loader2,
  Navigation,
  NotebookPen,
  Plus,
  Sparkles,
  Target,
  Timer,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { fetchMoodInsightApi } from '../api';
import { pickText } from '../i18n';
import { getLocalDateKey, getYesterdayDateKey } from '../storage';
import { toLocalDateKeyFromIso } from '../timeUtils';
import { AccountabilityCard } from './AccountabilityCard';
import type {
  AlarmItem,
  DailyReflection,
  FocusSession,
  Habit,
  Locale,
  MoodLevel,
  MonthlyGoal,
  RouteStop,
  StudyMilestone,
  Task,
} from '../types';

interface ProgressTabProps {
  locale: Locale;
  authToken: string | null;
  selectedDate: string;
  tasks: Task[];
  habits: Habit[];
  routeStops: RouteStop[];
  alarms: AlarmItem[];
  milestones: StudyMilestone[];
  focusSessions: FocusSession[];
  focusDailyGoalMin: number;
  reflections: Record<string, DailyReflection>;
  monthlyGoals: MonthlyGoal[];
  onChangeFocusGoal: (minutes: number) => void;
  onSaveReflection: (dateKey: string, wentWell: string, tomorrow: string, mood?: MoodLevel) => void;
  onAddMonthlyGoal: (title: string, target: number) => void;
  onStepMonthlyGoal: (id: string, delta: number) => void;
  onDeleteMonthlyGoal: (id: string) => void;
}

export function ProgressTab({
  locale,
  authToken,
  selectedDate,
  tasks,
  habits,
  routeStops,
  alarms,
  milestones,
  focusSessions,
  focusDailyGoalMin,
  reflections,
  monthlyGoals,
  onChangeFocusGoal,
  onSaveReflection,
  onAddMonthlyGoal,
  onStepMonthlyGoal,
  onDeleteMonthlyGoal,
}: ProgressTabProps) {
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('3');
  const [moodInsight, setMoodInsight] = useState<string | null>(null);
  const [moodInsightLoading, setMoodInsightLoading] = useState(false);
  const currentMonthKey = selectedDate.slice(0, 7);
  const monthGoals = monthlyGoals.filter((g) => g.monthKey === currentMonthKey);
  const todayKey = selectedDate;
  const realTodayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();

  const isHabitDoneOn = (h: Habit, dateKey: string) => {
    if (h.completedDates && h.completedDates.length > 0) {
      return h.completedDates.includes(dateKey);
    }
    return h.lastCompletedDate === dateKey;
  };

  const dayTasks = tasks.filter((t) => {
    if (t.recurrence && t.recurrence !== 'none') return true;
    return (t.dueDate || toLocalDateKeyFromIso(t.createdAt, todayKey)) === todayKey;
  });

  const dayStops = routeStops.filter((s) => (s.date || realTodayKey) === todayKey);

  const todayFocusMin = focusSessions
    .filter((s) => s.date === todayKey)
    .reduce((sum, s) => sum + s.minutes, 0);
  const focusGoalPct =
    focusDailyGoalMin === 0 ? 0 : Math.min(100, Math.round((todayFocusMin / focusDailyGoalMin) * 100));

  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const [sy, sm, sd] = todayKey.split('-').map(Number);
    const d = new Date(sy, (sm || 1) - 1, sd || 1);
    d.setDate(d.getDate() - (6 - i));
    const key = getLocalDateKey(d);
    const label = new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'bn-BD', {
      weekday: 'short',
    }).format(d);
    const mins = focusSessions
      .filter((s) => s.date === key)
      .reduce((sum, s) => sum + s.minutes, 0);
    const dt = tasks.filter((t) => {
      if (t.recurrence && t.recurrence !== 'none') return true;
      return (t.dueDate || toLocalDateKeyFromIso(t.createdAt, key)) === key;
    });
    const dtDone = dt.filter((t) =>
      t.recurrence && t.recurrence !== 'none' ? t.lastCompletedDate === key : t.completed,
    ).length;
    const dtPct = dt.length === 0 ? 0 : Math.round((dtDone / dt.length) * 100);
    const dhDone = habits.filter((h) => isHabitDoneOn(h, key)).length;
    const dhPct = habits.length === 0 ? 0 : Math.round((dhDone / habits.length) * 100);
    const focusPct = focusDailyGoalMin === 0 ? 0 : Math.min(100, Math.round((mins / focusDailyGoalMin) * 100));
    const dayScore = Math.round((dtPct + dhPct + focusPct) / 3);
    return { key, label, mins, score: dayScore, today: key === todayKey };
  });
  const maxDayMins = Math.max(focusDailyGoalMin, ...last7Days.map((d) => d.mins), 30);
  const weeklyFocusMin = last7Days.reduce((sum, d) => sum + d.mins, 0);

  const last30Days = Array.from({ length: 30 }, (_, i) => {
    const [sy, sm, sd] = todayKey.split('-').map(Number);
    const d = new Date(sy, (sm || 1) - 1, sd || 1);
    d.setDate(d.getDate() - (29 - i));
    const key = getLocalDateKey(d);
    const mins = focusSessions
      .filter((s) => s.date === key)
      .reduce((sum, s) => sum + s.minutes, 0);
    const dt = tasks.filter((t) => {
      if (t.recurrence && t.recurrence !== 'none') return true;
      return (t.dueDate || toLocalDateKeyFromIso(t.createdAt, key)) === key;
    });
    const dtDone = dt.filter((t) =>
      t.recurrence && t.recurrence !== 'none' ? t.lastCompletedDate === key : t.completed,
    ).length;
    const dtPct = dt.length === 0 ? 0 : Math.round((dtDone / dt.length) * 100);
    const dhDone = habits.filter((h) => isHabitDoneOn(h, key)).length;
    const dhPct = habits.length === 0 ? 0 : Math.round((dhDone / habits.length) * 100);
    const fPct = focusDailyGoalMin === 0 ? 0 : Math.min(100, Math.round((mins / focusDailyGoalMin) * 100));
    const score = Math.round((dtPct + dhPct + fPct) / 3);
    return { key, score };
  });

  const handleDownloadWeeklyCard = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 500;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#1C1917';
    ctx.fillRect(0, 0, 900, 500);
    ctx.fillStyle = '#C84B31';
    ctx.fillRect(0, 0, 900, 10);

    ctx.fillStyle = '#E88B72';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('ROUTEME • WEEKLY REPORT CARD', 48, 66);

    ctx.fillStyle = '#FFFDF9';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(`${overallScore}% Overall Score`, 48, 128);

    ctx.fillStyle = '#B9AFA2';
    ctx.font = '20px sans-serif';
    ctx.fillText(`Date: ${todayKey}  |  Best Streak: ${maxStreak}d  |  Weekly Focus: ${weeklyFocusMin}m`, 48, 168);

    // 7-day bars
    const barBaseY = 410;
    const barMaxH = 175;
    last7Days.forEach((b, i) => {
      const x = 48 + i * 116;
      const h = Math.max(12, Math.round((b.score / 100) * barMaxH));
      ctx.fillStyle = 'rgba(255,253,249,0.12)';
      ctx.fillRect(x, barBaseY - barMaxH, 76, barMaxH);
      ctx.fillStyle = b.today ? '#C84B31' : '#2D6A4F';
      ctx.fillRect(x, barBaseY - h, 76, h);
      ctx.fillStyle = '#FFFDF9';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(`${b.score}%`, x + 18, barBaseY - h - 10);
      ctx.fillStyle = '#D6CEC2';
      ctx.font = '16px sans-serif';
      ctx.fillText(b.label, x + 18, barBaseY + 28);
    });

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `routeme-weekly-${todayKey}.png`;
    a.click();
  };

  const todayReflection = reflections[todayKey] ?? { wentWell: '', tomorrow: '', mood: undefined, updatedAt: '' };

  const handleLoadMoodInsight = async () => {
    if (moodInsightLoading) return;
    setMoodInsightLoading(true);
    try {
      const entries = last7Days
        .map((d) => ({
          date: d.key,
          mood: reflections[d.key]?.mood || '',
          focusMin: d.mins,
          tasksDone: tasks.filter((t) => (t.dueDate || toLocalDateKeyFromIso(t.createdAt, d.key)) === d.key && t.completed).length,
        }))
        .filter((e) => e.mood);
      const res = await fetchMoodInsightApi({ locale, entries });
      setMoodInsight(res.insight);
    } catch {
      setMoodInsight(null);
    } finally {
      setMoodInsightLoading(false);
    }
  };

  const tasksDone = dayTasks.filter((t) => t.completed).length;
  const tasksPct = dayTasks.length === 0 ? 0 : Math.round((tasksDone / dayTasks.length) * 100);

  const habitsDoneToday = habits.filter((h) => isHabitDoneOn(h, todayKey)).length;
  const habitsPct = habits.length === 0 ? 0 : Math.round((habitsDoneToday / habits.length) * 100);
  const maxStreak = habits.reduce((max, h) => {
    const active = h.lastCompletedDate === realTodayKey || h.lastCompletedDate === yesterdayKey ? h.streak : 0;
    return Math.max(max, active);
  }, 0);

  const stopsDone = dayStops.filter((s) => s.completed).length;
  const stopsPct = dayStops.length === 0 ? 0 : Math.round((stopsDone / dayStops.length) * 100);

  const studyDone = milestones.filter((m) => m.completed).length;
  const studyPct = milestones.length === 0 ? 0 : Math.round((studyDone / milestones.length) * 100);

  const totalAlarmsSolved = alarms.reduce((sum, a) => sum + a.solvedCount, 0);
  const totalDistractions = focusSessions.reduce((sum, s) => sum + (s.distractions ?? 0), 0);

  const overallScore = Math.round((tasksPct + habitsPct + stopsPct + focusGoalPct) / 4);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (overallScore / 100) * circumference;

  const cards = [
    {
      label: pickText(locale, 'কাজ', 'Tasks'),
      value: `${tasksDone} / ${dayTasks.length}`,
      pct: tasksPct,
      icon: CheckSquare,
      color: 'var(--rm-brand)',
    },
    {
      label: pickText(locale, 'ডেইলি রুটিন', 'Daily Habits'),
      value: `${habitsDoneToday} / ${habits.length}`,
      pct: habitsPct,
      icon: Flame,
      color: 'var(--rm-pine)',
    },
    {
      label: pickText(locale, 'রুট স্টপ', 'Route Stops'),
      value: `${stopsDone} / ${dayStops.length}`,
      pct: stopsPct,
      icon: Navigation,
      color: 'var(--rm-ochre)',
    },
    {
      label: pickText(locale, 'স্টাডি মাইলস্টোন', 'Study Milestones'),
      value: `${studyDone} / ${milestones.length}`,
      pct: studyPct,
      icon: BookOpen,
      color: '#3A6B82',
    },
  ];

  return (
    <div className="space-y-4">
      <div
        className="relative overflow-hidden rounded-2xl p-5 text-[#FFFDF9] shadow-sm sm:p-6"
        style={{ backgroundColor: '#1C1917' }}
      >
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-25"
          style={{ backgroundColor: 'var(--rm-brand)' }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 84 84">
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,253,249,0.14)"
                  strokeWidth="6"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="#E88B72"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-700 ease-out"
                />
              </svg>
              <span className="font-mono-num absolute text-sm font-bold">{overallScore}%</span>
            </div>
            <div>
              <div className="flex items-center gap-2 text-[#D6CEC2]">
                <BarChart3 className="h-4 w-4" />
                <span className="text-xs font-medium tracking-wide uppercase">
                  {pickText(locale, 'ওভারঅল প্রোগ্রেস স্কোর', 'Overall Score')}
                </span>
              </div>
              <p className="font-display mt-0.5 text-3xl font-bold sm:text-4xl">{overallScore}%</p>
            </div>
          </div>

          <div className="space-y-1.5 text-right text-xs text-[#E8E1D6]">
            <p className="font-mono-num flex items-center justify-end gap-1.5">
              <AlarmClock className="h-3.5 w-3.5" style={{ color: '#E88B72' }} />
              {pickText(locale, 'অ্যালার্ম সলভ:', 'Alarms solved:')} {totalAlarmsSolved}
            </p>
            <p className="font-mono-num flex items-center justify-end gap-1.5">
              <Flame className="h-3.5 w-3.5" style={{ color: '#E5B869' }} />
              {pickText(locale, 'সর্বোচ্চ স্ট্রিক:', 'Best streak:')} {maxStreak}{' '}
              {pickText(locale, 'দিন', 'd')}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rm-card rm-card-interactive rounded-2xl p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Icon className="h-4 w-4" style={{ color: card.color }} />
                  {card.label}
                </span>
                <span className="font-mono-num text-xs font-bold">
                  {card.value} ({card.pct}%)
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full"
                style={{ backgroundColor: 'var(--rm-surface)' }}
              >
                <div
                  className="rm-bar-fill h-full rounded-full"
                  style={{ width: `${card.pct}%`, backgroundColor: card.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Focus Session History & Goal */}
      <div className="rm-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
            <h3 className="font-display text-sm font-bold">
              {pickText(locale, 'ফোকাস সময় ও লক্ষ্য', 'Focus Time & Goal')}
            </h3>
          </div>
          <div className="flex items-center gap-1">
            {[60, 90, 120].map((goal) => (
              <button
                key={goal}
                type="button"
                onClick={() => onChangeFocusGoal(goal)}
                className="font-mono-num rounded-md border px-2 py-0.5 text-[10px] font-bold"
                style={
                  focusDailyGoalMin === goal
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
                {goal}m
              </button>
            ))}
          </div>
        </div>

        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span style={{ color: 'var(--rm-muted)' }}>
            {pickText(locale, 'আজকের ফোকাস:', 'Today:')} <strong className="font-mono-num" style={{ color: 'var(--rm-ink)' }}>{todayFocusMin} / {focusDailyGoalMin}m</strong>
          </span>
          <span className="font-mono-num text-[11px] font-semibold" style={{ color: 'var(--rm-pine)' }}>
            {pickText(locale, 'সপ্তাহ:', '7d:')} {weeklyFocusMin}m ({focusGoalPct}%)
            {totalDistractions > 0
              ? ` • ${pickText(locale, 'ব্রেক:', 'Breaks:')} ${totalDistractions}`
              : ''}
          </span>
        </div>

        <div
          className="mb-4 h-2 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--rm-surface)' }}
        >
          <div
            className="rm-bar-fill h-full rounded-full"
            style={{ width: `${focusGoalPct}%`, backgroundColor: 'var(--rm-brand)' }}
          />
        </div>

        <div className="grid h-24 grid-cols-7 items-end gap-2">
          {last7Days.map((day) => {
            const pct = Math.round((day.mins / maxDayMins) * 100);
            return (
              <div key={day.key} className="flex h-full flex-col items-center justify-end gap-1">
                <div
                  className="relative flex w-full max-w-[30px] flex-1 items-end overflow-hidden rounded-lg"
                  style={{ backgroundColor: 'var(--rm-surface)' }}
                  title={`${day.label}: ${day.mins}m`}
                >
                  <div
                    className="w-full rounded-lg transition-all duration-700 ease-out"
                    style={{
                      height: `${day.mins > 0 ? Math.max(pct, 10) : 4}%`,
                      backgroundColor: day.today ? 'var(--rm-brand)' : 'var(--rm-pine)',
                      opacity: day.mins > 0 ? (day.today ? 1 : 0.78) : 0.25,
                    }}
                  />
                </div>
                <span
                  className="font-mono-num text-[10px] font-semibold"
                  style={{ color: day.today ? 'var(--rm-brand)' : 'var(--rm-muted)' }}
                >
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Monthly Goals / OKR Tracker */}
      <div className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
            <h3 className="font-display text-sm font-bold">
              {pickText(locale, 'মাসিক লক্ষ্য (Monthly Goals)', 'Monthly Goals (OKR)')}
            </h3>
          </div>
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
            {currentMonthKey}
          </span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = goalTitle.trim();
            const tgt = Math.max(1, Number(goalTarget) || 1);
            if (!trimmed) return;
            onAddMonthlyGoal(trimmed, tgt);
            setGoalTitle('');
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            value={goalTitle}
            onChange={(e) => setGoalTitle(e.target.value)}
            placeholder={pickText(locale, 'যেমন: এই মাসে ৩টি বই শেষ করা', 'e.g. Finish 3 books this month')}
            className="rm-input min-w-[180px] flex-1 rounded-xl px-3 py-1.5 text-xs"
          />
          <input
            type="number"
            min={1}
            max={999}
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            className="rm-input font-mono-num w-16 rounded-xl px-2 py-1.5 text-center text-xs font-bold"
            aria-label="Goal target"
          />
          <button
            type="submit"
            disabled={!goalTitle.trim()}
            className="rm-btn-primary inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {pickText(locale, 'যোগ', 'Add')}
          </button>
        </form>

        {monthGoals.length > 0 && (
          <div className="space-y-2.5">
            {monthGoals.map((g) => {
              const pct = Math.min(100, Math.round((g.current / g.target) * 100));
              return (
                <div
                  key={g.id}
                  className="space-y-1.5 rounded-xl border p-3"
                  style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold">{g.title}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onStepMonthlyGoal(g.id, -1)}
                        className="rm-btn-secondary rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold"
                      >
                        -1
                      </button>
                      <span className="font-mono-num min-w-[44px] text-center text-[11px] font-bold">
                        {g.current}/{g.target}
                      </span>
                      <button
                        type="button"
                        onClick={() => onStepMonthlyGoal(g.id, 1)}
                        className="rm-btn-secondary rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteMonthlyGoal(g.id)}
                        aria-label="Delete goal"
                        className="ml-1 opacity-55 hover:opacity-100"
                        style={{ color: 'var(--rm-brand)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--rm-surface)' }}
                  >
                    <div
                      className="rm-bar-fill h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? 'var(--rm-pine)' : 'var(--rm-brand)' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Daily Reflection / Diary Note */}
      <div className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <NotebookPen className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
            <h3 className="font-display text-sm font-bold">
              {pickText(locale, 'ডেইলি রিফ্লেকশন ও এনার্জি', 'Daily Reflection & Energy')}
            </h3>
          </div>
          <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
            {todayKey}
          </span>
        </div>

        {/* 10-second Mood & Energy Picker + 7-day dots + AI Insight */}
        <div
          className="space-y-2.5 rounded-xl border p-3"
          style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold" style={{ color: 'var(--rm-muted)' }}>
              {pickText(locale, 'আজকের এনার্জি / মুড কেমন?', 'How is your energy today?')}
            </span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'high', bn: 'হাই', en: 'High', color: 'var(--rm-pine)' },
                  { id: 'medium', bn: 'মিডিয়াম', en: 'Medium', color: 'var(--rm-ochre)' },
                  { id: 'low', bn: 'লো', en: 'Low', color: 'var(--rm-brand)' },
                ] as { id: MoodLevel; bn: string; en: string; color: string }[]
              ).map((m) => {
                const active = todayReflection.mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() =>
                      onSaveReflection(todayKey, todayReflection.wentWell, todayReflection.tomorrow, m.id)
                    }
                    className="rm-press rounded-lg border px-2.5 py-1 text-[11px] font-bold transition"
                    style={
                      active
                        ? { backgroundColor: m.color, borderColor: m.color, color: '#FFFDF9' }
                        : { borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }
                    }
                  >
                    {pickText(locale, m.bn, m.en)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {last7Days.map((d) => {
                const mood = reflections[d.key]?.mood;
                const dotColor =
                  mood === 'high'
                    ? 'var(--rm-pine)'
                    : mood === 'medium'
                      ? 'var(--rm-ochre)'
                      : mood === 'low'
                        ? 'var(--rm-brand)'
                        : 'var(--rm-surface)';
                return (
                  <div key={d.key} className="flex flex-col items-center gap-0.5" title={`${d.key}: ${mood || '-'}`}>
                    <span
                      className="h-3 w-3 rounded-full border"
                      style={{
                        backgroundColor: dotColor,
                        borderColor: d.today ? 'var(--rm-ink)' : 'var(--rm-line)',
                      }}
                    />
                    <span className="text-[9px]" style={{ color: 'var(--rm-muted)' }}>
                      {d.label.slice(0, 1)}
                    </span>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleLoadMoodInsight}
              disabled={moodInsightLoading}
              className="rm-btn-secondary rm-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold disabled:opacity-60"
            >
              {moodInsightLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" style={{ color: 'var(--rm-ochre)' }} />
              )}
              {pickText(locale, 'AI এনার্জি ইনসাইট', 'AI Insight')}
            </button>
          </div>

          {moodInsight && (
            <p
              className="rounded-lg px-2.5 py-2 text-[11px] leading-relaxed"
              style={{ backgroundColor: 'var(--rm-ochre-soft)', color: 'var(--rm-ink)' }}
            >
              {moodInsight}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              className="mb-1 block text-[11px] font-semibold"
              style={{ color: 'var(--rm-muted)' }}
            >
              {pickText(locale, 'আজ কী ভালো গেল?', 'What went well today?')}
            </label>
            <textarea
              rows={3}
              value={todayReflection.wentWell}
              onChange={(e) =>
                onSaveReflection(todayKey, e.target.value, todayReflection.tomorrow, todayReflection.mood)
              }
              placeholder={pickText(locale, 'আজকের ভালো অভিজ্ঞতা লিখুন...', 'Write today’s wins...')}
              className="rm-input w-full resize-none rounded-xl p-2.5 text-xs leading-relaxed"
            />
          </div>
          <div>
            <label
              className="mb-1 block text-[11px] font-semibold"
              style={{ color: 'var(--rm-muted)' }}
            >
              {pickText(locale, 'কাল কী করতে হবে?', 'Focus for tomorrow?')}
            </label>
            <textarea
              rows={3}
              value={todayReflection.tomorrow}
              onChange={(e) =>
                onSaveReflection(todayKey, todayReflection.wentWell, e.target.value, todayReflection.mood)
              }
              placeholder={pickText(locale, 'আগামীকালের মূল লক্ষ্য...', 'Tomorrow’s main focus...')}
              className="rm-input w-full resize-none rounded-xl p-2.5 text-xs leading-relaxed"
            />
          </div>
        </div>
      </div>

      {/* Real 7-Day Activity Trend Bar Chart */}
      <div className="rm-card rounded-2xl p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold">
            {pickText(locale, 'আসল ৭ দিনের অগ্রগতি', 'Real 7-Day Activity Trend')}
          </h3>
          <button
            type="button"
            onClick={handleDownloadWeeklyCard}
            className="rm-btn-secondary rm-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
          >
            <Download className="h-3 w-3" style={{ color: 'var(--rm-brand)' }} />
            {pickText(locale, 'রিপোর্ট কার্ড (PNG)', 'Weekly Card (PNG)')}
          </button>
        </div>
        <div className="grid h-28 grid-cols-7 items-end gap-2">
          {last7Days.map((bar) => (
            <div key={bar.key} className="flex h-full flex-col items-center justify-end gap-1.5">
              <div
                className="relative flex w-full max-w-[30px] flex-1 items-end overflow-hidden rounded-lg"
                style={{ backgroundColor: 'var(--rm-surface)' }}
                title={`${bar.key}: ${bar.score}%`}
              >
                <div
                  className="w-full rounded-lg transition-all duration-700 ease-out"
                  style={{
                    height: `${bar.score > 0 ? Math.max(bar.score, 8) : 4}%`,
                    backgroundColor: bar.today ? 'var(--rm-brand)' : 'var(--rm-pine)',
                    opacity: bar.score > 0 ? (bar.today ? 1 : 0.78) : 0.25,
                  }}
                />
              </div>
              <span
                className="font-mono-num text-[10px] font-semibold"
                style={{ color: bar.today ? 'var(--rm-brand)' : 'var(--rm-muted)' }}
              >
                {bar.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 30-Day Activity Heatmap (GitHub Style) */}
      <div className="rm-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold">
            {pickText(locale, '৩০ দিনের অ্যাক্টিভিটি হিটম্যাপ', '30-Day Activity Heatmap')}
          </h3>
          <span className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
            {pickText(locale, 'গাঢ় = বেশি প্রোডাক্টিভ', 'Darker = higher score')}
          </span>
        </div>
        <div className="grid grid-cols-10 gap-1.5 sm:grid-cols-15">
          {last30Days.map((cell) => {
            const bg =
              cell.score >= 75
                ? 'var(--rm-pine)'
                : cell.score >= 45
                  ? 'color-mix(in srgb, var(--rm-pine) 65%, var(--rm-paper))'
                  : cell.score > 0
                    ? 'color-mix(in srgb, var(--rm-pine) 32%, var(--rm-paper))'
                    : 'var(--rm-surface)';
            return (
              <div
                key={cell.key}
                title={`${cell.key}: ${cell.score}%`}
                className="aspect-square rounded-md border"
                style={{
                  backgroundColor: bg,
                  borderColor: cell.key === todayKey ? 'var(--rm-brand)' : 'var(--rm-line)',
                }}
              />
            );
          })}
        </div>
      </div>

      <AccountabilityCard
        authToken={authToken}
        locale={locale}
        stats={{
          weeklyScore: overallScore,
          bestStreak: maxStreak,
          weeklyFocusMin,
          tasksDone,
          tasksTotal: dayTasks.length,
          updatedDate: todayKey,
        }}
      />
    </div>
  );
}
