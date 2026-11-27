/**
 * repository.ts - Repository pattern abstraction for PocketProof
 * 
 * HARD CONSTRAINTS:
 * - All monetary values are integer paise (BigInt).
 * - UI code ONLY interacts with the Repository interface, ensuring
 *   100% functionality before Supabase is configured (Demo Mode).
 */

export type Category = 
  | 'Food'
  | 'Travel'
  | 'College'
  | 'Shopping'
  | 'Rent/Hostel'
  | 'Fun'
  | 'Other';

export const ALL_CATEGORIES: Category[] = [
  'Food',
  'Travel',
  'College',
  'Shopping',
  'Rent/Hostel',
  'Fun',
  'Other',
];

export interface Profile {
  id: string; // auth.users.id
  name: string;
  allowance_paise: bigint;
  cycle_start: string; // YYYY-MM-DD
  next_allowance_date: string; // YYYY-MM-DD
  created_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  amount_paise: bigint;
  category: Category;
  note: string;
  spent_on: string; // YYYY-MM-DD
  group_id: string | null;
  import_hash: string | null;
  created_at: string;
}

export interface Income {
  id: string;
  user_id: string;
  amount_paise: bigint;
  received_on: string; // YYYY-MM-DD
  note: string;
  created_at: string;
}

export interface Group {
  id: string;
  name: string;
  created_by: string;
  created_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string | null; // null for external friends
  display_name: string;
}

export interface Split {
  id: string;
  expense_id: string;
  member_id: string; // group_members.id
  share_paise: bigint;
  settled: boolean;
  settled_on: string | null; // YYYY-MM-DD
}

export interface CategoryRule {
  id: string;
  user_id: string | null; // null = global seed rule
  keyword: string; // lowercase
  category: Category;
}

export interface Repository {
  // Profiles
  getProfile(userId: string): Promise<Profile | null>;
  upsertProfile(profile: Omit<Profile, 'created_at'> & { created_at?: string }): Promise<Profile>;

  // Expenses
  getExpenses(userId: string, filter?: { startDate?: string; endDate?: string; category?: Category }): Promise<Expense[]>;
  addExpense(
    expense: Omit<Expense, 'id' | 'created_at'>,
    splits?: Omit<Split, 'id' | 'expense_id'>[]
  ): Promise<{ expense: Expense; splits: Split[] }>;
  updateExpense(id: string, updates: Partial<Omit<Expense, 'id' | 'user_id' | 'created_at'>>): Promise<Expense>;
  deleteExpense(id: string): Promise<void>;

  // Income
  getIncome(userId: string, filter?: { startDate?: string; endDate?: string }): Promise<Income[]>;
  addIncome(income: Omit<Income, 'id' | 'created_at'>): Promise<Income>;
  deleteIncome(id: string): Promise<void>;

  // Groups & Splits
  getGroups(userId: string): Promise<Group[]>;
  getGroupMembers(groupId: string): Promise<GroupMember[]>;
  getAllUserGroupMembers(userId: string): Promise<GroupMember[]>;
  createGroup(
    group: { name: string; created_by: string },
    members: { userId?: string | null; displayName: string }[]
  ): Promise<{ group: Group; members: GroupMember[] }>;
  getGroupExpenses(groupId: string): Promise<{ expense: Expense; splits: Split[] }[]>;
  getAllSplitsForUser(userId: string): Promise<Split[]>;
  settleSplit(splitId: string, settledOn: string): Promise<void>;

  // Category Rules
  getCategoryRules(userId: string): Promise<CategoryRule[]>;
  addCategoryRule(rule: Omit<CategoryRule, 'id'>): Promise<CategoryRule>;

  // Statement Import
  importExpenses(
    userId: string,
    expenses: Omit<Expense, 'id' | 'user_id' | 'created_at'>[]
  ): Promise<{ importedCount: number; skippedCount: number }>;

  // Data Export & Reset
  exportAllData(userId: string): Promise<{
    profile: Profile | null;
    expenses: Expense[];
    income: Income[];
    groups: Group[];
    groupMembers: GroupMember[];
    splits: Split[];
    categoryRules: CategoryRule[];
  }>;
  deleteAccountData(userId: string): Promise<void>;
}
