import { Expense } from '../data/repository';
import { formatPaise } from './money';
import { formatDisplayDate } from './dates';
import { parseISO, getDay } from 'date-fns';

export interface InsightInput {
  expenses: Expense[];
  personalSpend: bigint;
  daysElapsed: number;
  daysLeft: number;
  available: bigint;
  allowancePaise: bigint;
  burnRate: bigint;
}

export interface InsightSentence {
  id: string;
  type: 'category' | 'weekend' | 'largest' | 'trend' | 'projection';
  text: string;
}

/**
 * Pure generator of deterministic, code-calculated insights.
 * HARD CONSTRAINT: No LLM/AI. Computed using plain code and template sentences.
 * Requires at least 5 days of data.
 */
export function generateInsights(input: InsightInput): InsightSentence[] {
  const {
    expenses,
    personalSpend,
    daysElapsed,
    daysLeft,
    available,
    burnRate,
  } = input;

  if (daysElapsed < 5 || expenses.length === 0 || personalSpend <= 0n) {
    return [];
  }

  const sentences: InsightSentence[] = [];

  // 1) Top Category & % Share of personalSpend
  const catTotals = new Map<string, bigint>();
  for (const exp of expenses) {
    catTotals.set(exp.category, (catTotals.get(exp.category) || 0n) + exp.amount_paise);
  }

  let topCat = '';
  let topCatTotal = 0n;
  for (const [cat, total] of catTotals.entries()) {
    if (total > topCatTotal) {
      topCat = cat;
      topCatTotal = total;
    }
  }

  if (topCat && topCatTotal > 0n) {
    const percentage = Math.round((Number(topCatTotal) / Number(personalSpend)) * 100);
    sentences.push({
      id: 'insight-top-cat',
      type: 'category',
      text: `Your top spend category is ${topCat}, making up ${percentage}% (${formatPaise(topCatTotal)}) of your total personal spend.`,
    });
  }

  // 2) Weekend vs Weekday Daily Average
  let weekdayTotal = 0n;
  let weekdayDays = new Set<string>();
  let weekendTotal = 0n;
  let weekendDays = new Set<string>();

  for (const exp of expenses) {
    const d = parseISO(exp.spent_on);
    const dayOfWeek = getDay(d); // 0 = Sun, 6 = Sat
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      weekendTotal += exp.amount_paise;
      weekendDays.add(exp.spent_on);
    } else {
      weekdayTotal += exp.amount_paise;
      weekdayDays.add(exp.spent_on);
    }
  }

  if (weekendDays.size > 0 && weekdayDays.size > 0) {
    const weekendAvg = weekendTotal / BigInt(weekendDays.size);
    const weekdayAvg = weekdayTotal / BigInt(weekdayDays.size);
    sentences.push({
      id: 'insight-weekend-weekday',
      type: 'weekend',
      text: `You spend an average of ${formatPaise(weekendAvg)}/day on weekends compared to ${formatPaise(weekdayAvg)}/day on weekdays.`,
    });
  }

  // 3) Largest Single Expense
  let largestExp: Expense | null = null;
  for (const exp of expenses) {
    if (!largestExp || exp.amount_paise > largestExp.amount_paise) {
      largestExp = exp;
    }
  }

  if (largestExp && largestExp.amount_paise > 0n) {
    sentences.push({
      id: 'insight-largest-exp',
      type: 'largest',
      text: `Your largest single purchase this cycle was ${formatPaise(largestExp.amount_paise)} for "${largestExp.note || largestExp.category}" on ${formatDisplayDate(largestExp.spent_on)}.`,
    });
  }

  // 4) Projected Month-End Balance
  if (burnRate > 0n) {
    const projectedRemaining = available - (burnRate * BigInt(daysLeft));
    if (projectedRemaining >= 0n) {
      sentences.push({
        id: 'insight-projection',
        type: 'projection',
        text: `At your current burn rate of ${formatPaise(burnRate)}/day, you are projected to finish the cycle with about ${formatPaise(projectedRemaining)} surplus.`,
      });
    } else {
      sentences.push({
        id: 'insight-projection',
        type: 'projection',
        text: `At your current pace of ${formatPaise(burnRate)}/day, you will exhaust your allowance before cycle end by about ${formatPaise(-projectedRemaining)}.`,
      });
    }
  }

  return sentences;
}
