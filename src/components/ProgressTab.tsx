import { AlarmClock, BarChart3, BookOpen, CheckSquare, Flame, Navigation } from 'lucide-react';
import { getLocalDateKey, getYesterdayDateKey } from '../storage';
import type { AlarmItem, Habit, RouteStop, StudyMilestone, Task } from '../types';

interface ProgressTabProps {
  tasks: Task[];
  habits: Habit[];
  routeStops: RouteStop[];
  alarms: AlarmItem[];
  milestones: StudyMilestone[];
}

export function ProgressTab({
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

  const cards = [
    {
      label: 'আজকের কাজ',
      value: `${tasksDone} / ${tasks.length}`,
      pct: tasksPct,
      icon: CheckSquare,
      color: 'var(--rm-brand)',
    },
    {
      label: 'ডেইলি রুটিন',
      value: `${habitsDoneToday} / ${habits.length}`,
      pct: habitsPct,
      icon: Flame,
      color: 'var(--rm-pine)',
    },
    {
      label: 'রুট স্টপ',
      value: `${stopsDone} / ${routeStops.length}`,
      pct: stopsPct,
      icon: Navigation,
      color: 'var(--rm-ochre)',
    },
    {
      label: 'স্টাডি মাইলস্টোন',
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
          <div>
            <div className="flex items-center gap-2 text-[#D6CEC2]">
              <BarChart3 className="h-4 w-4" />
              <span className="text-xs font-medium tracking-wide uppercase">
                ওভারঅল প্রোগ্রেস স্কোর
              </span>
            </div>
            <p className="font-display mt-1 text-4xl font-bold">{overallScore}%</p>
          </div>
          <div className="space-y-1.5 text-right text-xs text-[#E8E1D6]">
            <p className="font-mono-num flex items-center justify-end gap-1.5">
              <AlarmClock className="h-3.5 w-3.5" style={{ color: '#E88B72' }} />
              অ্যালার্ম সলভ: {totalAlarmsSolved} বার
            </p>
            <p className="font-mono-num flex items-center justify-end gap-1.5">
              <Flame className="h-3.5 w-3.5" style={{ color: '#E5B869' }} />
              সর্বোচ্চ স্ট্রিক: {maxStreak} দিন
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rm-card rounded-2xl p-4">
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
                  className="h-full rounded-full transition-all duration-300"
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
