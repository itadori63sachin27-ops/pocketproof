-- ==============================================================================
-- PocketProof - Database Schema & Row Level Security (RLS)
-- File: supabase/migrations/001_init.sql
-- ==============================================================================

-- 1. Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    allowance_paise BIGINT NOT NULL CHECK (allowance_paise >= 0),
    cycle_start DATE NOT NULL,
    next_allowance_date DATE NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT check_cycle_dates CHECK (next_allowance_date > cycle_start)
);

-- 2. Groups Table
CREATE TABLE IF NOT EXISTS public.groups (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3. Group Members Table
CREATE TABLE IF NOT EXISTS public.group_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    display_name TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Unique index for registered users within a group (friends without accounts have null user_id)
CREATE UNIQUE INDEX IF NOT EXISTS idx_group_members_unique_user 
ON public.group_members (group_id, user_id) 
WHERE user_id IS NOT NULL;

-- 4. Expenses Table
CREATE TABLE IF NOT EXISTS public.expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    category TEXT NOT NULL CHECK (category IN ('Food', 'Travel', 'College', 'Shopping', 'Rent/Hostel', 'Fun', 'Other')),
    note TEXT NOT NULL DEFAULT '',
    spent_on DATE NOT NULL,
    group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
    import_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Unique constraint on import_hash per user to avoid duplicate statement rows
CREATE UNIQUE INDEX IF NOT EXISTS idx_expenses_user_import_hash 
ON public.expenses (user_id, import_hash) 
WHERE import_hash IS NOT NULL;

-- 5. Income Table
CREATE TABLE IF NOT EXISTS public.income (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
    received_on DATE NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 6. Splits Table
CREATE TABLE IF NOT EXISTS public.splits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    expense_id UUID NOT NULL REFERENCES public.expenses(id) ON DELETE CASCADE,
    member_id UUID NOT NULL REFERENCES public.group_members(id) ON DELETE CASCADE,
    share_paise BIGINT NOT NULL CHECK (share_paise >= 0),
    settled BOOLEAN NOT NULL DEFAULT FALSE,
    settled_on DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 7. Category Rules Table
CREATE TABLE IF NOT EXISTS public.category_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL = global seed rule
    keyword TEXT NOT NULL,
    category TEXT NOT NULL CHECK (category IN ('Food', 'Travel', 'College', 'Shopping', 'Rent/Hostel', 'Fun', 'Other')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- SECURITY DEFINER HELPER (Prevents recursive policy checks on groups)
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_group_member(gid UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.group_members gm
        WHERE gm.group_id = gid
          AND gm.user_id = auth.uid()
    ) OR EXISTS (
        SELECT 1
        FROM public.groups g
        WHERE g.id = gid
          AND g.created_by = auth.uid()
    );
$$;

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on every table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_rules ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------------------------------------------
-- Profiles Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- ------------------------------------------------------------------------------
-- Income Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view own income"
    ON public.income FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own income"
    ON public.income FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own income"
    ON public.income FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own income"
    ON public.income FOR DELETE
    USING (auth.uid() = user_id);

-- ------------------------------------------------------------------------------
-- Groups Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view groups they belong to"
    ON public.groups FOR SELECT
    USING (is_group_member(id));

CREATE POLICY "Users can create groups"
    ON public.groups FOR INSERT
    WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Group creators or members can update group"
    ON public.groups FOR UPDATE
    USING (is_group_member(id));

-- ------------------------------------------------------------------------------
-- Group Members Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Members can view other members in their groups"
    ON public.group_members FOR SELECT
    USING (is_group_member(group_id));

CREATE POLICY "Group members can add members"
    ON public.group_members FOR INSERT
    WITH CHECK (is_group_member(group_id));

CREATE POLICY "Group members can update members"
    ON public.group_members FOR UPDATE
    USING (is_group_member(group_id));

-- ------------------------------------------------------------------------------
-- Expenses Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view personal expenses or expenses of their groups"
    ON public.expenses FOR SELECT
    USING (
        (group_id IS NULL AND user_id = auth.uid()) OR
        (group_id IS NOT NULL AND is_group_member(group_id))
    );

CREATE POLICY "Users can create expenses as themselves"
    ON public.expenses FOR INSERT
    WITH CHECK (
        user_id = auth.uid() AND
        (group_id IS NULL OR is_group_member(group_id))
    );

CREATE POLICY "Users can update own expenses"
    ON public.expenses FOR UPDATE
    USING (user_id = auth.uid());

CREATE POLICY "Users can delete own expenses"
    ON public.expenses FOR DELETE
    USING (user_id = auth.uid());

-- ------------------------------------------------------------------------------
-- Splits Policies
-- ------------------------------------------------------------------------------
CREATE POLICY "Users can view splits for their groups"
    ON public.splits FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.expenses e
            WHERE e.id = expense_id
              AND (e.user_id = auth.uid() OR (e.group_id IS NOT NULL AND is_group_member(e.group_id)))
        )
    );

CREATE POLICY "Expense payers can create splits"
    ON public.splits FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.expenses e
            WHERE e.id = expense_id AND e.user_id = auth.uid()
        )
    );

