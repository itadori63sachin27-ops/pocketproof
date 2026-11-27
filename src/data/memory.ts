import {
  Repository,
  Profile,
  Expense,
  Income,
  Group,
  GroupMember,
  Split,
  CategoryRule,
  Category,
} from './repository';
import { createInitialDemoData } from './seed';

export class MemoryRepository implements Repository {
  private profiles = new Map<string, Profile>();
  private expenses: Expense[] = [];
  private income: Income[] = [];
  private groups: Group[] = [];
  private groupMembers: GroupMember[] = [];
  private splits: Split[] = [];
  private categoryRules: CategoryRule[] = [];

  constructor(seedWithDemoData = true) {
    if (seedWithDemoData) {
      this.resetWithDemoData();
    }
  }

  public resetWithDemoData(): void {
    const demo = createInitialDemoData();
    this.profiles.clear();
    this.profiles.set(demo.profile.id, { ...demo.profile });
    this.expenses = demo.expenses.map(e => ({ ...e }));
    this.income = demo.income.map(i => ({ ...i }));
    this.groups = demo.groups.map(g => ({ ...g }));
    this.groupMembers = demo.groupMembers.map(m => ({ ...m }));
    this.splits = demo.splits.map(s => ({ ...s }));
    this.categoryRules = demo.categoryRules.map(r => ({ ...r }));
  }

  // --- Profiles ---
  async getProfile(userId: string): Promise<Profile | null> {
    const profile = this.profiles.get(userId);
    return profile ? { ...profile } : null;
  }

  async upsertProfile(data: Omit<Profile, 'created_at'> & { created_at?: string }): Promise<Profile> {
    const existing = this.profiles.get(data.id);
    const profile: Profile = {
      id: data.id,
      name: data.name,
      allowance_paise: data.allowance_paise,
      cycle_start: data.cycle_start,
      next_allowance_date: data.next_allowance_date,
      created_at: existing?.created_at || data.created_at || new Date().toISOString(),
    };
    this.profiles.set(profile.id, profile);
    return { ...profile };
  }

  // --- Expenses ---
  async getExpenses(
    userId: string,
    filter?: { startDate?: string; endDate?: string; category?: Category }
  ): Promise<Expense[]> {
    return this.expenses
      .filter(e => {
        if (e.user_id !== userId) return false;
        if (filter?.category && e.category !== filter.category) return false;
        if (filter?.startDate && e.spent_on < filter.startDate) return false;
        if (filter?.endDate && e.spent_on >= filter.endDate) return false;
        return true;
      })
      .sort((a, b) => b.spent_on.localeCompare(a.spent_on))
      .map(e => ({ ...e }));
  }

