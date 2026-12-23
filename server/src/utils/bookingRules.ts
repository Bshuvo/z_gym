// Pure booking rules (no database) so they can be unit tested.
import type { BookingStatus } from '@prisma/client';
import { env } from '../config/env';
import { MS_PER_MINUTE } from './dates';

export const MIN_SESSION_MINUTES = 15;
export const MAX_SESSION_MINUTES = 180;

// Allowed status changes. CANCELLED and COMPLETED are final.
const transitions: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED', 'COMPLETED'],
  CANCELLED: [],
  COMPLETED: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return transitions[from].includes(to);
}

// Returns an error message, or null when the times are acceptable.
export function validateSessionTimes(start: Date, end: Date, now = new Date()): string | null {
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 'Invalid booking time.';
  if (end <= start) return 'The end time must be after the start time.';
  const minutes = (end.getTime() - start.getTime()) / MS_PER_MINUTE;
  if (minutes < MIN_SESSION_MINUTES) return `Sessions must last at least ${MIN_SESSION_MINUTES} minutes.`;
  if (minutes > MAX_SESSION_MINUTES) return `Sessions can last at most ${MAX_SESSION_MINUTES} minutes.`;
  if (start <= now) return 'Bookings must start in the future.';
  return null;
}

export interface AvailabilitySlot {
  dayOfWeek: number;
  startTime: string; // "HH:MM"
  endTime: string;
}

function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

// A session fits if it is on ONE gym-local day and inside one of the trainer's weekly slots.
export function isWithinAvailability(
  slots: AvailabilitySlot[],
  start: Date,
  end: Date,
  offsetMinutes = env.GYM_UTC_OFFSET_MINUTES,
): boolean {
  const localStart = new Date(start.getTime() + offsetMinutes * MS_PER_MINUTE);
  const localEnd = new Date(end.getTime() + offsetMinutes * MS_PER_MINUTE);
  if (localStart.toISOString().slice(0, 10) !== localEnd.toISOString().slice(0, 10)) return false;
  const startMinutes = localStart.getUTCHours() * 60 + localStart.getUTCMinutes();
  const endMinutes = localEnd.getUTCHours() * 60 + localEnd.getUTCMinutes();
  return slots.some(
    (slot) =>
      slot.dayOfWeek === localStart.getUTCDay() &&
      startMinutes >= toMinutes(slot.startTime) &&
      endMinutes <= toMinutes(slot.endTime),
  );
}
