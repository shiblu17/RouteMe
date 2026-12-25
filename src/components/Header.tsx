import { Download, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import type { ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  totalTasks: number;
  completedTasks: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'শুভ সকাল';
  if (hour < 17) return 'শুভ দুপুর';
  if (hour < 20) return 'শুভ সন্ধ্যা';
  return 'শুভ রাত্রি';
}

function getInitialDateInfo() {
  const now = new Date();
  return {
    greeting: getGreeting(now.getHours()),
    dayNum: String(now.getDate()).padStart(2, '0'),
    monthShort: new Intl.DateTimeFormat('en-US', { month: 'short' }).format(now).toUpperCase(),
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now),
  };
}

export function Header({
  totalTasks,
  completedTasks,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const [{ greeting, dayNum, monthShort, weekday }] = useState(getInitialDateInfo);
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

      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3.5">
          <BrandLogo className="h-11 w-11 shrink-0 drop-shadow-sm sm:h-12 sm:w-12" />
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-2xl font-bold tracking-tight sm:text-[26px]">
                RouteMe
              </h1>
              <span
                className="hidden text-[11px] font-medium tracking-wider uppercase sm:inline"
                style={{ color: 'var(--rm-brand)' }}
              >
                পথ ও পরিকল্পনা
              </span>
            </div>
            <p className="truncate text-xs sm:text-sm" style={{ color: 'var(--rm-muted)' }}>
              {greeting} <span className="opacity-45">•</span> {weekday}, {monthShort} {dayNum}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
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
                  className="transition-all duration-300"
                />
              </svg>
              <span className="font-mono-num absolute text-[10px] font-bold">
                {progress}%
              </span>
            </div>
            <div className="leading-tight">
              <p className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: 'var(--rm-muted)' }}>
                আজকের কাজ
              </p>
              <p className="font-mono-num text-xs font-bold">
                {completedTasks}/{totalTasks} সম্পন্ন
              </p>
            </div>
          </div>

          <a
            href="https://github.com/shiblu17/RouteMe/releases/latest/download/RouteMe.apk"
            target="_blank"
            rel="noreferrer"
            aria-label="Download RouteMe Android APK"
            title="Android অ্যাপ ডাউনলোড (.apk)"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[#FFFDF9] shadow-xs transition hover:opacity-90"
            style={{ backgroundColor: 'var(--rm-brand)' }}
          >
            <Download className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Android অ্যাপ</span>
            <span className="sm:hidden">APK</span>
          </a>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="rm-btn-secondary flex h-10 w-10 items-center justify-center rounded-xl"
          >
            {theme === 'dark' ? (
              <Sun className="h-[18px] w-[18px]" style={{ color: 'var(--rm-ochre)' }} />
            ) : (
              <Moon className="h-[18px] w-[18px]" style={{ color: 'var(--rm-ink)' }} />
            )}
          </button>
        </div>
      </div>

      {/* Compact mobile progress strip */}
      <div className="mt-3.5 sm:hidden">
        <div className="mb-1 flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--rm-muted)' }}>
          <span>আজকের অগ্রগতি</span>
          <span className="font-mono-num font-semibold" style={{ color: 'var(--rm-ink)' }}>
            {completedTasks}/{totalTasks} ({progress}%)
          </span>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--rm-surface)' }}
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{ width: `${progress}%`, backgroundColor: 'var(--rm-pine)' }}
          />
        </div>
      </div>
    </header>
  );
}
