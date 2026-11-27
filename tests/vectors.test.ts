import { describe, it, expect } from 'vitest';
import {
  calculateRunway,
  canAfford,
  RunwayInput,
} from '../src/lib/runway';
import {
  calculateEqualSplit,
  validateCustomSplit,
  simplifyDebts,
  Debt,
} from '../src/lib/splits';
import {
  calculateDaysLeft,
  calculateDaysElapsed,
  daysBetween,
  toISTCalendarDate,
} from '../src/lib/dates';
import { formatPaise, parseRupeesToPaise } from '../src/lib/money';

describe('PocketProof Test Vectors (A to H)', () => {
  // Vector A
  it('Vector A: Allowance Rs 8,000, Nov 1 - Dec 1, Nov 11, spend 3,300', () => {
    const input: RunwayInput = {
      allowancePaise: 800000n, // Rs 8,000
      cycleStart: '2026-11-01',
      nextAllowanceDate: '2026-12-01',
      today: '2026-11-11',
      personalSpend: 330000n, // Rs 3,300
      available: 470000n,     // 800000 - 330000
    };

    const result = calculateRunway(input);

    expect(result.available).toBe(470000n);
    expect(result.daysLeft).toBe(20);
    expect(result.daysElapsed).toBe(11);
    expect(result.safeDaily).toBe(23500n);
    expect(result.burnRate).toBe(30000n);
    expect(Math.round(result.runwayDays * 100) / 100).toBe(15.67);
    expect(result.runOutDate).toBe('2026-11-26');
    expect(result.status).toBe('Short');
  });

  // Vector B
  it('Vector B: canAfford(120000) on Vector A', () => {
    const input: RunwayInput = {
      allowancePaise: 800000n,
      cycleStart: '2026-11-01',
      nextAllowanceDate: '2026-12-01',
      today: '2026-11-11',
      personalSpend: 330000n,
      available: 470000n,
    };
    const runway = calculateRunway(input);
    const afford = canAfford(runway, 120000n);

    expect(afford.newAvailable).toBe(350000n);
    expect(afford.newSafeDaily).toBe(17500n);
    expect(afford.verdict).toBe('Tight');
  });

  // Vector C
  it('Vector C: Same cycle, personalSpend 110000: Safe, canAfford(50000) is OK', () => {
    const input: RunwayInput = {
      allowancePaise: 800000n,
      cycleStart: '2026-11-01',
      nextAllowanceDate: '2026-12-01',
      today: '2026-11-11',
      personalSpend: 110000n, // Rs 1,100
      available: 690000n,     // 800000 - 110000
    };
    const runway = calculateRunway(input);

    expect(runway.available).toBe(690000n);
    expect(runway.safeDaily).toBe(34500n);
    expect(runway.burnRate).toBe(10000n);
    expect(runway.status).toBe('Safe');

    const afford = canAfford(runway, 50000n);
    expect(afford.verdict).toBe('OK');
  });

  // Vector D
  it('Vector D: canAfford(900000) on Vector A gives No', () => {
    const input: RunwayInput = {
      allowancePaise: 800000n,
      cycleStart: '2026-11-01',
      nextAllowanceDate: '2026-12-01',
      today: '2026-11-11',
      personalSpend: 330000n,
      available: 470000n,
    };
    const runway = calculateRunway(input);
    const afford = canAfford(runway, 900000n);

    expect(afford.verdict).toBe('No');
    expect(afford.newAvailable).toBe(-430000n);
  });

  // Vector E: Edge cases
  describe('Vector E: Edge cases', () => {
    it('daysLeft computed on the last day of cycle equals 1', () => {
      // Last day of Nov cycle is Nov 30 (next allowance is Dec 1)
      const daysLeft = calculateDaysLeft('2026-11-30', '2026-12-01');
      expect(daysLeft).toBe(1);
    });

    it('allowance 0 handles safely without NaN or crash', () => {
      const input: RunwayInput = {
        allowancePaise: 0n,
        cycleStart: '2026-11-01',
        nextAllowanceDate: '2026-12-01',
        today: '2026-11-11',
        personalSpend: 0n,
        available: 0n,
      };
      const runway = calculateRunway(input);
      expect(runway.safeDaily).toBe(0n);
      expect(runway.burnRate).toBe(0n);
      expect(runway.status).toBe('Short');
    });

    it('available below 0 gives safeDaily 0 and status Short', () => {
      const input: RunwayInput = {
        allowancePaise: 800000n,
        cycleStart: '2026-11-01',
        nextAllowanceDate: '2026-12-01',
        today: '2026-11-11',
        personalSpend: 900000n,
        available: -100000n,
      };
      const runway = calculateRunway(input);
      expect(runway.safeDaily).toBe(0n);
      expect(runway.status).toBe('Short');
      expect(runway.runwayDays).toBe(0);
    });

    it('burnRate falls back to planned rate on day 1 (daysElapsed < 3)', () => {
      const input: RunwayInput = {
        allowancePaise: 900000n,
        cycleStart: '2026-11-01',
        nextAllowanceDate: '2026-12-01', // 30 days
        today: '2026-11-01', // day 1 (daysElapsed = 1)
        personalSpend: 0n,   // no spend yet
        available: 900000n,
      };
      const runway = calculateRunway(input);
      expect(runway.daysElapsed).toBe(1);
      // plannedRate = 900000 / 30 = 30000
      expect(runway.burnRate).toBe(30000n);
      expect(runway.status).toBe('Safe');
    });

    it('next allowance date in the past is flagged', () => {
      const input: RunwayInput = {
        allowancePaise: 800000n,
        cycleStart: '2026-10-01',
        nextAllowanceDate: '2026-11-01',
        today: '2026-11-05',
        personalSpend: 100000n,
        available: 700000n,
      };
      const runway = calculateRunway(input);
      expect(runway.isPastCycle).toBe(true);
    });

    it('cycle spanning month boundary and leap day (Feb 2024)', () => {
      // 2024 is a leap year (Feb 29 days)
      const diff = daysBetween('2024-02-01', '2024-03-01');
      expect(diff).toBe(29);

      const daysLeftOnLeapDay = calculateDaysLeft('2024-02-29', '2024-03-01');
      expect(daysLeftOnLeapDay).toBe(1);

      const daysElapsedOnLeapDay = calculateDaysElapsed('2024-02-01', '2024-02-29');
      expect(daysElapsedOnLeapDay).toBe(29);
    });
  });

  // Vector F: Splits
  describe('Vector F: Splits', () => {
    it('10000 paise among 3 equals [3334, 3333, 3333]', () => {
      const shares = calculateEqualSplit(10000n, 3);
      expect(shares).toEqual([3334n, 3333n, 3333n]);
      expect(shares.reduce((a, b) => a + b, 0n)).toBe(10000n);
    });

    it('shares always sum to total for 1 to 12 members and awkward amounts', () => {
      const awkwardAmounts = [1n, 7n, 100n, 999n, 10001n, 789456n];
      for (let members = 1; members <= 12; members++) {
        for (const total of awkwardAmounts) {
          const shares = calculateEqualSplit(total, members);
          expect(shares.length).toBe(members);
          const sum = shares.reduce((a, b) => a + b, 0n);
          expect(sum).toBe(total);
        }
      }
    });

    it('custom splits that do not sum to the total are rejected', () => {
      expect(validateCustomSplit(10000n, [5000n, 4000n, 1000n])).toBe(true);
      expect(validateCustomSplit(10000n, [5000n, 4000n, 999n])).toBe(false);
      expect(validateCustomSplit(10000n, [5000n, 4000n, 1001n])).toBe(false);
      expect(validateCustomSplit(10000n, [-1000n, 11000n])).toBe(false);
    });
  });

  // Vector G: Settle-up
  describe('Vector G: Settle-up', () => {
    it('A pays 300, split equally among A, B, C -> B owes A 100 and C owes A 100', () => {
      // Debts created from expense: B owes A 100, C owes A 100
      const members = ['A', 'B', 'C'];
      const debts: Debt[] = [
        { from: 'B', to: 'A', amountPaise: 10000n },
        { from: 'C', to: 'A', amountPaise: 10000n },
      ];
      const transfers = simplifyDebts(members, debts);
      expect(transfers).toHaveLength(2);
      expect(transfers).toContainEqual({ from: 'B', to: 'A', amountPaise: 10000n });
      expect(transfers).toContainEqual({ from: 'C', to: 'A', amountPaise: 10000n });
    });

    it('Chain: A owes B 100, B owes C 100 simplifies to A owes C 100', () => {
      const members = ['A', 'B', 'C'];
      const debts: Debt[] = [
        { from: 'A', to: 'B', amountPaise: 10000n },
        { from: 'B', to: 'C', amountPaise: 10000n },
      ];
      const transfers = simplifyDebts(members, debts);
      expect(transfers).toHaveLength(1);
      expect(transfers[0]).toEqual({ from: 'A', to: 'C', amountPaise: 10000n });
    });

    it('Net-zero groups produce no transfers', () => {
      const members = ['A', 'B'];
      const debts: Debt[] = [
        { from: 'A', to: 'B', amountPaise: 5000n },
        { from: 'B', to: 'A', amountPaise: 5000n },
      ];
      const transfers = simplifyDebts(members, debts);
      expect(transfers).toHaveLength(0);
    });

    it('Number of transfers never exceeds members - 1', () => {
      const members = ['A', 'B', 'C', 'D', 'E'];
      // Complex circle of debts
      const debts: Debt[] = [
        { from: 'A', to: 'B', amountPaise: 3000n },
        { from: 'B', to: 'C', amountPaise: 4000n },
        { from: 'C', to: 'D', amountPaise: 2000n },
        { from: 'D', to: 'E', amountPaise: 5000n },
        { from: 'E', to: 'A', amountPaise: 1000n },
      ];
      const transfers = simplifyDebts(members, debts);
      expect(transfers.length).toBeLessThanOrEqual(members.length - 1);
    });
  });

  // Vector H: Dates
  describe('Vector H: Dates & IST', () => {
    it('an expense logged at 23:50 IST lands on that IST date, not the next UTC date', () => {
      // 2026-11-23 at 23:50 IST is 2026-11-23T18:20:00.000Z in UTC
      const isoUtc = '2026-11-23T18:20:00.000Z';
      const istDate = toISTCalendarDate(isoUtc);
      expect(istDate).toBe('2026-11-23');

      // Conversely, at 00:15 IST (2026-11-24) is 2026-11-23T18:45:00.000Z in UTC
      const isoUtcLtr = '2026-11-23T18:45:00.000Z';
      const istDateLtr = toISTCalendarDate(isoUtcLtr);
      expect(istDateLtr).toBe('2026-11-24');
    });
  });

  // Money formatting & parsing
  describe('Money helper tests', () => {
    it('formats rupees with Indian grouping', () => {
      expect(formatPaise(800000n)).toBe('₹8,000');
      expect(formatPaise(23500n)).toBe('₹235');
      expect(formatPaise(23550n, { showPaise: true })).toBe('₹235.50');
      expect(formatPaise(-15000n)).toBe('-₹150');
      expect(formatPaise(123456789n)).toBe('₹12,34,567.89');
    });

    it('parses rupee strings safely to paise', () => {
      expect(parseRupeesToPaise('8000')).toBe(800000n);
      expect(parseRupeesToPaise('₹8,000')).toBe(800000n);
      expect(parseRupeesToPaise('235.50')).toBe(23550n);
      expect(parseRupeesToPaise('235.5')).toBe(23550n);
      expect(parseRupeesToPaise('')).toBe(0n);
    });
  });
});
