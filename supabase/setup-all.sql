-- ==============================================================
-- Q-Order MULTI-TOKO: SETUP LENGKAP untuk project Supabase BARU (satu database, banyak toko).
-- Tempel seluruh isi file ini di Supabase > SQL Editor > Run. Cukup SEKALI.
-- (Gabungan 0001 sampai 0006, tidak perlu Supabase CLI.)
-- ==============================================================

-- ---------- 0001_schema.sql ----------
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


-- ---------- 0002_payment_estimate.sql ----------
-- Q-Order 0002: QRIS otomatis (gateway), estimasi waktu siap, waktu masak per menu.
-- Jalankan di SQL Editor Supabase setelah 0001_schema.sql.

alter table public.menu_items
  add column if not exists prep_minutes integer not null default 5 check (prep_minutes between 0 and 240);
alter table public.order_items
  add column if not exists prep_minutes integer not null default 5 check (prep_minutes between 0 and 240);
alter table public.store_settings
  add column if not exists kitchen_slots integer not null default 2 check (kitchen_slots between 1 and 20);

alter table public.orders
  add column if not exists payment_ref text,
  add column if not exists qris_payload text,
  add column if not exists payment_expires_at timestamptz,
  add column if not exists paid_via text check (paid_via is null or paid_via in ('manual', 'gateway')),
  add column if not exists estimated_ready_at timestamptz,
  add column if not exists estimated_minutes integer;

create unique index if not exists orders_payment_ref_key on public.orders (payment_ref) where payment_ref is not null;

-- Penjaga diperbarui: kolom pembayaran dan estimasi hanya boleh diubah backend (service role),
-- bukan lewat API Supabase langsung oleh staf.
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
     or new.created_at is distinct from old.created_at
     or new.payment_ref is distinct from old.payment_ref or new.qris_payload is distinct from old.qris_payload
     or new.payment_expires_at is distinct from old.payment_expires_at or new.paid_via is distinct from old.paid_via
     or new.estimated_ready_at is distinct from old.estimated_ready_at
     or new.estimated_minutes is distinct from old.estimated_minutes then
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


-- ---------- 0003_hardening.sql ----------
-- Q-Order 0003: pengerasan keamanan dan kecepatan. Aman dijalankan berulang.

-- 1) Batas file di tingkat bucket (bukan cuma di aplikasi): maksimal 2 MB, hanya JPG/PNG/WebP.
update storage.buckets
   set file_size_limit = 2097152,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id in ('branding', 'menu');

-- 2) Index untuk query yang sering jalan (anti-iseng per nomor WA, log notifikasi, laporan).
create index if not exists orders_unpaid_phone_idx
  on public.orders (customer_phone, created_at) where status = 'awaiting_payment';
create index if not exists notification_log_order_idx
  on public.notification_log (order_id);
create index if not exists orders_paid_report_idx
  on public.orders (paid_at) where payment_status = 'paid';


-- ---------- 0004_multitenant.sql ----------
-- Q-Order 0004: MULTI-TOKO. Banyak toko dalam SATU database, data dikunci per toko (tenant).
-- Hanya untuk database BARU (belum ada data toko). Jalankan setelah 0001-0003 (atau pakai setup-all.sql).
-- Prinsip: setiap tabel punya tenant_id; RLS membandingkan dengan toko milik staf yang login;
-- tabel anak dikunci dengan foreign key gabungan (id, tenant_id) supaya tidak bisa menyambung ke toko lain;
-- akses langsung dari luar (role anon, tanpa lewat web toko) ditolak untuk semua tabel. Pelanggan toko TIDAK perlu login:
-- web toko membaca menu dan membuat pesanan lewat server dengan filter toko.

do $$ begin
  if exists (select 1 from public.profiles) or exists (select 1 from public.menu_items)
     or exists (select 1 from public.orders) or exists (select 1 from public.dining_tables) then
    raise exception 'Database sudah berisi data satu toko. Migrasi multi-toko ini hanya untuk database baru.';
  end if;
