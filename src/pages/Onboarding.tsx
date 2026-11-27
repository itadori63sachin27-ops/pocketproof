import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepository } from '../context/RepositoryContext';
import { parseRupeesToPaise } from '../lib/money';
import { getTodayIST, daysBetween } from '../lib/dates';
import { Check } from 'lucide-react';

export const Onboarding: React.FC = () => {
  const navigate = useNavigate();
  const { setProfile, userId } = useRepository();

  const today = getTodayIST();
  const todayParts = today.split('-');
  const year = parseInt(todayParts[0], 10);
  const month = parseInt(todayParts[1], 10);
  const defaultStart = `${year}-${month.toString().padStart(2, '0')}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const defaultNext = `${nextYear}-${nextMonth.toString().padStart(2, '0')}-01`;

  const [name, setName] = useState<string>('Student');
  const [allowanceStr, setAllowanceStr] = useState<string>('8000');
  const [cycleStart, setCycleStart] = useState<string>(defaultStart);
  const [nextAllowanceDate, setNextAllowanceDate] = useState<string>(defaultNext);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = parseRupeesToPaise(allowanceStr);

    if (paise <= 0n) {
      setErrorMsg('Allowance must be greater than ₹0');
      return;
    }

    if (daysBetween(cycleStart, nextAllowanceDate) <= 0) {
      setErrorMsg('Next allowance date must be after cycle start date');
      return;
    }

    try {
      await setProfile({
        id: userId,
        name: name.trim() || 'Student',
        allowance_paise: paise,
        cycle_start: cycleStart,
        next_allowance_date: nextAllowanceDate,
        created_at: new Date().toISOString(),
      });
      navigate('/');
    } catch (err) {
      console.error('Failed to save profile:', err);
      setErrorMsg('Failed to save profile. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 mx-auto flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg shadow-emerald-500/20">
            ₹
          </div>
          <h1 className="text-xl font-extrabold text-white">Welcome to PocketProof</h1>
          <p className="text-xs text-slate-400">
            Never wonder "How long will my money last?" again. Let's set up your monthly cycle.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-xs text-rose-300">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Your Name</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              placeholder="e.g. Aryan"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">
              Monthly Allowance (₹)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold">
                ₹
              </span>
              <input
                type="number"
                value={allowanceStr}
                onChange={e => setAllowanceStr(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl pl-8 pr-3 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-emerald-500"
                placeholder="8000"
              />
            </div>
            <span className="text-[10px] text-slate-500 mt-1 block">
              The fixed amount you receive each month for your expenses.
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Cycle Start</label>
              <input
                type="date"
                value={cycleStart}
                onChange={e => setCycleStart(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Next Allowance</label>
              <input
                type="date"
                value={nextAllowanceDate}
                onChange={e => setNextAllowanceDate(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-sm rounded-2xl shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all mt-4"
          >
            <Check size={18} strokeWidth={3} />
            <span>Start My Runway</span>
          </button>
        </form>
      </div>
    </div>
  );
};
