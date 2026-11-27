/**
 * dates.ts - Asia/Kolkata (IST) calendar date helpers
 * 
 * HARD CONSTRAINT:
 * Dates are plain calendar dates in Asia/Kolkata (IST), stored as SQL `date`,
 * never as UTC timestamps. A late-night expense (e.g. 23:50 IST) must stay on
 * the correct IST day.
 */

import { format, parseISO, differenceInCalendarDays, addDays as fnsAddDays } from 'date-fns';

const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns today's calendar date in Asia/Kolkata formatted as YYYY-MM-DD.
 */
export function getTodayIST(referenceDate: Date = new Date()): string {
  // Format the date using the Intl API targeting Asia/Kolkata
  const formatter = new Intl.DateTimeFormat('en-CA', { // en-CA outputs YYYY-MM-DD
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(referenceDate);
}

/**
 * Converts any UTC Date, timestamp or ISO string into an IST calendar date YYYY-MM-DD.
 * e.g., 2026-11-23T18:20:00Z -> IST 23:50:00 -> "2026-11-23".
 */
export function toISTCalendarDate(input: Date | string | number): string {
  const d = typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input) 
    ? parseISO(`${input}T00:00:00Z`)
    : new Date(input);
    
  return getTodayIST(d);
}

/**
 * Returns calendar days between two YYYY-MM-DD dates (end - start).
 */
export function daysBetween(startDateStr: string, endDateStr: string): number {
  const start = parseISO(startDateStr);
  const end = parseISO(endDateStr);
  return differenceInCalendarDays(end, start);
}

/**
 * daysLeft = max(1, days from today (IST) until next_allowance_date, counting today).
 * E.g., today = "2026-11-11", nextAllowance = "2026-12-01".
 * Days in window [today, nextAllowance): Nov 11 through Nov 30 = 20 days.
 * differenceInCalendarDays("2026-12-01", "2026-11-11") = 20.
 */
export function calculateDaysLeft(todayStr: string, nextAllowanceDateStr: string): number {
  const diff = daysBetween(todayStr, nextAllowanceDateStr);
  return Math.max(1, diff);
}

/**
 * daysElapsed = max(1, days from cycle_start through today inclusive).
 * E.g., cycleStart = "2026-11-01", today = "2026-11-11".
 * Inclusive count: 11 - 1 + 1 = 11 days.
 */
export function calculateDaysElapsed(cycleStartStr: string, todayStr: string): number {
  const diff = daysBetween(cycleStartStr, todayStr);
  return Math.max(1, diff + 1);
}

/**
 * Adds integer days to a YYYY-MM-DD string and returns the new YYYY-MM-DD string.
 */
export function addCalendarDays(dateStr: string, days: number): string {
  const parsed = parseISO(dateStr);
  const result = fnsAddDays(parsed, days);
  return format(result, 'yyyy-MM-dd');
}

/**
 * Checks if targetDate is before relativeTo (both YYYY-MM-DD).
 */
export function isDateBefore(targetDateStr: string, relativeToStr: string): boolean {
  return daysBetween(relativeToStr, targetDateStr) < 0;
}

/**
 * Checks if targetDate is in the half-open cycle interval: [cycleStart, nextAllowanceDate).
 */
export function isDateInCycle(dateStr: string, cycleStartStr: string, nextAllowanceDateStr: string): boolean {
  return (
    daysBetween(cycleStartStr, dateStr) >= 0 &&
    daysBetween(dateStr, nextAllowanceDateStr) > 0
  );
}

/**
 * Formats a YYYY-MM-DD date string for friendly display (e.g. "26 Nov", "Today", "Yesterday").
 */
export function formatDisplayDate(dateStr: string, todayStr: string = getTodayIST()): string {
  if (dateStr === todayStr) return 'Today';
  
  const yesterday = addCalendarDays(todayStr, -1);
  if (dateStr === yesterday) return 'Yesterday';

  const d = parseISO(dateStr);
  return format(d, 'd MMM');
}

/**
 * Formats a YYYY-MM-DD date string as "26 Nov 2026".
 */
export function formatFullDate(dateStr: string): string {
  const d = parseISO(dateStr);
  return format(d, 'd MMM yyyy');
}
