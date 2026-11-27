import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Repository, Profile } from '../data/repository';
import { MemoryRepository } from '../data/memory';
import { SupabaseRepository } from '../data/supabase';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { DEMO_USER_ID } from '../data/seed';
import { calculateLedger, calculateRunway, LedgerSummary, RunwayResult } from '../lib/runway';
import { getTodayIST } from '../lib/dates';
import { OfflineQueue } from '../lib/offlineQueue';

interface RepositoryContextType {
  repository: Repository;
  isDemoMode: boolean;
  isSupabaseAvailable: boolean;
  isOnline: boolean;
  pendingSyncCount: number;
  userId: string;
  userEmail: string | null;
  profile: Profile | null;
  ledger: LedgerSummary | null;
  runway: RunwayResult | null;
  isLoading: boolean;
  refreshData: () => Promise<void>;
  setProfile: (profile: Profile) => Promise<void>;
  switchToDemoMode: () => void;
  switchToSupabaseMode: () => void;
  resetDemoData: () => void;
  signInWithEmail: (email: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const RepositoryContext = createContext<RepositoryContextType | undefined>(undefined);

const memoryRepoInstance = new MemoryRepository(true);

export const RepositoryProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isDemoMode, setIsDemoMode] = useState<boolean>(!isSupabaseConfigured);
  const [supabaseUserId, setSupabaseUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);

  // Active repository instance based on demo mode
  const repository: Repository = isDemoMode || !supabase || !supabaseUserId
    ? memoryRepoInstance
    : new SupabaseRepository(supabase);

  const activeUserId = isDemoMode || !supabaseUserId ? DEMO_USER_ID : supabaseUserId;

  const [profile, setProfileState] = useState<Profile | null>(null);
  const [ledger, setLedger] = useState<LedgerSummary | null>(null);
  const [runway, setRunway] = useState<RunwayResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(OfflineQueue.getPendingCount());

  // Check Supabase session on startup if configured
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setSupabaseUserId(session.user.id);
        setUserEmail(session.user.email ?? null);
        setIsDemoMode(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setSupabaseUserId(session.user.id);
        setUserEmail(session.user.email ?? null);
        setIsDemoMode(false);
      } else {
        setSupabaseUserId(null);
        setUserEmail(null);
        setIsDemoMode(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const refreshData = useCallback(async () => {
    setIsLoading(true);
    try {
      const currentProfile = await repository.getProfile(activeUserId);
      setProfileState(currentProfile);

      if (currentProfile) {
        const today = getTodayIST();
        const expenses = await repository.getExpenses(activeUserId);
        const groupMembers = await repository.getAllUserGroupMembers(activeUserId);
        const splits = await repository.getAllSplitsForUser(activeUserId);
        const income = await repository.getIncome(activeUserId);

        const computedLedger = calculateLedger({
          userId: activeUserId,
          allowancePaise: currentProfile.allowance_paise,
          cycleStart: currentProfile.cycle_start,
          nextAllowanceDate: currentProfile.next_allowance_date,
          expenses: expenses.map(e => ({
            id: e.id,
            userId: e.user_id,
            amountPaise: e.amount_paise,
            spentOn: e.spent_on,
            groupId: e.group_id,
          })),
          splits: splits.map(s => ({
            id: s.id,
            expenseId: s.expense_id,
            memberId: s.member_id,
            sharePaise: s.share_paise,
            settled: s.settled,
            settledOn: s.settled_on,
          })),
          groupMembers: groupMembers.map(m => ({
            id: m.id,
            groupId: m.group_id,
            userId: m.user_id,
          })),
          income: income.map(i => ({
            id: i.id,
            userId: i.user_id,
            amountPaise: i.amount_paise,
            receivedOn: i.received_on,
          })),
        });

        setLedger(computedLedger);

        const computedRunway = calculateRunway({
          allowancePaise: currentProfile.allowance_paise,
          cycleStart: currentProfile.cycle_start,
          nextAllowanceDate: currentProfile.next_allowance_date,
          today,
          personalSpend: computedLedger.personalSpend,
          available: computedLedger.available,
        });

        setRunway(computedRunway);
      } else {
        setLedger(null);
        setRunway(null);
      }
    } catch (err) {
      console.error('Error refreshing repository data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [repository, activeUserId]);

  useEffect(() => {
    refreshData();
  }, [refreshData, isDemoMode, supabaseUserId]);

  // Listen to network transitions and auto-process offline sync queue
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      const res = await OfflineQueue.processQueue(repository);
      if (res.synced > 0) {
        await refreshData();
      }
      setPendingSyncCount(OfflineQueue.getPendingCount());
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [repository, refreshData]);

  const setProfile = async (newProfile: Profile) => {
    await repository.upsertProfile(newProfile);
    await refreshData();
  };

  const switchToDemoMode = () => {
    setIsDemoMode(true);
  };

  const switchToSupabaseMode = () => {
    if (isSupabaseConfigured) {
      setIsDemoMode(false);
    }
  };

  const resetDemoData = () => {
    memoryRepoInstance.resetWithDemoData();
    refreshData();
  };

  const signInWithEmail = async (email: string): Promise<{ error: Error | null }> => {
    if (!supabase) return { error: new Error('Supabase is not configured') };
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    return { error };
  };

  const signInWithGoogle = async (): Promise<{ error: Error | null }> => {
    if (!supabase) return { error: new Error('Supabase is not configured') };
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return { error };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSupabaseUserId(null);
    setUserEmail(null);
    setIsDemoMode(true);
  };

  return (
    <RepositoryContext.Provider
      value={{
        repository,
        isDemoMode,
        isSupabaseAvailable: isSupabaseConfigured,
        isOnline,
        pendingSyncCount,
        userId: activeUserId,
        userEmail,
        profile,
        ledger,
        runway,
        isLoading,
        refreshData,
        setProfile,
        switchToDemoMode,
        switchToSupabaseMode,
        resetDemoData,
        signInWithEmail,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </RepositoryContext.Provider>
  );
};

export function useRepository(): RepositoryContextType {
  const context = useContext(RepositoryContext);
  if (!context) {
    throw new Error('useRepository must be used within a RepositoryProvider');
  }
  return context;
}
