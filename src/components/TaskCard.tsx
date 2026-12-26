import {
  Check,
  ExternalLink,
  ListChecks,
  MapPin,
  Pencil,
  Plus,
  Repeat,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getCategoryMeta, getPriorityMeta, getTimeBlockMeta } from '../constants';
import { CATEGORY_LABELS, PRIORITY_LABELS, TIME_BLOCK_LABELS, pickText } from '../i18n';
import type { Locale, Task } from '../types';

interface TaskCardProps {
  task: Task;
  locale: Locale;
  canPinTopPriority: boolean;
  onToggleComplete: (id: string) => void;
  onToggleTopPriority: (id: string) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onAddSubtask?: (taskId: string, title: string) => void;
  onToggleSubtask?: (taskId: string, subtaskId: string) => void;
  onDeleteSubtask?: (taskId: string, subtaskId: string) => void;
}

export function TaskCard({
  task,
  locale,
  canPinTopPriority,
  onToggleComplete,
  onToggleTopPriority,
  onUpdateTitle,
  onDelete,
  onAddSubtask,
  onToggleSubtask,
  onDeleteSubtask,
}: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);
  const [showSubtasks, setShowSubtasks] = useState(false);
  const [subtaskDraft, setSubtaskDraft] = useState('');

  const subtasks = task.subtasks ?? [];
  const subtasksDone = subtasks.filter((s) => s.completed).length;

  const categoryMeta = getCategoryMeta(task.category);
  const priorityMeta = getPriorityMeta(task.priority);
  const timeMeta = getTimeBlockMeta(task.timeBlock);
  const TimeIcon = timeMeta.icon;

  const handleSaveEdit = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== task.title) {
      onUpdateTitle(task.id, trimmed);
    } else {
      setDraftTitle(task.title);
    }
    setIsEditing(false);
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
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveEdit();
                  if (e.key === 'Escape') {
                    setDraftTitle(task.title);
                    setIsEditing(false);
                  }
                }}
                autoFocus
                className="rm-input w-full rounded-lg px-2.5 py-1 text-sm"
              />
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rm-btn-primary rounded-lg p-1.5"
                aria-label="Save"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftTitle(task.title);
                  setIsEditing(false);
                }}
                className="rm-btn-secondary rounded-lg p-1.5"
                aria-label="Cancel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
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
            onClick={() => {
              setDraftTitle(task.title);
              setIsEditing(true);
            }}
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
