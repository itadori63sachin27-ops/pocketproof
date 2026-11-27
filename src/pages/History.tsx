import React, { useState, useEffect, useMemo } from 'react';
import { useRepository } from '../context/RepositoryContext';
import { Expense, Category, ALL_CATEGORIES } from '../data/repository';
import { CategoryBadge } from '../components/CategoryBadge';
import { formatPaise, parseRupeesToPaise } from '../lib/money';
import { formatDisplayDate, formatFullDate } from '../lib/dates';
import {
  History as HistoryIcon,
  Search,
  Trash2,
  Edit2,
  X,
  Check,
  AlertCircle,
} from 'lucide-react';

export const History: React.FC = () => {
  const { repository, userId, refreshData } = useRepository();

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Edit form state
  const [editAmount, setEditAmount] = useState<string>('');
  const [editCategory, setEditCategory] = useState<Category>('Food');
  const [editNote, setEditNote] = useState<string>('');
  const [editSpentOn, setEditSpentOn] = useState<string>('');

  const loadExpenses = async () => {
    try {
      const all = await repository.getExpenses(userId);
      setExpenses(all);
    } catch (err) {
      console.error('Failed to load expenses:', err);
    }
  };

  useEffect(() => {
    loadExpenses();
  }, [repository, userId]);

  // Filtered and grouped expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter(exp => {
      if (selectedCategory !== 'All' && exp.category !== selectedCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchNote = exp.note.toLowerCase().includes(query);
        const matchCat = exp.category.toLowerCase().includes(query);
        if (!matchNote && !matchCat) return false;
      }
      return true;
    });
  }, [expenses, selectedCategory, searchQuery]);

  // Group by spent_on date
  const groupedExpenses = useMemo(() => {
    const groups: Record<string, Expense[]> = {};
    for (const exp of filteredExpenses) {
      if (!groups[exp.spent_on]) {
        groups[exp.spent_on] = [];
      }
      groups[exp.spent_on].push(exp);
    }
    // Sort date descending
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredExpenses]);

  const handleStartEdit = (exp: Expense) => {
    setEditingExpense(exp);
    const whole = exp.amount_paise / 100n;
    const remainder = exp.amount_paise % 100n;
    setEditAmount(remainder > 0n ? `${whole}.${remainder}` : `${whole}`);
    setEditCategory(exp.category);
    setEditNote(exp.note);
    setEditSpentOn(exp.spent_on);
  };

  const handleSaveEdit = async () => {
    if (!editingExpense) return;
    const paise = parseRupeesToPaise(editAmount);
    if (paise <= 0n) return;

    try {
      await repository.updateExpense(editingExpense.id, {
        amount_paise: paise,
        category: editCategory,
        note: editNote.trim(),
        spent_on: editSpentOn,
      });
      setEditingExpense(null);
      await loadExpenses();
      await refreshData();
    } catch (err) {
      console.error('Failed to update expense:', err);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    try {
      await repository.deleteExpense(deletingId);
      setDeletingId(null);
      await loadExpenses();
      await refreshData();
    } catch (err) {
      console.error('Failed to delete expense:', err);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center">
            <HistoryIcon size={18} />
          </div>
          <h1 className="text-lg font-bold text-white">Expense History</h1>
        </div>
        <span className="text-xs text-slate-400 font-medium">
          {filteredExpenses.length} transactions
        </span>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          placeholder="Search by note or merchant..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="w-full bg-slate-800/80 border border-slate-700 rounded-2xl pl-9 pr-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Category Filter Pills (Horizontal Scroll) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => setSelectedCategory('All')}
          className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
            selectedCategory === 'All'
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
          }`}
        >
          All
        </button>
        {ALL_CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              selectedCategory === cat
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grouped Transaction List */}
      {groupedExpenses.length === 0 ? (
        <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-400">No transactions match your search.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedExpenses.map(([dateStr, items]) => {
            const dayTotal = items.reduce((acc, i) => acc + i.amount_paise, 0n);
            return (
              <div key={dateStr} className="space-y-2">
                {/* Date Header */}
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-bold text-slate-300">
                    {formatDisplayDate(dateStr)} ({formatFullDate(dateStr)})
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    {formatPaise(dayTotal)}
                  </span>
                </div>

                {/* Items in that day */}
                <div className="space-y-1.5">
                  {items.map(exp => (
                    <div
                      key={exp.id}
                      className="bg-slate-800/70 border border-slate-800 rounded-2xl p-3 flex items-center justify-between hover:bg-slate-800 transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <CategoryBadge category={exp.category} size="sm" />
                        <div>
                          <span className="text-xs font-semibold text-white block">
                            {exp.note || exp.category}
                          </span>
                          {exp.group_id && (
                            <span className="text-[10px] text-indigo-400 font-medium">
                              Group Split
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-white">
                          {formatPaise(exp.amount_paise)}
                        </span>
                        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleStartEdit(exp)}
                            className="p-1 hover:bg-slate-700 rounded-lg text-slate-400 hover:text-white"
                            title="Edit expense"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            onClick={() => setDeletingId(exp.id)}
                            className="p-1 hover:bg-rose-500/20 rounded-lg text-slate-400 hover:text-rose-400"
                            title="Delete expense"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal Sheet */}
      {editingExpense && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Edit Expense</h3>
              <button
                onClick={() => setEditingExpense(null)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Amount (₹)</label>
                <input
                  type="text"
                  value={editAmount}
                  onChange={e => setEditAmount(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Category</label>
                <select
                  value={editCategory}
                  onChange={e => setEditCategory(e.target.value as Category)}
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
                  value={editNote}
                  onChange={e => setEditNote(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] text-slate-400 block mb-1">Date</label>
                <input
                  type="date"
                  value={editSpentOn}
                  onChange={e => setEditSpentOn(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingExpense(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <Check size={14} />
                <span>Save Changes</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Sheet */}
      {deletingId && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-slate-900 border border-slate-800 w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertCircle size={20} />
              <h3 className="text-sm font-bold text-white">Delete Expense</h3>
            </div>
            <p className="text-xs text-slate-300">
              Are you sure you want to delete this expense? This action will immediately adjust your runway.
            </p>
            <div className="flex items-center gap-2 pt-2">
              <button
                onClick={() => setDeletingId(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
