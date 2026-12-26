import { Download, Sparkles, X } from 'lucide-react';
import type { RemoteAppVersion } from '../api';
import { pickText } from '../i18n';
import type { Locale } from '../types';

interface UpdateBannerProps {
  locale: Locale;
  installedVersionName: string;
  latest: RemoteAppVersion;
  onDismiss: () => void;
}

export function UpdateBanner({
  locale,
  installedVersionName,
  latest,
  onDismiss,
}: UpdateBannerProps) {
  const note = locale === 'bn' ? latest.notes?.bn || latest.notes?.en : latest.notes?.en || latest.notes?.bn;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rm-enter flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between"
      style={{
        backgroundColor: 'var(--rm-brand-soft)',
        borderColor: 'color-mix(in srgb, var(--rm-brand) 38%, transparent)',
      }}
    >
      <div className="flex items-start gap-2.5">
        <div
          className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#FFFDF9]"
          style={{ backgroundColor: 'var(--rm-brand)' }}
        >
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold sm:text-sm" style={{ color: 'var(--rm-ink)' }}>
              {pickText(locale, 'নতুন আপডেট পাওয়া গেছে', 'New Update Available')}
            </p>
            <span
              className="font-mono-num rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: 'var(--rm-card)',
                color: 'var(--rm-brand)',
              }}
            >
              v{installedVersionName} → v{latest.versionName}
            </span>
          </div>
          {note && (
            <p className="text-xs leading-snug" style={{ color: 'var(--rm-muted)' }}>
              {note}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 pl-10 sm:pl-0">
        <a
          href={latest.downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rm-btn-primary rm-press inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
        >
          <Download className="h-3.5 w-3.5" />
          {pickText(locale, 'আপডেট ডাউনলোড', 'Download')}
        </a>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={pickText(locale, 'বন্ধ করুন', 'Dismiss')}
          className="rm-btn-secondary rm-press rounded-xl p-2"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
