import { Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { Category, Priority, TimeBlock } from './types';

export const TIME_BLOCKS: { id: TimeBlock; icon: typeof Sunrise }[] = [
  { id: 'morning', icon: Sunrise },
  { id: 'afternoon', icon: Sun },
  { id: 'evening', icon: Sunset },
  { id: 'night', icon: Moon },
];

export const CATEGORIES: {
  id: Category;
  badgeClass: string;
}[] = [
  {
    id: 'personal',
    badgeClass:
      'bg-[#EFEAE0] text-[#4E463D] border-[#DDD5C9] dark:bg-[#2A2520] dark:text-[#D9CFC2] dark:border-[#3D352E]',
  },
  {
    id: 'work',
    badgeClass:
      'bg-[#E6ECEF] text-[#2B4C5E] border-[#C9D7DF] dark:bg-[#1B272E] dark:text-[#9AC0D4] dark:border-[#2C3F4B]',
  },
  {
    id: 'outside',
    badgeClass:
      'bg-[#F9EFD9] text-[#8C5B12] border-[#EBD5A5] dark:bg-[#332714] dark:text-[#E5B869] dark:border-[#4F3C1E]',
  },
  {
    id: 'shopping',
    badgeClass:
      'bg-[#E6F0EA] text-[#244B37] border-[#C6DCCE] dark:bg-[#1A2E24] dark:text-[#86C4A2] dark:border-[#294A39]',
  },
  {
    id: 'health',
    badgeClass:
      'bg-[#FBEAE5] text-[#A33B25] border-[#F0C8BC] dark:bg-[#3A1F19] dark:text-[#EC9A88] dark:border-[#592E25]',
  },
];

export const PRIORITIES: {
  id: Priority;
  dotClass: string;
  badgeClass: string;
}[] = [
  {
    id: 'high',
    dotClass: 'bg-[#C84B31]',
    badgeClass:
      'bg-[#FBEAE5] text-[#9E351F] border-[#EFC6BA] dark:bg-[#3A1F19] dark:text-[#F09A88] dark:border-[#592E25]',
  },
  {
    id: 'medium',
    dotClass: 'bg-[#B87D1E]',
    badgeClass:
      'bg-[#F9EFD9] text-[#8A5A10] border-[#EBD4A4] dark:bg-[#332714] dark:text-[#E5B869] dark:border-[#4F3C1E]',
  },
  {
    id: 'low',
    dotClass: 'bg-[#8B8175]',
    badgeClass:
      'bg-[#EFEAE0] text-[#5C5349] border-[#DCD3C7] dark:bg-[#27231F] dark:text-[#B5A99B] dark:border-[#3A332D]',
  },
];

export function getCategoryMeta(id: Category) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export function getPriorityMeta(id: Priority) {
  return PRIORITIES.find((p) => p.id === id) ?? PRIORITIES[1];
}

export function getTimeBlockMeta(id: TimeBlock) {
  return TIME_BLOCKS.find((t) => t.id === id) ?? TIME_BLOCKS[0];
}
