import { Capacitor } from '@capacitor/core';
import { AlarmClock, Download, Moon, Sun, User } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getGreeting, pickText } from '../i18n';
import type { AlarmItem, AuthUser, ClockFormat, Locale, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  totalTasks: number;
  completedTasks: number;
  alarms: AlarmItem[];
  theme: ThemeMode;
  locale: Locale;
  clockFormat: ClockFormat;
  user: AuthUser | null;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onOpenAccount: () => void;
}

function isRunningAsInstalledApp(): boolean {
  try {
    if (Capacitor.isNativePlatform()) return true;
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    if (nav.standalone === true) return true;
  } catch {
    // Ignore detection errors
  }
  return false;
}

function formatClock(date: Date, format: ClockFormat): { time: string; period: string } {
  const hrs24 = date.getHours();
  const mins = String(date.getMinutes()).padStart(2, '0');
  const secs = String(date.getSeconds()).padStart(2, '0');
  if (format === '24h') {
    return {
      time: `${String(hrs24).padStart(2, '0')}:${mins}:${secs}`,
      period: '',
    };
  }
  const period = hrs24 >= 12 ? 'PM' : 'AM';
  const hrs12 = hrs24 % 12 || 12;
  return {
    time: `${String(hrs12).padStart(2, '0')}:${mins}:${secs}`,
    period,
  };
}

function getNextAlarmInfo(
  alarms: AlarmItem[],
  now: Date,
  locale: Locale,
  format: ClockFormat,
): { timeText: string; countdown: string } | null {
  const enabled = alarms.filter((a) => a.enabled && a.time.includes(':'));
  if (enabled.length === 0) return null;

  let bestDiff = Infinity;
  let bestAlarm: AlarmItem | null = null;

  for (const alarm of enabled) {
    const [hh, mm] = alarm.time.split(':').map(Number);
    for (let offset = 0; offset <= 7; offset++) {
      const target = new Date(now);
      target.setDate(now.getDate() + offset);
      target.setHours(hh, mm, 0, 0);
      if (target.getTime() <= now.getTime()) continue;
      if (alarm.repeatDays && alarm.repeatDays.length > 0 && !alarm.repeatDays.includes(target.getDay())) {
        continue;
      }
      const diff = target.getTime() - now.getTime();
      if (diff < bestDiff) {
        bestDiff = diff;
        bestAlarm = alarm;
      }
      break;
    }
  }

  if (!bestAlarm) return null;
  const diffMins = Math.max(1, Math.round(bestDiff / 60000));
  const h = Math.floor(diffMins / 60);
  const m = diffMins % 60;

  const [ah, am] = bestAlarm.time.split(':').map(Number);
  const timeText =
    format === '24h'
      ? bestAlarm.time
      : `${String(ah % 12 || 12).padStart(2, '0')}:${String(am).padStart(2, '0')} ${ah >= 12 ? 'PM' : 'AM'}`;

  const countdown =
    locale === 'en'
      ? h > 0
        ? `${h}h ${m}m`
        : `${m}m`
      : h > 0
        ? `${h} ঘ. ${m} মি.`
        : `${m} মি.`;

  return { timeText, countdown };
}