end $$;
delete from public.store_settings;

-- ===== Toko =====
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$'),
  name text not null check (char_length(name) between 1 and 60),
  is_active boolean not null default true,
  payment_provider text not null default 'manual' check (payment_provider in ('manual', 'midtrans')),
  created_at timestamptz not null default now()
);
alter table public.tenants enable row level security; -- tanpa policy: hanya server (service role) yang bisa membaca

-- Kunci rahasia per toko (Midtrans, WhatsApp). Nilai rahasia disimpan TERENKRIPSI oleh aplikasi.
create table public.tenant_integrations (
  tenant_id uuid primary key references public.tenants (id) on delete cascade,
  midtrans_server_key_enc text,
  midtrans_is_production boolean not null default false,
  wa_provider text not null default 'none' check (wa_provider in ('none', 'fonnte', 'webhook')),
  wa_api_token_enc text,
  wa_webhook_url text,
  wa_webhook_secret_enc text,
  updated_at timestamptz not null default now()
);
alter table public.tenant_integrations enable row level security; -- tanpa policy

-- Nomor pesanan berurutan PER TOKO (tidak membocorkan jumlah pesanan toko lain).
create table public.tenant_counters (
  tenant_id uuid primary key references public.tenants (id) on delete cascade,
  last_order_no bigint not null default 0
);
alter table public.tenant_counters enable row level security; -- tanpa policy

-- ===== Kolom tenant_id di semua tabel =====
alter table public.profiles         add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.store_settings   add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.dining_tables    add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.categories       add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.menu_items       add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.option_groups    add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.options          add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.po_periods       add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.orders           add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.order_items      add column tenant_id uuid not null references public.tenants (id) on delete cascade;
alter table public.notification_log add column tenant_id uuid not null references public.tenants (id) on delete cascade;

-- store_settings: satu baris per toko (kunci = tenant_id)
alter table public.store_settings drop column id;
alter table public.store_settings add primary key (tenant_id);

-- Unik per toko (bukan global)
alter table public.profiles drop constraint if exists profiles_username_key;
alter table public.profiles add constraint profiles_tenant_username_key unique (tenant_id, username);
alter table public.dining_tables drop constraint if exists dining_tables_label_key;
alter table public.dining_tables add constraint dining_tables_tenant_label_key unique (tenant_id, label);

-- Nomor pesanan per toko
alter table public.orders alter column order_no drop identity;
alter table public.orders add constraint orders_tenant_order_no_key unique (tenant_id, order_no);

create or replace function public.assign_order_no()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.tenant_counters (tenant_id, last_order_no) values (new.tenant_id, 1)
  on conflict (tenant_id) do update set last_order_no = public.tenant_counters.last_order_no + 1
  returning last_order_no into new.order_no;
  return new;
end $$;
create trigger trg_orders_no before insert on public.orders
  for each row execute function public.assign_order_no();

-- ===== Foreign key gabungan: anak WAJIB satu toko dengan induknya =====
alter table public.menu_items    add constraint menu_items_id_tenant_key unique (id, tenant_id);
alter table public.categories    add constraint categories_id_tenant_key unique (id, tenant_id);
alter table public.option_groups add constraint option_groups_id_tenant_key unique (id, tenant_id);
alter table public.dining_tables add constraint dining_tables_id_tenant_key unique (id, tenant_id);
alter table public.po_periods    add constraint po_periods_id_tenant_key unique (id, tenant_id);
alter table public.orders        add constraint orders_id_tenant_key unique (id, tenant_id);

alter table public.menu_items drop constraint if exists menu_items_category_id_fkey;
alter table public.menu_items add constraint menu_items_category_fk
  foreign key (category_id, tenant_id) references public.categories (id, tenant_id) on delete set null (category_id);

