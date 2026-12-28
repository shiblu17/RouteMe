import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  ListChecks,
  Loader2,
  MapPin,
  Pencil,
  Play,
  Plus,
  Repeat,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { breakdownTaskApi } from '../api';
import { CATEGORIES, PRIORITIES, TIME_BLOCKS, getCategoryMeta, getPriorityMeta, getTimeBlockMeta } from '../constants';
import { CATEGORY_LABELS, PRIORITY_LABELS, TIME_BLOCK_LABELS, pickText } from '../i18n';
import { formatClockTime } from '../timeUtils';
import type { Category, ClockFormat, Locale, Priority, Task, TaskRecurrence, TimeBlock } from '../types';

interface TaskCardProps {
  task: Task;
  locale: Locale;
  clockFormat?: ClockFormat;
  canPinTopPriority: boolean;
  onToggleComplete: (id: string) => void;
  onToggleTopPriority: (id: string) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onUpdateTask?: (id: string, patch: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
  onMoveTomorrow?: (id: string) => void;
  onStartFocus?: (task: Task) => void;
  onDelete: (id: string) => void;
  onAddSubtask?: (taskId: string, title: string) => void;
  onAddSubtasksBatch?: (taskId: string, titles: string[]) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask?: (taskId: string, subtaskId: string) => void;
}

export function TaskCard({
  task,
  locale,
  clockFormat = '12h',
  canPinTopPriority,
  onToggleComplete,
  onToggleTopPriority,
  onUpdateTitle,
  onUpdateTask,
  onMoveTomorrow,
  onStartFocus,
  onDelete,
  onAddSubtask,
  onAddSubtasksBatch,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);
  const [draftDate, setDraftDate] = useState(task.dueDate || '');
  const [draftTime, setDraftTime] = useState(task.scheduledTime || '');
  const [draftDuration, setDraftDuration] = useState(task.estimatedMinutes ? String(task.estimatedMinutes) : '');
  const [draftPriority, setDraftPriority] = useState<Priority>(task.priority);
  const [draftCategory, setDraftCategory] = useState<Category>(task.category);
  const [draftBlock, setDraftBlock] = useState<TimeBlock>(task.timeBlock);
  const [draftRecurrence, setDraftRecurrence] = useState<TaskRecurrence>(task.recurrence || 'none');
  const [draftNotes, setDraftNotes] = useState(task.notes || '');
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [breakingDown, setBreakingDown] = useState(false);

  const subtasks = task.subtasks ?? [];
  const subtasksDone = subtasks.filter((s) => s.completed).length;

  const categoryMeta = getCategoryMeta(task.category);
  const priorityMeta = getPriorityMeta(task.priority);
  const timeMeta = getTimeBlockMeta(task.timeBlock);
  const TimeIcon = timeMeta.icon;

  const openEditor = () => {
    setDraftTitle(task.title);
    setDraftDate(task.dueDate || '');
    setDraftTime(task.scheduledTime || '');
    setDraftDuration(task.estimatedMinutes ? String(task.estimatedMinutes) : '');
    setDraftPriority(task.priority);
    setDraftCategory(task.category);
    setDraftBlock(task.timeBlock);
    setDraftRecurrence(task.recurrence || 'none');
    setDraftNotes(task.notes || '');
    setIsEditing(true);
  };

  const handleSaveEdit = () => {
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setIsEditing(false);
      return;
    }
    if (onUpdateTask) {
      const hour = /^\d{2}:\d{2}$/.test(draftTime) ? Number(draftTime.slice(0, 2)) : -1;
      const inferredBlock: TimeBlock =
        hour >= 4 && hour < 12
          ? 'morning'
          : hour >= 12 && hour < 17
            ? 'afternoon'
            : hour >= 17 && hour < 21
              ? 'evening'
              : hour >= 0
                ? 'night'
                : draftBlock;
      onUpdateTask(task.id, {
        title: trimmed,
        dueDate: draftDate || undefined,
        scheduledTime: draftTime || undefined,
        estimatedMinutes: draftDuration ? Number(draftDuration) : undefined,
        priority: draftPriority,
        category: draftCategory,
        timeBlock: draftTime ? inferredBlock : draftBlock,
        recurrence: draftRecurrence === 'none' ? undefined : draftRecurrence,
        notes: draftNotes.trim() || undefined,
      });
    } else if (trimmed !== task.title) {
      onUpdateTitle(task.id, trimmed);
    }
    setIsEditing(false);
  };

