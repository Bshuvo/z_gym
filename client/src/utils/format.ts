import type { Money, Person } from '../types';

const currency = import.meta.env.VITE_CURRENCY ?? 'USD';

export function formatMoney(value: Money | null | undefined): string {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(Number(value ?? 0));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

export function formatTime(value: string | null | undefined): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }).format(new Date(value));
}

export const fullName = (person?: Pick<Person, 'firstName' | 'lastName'> | null): string =>
  person ? `${person.firstName} ${person.lastName}` : '-';

// "BANK_TRANSFER" -> "Bank transfer"
export function humanize(value: string): string {
  const text = value.replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// <input type="datetime-local"> gives "2026-11-02T10:00" in the browser's time zone.
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function todayInputValue(): string {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 10);
}
