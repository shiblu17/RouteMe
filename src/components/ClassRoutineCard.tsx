import {
  CalendarCheck2,
  Check,
  GraduationCap,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import { addDaysToDateKey, formatClockTime, getLocalDateKey } from '../timeUtils';
import type { ClassConfirmation, ClassRoutineItem, ClockFormat, Locale } from '../types';

const DAY_LABELS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ.', 'শুক্র', 'শনি'];
const DAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface ConfirmedClassInput {
  routineItemId: string;
  subject: string;
  teacher: string;
  room?: string;
  startTime: string;
  endTime: string;
}

interface ClassRoutineCardProps {
  locale: Locale;
  clockFormat: ClockFormat;
  classRoutine: ClassRoutineItem[];
  classConfirmations: ClassConfirmation[];
  onAddRoutineItems: (items: Omit<ClassRoutineItem, 'id'>[]) => void;
  onUpdateRoutineItem: (id: string, patch: Partial<Omit<ClassRoutineItem, 'id'>>) => void;
  onDeleteRoutineItem: (id: string) => void;
  onConfirmClassesForDate: (date: string, confirmed: ConfirmedClassInput[]) => void;
}

export function ClassRoutineCard({
  locale,
  clockFormat,
  classRoutine,
  classConfirmations,
  onAddRoutineItems,
  onUpdateRoutineItem,
  onDeleteRoutineItem,
  onConfirmClassesForDate,
}: ClassRoutineCardProps) {
  const dayLabels = locale === 'en' ? DAY_LABELS_EN : DAY_LABELS_BN;

  // Confirmation date (defaults to tomorrow — ideal for previous-night confirmation!)
  const [confirmDate, setConfirmDate] = useState<string>(() =>
    addDaysToDateKey(getLocalDateKey(), 1),
  );
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [timeEdits, setTimeEdits] = useState<
    Record<string, { startTime: string; endTime: string }>
  >({});

  // Manual multi-day add state
  const [selectedDays, setSelectedDays] = useState<number[]>([0]);
  const [subject, setSubject] = useState('');
  const [teacher, setTeacher] = useState('');
  const [room, setRoom] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');

  // Weekly view day tab & inline edit state
  const [viewDay, setViewDay] = useState<number>(() => new Date().getDay());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState('');
  const [editTeacher, setEditTeacher] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editStart, setEditStart] = useState('09:00');
  const [editEnd, setEditEnd] = useState('10:00');

  const startEditingClass = (c: ClassRoutineItem) => {
    setEditingId(c.id);
    setEditSubject(c.subject);
    setEditTeacher(c.teacher);
    setEditRoom(c.room || '');
    setEditStart(c.startTime);
    setEditEnd(c.endTime);
  };

  const saveEditingClass = () => {
    if (!editingId || !editSubject.trim() || !editTeacher.trim()) {
      setEditingId(null);
      return;
    }
    onUpdateRoutineItem(editingId, {
      subject: editSubject.trim(),
      teacher: editTeacher.trim(),
      room: editRoom.trim() || undefined,
      startTime: editStart || '09:00',
      endTime: editEnd || '10:00',
    });
    setEditingId(null);
  };

  const confirmDow = useMemo(() => {
    const [y, m, d] = confirmDate.split('-').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1).getDay();
  }, [confirmDate]);

  const classesForConfirmDate = useMemo(
    () =>
      classRoutine
        .filter((c) => c.dayOfWeek === confirmDow)
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [classRoutine, confirmDow],
  );

  // Seed checkbox/time state from existing confirmations for confirmDate
  useEffect(() => {
    const existingForDate = classConfirmations.filter((cf) => cf.date === confirmDate);
    const nextChecked: Record<string, boolean> = {};
    const nextTimes: Record<string, { startTime: string; endTime: string }> = {};
    classesForConfirmDate.forEach((item) => {
      const match = existingForDate.find((cf) => cf.routineItemId === item.id);
      nextChecked[item.id] = Boolean(match);
      nextTimes[item.id] = {
        startTime: match?.startTime ?? item.startTime,
        endTime: match?.endTime ?? item.endTime,
      };
    });
    setCheckedMap(nextChecked);
    setTimeEdits(nextTimes);
  }, [confirmDate, classesForConfirmDate, classConfirmations]);

  const toggleDayChip = (dow: number) => {
    setSelectedDays((prev) =>
      prev.includes(dow) ? (prev.length > 1 ? prev.filter((d) => d !== dow) : prev) : [...prev, dow],
    );
  };

  const handleManualAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !teacher.trim() || selectedDays.length === 0) return;
    const newItems: Omit<ClassRoutineItem, 'id'>[] = selectedDays.map((dow) => ({
      dayOfWeek: dow,
      subject: subject.trim(),
      teacher: teacher.trim(),
      room: room.trim() || undefined,
      startTime: startTime || '09:00',
      endTime: endTime || '10:00',
    }));
    onAddRoutineItems(newItems);
    setViewDay(selectedDays[0]);
    setSubject('');
    setTeacher('');
    setRoom('');
  };

  const handleConfirmSubmit = () => {
    const confirmed: ConfirmedClassInput[] = classesForConfirmDate
      .filter((item) => checkedMap[item.id])
      .map((item) => ({
        routineItemId: item.id,
        subject: item.subject,
        teacher: item.teacher,
        room: item.room,
        startTime: timeEdits[item.id]?.startTime || item.startTime,
        endTime: timeEdits[item.id]?.endTime || item.endTime,
      }));
    onConfirmClassesForDate(confirmDate, confirmed);
  };

  const viewDayClasses = classRoutine
    .filter((c) => c.dayOfWeek === viewDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const checkedCount = classesForConfirmDate.filter((c) => checkedMap[c.id]).length;

  return (
    <div className="rm-card space-y-4 rounded-2xl p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h3 className="font-display text-sm font-bold">
            {pickText(locale, 'ক্লাস রুটিন ও কনফার্মেশন', 'Class Routine & Confirm')}
          </h3>
        </div>
        <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
          {classRoutine.length} {pickText(locale, 'টি ক্লাস সেভড', 'saved')}
        </span>
      </div>

      {/* Nightly Confirmation Card */}
      <div
        className="space-y-2.5 rounded-xl border p-3"
        style={{
          backgroundColor: 'var(--rm-ochre-soft)',
          borderColor: 'color-mix(in srgb, var(--rm-ochre) 38%, transparent)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <CalendarCheck2 className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
            <span className="text-xs font-bold" style={{ color: 'var(--rm-ochre)' }}>
              {pickText(
                locale,
                `ক্লাস কনফার্ম (${dayLabels[confirmDow]})`,
                `Confirm Classes (${dayLabels[confirmDow]})`,
              )}
            </span>
          </div>
          <input
            type="date"
            value={confirmDate}
            onChange={(e) => setConfirmDate(e.target.value)}
            className="rm-input font-mono-num rounded-lg px-2 py-1 text-[11px] font-semibold"
          />
        </div>

        {classesForConfirmDate.length === 0 ? (
          <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
            {pickText(
              locale,
              `${dayLabels[confirmDow]}বারে কোনো ক্লাস সেট করা নেই। নিচে ম্যানুয়ালি যোগ করুন।`,
              `No classes set for ${dayLabels[confirmDow]}. Add them manually below.`,
            )}
          </p>
        ) : (
          <div className="space-y-1.5">
            {classesForConfirmDate.map((item) => {
              const checked = Boolean(checkedMap[item.id]);
              const tEdit = timeEdits[item.id] ?? {
                startTime: item.startTime,
                endTime: item.endTime,
              };
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-2 text-xs"
                  style={{
                    backgroundColor: checked ? 'var(--rm-pine-soft)' : 'var(--rm-card)',
                    borderColor: checked
                      ? 'color-mix(in srgb, var(--rm-pine) 35%, transparent)'
                      : 'var(--rm-line)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setCheckedMap((prev) => ({ ...prev, [item.id]: e.target.checked }))
                    }
                    className="h-4 w-4 shrink-0 rounded accent-[#2D6A4F]"
                  />
                  <div className="min-w-[120px] flex-1">
                    <p className="truncate font-bold">{item.subject}</p>
                    <p className="truncate text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                      {item.teacher}
                      {item.room ? ` • ${item.room}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      type="time"
                      value={tEdit.startTime}
                      onChange={(e) =>
                        setTimeEdits((prev) => ({
                          ...prev,
                          [item.id]: { ...tEdit, startTime: e.target.value },
                        }))
                      }
                      className="rm-input font-mono-num rounded px-1.5 py-0.5 text-[10px]"
                    />
                    <span className="text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                      –
                    </span>
                    <input
                      type="time"
                      value={tEdit.endTime}
                      onChange={(e) =>
                        setTimeEdits((prev) => ({
                          ...prev,
                          [item.id]: { ...tEdit, endTime: e.target.value },
                        }))
                      }
                      className="rm-input font-mono-num rounded px-1.5 py-0.5 text-[10px]"
                    />
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleConfirmSubmit}
              className="rm-btn-primary rm-press inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold"
            >
              <Check className="h-3.5 w-3.5" />
              {pickText(
                locale,
                `কনফার্ম (${checkedCount}টি) → টাস্ক ও টাইমলাইনে সেট করুন`,
                `Confirm (${checkedCount}) → Sync to Tasks & Timeline`,
              )}
            </button>
          </div>
        )}
      </div>

      {/* Manual Multi-Day Add Form */}
      <form onSubmit={handleManualAdd} className="space-y-2.5">
        <p className="text-[11px] font-bold" style={{ color: 'var(--rm-muted)' }}>
          {pickText(locale, 'নতুন ক্লাস যোগ করুন (একাধিক দিন সিলেক্ট করতে পারবেন):', 'Add a class (multi-day select supported):')}
        </p>

        <div className="flex flex-wrap gap-1.5">
          {dayLabels.map((lbl, idx) => {
            const active = selectedDays.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => toggleDayChip(idx)}
                className="rm-press rounded-lg border px-2.5 py-1 text-[11px] font-bold transition"
                style={
                  active
                    ? { backgroundColor: 'var(--rm-brand)', borderColor: 'var(--rm-brand)', color: '#FFFDF9' }
                    : { borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }
                }
              >
                {lbl}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={pickText(locale, 'বিষয় / কোর্স (যেমন: কোর্স ৩০৮)', 'Subject / Course')}
            className="rm-input rounded-xl px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={teacher}
            onChange={(e) => setTeacher(e.target.value)}
            placeholder={pickText(locale, 'স্যারের নাম', 'Teacher name')}
            className="rm-input rounded-xl px-3 py-2 text-xs"
          />
          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder={pickText(locale, 'রুম (ঐচ্ছিক)', 'Room (optional)')}
            className="rm-input rounded-xl px-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="rm-input font-mono-num rounded-xl px-2.5 py-2 text-xs"
          />
          <span className="text-xs" style={{ color: 'var(--rm-muted)' }}>
            →
          </span>
          <input
            type="time"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            className="rm-input font-mono-num rounded-xl px-2.5 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={!subject.trim() || !teacher.trim()}
            className="rm-btn-primary ml-auto inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-bold disabled:opacity-45"
          >
            <Plus className="h-3.5 w-3.5" />
            {pickText(locale, `${selectedDays.length} দিনে যোগ করুন`, `Add to ${selectedDays.length} day(s)`)}
          </button>
        </div>
      </form>

      {/* Weekly Routine Viewer */}
      {classRoutine.length > 0 && (
        <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--rm-line)' }}>
          <div className="flex gap-1 overflow-x-auto pb-0.5">
            {dayLabels.map((lbl, idx) => {
              const count = classRoutine.filter((c) => c.dayOfWeek === idx).length;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setViewDay(idx)}
                  className="shrink-0 rounded-lg border px-2.5 py-1 text-[10px] font-bold"
                  style={
                    viewDay === idx
                      ? { backgroundColor: 'var(--rm-ink)', borderColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                      : { borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }
                  }
                >
                  {lbl} {count > 0 ? `(${count})` : ''}
                </button>
              );
            })}
          </div>

          {viewDayClasses.length === 0 ? (
            <p className="text-[11px] italic" style={{ color: 'var(--rm-muted)' }}>
              {pickText(locale, 'এই দিনে কোনো ক্লাস নেই', 'No classes on this day')}
            </p>
          ) : (
            <div className="space-y-1">
              {viewDayClasses.map((c) =>
                editingId === c.id ? (
                  <div
                    key={c.id}
                    className="space-y-1.5 rounded-xl border p-2.5 text-[11px]"
                    style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-brand)' }}
                  >
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                      <input
                        type="text"
                        value={editSubject}
                        onChange={(e) => setEditSubject(e.target.value)}
                        placeholder={pickText(locale, 'বিষয়', 'Subject')}
                        className="rm-input rounded-lg px-2 py-1 text-[11px]"
                      />
                      <input
                        type="text"
                        value={editTeacher}
                        onChange={(e) => setEditTeacher(e.target.value)}
                        placeholder={pickText(locale, 'স্যারের নাম', 'Teacher')}
                        className="rm-input rounded-lg px-2 py-1 text-[11px]"
                      />
                      <input
                        type="text"
                        value={editRoom}
                        onChange={(e) => setEditRoom(e.target.value)}
                        placeholder={pickText(locale, 'রুম', 'Room')}
                        className="rm-input rounded-lg px-2 py-1 text-[11px]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <input
                        type="time"
                        value={editStart}
                        onChange={(e) => setEditStart(e.target.value)}
                        className="rm-input font-mono-num rounded-lg px-1.5 py-1 text-[10px]"
                      />
                      <span>→</span>
                      <input
                        type="time"
                        value={editEnd}
                        onChange={(e) => setEditEnd(e.target.value)}
                        className="rm-input font-mono-num rounded-lg px-1.5 py-1 text-[10px]"
                      />
                      <div className="ml-auto flex gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rm-btn-secondary rounded-lg px-2 py-1 text-[10px]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={saveEditingClass}
                          className="rm-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold"
                        >
                          <Check className="h-3 w-3" />
                          {pickText(locale, 'সেভ', 'Save')}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    key={c.id}
                    className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
                    style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
                  >
                    <div className="min-w-0 truncate">
                      <span className="font-mono-num font-bold" style={{ color: 'var(--rm-brand)' }}>
                        {formatClockTime(c.startTime, clockFormat)}–{formatClockTime(c.endTime, clockFormat)}
                      </span>{' '}
                      <span className="font-semibold">{c.subject}</span>{' '}
                      <span style={{ color: 'var(--rm-muted)' }}>
                        — {c.teacher}
                        {c.room ? ` (${c.room})` : ''}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => startEditingClass(c)}
                        aria-label="Edit class"
                        className="opacity-55 hover:opacity-100"
                        style={{ color: 'var(--rm-muted)' }}
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoutineItem(c.id)}
                        aria-label="Delete class"
                        className="opacity-55 hover:opacity-100"
                        style={{ color: 'var(--rm-brand)' }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