alter table public.option_groups drop constraint if exists option_groups_menu_item_id_fkey;
alter table public.option_groups add constraint option_groups_item_fk
  foreign key (menu_item_id, tenant_id) references public.menu_items (id, tenant_id) on delete cascade;

alter table public.options drop constraint if exists options_group_id_fkey;
alter table public.options add constraint options_group_fk
  foreign key (group_id, tenant_id) references public.option_groups (id, tenant_id) on delete cascade;

alter table public.orders drop constraint if exists orders_table_id_fkey;
alter table public.orders add constraint orders_table_fk
  foreign key (table_id, tenant_id) references public.dining_tables (id, tenant_id) on delete set null (table_id);
alter table public.orders drop constraint if exists orders_po_period_id_fkey;
alter table public.orders add constraint orders_po_period_fk
  foreign key (po_period_id, tenant_id) references public.po_periods (id, tenant_id) on delete set null (po_period_id);

alter table public.order_items drop constraint if exists order_items_order_id_fkey;
alter table public.order_items add constraint order_items_order_fk
  foreign key (order_id, tenant_id) references public.orders (id, tenant_id) on delete cascade;
alter table public.order_items drop constraint if exists order_items_menu_item_id_fkey;
alter table public.order_items add constraint order_items_menu_item_fk
  foreign key (menu_item_id, tenant_id) references public.menu_items (id, tenant_id) on delete set null (menu_item_id);

alter table public.notification_log drop constraint if exists notification_log_order_id_fkey;
alter table public.notification_log add constraint notification_log_order_fk
  foreign key (order_id, tenant_id) references public.orders (id, tenant_id) on delete cascade;

-- Index per toko
create index on public.orders (tenant_id, status, created_at);
create index on public.orders (tenant_id, paid_at);
create index on public.menu_items (tenant_id, sort_order);
create index on public.categories (tenant_id, sort_order);
create index on public.dining_tables (tenant_id);
create index on public.po_periods (tenant_id, opens_at);
create index on public.profiles (tenant_id);
create index on public.order_items (tenant_id);

-- ===== Toko milik staf yang login =====
create or replace function public.staff_tenant()
returns uuid language sql stable security definer set search_path = ''
as $$ select tenant_id from public.profiles where id = auth.uid() and is_active $$;

-- Staf yang membuat baris (menu, meja, dll) otomatis mengisi tenant_id tokonya sendiri.
-- Backend (service role) wajib mengisi tenant_id secara eksplisit.
create or replace function public.set_tenant_id()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.tenant_id is null then new.tenant_id := public.staff_tenant(); end if;
  return new;
end $$;

create trigger trg_tenant_dining_tables before insert on public.dining_tables for each row execute function public.set_tenant_id();
create trigger trg_tenant_categories    before insert on public.categories    for each row execute function public.set_tenant_id();
create trigger trg_tenant_menu_items    before insert on public.menu_items    for each row execute function public.set_tenant_id();
create trigger trg_tenant_option_groups before insert on public.option_groups for each row execute function public.set_tenant_id();
create trigger trg_tenant_options       before insert on public.options       for each row execute function public.set_tenant_id();
create trigger trg_tenant_po_periods    before insert on public.po_periods    for each row execute function public.set_tenant_id();