  const handleAiBreakdown = async () => {
    if (breakingDown || (!onAddSubtasksBatch && !onAddSubtask)) return;
    setBreakingDown(true);
    setShowSubtasks(true);
    try {
      const res = await breakdownTaskApi({
        title: task.title,
        notes: task.notes,
        locale,
      });
      if (res.subtasks.length > 0) {
        if (onAddSubtasksBatch) {
          onAddSubtasksBatch(task.id, res.subtasks);
        } else if (onAddSubtask) {
          res.subtasks.forEach((st) => onAddSubtask(task.id, st));
        }
      }
    } catch {
      // Quietly keep panel open
    } finally {
      setBreakingDown(false);
    }
  };

  const mapsUrl = task.location
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(task.location)}`
    : null;

  return (
    <div
      className={`group rounded-2xl border p-4 transition-all duration-200 ${
        task.completed ? 'opacity-65' : 'rm-card rm-card-interactive'
      }`}
      style={
        task.completed
          ? {
              backgroundColor: 'var(--rm-surface)',
              borderColor: 'var(--rm-line)',
            }
          : undefined
      }
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => onToggleComplete(task.id)}
          aria-label={
            task.completed
              ? pickText(locale, 'অসম্পূর্ণ করুন', 'Mark as incomplete')
              : pickText(locale, 'সম্পন্ন করুন', 'Mark as complete')
          }
          className={`rm-press mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
            task.completed ? 'rm-pop' : ''
          }`}
          style={
            task.completed
              ? {
                  borderColor: 'var(--rm-pine)',
                  backgroundColor: 'var(--rm-pine)',
                  color: '#fffdf9',
                }
              : {
                  borderColor: 'color-mix(in srgb, var(--rm-ink) 28%, transparent)',
                  backgroundColor: 'var(--rm-paper)',
                }
          }
        >
          {task.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </button>

        <div className="min-w-0 flex-1">
          {isEditing ? (
            <div
              className="space-y-2 rounded-xl border p-2.5"
              style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
            >
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveEdit();
                  if (e.key === 'Escape') setIsEditing(false);
                }}
                autoFocus
                className="rm-input w-full rounded-lg px-2.5 py-1.5 text-sm font-medium"
              />
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                <input
                  type="date"
                  value={draftDate}
                  onChange={(e) => setDraftDate(e.target.value)}
                  className="rm-input font-mono-num rounded-lg px-2 py-1 text-[11px]"
                />
                <input
                  type="time"
                  value={draftTime}
                  onChange={(e) => setDraftTime(e.target.value)}
                  className="rm-input font-mono-num rounded-lg px-2 py-1 text-[11px]"
                />
                <select
                  value={draftDuration}
                  onChange={(e) => setDraftDuration(e.target.value)}
                  className="rm-input font-mono-num rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="">{pickText(locale, 'সময়কাল', 'Duration')}</option>
                  <option value="15">15m</option>
                  <option value="30">30m</option>
                  <option value="45">45m</option>
                  <option value="60">60m</option>
                  <option value="90">90m</option>
                  <option value="120">120m</option>
                </select>
                <select
                  value={draftBlock}
                  onChange={(e) => setDraftBlock(e.target.value as TimeBlock)}
                  className="rm-input rounded-lg px-2 py-1 text-[11px]"
                >
                  {TIME_BLOCKS.map((tb) => (
                    <option key={tb.id} value={tb.id}>
                      {TIME_BLOCK_LABELS[locale][tb.id]}
                    </option>
                  ))}
                </select>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as Category)}
                  className="rm-input rounded-lg px-2 py-1 text-[11px]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {CATEGORY_LABELS[locale][c.id]}
                    </option>
                  ))}
                </select>
                <select
                  value={draftPriority}
                  onChange={(e) => setDraftPriority(e.target.value as Priority)}
                  className="rm-input rounded-lg px-2 py-1 text-[11px]"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {PRIORITY_LABELS[locale][p.id]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder={pickText(locale, 'নোট (ঐচ্ছিক)', 'Note (optional)')}
                  className="rm-input rounded-lg px-2.5 py-1 text-[11px]"
                />
                <select
                  value={draftRecurrence}
                  onChange={(e) => setDraftRecurrence(e.target.value as TaskRecurrence)}
                  className="rm-input rounded-lg px-2 py-1 text-[11px]"
                >
                  <option value="none">{pickText(locale, 'একবারই', 'Once')}</option>
                  <option value="daily">{pickText(locale, 'প্রতিদিন', 'Daily')}</option>
                  <option value="weekly">{pickText(locale, 'সাপ্তাহিক', 'Weekly')}</option>
                </select>
              </div>
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rm-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                >
                  <X className="h-3 w-3" />
                  {pickText(locale, 'বাতিল', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="rm-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-bold"
                >
                  <Check className="h-3 w-3" />
                  {pickText(locale, 'সেভ', 'Save')}
                </button>
              </div>
            </div>
          ) : (
            <p
              className={`text-sm font-medium leading-snug transition-all duration-200 sm:text-[15px] ${
                task.completed ? 'line-through opacity-70' : ''
              }`}
            >
              {task.title}
            </p>
          )}

          {task.notes && (
            <p className="mt-1 text-xs" style={{ color: 'var(--rm-muted)' }}>
              {task.notes}
            </p>
          )}

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {task.scheduledTime && (
              <span
                className="font-mono-num inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold"
                style={{
                  backgroundColor: 'var(--rm-brand-soft)',
                  borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
                  color: 'var(--rm-brand)',
                }}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {formatClockTime(task.scheduledTime, clockFormat)}
                {task.estimatedMinutes ? ` • ${task.estimatedMinutes}m` : ''}
              </span>
            )}

            {!task.scheduledTime && task.estimatedMinutes && (
              <span
                className="font-mono-num inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                  color: 'var(--rm-ink)',
                }}
              >
                <Clock className="h-3 w-3 shrink-0" />
                {task.estimatedMinutes}m
              </span>
            )}

            {task.dueDate && (
              <span
                className="font-mono-num inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                  color: 'var(--rm-muted)',
                }}
              >
                <CalendarDays className="h-3 w-3 shrink-0" />
                {task.dueDate.slice(5)}
              </span>
            )}

            <span
              className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--rm-paper)',
                borderColor: 'var(--rm-line)',
                color: 'var(--rm-muted)',
              }}
            >
              <TimeIcon className="h-3 w-3 shrink-0" />
              <span>{TIME_BLOCK_LABELS[locale][task.timeBlock]}</span>
            </span>

            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${categoryMeta.badgeClass}`}
            >
              {CATEGORY_LABELS[locale][task.category]}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${priorityMeta.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dotClass}`} />
              {PRIORITY_LABELS[locale][task.priority]}
            </span>

            {task.recurrence && task.recurrence !== 'none' && (
              <span
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--rm-pine-soft)',
                  borderColor: 'color-mix(in srgb, var(--rm-pine) 30%, transparent)',
                  color: 'var(--rm-pine)',
                }}
              >
                <Repeat className="h-3 w-3" />
                {task.recurrence === 'daily'
                  ? pickText(locale, 'প্রতিদিন', 'Daily')
                  : pickText(locale, 'সাপ্তাহিক', 'Weekly')}
              </span>
            )}

            {onAddSubtask && (
              <button
                type="button"
                onClick={() => setShowSubtasks((prev) => !prev)}
                className="rm-press inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: showSubtasks ? 'var(--rm-surface)' : 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                  color: subtasks.length > 0 ? 'var(--rm-ink)' : 'var(--rm-muted)',
                }}
              >
                <ListChecks className="h-3 w-3" />
                {subtasks.length > 0
                  ? `${subtasksDone}/${subtasks.length}`
                  : pickText(locale, 'সাবটাস্ক', 'Checklist')}
              </button>
            )}

            {onAddSubtask && (
              <button
                type="button"
                onClick={handleAiBreakdown}
                disabled={breakingDown}
                title={pickText(locale, 'AI দিয়ে সাবটাস্কে ভাঙুন', 'AI break into subtasks')}
                className="rm-press inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold disabled:opacity-55"
                style={{
                  backgroundColor: 'var(--rm-ochre-soft)',
                  borderColor: 'color-mix(in srgb, var(--rm-ochre) 32%, transparent)',
                  color: 'var(--rm-ochre)',
                }}
              >
                {breakingDown ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                {pickText(locale, 'AI ভাঙুন', 'Break down')}
              </button>
            )}

            {onStartFocus && !task.completed && (
              <button
                type="button"
                onClick={() => onStartFocus(task)}
                title={pickText(locale, 'এই কাজে ফোকাস শুরু করুন', 'Start focus on this task')}
                className="rm-press inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--rm-ink)',
                  borderColor: 'var(--rm-ink)',
                  color: 'var(--rm-paper)',
                }}
              >
                <Play className="h-2.5 w-2.5 fill-current" />
                {pickText(locale, 'ফোকাস', 'Focus')}
              </button>
            )}

            {onMoveTomorrow && !task.completed && (!task.recurrence || task.recurrence === 'none') && (
              <button
                type="button"
                onClick={() => onMoveTomorrow(task.id)}
                title={pickText(locale, 'আগামীকালে সরান', 'Move to tomorrow')}
                className="rm-press inline-flex items-center gap-0.5 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                  color: 'var(--rm-muted)',
                }}
              >
                <ArrowRight className="h-2.5 w-2.5" />
                {pickText(locale, 'কাল', 'Tmr')}
              </button>
            )}

            {task.location && mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rm-press inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium hover:opacity-85"
                style={{
                  backgroundColor: 'var(--rm-ochre-soft)',
                  borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                  color: 'var(--rm-ochre)',
                }}
              >
                <MapPin className="h-3 w-3" />
                <span>{task.location}</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </a>
            )}
          </div>

          {showSubtasks && onAddSubtask && onToggleSubtask && onDeleteSubtask && (
            <div
              className="mt-3 space-y-2 rounded-xl border p-2.5"
              style={{
                backgroundColor: 'var(--rm-paper)',
                borderColor: 'var(--rm-line)',
              }}
            >
              {subtasks.map((st) => (
                <div key={st.id} className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onToggleSubtask(task.id, st.id)}
                    aria-label={st.completed ? 'Uncheck subtask' : 'Check subtask'}
                    className="flex h-4 w-4 shrink-0 items-center justify-center rounded border"
                    style={
                      st.completed
                        ? {
                            backgroundColor: 'var(--rm-pine)',
                            borderColor: 'var(--rm-pine)',
                            color: '#FFFDF9',
                          }
                        : { borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-card)' }
                    }
                  >
                    {st.completed && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                  </button>
                  <span
                    className={`flex-1 ${st.completed ? 'line-through opacity-55' : ''}`}
                  >
                    {st.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteSubtask(task.id, st.id)}
                    aria-label="Delete subtask"
                    className="opacity-50 hover:opacity-100"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const trimmed = subtaskDraft.trim();
                  if (!trimmed) return;
                  onAddSubtask(task.id, trimmed);
                  setSubtaskDraft('');
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  value={subtaskDraft}
                  onChange={(e) => setSubtaskDraft(e.target.value)}
                  placeholder={pickText(locale, 'ছোট ধাপ যোগ করুন...', 'Add checklist step...')}
                  className="rm-input flex-1 rounded-lg px-2.5 py-1 text-xs"
                />
                <button
                  type="submit"
                  disabled={!subtaskDraft.trim()}
                  className="rm-btn-secondary inline-flex items-center rounded-lg px-2 py-1 text-xs font-semibold disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onToggleTopPriority(task.id)}
            disabled={!task.isTopPriority && !canPinTopPriority}
            title={
              task.isTopPriority
                ? pickText(locale, 'Top 3 থেকে সরান', 'Unpin from Top 3')
                : canPinTopPriority
                  ? pickText(locale, 'Top 3-তে পিন করুন', 'Pin to Top 3')
                  : pickText(locale, 'সর্বোচ্চ ৩টি পিন করা যায়', 'Max 3 pinned tasks')
            }
            className="rm-press rounded-lg p-1.5 hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-30"
            style={{
              color: task.isTopPriority ? 'var(--rm-ochre)' : 'var(--rm-muted)',
              opacity: task.isTopPriority ? 1 : 0.45,
            }}
          >
            <Star className={`h-4 w-4 transition-transform ${task.isTopPriority ? 'rm-pop fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={openEditor}
            aria-label="Edit task"
            className="rm-press rounded-lg p-1.5 opacity-55 hover:opacity-100"
            style={{ color: 'var(--rm-muted)' }}
          >
            <Pencil className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label="Delete task"
            className="rm-press rounded-lg p-1.5 opacity-55 hover:opacity-100"
            style={{ color: 'var(--rm-brand)' }}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
