import type {
  AlarmItem,
  AuthUser,
  ClassConfirmation,
  ClassRoutineItem,
  ClockFormat,
  DailyReflection,
  ExamCountdown,
  Flashcard,
  FocusSession,
  Habit,
  Locale,
  MonthlyGoal,
  RouteStop,
  StudyMilestone,
  Task,
  ThemeMode,
  WakeCheckPending,
} from './types';

const TASKS_STORAGE_KEY = 'routeme_tasks_v1';
const HABITS_STORAGE_KEY = 'routeme_habits_v1';
const ROUTE_STOPS_STORAGE_KEY = 'routeme_route_stops_v1';
const ALARMS_STORAGE_KEY = 'routeme_alarms_v1';
const STUDY_STORAGE_KEY = 'routeme_study_v1';
const SCRATCHPAD_STORAGE_KEY = 'routeme_scratchpad_v1';
const THEME_STORAGE_KEY = 'routeme_theme_v1';
const LOCALE_STORAGE_KEY = 'routeme_locale_v1';
const CLOCK_FORMAT_KEY = 'routeme_clock_format_v1';
const AUTH_TOKEN_KEY = 'routeme_auth_token_v1';
const AUTH_USER_KEY = 'routeme_auth_user_v1';
const ONBOARDING_DONE_KEY = 'routeme_onboarding_done_v1';
const FOCUS_SESSIONS_KEY = 'routeme_focus_sessions_v1';
const FOCUS_GOAL_KEY = 'routeme_focus_goal_v1';
const REFLECTIONS_KEY = 'routeme_reflections_v1';
const WAKE_CHECK_KEY = 'routeme_wake_check_v1';
const APP_PIN_HASH_KEY = 'routeme_app_pin_hash_v1';
const NIGHTLY_REMINDER_KEY = 'routeme_nightly_reminder_v1';
const MONTHLY_GOALS_KEY = 'routeme_monthly_goals_v1';
const FLASHCARDS_KEY = 'routeme_flashcards_v1';
const EXAMS_KEY = 'routeme_exams_v1';
const CLASS_ROUTINE_KEY = 'routeme_class_routine_v1';
const CLASS_CONFIRMATIONS_KEY = 'routeme_class_confirmations_v1';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return getLocalDateKey(d);
}

const DEMO_IDS = new Set([
  'sample-1',
  'sample-2',
  'sample-3',
  'sample-4',
  'habit-1',
  'habit-2',
  'stop-1',
  'stop-2',
  'stop-3',
  'alarm-1',
  'study-1',
]);

function stripDemoItems<T extends { id: string }>(items: T[]): T[] {
  return items.filter((item) => !DEMO_IDS.has(item.id));
}

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadTasks(): Task[] {
  const data = safeLoad<Task[]>(TASKS_STORAGE_KEY, []);
  return Array.isArray(data) ? stripDemoItems(data) : [];
}

export function saveTasks(tasks: Task[]): void {
  safeSave(TASKS_STORAGE_KEY, tasks);
}

export function loadHabits(): Habit[] {
  const data = safeLoad<Habit[]>(HABITS_STORAGE_KEY, []);
  return Array.isArray(data) ? stripDemoItems(data) : [];
}

export function saveHabits(habits: Habit[]): void {
  safeSave(HABITS_STORAGE_KEY, habits);
}

export function loadRouteStops(): RouteStop[] {
  const data = safeLoad<RouteStop[]>(ROUTE_STOPS_STORAGE_KEY, []);
  return Array.isArray(data) ? stripDemoItems(data) : [];
}

export function saveRouteStops(stops: RouteStop[]): void {
  safeSave(ROUTE_STOPS_STORAGE_KEY, stops);
}

export function loadAlarms(): AlarmItem[] {
  const data = safeLoad<AlarmItem[]>(ALARMS_STORAGE_KEY, []);
  return Array.isArray(data) ? stripDemoItems(data) : [];
}

export function saveAlarms(alarms: AlarmItem[]): void {
  safeSave(ALARMS_STORAGE_KEY, alarms);
}

export function loadStudyMilestones(): StudyMilestone[] {
  const data = safeLoad<StudyMilestone[]>(STUDY_STORAGE_KEY, []);
  return Array.isArray(data) ? stripDemoItems(data) : [];
}