  async addExpense(
    expenseData: Omit<Expense, 'id' | 'created_at'>,
    splitsData?: Omit<Split, 'id' | 'expense_id'>[]
  ): Promise<{ expense: Expense; splits: Split[] }> {
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newExpense: Expense = {
      ...expenseData,
      id,
      created_at: new Date().toISOString(),
    };
    this.expenses.unshift(newExpense);

    const createdSplits: Split[] = [];
    if (splitsData && splitsData.length > 0) {
      for (const s of splitsData) {
        const split: Split = {
          ...s,
          id: `split-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          expense_id: id,
        };
        this.splits.push(split);
        createdSplits.push({ ...split });
      }
    }

    return { expense: { ...newExpense }, splits: createdSplits };
  }

  async updateExpense(
    id: string,
    updates: Partial<Omit<Expense, 'id' | 'user_id' | 'created_at'>>
  ): Promise<Expense> {
    const idx = this.expenses.findIndex(e => e.id === id);
    if (idx === -1) throw new Error(`Expense ${id} not found`);
    const updated = { ...this.expenses[idx], ...updates };
    this.expenses[idx] = updated;
    return { ...updated };
  }

  async deleteExpense(id: string): Promise<void> {
    this.expenses = this.expenses.filter(e => e.id !== id);
    this.splits = this.splits.filter(s => s.expense_id !== id);
  }

  // --- Income ---
  async getIncome(userId: string, filter?: { startDate?: string; endDate?: string }): Promise<Income[]> {
    return this.income
      .filter(i => {
        if (i.user_id !== userId) return false;
        if (filter?.startDate && i.received_on < filter.startDate) return false;
        if (filter?.endDate && i.received_on >= filter.endDate) return false;
        return true;
      })
      .sort((a, b) => b.received_on.localeCompare(a.received_on))
      .map(i => ({ ...i }));
  }

  async addIncome(incomeData: Omit<Income, 'id' | 'created_at'>): Promise<Income> {
    const newIncome: Income = {
      ...incomeData,
      id: `inc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      created_at: new Date().toISOString(),
    };
    this.income.unshift(newIncome);
    return { ...newIncome };
  }

  async deleteIncome(id: string): Promise<void> {
    this.income = this.income.filter(i => i.id !== id);
  }

  // --- Groups & Splits ---
  async getGroups(userId: string): Promise<Group[]> {
    // Find all groups where the user is created_by or a member
    const userMemberGroupIds = new Set(
      this.groupMembers.filter(m => m.user_id === userId).map(m => m.group_id)
    );
    return this.groups
      .filter(g => g.created_by === userId || userMemberGroupIds.has(g.id))
      .map(g => ({ ...g }));
  }

  async getGroupMembers(groupId: string): Promise<GroupMember[]> {
    return this.groupMembers.filter(m => m.group_id === groupId).map(m => ({ ...m }));
  }

  async getAllUserGroupMembers(userId: string): Promise<GroupMember[]> {
    const userGroups = await this.getGroups(userId);
    const groupIds = new Set(userGroups.map(g => g.id));
    return this.groupMembers.filter(m => groupIds.has(m.group_id)).map(m => ({ ...m }));
  }

  async createGroup(
    groupData: { name: string; created_by: string },
    membersData: { userId?: string | null; displayName: string }[]
  ): Promise<{ group: Group; members: GroupMember[] }> {
    const groupId = `grp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const newGroup: Group = {
      id: groupId,
      name: groupData.name,
      created_by: groupData.created_by,
      created_at: new Date().toISOString(),
    };
    this.groups.push(newGroup);

    const members: GroupMember[] = [];
    for (const m of membersData) {
      const member: GroupMember = {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        group_id: groupId,
        user_id: m.userId ?? null,
        display_name: m.displayName,
      };
      this.groupMembers.push(member);
      members.push({ ...member });
    }

    return { group: { ...newGroup }, members };
  }

  async getGroupExpenses(groupId: string): Promise<{ expense: Expense; splits: Split[] }[]> {
    const groupExps = this.expenses.filter(e => e.group_id === groupId);
    return groupExps.map(e => ({
      expense: { ...e },
      splits: this.splits.filter(s => s.expense_id === e.id).map(s => ({ ...s })),
    }));
  }

  async getAllSplitsForUser(userId: string): Promise<Split[]> {
    // Return all splits for expenses either paid by the user or where the user is a member
    const userMembers = this.groupMembers.filter(m => m.user_id === userId);
    const memberIds = new Set(userMembers.map(m => m.id));
    const userExpenseIds = new Set(this.expenses.filter(e => e.user_id === userId).map(e => e.id));

    return this.splits
      .filter(s => memberIds.has(s.member_id) || userExpenseIds.has(s.expense_id))
      .map(s => ({ ...s }));
  }

  async settleSplit(splitId: string, settledOn: string): Promise<void> {
    const split = this.splits.find(s => s.id === splitId);
    if (!split) throw new Error(`Split ${splitId} not found`);
    split.settled = true;
    split.settled_on = settledOn;
  }

  // --- Category Rules ---
  async getCategoryRules(userId: string): Promise<CategoryRule[]> {
    return this.categoryRules
      .filter(r => r.user_id === null || r.user_id === userId)
      .map(r => ({ ...r }));
  }

  async addCategoryRule(ruleData: Omit<CategoryRule, 'id'>): Promise<CategoryRule> {
    const existing = this.categoryRules.find(
      r => r.keyword === ruleData.keyword.toLowerCase() && r.user_id === ruleData.user_id
    );
    if (existing) {
      existing.category = ruleData.category;
      return { ...existing };
    }
    const newRule: CategoryRule = {
      ...ruleData,
      keyword: ruleData.keyword.toLowerCase(),
      id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    this.categoryRules.unshift(newRule);
    return { ...newRule };
  }

  // --- Statement Import ---
  async importExpenses(
    userId: string,
    expensesToImport: Omit<Expense, 'id' | 'user_id' | 'created_at'>[]
  ): Promise<{ importedCount: number; skippedCount: number }> {
    const existingHashes = new Set(
      this.expenses
        .filter(e => e.user_id === userId && e.import_hash !== null)
        .map(e => e.import_hash!)
    );

    let importedCount = 0;
    let skippedCount = 0;

    for (const exp of expensesToImport) {
      if (exp.import_hash && existingHashes.has(exp.import_hash)) {
        skippedCount++;
        continue;
      }

      await this.addExpense({
        ...exp,
        user_id: userId,
      });

      if (exp.import_hash) {
        existingHashes.add(exp.import_hash);
      }
      importedCount++;
    }

    return { importedCount, skippedCount };
  }

  // --- Export & Reset ---
  async exportAllData(userId: string) {
    const profile = await this.getProfile(userId);
    const expenses = await this.getExpenses(userId);
    const income = await this.getIncome(userId);
    const groups = await this.getGroups(userId);
    const groupMembers = await this.getAllUserGroupMembers(userId);
    const splits = await this.getAllSplitsForUser(userId);
    const categoryRules = await this.getCategoryRules(userId);

    return {
      profile,
      expenses,
      income,
      groups,
      groupMembers,
      splits,
      categoryRules,
    };
  }

  async deleteAccountData(userId: string): Promise<void> {
    this.profiles.delete(userId);
    this.expenses = this.expenses.filter(e => e.user_id !== userId);
    this.income = this.income.filter(i => i.user_id !== userId);
    this.categoryRules = this.categoryRules.filter(r => r.user_id !== userId);
  }
}
