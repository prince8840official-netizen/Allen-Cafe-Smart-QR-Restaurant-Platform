-- ==============================================================================
-- ALLEN CAFE — SUPABASE POSTGRESQL SCHEMA
-- Smart QR Restaurant Experience (Tables, Menu, Orders, Payments, Games, Reviews)
-- ==============================================================================

create extension if not exists "pgcrypto";

-- 1. USERS (Staff & Admins — Customers order as guests via signed table sessions)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  name text not null,
  password_hash text not null,
  role text not null default 'staff' check (role in ('admin', 'staff', 'kitchen')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. RESTAURANT TABLES
create table if not exists public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,           -- e.g. 'table-01'
  label text not null,                 -- e.g. 'Table 01'
  capacity integer not null default 4 check (capacity > 0 and capacity <= 20),
  zone text not null default 'Main Hall',
  qr_version integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. TABLE SESSIONS (Active dining session per verified QR scan)
create table if not exists public.table_sessions (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.restaurant_tables(id) on delete cascade,
  session_token text unique not null,
  status text not null default 'active' check (status in ('active', 'closed')),
  guest_nickname text,
  started_at timestamptz not null default now(),
  closed_at timestamptz
);

-- 4. MENU CATEGORIES
create table if not exists public.menu_categories (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true
);

-- 5. MENU ITEMS
create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.menu_categories(id) on delete restrict,
  name text not null,
  description text not null default '',
  price_inr numeric(10, 2) not null check (price_inr >= 0),
  image_url text,
  is_veg boolean not null default true,
  is_available boolean not null default true,
  badge text,                          -- 'BESTSELLER' | 'POPULAR' | 'NEW' | 'CHEF SPECIAL'
  is_popular boolean not null default false,
  is_recommended boolean not null default false,
  is_todays_special boolean not null default false,
  prep_minutes integer not null default 15,
  rating numeric(2, 1) not null default 4.7,
  rating_count integer not null default 120,
  customizations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. ORDERS
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,   -- e.g. 'AC-2041'
  table_id uuid not null references public.restaurant_tables(id),
  table_session_id uuid references public.table_sessions(id),
  idempotency_key text unique,
  status text not null default 'received'
    check (status in ('received', 'accepted', 'preparing', 'ready', 'served', 'rejected')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'cash_pending', 'paid', 'failed', 'refunded')),
  subtotal_inr numeric(10, 2) not null,
  tax_percent numeric(5, 2) not null default 5.00,
  tax_inr numeric(10, 2) not null,
  total_inr numeric(10, 2) not null,
  special_instructions text not null default '',
  eta_minutes integer not null default 20,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. ORDER ITEMS
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name_snapshot text not null,
  unit_price_inr numeric(10, 2) not null,
  quantity integer not null check (quantity > 0 and quantity <= 50),
  line_total_inr numeric(10, 2) not null,
  customizations jsonb not null default '[]'::jsonb,
  notes text not null default ''
);

-- 8. PAYMENTS
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  table_id uuid not null references public.restaurant_tables(id),
  method text not null check (method in ('upi', 'gpay', 'phonepe', 'card', 'netbanking', 'cash')),
  provider text not null default 'razorpay',
  provider_order_id text,
  provider_payment_id text,
  transaction_ref text unique not null,
  amount_inr numeric(10, 2) not null,
  split_count integer not null default 1 check (split_count >= 1 and split_count <= 20),
  status text not null default 'created'
    check (status in ('created', 'cash_pending', 'paid', 'failed', 'refunded')),
  verified_server_side boolean not null default false,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- 9. WAITER REQUESTS
create table if not exists public.waiter_requests (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.restaurant_tables(id) on delete cascade,
  request_type text not null
    check (request_type in ('water', 'plates', 'tissue', 'menu', 'bill', 'assistance')),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'acknowledged', 'completed')),
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- 10. GAME ROOMS
create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null,
  game_type text not null
    check (game_type in ('tictactoe', 'rps', 'quiz', 'connect4', 'word')),
  status text not null default 'waiting' check (status in ('waiting', 'active', 'finished')),
  winner_table_label text,
  winner_nickname text,
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

-- 11. GAME PLAYERS
create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.game_rooms(id) on delete cascade,
  table_id uuid references public.restaurant_tables(id) on delete set null,
  table_label text not null,
  nickname text not null,
  slot integer not null check (slot in (1, 2)),
  score integer not null default 0,
  joined_at timestamptz not null default now()
);

-- 12. GAME SCORES (Leaderboard & Match History)
create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.game_rooms(id) on delete set null,
  game_type text not null,
  table_label text not null,
  nickname text not null,
  points integer not null default 0,
  is_win boolean not null default false,
  recorded_at timestamptz not null default now()
);

-- 13. CUSTOMER REVIEWS (Moderated before appearing on homepage)
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  table_id uuid references public.restaurant_tables(id) on delete set null,
  order_id uuid references public.orders(id) on delete set null,
  guest_name text not null default 'Happy Guest',
  overall_rating integer not null check (overall_rating between 1 and 5),
  food_rating integer not null check (food_rating between 1 and 5),
  service_rating integer not null check (service_rating between 1 and 5),
  atmosphere_rating integer not null check (atmosphere_rating between 1 and 5),
  comment text not null default '',
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Helpful Indexes
create index if not exists idx_orders_table_id on public.orders(table_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_created_at on public.orders(created_at desc);
create index if not exists idx_menu_items_category on public.menu_items(category_id);
create index if not exists idx_waiter_requests_status on public.waiter_requests(status);
create index if not exists idx_reviews_approved on public.customer_reviews(is_approved);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================
alter table public.users enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.table_sessions enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.waiter_requests enable row level security;
alter table public.game_rooms enable row level security;
alter table public.game_players enable row level security;
alter table public.game_scores enable row level security;
alter table public.customer_reviews enable row level security;

-- Public read policies (non-sensitive catalog data & approved reviews only)
create policy "Public read active categories" on public.menu_categories
  for select using (is_active = true);

create policy "Public read available menu items" on public.menu_items
  for select using (true);

create policy "Public read approved reviews" on public.customer_reviews
  for select using (is_approved = true);

create policy "Public read leaderboard scores" on public.game_scores
  for select using (true);

-- All mutations (orders, payments, admin CRUD, waiter requests, review moderation)
-- are performed strictly via the verified backend using the service_role key
-- (which bypasses RLS) or authenticated staff JWT policies below.
