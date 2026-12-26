import { AlarmClock, BatteryCharging, Bell, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { pickText } from '../i18n';
import {
  getNativeAlarmPermissions,
  openNativeBatterySettings,
  requestNativeAlarmPermissions,
  type AlarmPermissionStatus,
} from '../nativeAlarm';
import type { Locale } from '../types';
import { BrandLogo } from './BrandLogo';

interface PermissionOnboardingProps {
  locale: Locale;
  onComplete: () => void;
}

export function PermissionOnboarding({ locale, onComplete }: PermissionOnboardingProps) {
  const [perms, setPerms] = useState<AlarmPermissionStatus>({
    notifications: false,
    exactAlarm: false,
  });

  const refresh = () => {
    getNativeAlarmPermissions().then(setPerms);
  };

  useEffect(() => {
    refresh();
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);

  const handleGrantCore = async () => {
    await requestNativeAlarmPermissions();
    refresh();
  };

  const allReady = perms.notifications && perms.exactAlarm;

  return (
    <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="rm-card rm-modal-in w-full max-w-md space-y-5 rounded-2xl p-6 shadow-2xl">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-12 w-12 shrink-0" />
          <div>
            <h2 className="font-display text-xl font-bold">
              {pickText(locale, 'RouteMe-তে স্বাগতম!', 'Welcome to RouteMe!')}
            </h2>
            <p className="text-xs" style={{ color: 'var(--rm-muted)' }}>
              {pickText(
                locale,
                'অ্যালার্ম ঠিক সময়ে বাজার জন্য নিচের অনুমতিগুলো দিন',
                'Allow these permissions so alarms ring reliably',
              )}
            </p>
          </div>
        </div>

        <div className="space-y-2.5">
          <div
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{
              backgroundColor: perms.notifications ? 'var(--rm-pine-soft)' : 'var(--rm-paper)',
              borderColor: perms.notifications
                ? 'color-mix(in srgb, var(--rm-pine) 35%, transparent)'
                : 'var(--rm-line)',
            }}
          >
            <div className="flex items-center gap-3">
              <Bell
                className="h-5 w-5 shrink-0"
                style={{ color: perms.notifications ? 'var(--rm-pine)' : 'var(--rm-brand)' }}
              />
              <div>
                <p className="text-xs font-bold">
                  {pickText(locale, 'নোটিফিকেশন অনুমতি', 'Notifications')}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                  {pickText(locale, 'অ্যালার্ম ও রিমাইন্ডার দেখাতে', 'Show alarm & reminders')}
                </p>
              </div>
            </div>
            {perms.notifications ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--rm-pine)' }} />
            ) : (
              <button
                type="button"
                onClick={handleGrantCore}
                className="rm-press rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#FFFDF9]"
                style={{ backgroundColor: 'var(--rm-brand)' }}
              >
                {pickText(locale, 'দিন', 'Allow')}
              </button>
            )}
          </div>

          <div
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{
              backgroundColor: perms.exactAlarm ? 'var(--rm-pine-soft)' : 'var(--rm-paper)',
              borderColor: perms.exactAlarm
                ? 'color-mix(in srgb, var(--rm-pine) 35%, transparent)'
                : 'var(--rm-line)',
            }}
          >
            <div className="flex items-center gap-3">
              <AlarmClock
                className="h-5 w-5 shrink-0"
                style={{ color: perms.exactAlarm ? 'var(--rm-pine)' : 'var(--rm-brand)' }}
              />
              <div>
                <p className="text-xs font-bold">
                  {pickText(locale, 'Exact Alarm অনুমতি', 'Exact Alarms')}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                  {pickText(
                    locale,
                    'ফোন লক থাকলেও ঠিক সময়ে বাজতে',
                    'Ring on time even when locked',
                  )}
                </p>
              </div>
            </div>
            {perms.exactAlarm ? (
              <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: 'var(--rm-pine)' }} />
            ) : (
              <button
                type="button"
                onClick={handleGrantCore}
                className="rm-press rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[#FFFDF9]"
                style={{ backgroundColor: 'var(--rm-brand)' }}
              >
                {pickText(locale, 'দিন', 'Allow')}
              </button>
            )}
          </div>

          <div
            className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
            style={{
              backgroundColor: 'var(--rm-paper)',
              borderColor: 'var(--rm-line)',
            }}
          >
            <div className="flex items-center gap-3">
              <BatteryCharging className="h-5 w-5 shrink-0" style={{ color: 'var(--rm-ochre)' }} />
              <div>
                <p className="text-xs font-bold">
                  {pickText(locale, 'ব্যাটারি অপ্টিমাইজেশন (ঐচ্ছিক)', 'Battery Saver (optional)')}
                </p>
                <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                  {pickText(
                    locale,
                    'ব্যাকগ্রাউন্ডে অ্যালার্ম চালু রাখতে',
                    'Prevent system from killing alarms',
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openNativeBatterySettings}
              className="rm-btn-secondary rm-press rounded-lg px-2.5 py-1 text-[11px] font-semibold"
            >
              {pickText(locale, 'সেটিংস', 'Open')}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onComplete}
            className="rm-press px-2 py-2 text-xs font-semibold"
            style={{ color: 'var(--rm-muted)' }}
          >
            {pickText(locale, 'পরে করবো', 'Later')}
          </button>
          <button
            type="button"
            onClick={allReady ? onComplete : handleGrantCore}
            className="rm-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-bold"
          >
            <ShieldCheck className="h-4 w-4" />
            {allReady
              ? pickText(locale, 'শুরু করুন', 'Get Started')
              : pickText(locale, 'সব অনুমতি দিন', 'Grant Permissions')}
          </button>
        </div>
      </div>
    </div>
  );
}
