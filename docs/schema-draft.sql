create extension if not exists pgcrypto;

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references menu_categories(id),
  name text not null,
  description text,
  price_pence integer not null,
  is_active boolean not null default true,
  kitchen_station text not null default 'main',
  square_item_id text,
  created_at timestamptz not null default now()
);

create table menu_item_options (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references menu_items(id) on delete cascade,
  name text not null,
  price_delta_pence integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number bigint generated always as identity unique,
  order_type text not null check (order_type in ('takeaway', 'delivery')),
  status text not null check (status in ('new', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_method text not null check (payment_method in ('cash', 'card')),
  notes text,
  subtotal_pence integer not null default 0,
  tax_pence integer not null default 0,
  total_pence integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id text,
  item_name text not null,
  unit_price_pence integer not null,
  quantity integer not null check (quantity > 0),
  line_total_pence integer not null,
  notes text,
  created_at timestamptz not null default now()
);

create table order_item_options (
  id uuid primary key default gen_random_uuid(),
  order_item_id uuid not null references order_items(id) on delete cascade,
  option_name text not null,
  price_delta_pence integer not null default 0,
  created_at timestamptz not null default now()
);

create index orders_created_at_idx on orders (created_at desc);
create index orders_status_idx on orders (status);
create index order_items_order_id_idx on order_items (order_id);
create index order_item_options_order_item_id_idx on order_item_options (order_item_id);
