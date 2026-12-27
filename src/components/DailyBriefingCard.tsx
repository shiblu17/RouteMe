import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { fetchAiBriefingApi } from '../api';
import { pickText } from '../i18n';
import type { Locale } from '../types';

interface DailyBriefingCardProps {
  locale: Locale;
  pendingTaskTitles: string[];
  habitCount: number;
  todayFocusMin: number;
}

export function DailyBriefingCard({
  locale,
  pendingTaskTitles,
  habitCount,
  todayFocusMin,
}: DailyBriefingCardProps) {
  const [briefing, setBriefing] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const res = await fetchAiBriefingApi({
        locale,
        tasks: pendingTaskTitles.slice(0, 8),
        habitCount,
        focusMin: todayFocusMin,
      });
      setBriefing(res.briefing);
    } catch {
      setBriefing(
        pendingTaskTitles.length > 0
          ? pickText(
              locale,
              `প্রথমে "${pendingTaskTitles[0]}" দিয়ে শুরু করুন এবং একটি ২৫ মিনিটের ফোকাস সেশন চালান।`,
              `Start with "${pendingTaskTitles[0]}" and run a 25m focus sprint.`,
            )
          : pickText(
              locale,
              'আজকের তালিকা পরিষ্কার! ১–৩টি মূল লক্ষ্য যোগ করে দিন শুরু করুন।',
              'Clear list! Add 1–3 top priorities to kick off your day.',
            ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex flex-col gap-2.5 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
      style={{
        backgroundColor: 'var(--rm-paper)',
        borderColor: 'color-mix(in srgb, var(--rm-brand) 28%, transparent)',
      }}
    >
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--rm-brand)' }} />
          <span
            className="text-[11px] font-bold uppercase tracking-wider"
            style={{ color: 'var(--rm-brand)' }}
          >
            {pickText(locale, 'AI ডেইলি ব্রিফিং', 'AI Daily Briefing')}
          </span>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: briefing ? 'var(--rm-ink)' : 'var(--rm-muted)' }}>
          {briefing ||
            pickText(
              locale,
              'আজকের বাকি কাজ দেখে স্মার্ট অগ্রাধিকার ও প্ল্যান পেতে বাটনে চাপ দিন।',
              'Get a crisp 2-line morning plan based on your pending tasks.',
            )}
        </p>
      </div>

      <button
        type="button"
        onClick={handleGenerate}
        disabled={loading}
        className="rm-btn-secondary rm-press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold disabled:opacity-50"
      >
        {loading ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
        )}
        {briefing
          ? pickText(locale, 'আবার দেখুন', 'Refresh')
          : pickText(locale, 'ব্রিফিং দেখুন', 'Get Plan')}
      </button>
    </div>
  );
}
