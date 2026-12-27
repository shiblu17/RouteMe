import { CalendarClock, Plus, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { ExamCountdown, Locale } from '../types';

interface ExamCountdownCardProps {
  locale: Locale;
  exams: ExamCountdown[];
  onAddExam: (input: {
    title: string;
    subject: string;
    examDate: string;
    totalChapters: number;
  }) => void;
  onStepExamChapter: (id: string, delta: number) => void;
  onDeleteExam: (id: string) => void;
}

export function ExamCountdownCard({
  locale,
  exams,
  onAddExam,
  onStepExamChapter,
  onDeleteExam,
}: ExamCountdownCardProps) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [examDate, setExamDate] = useState('');
  const [totalChapters, setTotalChapters] = useState('10');

  const todayKey = getLocalDateKey();

  const daysUntil = (dateKey: string): number => {
    const [ty, tm, td] = todayKey.split('-').map(Number);
    const [ey, em, ed] = dateKey.split('-').map(Number);
    const tMs = new Date(ty, (tm || 1) - 1, td || 1).getTime();
    const eMs = new Date(ey, (em || 1) - 1, ed || 1).getTime();
    return Math.ceil((eMs - tMs) / (24 * 60 * 60 * 1000));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !examDate) return;
    onAddExam({
      title: title.trim(),
      subject: subject.trim() || title.trim(),
      examDate,
      totalChapters: Math.max(1, Math.min(200, Number(totalChapters) || 1)),
    });
    setTitle('');
    setSubject('');
    setExamDate('');
    setTotalChapters('10');
  };

  return (
    <div className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <CalendarClock className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
        <h3 className="font-display text-sm font-bold">
          {pickText(locale, 'এক্সাম কাউন্টডাউন ও সিলেবাস ট্র্যাকার', 'Exam Countdown & Syllabus')}
        </h3>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-2 sm:grid-cols-4">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={pickText(locale, 'পরীক্ষার নাম (যেমন: Final)', 'Exam name')}
          className="rm-input rounded-xl px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={examDate}
          min={todayKey}
          onChange={(e) => setExamDate(e.target.value)}
          className="rm-input font-mono-num rounded-xl px-3 py-2 text-xs"
        />
        <input
          type="number"
          min={1}
          max={200}
          value={totalChapters}
          onChange={(e) => setTotalChapters(e.target.value)}
          placeholder={pickText(locale, 'মোট চ্যাপ্টার', 'Chapters')}
          className="rm-input font-mono-num rounded-xl px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={!title.trim() || !examDate}
          className="rm-btn-primary inline-flex items-center justify-center gap-1 rounded-xl px-3 py-2 text-xs font-bold disabled:opacity-45"
        >
          <Plus className="h-3.5 w-3.5" />
          {pickText(locale, 'যোগ করুন', 'Add')}
        </button>
      </form>

      {exams.length > 0 && (
        <div className="space-y-2">
          {exams.map((ex) => {
            const left = daysUntil(ex.examDate);
            const remaining = Math.max(0, ex.totalChapters - ex.completedChapters);
            const pct =
              ex.totalChapters === 0
                ? 0
                : Math.min(100, Math.round((ex.completedChapters / ex.totalChapters) * 100));
            const pace = left > 0 ? (remaining / left).toFixed(1) : `${remaining}`;
            return (
              <div
                key={ex.id}
                className="space-y-2 rounded-xl border p-3"
                style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">{ex.title}</p>
                    <p className="font-mono-num text-[10px]" style={{ color: 'var(--rm-muted)' }}>
                      {left > 0
                        ? pickText(
                            locale,
                            `বাকি ${left} দিন • দৈনিক লক্ষ্য ~${pace} চ্যাপ্টার`,
                            `${left}d left • Target ~${pace} ch/day`,
                          )
                        : left === 0
                          ? pickText(locale, 'আজ পরীক্ষা!', 'Exam is TODAY!')
                          : pickText(locale, 'তারিখ শেষ হয়েছে', 'Exam date passed')}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onStepExamChapter(ex.id, -1)}
                      className="rm-btn-secondary font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                    >
                      -1
                    </button>
                    <span className="font-mono-num min-w-[44px] text-center text-[11px] font-bold">
                      {ex.completedChapters}/{ex.totalChapters}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStepExamChapter(ex.id, 1)}
                      className="rm-btn-secondary font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExam(ex.id)}
                      aria-label="Delete exam"
                      className="ml-1 opacity-55 hover:opacity-100"
                      style={{ color: 'var(--rm-brand)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div
                  className="h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--rm-surface)' }}
                >
                  <div
                    className="rm-bar-fill h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: pct >= 100 ? 'var(--rm-pine)' : 'var(--rm-ochre)',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
