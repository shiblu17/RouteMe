export type Priority = 'high' | 'medium' | 'low';

export type TimeBlock = 'morning' | 'afternoon' | 'evening' | 'night';

export type Category = 'personal' | 'work' | 'shopping' | 'health' | 'outside';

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
  createdAt: string;
}

export interface Habit {
  id: string;
  title: string;
  streak: number;
  lastCompletedDate: string | null; // YYYY-MM-DD
  createdAt: string;
}

export interface RouteStop {
  id: string;
  title: string;
  location: string;
  note?: string;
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

export interface AlarmItem {
  id: string;
  label: string;
  time: string; // HH:MM (24-hour)
  enabled: boolean;
  challengeType: AlarmChallengeType;
  ringtone?: AlarmRingtone;
  lastTriggeredDate?: string | null;
  solvedCount: number;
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
  createdAt: string;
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
  theme?: ThemeMode;
  locale?: Locale;
  clockFormat?: ClockFormat;
}
