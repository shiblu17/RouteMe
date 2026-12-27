import {
  Check,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { sendAiChatApi, type AiAttachment, type AiChatAction } from '../api';
import { pickText } from '../i18n';
import { getLocalDateKey } from '../storage';
import { getLocalHourMinute, getTzOffsetMinutes } from '../timeUtils';
import type { Locale } from '../types';

const CHAT_HISTORY_KEY = 'routeme.ai.history.v1';
const MAX_SAVED_MESSAGES = 40;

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
  selectedDate: string;
  tasks: { id: string; title: string; completed: boolean }[];
  alarms: { id: string; label: string; time: string; enabled: boolean }[];
  habits: { id: string; title: string }[];
  todayFocusMin: number;
  onExecuteActions: (actions: AiChatAction[]) => string[];
  onClose: () => void;
}

const SUGGESTIONS_BN = [
  'সকাল থেকে রাতের একটি পড়ার রুটিন সাজিয়ে দাও',
  'কাল সকাল ৬টায় ফজরের অ্যালার্ম দাও',
  'পরীক্ষার ৭ দিনের একটি প্রস্তুতি প্ল্যান বানাও',
  'আজকে আমার কী কী কাজ বাকি আছে?',
];

const SUGGESTIONS_EN = [
  'Build a balanced morning-to-night study routine',
  'Set a 6 AM Fajr alarm tomorrow',
  'Create a 7-day exam prep plan',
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

function loadSavedHistory(fallbackWelcome: ChatMessage): ChatMessage[] {
  try {
    const raw = localStorage.getItem(CHAT_HISTORY_KEY);
    if (!raw) return [fallbackWelcome];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(-MAX_SAVED_MESSAGES);
    }
  } catch {
    // Ignore corrupted history
  }
  return [fallbackWelcome];
}

