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
