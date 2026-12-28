import { Capacitor } from '@capacitor/core';
import type { AuthUser, SyncData } from './types';

const API_BASE = Capacitor.isNativePlatform()
  ? 'https://routeme.atiquzzaman116592.workers.dev'
  : '';

interface AuthResponse {
  token: string;
  user: AuthUser;
}

let currentApiToken: string | null = null;

export function setApiAuthToken(token: string | null): void {
  currentApiToken = token;
}

async function apiFetch<T>(path: string, opts: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((opts.headers as Record<string, string>) || {}),
  };
  const resolvedToken = token ?? currentApiToken;
  if (resolvedToken) {
    headers.Authorization = `Bearer ${resolvedToken}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...opts,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      data?: unknown;
    };
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data as T;
}

export function signupApi(name: string, email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function loginApi(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function meApi(token: string): Promise<{ user: AuthUser }> {
  return apiFetch<{ user: AuthUser }>('/api/auth/me', { method: 'GET' }, token);
}

export function logoutApi(token: string): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token);
}

export function pullSyncApi(token: string): Promise<{ data: SyncData | null; updatedAt: string | null }> {
  return apiFetch<{ data: SyncData | null; updatedAt: string | null }>(
    '/api/sync',
    { method: 'GET' },
    token,
  );
}

export function pushSyncApi(
  token: string,
  data: SyncData,
  baseUpdatedAt?: string | null,
): Promise<{ ok: boolean; updatedAt: string }> {
  return apiFetch<{ ok: boolean; updatedAt: string }>(
    '/api/sync',
    {
      method: 'PUT',
      body: JSON.stringify({ data, baseUpdatedAt: baseUpdatedAt || undefined }),
    },
    token,
  );
}

export interface RemoteAppVersion {
  versionCode: number;
  versionName: string;
  downloadUrl: string;
  webHash?: string | null;
  webBundleSize?: number | null;
  webBundleUrl?: string | null;
  notes?: {
    bn?: string;
    en?: string;
  };
  updatedAt?: string;
}

export function fetchLatestAppVersionApi(): Promise<RemoteAppVersion> {
  return apiFetch<RemoteAppVersion>('/api/app-version', { method: 'GET' });
}

export interface GeneratedMcq {
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export function generateStudyQuizApi(payload: {
  subject: string;
  chapter: string;
  notes: string;
  locale: 'bn' | 'en';
}): Promise<{ questions: GeneratedMcq[]; provider: string }> {
  return apiFetch<{ questions: GeneratedMcq[]; provider: string }>('/api/study/generate-quiz', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface VoiceParsedTask {
  title: string;
  time: string;
  timeBlock: 'morning' | 'afternoon' | 'evening' | 'night';
  category: 'personal' | 'work' | 'shopping' | 'health' | 'outside';
  dayOffset: number;
  wantAlarm: boolean;
}

export function fetchHealthApi(): Promise<{ ok: boolean; serverTime?: number; serverIso?: string }> {
  return apiFetch('/api/health', { method: 'GET' });
}

export function parseVoiceTaskApi(
  transcript: string,
  todayKey: string,
): Promise<VoiceParsedTask> {
  return apiFetch<VoiceParsedTask>('/api/voice/parse', {
    method: 'POST',
    body: JSON.stringify({
      transcript,
      todayKey,
      tzOffsetMinutes: new Date().getTimezoneOffset(),
    }),
  });
}

export function fetchAiBriefingApi(payload: {
  locale: 'bn' | 'en';
  tasks: string[];
  habitCount: number;
  focusMin: number;
}): Promise<{ briefing: string; provider: string }> {
  return apiFetch<{ briefing: string; provider: string }>('/api/ai/briefing', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export type AiChatAction =
  | {
      type: 'add_task';
      title: string;
      timeBlock?: 'morning' | 'afternoon' | 'evening' | 'night';
      category?: 'personal' | 'work' | 'shopping' | 'health' | 'outside';
      priority?: 'high' | 'medium' | 'low';
      dueDate?: string;
      recurrence?: 'none' | 'daily' | 'weekly';
    }
  | { type: 'complete_task'; id?: string; titleMatch?: string }
  | { type: 'delete_task'; id?: string; titleMatch?: string }
  | {
      type: 'add_alarm';
      label: string;
      time: string;
      challengeType?: 'math' | 'quiz' | 'riddle';
      ringtone?: string;
    }
  | { type: 'toggle_alarm'; id?: string; labelMatch?: string; enabled?: boolean }
  | { type: 'delete_alarm'; id?: string; labelMatch?: string }
  | {
      type: 'add_habit';
      title: string;
      category?: 'routine' | 'health' | 'study' | 'faith' | 'personal';
    }
  | { type: 'complete_habit'; id?: string; titleMatch?: string }
  | {
      type: 'add_stop';
      title: string;
      location: string;
    }
  | {
      type: 'add_milestone';
      subject: string;
      chapter: string;
      keywords?: string;
      scheduledTime?: string;
    }
  | {
      type: 'add_goal';
      title: string;
      target?: number;
    }
  | {
      type: 'switch_tab';
      tab: 'tasks' | 'alarm' | 'study' | 'habits' | 'route' | 'focus' | 'progress';
    };

export interface AiAttachment {
  kind: 'image' | 'text' | 'pdf';
  name: string;
  mimeType?: string;
  data: string; // raw text for 'text', base64 (without data: prefix) for 'image' or 'pdf'
  fallbackText?: string; // optional row/column-preserved text extracted from PDF
}

export function sendAiChatApi(payload: {
  message: string;
  locale: 'bn' | 'en';
  todayKey: string;
  selectedDate?: string;
  currentTime?: string;
  tzOffsetMinutes?: number;
  history: { role: 'user' | 'assistant'; text: string }[];
  attachment?: AiAttachment;
  context: {
    tasks: { id: string; title: string; completed: boolean }[];
    alarms: { id: string; label: string; time: string; enabled: boolean }[];
    habits: { id: string; title: string }[];
    focusMin: number;
  };
}): Promise<{
  reply: string;
  actions: AiChatAction[];
  proposedActions?: AiChatAction[];
  provider: string;
}> {
  return apiFetch('/api/ai/chat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface ShareStats {
  weeklyScore: number;
  bestStreak: number;
  weeklyFocusMin: number;
  tasksDone: number;
  tasksTotal: number;
  updatedDate: string;
}

export function getMyShareLinkApi(
  token: string,
): Promise<{ active: boolean; code?: string; shareUrl?: string; stats?: ShareStats }> {
  return apiFetch('/api/share', { method: 'GET' }, token);
}

export function publishShareLinkApi(
  token: string,
  stats: ShareStats,
): Promise<{ code: string; shareUrl: string; stats: ShareStats }> {
  return apiFetch('/api/share', { method: 'POST', body: JSON.stringify(stats) }, token);
}

export function revokeShareLinkApi(token: string): Promise<{ ok: boolean }> {
  return apiFetch('/api/share', { method: 'DELETE' }, token);
}

export function fetchPublicShareApi(
  code: string,
): Promise<{ code: string; userName: string; stats: ShareStats; updatedAt: string }> {
  return apiFetch(`/api/share/${encodeURIComponent(code)}`, { method: 'GET' });
}

export interface StudyGroupMember {
  userId: string;
  userName: string;
  weeklyFocusMin: number;
  bestStreak: number;
  weeklyScore: number;
  isMe: boolean;
}

export interface StudyGroup {
  code: string;
  name: string;
  members: StudyGroupMember[];
}

export function getStudyGroupsApi(token: string): Promise<{ groups: StudyGroup[] }> {
  return apiFetch('/api/groups', { method: 'GET' }, token);
}

export function createStudyGroupApi(
  token: string,
  payload: { name: string; weeklyFocusMin: number; bestStreak: number; weeklyScore: number },
): Promise<{ ok: boolean; code: string; name: string }> {
  return apiFetch('/api/groups/create', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export function joinStudyGroupApi(
  token: string,
  payload: { code: string; weeklyFocusMin: number; bestStreak: number; weeklyScore: number },
): Promise<{ ok: boolean; code: string; name: string }> {
  return apiFetch('/api/groups/join', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export function syncStudyGroupsApi(
  token: string,
  payload: { weeklyFocusMin: number; bestStreak: number; weeklyScore: number },
): Promise<{ ok: boolean }> {
  return apiFetch('/api/groups/sync', { method: 'POST', body: JSON.stringify(payload) }, token);
}

export function leaveStudyGroupApi(token: string, code: string): Promise<{ ok: boolean }> {
  return apiFetch(`/api/groups/${encodeURIComponent(code)}/leave`, { method: 'DELETE' }, token);
}

export interface GeneratedFlashcard {
  front: string;
  back: string;
}

export function generateFlashcardsApi(payload: {
  subject: string;
  chapter: string;
  notes: string;
  locale: 'bn' | 'en';
}): Promise<{ cards: GeneratedFlashcard[]; provider: string }> {
  return apiFetch('/api/study/generate-flashcards', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface RecoverDayResponse {
  summary: string;
  keepIds: string[];
  moveTomorrowIds: string[];
  provider: string;
}

export function recoverDayApi(payload: {
  locale: 'bn' | 'en';
  currentHour: number;
  todayKey: string;
  tzOffsetMinutes?: number;
  pendingTasks: { id: string; title: string; priority: string; timeBlock: string }[];
}): Promise<RecoverDayResponse> {
  return apiFetch('/api/ai/recover-day', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      tzOffsetMinutes: payload.tzOffsetMinutes ?? new Date().getTimezoneOffset(),
    }),
  });
}

export function fetchMoodInsightApi(payload: {
  locale: 'bn' | 'en';
  entries: { date: string; mood: string; focusMin: number; tasksDone: number }[];
}): Promise<{ insight: string; provider: string }> {
  return apiFetch('/api/ai/mood-insight', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function breakdownTaskApi(payload: {
  title: string;
  notes?: string;
  locale: 'bn' | 'en';
}): Promise<{ subtasks: string[]; provider: string }> {
  return apiFetch('/api/ai/breakdown-task', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface ParsedRoutineClass {
  dayOfWeek: number;
  subject: string;
  teacher: string;
  room?: string;
  startTime: string;
  endTime: string;
}

export function parseClassRoutineApi(payload: {
  attachment: AiAttachment;
  locale: 'bn' | 'en';
}): Promise<{ classes: ParsedRoutineClass[]; provider: string; message?: string }> {
  return apiFetch('/api/study/parse-routine', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
