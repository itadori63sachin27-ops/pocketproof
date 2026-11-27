import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepository } from '../context/RepositoryContext';
import { parseRupeesToPaise } from '../lib/money';
import { daysBetween } from '../lib/dates';
import {
  Settings as SettingsIcon,
  Shield,
  Download,
  RotateCcw,
  Trash2,
  Check,
  AlertCircle,
  FileText,
  LogIn,
  LogOut,
} from 'lucide-react';

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const {
    profile,
    setProfile,
    isDemoMode,
    userEmail,
    resetDemoData,
    signOut,
    repository,
    userId,
    refreshData,
  } = useRepository();

  const [allowanceStr, setAllowanceStr] = useState<string>('');
  const [cycleStart, setCycleStart] = useState<string>('');
  const [nextAllowanceDate, setNextAllowanceDate] = useState<string>('');
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      const whole = profile.allowance_paise / 100n;
      setAllowanceStr(whole.toString());
      setCycleStart(profile.cycle_start);
      setNextAllowanceDate(profile.next_allowance_date);
    }
  }, [profile]);

  const handleUpdateCycle = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = parseRupeesToPaise(allowanceStr);

    if (paise <= 0n) {
      setSaveError('Allowance must be greater than ₹0');
      return;
    }

    if (daysBetween(cycleStart, nextAllowanceDate) <= 0) {
      setSaveError('Next allowance date must be after cycle start date');
      return;
    }

    try {
      if (profile) {
        await setProfile({
          ...profile,
          allowance_paise: paise,
          cycle_start: cycleStart,
          next_allowance_date: nextAllowanceDate,
        });
        setSaveSuccess(true);
        setSaveError(null);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to update profile cycle:', err);
      setSaveError('Failed to save settings');
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await repository.exportAllData(userId);
      // Format BigInt as string for JSON serialization
      const jsonString = JSON.stringify(
        data,
        (_key, value) => (typeof value === 'bigint' ? value.toString() : value),
        2
      );
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pocketproof-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export JSON:', err);
    }
  };

  const handleExportCsv = async () => {
    try {
      const exps = await repository.getExpenses(userId);
      const headers = ['Date', 'Category', 'Amount (Paise)', 'Amount (Rupees)', 'Note', 'Split Group ID'];
      const rows = exps.map(e => [
        e.spent_on,
        e.category,
        e.amount_paise.toString(),
        (Number(e.amount_paise) / 100).toFixed(2),
        `"${e.note.replace(/"/g, '""')}"`,
        e.group_id || '',
      ]);

      const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pocketproof-expenses-${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV:', err);
    }
  };

  const handleDeleteData = async () => {
    if (window.confirm('Are you sure you want to delete all your account data? This cannot be undone.')) {
      try {
        await repository.deleteAccountData(userId);
        await refreshData();
        alert('All local account data has been wiped.');
        navigate('/onboarding');
      } catch (err) {
        console.error('Failed to delete data:', err);
      }
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Top Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-8 h-8 rounded-xl bg-slate-800 text-slate-300 flex items-center justify-center">
            <SettingsIcon size={18} />
          </div>
          <h1 className="text-lg font-bold text-white">Settings & Data</h1>
        </div>
        <p className="text-xs text-slate-400">
          Configure allowance cycle, manage backups, and review privacy.
        </p>
      </div>

      {/* Mode / User Info Banner */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-2xl p-3.5 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-white block">
            {isDemoMode ? 'Demo Workspace' : `Account: ${userEmail || 'Logged in'}`}
          </span>
          <span className="text-[10px] text-slate-400">
            {isDemoMode ? 'Running in-memory on sample student data' : 'Synced with Supabase Postgres'}
          </span>
        </div>
        {isDemoMode ? (
          <button
            onClick={() => navigate('/auth')}
            className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1 transition-colors"
          >
            <LogIn size={13} />
            <span>Sign In</span>
          </button>
        ) : (
          <button
            onClick={signOut}
            className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs rounded-xl flex items-center gap-1 transition-colors"
          >
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        )}
      </div>

      {/* Cycle Configuration Form */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-lg space-y-4">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider">
          Allowance & Cycle Boundaries
        </h3>

        {saveSuccess && (
          <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-1.5">
            <Check size={14} />
            <span>Cycle boundaries updated successfully!</span>
          </div>
        )}

        {saveError && (
          <div className="p-2.5 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300 flex items-center gap-1.5">
            <AlertCircle size={14} />
            <span>{saveError}</span>
          </div>
        )}

        <form onSubmit={handleUpdateCycle} className="space-y-3">
          <div>
            <label className="text-[11px] text-slate-400 block mb-1">Monthly Allowance (₹)</label>
            <input
              type="number"
              value={allowanceStr}
              onChange={e => setAllowanceStr(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Cycle Start</label>
              <input
                type="date"
                value={cycleStart}
                onChange={e => setCycleStart(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400 block mb-1">Next Allowance</label>
              <input
                type="date"
                value={nextAllowanceDate}
                onChange={e => setNextAllowanceDate(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 transition-colors"
          >
            <Check size={14} strokeWidth={2.5} />
            <span>Save Cycle Changes</span>
          </button>
        </form>
      </div>

      {/* Export All Data */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-3xl p-5 shadow-lg space-y-3">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <Download size={14} className="text-teal-400" />
          <span>Export Your Data</span>
        </h3>
        <p className="text-[11px] text-slate-400">
          Download a complete backup of all your personal expenses, groups, splits, and settings.
        </p>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleExportJson}
            className="py-2.5 px-3 bg-slate-700/80 hover:bg-slate-700 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            <FileText size={14} />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="py-2.5 px-3 bg-slate-700/80 hover:bg-slate-700 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Plain Privacy Note (Required) */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 border border-emerald-500/30 rounded-3xl p-5 shadow-lg space-y-2.5">
        <div className="flex items-center gap-2">
          <Shield size={18} className="text-emerald-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">Privacy Guarantee</h3>
        </div>
        <p className="text-xs text-slate-300 font-medium leading-relaxed">
          "No SMS access, no bank linking, no data sold or shared."
        </p>
        <p className="text-[11px] text-slate-400 leading-relaxed">
          Your statement CSV files are decoded locally in your device's memory. We do not store service-role keys or sell your spending data.
        </p>
      </div>

      {/* Danger Zone */}
      <div className="bg-rose-950/20 border border-rose-900/40 rounded-3xl p-5 space-y-3">
        <span className="text-xs font-bold text-rose-300 uppercase tracking-wider block">
          Data Management
        </span>

        {isDemoMode && (
          <button
            type="button"
            onClick={resetDemoData}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded-xl flex items-center justify-center gap-1.5 transition-colors border border-slate-700"
          >
            <RotateCcw size={14} />
            <span>Reset Demo Data to Initial Seed</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleDeleteData}
          className="w-full py-2.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors border border-rose-600/30"
        >
          <Trash2 size={14} />
          <span>Clear Account Data</span>
        </button>
      </div>
    </div>
  );
};
