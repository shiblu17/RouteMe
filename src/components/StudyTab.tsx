import { BookOpen, Camera, CheckCircle2, FileText, HelpCircle, Plus, Trash2 } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { StudyMilestone } from '../types';

interface StudyTabProps {
  milestones: StudyMilestone[];
  onAddMilestone: (input: Omit<StudyMilestone, 'id' | 'proofSubmitted' | 'quizPassed' | 'completed' | 'createdAt'>) => void;
  onMarkProofSubmitted: (id: string) => void;
  onMarkQuizPassed: (id: string) => void;
  onDeleteMilestone: (id: string) => void;
}

export function StudyTab({
  milestones,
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

  const handlePdfSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPdfName(file.name);
    }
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
    if (e.target.files?.[0]) {
      onMarkProofSubmitted(id);
    }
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
      setQuizError(
        `উত্তরে এই টপিকের মূল কী-ওয়ার্ড পাওয়া যায়নি (${allowedKeywords.join(', ')})। আবার পড়ে চেষ্টা করুন!`,
      );
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
          <h2 className="font-display text-base font-bold">
            স্টাডি মাইলস্টোন (প্রুফ ও কুইজসহ)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="বিষয় (যেমন: Physics / Math)"
            className="rm-input rounded-xl px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={chapter}
            onChange={(e) => setChapter(e.target.value)}
            placeholder="চ্যাপ্টার / টপিক (যেমন: Chapter 2: Motion)"
            className="rm-input rounded-xl px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
            placeholder="কী-ওয়ার্ড (কমা দিয়ে: speed, velocity)"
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
          <label className="rm-btn-secondary inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold">
            <FileText className="h-3.5 w-3.5" />
            <span>{pdfName ? `PDF: ${pdfName}` : 'চ্যাপ্টারের PDF যুক্ত করুন (ঐচ্ছিক)'}</span>
            <input type="file" accept=".pdf" onChange={handlePdfSelect} className="hidden" />
          </label>

          <button
            type="submit"
            disabled={!subject.trim() || !chapter.trim()}
            className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            মাইলস্টোন যোগ করুন
          </button>
        </div>
      </form>

      <div className="space-y-2.5">
        {milestones.map((item) => (
          <div
            key={item.id}
            className={`rounded-2xl border p-4 transition ${item.completed ? '' : 'rm-card'}`}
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
                      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-[#FFFDF9]"
                      style={{ backgroundColor: 'var(--rm-pine)' }}
                    >
                      <CheckCircle2 className="h-3 w-3" /> সম্পন্ন
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-sm font-bold">{item.chapter}</h3>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--rm-muted)' }}>
                  কী-ওয়ার্ড: {item.keywords} {item.pdfName ? `• PDF: ${item.pdfName}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onDeleteMilestone(item.id)}
                aria-label="Delete milestone"
                className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100"
                style={{ color: 'var(--rm-brand)' }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <label
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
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
                <span>{item.proofSubmitted ? 'ছবি প্রুফ জমা হয়েছে' : 'বইয়ের ছবি প্রুফ দিন'}</span>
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
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition hover:opacity-90"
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
                <span>{item.quizPassed ? 'কুইজ পাস করেছেন' : 'পড়া শেষে কুইজ দিন'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {quizTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="rm-card w-full max-w-md rounded-2xl p-5 shadow-2xl">
            <h3 className="font-display text-lg font-bold">
              স্টাডি কুইজ: {quizTarget.chapter}
            </h3>
            <p className="mt-1 text-xs" style={{ color: 'var(--rm-muted)' }}>
              এই চ্যাপ্টার থেকে আপনি কী শিখলেন? মূল কী-ওয়ার্ড ব্যবহার করে ১ লাইনে লিখুন:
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
                placeholder="সংক্ষিপ্ত উত্তর লিখুন..."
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
                  className="rm-btn-secondary rounded-lg px-3 py-2 text-xs font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="rm-btn-primary rounded-lg px-4 py-2 text-xs font-semibold"
                >
                  যাচাই করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
