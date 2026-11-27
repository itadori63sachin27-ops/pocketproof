/**
 * money.ts - Pure paise arithmetic and formatting
 * 
 * HARD CONSTRAINT:
 * Money is stored and computed as integer paise. Never use floats for money.
 * Display in rupees with Indian digit grouping (Intl en-IN).
 */

/**
 * Formats integer paise into an Indian Rupee currency string.
 * Example: 800000n -> "₹8,000" or "₹8,000.00" if showPaise is true.
 */
export function formatPaise(
  paise: bigint | number,
  options: {
    showPaise?: boolean;
    showSign?: boolean;
    hideSymbol?: boolean;
  } = {}
): string {
  const p = typeof paise === 'number' ? BigInt(Math.trunc(paise)) : paise;
  const isNegative = p < 0n;
  const absPaise = isNegative ? -p : p;

  const rupees = absPaise / 100n;
  const remainderPaise = absPaise % 100n;

  // Format whole rupees with Indian grouping
  const rupeeFormatter = new Intl.NumberFormat('en-IN', {
    useGrouping: true,
    maximumFractionDigits: 0,
  });

  const formattedRupees = rupeeFormatter.format(rupees);
  
  let formatted = formattedRupees;
  if (options.showPaise || remainderPaise > 0n) {
    formatted = `${formattedRupees}.${remainderPaise.toString().padStart(2, '0')}`;
  }

  const prefix = options.hideSymbol ? '' : '₹';
  const sign = isNegative ? '-' : options.showSign && p > 0n ? '+' : '';

  return `${sign}${prefix}${formatted}`;
}

/**
 * Parses user input (e.g. "8000", "8,000", "₹8,000.50", "25.5") into integer paise as BigInt.
 * Safely avoids float precision errors by parsing the rupee and paise parts as integer strings.
 */
export function parseRupeesToPaise(input: string): bigint {
  if (!input || typeof input !== 'string') return 0n;

  // Clean string: remove currency symbols, spaces, commas
  const cleaned = input.replace(/[₹Rs.,\s]/g, (match, offset) => {
    // Keep decimal point if it's the decimal separator
    if (match === '.' && input.indexOf('.') === offset) return '.';
    return '';
  }).trim();

  if (!cleaned) return 0n;

  const isNegative = cleaned.startsWith('-');
  const unsignedStr = isNegative ? cleaned.slice(1) : cleaned;

  const parts = unsignedStr.split('.');
  const wholePartStr = parts[0] || '0';
  const fractionPartStr = parts[1] || '';

  // Only take up to 2 decimal places, pad if needed
  const normalizedFraction = fractionPartStr.slice(0, 2).padEnd(2, '0');

  // Verify numeric validity
  if (!/^\d+$/.test(wholePartStr) || (fractionPartStr && !/^\d+$/.test(normalizedFraction))) {
    return 0n;
  }

  try {
    const wholePaise = BigInt(wholePartStr) * 100n;
    const fractionPaise = BigInt(normalizedFraction);
    const totalPaise = wholePaise + fractionPaise;
    return isNegative ? -totalPaise : totalPaise;
  } catch {
    return 0n;
  }
}

/**
 * Converts integer paise to a safe display number for Chart.js (in Rupees).
 * Note: Chart.js expects numbers for coordinates/axes. This is only for plotting.
 */
export function paiseToRupeeNumber(paise: bigint | number): number {
  const p = typeof paise === 'number' ? Math.trunc(paise) : Number(paise);
  return Math.round(p) / 100;
}
