import { ChevronDown, ChevronUp, Loader2, MapPin, Mic, MicOff, Plus, Repeat, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { parseVoiceTaskApi } from '../api';
import { CATEGORIES, PRIORITIES, TIME_BLOCKS } from '../constants';
import { CATEGORY_LABELS, PRIORITY_LABELS, TIME_BLOCK_LABELS, pickText } from '../i18n';
import {
  isNativeAlarmSupported,
  openNativeAppSettings,
  requestNativeMicPermission,
  startNativeVoiceInput,
} from '../nativeAlarm';
import { getLocalDateKey } from '../storage';
import type { Category, Locale, Priority, Task, TaskRecurrence, TimeBlock } from '../types';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event?: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

interface QuickAddFormProps {
  locale: Locale;
  selectedDate: string;
  onAddTask: (task: Omit<Task, 'id' | 'completed' | 'createdAt'>) => void;
  onVoiceAlarm?: (label: string, time: string) => void;
  topPriorityCount: number;
}

function inferTimeBlock(timeStr: string): TimeBlock | null {
  if (!/^\d{2}:\d{2}$/.test(timeStr)) return null;
  const h = Number(timeStr.slice(0, 2));
  if (h >= 4 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

export function QuickAddForm({
  locale,
  selectedDate,
  onAddTask,
  onVoiceAlarm,
  topPriorityCount,
}: QuickAddFormProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [timeBlock, setTimeBlock] = useState<TimeBlock>('morning');
  const [category, setCategory] = useState<Category>('personal');
  const [isTopPriority, setIsTopPriority] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [scheduledTime, setScheduledTime] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState<string>('');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [showOptions, setShowOptions] = useState(false);
  const [listening, setListening] = useState(false);
  const [parsingVoice, setParsingVoice] = useState(false);

  const processVoiceTranscript = async (spoken: string) => {
    const clean = spoken.trim();
    if (!clean) return;
    setTitle(clean);
    setParsingVoice(true);
    try {
      const parsed = await parseVoiceTaskApi(clean, getLocalDateKey());
      if (parsed.title) setTitle(parsed.title);
      setTimeBlock(parsed.timeBlock);
      setCategory(parsed.category);
      if (parsed.time) {
        setScheduledTime(parsed.time);
        const inferred = inferTimeBlock(parsed.time);
        if (inferred) setTimeBlock(inferred);
      }
      if (parsed.wantAlarm && parsed.time && onVoiceAlarm) {
        onVoiceAlarm(parsed.title || clean, parsed.time);
      }
      setShowOptions(true);
    } catch {
      // Keep raw transcript cleanly
    } finally {
      setParsingVoice(false);
    }
  };

  const handleVoiceInput = async () => {
    if (isNativeAlarmSupported()) {
      setListening(true);
      try {
        const spoken = await startNativeVoiceInput(locale);
        setListening(false);
        await processVoiceTranscript(spoken);
      } catch {
        setListening(false);
        const granted = await requestNativeMicPermission();
        if (!granted) return;
      }
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setTitle(pickText(locale, 'এই ডিভাইসে ভয়েস সাপোর্ট নেই', 'Voice input not supported here'));
      return;
    }
    const rec = new SR();
    rec.lang = locale === 'en' ? 'en-US' : 'bn-BD';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);

    rec.onresult = async (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || '';
      setListening(false);
      await processVoiceTranscript(spoken);
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (
        isNativeAlarmSupported() &&
        (ev?.error === 'not-allowed' || ev?.error === 'service-not-allowed')
      ) {
        openNativeAppSettings();
      }
    };
    rec.onend = () => setListening(false);
    try {
      rec.start();
    } catch {
      setListening(false);
      if (isNativeAlarmSupported()) openNativeAppSettings();
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    onAddTask({
      title: trimmed,
      priority,
      timeBlock,
      category,
      isTopPriority,
      dueDate: dueDate || selectedDate,
      scheduledTime: scheduledTime || undefined,
      estimatedMinutes: estimatedMinutes ? Number(estimatedMinutes) : undefined,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
      recurrence: recurrence === 'none' ? undefined : recurrence,
    });

    setTitle('');
    setDueDate('');
    setScheduledTime('');
    setEstimatedMinutes('');
    setLocation('');
    setNotes('');
    setRecurrence('none');
    setIsTopPriority(false);
  };

  return (
    <form onSubmit={handleSubmit} className="rm-card rounded-2xl p-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={pickText(
            locale,
            'নতুন কাজ লিখুন... (যেমন: দুপুরের মধ্যে রিপোর্ট পাঠানো)',
            'Add a new task... (e.g. Send report before noon)',
          )}
          className="rm-input flex-1 rounded-xl px-4 py-2.5 text-sm"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleVoiceInput}
            disabled={listening || parsingVoice}
            title={pickText(locale, 'মুখে বলে কাজ যোগ করুন', 'Add task by voice')}
            aria-label={pickText(locale, 'ভয়েস ইনপুট', 'Voice input')}
            className="rm-btn-secondary rm-press flex items-center justify-center rounded-xl px-3 py-2.5 text-xs font-semibold"
            style={listening ? { borderColor: 'var(--rm-brand)', color: 'var(--rm-brand)' } : undefined}
          >
            {parsingVoice ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setShowOptions((prev) => !prev)}
            className="rm-btn-secondary rm-press flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold"
          >
            {pickText(locale, 'অপশন', 'Options')}
            {showOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="rm-btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial"
          >
            <Plus className="h-4 w-4" />
            {pickText(locale, 'যোগ করুন', 'Add')}
          </button>
        </div>
      </div>

      {showOptions && (
        <div
          className="rm-enter mt-4 space-y-3 border-t pt-4"
          style={{ borderColor: 'var(--rm-line)' }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'সময়', 'Time Block')}
              </label>
              <select
                value={timeBlock}
                onChange={(e) => setTimeBlock(e.target.value as TimeBlock)}
                className="rm-input w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                {TIME_BLOCKS.map((tb) => (
                  <option key={tb.id} value={tb.id}>
                    {TIME_BLOCK_LABELS[locale][tb.id]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'ক্যাটাগরি', 'Category')}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="rm-input w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {CATEGORY_LABELS[locale][cat.id]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'প্রায়োরিটি', 'Priority')}
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="rm-input w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                {PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {PRIORITY_LABELS[locale][p.id]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'তারিখ', 'Date')}
              </label>
              <input
                type="date"
                value={dueDate || selectedDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rm-input font-mono-num w-full rounded-lg px-3 py-2 text-xs font-medium"
              />
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'নির্দিষ্ট সময় (ঐচ্ছিক)', 'Exact Time')}
              </label>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => {
                  const val = e.target.value;
                  setScheduledTime(val);
                  const inferred = inferTimeBlock(val);
                  if (inferred) setTimeBlock(inferred);
                }}
                className="rm-input font-mono-num w-full rounded-lg px-3 py-2 text-xs font-medium"
              />
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                {pickText(locale, 'সময়কাল (মিনিট)', 'Duration')}
              </label>
              <select
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(e.target.value)}
                className="rm-input font-mono-num w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                <option value="">{pickText(locale, 'নির্ধারণ নেই', 'None')}</option>
                <option value="15">15m</option>
                <option value="30">30m</option>
                <option value="45">45m</option>
                <option value="60">60m (1h)</option>
                <option value="90">90m (1.5h)</option>
                <option value="120">120m (2h)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5"
                style={{ color: 'var(--rm-muted)' }}
              />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={pickText(locale, 'লোকেশন (ঐচ্ছিক)', 'Location (optional)')}
                className="rm-input w-full rounded-lg py-2 pl-8 pr-3 text-xs"
              />
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={pickText(locale, 'ছোট নোট (ঐচ্ছিক)', 'Quick note (optional)')}
              className="rm-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={isTopPriority}
                disabled={!isTopPriority && topPriorityCount >= 3}
                onChange={(e) => setIsTopPriority(e.target.checked)}
                className="h-4 w-4 rounded accent-[#C84B31]"
              />
              <Star className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
              <span>{pickText(locale, 'আজকের Top 3 Priority-তে পিন করুন', 'Pin to today’s Top 3')}</span>
              {topPriorityCount >= 3 && !isTopPriority && (
                <span className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                  {pickText(locale, '(সর্বোচ্চ ৩টি পূর্ণ)', '(max 3 pinned)')}
                </span>
              )}
            </label>

            <div className="flex items-center gap-1.5 text-xs">
              <Repeat className="h-3.5 w-3.5" style={{ color: 'var(--rm-pine)' }} />
              <select
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                aria-label="Task recurrence"
                className="rm-input rounded-lg px-2.5 py-1.5 text-xs font-medium"
              >
                <option value="none">{pickText(locale, 'একবারই', 'Once')}</option>
                <option value="daily">{pickText(locale, 'প্রতিদিন রিপিট', 'Repeat Daily')}</option>
                <option value="weekly">{pickText(locale, 'সাপ্তাহিক রিপিট', 'Repeat Weekly')}</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
