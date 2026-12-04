import { AccountError } from '../types';

/** A user-presentable message: AccountError and service errors already carry readable text. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.') {
  if (error instanceof AccountError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

const absolute = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dayOnly = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

export function toDate(value: Date | string | null) {
  if (value === null) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(value: Date | string | null) {
  const date = toDate(value);
  return date ? absolute.format(date) : 'Not recorded';
}

export function formatDay(value: Date | string | null) {
  const date = toDate(value);
  return date ? dayOnly.format(date) : 'Not recorded';
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 60], ['minute', 60], ['hour', 24], ['day', 30], ['month', 12], ['year', Infinity],
];

export function formatRelative(value: Date | string | null, now = Date.now()) {
  const date = toDate(value);
  if (!date) return 'Not recorded';
  let amount = (date.getTime() - now) / 1000;
  for (const [unit, size] of STEPS) {
    if (Math.abs(amount) < size) return relative.format(Math.round(amount), unit);
    amount /= size;
  }
  return absolute.format(date);
}

export function initials(name: string | null, email: string | null) {
  const source = (name?.trim() || email?.split('@')[0] || '?').split(/[\s._-]+/).filter(Boolean);
  return source.slice(0, 2).map(part => part[0]!.toUpperCase()).join('') || '?';
}
