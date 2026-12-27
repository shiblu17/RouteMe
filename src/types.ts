export type Priority = 'high' | 'medium' | 'low';

export type TimeBlock = 'morning' | 'afternoon' | 'evening' | 'night';

export type Category = 'personal' | 'work' | 'shopping' | 'health' | 'outside';

export type TaskRecurrence = 'none' | 'daily' | 'weekly';

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  priority: Priority;
  timeBlock: TimeBlock;
  category: Category;
  isTopPriority: boolean;
  location?: string;
  notes?: string;
  recurrence?: TaskRecurrence;
  dueDate?: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:MM (24-hour)
  estimatedMinutes?: number; // e.g. 15, 30, 45, 60, 90, 120
  lastCompletedDate?: string | null; // YYYY-MM-DD
  subtasks?: Subtask[];
  createdAt: string;
}

export type HabitCategory = 'health' | 'study' | 'routine' | 'faith' | 'personal';

export interface Habit {
  id: string;
  title: string;
  category?: HabitCategory;
  streak: number;
  lastCompletedDate: string | null; // YYYY-MM-DD
  completedDates?: string[]; // YYYY-MM-DD history
  createdAt: string;
}

export interface RouteStop {
  id: string;
  title: string;
  location: string;
  note?: string;
  date?: string; // YYYY-MM-DD
  completed: boolean;
}

export type AlarmChallengeType = 'math' | 'quiz' | 'riddle';

export type AlarmRingtone =
  | 'rooster'
  | 'ambulance'
  | 'police'
  | 'train_horn'
  | 'airhorn'
  | 'emergency'
  | 'tornado'
  | 'klaxon'
  | 'heavy_alarm'
  | 'classic'
  | 'siren'
  | 'radar'
  | 'chime'
  | 'bell'
  | 'system';

export type AlarmVolumeMode = 'max' | 'gradual';

export interface AlarmItem {
  id: string;
  label: string;
  time: string; // HH:MM (24-hour)
  enabled: boolean;
  challengeType: AlarmChallengeType;
  ringtone?: AlarmRingtone;
  repeatDays?: number[]; // 0=Sun..6=Sat (empty/undefined = every day)
  volumeMode?: AlarmVolumeMode;
  wakeCheckEnabled?: boolean;
  lastTriggeredDate?: string | null;
  solvedCount: number;
}

export interface WakeCheckPending {
  alarmId: string;
  label: string;
  dueAt: number; // ms timestamp
}

export interface StudyMilestone {
  id: string;
  subject: string;
  chapter: string;
  keywords: string; // comma-separated keywords for proof matching
  scheduledTime: string; // HH:MM
  pdfName?: string;
  proofSubmitted: boolean;
  quizPassed: boolean;
  completed: boolean;
  revisionScheduled?: boolean;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  distractions?: number;
  completedAt: string;
}

export type MoodLevel = 'high' | 'medium' | 'low';

export interface DailyReflection {
  wentWell: string;
  tomorrow: string;
  mood?: MoodLevel;
  updatedAt: string;
}

export interface Flashcard {
  id: string;
  subject: string;
  chapter?: string;
  front: string;
  back: string;
  intervalDays: number; // spaced repetition interval: 1, 3, 7, 14, 30
  nextReviewDate: string; // YYYY-MM-DD
  reviewCount: number;
  createdAt: string;
}

export interface ExamCountdown {
  id: string;
  title: string;
  subject: string;
  examDate: string; // YYYY-MM-DD
  totalChapters: number;
  completedChapters: number;
  createdAt: string;
}

export interface ClassRoutineItem {
  id: string;
  dayOfWeek: number; // 0=Sun..6=Sat
  subject: string;
  teacher: string;
  room?: string;
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
}

export interface ClassConfirmation {
  id: string;
  date: string; // YYYY-MM-DD
  routineItemId: string;
  startTime: string; // HH:MM (confirmed/edited)
  endTime: string; // HH:MM (confirmed/edited)
  linkedTaskId: string;
}

export interface MonthlyGoal {
  id: string;
  title: string;
  monthKey: string; // YYYY-MM
  target: number;
  current: number;
}

export type ActiveTab = 'tasks' | 'habits' | 'route' | 'alarm' | 'study' | 'focus' | 'progress';

export type ThemeMode = 'light' | 'dark';

export type Locale = 'bn' | 'en';

export type ClockFormat = '12h' | '24h';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
}

export interface SyncData {
  tasks: Task[];
  habits: Habit[];
  routeStops: RouteStop[];
  alarms: AlarmItem[];
  milestones: StudyMilestone[];
  scratchpad: string;
  focusSessions?: FocusSession[];
  focusDailyGoalMin?: number;
  reflections?: Record<string, DailyReflection>;
  monthlyGoals?: MonthlyGoal[];
  flashcards?: Flashcard[];
  exams?: ExamCountdown[];
  classRoutine?: ClassRoutineItem[];
  classConfirmations?: ClassConfirmation[];
  theme?: ThemeMode;
  locale?: Locale;
  clockFormat?: ClockFormat;
}
