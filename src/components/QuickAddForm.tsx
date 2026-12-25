import { ChevronDown, ChevronUp, MapPin, Plus, Star } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CATEGORIES, PRIORITIES, TIME_BLOCKS } from '../constants';
import type { Category, Priority, Task, TimeBlock } from '../types';

interface QuickAddFormProps {
  onAddTask: (task: Omit<Task, 'id' | 'completed' | 'createdAt'>) => void;
  topPriorityCount: number;
}

export function QuickAddForm({ onAddTask, topPriorityCount }: QuickAddFormProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [timeBlock, setTimeBlock] = useState<TimeBlock>('morning');
  const [category, setCategory] = useState<Category>('personal');
  const [isTopPriority, setIsTopPriority] = useState(false);
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [showOptions, setShowOptions] = useState(false);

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
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
    });

    setTitle('');
    setLocation('');
    setNotes('');
    setIsTopPriority(false);
  };

  return (
    <form onSubmit={handleSubmit} className="rm-card rounded-2xl p-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="নতুন কাজ লিখুন... (যেমন: দুপুরের মধ্যে রিপোর্ট পাঠানো)"
          className="rm-input flex-1 rounded-xl px-4 py-2.5 text-sm"
        />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowOptions((prev) => !prev)}
            className="rm-btn-secondary flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-semibold"
          >
            অপশন
            {showOptions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          <button
            type="submit"
            disabled={!title.trim()}
            className="rm-btn-primary flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial"
          >
            <Plus className="h-4 w-4" />
            যোগ করুন
          </button>
        </div>
      </div>

      {showOptions && (
        <div
          className="mt-4 space-y-3 border-t pt-4"
          style={{ borderColor: 'var(--rm-line)' }}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                সময় (Time Block)
              </label>
              <select
                value={timeBlock}
                onChange={(e) => setTimeBlock(e.target.value as TimeBlock)}
                className="rm-input w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                {TIME_BLOCKS.map((tb) => (
                  <option key={tb.id} value={tb.id}>
                    {tb.emoji} {tb.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                ক্যাটাগরি
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Category)}
                className="rm-input w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--rm-muted)' }}
              >
                প্রায়োরিটি
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="rm-input w-full rounded-lg px-3 py-2 text-xs font-medium"
              >
                {PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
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
                placeholder="লোকেশন (ঐচ্ছিক, যেমন: মতিঝিল বা বাজার)"
                className="rm-input w-full rounded-lg py-2 pl-8 pr-3 text-xs"
              />
            </div>

            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="ছোট নোট (ঐচ্ছিক)"
              className="rm-input w-full rounded-lg px-3 py-2 text-xs"
            />
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={isTopPriority}
              disabled={!isTopPriority && topPriorityCount >= 3}
              onChange={(e) => setIsTopPriority(e.target.checked)}
              className="h-4 w-4 rounded accent-[#C84B31]"
            />
            <Star className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
            <span>আজকের Top 3 Priority-তে পিন করুন</span>
            {topPriorityCount >= 3 && !isTopPriority && (
              <span className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                (সর্বোচ্চ ৩টি পূর্ণ)
              </span>
            )}
          </label>
        </div>
      )}
    </form>
  );
}
