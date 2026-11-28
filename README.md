> **Menjual template ini ke klien (Vercel + Supabase Singapore, onboarding, keamanan, kecepatan): baca `PANDUAN-JUAL.md`.**

# Q-Order (template toko)

Pesan lewat QR meja dan pre-order (PO), dengan aplikasi kasir/dapur/admin terpisah.
Next.js 16 (App Router) + Tailwind v4 + Supabase. **Multi-toko: satu deployment + satu database untuk banyak toko.** Tiap toko punya alamat sendiri (`kopibudi.tokoku.id`), akun owner/staf sendiri, dan kunci pembayaran sendiri. Data antar toko dikunci di database (`tenant_id` + RLS).

## Dua aplikasi dalam satu kode

| | Pemesan (mobile app, tanpa login) | Staf (login username + password) |
|---|---|---|
| Alamat | `kopibudi.tokoku.id/t/[token]` (QR meja), `/po`, `/order/[token]` | `kopibudi.tokoku.id/login`, `/kasir`, `/admin/*` |
| Tampilan | Terang, daftar menu, keranjang melayang | Header hijau, papan pesanan, menu admin |
| Fitur | Menu, varian/topping, checkout, bayar tunai/QRIS, status realtime (polling), batal sebelum bayar | Tandai lunas, dapur, laporan, menu, meja + QR, PO, staf, pengaturan |

Role: **owner** (semua), **kasir** (terima bayar, batalkan, dapur), **dapur** (hanya pesanan lunas: siap dan selesai).

- **Struk dan riwayat** (Admin): arsip struk penjualan (makan di tempat dan pre-order), filter, CSV, cetak, kirim ulang WhatsApp, dan catatan perubahan per pesanan yang tidak bisa diubah.
- **Tampilan** (Admin): 6 template, warna, font, bentuk, tata letak, banner, pengumuman, info toko, dan khusus PO cerita/galeri/FAQ, dengan draf, pratinjau, dan terbitkan. Plus label menu (Terlaris, Baru, dll).
- **QR meja** (makan di tempat) dan **QR Pre-Order** (langsung ke menu PO).
- Struk WhatsApp dikirim otomatis saat pembayaran diterima.

Plus **panel platform** (`tokoku.id/platform`, khusus kalian): buat toko + akun owner, isi kunci Midtrans/WhatsApp tiap toko, nonaktifkan toko.

## Pasang (lokal)

1. `npm install`, lalu `cp .env.example .env.local` dan isi nilainya (lihat komentar di file itu).
2. Buat project Supabase **baru** (region **Singapore**), tempel isi `supabase/setup-all.sql` di SQL Editor, Run (sekali).
3. Supabase, Authentication: matikan **Allow new users to sign up**.
4. Buat admin platform: `npx tsx --env-file=.env.local scripts/create-platform-admin.ts EMAIL PASSWORD` (email itu juga diisi di `PLATFORM_ADMIN_EMAILS`).
5. `npm run dev`, buka `http://localhost:3000/platform`, masuk, **Buat toko**. (Atau lewat terminal: `scripts/create-tenant.ts`.)
6. Buka toko di `http://SLUG.localhost:3000` (Chrome/Edge langsung bisa), login di `/login`, isi Pengaturan, Menu, Meja.
7. Cek kesiapan: `npx tsx --env-file=.env.local scripts/doctor.ts`

> Database lama satu toko (migrasi 0001-0003 yang sudah berisi data) tidak bisa langsung di-upgrade: 0004 menolak berjalan kalau sudah ada data, supaya tidak ada data yang salah tempat. Pakai project baru.

## Alur pesanan

`awaiting_payment` (pelanggan pesan) → kasir **Tandai lunas** → `preparing` (dapur) → `ready` → `completed`. Bisa `cancelled` kapan pun sebelum selesai (kasir/owner).

