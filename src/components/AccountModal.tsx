import {
  Bell,
  Clock,
  Cloud,
  CloudOff,
  Download,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import type { RemoteAppVersion } from '../api';
import { pickText } from '../i18n';
import { isNativeAlarmSupported } from '../nativeAlarm';
import type { AuthUser, ClockFormat, Locale } from '../types';
import { hashPin } from './AppLockGate';

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

interface AccountModalProps {
  user: AuthUser | null;
  locale: Locale;
  clockFormat: ClockFormat;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onSignup: (name: string, email: string, password: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onChangeClockFormat: (format: ClockFormat) => void;
  onOpenPermissions: () => void;
  installedVersionName: string;
  availableUpdate: RemoteAppVersion | null;
  checkingUpdate: boolean;
  onCheckUpdate: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  hasPinLock: boolean;
  onSetPinHash: (hash: string | null) => void;
  nightlyReminder: boolean;
  onToggleNightlyReminder: (enabled: boolean) => void;
}

export function AccountModal({
  user,
  locale,
  clockFormat,
  syncStatus,
  lastSyncedAt,
  onClose,
  onLogin,
  onSignup,
  onLogout,
  onSyncNow,
  onChangeClockFormat,
  onOpenPermissions,
  installedVersionName,
  availableUpdate,
  checkingUpdate,
  onCheckUpdate,
  onExportBackup,
  onImportBackup,
  hasPinLock,
  onSetPinHash,
  nightlyReminder,
  onToggleNightlyReminder,
}: AccountModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [showPinInput, setShowPinInput] = useState(false);
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      if (mode === 'signup') {
        await onSignup(name.trim(), email.trim(), password);
      } else {
        await onLogin(email.trim(), password);
      }
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rm-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="rm-card rm-modal-in w-full max-w-md space-y-4 rounded-2xl p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4" style={{ color: 'var(--rm-brand)' }} />
            <h2 className="font-display text-lg font-bold">
              {user
                ? pickText(locale, 'আমার অ্যাকাউন্ট', 'My Account')
                : pickText(locale, 'অ্যাকাউন্ট ও সিঙ্ক', 'Account & Sync')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rm-btn-secondary rm-press rounded-lg p-1.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {user ? (
          <div className="space-y-3">
            <div
              className="flex items-center gap-3 rounded-xl border p-3.5"
              style={{
                backgroundColor: 'var(--rm-paper)',
                borderColor: 'var(--rm-line)',
              }}
            >
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold text-[#FFFDF9]"
                style={{ backgroundColor: 'var(--rm-brand)' }}
              >
                {user.name.slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{user.name}</p>
                <p className="truncate text-xs" style={{ color: 'var(--rm-muted)' }}>
                  {user.email}
                </p>
              </div>
            </div>

            <div
              className="flex items-center justify-between gap-2 rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: syncStatus === 'error' ? 'var(--rm-brand-soft)' : 'var(--rm-pine-soft)',
                borderColor:
                  syncStatus === 'error'
                    ? 'color-mix(in srgb, var(--rm-brand) 30%, transparent)'
                    : 'color-mix(in srgb, var(--rm-pine) 30%, transparent)',
                color: syncStatus === 'error' ? 'var(--rm-brand)' : 'var(--rm-pine)',
              }}
            >
              <div className="flex items-center gap-2 font-semibold">
                {syncStatus === 'error' ? (
                  <CloudOff className="h-4 w-4" />
                ) : (
                  <Cloud className="h-4 w-4" />
                )}
                <span>
                  {syncStatus === 'syncing'
                    ? pickText(locale, 'সিঙ্ক হচ্ছে...', 'Syncing...')
                    : syncStatus === 'error'
                      ? pickText(locale, 'সিঙ্ক ব্যর্থ (অফলাইন)', 'Sync failed (offline)')
                      : pickText(locale, 'ক্লাউডে সিঙ্ক আছে', 'Synced to cloud')}
                </span>
              </div>
              <button
                type="button"
                onClick={onSyncNow}
                disabled={syncStatus === 'syncing'}
                className="rm-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold"
                style={{ backgroundColor: 'rgba(0,0,0,0.08)' }}
              >
                <RefreshCw className={`h-3 w-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
                {pickText(locale, 'সিঙ্ক', 'Sync')}
              </button>
            </div>
            {lastSyncedAt && (
              <p className="text-center text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                {pickText(locale, 'সর্বশেষ সিঙ্ক:', 'Last synced:')}{' '}
                {new Date(lastSyncedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div
              className="grid grid-cols-2 gap-1 rounded-xl p-1"
              style={{ backgroundColor: 'var(--rm-surface)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className="rounded-lg py-1.5 text-xs font-semibold transition"
                style={
                  mode === 'login'
                    ? { backgroundColor: 'var(--rm-card)', color: 'var(--rm-ink)' }
                    : { color: 'var(--rm-muted)' }
                }
              >
                {pickText(locale, 'লগইন', 'Log In')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                }}
                className="rounded-lg py-1.5 text-xs font-semibold transition"
                style={
                  mode === 'signup'
                    ? { backgroundColor: 'var(--rm-card)', color: 'var(--rm-ink)' }
                    : { color: 'var(--rm-muted)' }
                }
              >
                {pickText(locale, 'নতুন অ্যাকাউন্ট', 'Sign Up')}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-2.5">
              {mode === 'signup' && (
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={pickText(locale, 'আপনার নাম', 'Your name')}
                  className="rm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              )}
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={pickText(locale, 'ইমেইল ঠিকানা', 'Email address')}
                className="rm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={pickText(locale, 'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 chars)')}
                className="rm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {errorMsg && (
                <p className="text-xs font-semibold" style={{ color: 'var(--rm-brand)' }}>
                  {errorMsg}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="rm-btn-primary w-full rounded-xl py-2.5 text-sm font-bold disabled:opacity-50"
              >
                {busy
                  ? pickText(locale, 'অপেক্ষা করুন...', 'Please wait...')
                  : mode === 'signup'
                    ? pickText(locale, 'অ্যাকাউন্ট তৈরি করুন', 'Create Account')
                    : pickText(locale, 'লগইন করুন', 'Log In')}
              </button>
            </form>

            <p className="text-center text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              {pickText(
                locale,
                'লগইন করলে Android অ্যাপ ও ওয়েবসাইটে আপনার সব ডেটা একসাথে সিঙ্ক থাকবে।',
                'Sign in to sync your tasks, habits, alarms & progress across phone and web.',
              )}
            </p>
          </div>
        )}

        {/* Preferences section */}
        <div
          className="space-y-2.5 border-t pt-3.5"
          style={{ borderColor: 'var(--rm-line)' }}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold">
              <Clock className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
              {pickText(locale, 'ঘড়ির ফরম্যাট', 'Clock Format')}
            </span>
            <div
              className="flex gap-1 rounded-lg p-0.5"
              style={{ backgroundColor: 'var(--rm-surface)' }}
            >
              {(['12h', '24h'] as ClockFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onChangeClockFormat(fmt)}
                  className="font-mono-num rounded-md px-2.5 py-1 text-[11px] font-bold transition"
                  style={
                    clockFormat === fmt
                      ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                      : { color: 'var(--rm-muted)' }
                  }
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {isNativeAlarmSupported() && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPermissions();
              }}
              className="rm-btn-secondary rm-press flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
            >
              <ShieldCheck className="h-3.5 w-3.5" style={{ color: 'var(--rm-pine)' }} />
              {pickText(locale, 'অ্যালার্ম পারমিশন চেক করুন', 'Check Alarm Permissions')}
            </button>
          )}

          <div
            className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
            style={{
              backgroundColor: 'var(--rm-paper)',
              borderColor: 'var(--rm-line)',
            }}
          >
            <div className="min-w-0">
              <p className="font-semibold">
                {pickText(locale, 'অ্যাপ ভার্সন', 'App Version')}{' '}
                <span className="font-mono-num" style={{ color: 'var(--rm-brand)' }}>
                  v{installedVersionName}
                </span>
              </p>
              <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                {availableUpdate
                  ? pickText(
                      locale,
                      `নতুন নেটিভ APK v${availableUpdate.versionName} পাওয়া গেছে`,
                      `New APK v${availableUpdate.versionName} available`,
                    )
                  : pickText(
                      locale,
                      'দিনে একবার অটো সিঙ্ক ও OTA আপডেট হয়',
                      'Auto-syncs OTA updates once daily',
                    )}
              </p>
            </div>
            {availableUpdate ? (
              <a
                href={availableUpdate.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rm-btn-primary rm-press inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold"
              >
                <Download className="h-3 w-3" />
                {pickText(locale, 'APK নিন', 'Get APK')}
              </a>
            ) : (
              <button
                type="button"
                onClick={onCheckUpdate}
                disabled={checkingUpdate}
                className="rm-btn-secondary rm-press inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${checkingUpdate ? 'animate-spin' : ''}`} />
                {checkingUpdate
                  ? pickText(locale, 'সিঙ্ক হচ্ছে', 'Syncing')
                  : pickText(locale, 'আপডেট সিঙ্ক', 'Sync Update')}
              </button>
            )}
          </div>

          {user && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}>
                <span className="flex items-center gap-1.5 font-semibold">
                  <Lock className="h-3.5 w-3.5" style={{ color: 'var(--rm-brand)' }} />
                  {pickText(locale, 'অ্যাপ PIN লক', 'App PIN Lock')}
                </span>
                {hasPinLock ? (
                  <button
                    type="button"
                    onClick={() => onSetPinHash(null)}
                    className="rounded-lg px-2.5 py-1 text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--rm-brand-soft)', color: 'var(--rm-brand)' }}
                  >
                    {pickText(locale, 'লক বন্ধ করুন', 'Remove PIN')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPinInput((v) => !v)}
                    className="rm-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                  >
                    {pickText(locale, 'PIN সেট করুন', 'Set 4-Digit PIN')}
                  </button>
                )}
              </div>

              {showPinInput && !hasPinLock && (
                <div className="flex items-center gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder={pickText(locale, '৪ সংখ্যার PIN', '4-digit PIN')}
                    className="rm-input font-mono-num flex-1 rounded-lg px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    disabled={pinDraft.length !== 4}
                    onClick={async () => {
                      const hashed = await hashPin(pinDraft);
                      onSetPinHash(hashed);
                      setPinDraft('');
                      setShowPinInput(false);
                    }}
                    className="rm-btn-primary rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-45"
                  >
                    {pickText(locale, 'সেভ', 'Save')}
                  </button>
                </div>
              )}

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs" style={{ backgroundColor: 'var(--rm-paper)', borderColor: 'var(--rm-line)' }}>
                <span className="flex items-center gap-1.5 font-semibold">
                  <Bell className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
                  {pickText(locale, 'রাত ১০টা ডায়েরি রিমাইন্ডার', '10 PM Reflection Reminder')}
                </span>
                <input
                  type="checkbox"
                  checked={nightlyReminder}
                  onChange={(e) => onToggleNightlyReminder(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#C84B31]"
                />
              </label>
            </div>
          )}

          {user && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onExportBackup}
                className="rm-btn-secondary rm-press inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" style={{ color: 'var(--rm-pine)' }} />
                {pickText(locale, 'ব্যাকআপ সেভ', 'Export JSON')}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rm-btn-secondary rm-press inline-flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold"
              >
                <Upload className="h-3.5 w-3.5" style={{ color: 'var(--rm-ochre)' }} />
                {pickText(locale, 'রিস্টোর করুন', 'Import JSON')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportBackup(f);
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="rm-press flex w-full items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--rm-brand-soft)',
                borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
                color: 'var(--rm-brand)',
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              {pickText(locale, 'সাইন আউট', 'Sign Out')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
