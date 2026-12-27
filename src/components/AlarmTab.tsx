import {
  AlarmClock,
  Brain,
  Calculator,
  HelpCircle,
  Music,
  Pencil,
  Play,
  Plus,
  Repeat,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import {
  getNativeAlarmPermissions,
  isNativeAlarmSupported,
  requestNativeAlarmPermissions,
  type AlarmPermissionStatus,
} from '../nativeAlarm';
import { RINGTONES, getRingtoneLabel, previewRingtone } from '../ringtones';
import type {
  AlarmChallengeType,
  AlarmItem,
  AlarmRingtone,
  AlarmVolumeMode,
  Locale,
} from '../types';

const WEEKDAYS = [
  { idx: 6, bn: 'শ', en: 'S' },
  { idx: 0, bn: 'র', en: 'S' },
  { idx: 1, bn: 'সো', en: 'M' },
  { idx: 2, bn: 'ম', en: 'T' },
  { idx: 3, bn: 'বু', en: 'W' },
  { idx: 4, bn: 'বৃ', en: 'T' },
  { idx: 5, bn: 'শু', en: 'F' },
];

function formatRepeatDays(days: number[] | undefined, locale: Locale): string {
  if (!days || days.length === 0 || days.length === 7) {
    return pickText(locale, 'প্রতিদিন', 'Every day');
  }
  return WEEKDAYS.filter((w) => days.includes(w.idx))
    .map((w) => (locale === 'en' ? w.en : w.bn))
    .join(', ');
}

interface AlarmTabProps {
  alarms: AlarmItem[];
  locale: Locale;
  onAddAlarm: (input: Omit<AlarmItem, 'id' | 'solvedCount' | 'lastTriggeredDate'>) => void;
  onUpdateAlarm: (id: string, input: Omit<AlarmItem, 'id' | 'solvedCount' | 'lastTriggeredDate'>) => void;
  onToggleAlarm: (id: string) => void;
  onDeleteAlarm: (id: string) => void;
  onTestAlarm: (alarm: AlarmItem) => void;
}

function getTimeUntilAlarm(
  timeStr: string,
  repeatDays: number[] | undefined,
  nowMs: number,
  locale: Locale,
): string {
  if (!timeStr.includes(':')) return '';
  const [hh, mm] = timeStr.split(':').map(Number);
  const now = new Date(nowMs);
  let target: Date | null = null;
  for (let offset = 0; offset <= 7; offset++) {
    const candidate = new Date(now);
    candidate.setDate(now.getDate() + offset);
    candidate.setHours(hh, mm, 0, 0);
    if (candidate.getTime() <= now.getTime()) continue;
    if (repeatDays && repeatDays.length > 0 && !repeatDays.includes(candidate.getDay())) continue;
    target = candidate;
    break;
  }
  if (!target) return '';
  const diffMins = Math.max(1, Math.round((target.getTime() - now.getTime()) / 60000));
  const days = Math.floor(diffMins / 1440);
  const hrs = Math.floor((diffMins % 1440) / 60);
  const mins = diffMins % 60;
  if (locale === 'en') {
    if (days > 0) return `Rings in ${days}d ${hrs}h`;
    if (hrs === 0) return `Rings in ${mins}m`;
    return `Rings in ${hrs}h ${mins}m`;
  }
  if (days > 0) return `${days} দিন ${hrs} ঘণ্টা পর`;
  if (hrs === 0) return `${mins} মি. পর বাজবে`;
  return `${hrs} ঘণ্টা ${mins} মি. পর বাজবে`;
}

export function AlarmTab({
  alarms,
  locale,
  onAddAlarm,
  onUpdateAlarm,
  onToggleAlarm,
  onDeleteAlarm,
  onTestAlarm,
}: AlarmTabProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [label, setLabel] = useState('');
  const [time, setTime] = useState('06:30');
  const [challengeType, setChallengeType] = useState<AlarmChallengeType>('math');
  const [ringtone, setRingtone] = useState<AlarmRingtone>('classic');
  const [repeatDays, setRepeatDays] = useState<number[]>([]);
  const [volumeMode, setVolumeMode] = useState<AlarmVolumeMode>('max');
  const [wakeCheckEnabled, setWakeCheckEnabled] = useState(true);
  const [perms, setPerms] = useState<AlarmPermissionStatus>({
    notifications: true,
    exactAlarm: true,
  });
  const isNative = isNativeAlarmSupported();

  // Refresh countdown text every 30s without manual reload
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!isNative) return;
    getNativeAlarmPermissions().then(setPerms);
    const onFocus = () => getNativeAlarmPermissions().then(setPerms);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isNative]);

  const handleGrantPermissions = async () => {
    await requestNativeAlarmPermissions();
    const updated = await getNativeAlarmPermissions();
    setPerms(updated);
  };

  const toggleRepeatDay = (dayIdx: number) => {
    setRepeatDays((prev) =>
      prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx],
    );
  };

  const resetForm = () => {
    setEditingId(null);
    setLabel('');
    setTime('06:30');
    setChallengeType('math');
    setRingtone('classic');
    setRepeatDays([]);
    setVolumeMode('max');
    setWakeCheckEnabled(true);
  };

  const startEdit = (alarm: AlarmItem) => {
    setEditingId(alarm.id);
    setLabel(alarm.label);
    setTime(alarm.time);
    setChallengeType(alarm.challengeType);
    setRingtone(alarm.ringtone ?? 'classic');
    setRepeatDays(alarm.repeatDays ?? []);
    setVolumeMode(alarm.volumeMode ?? 'max');
    setWakeCheckEnabled(Boolean(alarm.wakeCheckEnabled));
  };

  const handleSubmitNew = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = label.trim() || pickText(locale, 'ঘুম থেকে ওঠার অ্যালার্ম', 'Wake-up alarm');
    const payload = {
      label: trimmed,
      time,
      enabled: true,
      challengeType,
      ringtone,
      repeatDays: repeatDays.length === 0 || repeatDays.length === 7 ? undefined : repeatDays,
      volumeMode,
      wakeCheckEnabled,
    };
    if (editingId) {
      onUpdateAlarm(editingId, payload);
      resetForm();
    } else {
      onAddAlarm(payload);
      setLabel('');
    }
  };

  const challengeLabel = (type: AlarmChallengeType) => {
    if (type === 'math') return pickText(locale, 'সহজ ম্যাথ', 'Math');
    if (type === 'quiz') return pickText(locale, 'কুইজ', 'Quiz');
    return pickText(locale, 'ধাঁধা', 'Riddle');
  };

  const missingPermission = isNative && (!perms.notifications || !perms.exactAlarm);

  return (
    <div className="space-y-4">
      {missingPermission && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs"
          style={{
            backgroundColor: 'var(--rm-ochre-soft)',
            borderColor: 'color-mix(in srgb, var(--rm-ochre) 38%, transparent)',
          }}
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--rm-ochre)' }} />
            <p className="leading-relaxed">
              <strong style={{ color: 'var(--rm-ochre)' }}>
                {pickText(locale, 'পারমিশন প্রয়োজন:', 'Permission required:')}
              </strong>{' '}
              {pickText(
                locale,
                'ফোন লক থাকা অবস্থায় অ্যালার্ম বাজার জন্য Notification ও Exact Alarm অনুমতি দিন।',
                'Allow Notification & Exact Alarm so alarms ring while your phone is locked.',
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={handleGrantPermissions}
            className="rm-press shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-[#FFFDF9]"
            style={{ backgroundColor: 'var(--rm-ochre)' }}
          >
            {pickText(locale, 'অনুমতি দিন', 'Allow Now')}
          </button>
        </div>
      )}

      {isNative && !missingPermission && (
        <div
          className="flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: 'var(--rm-pine-soft)',
            borderColor: 'color-mix(in srgb, var(--rm-pine) 30%, transparent)',
            color: 'var(--rm-pine)',
          }}
        >
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            {pickText(
              locale,
              'নেটিভ Android অ্যালার্ম সক্রিয় — ফোন লক বা অ্যাপ বন্ধ থাকলেও ঠিক সময়ে বাজবে।',
              'Native Android alarm active — rings on time even when locked or closed.',
            )}
          </span>
        </div>
      )}

      <div
        className="rounded-2xl border p-4 text-xs"
        style={{
          backgroundColor: 'var(--rm-brand-soft)',
          borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
        }}
      >
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" style={{ color: 'var(--rm-brand)' }} />
          <p className="leading-relaxed">
            <strong style={{ color: 'var(--rm-brand)' }}>
              {pickText(locale, 'No-Snooze মোড:', 'No-Snooze Mode:')}
            </strong>{' '}
            {pickText(
              locale,
              'এই অ্যালার্মে কোনো Snooze বাটন নেই। চ্যালেঞ্জ সলভ না করা পর্যন্ত অ্যালার্ম বাজতেই থাকবে।',
              'There is no snooze button. The alarm rings until you solve the challenge.',
            )}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmitNew} className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlarmClock className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
            <h2 className="font-display text-base font-bold">
              {editingId
                ? pickText(locale, 'অ্যালার্ম এডিট করুন', 'Edit Alarm')
                : pickText(locale, 'নতুন No-Snooze অ্যালার্ম', 'New No-Snooze Alarm')}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="rm-btn-secondary rm-press inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold"
            >
              <X className="h-3 w-3" />
              {pickText(locale, 'বাতিল', 'Cancel')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            required
            className="rm-input font-mono-num rounded-xl px-3 py-2 text-sm font-bold"
          />
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={pickText(locale, 'লেবেল (যেমন: ফজর / সকালের পড়া)', 'Label (e.g. Morning study)')}
            className="rm-input rounded-xl px-3 py-2 text-sm"
          />
          <select
            value={challengeType}
            onChange={(e) => setChallengeType(e.target.value as AlarmChallengeType)}
            className="rm-input rounded-xl px-3 py-2 text-xs font-semibold"
          >
            <option value="math">{pickText(locale, 'সহজ ম্যাথ', 'Math')}</option>
            <option value="quiz">{pickText(locale, 'কুইজ', 'Quiz')}</option>
            <option value="riddle">{pickText(locale, 'ধাঁধা', 'Riddle')}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1">
            <span
              className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold"
              style={{ color: 'var(--rm-muted)' }}
            >
              <Repeat className="h-3 w-3" />
              {pickText(locale, 'দিন:', 'Days:')}
            </span>
            {WEEKDAYS.map((wd) => {
              const selected = repeatDays.includes(wd.idx);
              return (
                <button
                  key={wd.idx}
                  type="button"
                  onClick={() => toggleRepeatDay(wd.idx)}
                  className="rm-press h-7 w-7 rounded-lg border text-[11px] font-bold transition-colors"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--rm-brand)',
                          borderColor: 'var(--rm-brand)',
                          color: '#FFFDF9',
                        }
                      : {
                          backgroundColor: 'var(--rm-paper)',
                          borderColor: 'var(--rm-line)',
                          color: 'var(--rm-muted)',
                        }
                  }
                >
                  {locale === 'en' ? wd.en : wd.bn}
                </button>
              );
            })}
            {repeatDays.length === 0 && (
              <span className="ml-1 text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                {pickText(locale, '(প্রতিদিন)', '(every day)')}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <select
              value={volumeMode}
              onChange={(e) => setVolumeMode(e.target.value as AlarmVolumeMode)}
              aria-label="Volume mode"
              className="rm-input rounded-lg px-2 py-1 text-[11px] font-semibold"
            >
              <option value="max">{pickText(locale, 'সর্বোচ্চ ভলিউম', 'Max Blast')}</option>
              <option value="gradual">{pickText(locale, 'ধীরে বাড়বে', 'Gradual Fade-in')}</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={wakeCheckEnabled}
                onChange={(e) => setWakeCheckEnabled(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-[#C84B31]"
              />
              <span>{pickText(locale, '৫ মি. পর চেক-ইন', '5m wake check')}</span>
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-1 items-center gap-1.5">
            <Music className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rm-ochre)' }} />
            <select
              value={ringtone}
              onChange={(e) => setRingtone(e.target.value as AlarmRingtone)}
              aria-label="Alarm ringtone"
              className="rm-input flex-1 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              {RINGTONES.map((r) => (
                <option key={r.id} value={r.id}>
                  {locale === 'en' ? r.en : r.bn}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => previewRingtone(ringtone)}
              title={pickText(locale, 'সাউন্ড শুনে দেখুন', 'Preview sound')}
              className="rm-btn-secondary rm-press inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-semibold"
            >
              <Play className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
              <span className="hidden sm:inline">{pickText(locale, 'শুনুন', 'Play')}</span>
            </button>
          </div>

          <button
            type="submit"
            className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            {editingId
              ? pickText(locale, 'আপডেট সেভ করুন', 'Save Changes')
              : pickText(locale, 'অ্যালার্ম সেট করুন', 'Set Alarm')}
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {alarms.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-10 text-center text-sm"
            style={{ borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }}
          >
            {pickText(locale, 'কোনো অ্যালার্ম সেট করা নেই।', 'No alarms set yet.')}
          </div>
        ) : (
          alarms.map((alarm) => (
            <div
              key={alarm.id}
              className="rm-card rm-card-interactive flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4"
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-xl border"
                  style={{
                    backgroundColor: 'var(--rm-paper)',
                    borderColor: 'var(--rm-line)',
                    color: alarm.enabled ? 'var(--rm-brand)' : 'var(--rm-muted)',
                  }}
                >
                  {alarm.challengeType === 'math' ? (
                    <Calculator className="h-5 w-5" />
                  ) : alarm.challengeType === 'quiz' ? (
                    <HelpCircle className="h-5 w-5" />
                  ) : (
                    <Brain className="h-5 w-5" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-num text-xl font-bold tracking-tight">
                      {alarm.time}
                    </span>
                    <span
                      className="rounded-md border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--rm-surface)',
                        borderColor: 'var(--rm-line)',
                        color: 'var(--rm-muted)',
                      }}
                    >
                      {challengeLabel(alarm.challengeType)}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--rm-ochre-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-ochre) 30%, transparent)',
                        color: 'var(--rm-ochre)',
                      }}
                    >
                      <Music className="h-2.5 w-2.5" />
                      {getRingtoneLabel(alarm.ringtone, locale)}
                    </span>
                  </div>
                  <p className="text-xs" style={{ color: 'var(--rm-muted)' }}>
                    {alarm.label}
                    {` • ${formatRepeatDays(alarm.repeatDays, locale)}`}
                    {alarm.volumeMode === 'gradual'
                      ? ` • ${pickText(locale, 'ধীরে বাড়বে', 'Gradual')}`
                      : ''}
                    {alarm.wakeCheckEnabled
                      ? ` • ${pickText(locale, 'চেক-ইন চালু', '5m check')}`
                      : ''}
                    {alarm.enabled && ` • ${getTimeUntilAlarm(alarm.time, alarm.repeatDays, nowMs, locale)}`}
                    {` • ${pickText(locale, 'সলভ:', 'Solved:')} ${alarm.solvedCount}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onTestAlarm(alarm)}
                  className="rm-press inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold hover:opacity-85"
                  style={{
                    backgroundColor: 'var(--rm-ochre-soft)',
                    borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                    color: 'var(--rm-ochre)',
                  }}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  {pickText(locale, 'টেস্ট', 'Test')}
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={alarm.enabled}
                  aria-label={alarm.enabled ? 'Disable alarm' : 'Enable alarm'}
                  onClick={() => onToggleAlarm(alarm.id)}
                  className="rm-press relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200"
                  style={
                    alarm.enabled
                      ? {
                          backgroundColor: 'var(--rm-pine)',
                          borderColor: 'var(--rm-pine)',
                        }
                      : {
                          backgroundColor: 'var(--rm-surface)',
                          borderColor: 'var(--rm-line)',
                        }
                  }
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-[#FFFDF9] shadow-xs transition-transform duration-200 ${
                      alarm.enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => startEdit(alarm)}
                  aria-label="Edit alarm"
                  className="rm-press rounded-lg p-1.5 opacity-60 hover:opacity-100"
                  style={{ color: 'var(--rm-ink)' }}
                >
                  <Pencil className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteAlarm(alarm.id)}
                  aria-label="Delete alarm"
                  className="rm-press rounded-lg p-1.5 opacity-60 hover:opacity-100"
                  style={{ color: 'var(--rm-brand)' }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
