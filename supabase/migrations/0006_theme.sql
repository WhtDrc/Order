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
