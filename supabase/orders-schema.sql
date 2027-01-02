-- Akatsuki-Store in-app orders (no wallet / no automatic payment)
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  status text not null default 'received'
    check (status in ('received','in_progress','completed','rejected')),
  product_id text not null,
  product_name text not null,
  offer_id text not null,
  offer_label text not null,
  amount_label text not null,
  account_identifier text not null,
  customer_email text,
  server text,
  customer_phone text not null,
  payment_method text not null,
  receipt_file_name text,
  receipt_data_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.orders enable row level security;
-- No public policies: only the server function (service role) can read/write.
create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
