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
  RotateCcw,
  Search,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccountModal, type SyncStatus } from './components/AccountModal';
import {
  AlarmRingingModal,
  createAlarmChallenge,
  type AlarmChallenge,
} from './components/AlarmRingingModal';
import { AlarmTab } from './components/AlarmTab';
import { AuthGate } from './components/AuthGate';
import { FocusAndNotes } from './components/FocusAndNotes';
import { HabitTracker } from './components/HabitTracker';
import { Header } from './components/Header';
import { PermissionOnboarding } from './components/PermissionOnboarding';
import { ProgressTab } from './components/ProgressTab';
import { QuickAddForm } from './components/QuickAddForm';
import { RoutePlanner } from './components/RoutePlanner';
import { StudyTab } from './components/StudyTab';
import { TaskCard } from './components/TaskCard';
import { UpdateBanner } from './components/UpdateBanner';
import {
  loginApi,
  logoutApi,
  pullSyncApi,
  pushSyncApi,
  signupApi,
  type RemoteAppVersion,
} from './api';
import { CATEGORIES, TIME_BLOCKS } from './constants';
import { CATEGORY_LABELS, TAB_LABELS, TIME_BLOCK_LABELS, pickText } from './i18n';
import {
  cancelNativeAlarm,
  getActiveNativeAlarm,
  isNativeAlarmSupported,
  listenNativeAlarmTrigger,
  stopNativeAlarm,
  syncNativeAlarm,
  testNativeAlarmSound,
} from './nativeAlarm';
import { triggerRingtoneBurst } from './ringtones';
import {
  checkForAppUpdate,
  dismissUpdateForToday,
  getInstalledVersion,
} from './updateChecker';
import { APP_VERSION_NAME } from './version';
import {
  clearUserDataStorage,
  getLocalDateKey,
  getYesterdayDateKey,
  loadAlarms,
  loadAuthToken,
  loadAuthUser,
  loadClockFormat,
  loadHabits,
  loadLocale,
  loadOnboardingDone,
  loadRouteStops,
  loadScratchpad,
  loadStudyMilestones,
  loadTasks,
  loadTheme,
  saveAlarms,
  saveAuthToken,
  saveAuthUser,
  saveClockFormat,
  saveHabits,
  saveLocale,
  saveOnboardingDone,
  saveRouteStops,
  saveScratchpad,
  saveStudyMilestones,
  saveTasks,
  saveTheme,
} from './storage';
import type {
  ActiveTab,
  AlarmItem,
  AlarmRingtone,
  AuthUser,
  Category,
  ClockFormat,
  Habit,
  Locale,
  RouteStop,
  StudyMilestone,
  SyncData,
  Task,
  ThemeMode,
  TimeBlock,
} from './types';

const PRIORITY_WEIGHT = { high: 0, medium: 1, low: 2 } as const;

const TABS: { id: ActiveTab; icon: typeof ListTodo }[] = [
  { id: 'tasks', icon: ListTodo },
  { id: 'alarm', icon: AlarmClock },
  { id: 'study', icon: BookOpen },
  { id: 'habits', icon: Repeat },
  { id: 'route', icon: Navigation },
  { id: 'focus', icon: Timer },
  { id: 'progress', icon: BarChart3 },
];

interface ToastState {
  id: number;
  message: string;
  onUndo?: () => void;
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('tasks');
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [habits, setHabits] = useState<Habit[]>(loadHabits);
  const [routeStops, setRouteStops] = useState<RouteStop[]>(loadRouteStops);
  const [alarms, setAlarms] = useState<AlarmItem[]>(loadAlarms);
  const [milestones, setMilestones] = useState<StudyMilestone[]>(loadStudyMilestones);
  const [scratchpad, setScratchpad] = useState<string>(loadScratchpad);
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const [locale, setLocale] = useState<Locale>(loadLocale);
  const [clockFormat, setClockFormat] = useState<ClockFormat>(loadClockFormat);

