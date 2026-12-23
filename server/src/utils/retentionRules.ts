// Pure retention rules. This is plain if/else logic - NOT artificial intelligence.
import { MS_PER_DAY } from './dates';

// No visit for `thresholdDays` days (or never visited since `lastActivity`).
export function isInactive(lastActivity: Date, now: Date, thresholdDays: number): boolean {
  return now.getTime() - lastActivity.getTime() >= thresholdDays * MS_PER_DAY;
}

// Membership ends within the next `warningDays` days (and has not ended yet).
export function isExpiringSoon(endDate: Date, now: Date, warningDays: number): boolean {
  const diff = endDate.getTime() - now.getTime();
  return diff >= 0 && diff <= warningDays * MS_PER_DAY;
}

// Needs enough history (minVisits in the previous window) before we judge a "drop".
export function hasAttendanceDrop(
  previousVisits: number,
  currentVisits: number,
  dropPercent: number,
  minVisits: number,
): boolean {
  if (previousVisits < minVisits) return false;
  return currentVisits <= previousVisits * (1 - dropPercent / 100);
}
