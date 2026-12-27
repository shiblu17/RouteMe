import { Check, CheckCircle2, Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { sendAiChatApi, type AiChatAction } from '../api';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import type { Locale } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  proposedActions?: AiChatAction[];
  proposalState?: 'pending' | 'approved' | 'rejected';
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
  'কাল সকাল থেকে পড়ার একটা রুটিন সাজিয়ে দাও',
  'কাল সকাল ৬টায় ফজরের অ্যালার্ম দাও',
  'ভালো ঘুমের জন্য ৩টা সহজ পরামর্শ দাও',
  'আজকে আমার কী কী কাজ বাকি আছে?',
];

const SUGGESTIONS_EN = [
  'Plan a productive morning study routine',
  'Set a 6 AM Fajr alarm tomorrow',
  'Give me 3 tips for better sleep',
  'What tasks do I have left today?',
];

function describeAction(action: AiChatAction, locale: Locale): { sector: string; detail: string } {
  switch (action.type) {
    case 'add_task':
      return {
        sector: pickText(locale, 'টাস্ক', 'Task'),
        detail: `${action.title}${action.timeBlock ? ` (${action.timeBlock})` : ''}`,
      };
    case 'complete_task':
      return {
        sector: pickText(locale, 'টাস্ক সম্পন্ন', 'Complete Task'),
        detail: action.titleMatch || action.id || '',
      };
    case 'delete_task':
      return {
        sector: pickText(locale, 'টাস্ক মুছুন', 'Delete Task'),
        detail: action.titleMatch || action.id || '',
      };
    case 'add_alarm':
      return {
        sector: pickText(locale, 'অ্যালার্ম', 'Alarm'),
        detail: `${action.label} • ${action.time}`,
      };
    case 'toggle_alarm':
      return {
        sector: pickText(locale, 'অ্যালার্ম টগল', 'Toggle Alarm'),
        detail: `${action.labelMatch || ''} → ${action.enabled ? 'ON' : 'OFF'}`,
      };
    case 'delete_alarm':
      return {
        sector: pickText(locale, 'অ্যালার্ম মুছুন', 'Delete Alarm'),
        detail: action.labelMatch || action.id || '',
      };
    case 'add_habit':
      return {
        sector: pickText(locale, 'অভ্যাস', 'Habit'),
        detail: action.title,
      };
    case 'complete_habit':
      return {
        sector: pickText(locale, 'অভ্যাস টিক', 'Check Habit'),
        detail: action.titleMatch || action.id || '',
      };
    case 'add_stop':
      return {
        sector: pickText(locale, 'রুট স্টপ', 'Route Stop'),
        detail: `${action.title} — ${action.location}`,
      };
    case 'add_milestone':
      return {
        sector: pickText(locale, 'স্টাডি', 'Study'),
        detail: `${action.subject}: ${action.chapter}`,
      };
    case 'add_goal':
      return {
        sector: pickText(locale, 'মাসিক লক্ষ্য', 'Monthly Goal'),
        detail: `${action.title} (${action.target ?? 1})`,
      };
    case 'switch_tab':
      return {
        sector: pickText(locale, 'ট্যাব খুলুন', 'Open Tab'),
        detail: action.tab,
      };
  }
}

