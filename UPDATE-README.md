> **Catatan:** versi ini multi-toko. Mode QRIS (manual/Midtrans) dan WhatsApp sekarang diatur PER TOKO di panel `/platform`, bukan lewat environment. `PAYMENT_PROVIDER=mock` tetap ada hanya untuk uji lokal. Lihat `PANDUAN-JUAL.md`.

# Update 1: kartu menu, QRIS otomatis, estimasi waktu, struk

## 1. Pasang
1. Ekstrak zip ini ke folder project (`C:\Users\yosep\order`) dan pilih **Replace** untuk file yang sama.
   File yang ditimpa dibangun di atas versi kamu (tema putihmu tetap), jadi tidak ada perubahan tampilan kamu yang hilang.
2. Supabase, **SQL Editor**: tempel isi `supabase/migrations/0002_payment_estimate.sql`, lalu Run. Aman dijalankan sekali.
3. Tambahkan ke `.env.local` (lihat `.env.example`): `PAYMENT_PROVIDER=mock` untuk uji dulu.
4. Matikan server (Ctrl+C), lalu `npm run dev`. Tidak ada paket baru yang perlu dipasang.

## 2. Uji alur QRIS otomatis tanpa gateway (mode mock)
1. Pengaturan: pastikan "Terima QRIS" aktif (gambar QRIS tidak perlu di mode ini).
2. Buka halaman meja di jendela incognito, pesan, pilih **QRIS**. Muncul QR bernominal pas.
3. Klik **Simulasikan pembayaran (mode uji)**. Ini meniru notifikasi dari gateway.
4. Di `/kasir`: pesanan pindah sendiri ke **Disiapkan** dengan label "QRIS, lunas otomatis" dan "Target siap HH.mm". Di HP pelanggan muncul "Pembayaran diterima" dan perkiraan waktu siap.
5. Kasir/dapur: **Tandai siap**, lalu **Selesai**. Muncul struk yang bisa dicetak, dan pelanggan melihat struknya juga.

Mode mock mati otomatis saat `NODE_ENV=production`.

## 3. Pakai Midtrans sungguhan
Kenapa perlu gateway: QRIS statis (gambar QR toko) tidak bisa dideteksi, karena tidak ada pihak yang memberi tahu server kamu. QRIS dinamis dibuat per pesanan dengan nominal pas, dan gateway mengirim notifikasi (webhook) saat dibayar.

1. Daftar akun Midtrans (satu akun per toko), aktifkan QRIS, dan ambil **Server Key** (mulai dari Sandbox).
2. `.env.local`: `PAYMENT_PROVIDER=midtrans`, `MIDTRANS_SERVER_KEY=...`, `MIDTRANS_IS_PRODUCTION=false`.
3. Dashboard Midtrans, Settings, Payment: **Payment Notification URL** = `https://DOMAIN-KAMU/api/webhooks/midtrans`.
   Webhook butuh alamat publik. Untuk uji dari laptop pakai tunnel (mis. ngrok atau cloudflared), atau deploy dulu.
4. Uji dengan simulator pembayaran QRIS Midtrans Sandbox. Kalau lancar, ganti ke key production dan `MIDTRANS_IS_PRODUCTION=true`.

Keamanan webhook: tanda tangan diperiksa (SHA512), lalu status dicek ulang langsung ke Midtrans dan nominalnya dicocokkan dengan pesanan. Pembayaran yang masuk setelah pesanan dibatalkan dicatat di tabel `notification_log` (kind `payment_conflict`) untuk di-refund manual.

## 4. Fitur baru
- **Kartu menu**: grid 2 kolom. Ketuk kartu untuk membalik dan membaca deskripsi, ketuk lagi untuk kembali. Tombol + di depan menambah langsung (menu bervarian membuka pilihan).
- **Estimasi waktu**: isi **Waktu siap (menit)** per menu di Admin, Menu, dan **Kapasitas dapur** di Pengaturan. Rumus: waktu menu paling lama + 0,5 menit per porsi tambahan, ditambah antrean pesanan yang sedang disiapkan dibagi kapasitas dapur. Pesanan PO tidak memakai estimasi menit.
- **Struk**: muncul setelah kasir menekan **Selesai** (bisa dicetak, lebar 80mm), dan tampil di halaman pelanggan. WhatsApp: konfirmasi bayar + estimasi saat lunas, kabar saat siap, struk lengkap saat selesai.
- **Bunyi**: kasir berbunyi untuk pesanan tunai baru; semua peran berbunyi saat ada pesanan baru yang lunas (termasuk QRIS otomatis).
