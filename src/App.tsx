import {
  AlarmClock,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  ListTodo,
  Navigation,
  Repeat,
  Search,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AlarmTab } from './components/AlarmTab';
import { FocusAndNotes } from './components/FocusAndNotes';
import { HabitTracker } from './components/HabitTracker';
import { Header } from './components/Header';
import { ProgressTab } from './components/ProgressTab';
import { QuickAddForm } from './components/QuickAddForm';
import { RoutePlanner } from './components/RoutePlanner';
import { StudyTab } from './components/StudyTab';
import { TaskCard } from './components/TaskCard';
import { CATEGORIES, TIME_BLOCKS } from './constants';
import {
  getLocalDateKey,
  getYesterdayDateKey,
  loadAlarms,
  loadHabits,
  loadRouteStops,
  loadScratchpad,
  loadStudyMilestones,
  loadTasks,
  loadTheme,
  saveAlarms,
  saveHabits,
  saveRouteStops,
  saveScratchpad,
  saveStudyMilestones,
  saveTasks,
  saveTheme,
} from './storage';
import type {
  ActiveTab,
  AlarmItem,
  Category,
  Habit,
  RouteStop,
  StudyMilestone,
  Task,
  ThemeMode,
  TimeBlock,
} from './types';

const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 } as const;

