import { CheckCircle2, Loader2, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendAiChatApi, type AiChatAction } from '../api';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { Locale } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  appliedLabels?: string[];
}

interface AiAssistantModalProps {
  locale: Locale;
  tasks: { id: string; title: string; completed: boolean }[];
  alarms: { id: string; label: string; time: string; enabled: boolean }[];
  habits: { id: string; title: string }[];
  todayFocusMin: number;
  onExecuteActions: (actions: AiChatAction[]) => string[];
  onClose: () => void;
}

const SUGGESTIONS_BN = [
  'কাল সকাল ৬টায় ফজরের অ্যালার্ম দাও',
  'প্রতিদিন ৩০ মিনিট হাঁটার অভ্যাস যোগ করো',
  'আজ বিকালে বাজারে যাওয়ার কাজ দাও',
  'আজকে আমার কী কী কাজ বাকি আছে?',
];

const SUGGESTIONS_EN = [
  'Set a 6 AM Fajr alarm tomorrow',
  'Add a daily 30m walk habit',
  'Add a task to buy groceries this evening',
  'What tasks do I have left today?',
];

export function AiAssistantModal({
  locale,
  tasks,
  alarms,
  habits,
  todayFocusMin,
  onExecuteActions,
  onClose,
}: AiAssistantModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      text: pickText(
        locale,
        'হ্যালো! আমি RouteMe AI। আমাকে বাংলা বা ইংরেজিতে বলুন — কাজ, অ্যালার্ম, অভ্যাস, রুট স্টপ, স্টাডি মাইলস্টোন বা মাসিক লক্ষ্য আমি নিজেই অ্যাপে সেট করে দেব।',
        'Hi! I am RouteMe AI. Tell me naturally what to set up — tasks, alarms, habits, route stops, study milestones, or monthly goals — and I will configure them right inside your app.',
      ),
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const historyPayload = messages
        .filter((m) => m.id !== 'welcome')
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }));
      const res = await sendAiChatApi({
        message: clean,
        locale,
        todayKey: getLocalDateKey(),
        history: historyPayload,
        context: {
          tasks: tasks.slice(0, 15),
          alarms: alarms.slice(0, 12),
          habits: habits.slice(0, 12),
          focusMin: todayFocusMin,
        },
      });
      const appliedLabels =
        Array.isArray(res.actions) && res.actions.length > 0
          ? onExecuteActions(res.actions)
          : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          appliedLabels,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: pickText(
            locale,
            'দুঃখিত, এখন কানেক্ট করা যায়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।',
            'Sorry, could not reach RouteMe AI right now. Check your connection and try again.',
          ),
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const suggestions = locale === 'en' ? SUGGESTIONS_EN : SUGGESTIONS_BN;

  return (
    <div className="rm-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="rm-card rm-modal-in flex h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl shadow-2xl sm:h-[78vh] sm:rounded-2xl">
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-4 py-3.5"
          style={{ borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-paper)' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl text-[#FFFDF9]"
              style={{ backgroundColor: 'var(--rm-brand)' }}
            >
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold leading-tight">RouteMe AI</h2>
              <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                {pickText(locale, 'চ্যাট করেই সব সেট করুন', 'Chat to set up everything')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI assistant"
            className="rm-btn-secondary rm-press rounded-lg p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                  className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm"
                  style={
                    isUser
                      ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                      : {
                          backgroundColor: 'var(--rm-paper)',
                          border: '1px solid var(--rm-line)',
                          color: 'var(--rm-ink)',
                        }
                  }
                >
                  {msg.text}
                </div>

                {msg.appliedLabels && msg.appliedLabels.length > 0 && (
                  <div className="mt-1.5 flex max-w-[90%] flex-wrap gap-1.5">
                    {msg.appliedLabels.map((lbl, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: 'var(--rm-pine-soft)',
                          borderColor: 'color-mix(in srgb, var(--rm-pine) 32%, transparent)',
                          color: 'var(--rm-pine)',
                        }}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {lbl}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {busy && (
            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--rm-muted)' }}>
              <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: 'var(--rm-brand)' }} />
              <span>{pickText(locale, 'সেট করা হচ্ছে...', 'Thinking & setting up...')}</span>
            </div>
          )}

          {messages.length === 1 && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendMessage(s)}
                  className="rm-btn-secondary rm-press rounded-full px-3 py-1.5 text-[11px] font-medium"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t px-3 py-3"
          style={{ borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-paper)' }}
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={pickText(
              locale,
              'লিখুন বা কিবোর্ড মাইকে বলুন... (যেমন: সকাল ৬টায় অ্যালার্ম)',
              'Type anything... (e.g. Set a 6am alarm tomorrow)',
            )}
            className="rm-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
            autoFocus
          />
          <button
            type="submit"
            disabled={!input.trim() || busy}
            aria-label="Send"
            className="rm-btn-primary inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
