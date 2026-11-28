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