-- Penjaga pesanan: tambah larangan memindahkan pesanan ke toko lain.
create or replace function public.guard_order_update()
returns trigger language plpgsql set search_path = ''
as $$
declare r text := public.staff_role();
begin
  if auth.uid() is null then return new; end if;
  if r is null then raise exception 'Tidak punya akses'; end if;
  if old.status in ('completed', 'cancelled') then raise exception 'Pesanan sudah final'; end if;

  if new.id is distinct from old.id or new.tenant_id is distinct from old.tenant_id
     or new.order_no is distinct from old.order_no
     or new.order_token is distinct from old.order_token or new.table_id is distinct from old.table_id
     or new.po_period_id is distinct from old.po_period_id or new.order_type is distinct from old.order_type
     or new.customer_name is distinct from old.customer_name or new.customer_phone is distinct from old.customer_phone
     or new.note is distinct from old.note or new.payment_method is distinct from old.payment_method
     or new.payment_claimed is distinct from old.payment_claimed or new.pickup_date is distinct from old.pickup_date
     or new.subtotal is distinct from old.subtotal or new.tax is distinct from old.tax
     or new.service_fee is distinct from old.service_fee or new.total is distinct from old.total
     or new.created_at is distinct from old.created_at
     or new.payment_ref is distinct from old.payment_ref or new.qris_payload is distinct from old.qris_payload
     or new.payment_expires_at is distinct from old.payment_expires_at or new.paid_via is distinct from old.paid_via
     or new.estimated_ready_at is distinct from old.estimated_ready_at
     or new.estimated_minutes is distinct from old.estimated_minutes then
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

-- ===== RLS: ganti semua policy lama dengan policy per toko =====
drop policy if exists profiles_select on public.profiles;
drop policy if exists settings_select on public.store_settings;
drop policy if exists settings_update on public.store_settings;
drop policy if exists tables_staff_select on public.dining_tables;
drop policy if exists tables_owner_all on public.dining_tables;
drop policy if exists categories_select on public.categories;
drop policy if exists menu_items_select on public.menu_items;
drop policy if exists option_groups_select on public.option_groups;
drop policy if exists options_select on public.options;
drop policy if exists po_periods_select on public.po_periods;
drop policy if exists categories_owner_all on public.categories;
drop policy if exists menu_items_owner_all on public.menu_items;
drop policy if exists option_groups_owner_all on public.option_groups;
drop policy if exists options_owner_all on public.options;
drop policy if exists po_periods_owner_all on public.po_periods;
drop policy if exists orders_staff_select on public.orders;
drop policy if exists orders_staff_update on public.orders;
drop policy if exists order_items_staff_select on public.order_items;
drop policy if exists notification_log_staff_select on public.notification_log;
drop policy if exists storage_owner_insert on storage.objects;
drop policy if exists storage_owner_update on storage.objects;
drop policy if exists storage_owner_delete on storage.objects;

-- Staf hanya melihat toko sendiri (staff_tenant() null untuk non-staf, jadi tidak ada yang cocok).
create policy profiles_select on public.profiles for select to authenticated
  using (tenant_id = public.staff_tenant() and (id = auth.uid() or public.staff_role() = 'owner'));
create policy settings_select on public.store_settings for select to authenticated
  using (tenant_id = public.staff_tenant());
create policy settings_update on public.store_settings for update to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');

create policy tables_staff_select on public.dining_tables for select to authenticated using (tenant_id = public.staff_tenant());
create policy categories_staff_select on public.categories for select to authenticated using (tenant_id = public.staff_tenant());
create policy menu_items_staff_select on public.menu_items for select to authenticated using (tenant_id = public.staff_tenant());
create policy option_groups_staff_select on public.option_groups for select to authenticated using (tenant_id = public.staff_tenant());
create policy options_staff_select on public.options for select to authenticated using (tenant_id = public.staff_tenant());
create policy po_periods_staff_select on public.po_periods for select to authenticated using (tenant_id = public.staff_tenant());

create policy tables_owner_write on public.dining_tables for all to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy categories_owner_write on public.categories for all to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy menu_items_owner_write on public.menu_items for all to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy option_groups_owner_write on public.option_groups for all to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy options_owner_write on public.options for all to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy po_periods_owner_write on public.po_periods for all to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');

create policy orders_staff_select on public.orders for select to authenticated using (tenant_id = public.staff_tenant());
create policy orders_staff_update on public.orders for update to authenticated
  using (tenant_id = public.staff_tenant()) with check (tenant_id = public.staff_tenant());
