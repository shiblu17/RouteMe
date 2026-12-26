import type {
  AlarmItem,
  AuthUser,
  ClockFormat,
  Habit,
  Locale,
  RouteStop,
  StudyMilestone,
  Task,
  ThemeMode,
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

const DEFAULT_TASKS: Task[] = [
  {
    id: 'sample-1',
    title: 'সকালের হাঁটা ও ১৫ মিনিট স্ট্রেচিং',
    completed: true,
    priority: 'medium',
    timeBlock: 'morning',
    category: 'health',
    isTopPriority: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'sample-2',
    title: 'গুরুত্বপূর্ণ প্রজেক্টের কাজ শেষ করা',
    completed: false,
    priority: 'high',
    timeBlock: 'morning',
    category: 'work',
    isTopPriority: true,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'sample-3',
    title: 'ব্যাংক ও কাঁচাবাজার সেরে আসা',
    completed: false,
    priority: 'high',
    timeBlock: 'afternoon',
    category: 'outside',
    isTopPriority: true,
    location: 'Local Market & Bank',
    notes: 'এটিএম থেকে টাকা তুলে তারপর বাজার',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'sample-4',
    title: 'রাতের খাবারের পর ২০ মিনিট বই পড়া',
    completed: false,
    priority: 'low',
    timeBlock: 'night',
    category: 'personal',
    isTopPriority: false,
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_HABITS: Habit[] = [
  {
    id: 'habit-1',
    title: 'সকালে ২ গ্লাস পানি পান ও হাঁটা',
    streak: 3,
    lastCompletedDate: null,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'habit-2',
    title: 'অন্তত ২০ মিনিট বই বা আর্টিকেল পড়া',
    streak: 5,
    lastCompletedDate: null,
    createdAt: new Date().toISOString(),
  },
];

const DEFAULT_ROUTE_STOPS: RouteStop[] = [
  {
    id: 'stop-1',
    title: 'ব্যাংক / এটিএম',
    location: 'Motijheel, Dhaka',
    note: 'টাকা তোলা ও চেক জমা',
    completed: false,
  },
  {
    id: 'stop-2',
    title: 'ফার্মেসি',
    location: 'Shahbag, Dhaka',
    note: 'নিয়মিত ওষুধ কেনা',
    completed: false,
  },
  {
    id: 'stop-3',
    title: 'কাঁচাবাজার',
    location: 'Karwan Bazar, Dhaka',
    note: 'সাপ্তাহিক সবজি ও ফলমূল',
    completed: false,
  },
];

const DEFAULT_ALARMS: AlarmItem[] = [
  {
    id: 'alarm-1',
    label: 'সকালের ঘুম ভাঙার অ্যালার্ম',
    time: '06:00',
    enabled: true,
    challengeType: 'math',
    lastTriggeredDate: null,
    solvedCount: 0,
  },
];

const DEFAULT_STUDY: StudyMilestone[] = [
  {
    id: 'study-1',
    subject: 'Physics',
    chapter: 'Chapter 2: Motion & Velocity',
    keywords: 'velocity, acceleration, speed',
    scheduledTime: '19:00',
    proofSubmitted: false,
    quizPassed: false,
    completed: false,
    createdAt: new Date().toISOString(),
  },
];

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
  const data = safeLoad<Task[]>(TASKS_STORAGE_KEY, DEFAULT_TASKS);
  return Array.isArray(data) ? data : DEFAULT_TASKS;
}

export function saveTasks(tasks: Task[]): void {
  safeSave(TASKS_STORAGE_KEY, tasks);
}

export function loadHabits(): Habit[] {
  const data = safeLoad<Habit[]>(HABITS_STORAGE_KEY, DEFAULT_HABITS);
  return Array.isArray(data) ? data : DEFAULT_HABITS;
}

export function saveHabits(habits: Habit[]): void {
  safeSave(HABITS_STORAGE_KEY, habits);
}

export function loadRouteStops(): RouteStop[] {
  const data = safeLoad<RouteStop[]>(ROUTE_STOPS_STORAGE_KEY, DEFAULT_ROUTE_STOPS);
  return Array.isArray(data) ? data : DEFAULT_ROUTE_STOPS;
}

export function saveRouteStops(stops: RouteStop[]): void {
  safeSave(ROUTE_STOPS_STORAGE_KEY, stops);
}

export function loadAlarms(): AlarmItem[] {
  const data = safeLoad<AlarmItem[]>(ALARMS_STORAGE_KEY, DEFAULT_ALARMS);
  return Array.isArray(data) ? data : DEFAULT_ALARMS;
}

export function saveAlarms(alarms: AlarmItem[]): void {
  safeSave(ALARMS_STORAGE_KEY, alarms);
}

export function loadStudyMilestones(): StudyMilestone[] {
  const data = safeLoad<StudyMilestone[]>(STUDY_STORAGE_KEY, DEFAULT_STUDY);
  return Array.isArray(data) ? data : DEFAULT_STUDY;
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
