import { Loader2, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { loginApi } from '../api';
import { pickText } from '../i18n';
import type { Locale } from '../types';

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`routeme-pin:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface AppLockGateProps {
  expectedHash: string;
  userEmail?: string;
  locale: Locale;
  onUnlock: () => void;
  onResetPin: () => void;
}

export function AppLockGate({
  expectedHash,
  userEmail,
  locale,
  onUnlock,
  onResetPin,
}: AppLockGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [email, setEmail] = useState(userEmail || '');
  const [password, setPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetting, setResetting] = useState(false);

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    const next = pin + digit;
    setPin(next);
    setError(false);

    if (next.length === 4) {
      const hashed = await hashPin(next);
      if (hashed === expectedHash) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => setPin(''), 320);
      }
    }
  };

  const handleVerifyReset = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password || resetting) return;
    setResetting(true);
    setResetError('');
    try {
      await loginApi(email.trim(), password);
      onResetPin();
    } catch {
      setResetError(
        pickText(
          locale,
          'ইমেইল বা পাসওয়ার্ড সঠিক নয়।',
          'Incorrect email or password.',
        ),
      );
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9998] flex flex-col items-center justify-center px-6"
      style={{ backgroundColor: 'var(--rm-paper)' }}
    >
      <div className={`w-full max-w-xs space-y-6 text-center ${error ? 'rm-shake' : ''}`}>
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-[#FFFDF9] shadow-sm"
          style={{ backgroundColor: 'var(--rm-ink)' }}
        >
          <Lock className="h-6 w-6" />
        </div>

        <div className="space-y-1">
          <h1 className="font-display text-xl font-bold">
            {pickText(locale, 'RouteMe লক করা আছে', 'RouteMe Locked')}
          </h1>
          <p className="text-xs" style={{ color: error ? 'var(--rm-brand)' : 'var(--rm-muted)' }}>
            {forgotMode
              ? pickText(
                  locale,
                  'PIN রিসেট করতে অ্যাকাউন্টের পাসওয়ার্ড দিন',
                  'Confirm your account password to reset PIN',
                )
              : error
                ? pickText(locale, 'ভুল PIN! আবার চেষ্টা করুন', 'Wrong PIN! Try again')
                : pickText(locale, 'আপনার ৪ সংখ্যার PIN দিন', 'Enter your 4-digit PIN')}
          </p>
        </div>

        {forgotMode ? (
          <form onSubmit={handleVerifyReset} className="space-y-2.5 text-left">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={pickText(locale, 'ইমেইল', 'Email')}
              className="rm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={pickText(locale, 'পাসওয়ার্ড', 'Password')}
              className="rm-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              required
            />
            {resetError && (
              <p className="text-xs font-medium" style={{ color: 'var(--rm-brand)' }}>
                {resetError}
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setResetError('');
                }}
                className="rm-btn-secondary flex-1 rounded-xl py-2.5 text-xs font-semibold"
              >
                {pickText(locale, 'ফিরে যান', 'Back')}
              </button>
              <button
                type="submit"
                disabled={resetting}
                className="rm-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold disabled:opacity-50"
              >
                {resetting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {pickText(locale, 'PIN রিসেট', 'Reset PIN')}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex justify-center gap-3">
              {[0, 1, 2, 3].map((i) => (
                <span
                  key={i}
                  className="h-3.5 w-3.5 rounded-full border transition-all"
                  style={
                    i < pin.length
                      ? {
                          backgroundColor: error ? 'var(--rm-brand)' : 'var(--rm-ink)',
                          borderColor: error ? 'var(--rm-brand)' : 'var(--rm-ink)',
                        }
                      : { borderColor: 'var(--rm-line)', backgroundColor: 'transparent' }
                  }
                />
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key, idx) =>
                key === '' ? (
                  <div key={idx} />
                ) : (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (key === '⌫') setPin((p) => p.slice(0, -1));
                      else handleDigit(key);
                    }}
                    className="rm-card rm-press font-mono-num flex h-14 items-center justify-center rounded-2xl text-lg font-bold"
                  >
                    {key}
                  </button>
                ),
              )}
            </div>

            <button
              type="button"
              onClick={() => setForgotMode(true)}
              className="text-xs font-semibold underline opacity-75 hover:opacity-100"
              style={{ color: 'var(--rm-muted)' }}
            >
              {pickText(locale, 'PIN ভুলে গেছেন?', 'Forgot PIN?')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