- **Bayar di awal**: pesanan belum lunas tidak muncul di dapur. Tunai: pelanggan bayar ke kasir. QRIS: pelanggan scan QRIS toko, tekan "Saya sudah bayar", kasir cek mutasi lalu tandai lunas.
- **PO**: diatur di Admin, Pre-order (buka, tutup, tanggal ambil, kuota). Jam diperiksa di **server**, termasuk saat kirim pesanan, jadi pesanan setelah tutup ditolak walau halaman masih terbuka. PO tunai berarti bayar saat ambil: kasir menandai lunas saat pelanggan datang.
- **Struk WhatsApp**: terkirim saat lunas dan saat siap. Diatur per toko di `/platform` (`none`, `fonnte`, atau `webhook` untuk menumpang sistem WA yang sudah ada: server mengirim POST JSON `{to, message}`). Hasil tiap pengiriman dicatat di tabel `notification_log`. Di kartu pesanan ada tombol **Struk** untuk kirim manual lewat wa.me.

## Keamanan (ringkas)

- **Isolasi antar toko berlapis**: (1) toko ditentukan dari alamat (subdomain), bukan dari input pengguna; (2) setiap tabel punya `tenant_id` dan RLS membandingkannya dengan toko milik staf yang login; (3) tabel anak (opsi menu, item pesanan, dll) memakai foreign key gabungan `(id, tenant_id)` sehingga tidak bisa menyambung ke toko lain; (4) database tidak bisa dibaca langsung dari luar tanpa lewat web toko; pelanggan tetap tanpa login karena web membaca lewat server dengan filter toko; (5) sesi login hanya berlaku di alamat tokonya sendiri.
- Kunci Midtrans/WhatsApp tiap toko disimpan **terenkripsi** (AES-256-GCM, diikat ke toko itu) dan hanya terbaca server. Owner toko tidak bisa melihatnya.
- Harga **selalu dihitung ulang di server** dari database (`lib/pricing.ts`, `lib/create-order.ts`). Browser tidak bisa mengirim harga.
- Pesanan dibuat hanya lewat server (service role). Tidak ada policy insert untuk pelanggan.
- Trigger `guard_order_update` menjaga transisi status dan kolom yang boleh diubah per role, walau API Supabase dipanggil langsung.
- Nomor pesanan berurutan per toko (tidak membocorkan jumlah pesanan toko lain). Upload gambar dikunci ke folder toko sendiri.
- Anti-iseng: maksimal 3 pesanan belum dibayar per meja dan per nomor WA dalam 30 menit.
- `SUPABASE_SERVICE_ROLE_KEY` hanya di server (`lib/supabase/admin.ts` memakai `server-only`).

## Onboarding toko baru (sekitar 5 menit)

1. `/platform`, Buat toko: nama, alamat (slug), akun owner.
2. Kirim ke owner: `https://SLUG.tokoku.id/login`, username, dan password awal.
3. Kalau toko pakai QRIS otomatis: di halaman toko di `/platform`, pilih mode Midtrans dan isi Server Key toko itu. Kalau tidak, owner cukup mengunggah gambar QRIS di Pengaturan.
4. Perbaikan kode: push ke repo, satu deploy berlaku untuk semua toko. Perubahan skema: tambah file migrasi baru, jalankan sekali di SQL Editor.

## Catatan

- Kode ini ditulis tanpa bisa dijalankan di lingkungan penyusunnya (tanpa akses internet untuk `npm install`), jadi belum dikompilasi atau diuji. Perkirakan perbaikan kecil di jalan pertama `npm run dev` / `npm run build`.
- Tipe database ditulis manual di `lib/types.ts`. Untuk tipe otomatis: `supabase gen types typescript`.
- Warna utama toko diatur di Pengaturan (mode terang). Mode gelap memakai warna champagne.
- `proxy.ts` hanya memeriksa sudah login. Pengecekan role ada di `requireStaff` dan RLS.
