import { Lock } from 'lucide-react';
import { useState } from 'react';
import { pickText } from '../i18n';
import type { Locale } from '../types';

export async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`routeme-pin:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

interface AppLockGateProps {
  expectedHash: string;
  locale: Locale;
  onUnlock: () => void;
}

export function AppLockGate({ expectedHash, locale, onUnlock }: AppLockGateProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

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
            {error
              ? pickText(locale, 'ভুল PIN! আবার চেষ্টা করুন', 'Wrong PIN! Try again')
              : pickText(locale, 'আপনার ৪ সংখ্যার PIN দিন', 'Enter your 4-digit PIN')}
          </p>
        </div>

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
      </div>
    </div>
  );
}
