import {
  Check,
  Copy,
  Flame,
  Link2,
  LogOut,
  Plus,
  RefreshCw,
  Share2,
  Timer,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  createStudyGroupApi,
  getMyShareLinkApi,
  getStudyGroupsApi,
  joinStudyGroupApi,
  leaveStudyGroupApi,
  publishShareLinkApi,
  revokeShareLinkApi,
  syncStudyGroupsApi,
  type ShareStats,
  type StudyGroup,
} from '../api';
import { pickText } from '../i18n';
import type { Locale } from '../types';

interface AccountabilityCardProps {
  authToken: string | null;
  locale: Locale;
  stats: ShareStats;
}

export function AccountabilityCard({ authToken, locale, stats }: AccountabilityCardProps) {
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareBusy, setShareBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [groups, setGroups] = useState<StudyGroup[]>([]);
  const [groupName, setGroupName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [groupBusy, setGroupBusy] = useState(false);
  const [groupMsg, setGroupMsg] = useState('');

  const loadSocial = useCallback(async () => {
    if (!authToken) return;
    try {
      const [shareRes, groupsRes] = await Promise.all([
        getMyShareLinkApi(authToken),
        getStudyGroupsApi(authToken),
      ]);
      setShareUrl(shareRes.active ? shareRes.shareUrl || null : null);
      setGroups(groupsRes.groups || []);
    } catch {
      // Fail silently offline
    }
  }, [authToken]);

  useEffect(() => {
    loadSocial();
  }, [loadSocial]);

  const copyText = (text: string, key: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  if (!authToken) return null;

  return (
    <div className="space-y-4">
      {/* Shareable Accountability Link */}
      <div className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Share2 className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
            <h3 className="font-display text-sm font-bold">
              {pickText(locale, 'শেয়ারযোগ্য প্রোগ্রেস লিংক', 'Shareable Accountability Link')}
            </h3>
          </div>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--rm-muted)' }}>
          {pickText(
            locale,
            'বন্ধু বা মেন্টরের সাথে শুধু আপনার স্কোর, স্ট্রিক ও ফোকাস মিনিট শেয়ার করুন। ডায়েরি, নোট ও অ্যালার্ম সম্পূর্ণ গোপন থাকবে।',
            'Share a read-only link showing only your score, streak, and focus minutes. Notes & alarms stay private.',
          )}
        </p>

        {shareUrl ? (
          <div className="space-y-2">
            <div
              className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs"
              style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
            >
              <Link2 className="h-3.5 w-3.5 shrink-0" style={{ color: 'var(--rm-pine)' }} />
              <span className="min-w-0 flex-1 truncate font-mono-num">{shareUrl}</span>
              <button
                type="button"
                onClick={() => copyText(shareUrl, 'share')}
                className="rm-btn-secondary inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold"
              >
                {copiedKey === 'share' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedKey === 'share' ? pickText(locale, 'কপি হয়েছে', 'Copied') : pickText(locale, 'কপি', 'Copy')}
              </button>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={shareBusy}
                onClick={async () => {
                  setShareBusy(true);
                  try {
                    const res = await publishShareLinkApi(authToken, stats);
                    setShareUrl(res.shareUrl);
                  } finally {
                    setShareBusy(false);
                  }
                }}
                className="rm-btn-secondary rm-press inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${shareBusy ? 'animate-spin' : ''}`} />
                {pickText(locale, 'স্ট্যাটাস আপডেট', 'Refresh Snapshot')}
              </button>
              <button
                type="button"
                disabled={shareBusy}
                onClick={async () => {
                  setShareBusy(true);
                  try {
                    await revokeShareLinkApi(authToken);
                    setShareUrl(null);
                  } finally {
                    setShareBusy(false);
                  }
                }}
                className="rm-press inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--rm-brand-soft)',
                  borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
                  color: 'var(--rm-brand)',
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {pickText(locale, 'লিংক বন্ধ', 'Revoke')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={shareBusy}
            onClick={async () => {
              setShareBusy(true);
              try {
                const res = await publishShareLinkApi(authToken, stats);
                setShareUrl(res.shareUrl);
              } finally {
                setShareBusy(false);
              }
            }}
            className="rm-btn-primary inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold"
          >
            <Share2 className="h-3.5 w-3.5" />
            {pickText(locale, 'শেয়ার লিংক তৈরি করুন', 'Create Share Link')}
          </button>
        )}
      </div>

      {/* Study Groups & Weekly Focus Leaderboard */}
      <div className="rm-card space-y-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4" style={{ color: 'var(--rm-pine)' }} />
            <h3 className="font-display text-sm font-bold">
              {pickText(locale, 'স্টাডি গ্রুপ ও লিডারবোর্ড', 'Study Groups & Leaderboard')}
            </h3>
          </div>
          {groups.length > 0 && (
            <button
              type="button"
              disabled={groupBusy}
              onClick={async () => {
                setGroupBusy(true);
                try {
                  await syncStudyGroupsApi(authToken, {
                    weeklyFocusMin: stats.weeklyFocusMin,
                    bestStreak: stats.bestStreak,
                    weeklyScore: stats.weeklyScore,
                  });
                  await loadSocial();
                } finally {
                  setGroupBusy(false);
                }
              }}
              className="rm-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
            >
              <RefreshCw className={`h-3 w-3 ${groupBusy ? 'animate-spin' : ''}`} />
              {pickText(locale, 'র‍্যাংক সিঙ্ক', 'Sync Stats')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!groupName.trim()) return;
              setGroupBusy(true);
              setGroupMsg('');
              try {
                const res = await createStudyGroupApi(authToken, {
                  name: groupName.trim(),
                  weeklyFocusMin: stats.weeklyFocusMin,
                  bestStreak: stats.bestStreak,
                  weeklyScore: stats.weeklyScore,
                });
                setGroupName('');
                setGroupMsg(
                  pickText(
                    locale,
                    `গ্রুপ তৈরি হয়েছে! কোড: ${res.code}`,
                    `Group created! Code: ${res.code}`,
                  ),
                );
                await loadSocial();
              } catch (err) {
                setGroupMsg(err instanceof Error ? err.message : 'Failed to create group.');
              } finally {
                setGroupBusy(false);
              }
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={pickText(locale, 'নতুন গ্রুপের নাম', 'New group name')}
              className="rm-input min-w-0 flex-1 rounded-xl px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              disabled={!groupName.trim() || groupBusy}
              className="rm-btn-primary inline-flex shrink-0 items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
            >
              <Plus className="h-3.5 w-3.5" />
              {pickText(locale, 'তৈরি', 'Create')}
            </button>
          </form>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!joinCode.trim()) return;
              setGroupBusy(true);
              setGroupMsg('');
              try {
                await joinStudyGroupApi(authToken, {
                  code: joinCode.trim().toUpperCase(),
                  weeklyFocusMin: stats.weeklyFocusMin,
                  bestStreak: stats.bestStreak,
                  weeklyScore: stats.weeklyScore,
                });
                setJoinCode('');
                setGroupMsg(pickText(locale, 'গ্রুপে যোগ দেওয়া হয়েছে!', 'Joined study group!'));
                await loadSocial();
              } catch (err) {
                setGroupMsg(err instanceof Error ? err.message : 'Group not found.');
              } finally {
                setGroupBusy(false);
              }
            }}
            className="flex gap-1.5"
          >
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder={pickText(locale, 'ইনভাইট কোড (৬ অক্ষর)', 'Invite code (6 chars)')}
              className="rm-input font-mono-num min-w-0 flex-1 rounded-xl px-3 py-1.5 text-xs uppercase"
            />
            <button
              type="submit"
              disabled={!joinCode.trim() || groupBusy}
              className="rm-btn-secondary inline-flex shrink-0 items-center rounded-xl px-3 py-1.5 text-xs font-bold disabled:opacity-45"
            >
              {pickText(locale, 'যোগ দিন', 'Join')}
            </button>
          </form>
        </div>

        {groupMsg && (
          <p className="text-[11px] font-semibold" style={{ color: 'var(--rm-pine)' }}>
            {groupMsg}
          </p>
        )}

        {groups.length > 0 && (
          <div className="space-y-3 pt-1">
            {groups.map((g) => (
              <div
                key={g.code}
                className="space-y-2 rounded-xl border p-3"
                style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold">{g.name}</span>
                    <button
                      type="button"
                      onClick={() => copyText(g.code, g.code)}
                      className="font-mono-num inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold"
                      style={{ borderColor: 'var(--rm-line)', color: 'var(--rm-ochre)' }}
                    >
                      {copiedKey === g.code ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                      {g.code}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await leaveStudyGroupApi(authToken, g.code);
                      await loadSocial();
                    }}
                    title={pickText(locale, 'গ্রুপ ছাড়ুন', 'Leave group')}
                    className="opacity-55 hover:opacity-100"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  {g.members.map((m, idx) => (
                    <div
                      key={m.userId}
                      className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs"
                      style={{
                        backgroundColor: m.isMe ? 'var(--rm-pine-soft)' : 'var(--rm-card)',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold" style={{ backgroundColor: idx === 0 ? 'var(--rm-ochre-soft)' : 'var(--rm-surface)', color: idx === 0 ? 'var(--rm-ochre)' : 'var(--rm-muted)' }}>
                          {idx === 0 ? <Trophy className="h-3 w-3" /> : idx + 1}
                        </span>
                        <span className="font-semibold">
                          {m.userName} {m.isMe ? pickText(locale, '(আমি)', '(You)') : ''}
                        </span>
                      </div>
                      <div className="font-mono-num flex items-center gap-2.5 text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                        <span className="inline-flex items-center gap-0.5">
                          <Timer className="h-3 w-3" style={{ color: 'var(--rm-brand)' }} />
                          {m.weeklyFocusMin}m
                        </span>
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="h-3 w-3" style={{ color: 'var(--rm-ochre)' }} />
                          {m.bestStreak}d
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
