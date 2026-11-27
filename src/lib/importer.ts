import Papa from 'papaparse';
import { Category } from '../data/repository';
import { parseRupeesToPaise } from './money';

export interface ParsedTransaction {
  date: string; // YYYY-MM-DD
  description: string;
  amountPaise: bigint;
  type: 'debit' | 'credit';
  category: Category;
  importHash: string;
  isIncludedAsIncome?: boolean;
}

const MONTH_NAMES: Record<string, string> = {
  jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
  jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12',
};

/**
 * Parses varied Indian bank date strings into canonical YYYY-MM-DD.
 * Supports: DD/MM/YYYY, DD-MM-YYYY, DD-MMM-YYYY, YYYY-MM-DD.
 */
export function normalizeDate(dateStr: string): string | null {
  if (!dateStr) return null;
  const clean = dateStr.trim();

  // YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    return clean;
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const slashDashMatch = clean.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashDashMatch) {
    const day = slashDashMatch[1].padStart(2, '0');
    const month = slashDashMatch[2].padStart(2, '0');
    const year = slashDashMatch[3];
    return `${year}-${month}-${day}`;
  }

  // DD-MMM-YYYY (e.g. 15-Nov-2026 or 15 Nov 2026)
  const monthNameMatch = clean.match(/^(\d{1,2})[-/\s]([A-Za-z]{3})[-/\s](\d{4})$/);
  if (monthNameMatch) {
    const day = monthNameMatch[1].padStart(2, '0');
    const monthKey = monthNameMatch[2].toLowerCase();
    const month = MONTH_NAMES[monthKey];
    const year = monthNameMatch[3];
    if (month) {
      return `${year}-${month}-${day}`;
    }
  }

  return null;
}

/**
 * Computes SHA-256 hash using Web Crypto API.
 */
export async function computeImportHash(
  date: string,
  amountPaise: bigint,
  normalizedDescription: string,
  occurrenceIndex: number
): Promise<string> {
  const message = `${date}|${amountPaise.toString()}|${normalizedDescription}|${occurrenceIndex}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Parses statement CSV content entirely in browser.
 */
export async function parseStatementCsv(csvText: string): Promise<ParsedTransaction[]> {
  return new Promise((resolve, reject) => {
    Papa.parse<string[]>(csvText, {
      skipEmptyLines: true,
      complete: async results => {
        try {
          const rows = results.data;
          if (!rows || rows.length < 2) {
            resolve([]);
            return;
          }

          // 1. Locate header row
          let headerIdx = -1;
          for (let i = 0; i < Math.min(rows.length, 10); i++) {
            const line = rows[i].map(c => (c || '').toLowerCase().trim());
            const hasDate = line.some(c => c.includes('date'));
            const hasDesc = line.some(c => c.includes('desc') || c.includes('narr') || c.includes('particular'));
            const hasAmount = line.some(c => c.includes('amount') || c.includes('debit') || c.includes('withdrawal'));
            if (hasDate && (hasDesc || hasAmount)) {
              headerIdx = i;
              break;
            }
          }

          if (headerIdx === -1) {
            headerIdx = 0; // fallback to row 0
          }

          const headers = rows[headerIdx].map(c => (c || '').toLowerCase().trim());
          const dateCol = headers.findIndex(c => c.includes('date'));
          const descCol = headers.findIndex(c => c.includes('desc') || c.includes('narr') || c.includes('particular'));
          const debitCol = headers.findIndex(c => c.includes('debit') || c.includes('withdrawal') || c.includes('dr'));
          const creditCol = headers.findIndex(c => c.includes('credit') || c.includes('deposit') || c.includes('cr'));
          const amountCol = headers.findIndex(c => c.includes('amount'));

          const transactions: ParsedTransaction[] = [];
          const occurrenceCounter = new Map<string, number>();

          for (let r = headerIdx + 1; r < rows.length; r++) {
            const row = rows[r];
            if (!row || row.length === 0) continue;

            const rawDate = dateCol !== -1 ? row[dateCol] : '';
            const normalizedDate = normalizeDate(rawDate);
            if (!normalizedDate) continue; // skip non-date / junk rows

            const description = (descCol !== -1 ? row[descCol] : 'Transaction').trim();
            const normalizedDesc = description.toLowerCase().replace(/\s+/g, ' ');

            let type: 'debit' | 'credit' = 'debit';
            let amountPaise = 0n;

            if (debitCol !== -1 && row[debitCol] && parseRupeesToPaise(row[debitCol]) > 0n) {
              type = 'debit';
              amountPaise = parseRupeesToPaise(row[debitCol]);
            } else if (creditCol !== -1 && row[creditCol] && parseRupeesToPaise(row[creditCol]) > 0n) {
              type = 'credit';
              amountPaise = parseRupeesToPaise(row[creditCol]);
            } else if (amountCol !== -1 && row[amountCol]) {
              const rawAmt = row[amountCol].trim();
              const parsed = parseRupeesToPaise(rawAmt);
              if (rawAmt.startsWith('-') || rawAmt.toLowerCase().includes('dr')) {
                type = 'debit';
                amountPaise = parsed < 0n ? -parsed : parsed;
              } else {
                type = 'credit';
                amountPaise = parsed < 0n ? -parsed : parsed;
              }
            }

            if (amountPaise <= 0n) continue;

            // Track duplicate occurrence index within the same file
            const occKey = `${normalizedDate}|${amountPaise.toString()}|${normalizedDesc}`;
            const occurrenceIndex = occurrenceCounter.get(occKey) || 0;
            occurrenceCounter.set(occKey, occurrenceIndex + 1);

            const hash = await computeImportHash(
              normalizedDate,
              amountPaise,
              normalizedDesc,
              occurrenceIndex
            );

            transactions.push({
              date: normalizedDate,
              description: description || 'Bank transaction',
              amountPaise,
              type,
              category: 'Other', // categorized later
              importHash: hash,
              isIncludedAsIncome: false,
            });
          }

          resolve(transactions);
        } catch (err) {
          reject(err);
        }
      },
      error: (err: Error) => reject(err),
    });
  });
}