export function AiAssistantModal({
  locale,
  tasks,
  alarms,
  habits,
  todayFocusMin,
  onExecuteActions,
  onClose,
}: AiAssistantModalProps) {
  const buildWelcome = (): ChatMessage => ({
    id: 'welcome',
    role: 'assistant',
    text: pickText(
      locale,
      'হ্যালো! আমি RouteMe AI। আমার সাথে বাংলায় যেকোনো বিষয় নিয়ে কথা বলতে পারেন — পড়াশোনা, ক্যারিয়ার, স্বাস্থ্য, নতুন আইডিয়া বা দৈনন্দিন পরিকল্পনা। আপনি কোনো প্ল্যান করতে চাইলে আমি **আপনার অনুমতি নিয়ে** অ্যাপের সঠিক সেক্টরে সেগুলো সেট করে দেবো!',
      'Hi! I am RouteMe AI. Chat with me freely about any topic — study, career, health, ideas, or daily planning. When we make a plan, I will ask your permission before setting it up inside your app!',
    ),
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [buildWelcome()]);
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
        .slice(-10)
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

      const proposed =
        Array.isArray(res.proposedActions) && res.proposedActions.length > 0
          ? res.proposedActions
          : Array.isArray(res.actions) && res.actions.length > 0
            ? res.actions
            : [];

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          proposedActions: proposed.length > 0 ? proposed : undefined,
          proposalState: proposed.length > 0 ? 'pending' : undefined,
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

  const handleApproveProposal = (msgId: string, actions: AiChatAction[]) => {
    const appliedLabels = onExecuteActions(actions);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, proposalState: 'approved', appliedLabels } : m,
      ),
    );
  };

  const handleRejectProposal = (msgId: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, proposalState: 'rejected' } : m)),
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const suggestions = locale === 'en' ? SUGGESTIONS_EN : SUGGESTIONS_BN;

  return (
    <div className="rm-backdrop-in fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="rm-card rm-modal-in flex h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl shadow-2xl sm:h-[80vh] sm:rounded-2xl">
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
                {pickText(locale, 'বাংলা চ্যাট ও স্মার্ট প্ল্যানার', 'Chat & permission-first planner')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMessages([buildWelcome()])}
              title={pickText(locale, 'নতুন চ্যাট শুরু করুন', 'New chat')}
              aria-label="New chat"
              className="rm-btn-secondary rm-press rounded-lg p-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close AI assistant"
              className="rm-btn-secondary rm-press rounded-lg p-1.5"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                <div
                  className="max-w-[88%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed sm:text-sm"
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

                {/* Permission-first Plan Confirmation Card */}
                {msg.proposedActions && msg.proposedActions.length > 0 && msg.proposalState === 'pending' && (
                  <div
                    className="mt-2 w-full max-w-[92%] space-y-2.5 rounded-2xl border p-3"
                    style={{
                      backgroundColor: 'var(--rm-ochre-soft)',
                      borderColor: 'color-mix(in srgb, var(--rm-ochre) 38%, transparent)',
                    }}
                  >
                    <p className="text-[11px] font-bold" style={{ color: 'var(--rm-ochre)' }}>
                      {pickText(
                        locale,
                        'এই কাজগুলো অ্যাপে সেট করার অনুমতি দেবেন?',
                        'Approve setting up these items in RouteMe?',
                      )}
                    </p>
                    <div className="space-y-1.5">
                      {msg.proposedActions.map((act, i) => {
                        const info = describeAction(act, locale);
                        return (
                          <div
                            key={i}
                            className="flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]"
                            style={{ backgroundColor: 'var(--rm-card)', borderColor: 'var(--rm-line)' }}
                          >
                            <span
                              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold text-[#FFFDF9]"
                              style={{ backgroundColor: 'var(--rm-brand)' }}
                            >
                              {info.sector}
                            </span>
                            <span className="min-w-0 truncate font-medium">{info.detail}</span>
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleApproveProposal(msg.id, msg.proposedActions!)}
                        className="rm-btn-primary rm-press inline-flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {pickText(locale, 'হ্যাঁ, সেট করুন', 'Approve & Apply')}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectProposal(msg.id)}
                        className="rm-btn-secondary rm-press rounded-xl px-3.5 py-2 text-xs font-semibold"
                      >
                        {pickText(locale, 'না, থাক', 'Skip')}
                      </button>
                    </div>
                  </div>
                )}

                {msg.proposalState === 'rejected' && (
                  <p className="mt-1 text-[11px] font-medium" style={{ color: 'var(--rm-muted)' }}>
                    {pickText(locale, 'বাতিল করা হয়েছে — অ্যাপে কিছু বদলানো হয়নি।', 'Skipped — no changes made.')}
                  </p>
                )}

                {msg.appliedLabels && msg.appliedLabels.length > 0 && (
                  <div className="mt-1.5 flex max-w-[92%] flex-wrap gap-1.5">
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
              <span>{pickText(locale, 'ভাবছি ও উত্তর তৈরি করছি...', 'Thinking...')}</span>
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
              'যেকোনো প্রশ্ন বা প্ল্যান লিখুন বাংলায়...',
              'Ask anything or describe your plan...',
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
