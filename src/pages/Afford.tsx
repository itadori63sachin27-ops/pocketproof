import React, { useState, useMemo, useEffect } from 'react';
import { useRepository } from '../context/RepositoryContext';
import { canAfford } from '../lib/runway';
import { parseRupeesToPaise, formatPaise } from '../lib/money';
import { formatDisplayDate } from '../lib/dates';
import { AnimatedCounter } from '../components/AnimatedCounter';
import { triggerHaptic } from '../lib/native';
import { Zap, CheckCircle2, AlertTriangle, XCircle, ArrowRight, Wallet, Clock, Sparkles } from 'lucide-react';

export const Afford: React.FC = () => {
  const { runway } = useRepository();
  const [priceInput, setPriceInput] = useState<string>('');
  const [itemNote, setItemNote] = useState<string>('');

  const affordResult = useMemo(() => {
    if (!runway) return null;
    const pricePaise = parseRupeesToPaise(priceInput);
    if (pricePaise <= 0n) return null;
    return canAfford(runway, pricePaise);
  }, [runway, priceInput]);

  useEffect(() => {
    if (!affordResult) return;
    if (affordResult.verdict === 'No') {
      triggerHaptic('error');
    } else if (affordResult.verdict === 'Tight') {
      triggerHaptic('medium');
    } else {
      triggerHaptic('light');
    }
  }, [affordResult?.verdict]);

  const quickPills = ['150', '350', '600', '1200', '2500'];

  if (!runway) {
    return (
      <div className="p-8 text-center text-slate-400">
        Loading allowance data...
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-400 flex items-center justify-center shadow-lg shadow-amber-500/10">
            <Zap size={20} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-white">Can I Afford This?</h1>
            <p className="text-[11px] text-slate-400">Live purchasing verdict before you spend</p>
          </div>
        </div>
      </div>

      {/* Input Card */}
      <div className="bg-gradient-to-b from-slate-800/90 to-slate-800/70 border border-slate-700/80 rounded-3xl p-5 shadow-xl space-y-4">
        <div>
          <label className="text-xs font-bold text-slate-300 block mb-1.5 uppercase tracking-wider">
            What are you planning to buy?
          </label>
          <input
            type="text"
            placeholder="e.g. Headphones, Weekend Trip, Party, Shoes"
            value={itemNote}
            onChange={e => setItemNote(e.target.value)}
            className="w-full bg-slate-900 border border-slate-700 rounded-2xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-slate-300 block mb-1.5 uppercase tracking-wider">
            Price in Rupees (₹)
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-black text-xl">
              ₹
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={priceInput}
              onChange={e => setPriceInput(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-2xl pl-9 pr-4 py-3.5 text-2xl font-black text-white placeholder-slate-600 focus:outline-none focus:border-amber-400 font-mono transition-colors"
            />
          </div>
        </div>

        {/* Quick Amount Suggestion Pills */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1">
          <span className="text-[11px] text-slate-400 mr-1 font-semibold flex items-center gap-1">
            <Sparkles size={11} className="text-amber-400" /> Quick:
          </span>
          {quickPills.map(val => (
            <button
              key={val}
              type="button"
              onClick={() => setPriceInput(val)}
              className="px-3 py-1.5 bg-slate-700/60 hover:bg-slate-700 active:scale-95 rounded-xl text-xs font-bold text-slate-200 transition-all border border-slate-600/40"
            >
              ₹{val}
            </button>
          ))}
        </div>
      </div>

      {/* Live Verdict Card with Dynamic Morphing */}
      {affordResult && (
        <div
          className={`rounded-3xl p-6 border transition-all duration-300 shadow-2xl relative overflow-hidden ${
            affordResult.verdict === 'OK'
              ? 'bg-gradient-to-br from-emerald-950/90 via-emerald-900/80 to-teal-900/60 border-emerald-500/50 text-emerald-100 shadow-emerald-500/15'
              : affordResult.verdict === 'Tight'
              ? 'bg-gradient-to-br from-amber-950/90 via-amber-900/80 to-orange-900/60 border-amber-500/50 text-amber-100 shadow-amber-500/15'
              : 'bg-gradient-to-br from-rose-950/90 via-rose-900/80 to-red-900/60 border-rose-500/50 text-rose-100 shadow-rose-500/15 animate-[shake_0.35s_ease-in-out]'
          }`}
        >
          {/* Top Verdict Header */}
          <div className="flex items-center gap-3 mb-3 relative z-10">
            {affordResult.verdict === 'OK' ? (
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <CheckCircle2 size={24} className="animate-scale-in" />
              </div>
            ) : affordResult.verdict === 'Tight' ? (
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle size={24} className="animate-bounce" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-2xl bg-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
                <XCircle size={24} className="animate-pulse" />
              </div>
            )}
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider block opacity-80">
                Decision Verdict
              </span>
              <h3 className="text-xl font-black text-white tracking-tight">
                {affordResult.verdict === 'OK'
                  ? 'Yes, You Can Afford This!'
                  : affordResult.verdict === 'Tight'
                  ? 'Think Twice — Budget Gets Tight'
                  : 'No — Out of Budget'}
              </h3>
            </div>
          </div>

          {/* Plain Human Explanations */}
          <p className="text-xs text-white/90 leading-relaxed mb-4 relative z-10 font-medium">
            {affordResult.verdict === 'OK' && (
              <>
                Go ahead! Buying {itemNote ? `"${itemNote}"` : 'this item'} fits comfortably within your allowance. Your runway remains safe until your next allowance.
              </>
            )}
            {affordResult.verdict === 'Tight' && (
              <>
                Proceed with caution. This purchase drops your daily allowance and shifts your projected run-out date to{' '}
                <strong className="text-white underline underline-offset-2">{formatDisplayDate(affordResult.newRunOutDate)}</strong>.
              </>
            )}
            {affordResult.verdict === 'No' && (
              <>
                This purchase exceeds your available funds by{' '}
                <strong className="text-white underline underline-offset-2">{formatPaise(-affordResult.newAvailable)}</strong>. You will run out of money before your next allowance.
              </>
            )}
          </p>

          {/* Impact Comparison Cards */}
          <div className="grid grid-cols-2 gap-2.5 pt-3.5 border-t border-white/15 text-xs relative z-10">
            <div className="bg-black/35 backdrop-blur-sm rounded-2xl p-3 border border-white/10">
              <span className="text-[10px] text-white/70 block flex items-center gap-1 mb-1 font-semibold">
                <Wallet size={11} /> Safe Daily Limit
              </span>
              <div className="flex items-center gap-1.5 font-bold">
                <span className="line-through text-white/50 text-[11px]">{formatPaise(runway.safeDaily)}</span>
                <ArrowRight size={12} className="text-white/40" />
                <span className="text-white text-sm font-black">
                  <AnimatedCounter paise={affordResult.newSafeDaily} className="font-sans" />
                </span>
              </div>
            </div>

            <div className="bg-black/35 backdrop-blur-sm rounded-2xl p-3 border border-white/10">
              <span className="text-[10px] text-white/70 block flex items-center gap-1 mb-1 font-semibold">
                <Clock size={11} /> Projected Run-out
              </span>
              <div className="flex items-center gap-1.5 font-bold text-white text-sm">
                <span>{formatDisplayDate(affordResult.newRunOutDate)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