  // Account & Cloud Sync state
  const [authToken, setAuthToken] = useState<string | null>(loadAuthToken);
  const [authUser, setAuthUser] = useState<AuthUser | null>(loadAuthUser);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(
    () => isNativeAlarmSupported() && !loadOnboardingDone(),
  );
  const skipNextPushRef = useRef(false);

  // Daily auto-update checker state
  const [installedVersionName, setInstalledVersionName] = useState(APP_VERSION_NAME);
  const [availableUpdate, setAvailableUpdate] = useState<RemoteAppVersion | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const [selectedTimeBlock, setSelectedTimeBlock] = useState<TimeBlock | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideCompleted, setHideCompleted] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Global alarm ringing state (persists across ALL tabs)
  const [ringingAlarm, setRingingAlarm] = useState<AlarmItem | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<AlarmChallenge | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const beepTimerRef = useRef<number | null>(null);

  const stopWebAlarmSound = useCallback(() => {
    if (beepTimerRef.current !== null) {
      window.clearInterval(beepTimerRef.current);
      beepTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    try {
      navigator.vibrate?.(0);
    } catch {
      // Ignore
    }
  }, []);

  const startWebAlarmSound = useCallback(
    (ringtone: AlarmRingtone = 'classic') => {
      stopWebAlarmSound();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        const playLoop = () => {
          triggerRingtoneBurst(ctx, ringtone);
          try {
            navigator.vibrate?.([400, 200, 400]);
          } catch {
            // Ignore
          }
        };

        playLoop();
        const intervalMs =
          ringtone === 'tornado' || ringtone === 'rooster'
            ? 2450
            : ringtone === 'train_horn'
              ? 2050
              : ringtone === 'klaxon' || ringtone === 'police'
                ? 1850
                : ringtone === 'chime'
                  ? 1800
                  : ringtone === 'airhorn' || ringtone === 'emergency' || ringtone === 'ambulance'
                    ? 1620
                    : ringtone === 'siren'
                      ? 1350
                      : 1200;
        beepTimerRef.current = window.setInterval(playLoop, intervalMs);
      } catch {
        // Browser may block autoplay before interaction
      }
    },
    [stopWebAlarmSound],
  );

  const triggerAlarm = useCallback(
    (alarm: AlarmItem, useNativeSound = false) => {
      setRingingAlarm(alarm);
      setActiveChallenge(createAlarmChallenge(alarm.challengeType, locale));
      if (isNativeAlarmSupported()) {
        if (useNativeSound) {
          testNativeAlarmSound(alarm);
        }
      } else {
        startWebAlarmSound(alarm.ringtone ?? 'classic');
      }
    },
    [locale, startWebAlarmSound],
  );

  // Sync all alarms to native Android AlarmManager whenever alarms change
  useEffect(() => {
    if (!isNativeAlarmSupported()) return;
    alarms.forEach((alarm) => {
      syncNativeAlarm(alarm);
    });
  }, [alarms]);

  // Check for active ringing native alarm on launch/resume + listen for new triggers
  useEffect(() => {
    if (!isNativeAlarmSupported()) return;

    const checkActive = async () => {
      const info = await getActiveNativeAlarm();
      if (info.active && info.id) {
        setRingingAlarm({
          id: info.id,
          label: info.label || pickText(locale, 'ঘুম থেকে ওঠার অ্যালার্ম', 'Wake-up alarm'),
          time: info.time || '',
          enabled: true,
          challengeType: info.challengeType || 'math',
          solvedCount: 0,
        });
        setActiveChallenge((prev) => prev ?? createAlarmChallenge(info.challengeType || 'math', locale));
      }
    };

    checkActive();
    let handle: { remove: () => Promise<void> } | null = null;
    listenNativeAlarmTrigger((data) => {
      setRingingAlarm({
        id: data.id,
        label: data.label || pickText(locale, 'ঘুম থেকে ওঠার অ্যালার্ম', 'Wake-up alarm'),
        time: data.time || '',
        enabled: true,
        challengeType: data.challengeType || 'math',
        solvedCount: 0,
      });
      setActiveChallenge(createAlarmChallenge(data.challengeType || 'math', locale));
    }).then((h) => {
      handle = h;
    });

    const onVisible = () => {
      if (document.visibilityState === 'visible') checkActive();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', checkActive);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', checkActive);
      handle?.remove().catch(() => {});
    };
  }, [locale]);

  // Global web/foreground alarm ticker (runs every 1s across ALL tabs)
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
        triggerAlarm(match, isNativeAlarmSupported());
      }
    }, 1000);

    return () => window.clearInterval(checker);
  }, [alarms, ringingAlarm, triggerAlarm]);

  useEffect(() => {
    return () => stopWebAlarmSound();
  }, [stopWebAlarmSound]);

  const showToast = (message: string, onUndo?: () => void) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), message, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3600);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Daily automatic update check (runs on launch, foreground resume, and hourly while open; fetches at most once every 24h)
  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      const installed = await getInstalledVersion();
      if (active) setInstalledVersionName(installed.versionName);

      const res = await checkForAppUpdate(false);
      if (!active || !res) return;
      if (res.otaApplied) {
        showToast(
          pickText(
            locale,
            'নতুন ফিচার অটো সিঙ্ক হয়েছে!',
            'New features synced automatically!',
          ),
        );
      }
      if (res.updateAvailable) {
        setAvailableUpdate(res.latest);
        setUpdateBannerDismissed(res.dismissed);
      } else {
        setAvailableUpdate(null);
      }
    };

    runCheck();
    const intervalId = window.setInterval(runCheck, 60 * 60 * 1000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') runCheck();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [locale]);

  const handleManualUpdateCheck = async () => {
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate(true);
      if (!res) {
        showToast(
          pickText(locale, 'আপডেট চেক করা যায়নি (ইন্টারনেট দেখুন)', 'Could not check for updates'),
        );
        return;
      }
      setInstalledVersionName(res.installedVersionName);
      if (res.otaApplied) {
        showToast(
          pickText(
            locale,
            'নতুন আপডেট ডাউনলোড ও সিঙ্ক হয়েছে!',
            'New update downloaded & synced!',
          ),
        );
        return;
      }
      if (res.updateAvailable) {
        setAvailableUpdate(res.latest);
        setUpdateBannerDismissed(false);
        showToast(
          pickText(
            locale,
            `নতুন নেটিভ APK v${res.latest.versionName} পাওয়া গেছে!`,
            `New APK v${res.latest.versionName} available!`,
          ),
        );
      } else {
        setAvailableUpdate(null);
        showToast(pickText(locale, 'আপনি সর্বশেষ ভার্সনে আছেন', 'You are up to date'));
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleDismissUpdateBanner = () => {
    if (availableUpdate) {
      dismissUpdateForToday(availableUpdate.versionCode);
    }
    setUpdateBannerDismissed(true);
  };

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
  useEffect(() => {
    saveLocale(locale);
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => saveClockFormat(clockFormat), [clockFormat]);

  const applySyncData = useCallback((data: SyncData) => {
    skipNextPushRef.current = true;
    if (Array.isArray(data.tasks)) setTasks(data.tasks);
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.routeStops)) setRouteStops(data.routeStops);
    if (Array.isArray(data.alarms)) setAlarms(data.alarms);
    if (Array.isArray(data.milestones)) setMilestones(data.milestones);
    if (typeof data.scratchpad === 'string') setScratchpad(data.scratchpad);
    if (data.theme === 'dark' || data.theme === 'light') setTheme(data.theme);
    if (data.locale === 'bn' || data.locale === 'en') setLocale(data.locale);
    if (data.clockFormat === '12h' || data.clockFormat === '24h') setClockFormat(data.clockFormat);
  }, []);

  const currentSyncData = useMemo<SyncData>(
    () => ({
      tasks,
      habits,
      routeStops,
      alarms,
      milestones,
      scratchpad,
      theme,
      locale,
      clockFormat,
    }),
    [tasks, habits, routeStops, alarms, milestones, scratchpad, theme, locale, clockFormat],
  );

  // Initial pull when user already has a saved session token
  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    setSyncStatus('syncing');
    pullSyncApi(authToken)
      .then((res) => {
        if (cancelled) return;
        if (res.data) {
          applySyncData(res.data);
          setLastSyncedAt(res.updatedAt);
        }
        setSyncStatus('synced');
      })
      .catch(() => {
        if (!cancelled) setSyncStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [authToken, applySyncData]);

  // Debounced background push when signed in and data changes
  useEffect(() => {
    if (!authToken) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      setSyncStatus('syncing');
      pushSyncApi(authToken, currentSyncData)
        .then((res) => {
          setLastSyncedAt(res.updatedAt);
          setSyncStatus('synced');
        })
        .catch(() => {
          setSyncStatus('error');
        });
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [authToken, currentSyncData]);

  const handleLogin = async (email: string, password: string) => {
    const res = await loginApi(email, password);
    saveAuthToken(res.token);
    saveAuthUser(res.user);
    setAuthToken(res.token);
    setAuthUser(res.user);
    showToast(pickText(locale, `স্বাগতম, ${res.user.name}!`, `Welcome back, ${res.user.name}!`));
  };

  const handleSignup = async (name: string, email: string, password: string) => {
    const res = await signupApi(name, email, password);
    clearUserDataStorage();
    saveAuthToken(res.token);
    saveAuthUser(res.user);
    setTasks([]);
    setHabits([]);
    setRouteStops([]);
    setAlarms([]);
    setMilestones([]);
    setScratchpad('');
    setAuthToken(res.token);
    setAuthUser(res.user);
    setSyncStatus('synced');
    showToast(pickText(locale, 'অ্যাকাউন্ট তৈরি হয়েছে!', 'Account created!'));
  };

  const handleLogout = async () => {
    if (authToken) {
      await logoutApi(authToken).catch(() => {});
    }
    alarms.forEach((a) => cancelNativeAlarm(a.id));
    clearUserDataStorage();
    saveAuthToken(null);
    saveAuthUser(null);
    setTasks([]);
    setHabits([]);
    setRouteStops([]);
    setAlarms([]);
    setMilestones([]);
    setScratchpad('');
    setAuthToken(null);
    setAuthUser(null);
    setSyncStatus('idle');
    setLastSyncedAt(null);
    setShowAccountModal(false);
    setActiveTab('tasks');
    showToast(pickText(locale, 'সাইন আউট হয়েছে', 'Signed out'));
  };

  const handleSyncNow = async () => {
    if (!authToken) return;
    setSyncStatus('syncing');
    try {
      const res = await pushSyncApi(authToken, currentSyncData);
      setLastSyncedAt(res.updatedAt);
      setSyncStatus('synced');
      showToast(pickText(locale, 'ক্লাউডে সিঙ্ক সম্পন্ন', 'Synced to cloud'));
    } catch {
      setSyncStatus('error');
    }
  };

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
    showToast(pickText(locale, 'নতুন কাজ যোগ হয়েছে', 'Task added'));
  };

  const handleToggleComplete = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextDone = !target.completed;
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: nextDone } : t)));
    if (nextDone) {
      showToast(pickText(locale, 'কাজ সম্পন্ন হয়েছে', 'Task completed'), () => {
        setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, completed: false } : t)));
      });
    }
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
    const removed = tasks.find((t) => t.id === id);
    if (!removed) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    showToast(pickText(locale, 'কাজ মুছে ফেলা হয়েছে', 'Task deleted'), () => {
      setTasks((prev) => [removed, ...prev]);
    });
  };

  const handleClearCompleted = () => {
    const snapshot = tasks;
    setTasks((prev) => prev.filter((t) => !t.completed));
    showToast(pickText(locale, 'সম্পন্ন কাজ মুছে ফেলা হয়েছে', 'Completed tasks cleared'), () => {
      setTasks(snapshot);
    });
  };

  const handleAddHabit = (title: string) => {
    setHabits((prev) => [
      { id: makeId(), title, streak: 0, lastCompletedDate: null, createdAt: new Date().toISOString() },
      ...prev,
    ]);
    showToast(pickText(locale, 'নতুন অভ্যাস যোগ হয়েছে', 'Habit added'));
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

  const handleDeleteHabit = (id: string) => {
    const removed = habits.find((h) => h.id === id);
    if (!removed) return;
    setHabits((prev) => prev.filter((h) => h.id !== id));
    showToast(pickText(locale, 'অভ্যাস মুছে ফেলা হয়েছে', 'Habit deleted'), () => {
      setHabits((prev) => [removed, ...prev]);
    });
  };

  const handleAddStop = (input: Omit<RouteStop, 'id' | 'completed'>) => {
    setRouteStops((prev) => [...prev, { ...input, id: makeId(), completed: false }]);
    showToast(pickText(locale, 'নতুন রুট স্টপ যোগ হয়েছে', 'Route stop added'));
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

  const handleDeleteStop = (id: string) => {
    const removed = routeStops.find((s) => s.id === id);
    if (!removed) return;
    setRouteStops((prev) => prev.filter((s) => s.id !== id));
    showToast(pickText(locale, 'স্টপ মুছে ফেলা হয়েছে', 'Stop deleted'), () => {
      setRouteStops((prev) => [...prev, removed]);
    });
  };

  const handleAddAlarm = (input: Omit<AlarmItem, 'id' | 'solvedCount' | 'lastTriggeredDate'>) => {
    setAlarms((prev) => [
      ...prev,
      { ...input, id: makeId(), solvedCount: 0, lastTriggeredDate: null },
    ]);
    showToast(pickText(locale, 'অ্যালার্ম সেট হয়েছে', 'Alarm scheduled'));
  };

  const handleMarkAlarmSolved = (id: string) => {
    stopWebAlarmSound();
    stopNativeAlarm();
    const todayKey = getLocalDateKey();
    setAlarms((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, lastTriggeredDate: todayKey, solvedCount: a.solvedCount + 1 } : a,
      ),
    );
    setRingingAlarm(null);
    setActiveChallenge(null);
    showToast(pickText(locale, 'সঠিক উত্তর! অ্যালার্ম বন্ধ হয়েছে', 'Solved! Alarm dismissed'));
  };

  const handleDeleteAlarm = (id: string) => {
    const removed = alarms.find((a) => a.id === id);
    if (!removed) return;
    cancelNativeAlarm(id);
    setAlarms((prev) => prev.filter((a) => a.id !== id));
    showToast(pickText(locale, 'অ্যালার্ম মুছে ফেলা হয়েছে', 'Alarm deleted'), () => {
      setAlarms((prev) => [...prev, removed]);
    });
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
    showToast(pickText(locale, 'মাইলস্টোন যোগ হয়েছে', 'Milestone added'));
  };

  const handleMarkProof = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, proofSubmitted: true, completed: m.quizPassed } : m,
      ),
    );
    showToast(pickText(locale, 'ছবি প্রুফ জমা হয়েছে', 'Photo proof saved'));
  };

  const handleMarkQuiz = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, quizPassed: true, completed: true } : m,
      ),
    );
    showToast(pickText(locale, 'কুইজ পাস! মাইলস্টোন সম্পন্ন', 'Quiz passed! Milestone done'));
  };

  const handleDeleteMilestone = (id: string) => {
    const removed = milestones.find((m) => m.id === id);
    if (!removed) return;
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    showToast(pickText(locale, 'মাইলস্টোন মুছে ফেলা হয়েছে', 'Milestone deleted'), () => {
      setMilestones((prev) => [removed, ...prev]);
    });
  };

  if (!authToken || !authUser) {
    return (
      <AuthGate
        locale={locale}
        theme={theme}
        onToggleLocale={() => setLocale((prev) => (prev === 'bn' ? 'en' : 'bn'))}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onLogin={handleLogin}
        onSignup={handleSignup}
      />
    );
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-10">
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
        <Header
          totalTasks={tasks.length}
          completedTasks={completedCount}
          alarms={alarms}
          theme={theme}
          locale={locale}
          clockFormat={clockFormat}
          user={authUser}
          onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
          onToggleLocale={() => setLocale((prev) => (prev === 'bn' ? 'en' : 'bn'))}
          onOpenAccount={() => setShowAccountModal(true)}
        />

        {availableUpdate && !updateBannerDismissed && isNativeAlarmSupported() && (
          <UpdateBanner
            locale={locale}
            installedVersionName={installedVersionName}
            latest={availableUpdate}
            onDismiss={handleDismissUpdateBanner}
          />
        )}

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
                  className="rm-press relative flex shrink-0 items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold transition-colors"
                  style={{
                    color: isActive ? 'var(--rm-brand)' : 'var(--rm-muted)',
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{TAB_LABELS[locale][tab.id]}</span>
                  {isActive && (
                    <span
                      className="rm-pop absolute inset-x-2 bottom-[-1px] h-[2px] rounded-full"
                      style={{ backgroundColor: 'var(--rm-brand)' }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        <main key={activeTab} className="rm-enter space-y-5">
          {activeTab === 'tasks' && (
            <div className="space-y-5">
              <QuickAddForm
                locale={locale}
                onAddTask={handleAddTask}
                topPriorityCount={topPriorityTasks.length}
              />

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
                        {pickText(
                          locale,
                          `আজকের Top ${topPriorityTasks.length} Priority`,
                          `Today’s Top ${topPriorityTasks.length}`,
                        )}
                      </h2>
                    </div>
                    <span className="text-[11px] font-medium" style={{ color: 'var(--rm-ochre)' }}>
                      {pickText(locale, 'সর্বোচ্চ ৩টি পিন করা যায়', 'Up to 3 pinned')}
                    </span>
                  </div>
                  <div className="space-y-2.5">
                    {topPriorityTasks.map((task) => (
                      <TaskCard
                        key={`top-${task.id}`}
                        task={task}
                        locale={locale}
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
                      className="rm-press rounded-lg border px-3 py-1.5 text-xs font-semibold"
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
                      {pickText(locale, 'সব সময়', 'All Day')}
                    </button>
                    {TIME_BLOCKS.map((tb) => {
                      const active = selectedTimeBlock === tb.id;
                      const TbIcon = tb.icon;
                      return (
                        <button
                          key={tb.id}
                          type="button"
                          onClick={() => setSelectedTimeBlock(tb.id)}
                          className="rm-press inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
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
                          <TbIcon className="h-3.5 w-3.5 shrink-0" />
                          <span>{TIME_BLOCK_LABELS[locale][tb.id]}</span>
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
                        placeholder={pickText(
                          locale,
                          'কাজ বা লোকেশন খুঁজুন...',
                          'Search tasks or locations...',
                        )}
                        className="rm-input w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value as Category | 'all')}
                        className="rm-input rounded-xl px-3 py-2 text-xs font-medium"
                      >
                        <option value="all">{pickText(locale, 'সব ক্যাটাগরি', 'All categories')}</option>
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {CATEGORY_LABELS[locale][c.id]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setHideCompleted((prev) => !prev)}
                        className="rm-btn-secondary rm-press inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium"
                      >
                        {hideCompleted ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                        <span>
                          {hideCompleted
                            ? pickText(locale, 'দেখান', 'Show')
                            : pickText(locale, 'লুকান', 'Hide')}
                        </span>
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
                        {pickText(
                          locale,
                          'এই ফিল্টারে কোনো কাজ পাওয়া যায়নি',
                          'No tasks match this filter',
                        )}
                      </p>
                    </div>
                  ) : (
                    filteredTasks.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        locale={locale}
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
                  <span>
                    {pickText(
                      locale,
                      `মোট ${completedCount}টি কাজ সম্পন্ন হয়েছে`,
                      `${completedCount} completed`,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleClearCompleted}
                    className="rm-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-semibold hover:opacity-80"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {pickText(locale, 'সম্পন্ন কাজ মুছুন', 'Clear completed')}
                  </button>
                </footer>
              )}
            </div>
          )}

          {activeTab === 'alarm' && (
            <AlarmTab
              alarms={alarms}
              locale={locale}
              onAddAlarm={handleAddAlarm}
              onToggleAlarm={(id) =>
                setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)))
              }
              onDeleteAlarm={handleDeleteAlarm}
              onTestAlarm={(alarm) => triggerAlarm(alarm, true)}
            />
          )}

          {activeTab === 'study' && (
            <StudyTab
              milestones={milestones}
              locale={locale}
              onAddMilestone={handleAddMilestone}
              onMarkProofSubmitted={handleMarkProof}
              onMarkQuizPassed={handleMarkQuiz}
              onDeleteMilestone={handleDeleteMilestone}
            />
          )}

          {activeTab === 'habits' && (
            <HabitTracker
              habits={habits}
              locale={locale}
              onAddHabit={handleAddHabit}
              onToggleHabitToday={handleToggleHabitToday}
              onDeleteHabit={handleDeleteHabit}
            />
          )}

          {activeTab === 'route' && (
            <RoutePlanner
              stops={routeStops}
              locale={locale}
              onAddStop={handleAddStop}
              onToggleStop={(id) =>
                setRouteStops((prev) =>
                  prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
                )
              }
              onMoveStop={handleMoveStop}
              onDeleteStop={handleDeleteStop}
              onResetStops={() => setRouteStops((prev) => prev.map((s) => ({ ...s, completed: false })))}
            />
          )}

          {activeTab === 'focus' && (
            <FocusAndNotes
              locale={locale}
              scratchpad={scratchpad}
              onChangeScratchpad={setScratchpad}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressTab
              locale={locale}
              tasks={tasks}
              habits={habits}
              routeStops={routeStops}
              alarms={alarms}
              milestones={milestones}
            />
          )}
        </main>

        <p
          className="hidden pt-4 text-center text-[11px] tracking-wide sm:block"
          style={{ color: 'var(--rm-muted)', opacity: 0.65 }}
        >
          RouteMe • {pickText(locale, 'পথ ও পরিকল্পনা', 'Daily Field Journal')}
        </p>
      </div>

      {/* First-Launch Native Android Permission Onboarding */}
      {showOnboarding && (
        <PermissionOnboarding
          locale={locale}
          onComplete={() => {
            saveOnboardingDone(true);
            setShowOnboarding(false);
          }}
        />
      )}

      {/* Account, Sync & Preferences Modal */}
      {showAccountModal && (
        <AccountModal
          user={authUser}
          locale={locale}
          clockFormat={clockFormat}
          syncStatus={syncStatus}
          lastSyncedAt={lastSyncedAt}
          onClose={() => setShowAccountModal(false)}
          onLogin={handleLogin}
          onSignup={handleSignup}
          onLogout={handleLogout}
          onSyncNow={handleSyncNow}
          onChangeClockFormat={setClockFormat}
          onOpenPermissions={() => setShowOnboarding(true)}
          installedVersionName={installedVersionName}
          availableUpdate={availableUpdate}
          checkingUpdate={checkingUpdate}
          onCheckUpdate={handleManualUpdateCheck}
        />
      )}

      {/* Global No-Snooze Alarm Challenge Modal */}
      {ringingAlarm && activeChallenge && (
        <AlarmRingingModal
          alarm={ringingAlarm}
          challenge={activeChallenge}
          locale={locale}
          onSolved={handleMarkAlarmSolved}
        />
      )}

      {/* Floating Undo Toast */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="rm-toast-in fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#FFFDF9] shadow-xl sm:bottom-6"
          style={{ backgroundColor: '#1C1917' }}
        >
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              onClick={() => {
                toast.onUndo?.();
                setToast(null);
              }}
              className="rm-press inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold"
              style={{ backgroundColor: 'rgba(255,253,249,0.14)', color: '#E88B72' }}
            >
              <RotateCcw className="h-3 w-3" />
              {pickText(locale, 'পূর্বাবস্থা', 'Undo')}
            </button>
          )}
        </div>
      )}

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
                className="rm-press flex min-w-[50px] flex-1 flex-col items-center gap-0.5 rounded-xl px-1 py-1.5 text-[10px] font-semibold"
                style={{
                  color: isActive ? 'var(--rm-brand)' : 'var(--rm-muted)',
                  backgroundColor: isActive ? 'var(--rm-brand-soft)' : 'transparent',
                }}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{TAB_LABELS[locale][tab.id]}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default App;