export function Header({
  totalTasks,
  completedTasks,
  alarms,
  theme,
  locale,
  clockFormat,
  user,
  onToggleTheme,
  onToggleLocale,
  onOpenAccount,
}: HeaderProps) {
  const [now, setNow] = useState(() => new Date());
  const [isInstalledApp] = useState(isRunningAsInstalledApp);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const greeting = getGreeting(now.getHours(), locale);
  const dayNum = String(now.getDate()).padStart(2, '0');
  const monthShort = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(now).toUpperCase();
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(now);
  const clock = formatClock(now, clockFormat);

  const nextAlarm = useMemo(
    () => getNextAlarmInfo(alarms, now, locale, clockFormat),
    [alarms, now, locale, clockFormat],
  );

  const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (progress / 100) * circumference;

  return (
    <header className="rm-card relative overflow-hidden rounded-2xl p-4 sm:p-5">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
        style={{ backgroundColor: 'var(--rm-brand)' }}
      />

      <div className="flex items-center justify-between gap-2 sm:gap-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <BrandLogo className="h-10 w-10 shrink-0 drop-shadow-sm sm:h-12 sm:w-12" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="font-display text-xl font-bold tracking-tight sm:text-[26px]">
                RouteMe
              </h1>
              <span
                className="hidden text-[11px] font-medium tracking-wider uppercase sm:inline"
                style={{ color: 'var(--rm-brand)' }}
              >
                {pickText(locale, 'পথ ও পরিকল্পনা', 'Daily Field Journal')}
              </span>
            </div>
            <p className="truncate text-xs sm:text-sm" style={{ color: 'var(--rm-muted)' }}>
              {greeting} <span className="opacity-45">•</span> {weekday}, {monthShort} {dayNum}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div
            className="hidden items-center gap-2.5 rounded-xl border px-3 py-1.5 sm:flex"
            style={{
              backgroundColor: 'var(--rm-paper)',
              borderColor: 'var(--rm-line)',
            }}
          >
            <div className="relative flex h-10 w-10 items-center justify-center">
              <svg className="h-10 w-10 -rotate-90" viewBox="0 0 46 46">
                <circle
                  cx="23"
                  cy="23"
                  r={radius}
                  fill="none"
                  stroke="var(--rm-line)"
                  strokeWidth="3.5"
                />
                <circle
                  cx="23"
                  cy="23"
                  r={radius}
                  fill="none"
                  stroke="var(--rm-pine)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500 ease-out"
                />
              </svg>
              <span className="font-mono-num absolute text-[10px] font-bold">
                {progress}%
              </span>
            </div>
            <div className="leading-tight">
              <p
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'আজকের কাজ', 'Today')}
              </p>
              <p className="font-mono-num text-xs font-bold">
                {completedTasks}/{totalTasks}
              </p>
            </div>
          </div>

          {!isInstalledApp && (
            <a
              href="https://github.com/shiblu17/RouteMe/releases/latest/download/RouteMe.apk"
              target="_blank"
              rel="noreferrer"
              aria-label="Download RouteMe Android APK"
              title={pickText(locale, 'Android অ্যাপ ডাউনলোড (.apk)', 'Download Android App (.apk)')}
              className="rm-press inline-flex h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-semibold text-[#FFFDF9] shadow-xs hover:opacity-90 sm:h-10 sm:px-3"
              style={{ backgroundColor: 'var(--rm-brand)' }}
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{pickText(locale, 'অ্যাপ', 'APK')}</span>
            </a>
          )}

          <button
            type="button"
            onClick={onToggleLocale}
            aria-label="Switch language"
            title={pickText(locale, 'Switch to English', 'বাংলায় পরিবর্তন করুন')}
            className="rm-btn-secondary rm-press font-mono-num flex h-9 items-center gap-0.5 rounded-xl px-1.5 text-[10px] font-bold sm:h-10 sm:px-2 sm:text-[11px]"
          >
            <span
              className="rounded px-1 py-0.5 transition-colors"
              style={
                locale === 'bn'
                  ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                  : { color: 'var(--rm-muted)' }
              }
            >
              BN
            </span>
            <span
              className="rounded px-1 py-0.5 transition-colors"
              style={
                locale === 'en'
                  ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                  : { color: 'var(--rm-muted)' }
              }
            >
              EN
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="rm-btn-secondary rm-press flex h-9 w-9 items-center justify-center rounded-xl sm:h-10 sm:w-10"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 sm:h-[18px] sm:w-[18px]" style={{ color: 'var(--rm-ochre)' }} />
            ) : (
              <Moon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" style={{ color: 'var(--rm-ink)' }} />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenAccount}
            aria-label="Account & Settings"
            title={user ? user.name : pickText(locale, 'অ্যাকাউন্ট / লগইন', 'Account / Sign in')}
            className="rm-press flex h-9 w-9 items-center justify-center rounded-xl border text-xs font-bold sm:h-10 sm:w-10"
            style={
              user
                ? {
                    backgroundColor: 'var(--rm-ink)',
                    borderColor: 'var(--rm-ink)',
                    color: 'var(--rm-paper)',
                  }
                : {
                    backgroundColor: 'var(--rm-surface)',
                    borderColor: 'var(--rm-line)',
                    color: 'var(--rm-ink)',
                  }
            }
          >
            {user ? user.name.slice(0, 1).toUpperCase() : <User className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Live Digital Clock + Next Alarm Bar */}
      <div
        className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
        style={{
          backgroundColor: 'var(--rm-paper)',
          borderColor: 'var(--rm-line)',
        }}
      >
        <div className="flex items-baseline gap-1.5">
          <span className="font-mono-num text-base font-bold tracking-tight sm:text-lg">
            {clock.time}
          </span>
          {clock.period && (
            <span
              className="font-mono-num text-[11px] font-bold"
              style={{ color: 'var(--rm-brand)' }}
            >
              {clock.period}
            </span>
          )}
        </div>

        {nextAlarm ? (
          <div
            className="font-mono-num inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: 'var(--rm-ochre-soft)',
              borderColor: 'color-mix(in srgb, var(--rm-ochre) 32%, transparent)',
              color: 'var(--rm-ochre)',
            }}
          >
            <AlarmClock className="h-3 w-3 shrink-0" />
            <span>
              {nextAlarm.timeText} • {nextAlarm.countdown}
            </span>
          </div>
        ) : (
          <span className="text-[11px] font-medium" style={{ color: 'var(--rm-muted)' }}>
            {pickText(locale, 'কোনো অ্যালার্ম চালু নেই', 'No active alarm')}
          </span>
        )}
      </div>

      {/* Compact mobile progress strip */}
      <div className="mt-3 sm:hidden">
        <div
          className="mb-1 flex items-center justify-between text-[11px] font-medium"
          style={{ color: 'var(--rm-muted)' }}
        >
          <span>{pickText(locale, 'আজকের অগ্রগতি', 'Today’s progress')}</span>
          <span className="font-mono-num font-semibold" style={{ color: 'var(--rm-ink)' }}>
            {completedTasks}/{totalTasks} ({progress}%)
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--rm-surface)' }}
        >
          <div
            className="rm-bar-fill h-full rounded-full"
            style={{ width: `${progress}%`, backgroundColor: 'var(--rm-pine)' }}
          />
        </div>
      </div>
    </header>
  );
}
