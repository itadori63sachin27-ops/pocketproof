import React, { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useRepository } from '../context/RepositoryContext';
import { RunwayCard } from '../components/RunwayCard';
import { CategoryBadge } from '../components/CategoryBadge';
import { Expense } from '../data/repository';
import { formatPaise } from '../lib/money';
import { formatDisplayDate } from '../lib/dates';
import {
  Plus,
  Zap,
  Users,
  FileSpreadsheet,
  ArrowRight,
  Receipt,
} from 'lucide-react';

export const Home: React.FC = () => {
  const { runway, ledger, repository, userId, isLoading } = useRepository();
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);

  useEffect(() => {
    let isMounted = true;
    async function loadRecent() {
      try {
        const exps = await repository.getExpenses(userId);
        if (isMounted) {
          setRecentExpenses(exps.slice(0, 5));
        }
      } catch (err) {
        console.error('Failed to load recent expenses:', err);
      }
    }
    loadRecent();
    return () => {
      isMounted = false;
    };
  }, [repository, userId]);

  if (isLoading || !runway || !ledger) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-64 rounded-3xl bg-slate-800" />
        <div className="h-24 rounded-2xl bg-slate-800" />
        <div className="h-48 rounded-2xl bg-slate-800" />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-6">
      {/* 1) Big Runway Card */}
      <RunwayCard runway={runway} expectedBack={ledger.expectedBack} />

      {/* 2) Quick Action Shortcuts */}
      <div className="grid grid-cols-2 gap-3">
        <NavLink
          to="/afford"
          className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-2xl p-3.5 flex flex-col justify-between group transition-all active:scale-[0.98]"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center mb-2 group-hover:bg-amber-500 group-hover:text-slate-950 transition-colors">
            <Zap size={18} />
          </div>
          <div>
            <span className="text-sm font-bold text-white block">Can I afford this?</span>
            <span className="text-[11px] text-slate-400">Live purchase verdict</span>
          </div>
        </NavLink>

        <NavLink
          to="/groups"
          className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700/60 rounded-2xl p-3.5 flex flex-col justify-between group transition-all active:scale-[0.98]"
        >
          <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center mb-2 group-hover:bg-indigo-500 group-hover:text-slate-950 transition-colors">
            <Users size={18} />
          </div>
          <div>
            <span className="text-sm font-bold text-white block">Split with Friends</span>
            <span className="text-[11px] text-slate-400">UPI settle-up</span>
          </div>
        </NavLink>
      </div>

      {/* 3) Cash Breakdown Card */}
      <div className="bg-slate-800/60 border border-slate-800 rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Cycle Cash View
          </span>
          <NavLink to="/insights" className="text-xs text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium">
            <span>Insights</span>
            <ArrowRight size={12} />
          </NavLink>
        </div>

        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between py-1">
            <span className="text-slate-300">Total Cash In (Allowance + Income)</span>
            <span className="font-bold text-emerald-400">+{formatPaise(ledger.cashIn)}</span>
          </div>
          <div className="flex items-center justify-between py-1 border-t border-slate-700/40">
            <span className="text-slate-300">Total Cash Out (Paid)</span>
            <span className="font-bold text-slate-200">-{formatPaise(ledger.cashOut)}</span>
          </div>
          {ledger.youOweUnsettled > 0n && (
            <div className="flex items-center justify-between py-1 border-t border-slate-700/40 text-rose-300">
              <span>Unsettled Splits You Owe</span>
              <span className="font-bold">-{formatPaise(ledger.youOweUnsettled)}</span>
            </div>
          )}
          <div className="flex items-center justify-between py-1.5 border-t border-slate-700 font-bold text-sm">
            <span className="text-white">Net Available Cash</span>
            <span className={ledger.available < 0n ? 'text-rose-400' : 'text-emerald-400'}>
              {formatPaise(ledger.available)}
            </span>
          </div>
        </div>
      </div>

      {/* 4) Recent Activity Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
            <Receipt size={16} className="text-slate-400" />
            <span>Recent Activity</span>
          </h3>
          <NavLink
            to="/history"
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1 font-medium"
          >
            <span>View all</span>
            <ArrowRight size={13} />
          </NavLink>
        </div>

        {recentExpenses.length === 0 ? (
          <div className="bg-slate-800/40 border border-slate-800 rounded-2xl p-6 text-center">
            <p className="text-sm text-slate-400">No expenses logged yet this cycle.</p>
            <NavLink
              to="/add"
              className="mt-3 inline-flex items-center gap-1.5 bg-emerald-500 text-slate-950 font-bold text-xs px-3.5 py-2 rounded-xl hover:bg-emerald-400"
            >
              <Plus size={14} />
              <span>Log first expense</span>
            </NavLink>
          </div>
        ) : (
          <div className="space-y-2">
            {recentExpenses.map(exp => (
              <div
                key={exp.id}
                className="bg-slate-800/60 border border-slate-800/80 rounded-2xl p-3 flex items-center justify-between hover:bg-slate-800/90 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <CategoryBadge category={exp.category} size="sm" />
                  <div>
                    <span className="text-xs font-semibold text-white block">
                      {exp.note || exp.category}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {formatDisplayDate(exp.spent_on)}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-white block">
                    {formatPaise(exp.amount_paise)}
                  </span>
                  {exp.group_id && (
                    <span className="text-[9px] text-indigo-400 font-medium">Split</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5) Statement Import CTA Card */}
      <NavLink
        to="/import"
        className="bg-gradient-to-r from-slate-800 to-slate-800/90 border border-slate-700/60 rounded-2xl p-4 flex items-center justify-between hover:border-slate-600 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-400 flex items-center justify-center">
            <FileSpreadsheet size={20} />
          </div>
          <div>
            <span className="text-sm font-bold text-white block">Import Bank / UPI Statement</span>
            <span className="text-[11px] text-slate-400">Upload CSV with auto-categorize & dedupe</span>
          </div>
        </div>
        <ArrowRight size={16} className="text-slate-400" />
      </NavLink>
    </div>
  );
};