CREATE POLICY "Expense payers or assigned members can update/settle splits"
    ON public.splits FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.expenses e
            WHERE e.id = expense_id AND e.user_id = auth.uid()
        ) OR EXISTS (
            SELECT 1 FROM public.group_members gm
            WHERE gm.id = member_id AND gm.user_id = auth.uid()
        )
    );

-- ------------------------------------------------------------------------------
-- Category Rules Policies
-- ------------------------------------------------------------------------------
-- Global seed rules (user_id IS NULL) are readable by everyone.
-- User-specific rules (user_id = auth.uid()) are readable and writable only by the owner.
CREATE POLICY "Anyone can read global rules or their own personal rules"
    ON public.category_rules FOR SELECT
    USING (user_id IS NULL OR user_id = auth.uid());

CREATE POLICY "Users can create own personal rules"
    ON public.category_rules FOR INSERT
    WITH CHECK (auth.uid() = user_id AND user_id IS NOT NULL);

CREATE POLICY "Users can update own personal rules"
    ON public.category_rules FOR UPDATE
    USING (auth.uid() = user_id AND user_id IS NOT NULL);

CREATE POLICY "Users can delete own personal rules"
    ON public.category_rules FOR DELETE
    USING (auth.uid() = user_id AND user_id IS NOT NULL);

-- ==============================================================================
-- GLOBAL SEED CATEGORY RULES
-- ==============================================================================
INSERT INTO public.category_rules (user_id, keyword, category) VALUES
    -- Food
    (NULL, 'swiggy', 'Food'),
    (NULL, 'zomato', 'Food'),
    (NULL, 'blinkit', 'Food'),
    (NULL, 'zepto', 'Food'),
    (NULL, 'dominos', 'Food'),
    (NULL, 'mcdonald', 'Food'),
    (NULL, 'kfc', 'Food'),
    (NULL, 'canteen', 'Food'),
    (NULL, 'mess', 'Food'),
    (NULL, 'cafe', 'Food'),
    (NULL, 'tea', 'Food'),
    (NULL, 'chai', 'Food'),
    -- Travel
    (NULL, 'uber', 'Travel'),
    (NULL, 'ola', 'Travel'),
    (NULL, 'rapido', 'Travel'),
    (NULL, 'irctc', 'Travel'),
    (NULL, 'redbus', 'Travel'),
    (NULL, 'metro', 'Travel'),
    (NULL, 'fuel', 'Travel'),
    (NULL, 'petrol', 'Travel'),
    -- College
    (NULL, 'college', 'College'),
    (NULL, 'tuition', 'College'),
    (NULL, 'fees', 'College'),
    (NULL, 'exam', 'College'),
    (NULL, 'stationery', 'College'),
    (NULL, 'xerox', 'College'),
    (NULL, 'print', 'College'),
    (NULL, 'library', 'College'),
    (NULL, 'udemy', 'College'),
    -- Shopping
    (NULL, 'amazon', 'Shopping'),
    (NULL, 'flipkart', 'Shopping'),
    (NULL, 'myntra', 'Shopping'),
    (NULL, 'ajio', 'Shopping'),
    (NULL, 'meesho', 'Shopping'),
    -- Rent/Hostel
    (NULL, 'rent', 'Rent/Hostel'),
    (NULL, 'hostel', 'Rent/Hostel'),
    (NULL, 'pg', 'Rent/Hostel'),
    (NULL, 'laundry', 'Rent/Hostel'),
    -- Fun
    (NULL, 'netflix', 'Fun'),
    (NULL, 'spotify', 'Fun'),
    (NULL, 'bookmyshow', 'Fun'),
    (NULL, 'hotstar', 'Fun'),
    (NULL, 'steam', 'Fun')
ON CONFLICT DO NOTHING;