create policy order_items_staff_select on public.order_items for select to authenticated using (tenant_id = public.staff_tenant());
create policy notification_log_staff_select on public.notification_log for select to authenticated using (tenant_id = public.staff_tenant());

-- Storage: file disimpan di folder {tenant_id}/..., owner hanya boleh menulis di folder tokonya.
create policy storage_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('branding', 'menu') and public.staff_role() = 'owner'
              and (storage.foldername(name))[1] = public.staff_tenant()::text);
create policy storage_owner_update on storage.objects for update to authenticated
  using (bucket_id in ('branding', 'menu') and public.staff_role() = 'owner'
         and (storage.foldername(name))[1] = public.staff_tenant()::text);
create policy storage_owner_delete on storage.objects for delete to authenticated
  using (bucket_id in ('branding', 'menu') and public.staff_role() = 'owner'
         and (storage.foldername(name))[1] = public.staff_tenant()::text);

-- ===== Hak akses tabel =====
-- Akses langsung dari luar (role anon) ditolak. Pelanggan toko tetap tanpa login: halaman pelanggan dibaca lewat server.
revoke all on all tables in schema public from anon;
revoke all on public.tenants, public.tenant_integrations, public.tenant_counters from authenticated;
-- Hak yang dibutuhkan staf (RLS + trigger tetap membatasi baris dan kolom yang boleh diubah).
grant select, insert, update, delete on public.dining_tables, public.categories, public.menu_items,
  public.option_groups, public.options, public.po_periods to authenticated;
grant select, update on public.store_settings, public.orders to authenticated;
grant select on public.profiles, public.order_items, public.notification_log to authenticated;
grant all on all tables in schema public to service_role;


-- ---------- 0005_audit_receipts.sql ----------
-- Q-Order 0005: catatan perubahan pesanan (audit) untuk arsip struk. Aman dijalankan berulang.
-- Setiap pesanan punya riwayat: dibuat, "sudah bayar" ditekan pelanggan, lunas (siapa/lewat apa), status berubah,
-- dibatalkan (alasan), dan catatan manual dari owner. Dicatat otomatis oleh database (trigger), jadi tidak bisa terlewat
-- walau pesanan diubah lewat jalur mana pun. Staf hanya bisa MENAMBAH catatan, tidak bisa mengubah atau menghapus riwayat.

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete cascade,
  order_id uuid not null,
  kind text not null check (kind in ('created', 'claimed', 'paid', 'status', 'cancelled', 'note')),
  from_status text,
  to_status text,
  actor_id uuid,
  actor_name text,
  detail text check (char_length(detail) <= 500),
  created_at timestamptz not null default now(),
  foreign key (order_id, tenant_id) references public.orders (id, tenant_id) on delete cascade
);
create index if not exists order_events_order_idx on public.order_events (tenant_id, order_id, created_at);
alter table public.order_events enable row level security;

-- Nama pelaku selalu diisi database dari akun yang login (tidak bisa dipalsukan dari aplikasi).
create or replace function public.set_event_actor()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare uid uuid := auth.uid();
begin
  if uid is not null then
    new.actor_id := uid;
    select full_name || ' (' || role || ')' into new.actor_name from public.profiles where id = uid;
  end if;
  return new;
end $$;
drop trigger if exists trg_event_actor on public.order_events;
create trigger trg_event_actor before insert on public.order_events for each row execute function public.set_event_actor();

