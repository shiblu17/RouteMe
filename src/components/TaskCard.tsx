import { Check, ExternalLink, MapPin, Pencil, Star, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { getCategoryMeta, getPriorityMeta, getTimeBlockMeta } from '../constants';
import type { Task } from '../types';

interface TaskCardProps {
  task: Task;
  canPinTopPriority: boolean;
  onToggleComplete: (id: string) => void;
  onToggleTopPriority: (id: string) => void;
  onUpdateTitle: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

export function TaskCard({
  task,
  canPinTopPriority,
  onToggleComplete,
  onToggleTopPriority,
  onUpdateTitle,
  onDelete,
}: TaskCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(task.title);

  const categoryMeta = getCategoryMeta(task.category);
  const priorityMeta = getPriorityMeta(task.priority);
  const timeMeta = getTimeBlockMeta(task.timeBlock);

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
      className={`group rounded-2xl border p-4 transition-all ${
        task.completed ? 'opacity-65' : 'rm-card'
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
          aria-label={task.completed ? 'Mark as incomplete' : 'Mark as complete'}
          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition"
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
              className={`text-sm font-medium leading-snug sm:text-[15px] ${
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
              <span>{timeMeta.emoji}</span>
              <span>{timeMeta.label}</span>
            </span>

            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${categoryMeta.badgeClass}`}
            >
              {categoryMeta.label}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium ${priorityMeta.badgeClass}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${priorityMeta.dotClass}`} />
              {priorityMeta.label}
            </span>

            {task.location && mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-85"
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
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onToggleTopPriority(task.id)}
            disabled={!task.isTopPriority && !canPinTopPriority}
            title={
              task.isTopPriority
                ? 'Top 3 থেকে সরান'
                : canPinTopPriority
                  ? 'Top 3-তে পিন করুন'
                  : 'সর্বোচ্চ ৩টি Top Priority পিন করা যায়'
            }
            className="rounded-lg p-1.5 transition hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-30"
            style={{
              color: task.isTopPriority ? 'var(--rm-ochre)' : 'var(--rm-muted)',
              opacity: task.isTopPriority ? 1 : 0.45,
            }}
          >
            <Star className={`h-4 w-4 ${task.isTopPriority ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftTitle(task.title);
              setIsEditing(true);
            }}
            aria-label="Edit task"
            className="rounded-lg p-1.5 opacity-55 transition hover:opacity-100"
            style={{ color: 'var(--rm-muted)' }}
          >
            <Pencil className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(task.id)}
            aria-label="Delete task"
            className="rounded-lg p-1.5 opacity-55 transition hover:opacity-100"
            style={{ color: 'var(--rm-brand)' }}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
