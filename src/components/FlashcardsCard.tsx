import { Check, Layers, Loader2, Plus, RotateCw, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { generateFlashcardsApi } from '../api';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { Flashcard, Locale } from '../types';

interface FlashcardsCardProps {
  locale: Locale;
  flashcards: Flashcard[];
  onAddFlashcards: (cards: Omit<Flashcard, 'id' | 'intervalDays' | 'nextReviewDate' | 'reviewCount' | 'createdAt'>[]) => void;
  onReviewFlashcard: (id: string, remembered: boolean) => void;
  onDeleteFlashcard: (id: string) => void;
}

export function FlashcardsCard({
  locale,
  flashcards,
  onAddFlashcards,
  onReviewFlashcard,
  onDeleteFlashcard,
}: FlashcardsCardProps) {
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [notes, setNotes] = useState('');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [mode, setMode] = useState<'ai' | 'manual'>('ai');
  const [loading, setLoading] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [reviewing, setReviewing] = useState(false);

  const todayKey = getLocalDateKey();

  const dueCards = useMemo(
    () => flashcards.filter((c) => c.nextReviewDate <= todayKey),
    [flashcards, todayKey],
  );
  const currentCard = dueCards[0] ?? null;

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if ((!subject.trim() && !chapter.trim()) || loading) return;
    setLoading(true);
    try {
      const res = await generateFlashcardsApi({
        subject: subject.trim() || chapter.trim(),
        chapter: chapter.trim() || subject.trim(),
        notes: notes.trim(),
        locale,
      });
      if (res.cards.length > 0) {
        onAddFlashcards(
          res.cards.map((c) => ({
            subject: subject.trim() || chapter.trim(),
            chapter: chapter.trim() || undefined,
            front: c.front,
            back: c.back,
          })),
        );
        setNotes('');
        setReviewing(true);
        setFlipped(false);
      }
    } catch {
      // Quiet fallback
    } finally {
      setLoading(false);
    }
  };

  const handleManualAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    onAddFlashcards([
      {
        subject: subject.trim() || pickText(locale, 'সাধারণ', 'General'),
        front: front.trim(),
        back: back.trim(),
      },
    ]);
    setFront('');
    setBack('');
  };

  const handleAnswer = (remembered: boolean) => {
    if (!currentCard) return;
    onReviewFlashcard(currentCard.id, remembered);
    setFlipped(false);
  };

  return (
    <div className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4" style={{ color: 'var(--rm-pine)' }} />
          <h3 className="font-display text-sm font-bold">
            {pickText(locale, 'ফ্ল্যাশকার্ড ও স্পেসড রিভিশন', 'Flashcards & Spaced Revision')}
          </h3>
        </div>
        <span
          className="font-mono-num rounded-full px-2.5 py-0.5 text-[11px] font-bold text-[#FFFDF9]"
          style={{ backgroundColor: dueCards.length > 0 ? 'var(--rm-brand)' : 'var(--rm-pine)' }}
        >
          {pickText(locale, `আজ রিভিশন: ${dueCards.length}`, `Due today: ${dueCards.length}`)}
        </span>
      </div>

      {/* Mode toggle */}
      <div className="flex items-center justify-between gap-2">
        <div
          className="inline-flex rounded-xl border p-0.5 text-[11px] font-semibold"
          style={{ borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-paper)' }}
        >
          <button
            type="button"
            onClick={() => setMode('ai')}
            className="rounded-lg px-2.5 py-1 transition"
            style={
              mode === 'ai'
                ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                : { color: 'var(--rm-muted)' }
            }
          >
            {pickText(locale, 'AI দিয়ে বানান', 'AI Generate')}
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className="rounded-lg px-2.5 py-1 transition"
            style={
              mode === 'manual'
                ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                : { color: 'var(--rm-muted)' }
            }
          >
            {pickText(locale, 'নিজে লিখুন', 'Manual')}
          </button>
        </div>

        {dueCards.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setReviewing((r) => !r);
              setFlipped(false);
            }}
            className="rm-btn-primary rm-press rounded-xl px-3 py-1.5 text-[11px] font-bold"
          >
            {reviewing
              ? pickText(locale, 'রিভিউ বন্ধ করুন', 'Close Review')
              : pickText(locale, 'এখনই রিভিশন দিন', 'Start Review')}
          </button>
        )}
      </div>

      {/* Interactive Review Card */}
      {reviewing && currentCard && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            className="flex min-h-[120px] w-full flex-col items-center justify-center rounded-2xl border p-5 text-center transition"
            style={{
              backgroundColor: flipped ? 'var(--rm-pine-soft)' : 'var(--rm-paper)',
              borderColor: flipped
                ? 'color-mix(in srgb, var(--rm-pine) 40%, transparent)'
                : 'var(--rm-line)',
            }}
          >
            <span
              className="mb-1.5 text-[10px] font-bold uppercase tracking-wider"
              style={{ color: flipped ? 'var(--rm-pine)' : 'var(--rm-muted)' }}
            >
              {flipped
                ? pickText(locale, 'উত্তর', 'ANSWER')
                : `${currentCard.subject} • ${pickText(locale, 'প্রশ্ন (ট্যাপ করুন)', 'QUESTION (TAP)')}`}
            </span>
            <p className="text-sm font-semibold leading-relaxed">
              {flipped ? currentCard.back : currentCard.front}
            </p>
            <span className="mt-2 inline-flex items-center gap-1 text-[10px]" style={{ color: 'var(--rm-muted)' }}>
              <RotateCw className="h-3 w-3" />
              {pickText(locale, 'উল্টে দেখুন', 'Tap to flip')}
            </span>
          </button>

          {flipped && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleAnswer(false)}
                className="rm-btn-secondary rm-press rounded-xl py-2 text-xs font-bold"
                style={{ color: 'var(--rm-brand)' }}
              >
                {pickText(locale, 'আবার দেখতে হবে (+১ দিন)', 'Again (+1d)')}
              </button>
              <button
                type="button"
                onClick={() => handleAnswer(true)}
                className="rm-press inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold text-[#FFFDF9]"
                style={{ backgroundColor: 'var(--rm-pine)' }}
              >
                <Check className="h-3.5 w-3.5" />
                {pickText(
                  locale,
                  `মনে আছে (+${currentCard.intervalDays < 3 ? 3 : currentCard.intervalDays < 7 ? 7 : 14} দিন)`,
                  `Got it (+${currentCard.intervalDays < 3 ? 3 : currentCard.intervalDays < 7 ? 7 : 14}d)`,
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* AI Generator Form */}
      {mode === 'ai' ? (
        <form onSubmit={handleGenerate} className="space-y-2">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={pickText(locale, 'বিষয় (যেমন: Biology)', 'Subject (e.g. Biology)')}
              className="rm-input rounded-xl px-3 py-2 text-xs"
            />
            <input
              type="text"
              value={chapter}
              onChange={(e) => setChapter(e.target.value)}
              placeholder={pickText(locale, 'চ্যাপ্টার / টপিক', 'Chapter / topic')}
              className="rm-input rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={pickText(
                locale,
                'নোট বা কী-ওয়ার্ড লিখুন (ঐচ্ছিক)...',
                'Paste short notes or keywords (optional)...',
              )}
              className="rm-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={(!subject.trim() && !chapter.trim()) || loading}
              className="rm-press inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-[#FFFDF9] disabled:opacity-50"
              style={{ backgroundColor: 'var(--rm-ink)' }}
            >
              {loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" style={{ color: '#E5B869' }} />
              )}
              {pickText(locale, '৫টি কার্ড', '5 Cards')}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={handleManualAdd} className="space-y-2">
          <input
            type="text"
            value={front}
            onChange={(e) => setFront(e.target.value)}
            placeholder={pickText(locale, 'প্রশ্ন লিখুন...', 'Question (front)...')}
            className="rm-input w-full rounded-xl px-3 py-2 text-xs"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder={pickText(locale, 'উত্তর লিখুন...', 'Answer (back)...')}
              className="rm-input flex-1 rounded-xl px-3 py-2 text-xs"
            />
            <button
              type="submit"
              disabled={!front.trim() || !back.trim()}
              className="rm-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              {pickText(locale, 'যোগ', 'Add')}
            </button>
          </div>
        </form>
      )}

      {/* Compact card count & list */}
      {flashcards.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-medium" style={{ color: 'var(--rm-muted)' }}>
            {pickText(
              locale,
              `মোট ${flashcards.length}টি ফ্ল্যাশকার্ড সংরক্ষিত`,
              `${flashcards.length} total flashcard(s) saved`,
            )}
          </p>
          <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
            {flashcards.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
                style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
              >
                <span className="min-w-0 truncate font-medium">{c.front}</span>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-mono-num text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                    {c.nextReviewDate <= todayKey ? pickText(locale, 'আজ', 'Due') : c.nextReviewDate.slice(5)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteFlashcard(c.id)}
                    aria-label="Delete flashcard"
                    className="opacity-55 hover:opacity-100"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
