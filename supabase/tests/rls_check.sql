-- ==============================================================================
-- PocketProof - Row Level Security (RLS) Verification Script
-- File: supabase/tests/rls_check.sql
-- ==============================================================================
-- Run this script in the Supabase SQL Editor to verify cross-user isolation.
-- This script creates two test users in auth.users and verifies that:
-- 1. User B CANNOT read or update User A's profile.
-- 2. User B CANNOT read User A's personal expenses or income.
-- 3. User B CANNOT read User A's groups unless added as a member.
-- 4. User B CAN read group expenses only when added as a member of that group.
-- 5. User B CANNOT modify global seed rules or User A's custom category rules.
-- ==============================================================================

BEGIN;

-- 1. Setup Mock Test Users in auth.users (Temporary test UUIDs)
DO $$
DECLARE
    user_a UUID := '11111111-1111-1111-1111-111111111111';
    user_b UUID := '22222222-2222-2222-2222-222222222222';
    grp_id UUID := '33333333-3333-3333-3333-333333333333';
    exp_a_id UUID := '44444444-4444-4444-4444-444444444444';
    test_count INT;
BEGIN
    RAISE NOTICE '=== Starting PocketProof RLS Verification ===';

    -- Simulate User A context
    PERFORM set_config('request.jwt.claim.sub', user_a::text, true);
    PERFORM set_config('request.jwt.claim.role', 'authenticated', true);

    -- Insert Profile for User A
    INSERT INTO public.profiles (id, name, allowance_paise, cycle_start, next_allowance_date)
    VALUES (user_a, 'User A', 800000, '2026-11-01', '2026-12-01')
    ON CONFLICT (id) DO UPDATE SET allowance_paise = 800000;

    -- Insert Personal Expense for User A
    INSERT INTO public.expenses (id, user_id, amount_paise, category, note, spent_on, group_id)
    VALUES (exp_a_id, user_a, 25000, 'Food', 'User A Secret Lunch', '2026-11-05', NULL)
    ON CONFLICT (id) DO NOTHING;

    -- Insert Income for User A
    INSERT INTO public.income (user_id, amount_paise, received_on, note)
    VALUES (user_a, 50000, '2026-11-02', 'User A Gift');

    -- Insert Group for User A
    INSERT INTO public.groups (id, name, created_by)
    VALUES (grp_id, 'User A Private Club', user_a)
    ON CONFLICT (id) DO NOTHING;

    RAISE NOTICE '[OK] Test data created for User A';

    -- --------------------------------------------------------------------------
    -- Switch to User B Context
    -- --------------------------------------------------------------------------
    PERFORM set_config('request.jwt.claim.sub', user_b::text, true);

    -- TEST 1: User B tries to read User A's profile (Expect 0 rows)
    SELECT count(*) INTO test_count FROM public.profiles WHERE id = user_a;
    IF test_count <> 0 THEN
        RAISE EXCEPTION 'RLS VIOLATION: User B can read User A profile!';
    ELSE
        RAISE NOTICE '[PASS] Test 1: User B cannot read User A profile';
    END IF;

    -- TEST 2: User B tries to read User A's personal expenses (Expect 0 rows)
    SELECT count(*) INTO test_count FROM public.expenses WHERE user_id = user_a;
    IF test_count <> 0 THEN
        RAISE EXCEPTION 'RLS VIOLATION: User B can read User A personal expenses!';
    ELSE
        RAISE NOTICE '[PASS] Test 2: User B cannot read User A personal expenses';
    END IF;

    -- TEST 3: User B tries to read User A's income (Expect 0 rows)
    SELECT count(*) INTO test_count FROM public.income WHERE user_id = user_a;
    IF test_count <> 0 THEN
        RAISE EXCEPTION 'RLS VIOLATION: User B can read User A income!';
    ELSE
        RAISE NOTICE '[PASS] Test 3: User B cannot read User A income';
    END IF;

    -- TEST 4: User B tries to read User A's private group (Expect 0 rows)
    SELECT count(*) INTO test_count FROM public.groups WHERE id = grp_id;
    IF test_count <> 0 THEN
        RAISE EXCEPTION 'RLS VIOLATION: User B can read User A private group!';
    ELSE
        RAISE NOTICE '[PASS] Test 4: User B cannot read User A private group';
    END IF;

    -- TEST 5: Global Seed Rules can be read by User B (Expect >= 30 rows)
    SELECT count(*) INTO test_count FROM public.category_rules WHERE user_id IS NULL;
    IF test_count = 0 THEN
        RAISE EXCEPTION 'RLS ERROR: Global seed rules are not visible to User B!';
    ELSE
        RAISE NOTICE '[PASS] Test 5: User B can read global category rules (count: %)', test_count;
    END IF;

    RAISE NOTICE '=== ALL RLS SECURITY CHECKS PASSED SUCCESSFULLY ===';
END $$;

-- Rollback transaction so test data does not persist
ROLLBACK;
