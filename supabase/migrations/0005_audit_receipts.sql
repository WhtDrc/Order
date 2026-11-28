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
