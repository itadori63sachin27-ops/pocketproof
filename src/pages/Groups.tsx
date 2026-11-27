import React, { useState, useEffect, useMemo } from 'react';
import { useRepository } from '../context/RepositoryContext';
import { Group, GroupMember, Expense, Split, ALL_CATEGORIES, Category } from '../data/repository';
import { calculateEqualSplit, validateCustomSplit, simplifyDebts, generateUpiUrl, Debt } from '../lib/splits';
import { formatPaise, parseRupeesToPaise } from '../lib/money';
import { getTodayIST, formatDisplayDate } from '../lib/dates';
import { CategoryBadge } from '../components/CategoryBadge';
import { shareContent } from '../lib/native';
import {
  Users,
  Plus,
  CheckCircle2,
  ExternalLink,
  Receipt,
  UserPlus,
  X,
  CreditCard,
  QrCode,
  Copy,
  Check,
  Share2,
} from 'lucide-react';

export const Groups: React.FC = () => {
  const { repository, userId, refreshData } = useRepository();

  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [groupExpensesWithSplits, setGroupExpensesWithSplits] = useState<{ expense: Expense; splits: Split[] }[]>([]);

  // Modals
  const [showCreateGroupModal, setShowCreateGroupModal] = useState<boolean>(false);
  const [showAddExpenseModal, setShowAddExpenseModal] = useState<boolean>(false);
  const [showUpiModal, setShowUpiModal] = useState<{ url: string; payeeName: string; amountPaise: bigint; vpa: string } | null>(null);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  // Create Group Form
  const [newGroupName, setNewGroupName] = useState<string>('');
  const [newMemberNames, setNewMemberNames] = useState<string[]>(['']);

  // Add Group Expense Form
  const [expAmount, setExpAmount] = useState<string>('');
  const [expCategory, setExpCategory] = useState<Category>('Food');
  const [expNote, setExpNote] = useState<string>('');
  const [expDate, setExpDate] = useState<string>(getTodayIST());
  const [splitMode, setSplitMode] = useState<'equal' | 'custom'>('equal');
  const [customShares, setCustomShares] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const loadGroups = async () => {
    try {
      const userGroups = await repository.getGroups(userId);
      setGroups(userGroups);
      if (userGroups.length > 0 && !selectedGroupId) {
        setSelectedGroupId(userGroups[0].id);
      }
    } catch (err) {
      console.error('Failed to load groups:', err);
    }
  };

  useEffect(() => {
    loadGroups();
  }, [repository, userId]);

  useEffect(() => {
    if (!selectedGroupId) return;

    async function loadGroupDetails() {
      try {
        const members = await repository.getGroupMembers(selectedGroupId!);
        setGroupMembers(members);

        const expData = await repository.getGroupExpenses(selectedGroupId!);
        setGroupExpensesWithSplits(expData);
      } catch (err) {
        console.error('Failed to load group details:', err);
      }
    }
    loadGroupDetails();
  }, [selectedGroupId, repository]);

  // Compute Balances and Transfers using debt simplification
  const simplifiedTransfers = useMemo(() => {
    if (!groupMembers.length || !groupExpensesWithSplits.length) return [];

    const debts: Debt[] = [];

    for (const { expense, splits } of groupExpensesWithSplits) {
      const payerMember = groupMembers.find(m => m.user_id === expense.user_id);
      if (!payerMember) continue;

      for (const split of splits) {
        if (!split.settled && split.member_id !== payerMember.id && split.share_paise > 0n) {
          debts.push({
            from: split.member_id,
            to: payerMember.id,
            amountPaise: split.share_paise,
          });
        }
      }
    }

    const memberIds = groupMembers.map(m => m.id);
    return simplifyDebts(memberIds, debts);
  }, [groupMembers, groupExpensesWithSplits]);

  const memberNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of groupMembers) {
      map.set(m.id, m.display_name);
    }
    return map;
  }, [groupMembers]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    const validMembers: { userId: string | null; displayName: string }[] = newMemberNames
      .map(n => n.trim())
      .filter(n => n.length > 0)
      .map(displayName => ({
        userId: null,
        displayName,
      }));

    validMembers.unshift({
      userId,
      displayName: 'You',
    });

    try {
      const { group } = await repository.createGroup(
        { name: newGroupName.trim(), created_by: userId },
        validMembers
      );
      setNewGroupName('');
      setNewMemberNames(['']);
      setShowCreateGroupModal(false);
      await loadGroups();
      setSelectedGroupId(group.id);
      await refreshData();
    } catch (err) {
      console.error('Failed to create group:', err);
    }
  };

  const handleSaveGroupExpense = async () => {
    const paise = parseRupeesToPaise(expAmount);
    if (paise <= 0n) {
      setFormError('Amount must be greater than ₹0');
      return;
    }
    if (!selectedGroupId || groupMembers.length === 0) return;

    let splitsPayload: { member_id: string; share_paise: bigint; settled: boolean; settled_on: string | null }[] = [];

    if (splitMode === 'equal') {
      const shares = calculateEqualSplit(paise, groupMembers.length);
      splitsPayload = groupMembers.map((m, idx) => ({
        member_id: m.id,
        share_paise: shares[idx],
        settled: m.user_id === userId,
        settled_on: m.user_id === userId ? expDate : null,
      }));
    } else {
      const sharesArray: bigint[] = [];
      for (const m of groupMembers) {
        const val = customShares[m.id] || '0';
        sharesArray.push(parseRupeesToPaise(val));
      }

      if (!validateCustomSplit(paise, sharesArray)) {
        setFormError('Sum of custom member shares must exactly equal the total expense amount!');
        return;
      }

      splitsPayload = groupMembers.map((m, idx) => ({
        member_id: m.id,
        share_paise: sharesArray[idx],
        settled: m.user_id === userId,
        settled_on: m.user_id === userId ? expDate : null,
      }));
    }

    try {
      await repository.addExpense(
        {
          user_id: userId,
          amount_paise: paise,
          category: expCategory,
          note: expNote.trim(),
          spent_on: expDate,
          group_id: selectedGroupId,
          import_hash: null,
        },
        splitsPayload
      );

      setShowAddExpenseModal(false);
      setExpAmount('');
      setExpNote('');
      setCustomShares({});
      setFormError(null);

      const members = await repository.getGroupMembers(selectedGroupId);
      setGroupMembers(members);
      const expData = await repository.getGroupExpenses(selectedGroupId);
      setGroupExpensesWithSplits(expData);
      await refreshData();
    } catch (err) {
      console.error('Failed to add group expense:', err);
      setFormError('Failed to save group expense');
    }
  };

  const handleSettleSplit = async (splitId: string) => {
    try {
      await repository.settleSplit(splitId, getTodayIST());
      if (selectedGroupId) {
        const expData = await repository.getGroupExpenses(selectedGroupId);
        setGroupExpensesWithSplits(expData);
      }
      await refreshData();
    } catch (err) {
      console.error('Failed to settle split:', err);
    }
  };

  const handleGenerateUpi = (payeeName: string, amountPaise: bigint) => {
    const dummyVpa = `${payeeName.toLowerCase().replace(/\s+/g, '')}@okaxis`;
    const upiUrl = generateUpiUrl({
      vpa: dummyVpa,
      payeeName,
      amountPaise,
      note: 'PocketProof expense settle-up',
    });
    setCopiedLink(false);
    setShowUpiModal({ url: upiUrl, payeeName, amountPaise, vpa: dummyVpa });
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
            <Users size={18} />
          </div>
          <h1 className="text-lg font-bold text-white">Groups & Splits</h1>
        </div>
        <button
          onClick={() => setShowCreateGroupModal(true)}
          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
        >
          <Plus size={14} />
          <span>New Group</span>
        </button>
      </div>

      {/* Group Selector Pill Bar */}
      {groups.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {groups.map(g => (
            <button
              key={g.id}
              onClick={() => setSelectedGroupId(g.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all active:scale-95 ${
                selectedGroupId === g.id
                  ? 'bg-indigo-500 text-white shadow-md shadow-indigo-500/20'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {g.name}
            </button>
          ))}
        </div>
      )}

      {groups.length === 0 ? (
        <div className="bg-slate-800/40 border border-slate-800 rounded-3xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-400 mx-auto flex items-center justify-center">
            <Users size={24} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">No Groups Yet</h3>
            <p className="text-xs text-slate-400 mt-1">
              Create a group for flatmates, trips, or canteen splits to calculate fair balances.
            </p>
          </div>
          <button
            onClick={() => setShowCreateGroupModal(true)}
            className="px-4 py-2 bg-indigo-500 hover:bg-indigo-400 active:scale-95 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 transition-all"
          >
            <Plus size={14} />
            <span>Create First Group</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Settle-up Balances Card */}
          <div className="bg-gradient-to-b from-slate-800/90 to-slate-800/70 border border-slate-700/80 rounded-3xl p-5 shadow-xl space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                <CreditCard size={15} className="text-indigo-400" />
                <span>Simplified Settle-up</span>
              </span>
              <span className="text-[10px] text-slate-400 font-medium bg-slate-900/60 px-2 py-0.5 rounded-full border border-slate-700/50">
                {simplifiedTransfers.length} transfers needed
              </span>
            </div>

            {simplifiedTransfers.length === 0 ? (
              <div className="py-4 text-center">
                <CheckCircle2 size={28} className="text-emerald-400 mx-auto mb-1.5 animate-bounce" />
                <span className="text-xs font-bold text-emerald-300 block">All Settled Up!</span>
                <span className="text-[11px] text-slate-400">Nobody in this group owes any money.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {simplifiedTransfers.map((t, idx) => {
                  const fromName = memberNameMap.get(t.from) || 'Member';
                  const toName = memberNameMap.get(t.to) || 'Member';
                  return (
                    <div
                      key={idx}
                      className="bg-slate-900/85 border border-slate-800 rounded-2xl p-3.5 flex items-center justify-between transition-colors hover:border-slate-700"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 text-xs">
                          <strong className="text-white font-bold">{fromName}</strong>
                          <span className="text-slate-400 text-[11px]">owes</span>
                          <strong className="text-white font-bold">{toName}</strong>
                        </div>
                        <span className="text-base font-black text-emerald-400 block mt-0.5 font-mono">
                          {formatPaise(t.amountPaise)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleGenerateUpi(toName, t.amountPaise)}
                          className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 active:scale-95 text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all border border-emerald-500/30"
                        >
                          <QrCode size={14} />
                          <span>Pay UPI</span>
                        </button>

                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Group Expenses Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <Receipt size={16} className="text-slate-400" />
                <span>Group Expenses</span>
              </h3>
              <button
                onClick={() => {
                  setShowAddExpenseModal(true);
                  setFormError(null);
                }}
                className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all shadow-md shadow-emerald-500/10"
              >
                <Plus size={14} />
                <span>Add Expense</span>
              </button>

            </div>

            {groupExpensesWithSplits.length === 0 ? (
              <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center text-xs text-slate-400">
                No shared expenses in this group yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                {groupExpensesWithSplits.map(({ expense, splits }) => (
                  <div
                    key={expense.id}
                    className="bg-slate-800/60 border border-slate-800 rounded-2xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CategoryBadge category={expense.category} size="sm" />
                        <div>
                          <span className="text-xs font-bold text-white block">
                            {expense.note || expense.category}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDisplayDate(expense.spent_on)}
                          </span>
                        </div>
                      </div>
                      <span className="text-sm font-black text-white font-mono">
                        {formatPaise(expense.amount_paise)}
                      </span>
                    </div>

                    {/* Member Splits List */}
                    <div className="pt-2 border-t border-slate-700/40 space-y-1.5 text-xs">
                      {splits.map(s => {
                        const mName = memberNameMap.get(s.member_id) || 'Member';
                        return (
                          <div key={s.id} className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-300">{mName}</span>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-white font-mono">
                                {formatPaise(s.share_paise)}
                              </span>
                              {s.settled ? (
                                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-full border border-emerald-500/20">
                                  Settled
                                </span>
                              ) : (
                                <button
                                  onClick={() => handleSettleSplit(s.id)}
                                  className="text-[10px] font-bold text-amber-300 hover:text-white bg-amber-500/20 hover:bg-amber-500/30 active:scale-95 px-2.5 py-0.5 rounded-full transition-all border border-amber-500/30"
                                >
                                  Mark Settled
                                </button>

                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Group Modal */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Create New Group</h3>
              <button
                onClick={() => setShowCreateGroupModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>

            </div>

            <form onSubmit={handleCreateGroup} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Flat 302, Goa Trip, Hostel Canteen"
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Add Friends / Members (No account required)
                </label>
                <div className="space-y-2">
                  {newMemberNames.map((name, i) => (
                    <input
                      key={i}
                      type="text"
                      placeholder={`Friend ${i + 1} name`}
                      value={name}
                      onChange={e => {
                        const next = [...newMemberNames];
                        next[i] = e.target.value;
                        setNewMemberNames(next);
                      }}
                      className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-indigo-500"
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setNewMemberNames([...newMemberNames, ''])}
                    className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 pt-1"
                  >
                    <UserPlus size={14} />
                    <span>+ Add another friend</span>
                  </button>

                </div>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateGroupModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md shadow-indigo-600/20 active:scale-95 transition-all"
                >
                  Create Group
                </button>

              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Group Expense Modal */}
      {showAddExpenseModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3.5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Add Group Expense</h3>
              <button
                onClick={() => setShowAddExpenseModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>

            </div>

            {formError && (
              <div className="p-2.5 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-300 text-xs">
                {formError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Total Amount (₹)</label>
                <input
                  type="number"
                  placeholder="0"
                  value={expAmount}
                  onChange={e => setExpAmount(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Category</label>
                <select
                  value={expCategory}
                  onChange={e => setExpCategory(e.target.value as Category)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  {ALL_CATEGORIES.map(c => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Note</label>
                <input
                  type="text"
                  placeholder="e.g. Domino's pizza, Groceries, Uber"
                  value={expNote}
                  onChange={e => setExpNote(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Date</label>
                <input
                  type="date"
                  value={expDate}
                  onChange={e => setExpDate(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Split Mode Selector */}
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Split Method</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSplitMode('equal')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                      splitMode === 'equal'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    Split Equally
                  </button>

                  <button
                    type="button"
                    onClick={() => setSplitMode('custom')}
                    className={`py-2 rounded-xl text-xs font-bold border transition-colors ${
                      splitMode === 'custom'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    Custom Amounts
                  </button>

                </div>
              </div>

              {/* Custom Shares Inputs if active */}
              {splitMode === 'custom' && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <span className="text-[11px] text-slate-400 block font-semibold">
                    Member Shares (₹)
                  </span>
                  {groupMembers.map(m => (
                    <div key={m.id} className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-300 truncate max-w-[150px]">
                        {m.display_name}
                      </span>
                      <input
                        type="number"
                        placeholder="0"
                        value={customShares[m.id] || ''}
                        onChange={e =>
                          setCustomShares({ ...customShares, [m.id]: e.target.value })
                        }
                        className="w-24 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-right text-white font-bold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddExpenseModal(false)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleSaveGroupExpense}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold shadow-md shadow-emerald-500/20 active:scale-95 transition-all"
              >
                Save Group Expense
              </button>

            </div>
          </div>
        </div>
      )}

      {/* UPI QR & Deep-link Modal */}
      {showUpiModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 space-y-4 text-center">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <QrCode size={16} className="text-emerald-400" />
                <span>Scan or Tap to Settle</span>
              </h3>
              <button
                onClick={() => setShowUpiModal(null)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>

            </div>

            {/* Visual Clean QR Graphic Placeholder / Code Card */}
            <div className="bg-white p-4 rounded-3xl w-44 h-44 mx-auto flex flex-col items-center justify-center shadow-xl border-4 border-emerald-500/40">
              <div className="w-full h-full border-2 border-dashed border-slate-400 rounded-2xl flex flex-col items-center justify-center p-2 text-slate-800">
                <QrCode size={48} className="text-slate-900 mb-1" />
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">Scan via UPI</span>
                <span className="text-[9px] text-slate-600 font-bold">{showUpiModal.vpa}</span>
              </div>
            </div>

            <div className="bg-slate-800/80 rounded-2xl p-3 border border-slate-700">
              <span className="text-[11px] text-slate-400 block">Transfer to {showUpiModal.payeeName}</span>
              <span className="text-2xl font-black text-emerald-400 block font-mono">
                {formatPaise(showUpiModal.amountPaise)}
              </span>
            </div>

            <div className="space-y-2 pt-1">
              <a
                href={showUpiModal.url}
                className="w-full py-3 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 active:scale-95 transition-all"
              >
                <ExternalLink size={15} />
                <span>Open in GPay / PhonePe / Paytm</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(showUpiModal.url);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2500);
                }}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all border border-slate-700"
              >
                {copiedLink ? (
                  <>
                    <Check size={14} className="text-emerald-400" />
                    <span className="text-emerald-400">Copied to Clipboard!</span>
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    <span>Copy UPI Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  shareContent(
                    'PocketProof Settle-Up Request',
                    `Hey! Here is the UPI settlement link of ${formatPaise(showUpiModal.amountPaise)} for ${showUpiModal.payeeName} on PocketProof:\n${showUpiModal.url}`
                  );
                }}
                className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-300 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all border border-slate-700"
              >
                <Share2 size={14} className="text-emerald-400" />
                <span>Share via WhatsApp / Apps</span>
              </button>

            </div>
          </div>
        </div>
      )}
    </div>
  );
};
