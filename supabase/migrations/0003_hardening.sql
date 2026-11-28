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
