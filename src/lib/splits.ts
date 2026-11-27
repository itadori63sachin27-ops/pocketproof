/**
 * splits.ts - Split and settle-up logic (pure)
 * 
 * HARD CONSTRAINTS:
 * - Integer paise arithmetic only.
 * - For every expense, the sum of share_paise equals amount_paise.
 * - Debt simplification: chains are simplified, net-zero produces no transfers,
 *   transfers never exceed members - 1.
 */

export interface SplitMember {
  id: string;
  name: string;
}

export interface Debt {
  from: string; // debtor memberId
  to: string;   // creditor memberId
  amountPaise: bigint;
}

export interface Transfer {
  from: string;
  to: string;
  amountPaise: bigint;
}

/**
 * Calculates equal split shares for a given total in paise among memberCount members.
 * Any remainder paise are distributed 1 paise each to the first members so the sum
 * is EXACTLY equal to totalPaise.
 * 
 * Example: 10000n among 3 members -> [3334n, 3333n, 3333n]
 */
export function calculateEqualSplit(totalPaise: bigint, memberCount: number): bigint[] {
  if (memberCount <= 0) {
    throw new Error('Member count must be at least 1');
  }
  if (totalPaise < 0n) {
    throw new Error('Total paise must be non-negative');
  }

  const count = BigInt(memberCount);
  const baseShare = totalPaise / count;
  const remainder = Number(totalPaise % count);

  const shares: bigint[] = [];
  for (let i = 0; i < memberCount; i++) {
    const extra = i < remainder ? 1n : 0n;
    shares.push(baseShare + extra);
  }

  return shares;
}

/**
 * Validates that custom split shares are non-negative and sum exactly to totalPaise.
 */
export function validateCustomSplit(totalPaise: bigint, shares: bigint[]): boolean {
  if (shares.length === 0) return false;
  let sum = 0n;
  for (const s of shares) {
    if (s < 0n) return false;
    sum += s;
  }
  return sum === totalPaise;
}

/**
 * Simplifies a set of debts between members using the minimum cash flow algorithm.
 * Guarantees:
 * - Chains are collapsed (e.g. A owes B 100, B owes C 100 -> A owes C 100)
 * - Net-zero groups produce 0 transfers
 * - Number of transfers <= members - 1
 */
export function simplifyDebts(memberIds: string[], debts: Debt[]): Transfer[] {
  // Compute net balance for each member
  const netBalances = new Map<string, bigint>();
  for (const id of memberIds) {
    netBalances.set(id, 0n);
  }

  for (const debt of debts) {
    if (debt.amountPaise <= 0n) continue;
    const currentFrom = netBalances.get(debt.from) ?? 0n;
    const currentTo = netBalances.get(debt.to) ?? 0n;
    netBalances.set(debt.from, currentFrom - debt.amountPaise);
    netBalances.set(debt.to, currentTo + debt.amountPaise);
  }

  // Separate into debtors (negative balance) and creditors (positive balance)
  const debtors: { id: string; amount: bigint }[] = [];
  const creditors: { id: string; amount: bigint }[] = [];

  for (const [id, balance] of netBalances.entries()) {
    if (balance < 0n) {
      debtors.push({ id, amount: -balance });
    } else if (balance > 0n) {
      creditors.push({ id, amount: balance });
    }
  }

  const transfers: Transfer[] = [];

  let dIdx = 0;
  let cIdx = 0;

  while (dIdx < debtors.length && cIdx < creditors.length) {
    const debtor = debtors[dIdx];
    const creditor = creditors[cIdx];

    const transferAmount = debtor.amount < creditor.amount ? debtor.amount : creditor.amount;

    if (transferAmount > 0n) {
      transfers.push({
        from: debtor.id,
        to: creditor.id,
        amountPaise: transferAmount,
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount === 0n) dIdx++;
    if (creditor.amount === 0n) cIdx++;
  }

  return transfers;
}

/**
 * Generates an Indian UPI deep link (upi://pay) for mobile payment apps (GPay, PhonePe, Paytm).
 */
export function generateUpiUrl(params: {
  vpa: string;
  payeeName: string;
  amountPaise: bigint;
  note?: string;
}): string {
  const { vpa, payeeName, amountPaise, note } = params;

  // Convert paise to rupees formatted as X.YY
  const whole = amountPaise / 100n;
  const paise = amountPaise % 100n;
  const amountStr = `${whole.toString()}.${paise.toString().padStart(2, '0')}`;

  const query = new URLSearchParams({
    pa: vpa.trim(),
    pn: payeeName.trim(),
    am: amountStr,
    cu: 'INR',
  });

  if (note) {
    query.set('tn', note.trim());
  }

  return `upi://pay?${query.toString()}`;
}
