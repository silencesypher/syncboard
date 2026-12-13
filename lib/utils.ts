import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';

// Combine Tailwind classes safely
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// "2026-12-13T10:00:00Z" -> "Dec 13, 2026"
export function formatDate(dateString: string): string {
  const date = parseISO(dateString);
  if (!isValid(date)) return 'Invalid date';
  return format(date, 'MMM d, yyyy');
}

// "2026-12-13T10:00:00Z" -> "5 minutes ago"
export function formatRelativeDate(dateString: string): string {
  const date = parseISO(dateString);
  if (!isValid(date)) return 'Invalid date';
  return formatDistanceToNow(date, { addSuffix: true });
}

// "Ada Lovelace" -> "AL"
export function getInitials(name: string | null | undefined): string {
  if (!name) return '?';
  return name
    .split(' ')
    .map((word) => word[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

const CURSOR_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e', '#06b6d4',
  '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f43f5e',
  '#a855f7', '#6366f1', '#0ea5e9', '#10b981', '#f59e0b',
];

// Same user id -> always the same colour
export function generateColor(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash << 5) - hash + userId.charCodeAt(i);
    hash = hash & hash;
  }
  return CURSOR_COLORS[Math.abs(hash) % CURSOR_COLORS.length];
}

export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    URGENT: 'bg-red-500/20 text-red-400 border-red-500/30',
    HIGH: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    MEDIUM: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    LOW: 'bg-green-500/20 text-green-400 border-green-500/30',
  };
  return colors[priority] || colors.MEDIUM;
}