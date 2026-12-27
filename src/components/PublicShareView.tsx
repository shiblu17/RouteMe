import { CheckSquare, Flame, Loader2, ShieldAlert, Timer, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchPublicShareApi, type ShareStats } from '../api';
import { BrandLogo } from './BrandLogo';

interface PublicShareViewProps {
  code: string;
}

export function PublicShareView({ code }: PublicShareViewProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    userName: string;
    stats: ShareStats;
    updatedAt: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublicShareApi(code)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Share link not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-center gap-2.5">
          <BrandLogo className="h-9 w-9" />
          <div>
            <h1 className="font-display text-lg font-bold">RouteMe</h1>
            <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              Read-Only Progress Card
            </p>
          </div>
        </div>

        {loading ? (
          <div className="rm-card flex items-center justify-center gap-2 rounded-2xl p-10 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" style={{ color: 'var(--rm-brand)' }} />
            <span>Loading progress card...</span>
          </div>
        ) : error || !data ? (
          <div className="rm-card space-y-2 rounded-2xl p-8 text-center">
            <ShieldAlert className="mx-auto h-7 w-7" style={{ color: 'var(--rm-brand)' }} />
            <p className="text-sm font-semibold">{error || 'Link not found or revoked.'}</p>
            <a
              href="/"
              className="rm-btn-primary mt-2 inline-flex rounded-xl px-4 py-2 text-xs font-bold"
            >
              Open RouteMe
            </a>
          </div>
        ) : (
          <div className="rm-card space-y-4 rounded-2xl p-5 sm:p-6">
            <div className="text-center">
              <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--rm-brand)' }}>
                Accountability Snapshot
              </p>
              <h2 className="font-display mt-1 text-2xl font-bold">{data.userName}</h2>
              <p className="font-mono-num text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                Updated: {data.stats.updatedDate}
              </p>
            </div>

            <div
              className="flex items-center justify-center gap-3 rounded-2xl p-5 text-[#FFFDF9]"
              style={{ backgroundColor: '#1C1917' }}
            >
              <Trophy className="h-7 w-7" style={{ color: '#E5B869' }} />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[#B9AFA2]">
                  Overall Score
                </p>
                <p className="font-mono-num text-3xl font-bold">{data.stats.weeklyScore}%</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}>
                <Flame className="mx-auto mb-1 h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
                <p className="font-mono-num text-base font-bold">{data.stats.bestStreak}d</p>
                <p className="text-[10px]" style={{ color: 'var(--rm-muted)' }}>Streak</p>
              </div>
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}>
                <Timer className="mx-auto mb-1 h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
                <p className="font-mono-num text-base font-bold">{data.stats.weeklyFocusMin}m</p>
                <p className="text-[10px]" style={{ color: 'var(--rm-muted)' }}>7d Focus</p>
              </div>
              <div className="rounded-xl border p-3" style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}>
                <CheckSquare className="mx-auto mb-1 h-4 w-4" style={{ color: 'var(--rm-pine)' }} />
                <p className="font-mono-num text-base font-bold">
                  {data.stats.tasksDone}/{data.stats.tasksTotal}
                </p>
                <p className="text-[10px]" style={{ color: 'var(--rm-muted)' }}>Tasks</p>
              </div>
            </div>

            <p className="text-center text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              Private notes, diary reflections, and alarms are never shared.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
