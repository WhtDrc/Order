-- Q-Order: skema lengkap. 1 klien = 1 project Supabase.  Jalankan: supabase db push

-- ===== Staf =====
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_.]{3,24}$'),
  full_name text not null,
  role text not null check (role in ('owner', 'kasir', 'dapur')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.staff_role()
returns text language sql stable security definer set search_path = ''
as $$ select role from public.profiles where id = auth.uid() and is_active $$;

-- ===== Pengaturan toko (1 baris) =====
create table public.store_settings (
  id int primary key default 1 check (id = 1),
  name text not null default 'Nama Toko',
  tagline text,
  logo_url text,
  primary_color text not null default '#17382d' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  address text,
  phone text,
  tax_percent numeric(5, 2) not null default 0 check (tax_percent between 0 and 100),
  service_percent numeric(5, 2) not null default 0 check (service_percent between 0 and 100),
  qris_image_url text,
  accept_cash boolean not null default true,
  accept_qris boolean not null default true,
  accept_takeaway boolean not null default true,
  is_open boolean not null default true,
  closed_message text not null default 'Mohon maaf, toko sedang tutup.',
  po_closed_message text not null default 'Mohon maaf, masa PO telah habis. Jika ingin memesan dapat datang ke stand.',
  receipt_footer text not null default 'Terima kasih sudah memesan!',
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1) on conflict do nothing;

-- ===== Meja =====
create table public.dining_tables (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ===== Menu =====
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  description text,
  price integer not null check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.menu_items (category_id, sort_order);

create table public.option_groups (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  name text not null,
  is_required boolean not null default false,
  allow_multiple boolean not null default false,
  sort_order int not null default 0
);
create index on public.option_groups (menu_item_id);

create table public.options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.option_groups (id) on delete cascade,
  name text not null,
  price_delta integer not null default 0 check (price_delta >= 0),
  is_available boolean not null default true,
  sort_order int not null default 0
);
create index on public.options (group_id);

-- ===== Periode PO =====
create table public.po_periods (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  pickup_date date,
  quota int check (quota is null or quota > 0),
  is_closed_manually boolean not null default false,
  created_at timestamptz not null default now(),
  check (closes_at > opens_at)
);

-- ===== Pesanan =====
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity,
  order_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  table_id uuid references public.dining_tables (id) on delete set null,
  po_period_id uuid references public.po_periods (id) on delete set null,
  order_type text not null default 'dine_in' check (order_type in ('dine_in', 'takeaway', 'preorder')),
  customer_name text,
  customer_phone text,
  note text,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment', 'preparing', 'ready', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  payment_method text check (payment_method is null or payment_method in ('cash', 'qris')),
  payment_claimed boolean not null default false,
  subtotal integer not null check (subtotal >= 0),
  tax integer not null default 0 check (tax >= 0),
  service_fee integer not null default 0 check (service_fee >= 0),
  total integer not null check (total >= 0),
  pickup_date date,
  paid_at timestamptz,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (status, created_at);
create index on public.orders (paid_at);
create index on public.orders (table_id, status);
create index on public.orders (po_period_id);

-- Nama, harga, dan opsi disalin (snapshot) supaya pesanan lama tidak berubah saat menu diedit.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  menu_item_id uuid references public.menu_items (id) on delete set null,
  name text not null,
  price integer not null check (price >= 0),
  qty integer not null check (qty > 0),
  note text,
  options jsonb not null default '[]'::jsonb
);
create index on public.order_items (order_id);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null,
  status text not null,
  detail text,
  created_at timestamptz not null default now()
);

-- ===== Trigger =====
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

create trigger trg_orders_updated before update on public.orders
  for each row execute function public.set_updated_at();
create trigger trg_settings_updated before update on public.store_settings
  for each row execute function public.set_updated_at();

