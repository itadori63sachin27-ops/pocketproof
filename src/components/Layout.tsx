import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Home,
  Zap,
  Plus,
  Users,
  History,
  Settings,
  Sparkles,
  RotateCcw,
  WifiOff,
} from 'lucide-react';
import { useRepository } from '../context/RepositoryContext';

export const Layout: React.FC = () => {
  const { isDemoMode, resetDemoData, runway, isOnline, pendingSyncCount } = useRepository();
  const location = useLocation();

  const isAddPage = location.pathname === '/add';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white">
      {/* Mobile container */}
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col min-h-screen pb-24 relative shadow-2xl bg-slate-900 border-x border-slate-800">
        {/* Top App Header */}
        <header className="sticky top-0 z-30 bg-slate-900/90 backdrop-blur-md px-4 py-3 border-b border-slate-800 flex items-center justify-between">
          <NavLink to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-slate-950 font-black shadow-lg shadow-emerald-500/20">
              ₹
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-white flex items-center gap-1.5">
                PocketProof
              </span>
              <p className="text-[10px] text-slate-400 font-medium -mt-0.5">Allowance & Runway</p>
            </div>
          </NavLink>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <div className="flex items-center gap-1 bg-amber-950/80 border border-amber-800/80 rounded-full px-2 py-0.5 text-[10px] text-amber-300">
                <WifiOff size={10} className="text-amber-400" />
                <span>Offline</span>
                {pendingSyncCount > 0 && <span className="font-bold">({pendingSyncCount})</span>}
              </div>
            )}
            {isDemoMode && (
              <div className="flex items-center gap-1.5 bg-emerald-950/80 border border-emerald-800/80 rounded-full px-2.5 py-1 text-[11px] text-emerald-300">
                <Sparkles size={11} className="text-emerald-400 animate-pulse" />
                <span className="font-semibold">Demo</span>
                <button
                  onClick={resetDemoData}
                  title="Reset Demo Data"
                  className="ml-1 p-0.5 hover:bg-emerald-800/60 rounded-full text-emerald-300 hover:text-white transition-colors"
                >
                  <RotateCcw size={10} />
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Cycle Expiration Warning Banner */}
        {runway?.isPastCycle && (
          <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 flex items-center justify-between text-xs text-amber-200">
            <span>⚠️ Your allowance cycle has ended.</span>
            <NavLink
              to="/settings"
              className="font-bold underline underline-offset-2 text-amber-300 hover:text-white"
            >
              Start New Cycle
            </NavLink>
          </div>
        )}

        {/* Main Screen Outlet */}
        <main className="flex-1 p-4 overflow-y-auto">
          <Outlet />
        </main>

        {/* Ergonomic Mobile Bottom Tab Bar */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-lg border-t border-slate-800/80 max-w-md mx-auto">
          <div className="flex items-center justify-around px-2 py-1.5">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `flex flex-col items-center py-1 px-2.5 rounded-xl text-xs transition-colors ${
                  isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <Home size={20} />
              <span className="text-[10px] mt-0.5">Home</span>
            </NavLink>

            <NavLink
              to="/afford"
              className={({ isActive }) =>
                `flex flex-col items-center py-1 px-2.5 rounded-xl text-xs transition-colors ${
                  isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <Zap size={20} />
              <span className="text-[10px] mt-0.5">Afford?</span>
            </NavLink>

            {/* Elevated Center Floating Action Button */}
            <NavLink
              to="/add"
              className={`-mt-5 flex items-center justify-center w-14 h-14 rounded-full shadow-lg transition-transform active:scale-95 ${
                isAddPage
                  ? 'bg-emerald-400 text-slate-950 ring-4 ring-emerald-500/20'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/30 ring-4 ring-slate-900'
              }`}
            >
              <Plus size={28} strokeWidth={2.5} />
            </NavLink>

            <NavLink
              to="/groups"
              className={({ isActive }) =>
                `flex flex-col items-center py-1 px-2.5 rounded-xl text-xs transition-colors ${
                  isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <Users size={20} />
              <span className="text-[10px] mt-0.5">Groups</span>
            </NavLink>

            <NavLink
              to="/history"
              className={({ isActive }) =>
                `flex flex-col items-center py-1 px-2.5 rounded-xl text-xs transition-colors ${
                  isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <History size={20} />
              <span className="text-[10px] mt-0.5">History</span>
            </NavLink>

            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `flex flex-col items-center py-1 px-2.5 rounded-xl text-xs transition-colors ${
                  isActive ? 'text-emerald-400 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`
              }
            >
              <Settings size={20} />
              <span className="text-[10px] mt-0.5">More</span>
            </NavLink>
          </div>
        </nav>
      </div>
    </div>
  );
};
