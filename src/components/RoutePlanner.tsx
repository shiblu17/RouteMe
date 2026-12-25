import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { RouteStop } from '../types';

interface RoutePlannerProps {
  stops: RouteStop[];
  onAddStop: (stop: Omit<RouteStop, 'id' | 'completed'>) => void;
  onToggleStop: (id: string) => void;
  onMoveStop: (id: string, direction: 'up' | 'down') => void;
  onDeleteStop: (id: string) => void;
  onResetStops: () => void;
}

export function RoutePlanner({
  stops,
  onAddStop,
  onToggleStop,
  onMoveStop,
  onDeleteStop,
  onResetStops,
}: RoutePlannerProps) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedLocation = location.trim();
    if (!trimmedTitle || !trimmedLocation) return;

    onAddStop({
      title: trimmedTitle,
      location: trimmedLocation,
      note: note.trim() || undefined,
    });

    setTitle('');
    setLocation('');
    setNote('');
  };

  const pendingStops = stops.filter((s) => !s.completed);
  const fullRouteUrl = (() => {
    if (pendingStops.length === 0) return null;
    const destination = encodeURIComponent(pendingStops[pendingStops.length - 1].location);
    const waypoints = pendingStops
      .slice(0, -1)
      .map((s) => encodeURIComponent(s.location))
      .join('|');
    return waypoints
      ? `https://www.google.com/maps/dir/?api=1&destination=${destination}&waypoints=${waypoints}`
      : `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
  })();

  return (
    <div className="space-y-4">
      <div className="rm-card rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Navigation className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
            <h2 className="font-display text-base font-bold">
              রুট প্ল্যানার (Stop-by-Stop)
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {stops.some((s) => s.completed) && (
              <button
                type="button"
                onClick={onResetStops}
                className="rm-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                রিসেট
              </button>
            )}

            {fullRouteUrl && (
              <a
                href={fullRouteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-[#FFFDF9] transition hover:opacity-90"
                style={{ backgroundColor: 'var(--rm-ochre)' }}
              >
                <Navigation className="h-3.5 w-3.5" />
                পুরো রুট ম্যাপে দেখুন
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-2.5">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="স্টপের কাজ (যেমন: ব্যাংক / বাজার)"
              className="rm-input rounded-xl px-3.5 py-2 text-sm"
            />
            <div className="relative">
              <MapPin
                className="pointer-events-none absolute left-3 top-2.5 h-4 w-4"
                style={{ color: 'var(--rm-muted)' }}
              />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="জায়গার নাম / ঠিকানা"
                className="rm-input w-full rounded-xl py-2 pl-9 pr-3 text-sm"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="কী কী করতে হবে / নোট (ঐচ্ছিক)"
              className="rm-input flex-1 rounded-xl px-3.5 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!title.trim() || !location.trim()}
              className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              স্টপ যোগ করুন
            </button>
          </div>
        </form>
      </div>

      <div className="space-y-2.5">
        {stops.length === 0 ? (
          <div
            className="rounded-2xl border border-dashed p-10 text-center text-sm"
            style={{ borderColor: 'var(--rm-line)', color: 'var(--rm-muted)' }}
          >
            কোনো রুট স্টপ নেই। বাইরে বের হওয়ার কাজগুলো ধারাবাহিকভাবে যোগ করুন।
          </div>
        ) : (
          stops.map((stop, index) => (
            <div
              key={stop.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-4 transition ${
                stop.completed ? 'opacity-65' : 'rm-card'
              }`}
              style={
                stop.completed
                  ? { backgroundColor: 'var(--rm-surface)', borderColor: 'var(--rm-line)' }
                  : undefined
              }
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <button
                  type="button"
                  onClick={() => onToggleStop(stop.id)}
                  className="font-mono-num mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition"
                  style={
                    stop.completed
                      ? {
                          borderColor: 'var(--rm-pine)',
                          backgroundColor: 'var(--rm-pine)',
                          color: '#fffdf9',
                        }
                      : {
                          borderColor: 'var(--rm-brand)',
                          backgroundColor: 'var(--rm-brand-soft)',
                          color: 'var(--rm-brand)',
                        }
                  }
                >
                  {stop.completed ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : index + 1}
                </button>

                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-semibold ${stop.completed ? 'line-through opacity-70' : ''}`}>
                    {stop.title}
                  </p>
                  {stop.note && (
                    <p className="mt-0.5 text-xs" style={{ color: 'var(--rm-muted)' }}>
                      {stop.note}
                    </p>
                  )}
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.location)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--rm-ochre-soft)',
                      borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                      color: 'var(--rm-ochre)',
                    }}
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{stop.location}</span>
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => onMoveStop(stop.id, 'up')}
                  disabled={index === 0}
                  aria-label="Move up"
                  className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100 disabled:opacity-25"
                  style={{ color: 'var(--rm-ink)' }}
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onMoveStop(stop.id, 'down')}
                  disabled={index === stops.length - 1}
                  aria-label="Move down"
                  className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100 disabled:opacity-25"
                  style={{ color: 'var(--rm-ink)' }}
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteStop(stop.id)}
                  aria-label="Delete stop"
                  className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100"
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
