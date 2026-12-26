import { AlarmClock, BarChart3, BookOpen, CheckSquare, Flame, Navigation } from 'lucide-react';
import { pickText } from '../i18n';
import { getLocalDateKey, getYesterdayDateKey } from '../storage';
import type { AlarmItem, Habit, Locale, RouteStop, StudyMilestone, Task } from '../types';

interface ProgressTabProps {
  locale: Locale;
  tasks: Task[];
  habits: Habit[];
  routeStops: RouteStop[];
  alarms: AlarmItem[];
  milestones: StudyMilestone[];
}

export function ProgressTab({
  locale,
  tasks,
  habits,
  routeStops,
  alarms,
  milestones,
}: ProgressTabProps) {
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayDateKey();

  const tasksDone = tasks.filter((t) => t.completed).length;
  const tasksPct = tasks.length === 0 ? 0 : Math.round((tasksDone / tasks.length) * 100);

  const habitsDoneToday = habits.filter((h) => h.lastCompletedDate === todayKey).length;
  const habitsPct = habits.length === 0 ? 0 : Math.round((habitsDoneToday / habits.length) * 100);
  const maxStreak = habits.reduce((max, h) => {
    const active = h.lastCompletedDate === todayKey || h.lastCompletedDate === yesterdayKey ? h.streak : 0;
    return Math.max(max, active);
  }, 0);

  const stopsDone = routeStops.filter((s) => s.completed).length;
  const stopsPct = routeStops.length === 0 ? 0 : Math.round((stopsDone / routeStops.length) * 100);

  const studyDone = milestones.filter((m) => m.completed).length;
  const studyPct = milestones.length === 0 ? 0 : Math.round((studyDone / milestones.length) * 100);

  const totalAlarmsSolved = alarms.reduce((sum, a) => sum + a.solvedCount, 0);

  const overallScore = Math.round((tasksPct + habitsPct + stopsPct + studyPct) / 4);

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (overallScore / 100) * circumference;

  const cards = [
    {
      label: pickText(locale, 'আজকের কাজ', 'Today’s Tasks'),
      value: `${tasksDone} / ${tasks.length}`,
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
      value: `${stopsDone} / ${routeStops.length}`,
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
    </div>
  );
}
