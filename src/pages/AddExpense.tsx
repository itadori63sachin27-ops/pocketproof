import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepository } from '../context/RepositoryContext';
import { Category, ALL_CATEGORIES, Group, GroupMember } from '../data/repository';
import { CATEGORY_ICONS } from '../components/CategoryBadge';
import { parseRupeesToPaise, formatPaise } from '../lib/money';
import { getTodayIST } from '../lib/dates';
import { calculateEqualSplit } from '../lib/splits';
import { triggerHaptic } from '../lib/native';
import { Check, ArrowLeft, Users, Calendar, AlignLeft, Delete, Sparkles } from 'lucide-react';

export const AddExpense: React.FC = () => {
  const navigate = useNavigate();
  const { repository, userId, refreshData } = useRepository();

  const [amountStr, setAmountStr] = useState<string>('');
  const [category, setCategory] = useState<Category>('Food');
  const [note, setNote] = useState<string>('');
  const [spentOn, setSpentOn] = useState<string>(getTodayIST());

  // Split state
  const [isSplit, setIsSplit] = useState<boolean>(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string>('');
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Load groups if available
  useEffect(() => {
    async function loadGroups() {
      try {
        const userGroups = await repository.getGroups(userId);
        setGroups(userGroups);
        if (userGroups.length > 0) {
          setSelectedGroupId(userGroups[0].id);
        }
      } catch (err) {
        console.error('Failed to load groups:', err);
      }
    }
    loadGroups();
  }, [repository, userId]);

  // Load members when selected group changes
  useEffect(() => {
    if (!selectedGroupId) {
      setGroupMembers([]);
      return;
    }
    async function loadMembers() {
      try {
        const members = await repository.getGroupMembers(selectedGroupId);
        setGroupMembers(members);
      } catch (err) {
        console.error('Failed to load group members:', err);
      }
    }
    loadMembers();
  }, [selectedGroupId, repository]);

  const handleKeyPress = (char: string) => {
    if (char === 'backspace') {
      triggerHaptic('medium');
      setAmountStr(prev => prev.slice(0, -1));
      return;
    }
    if (char === '.' && amountStr.includes('.')) return;
    if (amountStr.length >= 8) return;
    triggerHaptic('light');
    setAmountStr(prev => prev + char);
  };

  const handleSave = async () => {
    const paise = parseRupeesToPaise(amountStr);
    if (paise <= 0n) {
      setErrorMsg('Please enter an amount greater than 0');
      return;
    }

    setIsSaving(true);
    setErrorMsg(null);

    try {
      if (isSplit && selectedGroupId && groupMembers.length > 0) {
        // Calculate equal split shares
        const shares = calculateEqualSplit(paise, groupMembers.length);
        const splits = groupMembers.map((m, idx) => ({
          member_id: m.id,
          share_paise: shares[idx],
          settled: m.user_id === userId,
          settled_on: m.user_id === userId ? spentOn : null,
        }));

        await repository.addExpense(
          {
            user_id: userId,
            amount_paise: paise,
            category,
            note: note.trim(),
            spent_on: spentOn,
            group_id: selectedGroupId,
            import_hash: null,
          },
          splits
        );
      } else {
        // Personal expense
        await repository.addExpense({
          user_id: userId,
          amount_paise: paise,
          category,
          note: note.trim(),
          spent_on: spentOn,
          group_id: null,
          import_hash: null,
        });
      }

      await refreshData();
      triggerHaptic('success');
      navigate('/');
    } catch (err) {
      console.error('Failed to save expense:', err);
      setErrorMsg('Failed to save expense. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 pb-12 animate-fade-in">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => navigate(-1)}
          className="w-10 h-10 rounded-2xl bg-slate-800 text-slate-300 flex items-center justify-center hover:bg-slate-700 active:scale-90 transition-transform"
        >
          <ArrowLeft size={18} />
        </button>
        <div className="text-center">
          <h1 className="text-base font-extrabold text-white">Add Expense</h1>
          <span className="text-[10px] text-slate-400 font-medium">Quick 5-Second Entry</span>
        </div>
        <div className="w-10" />
      </div>

      {errorMsg && (
        <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-2xl text-rose-300 text-xs flex items-center gap-2 animate-bounce">
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1) Huge Amount Display with Focus Glow */}
      <div className="bg-gradient-to-b from-slate-800/90 to-slate-800/60 border border-slate-700/80 rounded-3xl p-6 text-center shadow-xl relative overflow-hidden">
        <div className="absolute inset-0 bg-emerald-500/5 blur-xl pointer-events-none" />
        <span className="text-xs font-semibold text-slate-400 block mb-1 uppercase tracking-wider">
          Amount to Log
        </span>
        <div className="flex items-baseline justify-center gap-1.5 relative z-10">
          <span className="text-2xl font-black text-emerald-400">₹</span>
          <span className="text-5xl font-black text-white tracking-tight min-h-[58px] font-mono">
            {amountStr || '0'}
          </span>
        </div>
      </div>

      {/* 2) Category Chips (Tactile Spring Bounce) */}
      <div>
        <div className="flex items-center justify-between px-1 mb-2">
          <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Category</span>
          <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
            <Sparkles size={11} /> {category}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {ALL_CATEGORIES.map(cat => {
            const Icon = CATEGORY_ICONS[cat];
            const isSelected = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setCategory(cat);
                }}
                className={`py-2.5 px-1.5 rounded-2xl flex flex-col items-center gap-1 border text-xs font-medium transition-all duration-150 active:scale-90 ${
                  isSelected
                    ? 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 border-emerald-300 font-extrabold shadow-lg shadow-emerald-500/25 scale-[1.02]'
                    : 'bg-slate-800/70 text-slate-300 border-slate-700/70 hover:bg-slate-800 active:bg-slate-700'
                }`}
              >
                <Icon size={17} strokeWidth={isSelected ? 2.5 : 2} />
                <span className="truncate max-w-full text-[11px]">{cat}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3) Numeric Keypad for Rapid Input with Spring Touch Feedback */}
      <div className="grid grid-cols-3 gap-2.5 bg-slate-900/80 p-3 rounded-3xl border border-slate-800 shadow-inner">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map(num => (
          <button
            key={num}
            type="button"
            onClick={() => handleKeyPress(num)}
            className="h-13 py-3 rounded-2xl bg-slate-800/80 hover:bg-slate-800 active:bg-slate-700 active:scale-95 font-extrabold text-xl text-white border border-slate-700/50 transition-all duration-100 flex items-center justify-center shadow-sm select-none"
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleKeyPress('backspace')}
          className="h-13 py-3 rounded-2xl bg-slate-800/80 hover:bg-slate-800 active:bg-rose-500/20 active:scale-95 font-bold text-slate-300 border border-slate-700/50 flex items-center justify-center transition-all duration-100 shadow-sm"
        >
          <Delete size={22} className="text-slate-300 hover:text-white" />
        </button>
      </div>

      {/* 4) Optional Note & Date */}
      <div className="space-y-2.5 bg-slate-800/60 border border-slate-800 rounded-3xl p-3.5">
        <div className="flex items-center gap-2.5 px-3 py-2 bg-slate-900/70 rounded-2xl border border-slate-700/60 focus-within:border-emerald-500 transition-colors">
          <AlignLeft size={16} className="text-slate-400 shrink-0" />
          <input
            type="text"
            placeholder="Note (e.g. Swiggy, Canteen thali, Metro)"
            value={note}
            onChange={e => setNote(e.target.value)}
            className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2.5 px-3 py-2 bg-slate-900/70 rounded-2xl border border-slate-700/60 focus-within:border-emerald-500 transition-colors">
          <Calendar size={16} className="text-slate-400 shrink-0" />
          <input
            type="date"
            value={spentOn}
            onChange={e => setSpentOn(e.target.value)}
            className="w-full bg-transparent text-xs text-white focus:outline-none"
          />
        </div>
      </div>

      {/* 5) Split with Group Toggle */}
      {groups.length > 0 && (
        <div className="bg-slate-800/60 border border-slate-800 rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                <Users size={16} />
              </div>
              <div>
                <span className="text-xs font-bold text-white block">Split with Group</span>
                <span className="text-[10px] text-slate-400">Share dinner/groceries with friends</span>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={isSplit}
                onChange={e => setIsSplit(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          {isSplit && (
            <div className="pt-2 border-t border-slate-700/50 space-y-2 animate-fade-in">
              <label className="text-[11px] text-slate-400 block font-medium">Select Group</label>
              <select
                value={selectedGroupId}
                onChange={e => setSelectedGroupId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                {groups.map(g => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              {groupMembers.length > 0 && amountStr && (
                <div className="bg-slate-900/90 p-3 rounded-2xl border border-slate-800 text-[11px] text-slate-300 flex items-center justify-between">
                  <span className="font-semibold text-emerald-400">Equal Split Preview:</span>
                  <span className="font-bold text-white">
                    {formatPaise(calculateEqualSplit(parseRupeesToPaise(amountStr), groupMembers.length)[0])} each ({groupMembers.length} members)
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 6) High-Feedback Save Button */}
      <button
        type="button"
        disabled={isSaving}
        onClick={handleSave}
        className="w-full py-4 bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 active:scale-95 text-slate-950 font-black text-sm rounded-2xl shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 transition-all disabled:opacity-50"
      >
        <Check size={20} strokeWidth={3} />
        <span>{isSaving ? 'Logging Expense...' : 'Save Expense'}</span>
      </button>
    </div>
  );
};
