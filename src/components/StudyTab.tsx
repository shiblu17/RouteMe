import { BookOpen, Camera, CheckCircle2, FileText, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { pickText } from '../i18n';
import type { Locale, StudyMilestone } from '../types';

interface StudyTabProps {
  milestones: StudyMilestone[];
  locale: Locale;
  onAddMilestone: (
    input: Omit<StudyMilestone, 'id' | 'proofSubmitted' | 'quizPassed' | 'completed' | 'createdAt'>,
  ) => void;
  onMarkProofSubmitted: (id: string) => void;
  onMarkQuizPassed: (id: string) => void;
  onDeleteMilestone: (id: string) => void;
}

export function StudyTab({
  milestones,
  locale,
  onAddMilestone,
  onMarkProofSubmitted,
  onMarkQuizPassed,
  onDeleteMilestone,
}: StudyTabProps) {
  const [subject, setSubject] = useState('');
  const [chapter, setChapter] = useState('');
  const [keywords, setKeywords] = useState('');
  const [scheduledTime, setScheduledTime] = useState('19:00');
  const [pdfName, setPdfName] = useState('');

  const [quizTarget, setQuizTarget] = useState<StudyMilestone | null>(null);
  const [quizAnswer, setQuizAnswer] = useState('');
  const [quizError, setQuizError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);

  const handlePdfSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setPdfName(file.name);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !chapter.trim()) return;
    onAddMilestone({
      subject: subject.trim(),
      chapter: chapter.trim(),
      keywords: keywords.trim() || subject.trim().toLowerCase(),
      scheduledTime,
      pdfName: pdfName || undefined,
    });
    setSubject('');
    setChapter('');
    setKeywords('');
    setPdfName('');
  };

  const handlePhotoProof = (id: string, e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) onMarkProofSubmitted(id);
  };

  const handleQuizSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!quizTarget) return;
    const allowedKeywords = quizTarget.keywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    const input = quizAnswer.trim().toLowerCase();
    const matched =
      input.length >= 3 &&
      (allowedKeywords.length === 0 || allowedKeywords.some((kw) => input.includes(kw)));

    if (matched) {
      onMarkQuizPassed(quizTarget.id);
      setQuizTarget(null);
      setQuizAnswer('');
      setQuizError('');
    } else {
      setShakeKey((k) => k + 1);
      const maskedHints = allowedKeywords
        .map((kw) => `${kw.slice(0, 1)}${'•'.repeat(Math.max(2, kw.length - 1))}`)
        .join(', ');
      setQuizError(
        pickText(
          locale,
          `উত্তরে মূল ধারণা পাওয়া যায়নি (${allowedKeywords.length}টি কী-ওয়ার্ড, হিন্ট: ${maskedHints})। আবার চেষ্টা করুন!`,
          `Missing key concept (${allowedKeywords.length} keyword(s), hint: ${maskedHints}). Review and try again!`,
        ),
      );
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h2 className="font-display text-base font-bold">
            {pickText(locale, 'স্টাডি মাইলস্টোন (প্রুফ ও কুইজসহ)', 'Study Milestones')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={pickText(locale, 'বিষয় (যেমন: Physics / Math)', 'Subject (e.g. Physics)')}
            className="rm-input rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            placeholder={pickText(locale, 'চ্যাপ্টার / টপিক', 'Chapter or topic')}
            className="rm-input rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder={pickText(
              locale,
              'কী-ওয়ার্ড (কমা দিয়ে: speed, velocity)',
              'Keywords (comma separated)',
            )}
            className="rm-input sm:col-span-2 rounded-xl px-3 py-2 text-xs"
          />
          <input
            type="time"
            value={scheduledTime}
            onChange={(e) => setScheduledTime(e.target.value)}
            className="rm-input font-mono-num rounded-xl px-3 py-2 text-xs font-semibold"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="rm-btn-secondary rm-press inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold">
            <FileText className="h-3.5 w-3.5" />
            <span>
              {pdfName
                ? `PDF: ${pdfName}`
                : pickText(locale, 'চ্যাপ্টারের PDF যুক্ত করুন (ঐচ্ছিক)', 'Attach chapter PDF (optional)')}
            </span>
            <input type="file" accept=".pdf" onChange={handlePdfSelect} className="hidden" />
          </label>

          <button
            type="submit"
            disabled={!subject.trim() || !chapter.trim()}
            className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            {pickText(locale, 'মাইলস্টোন যোগ করুন', 'Add Milestone')}
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {milestones.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl border p-4 transition-all duration-200 ${
              item.completed ? '' : 'rm-card rm-card-interactive'
            }`}
            style={
              item.completed
                ? {
                    backgroundColor: 'var(--rm-pine-soft)',
                    borderColor: 'color-mix(in srgb, var(--rm-pine) 35%, transparent)',
                  }
                : undefined
            }
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: 'var(--rm-brand-soft)',
                      borderColor: 'color-mix(in srgb, var(--rm-brand) 28%, transparent)',
                      color: 'var(--rm-brand)',
                    }}
                  >
                    {item.subject}
                  </span>
                  <span className="font-mono-num text-xs" style={{ color: 'var(--rm-muted)' }}>
                    {item.scheduledTime}
                  </span>
                  {item.completed && (
                    <span
                      className="rm-pop inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-[#FFFDF9]"
                      style={{ backgroundColor: 'var(--rm-pine)' }}
                    >
                      <CheckCircle2 className="h-3 w-3" /> {pickText(locale, 'সম্পন্ন', 'Done')}
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-sm font-bold">{item.chapter}</h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-xs" style={{ color: 'var(--rm-muted)' }}>
                    {pickText(locale, 'কী-ওয়ার্ড:', 'Keywords:')} {item.keywords}
                  </span>
                  {item.pdfName && (
                    <span
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--rm-paper)',
                        borderColor: 'var(--rm-line)',
                        color: 'var(--rm-ink)',
                      }}
                    >
                      <FileText className="h-3 w-3" style={{ color: 'var(--rm-brand)' }} />
                      {item.pdfName}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteMilestone(item.id)}
                aria-label="Delete milestone"
                className="rm-press rounded-lg p-1.5 opacity-60 hover:opacity-100"
                style={{ color: 'var(--rm-brand)' }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <label
                className="rm-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                style={
                  item.proofSubmitted
                    ? {
                        backgroundColor: 'var(--rm-pine-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-pine) 35%, transparent)',
                        color: 'var(--rm-pine)',
                      }
                    : {
                        backgroundColor: 'var(--rm-ochre-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-ochre) 35%, transparent)',
                        color: 'var(--rm-ochre)',
                      }
                }
              >
                <Camera className="h-3.5 w-3.5" />
                <span>
                  {item.proofSubmitted
                    ? pickText(locale, 'ছবি প্রুফ জমা হয়েছে', 'Proof submitted')
                    : pickText(locale, 'বইয়ের ছবি প্রুফ দিন', 'Submit photo proof')}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => handlePhotoProof(item.id, e)}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setQuizTarget(item);
                  setQuizAnswer('');
                  setQuizError('');
                }}
                className="rm-press inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                style={
                  item.quizPassed
                    ? {
                        backgroundColor: 'var(--rm-pine-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-pine) 35%, transparent)',
                        color: 'var(--rm-pine)',
                      }
                    : {
                        backgroundColor: 'var(--rm-brand-soft)',
                        borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
                        color: 'var(--rm-brand)',
                      }
                }
              >
                <HelpCircle className="h-3.5 w-3.5" />
                <span>
                  {item.quizPassed
                    ? pickText(locale, 'কুইজ পাস করেছেন', 'Quiz passed')
                    : pickText(locale, 'পড়া শেষে কুইজ দিন', 'Take recall quiz')}
                </span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {quizTarget && (
        <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div
            key={shakeKey}
            className={`rm-card rm-modal-in w-full max-w-md rounded-2xl p-5 shadow-2xl ${
              quizError ? 'rm-shake' : ''
            }`}
          >
            <h3 className="font-display text-lg font-bold">
              {pickText(locale, 'স্টাডি কুইজ:', 'Recall Quiz:')} {quizTarget.chapter}
            </h3>
            <p className="mt-1 text-xs" style={{ color: 'var(--rm-muted)' }}>
              {pickText(
                locale,
                'এই চ্যাপ্টার থেকে আপনি কী শিখলেন? মূল কী-ওয়ার্ড ব্যবহার করে ১ লাইনে লিখুন:',
                'Summarize what you learned in 1 line using key terms:',
              )}
            </p>
            <form onSubmit={handleQuizSubmit} className="mt-4 space-y-3">
              <textarea
                value={quizAnswer}
                onChange={(e) => {
                  setQuizAnswer(e.target.value);
                  setQuizError('');
                }}
                rows={3}
                autoFocus
                placeholder={pickText(locale, 'সংক্ষিপ্ত উত্তর লিখুন...', 'Write your short answer...')}
                className="rm-input w-full rounded-xl p-3 text-sm"
              />
              {quizError && (
                <p className="text-xs font-semibold" style={{ color: 'var(--rm-brand)' }}>
                  {quizError}
                </p>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setQuizTarget(null)}
                  className="rm-btn-secondary rm-press rounded-lg px-3 py-2 text-xs font-semibold"
                >
                  {pickText(locale, 'বাতিল', 'Cancel')}
                </button>
                <button
                  type="submit"
                  className="rm-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  {pickText(locale, 'যাচাই করুন', 'Verify')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
