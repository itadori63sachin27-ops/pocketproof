import React from 'react';
import { RunwayResult } from '../lib/runway';
import { formatPaise } from '../lib/money';
import { formatDisplayDate } from '../lib/dates';
import { AnimatedCounter } from './AnimatedCounter';
import { ShieldCheck, AlertTriangle, AlertOctagon, TrendingDown, Clock, Wallet } from 'lucide-react';

interface RunwayCardProps {
  runway: RunwayResult;
  expectedBack: bigint;
}

export const RunwayCard: React.FC<RunwayCardProps> = ({ runway, expectedBack }) => {
  const { status, available, personalSpend, safeDaily, daysLeft, daysElapsed, cycleLength, runOutDate } = runway;

  // Status-specific themes with ambient glowing effects
  const config = {
    Safe: {
      cardBg: 'bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-emerald-500/20',
      badgeBg: 'bg-emerald-500/30 text-emerald-100 border-emerald-400/40 shadow-[0_0_15px_rgba(16,185,129,0.35)]',
      glowCircle: 'bg-emerald-400/20',
      progressFill: 'bg-emerald-400',
      icon: ShieldCheck,
      headline: "You're safe until your next allowance",
      subtext: `Safe daily burn allows ${formatPaise(safeDaily)} / day`,
      accentBadge: 'bg-emerald-400 text-emerald-950',
    },
    Tight: {
      cardBg: 'bg-gradient-to-br from-amber-500 via-amber-600 to-orange-700 text-white shadow-amber-500/20',
      badgeBg: 'bg-amber-400/30 text-amber-100 border-amber-300/40 shadow-[0_0_15px_rgba(245,158,11,0.35)]',
      glowCircle: 'bg-amber-300/20',
      progressFill: 'bg-amber-300',
      icon: AlertTriangle,
      headline: `Your money runs out around ${formatDisplayDate(runOutDate)}`,
      subtext: 'Pacing is tight — cut non-essential spending',
      accentBadge: 'bg-amber-300 text-amber-950',
    },
    Short: {
      cardBg: 'bg-gradient-to-br from-rose-600 via-rose-700 to-red-800 text-white shadow-rose-500/20',
      badgeBg: 'bg-rose-500/30 text-rose-100 border-rose-400/40 shadow-[0_0_15px_rgba(239,68,68,0.35)]',
      glowCircle: 'bg-rose-400/20',
      progressFill: 'bg-rose-400',
      icon: AlertOctagon,
      headline: available <= 0n 
        ? "You've exceeded your allowance" 
        : `Money runs out early on ${formatDisplayDate(runOutDate)}`,
      subtext: available <= 0n ? 'Balance is depleted' : 'Running short by more than 3 days',
      accentBadge: 'bg-rose-300 text-rose-950',
    },
  }[status];

  const StatusIcon = config.icon;

  // Cycle progress calculation (clamped between 0% and 100%)
  const cyclePercent = Math.min(Math.max(Math.round((daysElapsed / cycleLength) * 100), 0), 100);

  return (
    <div className={`rounded-3xl p-6 shadow-2xl relative overflow-hidden transition-all duration-300 border border-white/10 ${config.cardBg}`}>
      {/* Dynamic Ambient Background Glow Elements */}
      <div className={`absolute -right-8 -top-8 w-48 h-48 rounded-full ${config.glowCircle} blur-3xl pointer-events-none animate-pulse`} />
      <div className="absolute -left-10 -bottom-10 w-40 h-40 rounded-full bg-black/20 blur-2xl pointer-events-none" />

      {/* Top Status & Safe Today Row */}
      <div className="flex items-center justify-between mb-4 relative z-10">
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider border flex items-center gap-1.5 transition-all duration-300 ${config.badgeBg}`}>
            <StatusIcon size={14} className="animate-pulse" />
            <span>{status}</span>
          </span>
        </div>
        <div className="text-right">
          <span className="text-[11px] text-white/80 font-semibold tracking-wide uppercase block">Safe Today</span>
          <div className="text-2xl font-black tracking-tight leading-none">
            <AnimatedCounter paise={safeDaily} className="font-sans text-white font-black" />
            <span className="text-xs font-normal text-white/70 ml-0.5">/day</span>
          </div>
        </div>
      </div>

      {/* Main Headline */}
      <div className="mb-5 relative z-10">
        <h2 className="text-xl font-extrabold tracking-tight leading-snug drop-shadow-sm">
          {config.headline}
        </h2>
        <p className="text-xs text-white/85 mt-1 font-medium">
          {config.subtext}
        </p>
      </div>

      {/* Cycle Progress Bar */}
      <div className="mb-5 space-y-1.5 relative z-10">
        <div className="flex items-center justify-between text-[10px] text-white/75 font-semibold">
          <span>Cycle Progress ({daysElapsed} of {cycleLength} days)</span>
          <span>{cyclePercent}% elapsed</span>
        </div>
        <div className="w-full bg-black/30 h-2 rounded-full overflow-hidden p-0.5 border border-white/10">
          <div
            className={`h-full rounded-full transition-all duration-1000 ease-out ${config.progressFill}`}
            style={{ width: `${cyclePercent}%` }}
          />
        </div>
      </div>

      {/* 3-Column Metrics Grid with Rolling Counters */}
      <div className="grid grid-cols-3 gap-2 bg-black/25 backdrop-blur-md rounded-2xl p-3 border border-white/15 relative z-10 shadow-inner">
        <div className="flex flex-col items-center text-center p-1">
          <div className="flex items-center gap-1 text-[11px] text-white/75 mb-0.5">
            <TrendingDown size={11} />
            <span>Spent</span>
          </div>
          <span className="text-sm font-bold truncate max-w-full">
            <AnimatedCounter paise={personalSpend} className="font-sans" />
          </span>
        </div>

        <div className="flex flex-col items-center text-center p-1 border-x border-white/15">
          <div className="flex items-center gap-1 text-[11px] text-white/75 mb-0.5">
            <Wallet size={11} />
            <span>Available</span>
          </div>
          <span className={`text-sm font-bold truncate max-w-full ${available < 0n ? 'text-red-200' : ''}`}>
            <AnimatedCounter paise={available} className="font-sans" />
          </span>
        </div>

        <div className="flex flex-col items-center text-center p-1">
          <div className="flex items-center gap-1 text-[11px] text-white/75 mb-0.5">
            <Clock size={11} />
            <span>Days Left</span>
          </div>
          <span className="text-sm font-bold">
            {daysLeft} <span className="text-[10px] font-normal text-white/75">days</span>
          </span>
        </div>
      </div>

      {/* Expected Back Indicator */}
      {expectedBack > 0n && (
        <div className="mt-3.5 bg-white/15 backdrop-blur-sm rounded-xl py-2 px-3 flex items-center justify-between text-xs border border-white/15 relative z-10 transition-transform active:scale-[0.99]">
          <span className="text-white/90">Expected back from friends:</span>
          <span className="font-bold text-white tracking-wide">
            {formatPaise(expectedBack)}
          </span>
        </div>
      )}
    </div>
  );
};
