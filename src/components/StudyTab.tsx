import {
  BookOpen,
  Camera,
  CheckCircle2,
  FileText,
  HelpCircle,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { generateStudyQuizApi, type GeneratedMcq } from '../api';
import { pickText } from '../i18n';
import type {
  ClassConfirmation,
  ClassRoutineItem,
  ClockFormat,
  ExamCountdown,
  Flashcard,
  Locale,
  StudyMilestone,
} from '../types';
import { ClassRoutineCard } from './ClassRoutineCard';
import { ExamCountdownCard } from './ExamCountdownCard';
import { FlashcardsCard } from './FlashcardsCard';

interface StudyTabProps {
  milestones: StudyMilestone[];
  flashcards: Flashcard[];
  exams: ExamCountdown[];
  classRoutine: ClassRoutineItem[];
  classConfirmations: ClassConfirmation[];
  locale: Locale;
  clockFormat: ClockFormat;
  onAddMilestone: (
    input: Omit<StudyMilestone, 'id' | 'proofSubmitted' | 'quizPassed' | 'completed' | 'createdAt'>,
  ) => void;
  onMarkProofSubmitted: (id: string) => void;
  onMarkQuizPassed: (id: string) => void;
  onDeleteMilestone: (id: string) => void;
  onAddFlashcards: (
    cards: Omit<Flashcard, 'id' | 'intervalDays' | 'nextReviewDate' | 'reviewCount' | 'createdAt'>[],
  ) => void;
  onReviewFlashcard: (id: string, remembered: boolean) => void;
  onDeleteFlashcard: (id: string) => void;
  onAddExam: (input: {
    title: string;
    subject: string;
    examDate: string;
    totalChapters: number;
  }) => void;
  onStepExamChapter: (id: string, delta: number) => void;
  onDeleteExam: (id: string) => void;
  onAddClassRoutineItems: (items: Omit<ClassRoutineItem, 'id'>[]) => void;
  onUpdateClassRoutineItem: (id: string, patch: Partial<Omit<ClassRoutineItem, 'id'>>) => void;
  onDeleteClassRoutineItem: (id: string) => void;
  onConfirmClassesForDate: (
    date: string,
    confirmed: {
      routineItemId: string;
      subject: string;
      teacher: string;
      room?: string;
      startTime: string;
      endTime: string;
    }[],
  ) => void;
}

export function StudyTab({
  milestones,
  flashcards,
  exams,
  classRoutine,
  classConfirmations,
  locale,
  clockFormat,
  onAddMilestone,
  onMarkProofSubmitted,
  onMarkQuizPassed,
  onDeleteMilestone,
  onAddFlashcards,
  onReviewFlashcard,
  onDeleteFlashcard,
  onAddExam,
  onStepExamChapter,
  onDeleteExam,
  onAddClassRoutineItems,
  onUpdateClassRoutineItem,
  onDeleteClassRoutineItem,
  onConfirmClassesForDate,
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

  // AI MCQ Quiz state
  const [mcqTarget, setMcqTarget] = useState<StudyMilestone | null>(null);
  const [mcqLoading, setMcqLoading] = useState<string | null>(null);
  const [mcqQuestions, setMcqQuestions] = useState<GeneratedMcq[]>([]);
  const [mcqSelections, setMcqSelections] = useState<Record<number, number>>({});
  const [mcqSubmitted, setMcqSubmitted] = useState(false);

  const handleGenerateAiQuiz = async (item: StudyMilestone) => {
    setMcqLoading(item.id);
    try {
      const res = await generateStudyQuizApi({
        subject: item.subject,
        chapter: item.chapter,
        notes: item.keywords,
        locale,
      });
      if (res.questions.length > 0) {
        setMcqTarget(item);
        setMcqQuestions(res.questions);
        setMcqSelections({});
        setMcqSubmitted(false);
        return;
      }
      throw new Error('No questions');
    } catch {
      // Graceful fallback to recall quiz when offline or AI unavailable
      setQuizTarget(item);
      setQuizAnswer('');
      setQuizError('');
    } finally {
      setMcqLoading(null);
    }
  };

  const mcqScore = mcqQuestions.reduce(
    (sum, q, idx) => sum + (mcqSelections[idx] === q.answerIndex ? 1 : 0),
    0,
  );
  const mcqPassNeeded = Math.max(1, Math.ceil(mcqQuestions.length * 0.6));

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
      <ClassRoutineCard
        locale={locale}
        clockFormat={clockFormat}
        classRoutine={classRoutine}
        classConfirmations={classConfirmations}
        onAddRoutineItems={onAddClassRoutineItems}
        onUpdateRoutineItem={onUpdateClassRoutineItem}
        onDeleteRoutineItem={onDeleteClassRoutineItem}
        onConfirmClassesForDate={onConfirmClassesForDate}
      />

      <ExamCountdownCard
        locale={locale}
        exams={exams}
        onAddExam={onAddExam}
        onStepExamChapter={onStepExamChapter}
        onDeleteExam={onDeleteExam}
      />

      <FlashcardsCard
        locale={locale}
        flashcards={flashcards}
        onAddFlashcards={onAddFlashcards}
        onReviewFlashcard={onReviewFlashcard}
        onDeleteFlashcard={onDeleteFlashcard}
      />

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
                onClick={() => handleGenerateAiQuiz(item)}
                disabled={mcqLoading === item.id}
                className="rm-press inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--rm-ink)',
                  borderColor: 'var(--rm-ink)',
                  color: 'var(--rm-paper)',
                }}
              >
                {mcqLoading === item.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" style={{ color: '#E5B869' }} />
                )}
                <span>
                  {mcqLoading === item.id
                    ? pickText(locale, 'তৈরি হচ্ছে...', 'Generating...')
                    : pickText(locale, 'AI MCQ কুইজ', 'AI MCQ Quiz')}
                </span>
              </button>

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

      {/* AI Generated MCQ Quiz Modal */}
      {mcqTarget && mcqQuestions.length > 0 && (
        <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="rm-card rm-modal-in max-h-[88vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider"
                  style={{ color: 'var(--rm-brand)' }}
                >
                  <Sparkles className="h-3 w-3" />
                  {pickText(locale, 'AI MCQ কুইজ', 'AI MCQ Quiz')}
                </p>
                <h3 className="font-display text-lg font-bold">{mcqTarget.chapter}</h3>
              </div>
              <span className="font-mono-num rounded-full border px-2.5 py-0.5 text-xs font-bold" style={{ borderColor: 'var(--rm-line)' }}>
                {mcqSubmitted
                  ? `${mcqScore}/${mcqQuestions.length}`
                  : `${Object.keys(mcqSelections).length}/${mcqQuestions.length}`}
              </span>
            </div>

            <div className="space-y-4">
              {mcqQuestions.map((q, qIdx) => {
                const picked = mcqSelections[qIdx];
                return (
                  <div
                    key={qIdx}
                    className="space-y-2 rounded-xl border p-3"
                    style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
                  >
                    <p className="text-xs font-bold leading-snug sm:text-sm">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {q.options.map((opt, oIdx) => {
                        const isSelected = picked === oIdx;
                        const isCorrect = oIdx === q.answerIndex;
                        let styleObj: Record<string, string> = {
                          backgroundColor: 'var(--rm-card)',
                          borderColor: 'var(--rm-line)',
                        };
                        if (mcqSubmitted) {
                          if (isCorrect) {
                            styleObj = {
                              backgroundColor: 'var(--rm-pine-soft)',
                              borderColor: 'var(--rm-pine)',
                              color: 'var(--rm-pine)',
                            };
                          } else if (isSelected && !isCorrect) {
                            styleObj = {
                              backgroundColor: 'var(--rm-brand-soft)',
                              borderColor: 'var(--rm-brand)',
                              color: 'var(--rm-brand)',
                            };
                          }
                        } else if (isSelected) {
                          styleObj = {
                            backgroundColor: 'var(--rm-ochre-soft)',
                            borderColor: 'var(--rm-ochre)',
                            color: 'var(--rm-ochre)',
                          };
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={mcqSubmitted}
                            onClick={() =>
                              setMcqSelections((prev) => ({ ...prev, [qIdx]: oIdx }))
                            }
                            className="rounded-lg border px-3 py-2 text-left text-xs font-medium transition"
                            style={styleObj}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {mcqSubmitted && q.explanation && (
                      <p className="text-[11px] leading-snug" style={{ color: 'var(--rm-muted)' }}>
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3" style={{ borderColor: 'var(--rm-line)' }}>
              {mcqSubmitted ? (
                <p
                  className="text-xs font-bold"
                  style={{ color: mcqScore >= mcqPassNeeded ? 'var(--rm-pine)' : 'var(--rm-brand)' }}
                >
                  {mcqScore >= mcqPassNeeded
                    ? pickText(locale, `পাস! স্কোর ${mcqScore}/${mcqQuestions.length}`, `Passed! Score ${mcqScore}/${mcqQuestions.length}`)
                    : pickText(locale, `আবার চেষ্টা করুন (${mcqPassNeeded}+ দরকার)`, `Try again (need ${mcqPassNeeded}+)`)}
                </p>
              ) : (
                <span className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                  {pickText(locale, `পাস করতে ${mcqPassNeeded}+ সঠিক উত্তর দিন`, `Need ${mcqPassNeeded}+ correct to pass`)}
                </span>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMcqTarget(null);
                    setMcqQuestions([]);
                  }}
                  className="rm-btn-secondary rm-press rounded-lg px-3 py-2 text-xs font-semibold"
                >
                  {pickText(locale, 'বন্ধ করুন', 'Close')}
                </button>
                {!mcqSubmitted ? (
                  <button
                    type="button"
                    disabled={Object.keys(mcqSelections).length < mcqQuestions.length}
                    onClick={() => {
                      setMcqSubmitted(true);
                      if (mcqScore >= mcqPassNeeded) {
                        onMarkQuizPassed(mcqTarget.id);
                      }
                    }}
                    className="rm-btn-primary rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-45"
                  >
                    {pickText(locale, 'উত্তর যাচাই করুন', 'Submit Quiz')}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
