import type { ActiveTab, Category, Locale, Priority, TimeBlock } from './types';

export const TAB_LABELS: Record<Locale, Record<ActiveTab, string>> = {
  bn: {
    tasks: 'কাজ',
    alarm: 'অ্যালার্ম',
    study: 'স্টাডি',
    habits: 'রুটিন',
    route: 'রুট',
    focus: 'ফোকাস',
    progress: 'প্রোগ্রেস',
  },
  en: {
    tasks: 'Tasks',
    alarm: 'Alarm',
    study: 'Study',
    habits: 'Habits',
    route: 'Route',
    focus: 'Focus',
    progress: 'Progress',
  },
};

export const TIME_BLOCK_LABELS: Record<Locale, Record<TimeBlock, string>> = {
  bn: {
    morning: 'সকাল',
    afternoon: 'দুপুর',
    evening: 'বিকাল/সন্ধ্যা',
    night: 'রাত',
  },
  en: {
    morning: 'Morning',
    afternoon: 'Afternoon',
    evening: 'Evening',
    night: 'Night',
  },
};

export const CATEGORY_LABELS: Record<Locale, Record<Category, string>> = {
  bn: {
    personal: 'ব্যক্তিগত',
    work: 'কাজ',
    outside: 'বাইরে / রুট',
    shopping: 'কেনাকাটা',
    health: 'স্বাস্থ্য',
  },
  en: {
    personal: 'Personal',
    work: 'Work',
    outside: 'Outside',
    shopping: 'Shopping',
    health: 'Health',
  },
};

export const PRIORITY_LABELS: Record<Locale, Record<Priority, string>> = {
  bn: {
    high: 'জরুরি',
    medium: 'মাঝারি',
    low: 'সাধারণ',
  },
  en: {
    high: 'High',
    medium: 'Medium',
    low: 'Low',
  },
};

export function getGreeting(hour: number, locale: Locale): string {
  if (locale === 'en') {
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    if (hour < 20) return 'Good evening';
    return 'Good night';
  }
  if (hour < 12) return 'শুভ সকাল';
  if (hour < 17) return 'শুভ দুপুর';
  if (hour < 20) return 'শুভ সন্ধ্যা';
  return 'শুভ রাত্রি';
}

export function pickText(locale: Locale, bn: string, en: string): string {
  return locale === 'en' ? en : bn;
}
