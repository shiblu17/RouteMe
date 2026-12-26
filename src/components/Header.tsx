import { Capacitor } from '@capacitor/core';
import { Download, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { getGreeting, pickText } from '../i18n';
import type { Locale, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  totalTasks: number;
  completedTasks: number;
  theme: ThemeMode;
  locale: Locale;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
}

function getInitialDateInfo() {
  const now = new Date();
  return {
    hour: now.getHours(),
    dayNum: String(now.getDate()).padStart(2, '0'),
    monthShort: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(now).toUpperCase(),
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now),
  };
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

export function Header({
  totalTasks,
  completedTasks,
  theme,
  locale,
  onToggleTheme,
  onToggleLocale,
}: HeaderProps) {
  const [{ hour, dayNum, monthShort, weekday }] = useState(getInitialDateInfo);
  const [isInstalledApp] = useState(isRunningAsInstalledApp);

  const greeting = getGreeting(hour, locale);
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

      <div className="flex items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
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

        <div className="flex shrink-0 items-center gap-2">
          <div
            className="hidden items-center gap-2.5 rounded-xl border px-3 py-1.5 sm:flex"
            style={{
              backgroundColor: 'var(--rm-paper)',
              borderColor: 'var(--rm-line)',
            }}
          >
            <div className="relative flex h-11 w-11 items-center justify-center">
              <svg className="h-11 w-11 -rotate-90" viewBox="0 0 46 46">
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
                {completedTasks}/{totalTasks} {pickText(locale, 'সম্পন্ন', 'done')}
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
              className="rm-press inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-[#FFFDF9] shadow-xs hover:opacity-90 sm:h-10 sm:px-3"
              style={{ backgroundColor: 'var(--rm-brand)' }}
            >
              <Download className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">{pickText(locale, 'Android অ্যাপ', 'Get App')}</span>
              <span className="sm:hidden">APK</span>
            </a>
          )}

          <button
            type="button"
            onClick={onToggleLocale}
            aria-label="Switch language"
            title={pickText(locale, 'Switch to English', 'বাংলায় পরিবর্তন করুন')}
            className="rm-btn-secondary rm-press font-mono-num flex h-9 items-center gap-0.5 rounded-xl px-2 text-[11px] font-bold sm:h-10 sm:px-2.5"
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
              <Sun className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" style={{ color: 'var(--rm-ochre)' }} />
            ) : (
              <Moon className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" style={{ color: 'var(--rm-ink)' }} />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile progress strip */}
      <div className="mt-3.5 sm:hidden">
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
