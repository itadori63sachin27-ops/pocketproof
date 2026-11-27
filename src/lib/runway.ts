/**
 * runway.ts - Pure ledger and runway calculations
 * 
 * HARD CONSTRAINTS:
 * - Money is stored and computed as integer paise. Never use floats for money.
 * - Never divide by zero. Never return NaN or negative days.
 * - Cycle window: spent_on / received_on in [cycle_start, next_allowance_date).
 */

import {
  calculateDaysElapsed,
  calculateDaysLeft,
  daysBetween,
  addCalendarDays,
  isDateInCycle,
} from './dates';

export type RunwayStatus = 'Safe' | 'Tight' | 'Short';
export type AffordVerdict = 'OK' | 'Tight' | 'No';

export interface LedgerInput {
  userId: string;
  allowancePaise: bigint;
  cycleStart: string;
  nextAllowanceDate: string;
  expenses: {
    id: string;
    userId: string; // payer
    amountPaise: bigint;
    spentOn: string;
    groupId: string | null;
  }[];
  splits: {
    id: string;
    expenseId: string;
    memberId: string;
    sharePaise: bigint;
    settled: boolean;
    settledOn: string | null;
  }[];
  groupMembers: {
    id: string;
    groupId: string;
    userId: string | null;
  }[];
  income: {
    id: string;
    userId: string;
    amountPaise: bigint;
    receivedOn: string;
  }[];
}

export interface LedgerSummary {
  personalSpend: bigint;
  cashOut: bigint;
  cashIn: bigint;
  youOweUnsettled: bigint;
  expectedBack: bigint;
  available: bigint;
}

/**
 * Computes personalSpend and Cash View (cashIn, cashOut, available, expectedBack, youOweUnsettled)
 * for the cycle window [cycleStart, nextAllowanceDate).
 */
export function calculateLedger(input: LedgerInput): LedgerSummary {
  const {
    userId,
    allowancePaise,
    cycleStart,
    nextAllowanceDate,
    expenses,
    splits,
    groupMembers,
    income,
  } = input;

  // Map memberId -> userId
  const memberToUserMap = new Map<string, string | null>();
  // Map memberId -> isCurrentMember
  const currentMemberIds = new Set<string>();
  for (const m of groupMembers) {
    memberToUserMap.set(m.id, m.userId);
    if (m.userId === userId) {
      currentMemberIds.add(m.id);
    }
  }

  // Map expenseId -> Expense
  const expenseMap = new Map(expenses.map(e => [e.id, e]));

  // 1) personalSpend = sum of user's own consumption:
  //    - personal expenses (no group) at full amount in cycle
  //    - user's own share of every group expense in cycle (whoever paid)
  let personalSpend = 0n;

  // 2) Cash View:
  //    cashOut = full amount of expenses user paid in cycle (personal + group)
  //            + shares the user settled to someone else (by settled_on in cycle)
  let cashOut = 0n;

  //    cashIn = allowance + income in window
  //           + shares others settled to user (by settled_on in cycle)
  let cashIn = allowancePaise;

  // Add income received in cycle
  for (const inc of income) {
    if (inc.userId === userId && isDateInCycle(inc.receivedOn, cycleStart, nextAllowanceDate)) {
      cashIn += inc.amountPaise;
    }
  }

  // Account for expenses
  for (const exp of expenses) {
    const inCycle = isDateInCycle(exp.spentOn, cycleStart, nextAllowanceDate);
    const isPayer = exp.userId === userId;

    if (inCycle) {
      if (exp.groupId === null) {
        // Personal expense
        if (isPayer) {
          personalSpend += exp.amountPaise;
          cashOut += exp.amountPaise;
        }
      } else {
        // Group expense
        if (isPayer) {
          cashOut += exp.amountPaise;
        }
      }
    }
  }

  // youOweUnsettled: sum of user's own unsettled shares on expenses paid by someone else
  let youOweUnsettled = 0n;

  // expectedBack: sum of unsettled shares others owe the user (NEVER counted as available cash)
  let expectedBack = 0n;

  // Process splits
  for (const split of splits) {
    const exp = expenseMap.get(split.expenseId);
    if (!exp) continue;

    const isUserMember = currentMemberIds.has(split.memberId);
    const expInCycle = isDateInCycle(exp.spentOn, cycleStart, nextAllowanceDate);
    const isPayer = exp.userId === userId;

    // Consumption: user's share of group expense in cycle (whoever paid)
    if (isUserMember && expInCycle && exp.groupId !== null) {
      personalSpend += split.sharePaise;
    }

    if (split.settled) {
      // Settled shares affect cash view based on settledOn date
      if (split.settledOn && isDateInCycle(split.settledOn, cycleStart, nextAllowanceDate)) {
        if (isPayer && !isUserMember) {
          // Someone settled to the user
          cashIn += split.sharePaise;
        } else if (!isPayer && isUserMember) {
          // User settled to someone else
          cashOut += split.sharePaise;
        }
      }
    } else {
      // Unsettled shares
      if (isPayer && !isUserMember) {
        // Someone owes the user
        expectedBack += split.sharePaise;
      } else if (!isPayer && isUserMember) {
        // User owes someone else
        youOweUnsettled += split.sharePaise;
      }
    }
  }

  // available = cashIn - cashOut - youOweUnsettled
  const available = cashIn - cashOut - youOweUnsettled;

  return {
    personalSpend,
    cashOut,
    cashIn,
    youOweUnsettled,
    expectedBack,
    available,
  };
}

export interface RunwayInput {
  allowancePaise: bigint;
  cycleStart: string;
  nextAllowanceDate: string;
  today: string;
  personalSpend: bigint;
  available: bigint;
}