const TABS: { id: ActiveTab; label: string; shortLabel: string; icon: typeof ListTodo }[] = [
  { id: 'tasks', label: 'কাজ', shortLabel: 'কাজ', icon: ListTodo },
  { id: 'alarm', label: 'অ্যালার্ম', shortLabel: 'অ্যালার্ম', icon: AlarmClock },
  { id: 'study', label: 'স্টাডি', shortLabel: 'স্টাডি', icon: BookOpen },
  { id: 'habits', label: 'রুটিন', shortLabel: 'রুটিন', icon: Repeat },
  { id: 'route', label: 'রুট', shortLabel: 'রুট', icon: Navigation },
  { id: 'focus', label: 'ফোকাস', shortLabel: 'ফোকাস', icon: Timer },
  { id: 'progress', label: 'প্রোগ্রেস', shortLabel: 'প্রোগ্রেস', icon: BarChart3 },
];

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tasks');
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [habits, setHabits] = useState<Habit[]>(loadHabits);
  const [routeStops, setRouteStops] = useState<RouteStop[]>(loadRouteStops);
  const [alarms, setAlarms] = useState<AlarmItem[]>(loadAlarms);
  const [milestones, setMilestones] = useState<StudyMilestone[]>(loadStudyMilestones);
  const [scratchpad, setScratchpad] = useState<string>(loadScratchpad);
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);

  const [selectedTimeBlock, setSelectedTimeBlock] = useState<TimeBlock | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideCompleted, setHideCompleted] = useState(false);

  useEffect(() => saveTasks(tasks), [tasks]);
  useEffect(() => saveHabits(habits), [habits]);
  useEffect(() => saveRouteStops(routeStops), [routeStops]);
  useEffect(() => saveAlarms(alarms), [alarms]);
  useEffect(() => saveStudyMilestones(milestones), [milestones]);
  useEffect(() => saveScratchpad(scratchpad), [scratchpad]);
  useEffect(() => {
    saveTheme(theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const topPriorityTasks = useMemo(() => tasks.filter((t) => t.isTopPriority), [tasks]);
  const completedCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (selectedTimeBlock !== 'all' && t.timeBlock !== selectedTimeBlock) return false;
        if (selectedCategory !== 'all' && t.category !== selectedCategory) return false;
        if (hideCompleted && t.completed) return false;
        if (query) {
          const haystack = `${t.title} ${t.location ?? ''} ${t.notes ?? ''}`.toLowerCase();
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
      });
  }, [tasks, selectedTimeBlock, selectedCategory, hideCompleted, searchQuery]);

  const makeId = () =>
    crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

  const handleAddTask = (input: Omit<Task, 'id' | 'completed' | 'createdAt'>) => {
    setTasks((prev) => [
      { ...input, id: makeId(), completed: false, createdAt: new Date().toISOString() },
      ...prev,
    ]);
  };

  const handleToggleComplete = (id: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t)));
  };

  const handleToggleTopPriority = (id: string) => {
    setTasks((prev) => {
      const target = prev.find((t) => t.id === id);
      if (!target) return prev;
      if (!target.isTopPriority && topPriorityTasks.length >= 3) return prev;
      return prev.map((t) => (t.id === id ? { ...t, isTopPriority: !t.isTopPriority } : t));
    });
  };

  const handleUpdateTitle = (id: string, title: string) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, title } : t)));
  };

  const handleDelete = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleClearCompleted = () => {
    setTasks((prev) => prev.filter((t) => !t.completed));
  };

  const handleAddHabit = (title: string) => {
    setHabits((prev) => [
      { id: makeId(), title, streak: 0, lastCompletedDate: null, createdAt: new Date().toISOString() },
      ...prev,
    ]);
  };

  const handleToggleHabitToday = (id: string) => {
    const todayKey = getLocalDateKey();
    const yesterdayKey = getYesterdayDateKey();
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        if (h.lastCompletedDate === todayKey) {
          return {
            ...h,
            streak: Math.max(0, h.streak - 1),
            lastCompletedDate: h.streak > 1 ? yesterdayKey : null,
          };
        }
        return {
          ...h,
          streak: h.lastCompletedDate === yesterdayKey ? h.streak + 1 : 1,
          lastCompletedDate: todayKey,
        };
      }),
    );
  };

  const handleAddStop = (input: Omit<RouteStop, 'id' | 'completed'>) => {
    setRouteStops((prev) => [...prev, { ...input, id: makeId(), completed: false }]);
  };

  const handleMoveStop = (id: string, direction: 'up' | 'down') => {
    setRouteStops((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      if (idx === -1) return prev;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      return next;
    });
  };

  const handleAddAlarm = (input: Omit<AlarmItem, 'id' | 'solvedCount' | 'lastTriggeredDate'>) => {
    setAlarms((prev) => [
      ...prev,
      { ...input, id: makeId(), solvedCount: 0, lastTriggeredDate: null },
    ]);
  };

  const handleMarkAlarmSolved = (id: string, dateKey: string) => {
    setAlarms((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, lastTriggeredDate: dateKey, solvedCount: a.solvedCount + 1 } : a,
      ),
    );
  };

  const handleAddMilestone = (
    input: Omit<StudyMilestone, 'id' | 'proofSubmitted' | 'quizPassed' | 'completed' | 'createdAt'>,
  ) => {
    setMilestones((prev) => [
      {
        ...input,
        id: makeId(),
        proofSubmitted: false,
        quizPassed: false,
        completed: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleMarkProof = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, proofSubmitted: true, completed: m.quizPassed } : m,
      ),
    );
  };

  const handleMarkQuiz = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, quizPassed: true, completed: true } : m,
      ),
    );
  };

  return (
    <div className="min-h-screen pb-24 sm:pb-10">
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
        <Header
          totalTasks={tasks.length}
          completedTasks={completedCount}
          theme={theme}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        />

        {/* Editorial underline navigation (tablet/desktop) */}
        <nav
          aria-label="Primary sections"
          className="hidden border-b sm:block"
          style={{ borderColor: 'var(--rm-line)' }}
        >
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="relative flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors"
                  style={{
                    color: isActive ? 'var(--rm-brand)' : 'var(--rm-muted)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                  {isActive && (
                    <span
                      className="absolute inset-x-2 bottom-[-1px] h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--rm-brand)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <main className="space-y-5">
          {activeTab === 'tasks' && (
            <div className="space-y-5">
              <QuickAddForm onAddTask={handleAddTask} topPriorityCount={topPriorityTasks.length} />

              {topPriorityTasks.length > 0 && (
                <section
                  className="rounded-2xl border p-4"
                  style={{
                    backgroundColor: 'var(--rm-ochre-soft)',
                    borderColor: 'color-mix(in srgb, var(--rm-ochre) 32%, transparent)',
                  }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
                      <h2 className="font-display text-sm font-bold tracking-tight">
                        আজকের Top {topPriorityTasks.length} Priority
                      </h2>
                    </div>
                    <span className="text-[11px] font-medium" style={{ color: 'var(--rm-ochre)' }}>
                      সর্বোচ্চ ৩টি পিন করা যায়
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {topPriorityTasks.map((task) => (
                      <TaskCard
                        key={`top-${task.id}`}
                        task={task}
                        canPinTopPriority={topPriorityTasks.length < 3}
                        onToggleComplete={handleToggleComplete}
                        onToggleTopPriority={handleToggleTopPriority}
                        onUpdateTitle={handleUpdateTitle}
                        onDelete={handleDelete}
                      />
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-3">
                <div className="rm-card flex flex-col gap-3 rounded-2xl p-3.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSelectedTimeBlock('all')}
                      className="rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
                      style={
                        selectedTimeBlock === 'all'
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
                      সব সময়
                    </button>
                    {TIME_BLOCKS.map((tb) => {
                      const active = selectedTimeBlock === tb.id;
                      return (
                        <button
                          key={tb.id}
                          type="button"
                          onClick={() => setSelectedTimeBlock(tb.id)}
                          className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition"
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
                          <span>{tb.emoji}</span>
                          <span>{tb.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <Search
                        className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                        style={{ color: 'var(--rm-muted)' }}
                      />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="কাজ বা লোকেশন খুঁজুন..."
                        className="rm-input w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value as Category | 'all')}
                        className="rm-input rounded-xl px-3 py-2 text-xs font-medium"
                      >
                        <option value="all">সব ক্যাটাগরি</option>
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setHideCompleted((prev) => !prev)}
                        className="rm-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium"
                      >
                        {hideCompleted ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        <span>{hideCompleted ? 'দেখান' : 'লুকান'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {filteredTasks.length === 0 ? (
                    <div
                      className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center"
                      style={{
                        borderColor: 'var(--rm-line)',
                        backgroundColor: 'color-mix(in srgb, var(--rm-card) 55%, transparent)',
                      }}
                    >
                      <CheckCircle2 className="mb-2 h-8 w-8 opacity-35" style={{ color: 'var(--rm-muted)' }} />
                      <p className="text-sm font-medium" style={{ color: 'var(--rm-muted)' }}>
                        এই ফিল্টারে কোনো কাজ পাওয়া যায়নি
                      </p>
                    </div>
                  ) : (
                    filteredTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        canPinTopPriority={topPriorityTasks.length < 3}
                        onToggleComplete={handleToggleComplete}
                        onToggleTopPriority={handleToggleTopPriority}
                        onUpdateTitle={handleUpdateTitle}
                        onDelete={handleDelete}
                      />
                    ))
                  )}
                </div>
              </section>

              {completedCount > 0 && (
                <footer className="flex items-center justify-between pt-1 text-xs" style={{ color: 'var(--rm-muted)' }}>
                  <span>মোট {completedCount}টি কাজ সম্পন্ন হয়েছে</span>
                  <button
                    type="button"
                    onClick={handleClearCompleted}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold transition hover:opacity-80"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    সম্পন্ন কাজ মুছুন
                  </button>
                </footer>
              )}
            </div>
          )}

          {activeTab === 'alarm' && (
            <AlarmTab
              alarms={alarms}
              onAddAlarm={handleAddAlarm}
              onToggleAlarm={(id) =>
                setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)))
              }
              onDeleteAlarm={(id) => setAlarms((prev) => prev.filter((a) => a.id !== id))}
              onMarkSolved={handleMarkAlarmSolved}
            />
          )}

          {activeTab === 'study' && (
            <StudyTab
              milestones={milestones}
              onAddMilestone={handleAddMilestone}
              onMarkProofSubmitted={handleMarkProof}
              onMarkQuizPassed={handleMarkQuiz}
              onDeleteMilestone={(id) => setMilestones((prev) => prev.filter((m) => m.id !== id))}
            />
          )}

          {activeTab === 'habits' && (
            <HabitTracker
              habits={habits}
              onAddHabit={handleAddHabit}
              onToggleHabitToday={handleToggleHabitToday}
              onDeleteHabit={(id) => setHabits((prev) => prev.filter((h) => h.id !== id))}
            />
          )}

          {activeTab === 'route' && (
            <RoutePlanner
              stops={routeStops}
              onAddStop={handleAddStop}
              onToggleStop={(id) =>
                setRouteStops((prev) =>
                  prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
                )
              }
              onMoveStop={handleMoveStop}
              onDeleteStop={(id) => setRouteStops((prev) => prev.filter((s) => s.id !== id))}
              onResetStops={() => setRouteStops((prev) => prev.map((s) => ({ ...s, completed: false })))}
            />
          )}

          {activeTab === 'focus' && (
            <FocusAndNotes scratchpad={scratchpad} onChangeScratchpad={setScratchpad} />
          )}

          {activeTab === 'progress' && (
            <ProgressTab
              tasks={tasks}
              habits={habits}
              routeStops={routeStops}
              alarms={alarms}
              milestones={milestones}
            />
          )}
        </main>

        <p className="hidden pt-4 text-center text-[11px] tracking-wide sm:block" style={{ color: 'var(--rm-muted)', opacity: 0.65 }}>
          RouteMe • পথ ও পরিকল্পনা • Field Journal Edition
        </p>
      </div>

      {/* Sleek mobile bottom app dock */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t px-1.5 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md sm:hidden"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--rm-card) 92%, transparent)',
          borderColor: 'var(--rm-line)',
        }}
      >
        <div className="flex items-center justify-between gap-0.5 overflow-x-auto no-scrollbar">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="flex min-w-[50px] flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold transition"
                style={{
                  color: isActive ? 'var(--rm-brand)' : 'var(--rm-muted)',
                  backgroundColor: isActive ? 'var(--rm-brand-soft)' : 'transparent',
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{tab.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
