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
import { AiAssistantModal } from './components/AiAssistantModal';
import { AppLockGate } from './components/AppLockGate';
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
import { DateNavBar } from './components/DateNavBar';
import { DailyBriefingCard } from './components/DailyBriefingCard';
import { DailyTimelineView } from './components/DailyTimelineView';
import { MonthlyTimelineView } from './components/MonthlyTimelineView';
import { RoutineTemplatesCard } from './components/RoutineTemplatesCard';
import { PublicShareView } from './components/PublicShareView';
import {
  fetchHealthApi,
  loginApi,
  logoutApi,
  pullSyncApi,
  pushSyncApi,
  setApiAuthToken,
  signupApi,
  type AiChatAction,
  type RemoteAppVersion,
} from './api';
import {
  addDaysToDateKey,
  formatClockTime,
  loadClockDriftSeconds,
  saveClockDriftSeconds,
  toLocalDateKeyFromIso,
} from './timeUtils';
import { CATEGORIES, TIME_BLOCKS } from './constants';
import { CATEGORY_LABELS, TAB_LABELS, TIME_BLOCK_LABELS, pickText } from './i18n';
import {
  cancelNativeAlarm,
  clearNativeLiveNotification,
  consumeNativeLaunchTab,
  getActiveNativeAlarm,
  isNativeAlarmSupported,
  listenNativeAlarmTrigger,
  showNativeLiveNotification,
  stopNativeAlarm,
  syncNativeAlarm,
  testNativeAlarmSound,
  setNativeNightlyReminder,
  updateNativeHomeWidget,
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
  loadAlarms,
  loadAppPinHash,
  loadAuthToken,
  loadAuthUser,
  loadClassConfirmations,
  loadClassRoutine,
  loadClockFormat,
  loadExams,
  loadFlashcards,
  loadFocusDailyGoal,
  loadFocusSessions,
  loadHabits,
  loadLocale,
  loadMonthlyGoals,
  loadNightlyReminder,
  loadOnboardingDone,
  loadReflections,
  loadRouteStops,
  loadScratchpad,
  loadStudyMilestones,
  loadTasks,
  loadTheme,
  loadWakeCheckPending,
  saveAlarms,
  saveAppPinHash,
  saveAuthToken,
  saveAuthUser,
  saveClassConfirmations,
  saveClassRoutine,
  saveClockFormat,
  saveExams,
  saveFlashcards,
  saveFocusDailyGoal,
  saveFocusSessions,
  saveHabits,
  saveLocale,
  saveMonthlyGoals,
  saveNightlyReminder,
  saveOnboardingDone,
  saveReflections,
  saveRouteStops,
  saveScratchpad,
  saveStudyMilestones,
  saveTasks,
  saveTheme,
  saveWakeCheckPending,
} from './storage';
import type {
  ActiveTab,
  AlarmItem,
  AlarmRingtone,
  AlarmVolumeMode,
  AuthUser,
  Category,
  ClassConfirmation,
  ClassRoutineItem,
  ClockFormat,
  DailyReflection,
  ExamCountdown,
  Flashcard,
  FocusSession,
  Habit,
  HabitCategory,
  Locale,
  MoodLevel,
  MonthlyGoal,
  RouteStop,
  StudyMilestone,
  SyncData,
  Task,
  ThemeMode,
  TimeBlock,
  WakeCheckPending,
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
  const [shareCode] = useState<string | null>(() => {
    try {
      const code = new URLSearchParams(window.location.search).get('share');
      return code && code.trim().length >= 4 ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    try {
      const endAt = Number(localStorage.getItem('routeme.focus.lockEndAt') || '0');
      if (endAt > Date.now()) return 'focus';
    } catch {
      // Ignore
    }
    return 'tasks';
  });
  const [tasks, setTasks] = useState<Task[]>(loadTasks);
  const [habits, setHabits] = useState<Habit[]>(loadHabits);
  const [routeStops, setRouteStops] = useState<RouteStop[]>(loadRouteStops);
  const [alarms, setAlarms] = useState<AlarmItem[]>(loadAlarms);
  const [milestones, setMilestones] = useState<StudyMilestone[]>(loadStudyMilestones);
  const [scratchpad, setScratchpad] = useState<string>(loadScratchpad);
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>(loadFocusSessions);
  const [focusDailyGoalMin, setFocusDailyGoalMin] = useState<number>(loadFocusDailyGoal);
  const [reflections, setReflections] = useState<Record<string, DailyReflection>>(loadReflections);
  const [wakeCheckPending, setWakeCheckPending] = useState<WakeCheckPending | null>(
    loadWakeCheckPending,
  );
  const [wakeCheckDue, setWakeCheckDue] = useState(false);
  const [appPinHash, setAppPinHash] = useState<string | null>(loadAppPinHash);
  const [pinUnlocked, setPinUnlocked] = useState(() => !loadAppPinHash());
  const [nightlyReminder, setNightlyReminder] = useState<boolean>(loadNightlyReminder);
  const [monthlyGoals, setMonthlyGoals] = useState<MonthlyGoal[]>(loadMonthlyGoals);
  const [flashcards, setFlashcards] = useState<Flashcard[]>(loadFlashcards);
  const [exams, setExams] = useState<ExamCountdown[]>(loadExams);
  const [classRoutine, setClassRoutine] = useState<ClassRoutineItem[]>(loadClassRoutine);
  const [classConfirmations, setClassConfirmations] =
    useState<ClassConfirmation[]>(loadClassConfirmations);
  const nightlyRemindedDateRef = useRef<string>('');
  const [theme, setTheme] = useState<ThemeMode>(loadTheme);
  const [locale, setLocale] = useState<Locale>(loadLocale);
  const [clockFormat, setClockFormat] = useState<ClockFormat>(loadClockFormat);

  // Account & Cloud Sync state
  const [authToken, setAuthToken] = useState<string | null>(loadAuthToken);
  const [authUser, setAuthUser] = useState<AuthUser | null>(loadAuthUser);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [taskViewMode, setTaskViewMode] = useState<'list' | 'timeline' | 'month'>('list');
  const [showOnboarding, setShowOnboarding] = useState(
    () => isNativeAlarmSupported() && !loadOnboardingDone(),
  );
  const skipNextPushRef = useRef(false);
  const lastSyncedAtRef = useRef<string | null>(null);
  const dirtyOfflineRef = useRef(false);

  // Daily auto-update checker state
  const [installedVersionName, setInstalledVersionName] = useState(APP_VERSION_NAME);
  const [availableUpdate, setAvailableUpdate] = useState<RemoteAppVersion | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const [selectedTimeBlock, setSelectedTimeBlock] = useState<TimeBlock | 'all'>('all');
  const [selectedCategory, setSelectedCategory] = useState<Category | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideCompleted, setHideCompleted] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateKey());
  const [clockDriftSec, setClockDriftSec] = useState<number>(loadClockDriftSeconds);
  const lastRealDateRef = useRef<string>(getLocalDateKey());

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
    (ringtone: AlarmRingtone = 'classic', volumeMode: AlarmVolumeMode = 'max') => {
      stopWebAlarmSound();
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const startedAt = Date.now();

        const playLoop = () => {
          const elapsedSec = (Date.now() - startedAt) / 1000;
          const volumeScale =
            volumeMode === 'gradual' ? Math.min(1, 0.25 + elapsedSec / 25) : 1;
          triggerRingtoneBurst(ctx, ringtone, volumeScale);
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
        startWebAlarmSound(alarm.ringtone ?? 'classic', alarm.volumeMode ?? 'max');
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
    const syncClockAndDate = () => {
      const todayKey = getLocalDateKey();
      if (todayKey !== lastRealDateRef.current) {
        const prevReal = lastRealDateRef.current;
        lastRealDateRef.current = todayKey;
        setSelectedDate((curr) => (curr === prevReal ? todayKey : curr));
      }
      fetchHealthApi()
        .then((res) => {
          if (typeof res.serverTime === 'number') {
            const driftSec = Math.round((res.serverTime - Date.now()) / 1000);
            setClockDriftSec(driftSec);
            saveClockDriftSeconds(driftSec);
          }
        })
        .catch(() => {
          // Offline — keep last known drift
        });
    };

    syncClockAndDate();
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncClockAndDate();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    const checker = window.setInterval(() => {
      if (ringingAlarm) return;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTime = `${hh}:${mm}`;
      const todayKey = getLocalDateKey(now);
      const todayDow = now.getDay();

      // Automatic midnight day rollover
      if (todayKey !== lastRealDateRef.current) {
        const prevReal = lastRealDateRef.current;
        lastRealDateRef.current = todayKey;
        setSelectedDate((curr) => (curr === prevReal ? todayKey : curr));
      }

      if (wakeCheckPending && now.getTime() >= wakeCheckPending.dueAt && !wakeCheckDue) {
        setWakeCheckDue(true);
      }

      const match = alarms.find((a) => {
        if (!a.enabled || a.time !== currentTime || a.lastTriggeredDate === todayKey) return false;
        if (a.repeatDays && a.repeatDays.length > 0 && !a.repeatDays.includes(todayDow)) {
          return false;
        }
        return true;
      });
      if (match) {
        triggerAlarm(match, isNativeAlarmSupported());
      }
    }, 1000);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(checker);
    };
  }, [alarms, ringingAlarm, triggerAlarm, wakeCheckPending, wakeCheckDue]);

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
  useEffect(() => saveFocusSessions(focusSessions), [focusSessions]);
  useEffect(() => saveFocusDailyGoal(focusDailyGoalMin), [focusDailyGoalMin]);
  useEffect(() => saveReflections(reflections), [reflections]);
  useEffect(() => saveWakeCheckPending(wakeCheckPending), [wakeCheckPending]);
  useEffect(() => saveAppPinHash(appPinHash), [appPinHash]);
  useEffect(() => saveNightlyReminder(nightlyReminder), [nightlyReminder]);
  useEffect(() => saveMonthlyGoals(monthlyGoals), [monthlyGoals]);
  useEffect(() => {
    if (isNativeAlarmSupported()) {
      setNativeNightlyReminder(nightlyReminder, 22, 0);
    }
  }, [nightlyReminder]);

  // Sync live stats to Android Home Screen Widget
  useEffect(() => {
    if (!isNativeAlarmSupported()) return;
    const today = getLocalDateKey();
    const todayTasks = tasks.filter(
      (t) =>
        (t.recurrence && t.recurrence !== 'none') ||
        (t.dueDate || toLocalDateKeyFromIso(t.createdAt, today)) === today,
    );
    const doneCount = todayTasks.filter((t) => t.completed).length;
    const focusMin = focusSessions
      .filter((s) => s.date === today)
      .reduce((sum, s) => sum + s.minutes, 0);
    const nextEnabled = alarms.find((a) => a.enabled);
    updateNativeHomeWidget(
      `Tasks: ${doneCount} / ${todayTasks.length}`,
      `Focus today: ${focusMin}m`,
      nextEnabled ? `Alarm ${formatClockTime(nextEnabled.time, clockFormat)}` : 'No Alarm',
    );

    // Sync Live Ongoing Status Notification (silent low-priority channel)
    const nowHHMM = `${String(new Date().getHours()).padStart(2, '0')}:${String(
      new Date().getMinutes(),
    ).padStart(2, '0')}`;
    const nextTask = todayTasks
      .filter((t) => !t.completed && t.scheduledTime && t.scheduledTime >= nowHHMM)
      .sort((a, b) => (a.scheduledTime || '').localeCompare(b.scheduledTime || ''))[0];
    if (nextTask && nextTask.scheduledTime) {
      showNativeLiveNotification(
        `Next: ${nextTask.title}`,
        `${formatClockTime(nextTask.scheduledTime, clockFormat)} • Tasks ${doneCount}/${todayTasks.length} • Focus ${focusMin}m`,
        true,
      );
    } else if (todayTasks.length > 0 && doneCount < todayTasks.length) {
      showNativeLiveNotification(
        `RouteMe • ${doneCount}/${todayTasks.length} Done`,
        `Focus today: ${focusMin}m${nextEnabled ? ` • Alarm ${formatClockTime(nextEnabled.time, clockFormat)}` : ''}`,
        true,
      );
    } else {
      clearNativeLiveNotification();
    }
  }, [tasks, focusSessions, alarms, clockFormat]);

  // Handle interactive Home Screen Widget quick-button launches (Tasks / Focus / AI)
  useEffect(() => {
    if (!isNativeAlarmSupported()) return;
    const checkLaunchTab = async () => {
      const tab = await consumeNativeLaunchTab();
      if (tab === 'tasks' || tab === 'focus') {
        setActiveTab(tab);
      } else if (tab === 'ai') {
        setShowAiModal(true);
      }
    };
    checkLaunchTab();
    const onVisible = () => {
      if (document.visibilityState === 'visible') checkLaunchTab();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  // Gentle 10 PM nightly reflection reminder when app is open
  useEffect(() => {
    if (!nightlyReminder) return;
    const check = () => {
      const now = new Date();
      const today = getLocalDateKey(now);
      if (now.getHours() >= 22 && nightlyRemindedDateRef.current !== today) {
        const ref = reflections[today];
        if (!ref || (!ref.wentWell.trim() && !ref.tomorrow.trim())) {
          nightlyRemindedDateRef.current = today;
          showToast(
            pickText(
              locale,
              'রাত ১০টা! আজকের ডেইলি রিফ্লেকশন লিখতে ভুলবেন না',
              '10 PM reminder: jot down today’s reflection',
            ),
          );
        }
      }
    };
    check();
    const id = window.setInterval(check, 60 * 1000);
    return () => window.clearInterval(id);
  }, [nightlyReminder, reflections, locale]);

  // Auto-reset completed recurring tasks on a new day / week
  useEffect(() => {
    const today = getLocalDateKey();
    const todayMs = new Date(today).getTime();
    setTasks((prev) => {
      let changed = false;
      const next = prev.map((t) => {
        if (!t.completed || !t.recurrence || t.recurrence === 'none' || !t.lastCompletedDate) {
          return t;
        }
        const lastMs = new Date(t.lastCompletedDate).getTime();
        const diffDays = Math.floor((todayMs - lastMs) / (24 * 60 * 60 * 1000));
        if ((t.recurrence === 'daily' && diffDays >= 1) || (t.recurrence === 'weekly' && diffDays >= 7)) {
          changed = true;
          return {
            ...t,
            completed: false,
            subtasks: t.subtasks?.map((s) => ({ ...s, completed: false })),
          };
        }
        return t;
      });
      return changed ? next : prev;
    });
  }, []);
  useEffect(() => {
    saveTheme(theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);
  useEffect(() => {
    saveLocale(locale);
    document.documentElement.lang = locale;
  }, [locale]);
  useEffect(() => saveClockFormat(clockFormat), [clockFormat]);
  useEffect(() => saveFlashcards(flashcards), [flashcards]);
  useEffect(() => saveExams(exams), [exams]);
  useEffect(() => saveClassRoutine(classRoutine), [classRoutine]);
  useEffect(() => saveClassConfirmations(classConfirmations), [classConfirmations]);

  const applySyncData = useCallback((data: SyncData) => {
    skipNextPushRef.current = true;
    if (Array.isArray(data.tasks)) setTasks(data.tasks);
    if (Array.isArray(data.habits)) setHabits(data.habits);
    if (Array.isArray(data.routeStops)) setRouteStops(data.routeStops);
    if (Array.isArray(data.alarms)) setAlarms(data.alarms);
    if (Array.isArray(data.milestones)) setMilestones(data.milestones);
    if (typeof data.scratchpad === 'string') setScratchpad(data.scratchpad);
    if (Array.isArray(data.focusSessions)) setFocusSessions(data.focusSessions);
    if (typeof data.focusDailyGoalMin === 'number') setFocusDailyGoalMin(data.focusDailyGoalMin);
    if (data.reflections && typeof data.reflections === 'object') setReflections(data.reflections);
    if (Array.isArray(data.monthlyGoals)) setMonthlyGoals(data.monthlyGoals);
    if (Array.isArray(data.flashcards)) setFlashcards(data.flashcards);
    if (Array.isArray(data.exams)) setExams(data.exams);
    if (Array.isArray(data.classRoutine)) setClassRoutine(data.classRoutine);
    if (Array.isArray(data.classConfirmations)) setClassConfirmations(data.classConfirmations);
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
      focusSessions,
      focusDailyGoalMin,
      reflections,
      monthlyGoals,
      flashcards,
      exams,
      classRoutine,
      classConfirmations,
      theme,
      locale,
      clockFormat,
    }),
    [
      tasks,
      habits,
      routeStops,
      alarms,
      milestones,
      scratchpad,
      focusSessions,
      focusDailyGoalMin,
      reflections,
      monthlyGoals,
      flashcards,
      exams,
      classRoutine,
      classConfirmations,
      theme,
      locale,
      clockFormat,
    ],
  );

  // Keep API auth header in sync for all protected AI endpoints
  useEffect(() => {
    setApiAuthToken(authToken);
  }, [authToken]);

  // Initial pull + foreground visibilitychange pull + online reconnect auto-push
  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;

    const pullLatest = (silent = false) => {
      if (!silent) setSyncStatus('syncing');
      pullSyncApi(authToken)
        .then((res) => {
          if (cancelled) return;
          if (res.data) {
            const remoteMs = res.updatedAt ? new Date(res.updatedAt).getTime() : 0;
            const localMs = lastSyncedAtRef.current ? new Date(lastSyncedAtRef.current).getTime() : 0;
            if (!lastSyncedAtRef.current || remoteMs > localMs) {
              applySyncData(res.data);
              lastSyncedAtRef.current = res.updatedAt;
              setLastSyncedAt(res.updatedAt);
            }
          }
          setSyncStatus('synced');
        })
        .catch(() => {
          if (!cancelled && !silent) setSyncStatus('error');
        });
    };

    pullLatest(false);

    const onVisible = () => {
      if (document.visibilityState === 'visible' && !dirtyOfflineRef.current) {
        pullLatest(true);
      }
    };
    const onOnline = () => {
      if (dirtyOfflineRef.current) {
        setSyncStatus('syncing');
        pushSyncApi(authToken, currentSyncData, lastSyncedAtRef.current)
          .then((res) => {
            dirtyOfflineRef.current = false;
            lastSyncedAtRef.current = res.updatedAt;
            setLastSyncedAt(res.updatedAt);
            setSyncStatus('synced');
          })
          .catch(() => setSyncStatus('error'));
      } else {
        pullLatest(true);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken, applySyncData]);

  // Debounced background push with 409 conflict guard
  useEffect(() => {
    if (!authToken) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      if (!navigator.onLine) {
        dirtyOfflineRef.current = true;
        setSyncStatus('error');
        return;
      }
      setSyncStatus('syncing');
      pushSyncApi(authToken, currentSyncData, lastSyncedAtRef.current)
        .then((res) => {
          dirtyOfflineRef.current = false;
          lastSyncedAtRef.current = res.updatedAt;
          setLastSyncedAt(res.updatedAt);
          setSyncStatus('synced');
        })
        .catch((err: { status?: number; data?: { data?: SyncData; updatedAt?: string } }) => {
          if (err?.status === 409 && err.data?.data) {
            dirtyOfflineRef.current = false;
            applySyncData(err.data.data);
            lastSyncedAtRef.current = err.data.updatedAt ?? null;
            setLastSyncedAt(err.data.updatedAt ?? null);
            setSyncStatus('synced');
            showToast(
              pickText(
                locale,
                'ক্লাউডে নতুন আপডেট পাওয়া গেছে — নিরাপদে সিঙ্ক করা হয়েছে!',
                'Newer cloud update found — synced safely!',
              ),
            );
          } else {
            dirtyOfflineRef.current = true;
            setSyncStatus('error');
          }
        });
    }, 1400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    setFocusSessions([]);
    setReflections({});
    setMonthlyGoals([]);
    setFlashcards([]);
    setExams([]);
    setClassRoutine([]);
    setClassConfirmations([]);
    setWakeCheckPending(null);
    setWakeCheckDue(false);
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
    setFocusSessions([]);
    setReflections({});
    setMonthlyGoals([]);
    setFlashcards([]);
    setExams([]);
    setClassRoutine([]);
    setClassConfirmations([]);
    setWakeCheckPending(null);
    setWakeCheckDue(false);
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

  const getTaskDate = (t: Task) => t.dueDate || toLocalDateKeyFromIso(t.createdAt);
  const getStopDate = (s: RouteStop) => s.date || getLocalDateKey();

  const todayRealKey = getLocalDateKey();

  const tasksForSelectedDate = useMemo(() => {
    return tasks.filter((t) => {
      if (t.recurrence && t.recurrence !== 'none') return true;
      return getTaskDate(t) === selectedDate;
    });
  }, [tasks, selectedDate]);

  const carryOverTasks = useMemo(() => {
    if (selectedDate !== todayRealKey) return [];
    return tasks.filter(
      (t) =>
        !t.completed &&
        (!t.recurrence || t.recurrence === 'none') &&
        getTaskDate(t) < todayRealKey,
    );
  }, [tasks, selectedDate, todayRealKey]);

  const stopsForSelectedDate = useMemo(() => {
    return routeStops.filter((s) => getStopDate(s) === selectedDate);
  }, [routeStops, selectedDate]);

  const topPriorityTasks = useMemo(
    () => tasksForSelectedDate.filter((t) => t.isTopPriority),
    [tasksForSelectedDate],
  );
  const completedCount = useMemo(
    () => tasksForSelectedDate.filter((t) => t.completed).length,
    [tasksForSelectedDate],
  );

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasksForSelectedDate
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
  }, [tasksForSelectedDate, selectedTimeBlock, selectedCategory, hideCompleted, searchQuery]);

  const handleCarryOverToToday = () => {
    setTasks((prev) =>
      prev.map((t) =>
        !t.completed &&
        (!t.recurrence || t.recurrence === 'none') &&
        getTaskDate(t) < todayRealKey
          ? { ...t, dueDate: todayRealKey }
          : t,
      ),
    );
    showToast(
      pickText(locale, 'আগের বাকি কাজ আজকের তালিকায় আনা হয়েছে', 'Pending tasks moved to today'),
    );
  };

  const makeId = () =>
    crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;

  const handleAddTask = (input: Omit<Task, 'id' | 'completed' | 'createdAt'>) => {
    setTasks((prev) => [
      {
        ...input,
        id: makeId(),
        completed: false,
        dueDate: input.dueDate || selectedDate,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    showToast(pickText(locale, 'নতুন কাজ যোগ হয়েছে', 'Task added'));
  };

  const handleToggleComplete = (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const nextDone = !target.completed;
    const todayKey = getLocalDateKey();
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: nextDone,
              lastCompletedDate: nextDone ? todayKey : t.lastCompletedDate,
            }
          : t,
      ),
    );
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

  const handleUpdateTask = (id: string, patch: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    showToast(pickText(locale, 'টাস্ক আপডেট হয়েছে', 'Task updated'));
  };

  const handleMoveTaskTomorrow = (id: string) => {
    const tomorrowKey = addDaysToDateKey(selectedDate, 1);
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, dueDate: tomorrowKey } : t)));
    showToast(pickText(locale, 'আগামীকালে সরানো হয়েছে', 'Moved to tomorrow'));
  };

  const handleStartTaskFocus = (task: Task) => {
    setActiveTab('focus');
    showToast(
      pickText(
        locale,
        `ফোকাস শুরু: ${task.title}`,
        `Focus on: ${task.title}`,
      ),
    );
  };

  const handleAddSubtask = (taskId: string, title: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [...(t.subtasks ?? []), { id: makeId(), title, completed: false }],
            }
          : t,
      ),
    );
  };

  const handleAddSubtasksBatch = (taskId: string, titles: string[]) => {
    if (titles.length === 0) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: [
                ...(t.subtasks ?? []),
                ...titles.map((title) => ({ id: makeId(), title, completed: false })),
              ],
            }
          : t,
      ),
    );
    showToast(
      pickText(
        locale,
        `AI ${titles.length}টি সাবটাস্ক যোগ করেছে`,
        `AI added ${titles.length} subtasks`,
      ),
    );
  };

  const handleToggleSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: (t.subtasks ?? []).map((s) =>
                s.id === subtaskId ? { ...s, completed: !s.completed } : s,
              ),
            }
          : t,
      ),
    );
  };

  const handleDeleteSubtask = (taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: (t.subtasks ?? []).filter((s) => s.id !== subtaskId) }
          : t,
      ),
    );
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

  const handleAddHabit = (title: string, category: HabitCategory = 'routine') => {
    setHabits((prev) => [
      {
        id: makeId(),
        title,
        category,
        streak: 0,
        lastCompletedDate: null,
        completedDates: [],
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    showToast(pickText(locale, 'নতুন অভ্যাস যোগ হয়েছে', 'Habit added'));
  };

  const handleUpdateHabit = (id: string, title: string, category: HabitCategory) => {
    setHabits((prev) =>
      prev.map((h) => (h.id === id ? { ...h, title, category } : h)),
    );
    showToast(pickText(locale, 'অভ্যাস আপডেট হয়েছে', 'Habit updated'));
  };

  const handleToggleHabitDate = (id: string, dateKey: string) => {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const history = new Set(
          h.completedDates && h.completedDates.length > 0
            ? h.completedDates
            : h.lastCompletedDate
              ? [h.lastCompletedDate]
              : [],
        );
        if (history.has(dateKey)) {
          history.delete(dateKey);
        } else {
          history.add(dateKey);
        }
        const sorted = Array.from(history).sort();
        const lastCompletedDate = sorted.length > 0 ? sorted[sorted.length - 1] : null;

        // Recompute true consecutive streak ending at latest completed date (or today/yesterday)
        let streak = 0;
        if (lastCompletedDate) {
          const [y, m, d] = lastCompletedDate.split('-').map(Number);
          const cursor = new Date(y, (m || 1) - 1, d || 1);
          while (history.has(getLocalDateKey(cursor))) {
            streak += 1;
            cursor.setDate(cursor.getDate() - 1);
          }
        }

        return {
          ...h,
          streak,
          lastCompletedDate,
          completedDates: sorted,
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
    setRouteStops((prev) => [
      ...prev,
      { ...input, id: makeId(), date: input.date || selectedDate, completed: false },
    ]);
    showToast(pickText(locale, 'নতুন রুট স্টপ যোগ হয়েছে', 'Route stop added'));
  };

  const handleMoveStop = (id: string, direction: 'up' | 'down') => {
    setRouteStops((prev) => {
      const target = prev.find((s) => s.id === id);
      if (!target) return prev;
      const targetDate = target.date || getLocalDateKey();
      const sameDayIndices = prev
        .map((s, i) => ((s.date || getLocalDateKey()) === targetDate ? i : -1))
        .filter((i) => i !== -1);
      const pos = sameDayIndices.indexOf(prev.findIndex((s) => s.id === id));
      if (pos === -1) return prev;
      const swapPos = direction === 'up' ? pos - 1 : pos + 1;
      if (swapPos < 0 || swapPos >= sameDayIndices.length) return prev;
      const idxA = sameDayIndices[pos];
      const idxB = sameDayIndices[swapPos];
      const next = [...prev];
      [next[idxA], next[idxB]] = [next[idxB], next[idxA]];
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

  const handleUpdateAlarm = (
    id: string,
    input: Omit<AlarmItem, 'id' | 'solvedCount' | 'lastTriggeredDate'>,
  ) => {
    setAlarms((prev) =>
      prev.map((a) => (a.id === id ? { ...a, ...input } : a)),
    );
    showToast(pickText(locale, 'অ্যালার্ম আপডেট হয়েছে', 'Alarm updated'));
  };

  const handleMarkAlarmSolved = (id: string) => {
    stopWebAlarmSound();
    stopNativeAlarm();
    const todayKey = getLocalDateKey();
    const solvedAlarm = alarms.find((a) => a.id === id) ?? ringingAlarm;
    if (solvedAlarm?.wakeCheckEnabled) {
      setWakeCheckPending({
        alarmId: id,
        label: solvedAlarm.label,
        dueAt: Date.now() + 5 * 60 * 1000,
      });
      setWakeCheckDue(false);
    }
    setAlarms((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, lastTriggeredDate: todayKey, solvedCount: a.solvedCount + 1 } : a,
      ),
    );
    setRingingAlarm(null);
    setActiveChallenge(null);
    showToast(
      solvedAlarm?.wakeCheckEnabled
        ? pickText(locale, 'অ্যালার্ম বন্ধ! ৫ মি. পর চেক-ইন আসবে', 'Dismissed! 5m wake check set')
        : pickText(locale, 'সঠিক উত্তর! অ্যালার্ম বন্ধ হয়েছে', 'Solved! Alarm dismissed'),
    );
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
    const milestone = milestones.find((m) => m.id === id);
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, quizPassed: true, completed: true, revisionScheduled: true } : m,
      ),
    );
    if (milestone && !milestone.revisionScheduled) {
      const plus3 = new Date();
      plus3.setDate(plus3.getDate() + 3);
      const plus7 = new Date();
      plus7.setDate(plus7.getDate() + 7);
      const d3 = getLocalDateKey(plus3);
      const d7 = getLocalDateKey(plus7);
      setTasks((prev) => [
        {
          id: makeId(),
          title: pickText(
            locale,
            `রিভিশন (+৩ দিন): ${milestone.subject} — ${milestone.chapter}`,
            `Revision (+3d): ${milestone.subject} — ${milestone.chapter}`,
          ),
          completed: false,
          priority: 'medium',
          timeBlock: 'evening',
          category: 'work',
          isTopPriority: false,
          dueDate: d3,
          notes: `${pickText(locale, 'তারিখ:', 'Target:')} ${d3}`,
          createdAt: new Date().toISOString(),
        },
        {
          id: makeId(),
          title: pickText(
            locale,
            `রিভিশন (+৭ দিন): ${milestone.subject} — ${milestone.chapter}`,
            `Revision (+7d): ${milestone.subject} — ${milestone.chapter}`,
          ),
          completed: false,
          priority: 'low',
          timeBlock: 'evening',
          category: 'work',
          isTopPriority: false,
          dueDate: d7,
          notes: `${pickText(locale, 'তারিখ:', 'Target:')} ${d7}`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      showToast(
        pickText(
          locale,
          'কুইজ পাস! +৩ ও +৭ দিনের রিভিশন টাস্ক তৈরি হয়েছে',
          'Quiz passed! +3d & +7d revision tasks added',
        ),
      );
      return;
    }
    showToast(pickText(locale, 'কুইজ পাস! মাইলস্টোন সম্পন্ন', 'Quiz passed! Milestone done'));
  };

  const handleCompleteFocusSession = useCallback(
    (minutes: number, distractions = 0) => {
      setFocusSessions((prev) => [
        ...prev,
        {
          id: crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
          date: getLocalDateKey(),
          minutes,
          distractions,
          completedAt: new Date().toISOString(),
        },
      ]);
      showToast(
        pickText(locale, `${minutes} মি. ফোকাস সেশন সেভ হয়েছে!`, `${minutes}m focus session logged!`),
      );
    },
    [locale],
  );

  const handleSaveReflection = (
    dateKey: string,
    wentWell: string,
    tomorrow: string,
    mood?: MoodLevel,
  ) => {
    setReflections((prev) => ({
      ...prev,
      [dateKey]: {
        wentWell,
        tomorrow,
        mood: mood ?? prev[dateKey]?.mood,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const handleAddFlashcards = (
    cards: Omit<Flashcard, 'id' | 'intervalDays' | 'nextReviewDate' | 'reviewCount' | 'createdAt'>[],
  ) => {
    const todayKey = getLocalDateKey();
    const nowIso = new Date().toISOString();
    setFlashcards((prev) => [
      ...cards.map((c) => ({
        ...c,
        id: makeId(),
        intervalDays: 1,
        nextReviewDate: todayKey,
        reviewCount: 0,
        createdAt: nowIso,
      })),
      ...prev,
    ]);
    showToast(
      pickText(locale, `${cards.length}টি ফ্ল্যাশকার্ড যোগ হয়েছে`, `${cards.length} flashcard(s) added`),
    );
  };

  const handleReviewFlashcard = (id: string, remembered: boolean) => {
    setFlashcards((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextInterval = remembered
          ? c.intervalDays < 3
            ? 3
            : c.intervalDays < 7
              ? 7
              : c.intervalDays < 14
                ? 14
                : 30
          : 1;
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + nextInterval);
        return {
          ...c,
          intervalDays: nextInterval,
          nextReviewDate: getLocalDateKey(nextDate),
          reviewCount: c.reviewCount + 1,
        };
      }),
    );
  };

  const handleDeleteFlashcard = (id: string) => {
    setFlashcards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleAddExam = (input: {
    title: string;
    subject: string;
    examDate: string;
    totalChapters: number;
  }) => {
    setExams((prev) => [
      {
        id: makeId(),
        title: input.title,
        subject: input.subject,
        examDate: input.examDate,
        totalChapters: input.totalChapters,
        completedChapters: 0,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    showToast(pickText(locale, 'এক্সাম কাউন্টডাউন যোগ হয়েছে', 'Exam countdown added'));
  };

  const handleStepExamChapter = (id: string, delta: number) => {
    setExams((prev) =>
      prev.map((ex) =>
        ex.id === id
          ? {
              ...ex,
              completedChapters: Math.max(
                0,
                Math.min(ex.totalChapters, ex.completedChapters + delta),
              ),
            }
          : ex,
      ),
    );
  };

  const handleDeleteExam = (id: string) => {
    setExams((prev) => prev.filter((ex) => ex.id !== id));
  };

  const handleAddClassRoutineItems = (items: Omit<ClassRoutineItem, 'id'>[]) => {
    setClassRoutine((prev) => [...prev, ...items.map((it) => ({ ...it, id: makeId() }))]);
    showToast(
      pickText(
        locale,
        `${items.length}টি ক্লাস রুটিনে যোগ হয়েছে`,
        `Added ${items.length} class(es) to routine`,
      ),
    );
  };

  const handleDeleteClassRoutineItem = (id: string) => {
    setClassRoutine((prev) => prev.filter((it) => it.id !== id));
  };

  const handleUpdateClassRoutineItem = (
    id: string,
    patch: Partial<Omit<ClassRoutineItem, 'id'>>,
  ) => {
    setClassRoutine((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
    showToast(pickText(locale, 'ক্লাস আপডেট হয়েছে', 'Class updated'));
  };

  const handleConfirmClassesForDate = (
    date: string,
    confirmed: {
      routineItemId: string;
      subject: string;
      teacher: string;
      room?: string;
      startTime: string;
      endTime: string;
    }[],
  ) => {
    const calcDuration = (s: string, e: string): number => {
      const [sh, sm] = s.split(':').map(Number);
      const [eh, em] = e.split(':').map(Number);
      const diff = (eh || 0) * 60 + (em || 0) - ((sh || 0) * 60 + (sm || 0));
      return diff > 0 && diff <= 480 ? diff : 60;
    };
    const calcBlock = (s: string): TimeBlock => {
      const h = Number(s.split(':')[0] || 9);
      if (h >= 4 && h < 12) return 'morning';
      if (h >= 12 && h < 17) return 'afternoon';
      if (h >= 17 && h < 21) return 'evening';
      return 'night';
    };

    const existingForDate = classConfirmations.filter((cf) => cf.date === date);
    const keepRoutineIds = new Set(confirmed.map((c) => c.routineItemId));
    const removedTaskIds = new Set(
      existingForDate
        .filter((cf) => !keepRoutineIds.has(cf.routineItemId))
        .map((cf) => cf.linkedTaskId),
    );

    const nextConfirmationsForDate: ClassConfirmation[] = [];
    const tasksToUpsert: Task[] = [];
    const updatedTaskMap = new Map<string, Partial<Task>>();

    confirmed.forEach((cls) => {
      const prevConf = existingForDate.find((cf) => cf.routineItemId === cls.routineItemId);
      const title = `${cls.subject} — ${cls.teacher}`;
      const duration = calcDuration(cls.startTime, cls.endTime);
      const timeBlock = calcBlock(cls.startTime);

      if (prevConf) {
        nextConfirmationsForDate.push({
          ...prevConf,
          startTime: cls.startTime,
          endTime: cls.endTime,
        });
        updatedTaskMap.set(prevConf.linkedTaskId, {
          title,
          dueDate: date,
          scheduledTime: cls.startTime,
          estimatedMinutes: duration,
          timeBlock,
          location: cls.room,
        });
      } else {
        const linkedTaskId = makeId();
        nextConfirmationsForDate.push({
          id: makeId(),
          date,
          routineItemId: cls.routineItemId,
          startTime: cls.startTime,
          endTime: cls.endTime,
          linkedTaskId,
        });
        tasksToUpsert.push({
          id: linkedTaskId,
          title,
          completed: false,
          priority: 'high',
          timeBlock,
          category: 'work',
          isTopPriority: false,
          dueDate: date,
          scheduledTime: cls.startTime,
          estimatedMinutes: duration,
          location: cls.room,
          notes: `${formatClockTime(cls.startTime, clockFormat)}–${formatClockTime(cls.endTime, clockFormat)}`,
          createdAt: new Date().toISOString(),
        });
      }
    });

    setClassConfirmations((prev) => [
      ...prev.filter((cf) => cf.date !== date),
      ...nextConfirmationsForDate,
    ]);
    setTasks((prev) => [
      ...tasksToUpsert,
      ...prev
        .filter((t) => !removedTaskIds.has(t.id))
        .map((t) => (updatedTaskMap.has(t.id) ? { ...t, ...updatedTaskMap.get(t.id) } : t)),
    ]);

    showToast(
      pickText(
        locale,
        `${confirmed.length}টি ক্লাস ${date}-এ টাস্ক ও টাইমলাইনে সেট হয়েছে!`,
        `Synced ${confirmed.length} class(es) to ${date} Tasks & Timeline!`,
      ),
    );
  };

  const handleRescheduleTasksToTomorrow = (taskIds: string[]) => {
    const idSet = new Set(taskIds);
    const tomorrowKey = addDaysToDateKey(selectedDate, 1);
    setTasks((prev) =>
      prev.map((t) => (idSet.has(t.id) ? { ...t, dueDate: tomorrowKey } : t)),
    );
    showToast(
      pickText(
        locale,
        `${taskIds.length}টি কাজ আগামীকালে সরানো হয়েছে`,
        `Moved ${taskIds.length} task(s) to tomorrow`,
      ),
    );
  };

  const handleAddMonthlyGoal = (title: string, target: number) => {
    setMonthlyGoals((prev) => [
      { id: makeId(), title, monthKey: selectedDate.slice(0, 7), target, current: 0 },
      ...prev,
    ]);
    showToast(pickText(locale, 'মাসিক লক্ষ্য যোগ হয়েছে', 'Monthly goal added'));
  };

  const handleStepMonthlyGoal = (id: string, delta: number) => {
    setMonthlyGoals((prev) =>
      prev.map((g) =>
        g.id === id
          ? { ...g, current: Math.max(0, Math.min(g.target, g.current + delta)) }
          : g,
      ),
    );
  };

  const handleDeleteMonthlyGoal = (id: string) => {
    setMonthlyGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const handleExecuteAiActions = (actions: AiChatAction[]): string[] => {
    const applied: string[] = [];
    for (const action of actions) {
      if (action.type === 'add_task' && action.title) {
        handleAddTask({
          title: action.title,
          timeBlock: action.timeBlock || 'morning',
          category: action.category || 'personal',
          priority: action.priority || 'medium',
          isTopPriority: action.priority === 'high' && topPriorityTasks.length < 3,
          dueDate: action.dueDate || selectedDate,
          recurrence: action.recurrence && action.recurrence !== 'none' ? action.recurrence : undefined,
        });
        applied.push(pickText(locale, `টাস্ক: ${action.title}`, `Task: ${action.title}`));
      } else if (action.type === 'add_alarm' && action.time && /^\d{2}:\d{2}$/.test(action.time)) {
        handleAddAlarm({
          label: action.label || pickText(locale, 'AI অ্যালার্ম', 'AI Alarm'),
          time: action.time,
          enabled: true,
          challengeType: action.challengeType || 'math',
          ringtone: (action.ringtone as AlarmRingtone) || 'classic',
          volumeMode: 'max',
          wakeCheckEnabled: true,
        });
        applied.push(pickText(locale, `অ্যালার্ম: ${action.time}`, `Alarm: ${action.time}`));
      } else if (action.type === 'add_habit' && action.title) {
        handleAddHabit(action.title, action.category || 'routine');
        applied.push(pickText(locale, `অভ্যাস: ${action.title}`, `Habit: ${action.title}`));
      } else if (action.type === 'add_stop' && action.title && action.location) {
        handleAddStop({ title: action.title, location: action.location });
        applied.push(pickText(locale, `রুট: ${action.title}`, `Stop: ${action.title}`));
      } else if (action.type === 'add_milestone' && action.subject && action.chapter) {
        handleAddMilestone({
          subject: action.subject,
          chapter: action.chapter,
          keywords: action.keywords || action.chapter,
          scheduledTime: action.scheduledTime || '19:00',
        });
        applied.push(pickText(locale, `স্টাডি: ${action.chapter}`, `Study: ${action.chapter}`));
      } else if (action.type === 'add_goal' && action.title) {
        handleAddMonthlyGoal(action.title, Math.max(1, Number(action.target) || 1));
        applied.push(pickText(locale, `লক্ষ্য: ${action.title}`, `Goal: ${action.title}`));
      } else if (action.type === 'complete_task') {
        const needle = (action.titleMatch || '').trim().toLowerCase();
        const found = tasks.find(
          (t) =>
            (action.id && t.id === action.id) ||
            (needle && t.title.toLowerCase().includes(needle)),
        );
        if (found && !found.completed) {
          handleToggleComplete(found.id);
          applied.push(pickText(locale, `সম্পন্ন: ${found.title}`, `Done: ${found.title}`));
        }
      } else if (action.type === 'delete_task') {
        const needle = (action.titleMatch || '').trim().toLowerCase();
        const found = tasks.find(
          (t) =>
            (action.id && t.id === action.id) ||
            (needle && t.title.toLowerCase().includes(needle)),
        );
        if (found) {
          handleDelete(found.id);
          applied.push(pickText(locale, `মুছে ফেলা: ${found.title}`, `Deleted: ${found.title}`));
        }
      } else if (action.type === 'toggle_alarm') {
        const needle = (action.labelMatch || '').trim().toLowerCase();
        const found = alarms.find(
          (a) =>
            (action.id && a.id === action.id) ||
            (needle && a.label.toLowerCase().includes(needle)),
        );
        if (found) {
          const nextEnabled =
            typeof action.enabled === 'boolean' ? action.enabled : !found.enabled;
          setAlarms((prev) =>
            prev.map((a) => (a.id === found.id ? { ...a, enabled: nextEnabled } : a)),
          );
          applied.push(
            pickText(
              locale,
              `অ্যালার্ম ${nextEnabled ? 'চালু' : 'বন্ধ'}: ${found.label}`,
              `Alarm ${nextEnabled ? 'ON' : 'OFF'}: ${found.label}`,
            ),
          );
        }
      } else if (action.type === 'delete_alarm') {
        const needle = (action.labelMatch || '').trim().toLowerCase();
        const found = alarms.find(
          (a) =>
            (action.id && a.id === action.id) ||
            (needle && a.label.toLowerCase().includes(needle)),
        );
        if (found) {
          handleDeleteAlarm(found.id);
          applied.push(pickText(locale, `অ্যালার্ম মুছে ফেলা: ${found.label}`, `Deleted alarm: ${found.label}`));
        }
      } else if (action.type === 'complete_habit') {
        const needle = (action.titleMatch || '').trim().toLowerCase();
        const found = habits.find(
          (h) =>
            (action.id && h.id === action.id) ||
            (needle && h.title.toLowerCase().includes(needle)),
        );
        if (found) {
          handleToggleHabitDate(found.id, selectedDate);
          applied.push(pickText(locale, `অভ্যাস টিক: ${found.title}`, `Habit checked: ${found.title}`));
        }
      } else if (action.type === 'switch_tab' && action.tab) {
        setActiveTab(action.tab);
        applied.push(pickText(locale, `ট্যাব: ${action.tab}`, `Opened: ${action.tab}`));
      }
    }
    return applied;
  };

  const handleExportBackup = () => {
    try {
      const payload = {
        app: 'RouteMe',
        exportedAt: new Date().toISOString(),
        data: currentSyncData,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `routeme-backup-${getLocalDateKey()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(pickText(locale, 'ব্যাকআপ ফাইল ডাউনলোড হয়েছে', 'Backup JSON downloaded'));
    } catch {
      showToast(pickText(locale, 'ব্যাকআপ সেভ করা যায়নি', 'Failed to export backup'));
    }
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const data = (parsed?.data ?? parsed) as SyncData;
        if (!data || typeof data !== 'object') {
          throw new Error('Invalid JSON');
        }
        applySyncData(data);
        showToast(pickText(locale, 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে!', 'Backup restored!'));
      } catch {
        showToast(pickText(locale, 'সঠিক RouteMe ব্যাকআপ ফাইল নয়', 'Invalid backup JSON file'));
      }
    };
    reader.readAsText(file);
  };

  const handleDeleteMilestone = (id: string) => {
    const removed = milestones.find((m) => m.id === id);
    if (!removed) return;
    setMilestones((prev) => prev.filter((m) => m.id !== id));
    showToast(pickText(locale, 'মাইলস্টোন মুছে ফেলা হয়েছে', 'Milestone deleted'), () => {
      setMilestones((prev) => [removed, ...prev]);
    });
  };

  if (shareCode) {
    return <PublicShareView code={shareCode} />;
  }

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

  if (appPinHash && !pinUnlocked) {
    return (
      <AppLockGate
        expectedHash={appPinHash}
        userEmail={authUser?.email}
        locale={locale}
        onUnlock={() => setPinUnlocked(true)}
        onResetPin={() => {
          saveAppPinHash(null);
          setAppPinHash(null);
          setPinUnlocked(true);
          showToast(pickText(locale, 'PIN রিসেট হয়েছে', 'PIN has been reset'));
        }}
      />
    );
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-10">
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-5 sm:px-6 sm:py-8">
        <Header
          totalTasks={tasksForSelectedDate.length}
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

        {Math.abs(clockDriftSec) > 120 && (
          <div
            className="rounded-xl border px-3.5 py-2 text-xs font-medium"
            style={{
              backgroundColor: 'var(--rm-ochre-soft)',
              borderColor: 'color-mix(in srgb, var(--rm-ochre) 42%, transparent)',
              color: 'var(--rm-ochre)',
            }}
          >
            {pickText(
              locale,
              `সতর্কতা: আপনার ডিভাইসের ঘড়ি সার্ভারের সময়ের চেয়ে প্রায় ${Math.round(Math.abs(clockDriftSec) / 60)} মিনিট আলাদা। সঠিক অ্যালার্মের জন্য ফোনের "Automatic Date & Time" চালু করুন।`,
              `Warning: Your device clock is off by ~${Math.round(Math.abs(clockDriftSec) / 60)} min from server time. Enable Automatic Date & Time for accurate alarms.`,
            )}
          </div>
        )}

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
              <DateNavBar
                selectedDate={selectedDate}
                locale={locale}
                onChangeDate={setSelectedDate}
              />

              <div className="flex justify-end">
                <div
                  className="inline-flex rounded-xl border p-0.5 text-[11px] font-bold"
                  style={{ backgroundColor: 'var(--rm-surface)', borderColor: 'var(--rm-line)' }}
                >
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('list')}
                    className="rounded-lg px-3 py-1 transition"
                    style={
                      taskViewMode === 'list'
                        ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                        : { color: 'var(--rm-muted)' }
                    }
                  >
                    {pickText(locale, 'লিস্ট', 'List')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('timeline')}
                    className="rounded-lg px-3 py-1 transition"
                    style={
                      taskViewMode === 'timeline'
                        ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                        : { color: 'var(--rm-muted)' }
                    }
                  >
                    {pickText(locale, 'টাইমলাইন', 'Timeline')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskViewMode('month')}
                    className="rounded-lg px-3 py-1 transition"
                    style={
                      taskViewMode === 'month'
                        ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                        : { color: 'var(--rm-muted)' }
                    }
                  >
                    {pickText(locale, 'মাস', 'Month')}
                  </button>
                </div>
              </div>

              {taskViewMode === 'month' && (
                <MonthlyTimelineView
                  selectedDate={selectedDate}
                  locale={locale}
                  tasks={tasks}
                  habits={habits}
                  focusSessions={focusSessions}
                  exams={exams}
                  classRoutine={classRoutine}
                  classConfirmations={classConfirmations}
                  onSelectDateAndOpenTimeline={(dateKey) => {
                    setSelectedDate(dateKey);
                    setTaskViewMode('timeline');
                  }}
                />
              )}

              {taskViewMode === 'timeline' && (
                <DailyTimelineView
                  selectedDate={selectedDate}
                  locale={locale}
                  clockFormat={clockFormat}
                  tasks={tasksForSelectedDate}
                  alarms={alarms}
                  milestones={milestones}
                  habits={habits}
                  routeStops={stopsForSelectedDate}
                  exams={exams}
                  flashcards={flashcards}
                  onToggleTask={handleToggleComplete}
                  onToggleHabitDate={handleToggleHabitDate}
                  onToggleStop={(id) =>
                    setRouteStops((prev) =>
                      prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
                    )
                  }
                />
              )}

              {carryOverTasks.length > 0 && (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs"
                  style={{
                    backgroundColor: 'var(--rm-ochre-soft)',
                    borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                  }}
                >
                  <span className="font-medium" style={{ color: 'var(--rm-ochre)' }}>
                    {pickText(
                      locale,
                      `আগের দিনের ${carryOverTasks.length}টি কাজ এখনো বাকি আছে`,
                      `${carryOverTasks.length} incomplete task(s) from previous days`,
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleCarryOverToToday}
                    className="rm-press rounded-lg px-2.5 py-1 text-[11px] font-bold text-[#FFFDF9]"
                    style={{ backgroundColor: 'var(--rm-ochre)' }}
                  >
                    {pickText(locale, 'আজে নিয়ে আসুন', 'Move to Today')}
                  </button>
                </div>
              )}

              <DailyBriefingCard
                locale={locale}
                pendingTaskTitles={tasksForSelectedDate.filter((t) => !t.completed).map((t) => t.title)}
                habitCount={habits.length}
                todayFocusMin={focusSessions
                  .filter((s) => s.date === selectedDate)
                  .reduce((sum, s) => sum + s.minutes, 0)}
              />

              <RoutineTemplatesCard
                locale={locale}
                selectedDate={selectedDate}
                pendingTasks={tasksForSelectedDate.filter((t) => !t.completed)}
                onApplyActions={handleExecuteAiActions}
                onRescheduleTasksToTomorrow={handleRescheduleTasksToTomorrow}
              />

              <QuickAddForm
                locale={locale}
                selectedDate={selectedDate}
                onAddTask={handleAddTask}
                onVoiceAlarm={(label, time) => {
                  handleAddAlarm({
                    label,
                    time,
                    enabled: true,
                    challengeType: 'math',
                    ringtone: 'classic',
                    volumeMode: 'max',
                    wakeCheckEnabled: true,
                  });
                }}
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
                        clockFormat={clockFormat}
                        canPinTopPriority={topPriorityTasks.length < 3}
                        onToggleComplete={handleToggleComplete}
                        onToggleTopPriority={handleToggleTopPriority}
                        onUpdateTitle={handleUpdateTitle}
                        onUpdateTask={handleUpdateTask}
                        onMoveTomorrow={handleMoveTaskTomorrow}
                        onStartFocus={handleStartTaskFocus}
                        onDelete={handleDelete}
                        onAddSubtask={handleAddSubtask}
                        onAddSubtasksBatch={handleAddSubtasksBatch}
                        onToggleSubtask={handleToggleSubtask}
                        onDeleteSubtask={handleDeleteSubtask}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Compact Daily Progress Strip */}
              {tasksForSelectedDate.length > 0 && (() => {
                const total = tasksForSelectedDate.length;
                const pct = Math.round((completedCount / total) * 100);
                const remMin = tasksForSelectedDate
                  .filter((t) => !t.completed)
                  .reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
                return (
                  <div className="rm-card flex flex-col gap-1.5 rounded-2xl px-4 py-3">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>
                        {pickText(
                          locale,
                          `আজকের অগ্রগতি: ${completedCount}/${total} কাজ (${pct}%)`,
                          `Today: ${completedCount}/${total} done (${pct}%)`,
                        )}
                      </span>
                      {remMin > 0 && (
                        <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                          {pickText(locale, `বাকি ~${remMin} মি.`, `~${remMin}m left`)}
                        </span>
                      )}
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: 'var(--rm-surface)' }}
                    >
                      <div
                        className="rm-bar-fill h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: pct >= 100 ? 'var(--rm-pine)' : 'var(--rm-brand)',
                        }}
                      />
                    </div>
                  </div>
                );
              })()}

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
                        clockFormat={clockFormat}
                        canPinTopPriority={topPriorityTasks.length < 3}
                        onToggleComplete={handleToggleComplete}
                        onToggleTopPriority={handleToggleTopPriority}
                        onUpdateTitle={handleUpdateTitle}
                        onUpdateTask={handleUpdateTask}
                        onMoveTomorrow={handleMoveTaskTomorrow}
                        onStartFocus={handleStartTaskFocus}
                        onDelete={handleDelete}
                        onAddSubtask={handleAddSubtask}
                        onAddSubtasksBatch={handleAddSubtasksBatch}
                        onToggleSubtask={handleToggleSubtask}
                        onDeleteSubtask={handleDeleteSubtask}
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
              onUpdateAlarm={handleUpdateAlarm}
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
              flashcards={flashcards}
              exams={exams}
              classRoutine={classRoutine}
              classConfirmations={classConfirmations}
              locale={locale}
              clockFormat={clockFormat}
              onAddMilestone={handleAddMilestone}
              onMarkProofSubmitted={handleMarkProof}
              onMarkQuizPassed={handleMarkQuiz}
              onDeleteMilestone={handleDeleteMilestone}
              onAddFlashcards={handleAddFlashcards}
              onReviewFlashcard={handleReviewFlashcard}
              onDeleteFlashcard={handleDeleteFlashcard}
              onAddExam={handleAddExam}
              onStepExamChapter={handleStepExamChapter}
              onDeleteExam={handleDeleteExam}
              onAddClassRoutineItems={handleAddClassRoutineItems}
              onUpdateClassRoutineItem={handleUpdateClassRoutineItem}
              onDeleteClassRoutineItem={handleDeleteClassRoutineItem}
              onConfirmClassesForDate={handleConfirmClassesForDate}
            />
          )}

          {activeTab === 'habits' && (
            <div className="space-y-4">
              <DateNavBar
                selectedDate={selectedDate}
                locale={locale}
                onChangeDate={setSelectedDate}
              />
              <HabitTracker
                habits={habits}
                selectedDate={selectedDate}
                locale={locale}
                onAddHabit={handleAddHabit}
                onUpdateHabit={handleUpdateHabit}
                onToggleHabitDate={handleToggleHabitDate}
                onDeleteHabit={handleDeleteHabit}
              />
            </div>
          )}

          {activeTab === 'route' && (
            <div className="space-y-4">
              <DateNavBar
                selectedDate={selectedDate}
                locale={locale}
                onChangeDate={setSelectedDate}
              />
              <RoutePlanner
                stops={stopsForSelectedDate}
                locale={locale}
                onAddStop={handleAddStop}
                onToggleStop={(id) =>
                  setRouteStops((prev) =>
                    prev.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
                  )
                }
                onMoveStop={handleMoveStop}
                onDeleteStop={handleDeleteStop}
                onResetStops={() =>
                  setRouteStops((prev) =>
                    prev.map((s) =>
                      getStopDate(s) === selectedDate ? { ...s, completed: false } : s,
                    ),
                  )
                }
              />
            </div>
          )}

          {activeTab === 'focus' && (
            <FocusAndNotes
              locale={locale}
              scratchpad={scratchpad}
              todayFocusMinutes={focusSessions
                .filter((s) => s.date === getLocalDateKey())
                .reduce((sum, s) => sum + s.minutes, 0)}
              focusDailyGoalMin={focusDailyGoalMin}
              onChangeScratchpad={setScratchpad}
              onCompleteSession={handleCompleteFocusSession}
            />
          )}

          {activeTab === 'progress' && (
            <div className="space-y-4">
              <DateNavBar
                selectedDate={selectedDate}
                locale={locale}
                onChangeDate={setSelectedDate}
              />
              <ProgressTab
                locale={locale}
                authToken={authToken}
                selectedDate={selectedDate}
                tasks={tasks}
                habits={habits}
                routeStops={routeStops}
                alarms={alarms}
                milestones={milestones}
                focusSessions={focusSessions}
                focusDailyGoalMin={focusDailyGoalMin}
                reflections={reflections}
                monthlyGoals={monthlyGoals}
                onChangeFocusGoal={setFocusDailyGoalMin}
                onSaveReflection={handleSaveReflection}
                onAddMonthlyGoal={handleAddMonthlyGoal}
                onStepMonthlyGoal={handleStepMonthlyGoal}
                onDeleteMonthlyGoal={handleDeleteMonthlyGoal}
              />
            </div>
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
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          hasPinLock={Boolean(appPinHash)}
          onSetPinHash={(hash) => {
            setAppPinHash(hash);
            setPinUnlocked(true);
            showToast(
              hash
                ? pickText(locale, 'অ্যাপ PIN লক চালু হয়েছে', 'App PIN Lock enabled')
                : pickText(locale, 'অ্যাপ PIN লক বন্ধ করা হয়েছে', 'App PIN Lock removed'),
            );
          }}
          nightlyReminder={nightlyReminder}
          onToggleNightlyReminder={setNightlyReminder}
        />
      )}

      {/* 5-Minute Morning Wake-Up Check-in Modal */}
      {wakeCheckDue && wakeCheckPending && !ringingAlarm && (
        <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="rm-card rm-modal-in w-full max-w-sm space-y-4 rounded-2xl p-6 text-center shadow-2xl">
            <div
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-[#FFFDF9]"
              style={{ backgroundColor: 'var(--rm-pine)' }}
            >
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h2 className="font-display text-lg font-bold">
                {pickText(locale, 'তুমি কি এখনো জেগে আছো?', 'Are you still awake?')}
              </h2>
              <p className="text-xs" style={{ color: 'var(--rm-muted)' }}>
                {wakeCheckPending.label} •{' '}
                {pickText(locale, '৫ মিনিট পরের ওয়েক-আপ চেক-ইন', '5-minute morning check-in')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setWakeCheckDue(false);
                setWakeCheckPending(null);
                showToast(pickText(locale, 'দারুণ! শুভ সকাল', 'Great! Good morning'));
              }}
              className="rm-btn-primary w-full rounded-xl py-2.5 text-sm font-bold"
            >
              {pickText(locale, 'হ্যাঁ, আমি জেগে আছি!', 'Yes, I am awake!')}
            </button>
          </div>
        </div>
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

      {/* Floating RouteMe AI Assistant Button */}
      <button
        type="button"
        onClick={() => setShowAiModal(true)}
        aria-label="Open RouteMe AI Assistant"
        title={pickText(locale, 'RouteMe AI চ্যাট', 'RouteMe AI Chat')}
        className="rm-btn-primary rm-press fixed bottom-20 right-4 z-40 flex h-12 w-12 items-center justify-center rounded-full shadow-xl sm:bottom-6 sm:right-6"
      >
        <Sparkles className="h-5 w-5" />
      </button>

      {/* RouteMe AI Chat Modal */}
      {showAiModal && (
        <AiAssistantModal
          locale={locale}
          selectedDate={selectedDate}
          tasks={tasksForSelectedDate.map((t) => ({
            id: t.id,
            title: t.title,
            completed: t.completed,
          }))}
          alarms={alarms.map((a) => ({
            id: a.id,
            label: a.label,
            time: a.time,
            enabled: a.enabled,
          }))}
          habits={habits.map((h) => ({ id: h.id, title: h.title }))}
          todayFocusMin={focusSessions
            .filter((s) => s.date === selectedDate)
            .reduce((sum, s) => sum + s.minutes, 0)}
          onExecuteActions={handleExecuteAiActions}
          onClose={() => setShowAiModal(false)}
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
