-- ===========================================================================
-- Seed data: household members, system expense categories, categorization rules
-- Safe to run multiple times (idempotent via ON CONFLICT / WHERE NOT EXISTS).
-- ===========================================================================

-- Household members ---------------------------------------------------------
insert into members (name, relation, color)
select * from (values
  ('Hrisha',   'self',    '#6366f1'),
  ('Shailesh', 'father',  '#10b981'),
  ('Preeti',   'mother',  '#f59e0b')
) as v(name, relation, color)
where not exists (select 1 from members);

-- System expense categories -------------------------------------------------
insert into categories (name, kind, color, icon, is_system) values
  ('Food',          'expense', '#ef4444', 'utensils',     true),
  ('Rent',          'expense', '#8b5cf6', 'home',         true),
  ('Travel',        'expense', '#06b6d4', 'plane',        true),
  ('Shopping',      'expense', '#ec4899', 'shopping-bag', true),
  ('Subscriptions', 'expense', '#f59e0b', 'repeat',       true),
  ('Utilities',     'expense', '#3b82f6', 'plug',         true),
  ('Healthcare',    'expense', '#22c55e', 'heart-pulse',  true),
  ('Transport',     'expense', '#14b8a6', 'car',          true),
  ('Entertainment', 'expense', '#a855f7', 'film',         true),
  ('Education',     'expense', '#0ea5e9', 'graduation-cap', true),
  ('Insurance',     'expense', '#64748b', 'shield',       true),
  ('Investments',   'expense', '#16a34a', 'trending-up',  true),
  ('Taxes',         'expense', '#dc2626', 'receipt',      true),
  ('Uncategorized', 'expense', '#94a3b8', 'help-circle',  true),
  ('Salary',        'income',  '#22c55e', 'wallet',       true),
  ('Dividend',      'income',  '#10b981', 'coins',        true),
  ('Interest',      'income',  '#84cc16', 'percent',      true),
  ('Other Income',  'income',  '#4ade80', 'plus',         true)
on conflict (name, kind) do nothing;

-- Categorization rules (substring, case-insensitive) ------------------------
-- Maps common Indian merchant strings to categories.
insert into category_rules (pattern, category_id, priority)
select v.pattern, c.id, v.priority
from (values
  ('swiggy',        'Food',          10),
  ('zomato',        'Food',          10),
  ('blinkit',       'Food',          15),
  ('zepto',         'Food',          15),
  ('bigbasket',     'Food',          15),
  ('dominos',       'Food',          10),
  ('restaurant',    'Food',          30),
  ('cafe',          'Food',          30),
  ('starbucks',     'Food',          10),
  ('rent',          'Rent',          10),
  ('uber',          'Transport',     10),
  ('ola',           'Transport',     10),
  ('rapido',        'Transport',     10),
  ('irctc',         'Travel',        10),
  ('makemytrip',    'Travel',        10),
  ('indigo',        'Travel',        10),
  ('air india',     'Travel',        10),
  ('amazon',        'Shopping',      40),
  ('flipkart',      'Shopping',      20),
  ('myntra',        'Shopping',      15),
  ('netflix',       'Subscriptions', 10),
  ('spotify',       'Subscriptions', 10),
  ('prime',         'Subscriptions', 20),
  ('hotstar',       'Subscriptions', 10),
  ('youtube',       'Subscriptions', 10),
  ('jio',           'Utilities',     10),
  ('airtel',        'Utilities',     10),
  ('vodafone',      'Utilities',     10),
  ('electricity',   'Utilities',     10),
  ('bescom',        'Utilities',     10),
  ('gas',           'Utilities',     20),
  ('water bill',    'Utilities',     10),
  ('pharmacy',      'Healthcare',    10),
  ('apollo',        'Healthcare',    10),
  ('hospital',      'Healthcare',    10),
  ('1mg',           'Healthcare',    10),
  ('pharmeasy',     'Healthcare',    10),
  ('lic',           'Insurance',     10),
  ('policybazaar',  'Insurance',     10),
  ('salary',        'Salary',        5),
  ('dividend',      'Dividend',      5),
  ('interest',      'Interest',      5),
  ('sip',           'Investments',   10),
  ('zerodha',       'Investments',   10),
  ('groww',         'Investments',   10)
) as v(pattern, cat_name, priority)
join categories c on c.name = v.cat_name
where not exists (select 1 from category_rules);
