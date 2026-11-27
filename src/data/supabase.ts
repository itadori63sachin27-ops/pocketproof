import { SupabaseClient } from '@supabase/supabase-js';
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

export class SupabaseRepository implements Repository {
  constructor(private client: SupabaseClient) {}

  // --- Profiles ---
  async getProfile(userId: string): Promise<Profile | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error || !data) return null;

    return {
      id: data.id,
      name: data.name,
      allowance_paise: BigInt(data.allowance_paise),
      cycle_start: data.cycle_start,
      next_allowance_date: data.next_allowance_date,
      created_at: data.created_at,
    };
  }

  async upsertProfile(profile: Omit<Profile, 'created_at'> & { created_at?: string }): Promise<Profile> {
    const payload = {
      id: profile.id,
      name: profile.name,
      allowance_paise: profile.allowance_paise.toString(),
      cycle_start: profile.cycle_start,
      next_allowance_date: profile.next_allowance_date,
    };

    const { data, error } = await this.client
      .from('profiles')
      .upsert(payload)
      .select()
      .single();

    if (error || !data) throw error || new Error('Failed to upsert profile');

    return {
      id: data.id,
      name: data.name,
      allowance_paise: BigInt(data.allowance_paise),
      cycle_start: data.cycle_start,
      next_allowance_date: data.next_allowance_date,
      created_at: data.created_at,
    };
  }

  // --- Expenses ---
  async getExpenses(
    _userId: string,
    filter?: { startDate?: string; endDate?: string; category?: Category }
  ): Promise<Expense[]> {
    let query = this.client
      .from('expenses')
      .select('*')
      .order('spent_on', { ascending: false });

    if (filter?.category) {
      query = query.eq('category', filter.category);
    }
    if (filter?.startDate) {
      query = query.gte('spent_on', filter.startDate);
    }
    if (filter?.endDate) {
      query = query.lt('spent_on', filter.endDate);
    }

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map(d => ({
      id: d.id,
      user_id: d.user_id,
      amount_paise: BigInt(d.amount_paise),
      category: d.category as Category,
      note: d.note,
      spent_on: d.spent_on,
      group_id: d.group_id,
      import_hash: d.import_hash,
      created_at: d.created_at,
    }));
  }

  async addExpense(
    expense: Omit<Expense, 'id' | 'created_at'>,
    splitsData?: Omit<Split, 'id' | 'expense_id'>[]
  ): Promise<{ expense: Expense; splits: Split[] }> {
    const { data: expData, error: expError } = await this.client
      .from('expenses')
      .insert({
        user_id: expense.user_id,
        amount_paise: expense.amount_paise.toString(),
        category: expense.category,
        note: expense.note,
        spent_on: expense.spent_on,
        group_id: expense.group_id,
        import_hash: expense.import_hash,
      })
      .select()
      .single();

    if (expError || !expData) throw expError || new Error('Failed to insert expense');

    const createdExpense: Expense = {
      id: expData.id,
      user_id: expData.user_id,
      amount_paise: BigInt(expData.amount_paise),
      category: expData.category as Category,
      note: expData.note,
      spent_on: expData.spent_on,
      group_id: expData.group_id,
      import_hash: expData.import_hash,
      created_at: expData.created_at,
    };

    const createdSplits: Split[] = [];

    if (splitsData && splitsData.length > 0) {
      const splitsPayload = splitsData.map(s => ({
        expense_id: createdExpense.id,
        member_id: s.member_id,
        share_paise: s.share_paise.toString(),
        settled: s.settled,
        settled_on: s.settled_on,
      }));

      const { data: spData, error: spError } = await this.client
        .from('splits')
        .insert(splitsPayload)
        .select();

      if (spError) throw spError;

      if (spData) {
        for (const s of spData) {
          createdSplits.push({
            id: s.id,
            expense_id: s.expense_id,
            member_id: s.member_id,
            share_paise: BigInt(s.share_paise),
            settled: s.settled,
            settled_on: s.settled_on,
          });
        }
      }
    }

    return { expense: createdExpense, splits: createdSplits };
  }

  async updateExpense(
    id: string,
    updates: Partial<Omit<Expense, 'id' | 'user_id' | 'created_at'>>
  ): Promise<Expense> {
    const payload: Record<string, unknown> = {};
    if (updates.amount_paise !== undefined) payload.amount_paise = updates.amount_paise.toString();
    if (updates.category !== undefined) payload.category = updates.category;
    if (updates.note !== undefined) payload.note = updates.note;
    if (updates.spent_on !== undefined) payload.spent_on = updates.spent_on;
    if (updates.group_id !== undefined) payload.group_id = updates.group_id;

    const { data, error } = await this.client
      .from('expenses')
      .update(payload)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) throw error || new Error(`Failed to update expense ${id}`);

    return {
      id: data.id,
      user_id: data.user_id,
      amount_paise: BigInt(data.amount_paise),
      category: data.category as Category,
      note: data.note,
      spent_on: data.spent_on,
      group_id: data.group_id,
      import_hash: data.import_hash,
      created_at: data.created_at,
    };
  }

  async deleteExpense(id: string): Promise<void> {
    const { error } = await this.client.from('expenses').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Income ---
  async getIncome(userId: string, filter?: { startDate?: string; endDate?: string }): Promise<Income[]> {
    let query = this.client
      .from('income')
      .select('*')
      .eq('user_id', userId)
      .order('received_on', { ascending: false });

    if (filter?.startDate) query = query.gte('received_on', filter.startDate);
    if (filter?.endDate) query = query.lt('received_on', filter.endDate);

    const { data, error } = await query;
    if (error || !data) return [];

    return data.map(d => ({
      id: d.id,
      user_id: d.user_id,
      amount_paise: BigInt(d.amount_paise),
      received_on: d.received_on,
      note: d.note,
      created_at: d.created_at,
    }));
  }

  async addIncome(income: Omit<Income, 'id' | 'created_at'>): Promise<Income> {
    const { data, error } = await this.client
      .from('income')
      .insert({
        user_id: income.user_id,
        amount_paise: income.amount_paise.toString(),
        received_on: income.received_on,
        note: income.note,
      })
      .select()
      .single();

    if (error || !data) throw error || new Error('Failed to insert income');

    return {
      id: data.id,
      user_id: data.user_id,
      amount_paise: BigInt(data.amount_paise),
      received_on: data.received_on,
      note: data.note,
      created_at: data.created_at,
    };
  }

  async deleteIncome(id: string): Promise<void> {
    const { error } = await this.client.from('income').delete().eq('id', id);
    if (error) throw error;
  }

  // --- Groups & Splits ---
  async getGroups(_userId: string): Promise<Group[]> {
    const { data, error } = await this.client.from('groups').select('*');
    if (error || !data) return [];
    return data.map(d => ({
      id: d.id,
      name: d.name,
      created_by: d.created_by,
      created_at: d.created_at,
    }));
  }

  async getGroupMembers(groupId: string): Promise<GroupMember[]> {
    const { data, error } = await this.client
      .from('group_members')
      .select('*')
      .eq('group_id', groupId);

    if (error || !data) return [];
    return data.map(d => ({
      id: d.id,
      group_id: d.group_id,
      user_id: d.user_id,
      display_name: d.display_name,
    }));
  }

  async getAllUserGroupMembers(_userId: string): Promise<GroupMember[]> {
    const { data, error } = await this.client.from('group_members').select('*');
    if (error || !data) return [];
    return data.map(d => ({
      id: d.id,
      group_id: d.group_id,
      user_id: d.user_id,
      display_name: d.display_name,
    }));
  }

  async createGroup(
    groupData: { name: string; created_by: string },
    membersData: { userId?: string | null; displayName: string }[]
  ): Promise<{ group: Group; members: GroupMember[] }> {
    const { data: grpData, error: grpError } = await this.client
      .from('groups')
      .insert({
        name: groupData.name,
        created_by: groupData.created_by,
      })
      .select()
      .single();

    if (grpError || !grpData) throw grpError || new Error('Failed to create group');

    const createdGroup: Group = {
      id: grpData.id,
      name: grpData.name,
      created_by: grpData.created_by,
      created_at: grpData.created_at,
    };

    const membersPayload = membersData.map(m => ({
      group_id: createdGroup.id,
      user_id: m.userId ?? null,
      display_name: m.displayName,
    }));

    const { data: memData, error: memError } = await this.client
      .from('group_members')
      .insert(membersPayload)
      .select();

    if (memError || !memData) throw memError || new Error('Failed to add members');

    const createdMembers = memData.map(d => ({
      id: d.id,
      group_id: d.group_id,
      user_id: d.user_id,
      display_name: d.display_name,
    }));

    return { group: createdGroup, members: createdMembers };
  }

  async getGroupExpenses(groupId: string): Promise<{ expense: Expense; splits: Split[] }[]> {
    const { data: expData, error: expError } = await this.client
      .from('expenses')
      .select('*, splits(*)')
      .eq('group_id', groupId);

    if (expError || !expData) return [];

    return expData.map(e => ({
      expense: {
        id: e.id,
        user_id: e.user_id,
        amount_paise: BigInt(e.amount_paise),
        category: e.category as Category,
        note: e.note,
        spent_on: e.spent_on,
        group_id: e.group_id,
        import_hash: e.import_hash,
        created_at: e.created_at,
      },
      splits: (e.splits || []).map((s: Record<string, unknown>) => ({
        id: s.id as string,
        expense_id: s.expense_id as string,
        member_id: s.member_id as string,
        share_paise: BigInt(s.share_paise as string),
        settled: Boolean(s.settled),
        settled_on: s.settled_on as string | null,
      })),
    }));
  }

  async getAllSplitsForUser(_userId: string): Promise<Split[]> {
    const { data, error } = await this.client.from('splits').select('*');
    if (error || !data) return [];
    return data.map(s => ({
      id: s.id,
      expense_id: s.expense_id,
      member_id: s.member_id,
      share_paise: BigInt(s.share_paise),
      settled: s.settled,
      settled_on: s.settled_on,
    }));
  }

  async settleSplit(splitId: string, settledOn: string): Promise<void> {
    const { error } = await this.client
      .from('splits')
      .update({ settled: true, settled_on: settledOn })
      .eq('id', splitId);
    if (error) throw error;
  }

  // --- Category Rules ---
  async getCategoryRules(_userId: string): Promise<CategoryRule[]> {
    const { data, error } = await this.client.from('category_rules').select('*');
    if (error || !data) return [];
    return data.map(r => ({
      id: r.id,
      user_id: r.user_id,
      keyword: r.keyword,
      category: r.category as Category,
    }));
  }

  async addCategoryRule(rule: Omit<CategoryRule, 'id'>): Promise<CategoryRule> {
    const { data, error } = await this.client
      .from('category_rules')
      .insert({
        user_id: rule.user_id,
        keyword: rule.keyword.toLowerCase(),
        category: rule.category,
      })
      .select()
      .single();

    if (error || !data) throw error || new Error('Failed to add category rule');

    return {
      id: data.id,
      user_id: data.user_id,
      keyword: data.keyword,
      category: data.category as Category,
    };
  }

  // --- Bulk & Reset ---
  async importExpenses(
    userId: string,
    expensesToImport: Omit<Expense, 'id' | 'user_id' | 'created_at'>[]
  ): Promise<{ importedCount: number; skippedCount: number }> {
    let imported = 0;
    let skipped = 0;

    for (const exp of expensesToImport) {
      if (exp.import_hash) {
        const { data: existing } = await this.client
          .from('expenses')
          .select('id')
          .eq('user_id', userId)
          .eq('import_hash', exp.import_hash)
          .maybeSingle();

        if (existing) {
          skipped++;
          continue;
        }
      }

      await this.addExpense({
        ...exp,
        user_id: userId,
      });
      imported++;
    }

    return { importedCount: imported, skippedCount: skipped };
  }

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
    await this.client.from('expenses').delete().eq('user_id', userId);
    await this.client.from('income').delete().eq('user_id', userId);
    await this.client.from('category_rules').delete().eq('user_id', userId);
    await this.client.from('profiles').delete().eq('id', userId);
  }
}