export function AiAssistantModal({
  locale,
  selectedDate,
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
      'হ্যালো! আমি RouteMe AI। বাংলায় যেকোনো বিষয় নিয়ে আলাপ করতে পারেন, বিশেষ করে **দৈনন্দিন রুটিন ও পড়ার প্ল্যান** সাজিয়ে দিতে আমি দারুণ দক্ষ! যেকোনো প্ল্যান আমি **আপনার অনুমতি নিয়ে** (চাইলে আইটেম বাদ দিয়েও) অ্যাপের সঠিক সেক্টরে সেট করে দেবো।',
      'Hi! I am RouteMe AI. Chat with me about anything — especially **daily routines & study plans**. I will always ask your permission (and let you pick which items to keep) before setting up your app!',
    ),
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadSavedHistory(buildWelcome()));
  const [excludedMap, setExcludedMap] = useState<Record<string, Record<number, boolean>>>({});
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<AiAttachment | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setFileError(null);
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (isPdf) {
      if (file.size > 2 * 1024 * 1024) {
        setFileError(
          pickText(
            locale,
            'PDF ফাইল ২ MB-এর কম হতে হবে। বড় হলে পেজটির স্ক্রিনশট/ছবি দিন।',
            'PDF must be under 2 MB. For larger files, upload a screenshot/photo instead.',
          ),
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] || '' : '';
        if (!base64) {
          setFileError(
            pickText(locale, 'PDF ফাইলটি পড়া যায়নি।', 'Could not read the PDF file.'),
          );
          return;
        }
        setAttachment({
          kind: 'pdf',
          name: file.name,
          mimeType: 'application/pdf',
          data: base64,
        });
      };
      reader.onerror = () => {
        setFileError(
          pickText(locale, 'PDF ফাইলটি পড়া যায়নি।', 'Could not read the PDF file.'),
        );
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new window.Image();
        img.onload = () => {
          const maxDim = 1024;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          const base64 = dataUrl.split(',')[1] || '';
          setAttachment({ kind: 'image', name: file.name, mimeType: 'image/jpeg', data: base64 });
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const txt = String(reader.result || '').slice(0, 4000);
        if (txt.trim()) {
          setAttachment({ kind: 'text', name: file.name, data: txt });
        }
      };
      reader.readAsText(file);
    }
  };

  // Persist last 40 messages locally (0 server storage cost)
  useEffect(() => {
    try {
      const trimmed = messages.slice(-MAX_SAVED_MESSAGES);
      localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(trimmed));
    } catch {
      // Ignore storage quota errors
    }
  }, [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if ((!clean && !attachment) || busy) return;

    const currentAttachment = attachment;
    const displayText =
      clean ||
      (currentAttachment
        ? pickText(locale, `রুটিন ফাইল: ${currentAttachment.name}`, `Routine file: ${currentAttachment.name}`)
        : '');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: currentAttachment ? `${displayText}${clean ? ` [${currentAttachment.name}]` : ''}` : displayText,
    };
    setMessages((prev) => [...prev, userMsg].slice(-MAX_SAVED_MESSAGES));
    setInput('');
    setAttachment(null);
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
        selectedDate,
        currentTime: getLocalHourMinute(),
        tzOffsetMinutes: getTzOffsetMinutes(),
        history: historyPayload,
        attachment: currentAttachment || undefined,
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

      setMessages((prev) =>
        [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant' as const,
            text: res.reply,
            proposedActions: proposed.length > 0 ? proposed : undefined,
            proposalState: proposed.length > 0 ? ('pending' as const) : undefined,
          },
        ].slice(-MAX_SAVED_MESSAGES),
      );
    } catch {
      setMessages((prev) =>
        [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant' as const,
            text: pickText(
              locale,
              'দুঃখিত, এখন কানেক্ট করা যায়নি। ইন্টারনেট চেক করে আবার চেষ্টা করুন।',
              'Sorry, could not reach RouteMe AI right now. Check your connection and try again.',
            ),
          },
        ].slice(-MAX_SAVED_MESSAGES),
      );
    } finally {
      setBusy(false);
    }
  };

  const toggleProposalItem = (msgId: string, idx: number) => {
    setExcludedMap((prev) => {
      const msgExcluded = { ...(prev[msgId] || {}) };
      msgExcluded[idx] = !msgExcluded[idx];
      return { ...prev, [msgId]: msgExcluded };
    });
  };

  const handleApproveProposal = (msgId: string, actions: AiChatAction[]) => {
    const msgExcluded = excludedMap[msgId] || {};
    const selected = actions.filter((_, idx) => !msgExcluded[idx]);
    if (selected.length === 0) {
      handleRejectProposal(msgId);
      return;
    }
    const appliedLabels = onExecuteActions(selected);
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

  const handleClearChat = () => {
    const fresh = [buildWelcome()];
    setMessages(fresh);
    setExcludedMap({});
    try {
      localStorage.removeItem(CHAT_HISTORY_KEY);
    } catch {
      // Ignore
    }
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
                {pickText(locale, 'রুটিন ও প্ল্যান কো-পাইলট (অটো সেভ)', 'Routine & plan co-pilot')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleClearChat}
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
            const msgExcluded = excludedMap[msg.id] || {};
            const selectedCount = msg.proposedActions
              ? msg.proposedActions.filter((_, i) => !msgExcluded[i]).length
              : 0;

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

                {/* Permission-first Plan Confirmation Card with Selectable Checkboxes */}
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
                        'যেগুলো সেট করতে চান টিক দিয়ে অনুমোদন করুন:',
                        'Uncheck anything to skip, then approve:',
                      )}
                    </p>
                    <div className="space-y-1.5">
                      {msg.proposedActions.map((act, i) => {
                        const info = describeAction(act, locale);
                        const checked = !msgExcluded[i];
                        return (
                          <label
                            key={i}
                            className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] transition-opacity ${
                              checked ? '' : 'opacity-50'
                            }`}
                            style={{ backgroundColor: 'var(--rm-card)', borderColor: 'var(--rm-line)' }}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleProposalItem(msg.id, i)}
                              className="h-3.5 w-3.5 shrink-0 rounded accent-[#C84B31]"
                            />
                            <span
                              className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold text-[#FFFDF9]"
                              style={{ backgroundColor: 'var(--rm-brand)' }}
                            >
                              {info.sector}
                            </span>
                            <span className="min-w-0 truncate font-medium">{info.detail}</span>
                          </label>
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
                        {selectedCount > 0
                          ? pickText(
                              locale,
                              `হ্যাঁ, ${selectedCount}টি সেট করুন`,
                              `Apply ${selectedCount} item(s)`,
                            )
                          : pickText(locale, 'বাতিল করুন', 'Skip All')}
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
              <span>{pickText(locale, 'প্ল্যান ও উত্তর তৈরি হচ্ছে...', 'Planning & thinking...')}</span>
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

        {/* File validation warning */}
        {fileError && (
          <div
            className="flex items-center justify-between gap-2 border-t px-3 py-2 text-xs font-medium"
            style={{
              borderColor: 'var(--rm-line)',
              backgroundColor: 'color-mix(in srgb, var(--rm-brand) 12%, var(--rm-paper))',
              color: 'var(--rm-brand)',
            }}
          >
            <span>{fileError}</span>
            <button
              type="button"
              onClick={() => setFileError(null)}
              aria-label="Dismiss file warning"
              className="rounded p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Attachment preview chip */}
        {attachment && (
          <div
            className="flex items-center justify-between gap-2 border-t px-3 py-2 text-xs"
            style={{ borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-ochre-soft)' }}
          >
            <div className="flex min-w-0 items-center gap-1.5 font-semibold" style={{ color: 'var(--rm-ochre)' }}>
              {attachment.kind === 'image' ? (
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <FileText className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">{attachment.name}</span>
              {attachment.kind === 'pdf' && (
                <span
                  className="shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase text-[#FFFDF9]"
                  style={{ backgroundColor: 'var(--rm-brand)' }}
                >
                  PDF
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setAttachment(null)}
              aria-label="Remove attachment"
              className="rounded p-0.5 opacity-75 hover:opacity-100"
              style={{ color: 'var(--rm-brand)' }}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Input */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2 border-t px-3 py-3"
          style={{ borderColor: 'var(--rm-line)', backgroundColor: 'var(--rm-paper)' }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*,application/pdf,.pdf,.txt,.csv,.md,.json"
            onChange={handleFileSelect}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            title={pickText(
              locale,
              'রুটিনের PDF (২ MB-এর নিচে), ছবি বা ফাইল যুক্ত করুন',
              'Attach routine PDF (under 2 MB), image, or text file',
            )}
            aria-label="Attach routine file"
            className="rm-btn-secondary rm-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl disabled:opacity-45"
          >
            <Paperclip className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={pickText(
              locale,
              'PDF/ছবি/রুটিন দিন বা প্রশ্ন লিখুন...',
              'Attach a PDF, image, or ask anything...',
            )}
            className="rm-input flex-1 rounded-xl px-3.5 py-2.5 text-sm"
            autoFocus
          />
          <button
            type="submit"
            disabled={(!input.trim() && !attachment) || busy}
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
