import { Capacitor } from '@capacitor/core';
import { AlarmClock, Download, Moon, ShieldAlert, Sun } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { pickText } from '../i18n';
import type { Locale, ThemeMode } from '../types';
import { BrandLogo } from './BrandLogo';

const APK_DOWNLOAD_URL =
  'https://github.com/shiblu17/RouteMe/releases/latest/download/RouteMe.apk';

function isAndroidWebBrowser(): boolean {
  try {
    if (Capacitor.isNativePlatform()) return false;
    if (window.matchMedia('(display-mode: standalone)').matches) return false;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    if (nav.standalone === true) return false;
    return /android/i.test(window.navigator.userAgent || '');
  } catch {
    return false;
  }
}

interface AuthGateProps {
  locale: Locale;
  theme: ThemeMode;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onSignup: (name: string, email: string, password: string) => Promise<void>;
}

export function AuthGate({
  locale,
  theme,
  onToggleLocale,
  onToggleTheme,
  onLogin,
  onSignup,
}: AuthGateProps) {
  const [androidWeb] = useState(isAndroidWebBrowser);
  const [mode, setMode] = useState<'signup' | 'login'>('signup');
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
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
      <div className="rm-enter w-full max-w-md space-y-5">
        {/* Top controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BrandLogo className="h-10 w-10 shrink-0 drop-shadow-sm" />
            <div>
              <h1 className="font-display text-xl font-bold tracking-tight">RouteMe</h1>
              <p className="text-[11px]" style={{ color: 'var(--rm-muted)' }}>
                {pickText(locale, 'পথ ও পরিকল্পনা', 'Daily Field Journal')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleLocale}
              aria-label="Switch language"
              className="rm-btn-secondary rm-press font-mono-num flex h-9 items-center gap-0.5 rounded-xl px-2 text-[10px] font-bold"
            >
              <span
                className="rounded px-1 py-0.5 transition-colors"
                style={
                  locale === 'bn'
                    ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                    : { color: 'var(--rm-muted)' }
                }
              >
                BN
              </span>
              <span
                className="rounded px-1 py-0.5 transition-colors"
                style={
                  locale === 'en'
                    ? { backgroundColor: 'var(--rm-ink)', color: 'var(--rm-paper)' }
                    : { color: 'var(--rm-muted)' }
                }
              >
                EN
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="rm-btn-secondary rm-press flex h-9 w-9 items-center justify-center rounded-xl"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" style={{ color: 'var(--rm-ochre)' }} />
              ) : (
                <Moon className="h-4 w-4" style={{ color: 'var(--rm-ink)' }} />
              )}
            </button>
          </div>
        </div>

        {/* Strict Android Web Browser Gate */}
        {androidWeb ? (
          <div className="rm-card relative overflow-hidden rounded-2xl p-6 text-center shadow-lg">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
              style={{ backgroundColor: 'var(--rm-brand)' }}
            />
            <div
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border"
              style={{
                backgroundColor: 'var(--rm-brand-soft)',
                borderColor: 'color-mix(in srgb, var(--rm-brand) 30%, transparent)',
                color: 'var(--rm-brand)',
              }}
            >
              <AlarmClock className="h-8 w-8" />
            </div>

            <h2 className="font-display text-2xl font-bold tracking-tight">
              Download RouteMe App
            </h2>
            <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--rm-muted)' }}>
              You are visiting RouteMe on an Android browser. Please install the official Android
              app first to create an account and use your planner.
            </p>

            <div
              className="mt-4 rounded-xl border p-3.5 text-left text-xs"
              style={{
                backgroundColor: 'var(--rm-brand-soft)',
                borderColor: 'color-mix(in srgb, var(--rm-brand) 35%, transparent)',
              }}
            >
              <div className="flex items-start gap-2.5">
                <ShieldAlert
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: 'var(--rm-brand)' }}
                />
                <p className="font-medium leading-relaxed" style={{ color: 'var(--rm-ink)' }}>
                  Alarms will not work without the Android app. Please download and install the
                  RouteMe Android app (.apk) first to use reliable No-Snooze alarms.
                </p>
              </div>
            </div>

            <a
              href={APK_DOWNLOAD_URL}
              target="_blank"
              rel="noreferrer"
              className="rm-btn-primary mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold"
            >
              <Download className="h-4 w-4" />
              <span>Download Android App (.apk)</span>
            </a>

            <p className="mt-3 text-[11px]" style={{ color: 'var(--rm-muted)' }}>
              After installing, open the RouteMe app from your home screen to sign up or log in.
            </p>
          </div>
        ) : (
          <div className="rm-card relative overflow-hidden rounded-2xl p-6 shadow-lg">
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
              style={{ backgroundColor: 'var(--rm-brand)' }}
            />

            <div className="mb-4">
              <h2 className="font-display text-2xl font-bold tracking-tight">
                {mode === 'signup'
                  ? pickText(locale, 'নতুন অ্যাকাউন্ট খুলুন', 'Create your account')
                  : pickText(locale, 'আপনার অ্যাকাউন্টে ঢুকুন', 'Welcome back')}
              </h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--rm-muted)' }}>
                {pickText(
                  locale,
                  'ব্যবহার করতে সাইন আপ বা লগইন করুন। আপনার সব ডেটা নিরাপদে সিঙ্ক থাকবে।',
                  'Sign up or log in to access your personal RouteMe planner.',
                )}
              </p>
            </div>

            <div
              className="mb-4 grid grid-cols-2 gap-1 rounded-xl p-1"
              style={{ backgroundColor: 'var(--rm-surface)' }}
            >
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg('');
                }}
                className="rounded-lg py-2 text-xs font-semibold transition"
                style={
                  mode === 'signup'
                    ? { backgroundColor: 'var(--rm-card)', color: 'var(--rm-ink)' }
                    : { color: 'var(--rm-muted)' }
                }
              >
                {pickText(locale, 'সাইন আপ', 'Sign Up')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className="rounded-lg py-2 text-xs font-semibold transition"
                style={
                  mode === 'login'
                    ? { backgroundColor: 'var(--rm-card)', color: 'var(--rm-ink)' }
                    : { color: 'var(--rm-muted)' }
                }
              >
                {pickText(locale, 'লগইন', 'Log In')}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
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
                className="rm-btn-primary w-full rounded-xl py-3 text-sm font-bold disabled:opacity-50"
              >
                {busy
                  ? pickText(locale, 'অপেক্ষা করুন...', 'Please wait...')
                  : mode === 'signup'
                    ? pickText(locale, 'অ্যাকাউন্ট তৈরি করুন', 'Create Account')
                    : pickText(locale, 'লগইন করুন', 'Log In')}
              </button>
            </form>

            {!Capacitor.isNativePlatform() && (
              <div
                className="mt-4 flex items-start gap-2 rounded-xl border p-3 text-[11px]"
                style={{
                  backgroundColor: 'var(--rm-paper)',
                  borderColor: 'var(--rm-line)',
                  color: 'var(--rm-muted)',
                }}
              >
                <ShieldAlert
                  className="mt-0.5 h-3.5 w-3.5 shrink-0"
                  style={{ color: 'var(--rm-brand)' }}
                />
                <span>
                  Alarms will not work without the Android app.{' '}
                  <a
                    href={APK_DOWNLOAD_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold underline"
                    style={{ color: 'var(--rm-brand)' }}
                  >
                    Download RouteMe APK
                  </a>
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