create or replace function public.log_order_event()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (tenant_id, order_id, kind, to_status, actor_name, detail)
    values (new.tenant_id, new.id, 'created', new.status, 'pelanggan',
            'Pesanan dibuat. Total ' || new.total::text || ', cara bayar ' || coalesce(new.payment_method, '-'));
    return new;
  end if;

  if new.payment_claimed and not old.payment_claimed then
    insert into public.order_events (tenant_id, order_id, kind, actor_name, detail)
    values (new.tenant_id, new.id, 'claimed', 'pelanggan', 'Pelanggan menekan "Saya sudah bayar"');
  end if;

  if new.payment_status = 'paid' and old.payment_status <> 'paid' then
    insert into public.order_events (tenant_id, order_id, kind, actor_name, detail)
    values (new.tenant_id, new.id, 'paid',
            case when new.paid_via = 'gateway' then 'gateway pembayaran' else 'sistem' end,
            'Lunas via ' || coalesce(new.paid_via, '-') || ', ' || coalesce(new.payment_method, '-') || ', ' || new.total::text);
  end if;

  if new.status is distinct from old.status then
    insert into public.order_events (tenant_id, order_id, kind, from_status, to_status, actor_name, detail)
    values (new.tenant_id, new.id,
            case when new.status = 'cancelled' then 'cancelled' else 'status' end,
            old.status, new.status,
            case when new.status = 'cancelled' and new.cancel_reason = 'Dibatalkan pelanggan' then 'pelanggan' else 'sistem' end,
            case when new.status = 'cancelled' then 'Alasan: ' || coalesce(new.cancel_reason, '-') else null end);
  end if;
  return new;
end $$;
drop trigger if exists trg_orders_log on public.orders;
create trigger trg_orders_log after insert or update on public.orders for each row execute function public.log_order_event();

drop policy if exists order_events_select on public.order_events;
drop policy if exists order_events_note on public.order_events;
create policy order_events_select on public.order_events for select to authenticated
  using (tenant_id = public.staff_tenant());
-- Staf hanya boleh menambah catatan manual ('note') untuk toko sendiri. Tidak ada policy update/delete: riwayat tak bisa diubah.
create policy order_events_note on public.order_events for insert to authenticated
  with check (tenant_id = public.staff_tenant() and kind = 'note');

revoke all on public.order_events from anon;
grant select, insert on public.order_events to authenticated;
grant all on public.order_events to service_role;


-- ---------- 0006_theme.sql ----------
-- Q-Order 0006: tampilan toko yang bisa diatur sendiri (template, warna, font, banner, blok PO) + label menu.
-- Aman dijalankan berulang. Isi tema disimpan sebagai data (JSON) dan DIVALIDASI di server; tidak ada kode bebas.
-- draft = yang sedang diedit owner (dilihat di pratinjau). published = yang dilihat pelanggan.

create table if not exists public.store_themes (
  tenant_id uuid primary key references public.tenants (id) on delete cascade,
  draft jsonb not null default '{}'::jsonb
    check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 30000),
  published jsonb not null default '{}'::jsonb
    check (jsonb_typeof(published) = 'object' and octet_length(published::text) <= 30000),
  updated_at timestamptz not null default now()
);
alter table public.store_themes enable row level security;

drop policy if exists store_themes_select on public.store_themes;
drop policy if exists store_themes_insert on public.store_themes;
drop policy if exists store_themes_update on public.store_themes;
-- Hanya owner toko itu yang boleh melihat dan mengubah tema tokonya. Pelanggan membaca lewat server (service role).
create policy store_themes_select on public.store_themes for select to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy store_themes_insert on public.store_themes for insert to authenticated
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');
create policy store_themes_update on public.store_themes for update to authenticated
  using (tenant_id = public.staff_tenant() and public.staff_role() = 'owner')
  with check (tenant_id = public.staff_tenant() and public.staff_role() = 'owner');

revoke all on public.store_themes from anon;
grant select, insert, update on public.store_themes to authenticated;
grant all on public.store_themes to service_role;

-- Label di kartu menu: Terlaris, Baru, Pedas, Vegetarian, Promo.
alter table public.menu_items add column if not exists badge text;
alter table public.menu_items drop constraint if exists menu_items_badge_check;
alter table public.menu_items add constraint menu_items_badge_check check (badge in ('best', 'new', 'spicy', 'veg', 'promo'));

