// Date helpers. The gym has a "local time" = UTC + GYM_UTC_OFFSET_MINUTES (fixed offset, no DST).
// A "gym date" is the local calendar day stored as midnight UTC (works with Prisma @db.Date).
import { env } from '../config/env';
import { AppError } from './AppError';

export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 86_400_000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

// Two time ranges overlap when each one starts before the other ends.
// Touching ranges (10:00-11:00 and 11:00-12:00) do NOT overlap.
export function rangesOverlap(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}

// Shift an instant so that the getUTC* methods return the gym's local clock values.
export function toGymLocal(date: Date, offsetMinutes = env.GYM_UTC_OFFSET_MINUTES): Date {
  return new Date(date.getTime() + offsetMinutes * MS_PER_MINUTE);
}

export function gymDate(date: Date, offsetMinutes = env.GYM_UTC_OFFSET_MINUTES): Date {
  const local = toGymLocal(date, offsetMinutes);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

export function startOfGymDay(date: Date, offsetMinutes = env.GYM_UTC_OFFSET_MINUTES): Date {
  return new Date(gymDate(date, offsetMinutes).getTime() - offsetMinutes * MS_PER_MINUTE);
}

export function endOfGymDay(date: Date, offsetMinutes = env.GYM_UTC_OFFSET_MINUTES): Date {
  return new Date(startOfGymDay(date, offsetMinutes).getTime() + MS_PER_DAY - 1);
}

// "2026-10-30" for the gym-local day of this instant.
export function formatGymDay(date: Date, offsetMinutes = env.GYM_UTC_OFFSET_MINUTES): string {
  return toGymLocal(date, offsetMinutes).toISOString().slice(0, 10);
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function parseBoundary(value: string): Date {
  if (DATE_ONLY.test(value)) {
    return new Date(Date.parse(`${value}T00:00:00.000Z`) - env.GYM_UTC_OFFSET_MINUTES * MS_PER_MINUTE);
  }
  return new Date(value);
}

// Turns ?from=2026-10-01&to=2026-10-30 into real instants. A date-only "to" includes the whole day.
export function parseDateRange(from?: string, to?: string, defaultDays = 30) {
  const now = new Date();
  const start = from ? parseBoundary(from) : startOfGymDay(addDays(now, -(defaultDays - 1)));
  let end: Date;
  if (to) {
    const boundary = parseBoundary(to);
    end = DATE_ONLY.test(to) ? new Date(boundary.getTime() + MS_PER_DAY - 1) : boundary;
  } else {
    end = endOfGymDay(now);
  }
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new AppError(400, 'Invalid date range.');
  }
  if (start > end) throw new AppError(400, 'The "from" date must be before the "to" date.');
  if (end.getTime() - start.getTime() > 400 * MS_PER_DAY) {
    throw new AppError(400, 'The date range cannot be longer than 400 days.');
  }
  return { start, end };
}

export function listGymDays(start: Date, end: Date): string[] {
  const days: string[] = [];
  let cursor = startOfGymDay(start);
  while (cursor <= end && days.length < 401) {
    days.push(formatGymDay(cursor));
    cursor = addDays(cursor, 1);
  }
  return days;
}
