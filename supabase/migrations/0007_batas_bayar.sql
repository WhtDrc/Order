-- Q-Order 0007: batas waktu pembayaran pada pesanan. Aman dijalankan berulang.
-- Diisi otomatis oleh database saat pesanan dibuat (belum bayar): waktu pesan + 15 menit.
-- Ubah angka 15 di bawah kalau batas bayar toko berbeda. Sebaiknya samakan dengan masa berlaku QRIS di Midtrans.
-- Pesanan lama dibiarkan kosong (ditampilkan "-").

alter table public.orders add column if not exists payment_expires_at timestamptz;

create or replace function public.set_payment_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.payment_expires_at is null and new.payment_status = 'unpaid' then
    new.payment_expires_at := coalesce(new.created_at, now()) + interval '15 minutes';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_set_payment_expiry on public.orders;
create trigger orders_set_payment_expiry
  before insert on public.orders
  for each row execute function public.set_payment_expiry();
