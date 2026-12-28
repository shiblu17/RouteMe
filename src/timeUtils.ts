/**
 * Central date & time utility for RouteMe (Single Source of Truth).
 * Always uses the user's LOCAL device calendar date (YYYY-MM-DD),
 * preventing the UTC+6 midnight-to-6AM off-by-one-day bug.
 */

const CLOCK_DRIFT_KEY = 'routeme.clockDriftSec';

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function toLocalDateKeyFromIso(iso: string | undefined | null, fallback?: string): string {
  if (!iso) return fallback ?? getLocalDateKey();
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : (fallback ?? getLocalDateKey());
  }
  return getLocalDateKey(parsed);
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function getLocalHourMinute(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatClockTime(timeStr: string, clockFormat: '12h' | '24h' = '12h'): string {
  if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr.trim())) return timeStr;
  const [hRaw, mStr] = timeStr.trim().split(':');
  const h = Number(hRaw);
  if (Number.isNaN(h) || h < 0 || h > 23) return timeStr;
  if (clockFormat === '24h') {
    return `${String(h).padStart(2, '0')}:${mStr}`;
  }
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${period}`;
}

export function getTzOffsetMinutes(): number {
  return new Date().getTimezoneOffset();
}

export function saveClockDriftSeconds(driftSec: number): void {
  try {
    localStorage.setItem(CLOCK_DRIFT_KEY, String(Math.round(driftSec)));
  } catch {
    // Ignore storage errors
  }
}

export function loadClockDriftSeconds(): number {
  try {
    const raw = localStorage.getItem(CLOCK_DRIFT_KEY);
    const num = Number(raw);
    return Number.isFinite(num) ? num : 0;
  } catch {
    return 0;
  }
}
