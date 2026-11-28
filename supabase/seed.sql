-- Data contoh untuk dev/demo. Jangan dipakai untuk klien asli.
-- 1) Buat dulu toko di /platform (atau scripts/create-tenant.ts), 2) ganti GANTI-SLUG di bawah (2 tempat) dengan slug tokonya,
-- 3) jalankan di SQL Editor.
do $$
declare t uuid;
begin
  select id into t from public.tenants where slug = 'GANTI-SLUG';
  if t is null then raise exception 'Toko dengan slug GANTI-SLUG tidak ada. Buat dulu di /platform.'; end if;

  update public.store_settings set name = 'Kopi Pagi', tagline = 'Kopi dan makanan rumahan' where tenant_id = t;

  insert into public.dining_tables (tenant_id, label)
  select t, x from unnest(array['1', '2', '3', '4', '5', '6', '7', '8']) as x;

  with c as (
    insert into public.categories (tenant_id, name, sort_order) values (t, 'Makanan', 1), (t, 'Minuman', 2) returning id, name
  ), i as (
    insert into public.menu_items (tenant_id, category_id, name, description, price, sort_order)
    select t, c.id, m.n, m.d, m.p, m.s from c join (values
      ('Makanan', 'Nasi Goreng Kampung', 'Telur mata sapi, acar, kerupuk', 25000, 1),
      ('Makanan', 'Mie Ayam Bakso', 'Ayam kecap, bakso sapi, pangsit', 22000, 2),
      ('Makanan', 'Sate Ayam', 'Sepuluh tusuk dengan bumbu kacang', 28000, 3),
      ('Minuman', 'Kopi Susu Aren', 'Espresso, susu segar, gula aren', 18000, 1),
      ('Minuman', 'Es Teh Manis', 'Teh tubruk dengan es batu', 6000, 2)
    ) as m (cat, n, d, p, s) on m.cat = c.name
    returning id, name
  ), g as (
    insert into public.option_groups (tenant_id, menu_item_id, name, is_required, allow_multiple, sort_order)
    select t, i.id, 'Ukuran', true, false, 1 from i where i.name = 'Kopi Susu Aren'
    union all
    select t, i.id, 'Topping', false, true, 2 from i where i.name = 'Kopi Susu Aren'
    returning id, name
  )
  insert into public.options (tenant_id, group_id, name, price_delta, sort_order)
  select t, g.id, o.n, o.p, o.s from g join (values
    ('Ukuran', 'Regular', 0, 1), ('Ukuran', 'Large', 5000, 2),
    ('Topping', 'Boba', 4000, 1), ('Topping', 'Extra shot', 5000, 2)
  ) as o (grp, n, p, s) on o.grp = g.name;
end $$;