export function clearUserDataStorage(): void {
  try {
    localStorage.removeItem(TASKS_STORAGE_KEY);
    localStorage.removeItem(HABITS_STORAGE_KEY);
    localStorage.removeItem(ROUTE_STOPS_STORAGE_KEY);
    localStorage.removeItem(ALARMS_STORAGE_KEY);
    localStorage.removeItem(STUDY_STORAGE_KEY);
    localStorage.removeItem(SCRATCHPAD_STORAGE_KEY);
    localStorage.removeItem(FOCUS_SESSIONS_KEY);
    localStorage.removeItem(FOCUS_GOAL_KEY);
    localStorage.removeItem(REFLECTIONS_KEY);
    localStorage.removeItem(WAKE_CHECK_KEY);
    localStorage.removeItem(MONTHLY_GOALS_KEY);
    localStorage.removeItem(FLASHCARDS_KEY);
    localStorage.removeItem(EXAMS_KEY);
    localStorage.removeItem(CLASS_ROUTINE_KEY);
    localStorage.removeItem(CLASS_CONFIRMATIONS_KEY);
    localStorage.removeItem('routeme.ai.history.v1');
    localStorage.removeItem('routeme.focus.lockEndAt');
    localStorage.removeItem('routeme.focus.lockDurationSec');
    localStorage.removeItem('routeme.clockDriftSec');
    localStorage.removeItem(APP_PIN_HASH_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function saveStudyMilestones(items: StudyMilestone[]): void {
  safeSave(STUDY_STORAGE_KEY, items);
}

export function loadScratchpad(): string {
  try {
    return localStorage.getItem(SCRATCHPAD_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveScratchpad(text: string): void {
  try {
    localStorage.setItem(SCRATCHPAD_STORAGE_KEY, text);
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'en' || saved === 'bn') return saved;
    return 'bn';
  } catch {
    return 'bn';
  }
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
}

export function loadClockFormat(): ClockFormat {
  try {
    const saved = localStorage.getItem(CLOCK_FORMAT_KEY);
    return saved === '24h' ? '24h' : '12h';
  } catch {
    return '12h';
  }
}

export function saveClockFormat(format: ClockFormat): void {
  try {
    localStorage.setItem(CLOCK_FORMAT_KEY, format);
  } catch {
    // Ignore storage errors
  }
}

export function loadAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function saveAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user: AuthUser | null): void {
  try {
    if (user) localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveOnboardingDone(done: boolean): void {
  try {
    if (done) localStorage.setItem(ONBOARDING_DONE_KEY, '1');
    else localStorage.removeItem(ONBOARDING_DONE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadFocusSessions(): FocusSession[] {
  const data = safeLoad<FocusSession[]>(FOCUS_SESSIONS_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveFocusSessions(sessions: FocusSession[]): void {
  safeSave(FOCUS_SESSIONS_KEY, sessions);
}

export function loadFocusDailyGoal(): number {
  const raw = safeLoad<number>(FOCUS_GOAL_KEY, 90);
  return typeof raw === 'number' && raw >= 15 && raw <= 600 ? raw : 90;
}

export function saveFocusDailyGoal(minutes: number): void {
  safeSave(FOCUS_GOAL_KEY, minutes);
}

export function loadReflections(): Record<string, DailyReflection> {
  const data = safeLoad<Record<string, DailyReflection>>(REFLECTIONS_KEY, {});
  return data && typeof data === 'object' ? data : {};
}

export function saveReflections(items: Record<string, DailyReflection>): void {
  safeSave(REFLECTIONS_KEY, items);
}

export function loadWakeCheckPending(): WakeCheckPending | null {
  return safeLoad<WakeCheckPending | null>(WAKE_CHECK_KEY, null);
}

export function saveWakeCheckPending(item: WakeCheckPending | null): void {
  try {
    if (item) localStorage.setItem(WAKE_CHECK_KEY, JSON.stringify(item));
    else localStorage.removeItem(WAKE_CHECK_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadAppPinHash(): string | null {
  try {
    return localStorage.getItem(APP_PIN_HASH_KEY);
  } catch {
    return null;
  }
}

export function saveAppPinHash(hash: string | null): void {
  try {
    if (hash) localStorage.setItem(APP_PIN_HASH_KEY, hash);
    else localStorage.removeItem(APP_PIN_HASH_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadNightlyReminder(): boolean {
  try {
    return localStorage.getItem(NIGHTLY_REMINDER_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveNightlyReminder(enabled: boolean): void {
  try {
    if (enabled) localStorage.setItem(NIGHTLY_REMINDER_KEY, '1');
    else localStorage.removeItem(NIGHTLY_REMINDER_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadMonthlyGoals(): MonthlyGoal[] {
  const data = safeLoad<MonthlyGoal[]>(MONTHLY_GOALS_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveMonthlyGoals(goals: MonthlyGoal[]): void {
  safeSave(MONTHLY_GOALS_KEY, goals);
}

export function loadFlashcards(): Flashcard[] {
  const data = safeLoad<Flashcard[]>(FLASHCARDS_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveFlashcards(cards: Flashcard[]): void {
  safeSave(FLASHCARDS_KEY, cards);
}

export function loadExams(): ExamCountdown[] {
  const data = safeLoad<ExamCountdown[]>(EXAMS_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveExams(exams: ExamCountdown[]): void {
  safeSave(EXAMS_KEY, exams);
}

export function loadClassRoutine(): ClassRoutineItem[] {
  const data = safeLoad<ClassRoutineItem[]>(CLASS_ROUTINE_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveClassRoutine(items: ClassRoutineItem[]): void {
  safeSave(CLASS_ROUTINE_KEY, items);
}

export function loadClassConfirmations(): ClassConfirmation[] {
  const data = safeLoad<ClassConfirmation[]>(CLASS_CONFIRMATIONS_KEY, []);
  return Array.isArray(data) ? data : [];
}

export function saveClassConfirmations(items: ClassConfirmation[]): void {
  safeSave(CLASS_CONFIRMATIONS_KEY, items);
}
