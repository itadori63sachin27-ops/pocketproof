import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { RepositoryProvider, useRepository } from './context/RepositoryContext';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { AddExpense } from './pages/AddExpense';
import { Afford } from './pages/Afford';
import { History } from './pages/History';
import { Groups } from './pages/Groups';
import { Import } from './pages/Import';
import { Insights } from './pages/Insights';
import { Settings } from './pages/Settings';
import { Auth } from './pages/Auth';
import { Onboarding } from './pages/Onboarding';
import {
  initializeNativeMobileUI,
  registerBackButtonHandler,
  scheduleDailyAllowanceNotification,
} from './lib/native';

function AppRoutes() {
  const { profile, runway, isLoading } = useRepository();
  const navigate = useNavigate();
  const location = useLocation();

  // Initialize native status bar, splash screen, and Android hardware back button
  useEffect(() => {
    initializeNativeMobileUI();
  }, []);

  // Handle hardware back navigation on Android devices
  useEffect(() => {
    const isAtRoot = location.pathname === '/' || location.pathname === '/onboarding';
    const unregister = registerBackButtonHandler(() => {
      navigate(-1);
    }, isAtRoot);
    return unregister;
  }, [location.pathname, navigate]);

  // Schedule or refresh morning safe burn reminder when runway changes
  useEffect(() => {
    if (runway?.safeDaily && runway.safeDaily > 0n) {
      scheduleDailyAllowanceNotification(runway.safeDaily);
    }
  }, [runway?.safeDaily]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-xl animate-bounce">
            ₹
          </div>
          <span className="text-xs font-medium">Loading PocketProof...</span>
        </div>
      </div>
    );
  }

  // If user has no profile or allowance is 0, redirect to onboarding (unless on /auth)
  if (!profile || profile.allowance_paise <= 0n) {
    return (
      <Routes>
        <Route path="/auth" element={<Auth />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="*" element={<Navigate to="/onboarding" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/auth" element={<Auth />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/add" element={<AddExpense />} />
        <Route path="/afford" element={<Afford />} />
        <Route path="/history" element={<History />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/import" element={<Import />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <RepositoryProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </RepositoryProvider>
  );
}
