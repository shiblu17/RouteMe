import { CalendarDays, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { Locale } from '../types';

interface DateNavBarProps {
  selectedDate: string; // YYYY-MM-DD
  locale: Locale;
  onChangeDate: (dateKey: string) => void;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

function formatReadableDate(dateKey: string, locale: Locale): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-US' : 'bn-BD', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function DateNavBar({ selectedDate, locale, onChangeDate }: DateNavBarProps) {
  const todayKey = getLocalDateKey();
  const isToday = selectedDate === todayKey;
  const yesterdayKey = shiftDateKey(todayKey, -1);
  const tomorrowKey = shiftDateKey(todayKey, 1);

  const relativeTag = isToday
    ? pickText(locale, 'আজ', 'Today')
    : selectedDate === yesterdayKey
      ? pickText(locale, 'গতকাল', 'Yesterday')
      : selectedDate === tomorrowKey
        ? pickText(locale, 'আগামীকাল', 'Tomorrow')
        : null;

  return (
    <div
      className="rm-card flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2.5"
      style={{ borderColor: 'var(--rm-line)' }}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChangeDate(shiftDateKey(selectedDate, -1))}
          aria-label={pickText(locale, 'আগের দিন', 'Previous day')}
          className="rm-btn-secondary rm-press rounded-lg p-1.5"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <label className="relative inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold" style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}>
          <CalendarDays className="h-3.5 w-3.5" style={{ color: 'var(--rm-brand)' }} />
          {relativeTag && (
            <span
              className="rounded px-1.5 py-0.5 text-[10px] font-bold text-[#FFFDF9]"
              style={{ backgroundColor: isToday ? 'var(--rm-brand)' : 'var(--rm-pine)' }}
            >
              {relativeTag}
            </span>
          )}
          <span className="font-mono-num">{formatReadableDate(selectedDate, locale)}</span>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) onChangeDate(e.target.value);
            }}
            aria-label="Select date"
            className="absolute inset-0 cursor-pointer opacity-0"
          />
        </label>

        <button
          type="button"
          onClick={() => onChangeDate(shiftDateKey(selectedDate, 1))}
          aria-label={pickText(locale, 'পরের দিন', 'Next day')}
          className="rm-btn-secondary rm-press rounded-lg p-1.5"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {!isToday && (
        <button
          type="button"
          onClick={() => onChangeDate(todayKey)}
          className="rm-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold"
          style={{
            backgroundColor: 'var(--rm-brand-soft)',
            borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
            color: 'var(--rm-brand)',
          }}
        >
          <RotateCcw className="h-3 w-3" />
          {pickText(locale, 'আজে ফিরুন', 'Back to Today')}
        </button>
      )}
    </div>
  );
}
