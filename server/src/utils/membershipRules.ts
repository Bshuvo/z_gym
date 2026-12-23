// Pure business rules for memberships (no database), so they are easy to unit test.
import type { MembershipStatus } from '@prisma/client';
import { addDays } from './dates';

// RULE: a new subscription (purchase or renewal) starts when the member's latest
// ACTIVE/PENDING subscription ends. If there is none (or it already ended), it starts now.
// A later explicit start date is respected; an earlier one is ignored.
export function calculateMembershipStart(
  now: Date,
  latestEndDate: Date | null,
  requestedStart?: Date,
): Date {
  const requested = requestedStart && requestedStart > now ? requestedStart : now;
  return latestEndDate && latestEndDate > requested ? latestEndDate : requested;
}

export function calculateMembershipEnd(startDate: Date, durationDays: number): Date {
  return addDays(startDate, durationDays);
}

// Starts in the future -> PENDING, otherwise ACTIVE.
export function initialMembershipStatus(startDate: Date, now: Date): MembershipStatus {
  return startDate > now ? 'PENDING' : 'ACTIVE';
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
