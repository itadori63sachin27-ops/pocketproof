import { Category, CategoryRule } from '../data/repository';

export const GLOBAL_SEED_RULES: { keyword: string; category: Category }[] = [
  // Food
  ...['swiggy', 'zomato', 'blinkit', 'zepto', 'dominos', 'mcdonald', 'kfc', 'canteen', 'mess', 'cafe', 'tea', 'chai'].map(k => ({ keyword: k, category: 'Food' as const })),
  // Travel
  ...['uber', 'ola', 'rapido', 'irctc', 'redbus', 'metro', 'fuel', 'petrol'].map(k => ({ keyword: k, category: 'Travel' as const })),
  // College
  ...['college', 'tuition', 'fees', 'exam', 'stationery', 'xerox', 'print', 'library', 'udemy'].map(k => ({ keyword: k, category: 'College' as const })),
  // Shopping
  ...['amazon', 'flipkart', 'myntra', 'ajio', 'meesho'].map(k => ({ keyword: k, category: 'Shopping' as const })),
  // Rent/Hostel
  ...['rent', 'hostel', 'pg', 'laundry'].map(k => ({ keyword: k, category: 'Rent/Hostel' as const })),
  // Fun
  ...['netflix', 'spotify', 'bookmyshow', 'hotstar', 'steam'].map(k => ({ keyword: k, category: 'Fun' as const })),
];

/**
 * Categorizes a transaction description by keyword matching.
 * Priority order:
 * 1. User's own rules
 * 2. Global seed rules
 * 3. Default to "Other"
 */
export function categorizeDescription(
  description: string,
  userRules: CategoryRule[] = []
): Category {
  const normalized = description.toLowerCase();

  // 1) User's own rules first
  for (const rule of userRules) {
    if (rule.user_id !== null && normalized.includes(rule.keyword.toLowerCase())) {
      return rule.category;
    }
  }

  // 2) Global seed rules
  for (const rule of userRules) {
    if (rule.user_id === null && normalized.includes(rule.keyword.toLowerCase())) {
      return rule.category;
    }
  }

  for (const rule of GLOBAL_SEED_RULES) {
    if (normalized.includes(rule.keyword)) {
      return rule.category;
    }
  }

  // 3) Fallback
  return 'Other';
}
