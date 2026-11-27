import { Profile, Expense, Income, Group, GroupMember, Split, CategoryRule } from './repository';
import { getTodayIST, addCalendarDays } from '../lib/dates';

export const DEMO_USER_ID = 'demo-user-aryan';

export function createInitialDemoData(): {
  profile: Profile;
  expenses: Expense[];
  income: Income[];
  groups: Group[];
  groupMembers: GroupMember[];
  splits: Split[];
  categoryRules: CategoryRule[];
} {
  const today = getTodayIST();
  // Anchor cycle to current month: cycle_start = 1st of month, next_allowance_date = 1st of next month
  const todayParts = today.split('-');
  const year = parseInt(todayParts[0], 10);
  const month = parseInt(todayParts[1], 10);

  const cycleStart = `${year}-${month.toString().padStart(2, '0')}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const nextAllowanceDate = `${nextYear}-${nextMonth.toString().padStart(2, '0')}-01`;

  const profile: Profile = {
    id: DEMO_USER_ID,
    name: 'Aryan Sharma',
    allowance_paise: 800000n, // ₹8,000
    cycle_start: cycleStart,
    next_allowance_date: nextAllowanceDate,
    created_at: `${cycleStart}T09:00:00Z`,
  };

  const groupId = 'group-room-304';
  const group: Group = {
    id: groupId,
    name: 'Room 304 Flatmates',
    created_by: DEMO_USER_ID,
    created_at: `${cycleStart}T10:00:00Z`,
  };

  const memberAryan: GroupMember = {
    id: 'member-aryan',
    group_id: groupId,
    user_id: DEMO_USER_ID,
    display_name: 'Aryan (You)',
  };

  const memberRohan: GroupMember = {
    id: 'member-rohan',
    group_id: groupId,
    user_id: null,
    display_name: 'Rohan',
  };

  const memberAnkit: GroupMember = {
    id: 'member-ankit',
    group_id: groupId,
    user_id: null,
    display_name: 'Ankit',
  };

  const groupMembers = [memberAryan, memberRohan, memberAnkit];

  // Group Dinner Expense
  const groupExpId = 'exp-group-dinner';
  const groupExpense: Expense = {
    id: groupExpId,
    user_id: DEMO_USER_ID,
    amount_paise: 60000n, // ₹600
    category: 'Food',
    note: 'Domino’s Pizza Night',
    spent_on: addCalendarDays(cycleStart, 3),
    group_id: groupId,
    import_hash: null,
    created_at: `${addCalendarDays(cycleStart, 3)}T21:00:00Z`,
  };

  // Splits: 3 ways = 200 each. Rohan settled, Ankit owes 200.
  const splits: Split[] = [
    {
      id: 'split-1',
      expense_id: groupExpId,
      member_id: memberAryan.id,
      share_paise: 20000n,
      settled: true,
      settled_on: addCalendarDays(cycleStart, 3),
    },
    {
      id: 'split-2',
      expense_id: groupExpId,
      member_id: memberRohan.id,
      share_paise: 20000n,
      settled: true,
      settled_on: addCalendarDays(cycleStart, 4),
    },
    {
      id: 'split-3',
      expense_id: groupExpId,
      member_id: memberAnkit.id,
      share_paise: 20000n,
      settled: false,
      settled_on: null,
    },
  ];

  const expenses: Expense[] = [
    groupExpense,
    {
      id: 'exp-1',
      user_id: DEMO_USER_ID,
      amount_paise: 24000n, // ₹240
      category: 'Food',
      note: 'Swiggy Biryani',
      spent_on: addCalendarDays(cycleStart, 1),
      group_id: null,
      import_hash: null,
      created_at: `${addCalendarDays(cycleStart, 1)}T19:30:00Z`,
    },
    {
      id: 'exp-2',
      user_id: DEMO_USER_ID,
      amount_paise: 50000n, // ₹500
      category: 'Travel',
      note: 'Delhi Metro Card Recharge',
      spent_on: addCalendarDays(cycleStart, 2),
      group_id: null,
      import_hash: null,
      created_at: `${addCalendarDays(cycleStart, 2)}T10:15:00Z`,
    },
    {
      id: 'exp-3',
      user_id: DEMO_USER_ID,
      amount_paise: 8500n, // ₹85
      category: 'Food',
      note: 'Campus Canteen Thali',
      spent_on: addCalendarDays(cycleStart, 4),
      group_id: null,
      import_hash: null,
      created_at: `${addCalendarDays(cycleStart, 4)}T13:45:00Z`,
    },
    {
      id: 'exp-4',
      user_id: DEMO_USER_ID,
      amount_paise: 12000n, // ₹120
      category: 'College',
      note: 'Engineering Xerox & Notes',
      spent_on: addCalendarDays(cycleStart, 5),
      group_id: null,
      import_hash: null,
      created_at: `${addCalendarDays(cycleStart, 5)}T15:20:00Z`,
    },
    {
      id: 'exp-5',
      user_id: DEMO_USER_ID,
      amount_paise: 4500n, // ₹45
      category: 'Food',
      note: 'Tapri Chai & Bun Maska',
      spent_on: addCalendarDays(cycleStart, 6),
      group_id: null,
      import_hash: null,
      created_at: `${addCalendarDays(cycleStart, 6)}T17:00:00Z`,
    },
    {
      id: 'exp-6',
      user_id: DEMO_USER_ID,
      amount_paise: 29900n, // ₹299
      category: 'Fun',
      note: 'PVR Cinema Ticket',
      spent_on: addCalendarDays(cycleStart, 7),
      group_id: null,
      import_hash: null,
      created_at: `${addCalendarDays(cycleStart, 7)}T20:10:00Z`,
    },
  ];

  const income: Income[] = [
    {
      id: 'inc-1',
      user_id: DEMO_USER_ID,
      amount_paise: 100000n, // ₹1,000
      received_on: addCalendarDays(cycleStart, 5),
      note: 'Pocket money bonus from Uncle',
      created_at: `${addCalendarDays(cycleStart, 5)}T11:00:00Z`,
    },
  ];

  const categoryRules: CategoryRule[] = [
    // Food
    ...['swiggy', 'zomato', 'blinkit', 'zepto', 'dominos', 'mcdonald', 'kfc', 'canteen', 'mess', 'cafe', 'tea', 'chai'].map(
      (keyword, i) => ({ id: `seed-food-${i}`, user_id: null, keyword, category: 'Food' as const })
    ),
    // Travel
    ...['uber', 'ola', 'rapido', 'irctc', 'redbus', 'metro', 'fuel', 'petrol'].map(
      (keyword, i) => ({ id: `seed-travel-${i}`, user_id: null, keyword, category: 'Travel' as const })
    ),
    // College
    ...['college', 'tuition', 'fees', 'exam', 'stationery', 'xerox', 'print', 'library', 'udemy'].map(
      (keyword, i) => ({ id: `seed-college-${i}`, user_id: null, keyword, category: 'College' as const })
    ),
    // Shopping
    ...['amazon', 'flipkart', 'myntra', 'ajio', 'meesho'].map(
      (keyword, i) => ({ id: `seed-shopping-${i}`, user_id: null, keyword, category: 'Shopping' as const })
    ),
    // Rent/Hostel
    ...['rent', 'hostel', 'pg', 'laundry'].map(
      (keyword, i) => ({ id: `seed-rent-${i}`, user_id: null, keyword, category: 'Rent/Hostel' as const })
    ),
    // Fun
    ...['netflix', 'spotify', 'bookmyshow', 'hotstar', 'steam'].map(
      (keyword, i) => ({ id: `seed-fun-${i}`, user_id: null, keyword, category: 'Fun' as const })
    ),
  ];

  return {
    profile,
    expenses,
    income,
    groups: [group],
    groupMembers,
    splits,
    categoryRules,
  };
}