-- Penjaga: aturan berlaku walau API Supabase dipanggil langsung. Backend (service role) dilewati.
create or replace function public.guard_order_update()
returns trigger language plpgsql set search_path = ''
as $$
declare r text := public.staff_role();
begin
  if auth.uid() is null then return new; end if;
  if r is null then raise exception 'Tidak punya akses'; end if;
  if old.status in ('completed', 'cancelled') then raise exception 'Pesanan sudah final'; end if;

  if new.id is distinct from old.id or new.order_no is distinct from old.order_no
     or new.order_token is distinct from old.order_token or new.table_id is distinct from old.table_id
     or new.po_period_id is distinct from old.po_period_id or new.order_type is distinct from old.order_type
     or new.customer_name is distinct from old.customer_name or new.customer_phone is distinct from old.customer_phone
     or new.note is distinct from old.note or new.payment_method is distinct from old.payment_method
     or new.payment_claimed is distinct from old.payment_claimed or new.pickup_date is distinct from old.pickup_date
     or new.subtotal is distinct from old.subtotal or new.tax is distinct from old.tax
     or new.service_fee is distinct from old.service_fee or new.total is distinct from old.total
     or new.created_at is distinct from old.created_at then
    raise exception 'Data pesanan tidak boleh diubah';
  end if;

  if new.status is distinct from old.status and not (
       (old.status = 'awaiting_payment' and new.status in ('preparing', 'cancelled'))
    or (old.status = 'preparing' and new.status in ('ready', 'cancelled'))
    or (old.status = 'ready' and new.status in ('completed', 'cancelled'))
  ) then
    raise exception 'Transisi status tidak valid: % -> %', old.status, new.status;
  end if;

  if old.status = 'awaiting_payment' and new.status = 'preparing' and new.payment_status <> 'paid' then
    raise exception 'Pesanan harus lunas sebelum disiapkan';
  end if;

  if r = 'dapur' and (
       new.status = 'cancelled'
    or new.payment_status is distinct from old.payment_status
    or new.paid_at is distinct from old.paid_at
    or new.cancel_reason is distinct from old.cancel_reason
    or (old.status = 'awaiting_payment' and new.status is distinct from old.status)
  ) then
    raise exception 'Dapur tidak boleh mengubah pembayaran atau membatalkan pesanan';
  end if;

  return new;
end $$;

create trigger trg_orders_guard before update on public.orders
  for each row execute function public.guard_order_update();

-- ===== RLS =====
alter table public.profiles enable row level security;
alter table public.store_settings enable row level security;
alter table public.dining_tables enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.option_groups enable row level security;
alter table public.options enable row level security;
alter table public.po_periods enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.notification_log enable row level security;

-- Pesanan dibuat HANYA lewat server (service role), jadi tidak ada policy insert untuk orders/order_items.
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.staff_role() = 'owner');

create policy settings_select on public.store_settings for select to anon, authenticated using (true);
create policy settings_update on public.store_settings for update to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');

create policy tables_staff_select on public.dining_tables for select to authenticated
  using (public.staff_role() is not null);
create policy tables_owner_all on public.dining_tables for all to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');

create policy categories_select on public.categories for select to anon, authenticated
  using (is_active or public.staff_role() is not null);
create policy menu_items_select on public.menu_items for select to anon, authenticated using (true);
create policy option_groups_select on public.option_groups for select to anon, authenticated using (true);
create policy options_select on public.options for select to anon, authenticated using (true);
create policy po_periods_select on public.po_periods for select to anon, authenticated using (true);

create policy categories_owner_all on public.categories for all to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');
create policy menu_items_owner_all on public.menu_items for all to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');
create policy option_groups_owner_all on public.option_groups for all to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');
create policy options_owner_all on public.options for all to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');
create policy po_periods_owner_all on public.po_periods for all to authenticated
  using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');

create policy orders_staff_select on public.orders for select to authenticated
  using (public.staff_role() is not null);
create policy orders_staff_update on public.orders for update to authenticated
  using (public.staff_role() is not null) with check (public.staff_role() is not null);
create policy order_items_staff_select on public.order_items for select to authenticated
  using (public.staff_role() is not null);
create policy notification_log_staff_select on public.notification_log for select to authenticated
  using (public.staff_role() is not null);

-- ===== Realtime =====
alter publication supabase_realtime add table public.orders;

-- ===== Storage (bucket publik, upload hanya owner) =====
insert into storage.buckets (id, name, public)
values ('branding', 'branding', true), ('menu', 'menu', true)
on conflict (id) do nothing;

create policy storage_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('branding', 'menu') and public.staff_role() = 'owner');
create policy storage_owner_update on storage.objects for update to authenticated
  using (bucket_id in ('branding', 'menu') and public.staff_role() = 'owner');
create policy storage_owner_delete on storage.objects for delete to authenticated
  using (bucket_id in ('branding', 'menu') and public.staff_role() = 'owner');
