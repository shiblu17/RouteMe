import {
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  GraduationCap,
  LayoutTemplate,
  LifeBuoy,
  Loader2,
  Sun,
  Briefcase,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { recoverDayApi, type AiChatAction, type RecoverDayResponse } from '../api';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { Locale, Task } from '../types';

interface RoutineTemplate {
  id: string;
  icon: typeof Sun;
  color: string;
  titleBn: string;
  titleEn: string;
  descBn: string;
  descEn: string;
  buildActions: (todayKey: string) => AiChatAction[];
}

const TEMPLATES: RoutineTemplate[] = [
  {
    id: 'morning-fajr',
    icon: Sun,
    color: 'var(--rm-ochre)',
    titleBn: 'সকালের রুটিন',
    titleEn: 'Morning Routine',
    descBn: 'অ্যালার্ম, পড়া ও ২টি হ্যাবিট',
    descEn: 'Alarm, deep study & 2 habits',
    buildActions: (todayKey) => [
      { type: 'add_alarm', label: 'সকালের ঘুম ভাঙা', time: '05:30', challengeType: 'math', ringtone: 'rooster' },
      { type: 'add_habit', title: 'ফজর ও পানি পান', category: 'faith' },
      { type: 'add_habit', title: 'সকালে ২০ মি. হাঁটা', category: 'health' },
      { type: 'add_task', title: 'সকালের ডিপ স্টাডি (৯০ মি.)', timeBlock: 'morning', category: 'work', priority: 'high', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_task', title: 'দিনের মূল ৩টি কাজ ঠিক করা', timeBlock: 'morning', category: 'personal', priority: 'medium', dueDate: todayKey, recurrence: 'daily' },
    ],
  },
  {
    id: 'exam-sprint',
    icon: GraduationCap,
    color: 'var(--rm-brand)',
    titleBn: 'পরীক্ষার ৭ দিন',
    titleEn: 'Exam Sprint',
    descBn: 'ফোকাস ব্লক, মাইলস্টোন ও রিভিশন',
    descEn: 'Focus blocks, milestone & revision',
    buildActions: (todayKey) => [
      { type: 'add_alarm', label: 'পরীক্ষার প্রস্তুতি', time: '06:00', challengeType: 'math', ringtone: 'klaxon' },
      { type: 'add_task', title: 'কঠিন অধ্যায় সলভ (২ ঘণ্টা)', timeBlock: 'morning', category: 'work', priority: 'high', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_task', title: 'পূর্ববর্তী প্রশ্ন/মক টেস্ট', timeBlock: 'afternoon', category: 'work', priority: 'high', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_task', title: 'ফ্ল্যাশকার্ড ও রিভিশন (৪৫ মি.)', timeBlock: 'night', category: 'work', priority: 'medium', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_milestone', subject: 'Exam Prep', chapter: 'গুরুত্বপূর্ণ চ্যাপ্টার রিভিশন', keywords: 'formula, concept, example', scheduledTime: '19:00' },
      { type: 'add_habit', title: 'পড়ার সময় ফোন দূরে রাখা', category: 'study' },
    ],
  },
  {
    id: 'focus-office',
    icon: Briefcase,
    color: '#3A6B82',
    titleBn: 'অফিস / ফোকাস ডে',
    titleEn: 'Focus Workday',
    descBn: 'ডিপ ওয়ার্ক, মিটিং ও র‍্যাপ-আপ',
    descEn: 'Deep work, meetings & wrap-up',
    buildActions: (todayKey) => [
      { type: 'add_alarm', label: 'কাজের প্রস্তুতি', time: '07:30', challengeType: 'math', ringtone: 'classic' },
      { type: 'add_task', title: 'সবচেয়ে কঠিন কাজ (Deep Work)', timeBlock: 'morning', category: 'work', priority: 'high', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_task', title: 'মেইল ও মেসেজ রিপ্লাই', timeBlock: 'afternoon', category: 'work', priority: 'medium', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_task', title: 'দিনের র‍্যাপ-আপ ও আগামীকাল প্ল্যান', timeBlock: 'evening', category: 'personal', priority: 'low', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_habit', title: 'প্রতি ১ ঘণ্টায় ২ মি. স্ট্রেচ', category: 'health' },
    ],
  },
  {
    id: 'workout-health',
    icon: Dumbbell,
    color: 'var(--rm-pine)',
    titleBn: 'ফিটনেস ও হেলথ',
    titleEn: 'Workout Day',
    descBn: 'ব্যায়াম, পানি ও ঘুমের অভ্যাস',
    descEn: 'Workout, hydration & sleep habit',
    buildActions: (todayKey) => [
      { type: 'add_alarm', label: 'ওয়ার্কআউট অ্যালার্ম', time: '06:15', challengeType: 'math', ringtone: 'airhorn' },
      { type: 'add_task', title: '৩০ মিনিট কার্ডিও / ব্যায়াম', timeBlock: 'morning', category: 'health', priority: 'high', dueDate: todayKey, recurrence: 'daily' },
      { type: 'add_habit', title: '৮ গ্লাস পানি পান', category: 'health' },
      { type: 'add_habit', title: 'রাত ১১টার আগে ঘুমানো', category: 'routine' },
    ],
  },
];

interface RoutineTemplatesCardProps {
  locale: Locale;
  selectedDate: string;
  pendingTasks: Task[];
  onApplyActions: (actions: AiChatAction[]) => void;
  onRescheduleTasksToTomorrow: (taskIds: string[]) => void;
}

export function RoutineTemplatesCard({
  locale,
  selectedDate,
  pendingTasks,
  onApplyActions,
  onRescheduleTasksToTomorrow,
}: RoutineTemplatesCardProps) {
  const [openTemplates, setOpenTemplates] = useState(false);
  const [appliedId, setAppliedId] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(false);
  const [recoveryPlan, setRecoveryPlan] = useState<RecoverDayResponse | null>(null);

  const todayKey = selectedDate || getLocalDateKey();

  const handleApplyTemplate = (tpl: RoutineTemplate) => {
    onApplyActions(tpl.buildActions(todayKey));
    setAppliedId(tpl.id);
    window.setTimeout(() => setAppliedId(null), 2000);
  };

  const handleRecoverDay = async () => {
    if (recovering) return;
    setRecovering(true);
    try {
      const res = await recoverDayApi({
        locale,
        currentHour: new Date().getHours(),
        todayKey,
        pendingTasks: pendingTasks.map((t) => ({
          id: t.id,
          title: t.title,
          priority: t.priority,
          timeBlock: t.timeBlock,
        })),
      });
      setRecoveryPlan(res);
    } catch {
      // Silent fallback notice
    } finally {
      setRecovering(false);
    }
  };

  const handleAcceptRecovery = () => {
    if (!recoveryPlan) return;
    if (recoveryPlan.moveTomorrowIds.length > 0) {
      onRescheduleTasksToTomorrow(recoveryPlan.moveTomorrowIds);
    }
    setRecoveryPlan(null);
  };

  return (
    <div className="space-y-2.5">
      {/* Compact quick bar: Templates + Save My Day */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOpenTemplates((o) => !o)}
          className="rm-btn-secondary rm-press inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold"
        >
          <LayoutTemplate className="h-3.5 w-3.5" style={{ color: 'var(--rm-brand)' }} />
          <span>{pickText(locale, 'রুটিন টেমপ্লেট', 'Routine Templates')}</span>
          {openTemplates ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>

        {pendingTasks.length >= 2 && (
          <button
            type="button"
            onClick={handleRecoverDay}
            disabled={recovering}
            className="rm-btn-secondary rm-press inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
            style={{
              borderColor: 'color-mix(in srgb, var(--rm-ochre) 40%, transparent)',
              color: 'var(--rm-ochre)',
            }}
          >
            {recovering ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LifeBuoy className="h-3.5 w-3.5" />
            )}
            <span>{pickText(locale, 'আজকের দিন বাঁচাও', 'Save My Day')}</span>
          </button>
        )}
      </div>

      {/* Recovery preview card */}
      {recoveryPlan && (
        <div
          className="rm-card space-y-2.5 rounded-2xl border p-3.5 text-xs"
          style={{
            backgroundColor: 'var(--rm-ochre-soft)',
            borderColor: 'color-mix(in srgb, var(--rm-ochre) 42%, transparent)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <p className="font-bold" style={{ color: 'var(--rm-ochre)' }}>
                {pickText(locale, 'স্মার্ট রিকভারি প্ল্যান', 'Smart Recovery Plan')}
              </p>
              <p className="leading-relaxed" style={{ color: 'var(--rm-ink)' }}>
                {recoveryPlan.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setRecoveryPlan(null)}
              aria-label="Close recovery plan"
              className="rounded p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {recoveryPlan.moveTomorrowIds.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {recoveryPlan.moveTomorrowIds.map((id) => {
                const task = pendingTasks.find((t) => t.id === id);
                if (!task) return null;
                return (
                  <span
                    key={id}
                    className="rounded-md border px-2 py-0.5 text-[11px]"
                    style={{
                      backgroundColor: 'var(--rm-card)',
                      borderColor: 'var(--rm-line)',
                      color: 'var(--rm-muted)',
                    }}
                  >
                    → {task.title}
                  </span>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAcceptRecovery}
              className="rm-btn-primary rm-press inline-flex items-center gap-1 rounded-xl px-3.5 py-1.5 text-xs font-bold"
            >
              <Check className="h-3.5 w-3.5" />
              {recoveryPlan.moveTomorrowIds.length > 0
                ? pickText(
                    locale,
                    `${recoveryPlan.moveTomorrowIds.length}টি কাজ আগামীকালে সরান`,
                    `Move ${recoveryPlan.moveTomorrowIds.length} to Tomorrow`,
                  )
                : pickText(locale, 'ঠিক আছে', 'Got it')}
            </button>
            <button
              type="button"
              onClick={() => setRecoveryPlan(null)}
              className="rm-btn-secondary rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              {pickText(locale, 'বাতিল', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {/* Collapsible 1-tap Routine Templates */}
      {openTemplates && (
        <div className="rm-card grid grid-cols-1 gap-2.5 rounded-2xl p-3 sm:grid-cols-2">
          {TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            const isApplied = appliedId === tpl.id;
            return (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-2.5 rounded-xl border p-2.5"
                style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#FFFDF9]"
                    style={{ backgroundColor: tpl.color }}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">
                      {pickText(locale, tpl.titleBn, tpl.titleEn)}
                    </p>
                    <p className="truncate text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                      {pickText(locale, tpl.descBn, tpl.descEn)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyTemplate(tpl)}
                  className="rm-press shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-[#FFFDF9]"
                  style={{
                    backgroundColor: isApplied ? 'var(--rm-pine)' : 'var(--rm-ink)',
                  }}
                >
                  {isApplied
                    ? pickText(locale, 'সেট!', 'Added!')
                    : pickText(locale, 'সেট করুন', 'Apply')}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
