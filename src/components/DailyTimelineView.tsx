import { AlarmClock, BookOpen, Check, Clock } from 'lucide-react';
import { TIME_BLOCKS } from '../constants';
import { TIME_BLOCK_LABELS, pickText } from '../i18n';
import type { AlarmItem, Locale, StudyMilestone, Task, TimeBlock } from '../types';

interface DailyTimelineViewProps {
  selectedDate: string;
  locale: Locale;
  tasks: Task[];
  alarms: AlarmItem[];
  milestones: StudyMilestone[];
  onToggleTask: (id: string) => void;
}

function getTimeBlockFromClock(timeStr: string): TimeBlock {
  const hour = Number(timeStr.split(':')[0] || 0);
  if (hour >= 4 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

export function DailyTimelineView({
  selectedDate,
  locale,
  tasks,
  alarms,
  milestones,
  onToggleTask,
}: DailyTimelineViewProps) {
  const [y, m, d] = selectedDate.split('-').map(Number);
  const dow = new Date(y, (m || 1) - 1, d || 1).getDay();

  const matchingAlarms = alarms.filter(
    (a) => a.enabled && (!a.repeatDays || a.repeatDays.length === 0 || a.repeatDays.includes(dow)),
  );

  return (
    <div className="rm-card space-y-5 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h3 className="font-display text-sm font-bold">
            {pickText(locale, 'সকাল → রাত ডেইলি টাইমলাইন', 'Daily Timeline')}
          </h3>
        </div>
        <span className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
          {selectedDate}
        </span>
      </div>

      <div className="relative space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-4 left-[11px] top-3 border-l-2 border-dashed"
          style={{ borderColor: 'color-mix(in srgb, var(--rm-brand) 32%, transparent)' }}
        />

        {TIME_BLOCKS.map((tb) => {
          const Icon = tb.icon;
          const blockAlarms = matchingAlarms
            .filter((a) => getTimeBlockFromClock(a.time) === tb.id)
            .sort((a, b) => a.time.localeCompare(b.time));
          const blockTasks = tasks.filter((t) => t.timeBlock === tb.id);
          const blockStudy = milestones
            .filter((ms) => getTimeBlockFromClock(ms.scheduledTime) === tb.id)
            .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
          const hasAny = blockAlarms.length + blockTasks.length + blockStudy.length > 0;

          return (
            <div key={tb.id} className="relative pl-8">
              <span
                className="absolute left-0 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2"
                style={{
                  backgroundColor: hasAny ? 'var(--rm-brand)' : 'var(--rm-card)',
                  borderColor: hasAny ? 'var(--rm-brand)' : 'var(--rm-line)',
                  color: hasAny ? '#FFFDF9' : 'var(--rm-muted)',
                }}
              >
                <Icon className="h-3 w-3" />
              </span>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--rm-muted)' }}>
                  {TIME_BLOCK_LABELS[locale][tb.id]}
                </p>

                {!hasAny ? (
                  <p className="text-[11px] italic" style={{ color: 'var(--rm-muted)', opacity: 0.65 }}>
                    {pickText(locale, 'কিছু সেট করা নেই', 'Free slot')}
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {blockAlarms.map((alarm) => (
                      <div
                        key={`al-${alarm.id}`}
                        className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--rm-ochre-soft)',
                          borderColor: 'color-mix(in srgb, var(--rm-ochre) 32%, transparent)',
                        }}
                      >
                        <AlarmClock className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rm-ochre)' }} />
                        <span className="font-mono-num font-bold" style={{ color: 'var(--rm-ochre)' }}>
                          {alarm.time}
                        </span>
                        <span className="truncate font-medium">{alarm.label}</span>
                      </div>
                    ))}

                    {blockTasks.map((task) => (
                      <button
                        key={`tk-${task.id}`}
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition"
                        style={{
                          backgroundColor: task.completed ? 'var(--rm-pine-soft)' : 'var(--rm-paper)',
                          borderColor: 'var(--rm-line)',
                        }}
                      >
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                          style={
                            task.completed
                              ? { backgroundColor: 'var(--rm-pine)', borderColor: 'var(--rm-pine)', color: '#FFFDF9' }
                              : { borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-card)' }
                          }
                        >
                          {task.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                        </span>
                        <span className={`truncate font-medium ${task.completed ? 'line-through opacity-60' : ''}`}>
                          {task.title}
                        </span>
                      </button>
                    ))}

                    {blockStudy.map((ms) => (
                      <div
                        key={`st-${ms.id}`}
                        className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
                        style={{
                          backgroundColor: 'var(--rm-brand-soft)',
                          borderColor: 'color-mix(in srgb, var(--rm-brand) 28%, transparent)',
                        }}
                      >
                        <BookOpen className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rm-brand)' }} />
                        <span className="font-mono-num font-bold" style={{ color: 'var(--rm-brand)' }}>
                          {ms.scheduledTime}
                        </span>
                        <span className="truncate font-medium">
                          {ms.subject}: {ms.chapter}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