export interface RunwayResult {
  allowancePaise: bigint;
  cycleStart: string;
  nextAllowanceDate: string;
  today: string;
  available: bigint;
  personalSpend: bigint;
  daysLeft: number;
  daysElapsed: number;
  cycleLength: number;
  safeDaily: bigint;
  burnRate: bigint;
  burnRateExact: number;
  runwayDays: number;
  runwayDaysFloor: number;
  runOutDate: string;
  status: RunwayStatus;
  isPastCycle: boolean;
}

export interface AffordResult {
  verdict: AffordVerdict;
  newAvailable: bigint;
  newSafeDaily: bigint;
  newRunOutDate: string;
  newStatus: RunwayStatus;
  changeInSafeDaily: bigint;
}

/**
 * Calculates runway metrics and status according to exact specification.
 */
export function calculateRunway(input: RunwayInput): RunwayResult {
  const {
    allowancePaise,
    cycleStart,
    nextAllowanceDate,
    today,
    personalSpend,
    available,
  } = input;

  const cycleLength = Math.max(1, daysBetween(cycleStart, nextAllowanceDate));
  const isPastCycle = daysBetween(today, nextAllowanceDate) <= 0;

  // daysLeft = max(1, days from today (IST) until next_allowance_date, counting today)
  const daysLeft = calculateDaysLeft(today, nextAllowanceDate);

  // daysElapsed = max(1, days from cycle_start through today inclusive)
  const daysElapsed = calculateDaysElapsed(cycleStart, today);

  // safeDaily = floor(available / daysLeft). If available <= 0, safeDaily is 0.
  const safeDaily = available > 0n ? available / BigInt(daysLeft) : 0n;

  // Planned rate = floor(allowance / cycle length in days)
  const plannedRate = allowancePaise > 0n ? allowancePaise / BigInt(cycleLength) : 0n;

  // burnRate = personalSpend / daysElapsed. If daysElapsed < 3 or burnRate is 0, fall back to planned rate.
  let burnRate = 0n;
  let burnRateExact = 0;

  if (daysElapsed >= 3 && personalSpend > 0n) {
    burnRate = personalSpend / BigInt(daysElapsed);
    burnRateExact = Number(personalSpend) / daysElapsed;
  }

  if (burnRate === 0n) {
    burnRate = plannedRate;
    burnRateExact = Number(plannedRate);
  }

  // Runway days calculation
  let runwayDays = 0;
  let runwayDaysFloor = 0;
  let runOutDate = today;

  if (available <= 0n) {
    runwayDays = 0;
    runwayDaysFloor = 0;
    runOutDate = today;
  } else if (burnRate > 0n) {
    runwayDays = Number(available) / Number(burnRate);
    runwayDaysFloor = Number(available / burnRate);
    runOutDate = addCalendarDays(today, runwayDaysFloor);
  } else {
    // No burn rate and positive available: lasts beyond cycle
    runwayDays = 9999;
    runwayDaysFloor = 9999;
    runOutDate = nextAllowanceDate;
  }

  // Status determination
  let status: RunwayStatus;
  if (available <= 0n) {
    status = 'Short';
  } else if (daysBetween(nextAllowanceDate, runOutDate) >= 0) {
    // runOutDate >= next_allowance_date
    status = 'Safe';
  } else {
    // Runs out before next allowance date
    const daysBeforeAllowance = daysBetween(runOutDate, nextAllowanceDate);
    if (daysBeforeAllowance <= 3) {
      status = 'Tight';
    } else {
      status = 'Short';
    }
  }

  return {
    allowancePaise,
    cycleStart,
    nextAllowanceDate,
    today,
    available,
    personalSpend,
    daysLeft,
    daysElapsed,
    cycleLength,
    safeDaily,
    burnRate,
    burnRateExact,
    runwayDays,
    runwayDaysFloor,
    runOutDate,
    status,
    isPastCycle,
  };
}

/**
 * Determines affordability of a purchase at pricePaise.
 */
export function canAfford(runway: RunwayResult, pricePaise: bigint): AffordResult {
  const newAvailable = runway.available - pricePaise;

  if (newAvailable < 0n) {
    return {
      verdict: 'No',
      newAvailable,
      newSafeDaily: 0n,
      newRunOutDate: runway.today,
      newStatus: 'Short',
      changeInSafeDaily: runway.safeDaily,
    };
  }

  const newSafeDaily = newAvailable / BigInt(runway.daysLeft);
  const changeInSafeDaily = runway.safeDaily - newSafeDaily;

  let newRunwayDaysFloor = 0;
  let newRunOutDate = runway.today;
  let newStatus: RunwayStatus;

  if (newAvailable === 0n) {
    newRunOutDate = runway.today;
  } else if (runway.burnRate > 0n) {
    newRunwayDaysFloor = Number(newAvailable / runway.burnRate);
    newRunOutDate = addCalendarDays(runway.today, newRunwayDaysFloor);
  } else {
    newRunOutDate = runway.nextAllowanceDate;
  }

  if (daysBetween(runway.nextAllowanceDate, newRunOutDate) >= 0) {
    newStatus = 'Safe';
  } else {
    const daysBeforeAllowance = daysBetween(newRunOutDate, runway.nextAllowanceDate);
    if (daysBeforeAllowance <= 3) {
      newStatus = 'Tight';
    } else {
      newStatus = 'Short';
    }
  }

  const verdict: AffordVerdict = newStatus === 'Safe' ? 'OK' : 'Tight';

  return {
    verdict,
    newAvailable,
    newSafeDaily,
    newRunOutDate,
    newStatus,
    changeInSafeDaily,
  };
}
