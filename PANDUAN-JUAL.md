# Panduan Q-Order Multi-Toko (satu database, banyak toko)

Satu deployment dan **satu database** melayani banyak toko. Tiap toko punya alamat sendiri
(`kopibudi.tokoku.id`), akun owner dan staf sendiri, menu sendiri, QR pembayaran sendiri, dan kunci Midtrans/WhatsApp
sendiri. Kalian membuat toko dan akun owner di panel `/platform`, lalu menyerahkannya. Owner mengurus isinya di `/admin`.

## 1. "Key" tiap toko dan kenapa datanya tidak tercampur

| Yang dimiliki toko | Fungsinya |
|---|---|
| **Alamat (slug)** `kopibudi.tokoku.id` | Server menentukan toko dari alamat yang dibuka, bukan dari input pengguna. |
| **`tenant_id`** di setiap tabel | Setiap baris data milik tepat satu toko. |
| **Akun staf terikat toko** | Sesi login hanya berlaku di alamat tokonya sendiri. Akun toko A yang dibuka di alamat toko B ditolak. |
| **Kunci Midtrans dan WhatsApp sendiri** | Disimpan terenkripsi (AES-256-GCM, diikat ke toko itu). Uang pelanggan masuk ke akun Midtrans toko, bukan ke kalian. |
| **Folder file sendiri** `{tenant_id}/...` | Logo, QRIS, dan foto menu tidak bisa ditimpa toko lain. |
| **Nomor pesanan sendiri** | Tiap toko mulai dari #1, jadi tidak membocorkan jumlah pesanan toko lain. |

Pengamannya berlapis, jadi satu bug tidak otomatis membocorkan data:
1. **RLS di database**: staf hanya melihat dan mengubah baris dengan `tenant_id` tokonya.
2. **Foreign key gabungan** `(id, tenant_id)`: baris anak (opsi menu, item pesanan) tidak bisa disambungkan ke induk toko lain.
3. **Database tidak bisa dibaca langsung dari luar** (orang yang cuma memegang anon key dan menembak database tanpa lewat web). Pelanggan toko tetap tanpa login: web toko membaca menu dan membuat pesanan lewat server, dengan filter toko.
4. **Kode server** selalu memfilter `tenant_id` (pembuatan pesanan, konfirmasi bayar, kelola staf, webhook).

Buktikan sendiri kapan saja dengan tes otomatis (membuat 2 toko sementara, mencoba menerobos, lalu menghapusnya):

```bash
npx tsx --env-file=.env.local scripts/test-isolation.ts
```

## 2. Menyiapkan (sekali saja)

**Supabase (Singapore).** Region tidak bisa diganti, jadi buat project baru di **Southeast Asia (Singapore)**.
1. SQL Editor: tempel seluruh isi `supabase/setup-all.sql`, Run.
2. Authentication, Sign In / Providers, Email: matikan **Allow new users to sign up**.
3. Project Settings, API: salin URL, anon/publishable key, dan service_role/secret key.

**Environment** (`.env.local` untuk lokal, Environment Variables untuk Vercel). Lihat `.env.example`. Yang baru:
`NEXT_PUBLIC_ROOT_DOMAIN`, `PLATFORM_ADMIN_EMAILS`, `SECRETS_ENCRYPTION_KEY`.
Buat kunci enkripsi sekali dan **simpan di tempat aman, jangan diganti** (kalau berubah, kunci toko yang sudah tersimpan tidak terbaca):
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

**Admin platform (kalian):**
```bash
npx tsx --env-file=.env.local scripts/create-platform-admin.ts email@kamu.com PasswordPanjang123
```
Lalu isi email itu di `PLATFORM_ADMIN_EMAILS`. Cek semuanya dengan `npx tsx --env-file=.env.local scripts/doctor.ts`.

**Ganti key lama.** Key yang pernah dikirim lewat chat, screenshot, atau ikut di arsip harus dianggap bocor.
Project baru otomatis punya key baru.

## 2b. Tes otomatis lewat terminal (tanpa ngecek fitur satu-satu)

Setelah `npm install` dan database siap (setup-all.sql atau 0005), jalankan dari folder project:

```bash
npm run cek     # kesiapan: env, database, migrasi, keamanan
npm run tes     # isolasi antar toko + nomor pesanan + alur lengkap end-to-end
npm run build   # memastikan kode bisa dibuild (sama seperti di Vercel)
```

`npm run tes` memakai toko uji sementara (dihapus otomatis), menyalakan aplikasi sendiri di port 3100 (hentikan dulu `npm run dev`),
dan menguji: halaman pelanggan, pesan tunai/QRIS/pre-order, hitungan pajak, anti-iseng, bayar dan struk WhatsApp (ke penerima tiruan),
catatan perubahan, peran dapur dan kasir, pembatalan, toko tutup, menu habis, halaman struk dan CSV, isolasi antar toko, dan 40 pelanggan bersamaan.
Hasilnya baris `LOLOS` atau `GAGAL`. Kalau ada GAGAL, kirim baris itu beserta teks `->` di bawahnya.

Yang tidak bisa diuji otomatis: Midtrans dan WhatsApp sungguhan, tampilan di HP, dan cetak ke printer thermal. Cek manual satu kali.

## 3. Menjalankan di komputer

```bash
npm install
npm run dev
```
1. Buka `http://localhost:3000/platform`, masuk, **Buat toko** (mis. slug `kopibudi`).
2. Buka toko di `http://kopibudi.localhost:3000` (Chrome/Edge/Firefox langsung bisa). Login di `/login` dengan username owner.
3. Kalau browser tidak mengenali `*.localhost`, isi `DEV_TENANT_SLUG=kopibudi` lalu buka `http://localhost:3000`.
4. `PAYMENT_PROVIDER=mock` di `.env.local` memberi QR tiruan dengan tombol simulasi bayar (hanya lokal, mati di production).

## 4. Deploy ke Vercel

1. Push ke GitHub, import di Vercel. Region fungsi sudah Singapore lewat `vercel.json` (`sin1`).
2. Isi semua environment variables. `NEXT_PUBLIC_ROOT_DOMAIN` = domain utama tanpa https (mis. `tokoku.id`).
   Kosongkan `PAYMENT_PROVIDER` dan `DEV_TENANT_SLUG` di production.
3. Settings, Domains: tambahkan `tokoku.id` **dan wildcard `*.tokoku.id`**. Wildcard butuh nameserver domain diarahkan ke Vercel
   (ikuti petunjuk di halaman Domains). Setelah itu setiap toko baru langsung punya alamat, tanpa mengatur DNS lagi.
4. Vercel paket Hobby hanya untuk pemakaian non-komersial. Untuk jualan ke klien cek ketentuan terbaru dan pakai paket Pro.

## 5. Menambah toko baru (sekitar 5 menit)

1. `tokoku.id/platform`, **Buat toko baru**: nama, alamat (slug), nama dan username owner, password awal.
2. Kirim ke owner: `https://SLUG.tokoku.id/login`, username, password awal (minta diganti di Admin, Staf).
3. Kalau toko mau QRIS otomatis: buka halaman toko di `/platform`, pilih **Midtrans**, isi **Server Key akun Midtrans toko itu**,
   dan daftarkan Notification URL `https://SLUG.tokoku.id/api/webhooks/midtrans` di dashboard Midtrans toko.
4. Owner mengisi Pengaturan, Menu, dan Meja, lalu mencetak QR meja (isinya otomatis memakai alamat tokonya).
5. Toko berhenti berlangganan? Di `/platform` pilih **Nonaktifkan**. Data tetap ada, tapi pelanggan dan staf tidak bisa membuka toko.

## 6. QR pembayaran untuk pelanggan toko

| Mode (diatur per toko di `/platform`) | Cara kerja | Konfirmasi |
|---|---|---|
| **Manual** (default) | Owner mengunggah gambar QRIS tokonya di Admin, Pengaturan. Uang langsung ke rekening toko. | Pelanggan tekan "Saya sudah bayar", kasir cek mutasi lalu **Tandai lunas**. |
| **Midtrans** | QRIS dinamis bernominal pas per pesanan, memakai akun Midtrans toko. | Otomatis lewat webhook. |

## 7. Kecepatan

- Supabase Singapore + fungsi Vercel `sin1` memangkas jarak server ke database (sebelumnya Mumbai dan Amerika).
- Halaman meja dan PO mengambil toko, pengaturan, dan menu **bersamaan**, dan data publiknya di-cache singkat (lihat bagian 11).
- Data toko di-cache 30 detik per instance, jadi tidak ada query tambahan di tiap request.
- Semua toko berbagi satu deployment, jadi tidak ada biaya dan perawatan per toko. Index sudah dibuat per toko.
- Lokal lemot? Jangan taruh project di OneDrive/Dropbox, exclude dari Windows Defender, dan hapus folder `.next` kalau membesar.
  Folder `.next` dan `node_modules` tidak boleh ikut di-zip atau di-commit.

## 8. QR: makan di tempat dan pre-order

Dua jenis QR, masing-masing langsung membuka menunya sendiri (Admin, **Meja dan QR**):

| QR | Isinya | Pelanggan masuk ke |
|---|---|---|
| **QR meja** (satu per meja) | `https://SLUG.domain/t/KODE-MEJA` | Menu makan di tempat, otomatis tahu mejanya |
| **QR Pre-Order** (satu untuk toko) | `https://SLUG.domain/po` | Menu pre-order (pilih tanggal pengambilan) |

Cetak lalu tempel. Pelanggan tidak perlu login atau install apa pun. QR memakai alamat toko, jadi cetak setelah alamat tokonya final.

## 8b. Tampilan toko yang bisa diatur sendiri

Admin, **Tampilan**: tiap toko mengatur gaya halaman pesannya tanpa menyentuh kode.

- **6 template siap pakai**: Klasik Hijau, Kafe Hangat, Gelap Elegan, Segar Pastel, Tegas Modern, Roti dan Kue. Memilih template mengisi warna, font, bentuk sudut, dan tata letak awal.
- **Gaya** yang bisa diubah: warna utama, warna aksen, 5 pasangan font, 4 bentuk sudut, 3 tata letak menu (kartu foto, daftar ringkas, kartu besar), dan 3 gaya kartu.
- **Isi tambahan** (makan di tempat dan pre-order diatur terpisah): banner dengan foto, pita pengumuman/promo, info toko (jam buka, Instagram, Google Maps). Khusus **Pre-order**: cara pesan, cerita toko, galeri foto (maks. 6), dan FAQ.
- **Label di kartu menu** (Terlaris, Baru, Pedas, Vegetarian, Promo), diatur di Admin, Menu.
- **Draf dan Terbitkan** dengan pratinjau langsung di samping (hanya pemilik toko yang melihat draf). Pelanggan melihat perubahan dalam sekitar 15 detik setelah diterbitkan. Ada tombol Buang perubahan draf dan Kembalikan ke bawaan.

Kenapa aman dan tidak merusak toko lain:
- Isinya **data**, bukan kode. Semua isian dibersihkan di server: pilihan di luar daftar dibuang, warna divalidasi, teks dibatasi panjangnya dan ditampilkan sebagai teks (tidak bisa menjalankan skrip).
- **Warna selalu terbaca**: warna teks dihitung otomatis dari kontras, jadi walau toko memilih warna aneh tulisan tetap jelas.
- Gambar hanya boleh dari folder toko itu sendiri (tidak ada gambar atau pelacak dari situs lain).
- Toko yang belum pernah mengatur tampilan tetap persis seperti sebelumnya.
- Alur pesan, harga, dan pembayaran tetap di server, jadi tampilan tidak bisa mengganggunya. Tiap toko hanya bisa mengubah tampilannya sendiri.

Tes: `npm run tes:tema` (mesin tema, tanpa database) dan `npm run tes` (sudah mencakup tampilan dan isolasi tema).
Migrasi: jalankan `supabase/migrations/0006_theme.sql` (sudah termasuk di `setup-all.sql`).

## 9. Struk penjualan dan catatan perubahan

**Struk disimpan oleh toko.** Admin, **Struk dan riwayat** menyimpan semua struk (makan di tempat dan pre-order):
- Filter tanggal, status (lunas, dibatalkan, belum dibayar), jenis, dan cari nomor atau nama. Unduh **CSV** untuk Excel/akuntan.
- Nomor struk jelas: tanggal + nomor pesanan toko itu, mis. `20261125-0012`. Isi struk (item, harga, pajak) tersimpan sebagai catatan saat transaksi, jadi tetap benar walau menu atau harga diubah kemudian.
- Struk bisa dicetak (kertas 80 mm) dari halaman struk.

**Struk ke pelanggan lewat WhatsApp** dikirim otomatis **saat pembayaran diterima**, untuk makan di tempat dan pre-order (kalau pelanggan mengisi nomor WA; di pre-order wajib). Isinya struk lengkap, nomor struk, dan perkiraan waktu siap. Saat pesanan siap, pelanggan dapat kabar lagi. Kalau pengiriman gagal, owner bisa **Kirim ulang** dari halaman struk.

**Kesalahan tercatat.** Setiap pesanan punya **Catatan perubahan** yang diisi otomatis oleh database: pesanan dibuat, pelanggan menekan "sudah bayar", lunas (siapa dan lewat apa), status berubah, dibatalkan (dengan alasan), dan hasil kirim WhatsApp (terkirim atau GAGAL). Owner juga bisa menambah **catatan manual** (mis. salah input, komplain, refund tunai). Riwayat hanya bisa ditambah, **tidak bisa diubah atau dihapus**, dan nama pelaku diisi oleh database dari akun yang login, jadi tidak bisa dipalsukan.

## 10. Nomor pesanan: per toko, tidak tumpang tindih

- Tiap toko punya hitungan sendiri yang mulai dari **#1**. Toko A dan toko B sama-sama boleh punya #1 karena datanya terpisah (tiap toko hanya melihat pesanannya sendiri; sistem sendiri mengenali pesanan lewat ID acak, bukan nomor ini).
- **Di dalam satu toko tidak mungkin kembar.** Nomor diberikan oleh database lewat penghitung atomik per toko, dan dijaga aturan unik `(toko, nomor)`. Dua pelanggan yang memesan di detik yang sama tetap dapat nomor berbeda.
- Buktikan dengan tes: `npx tsx --env-file=.env.local scripts/test-concurrency.ts` (80 pesanan bersamaan di dua toko, hasilnya harus berurutan dan tanpa kembar).
- Mau nomor antrean yang mulai dari 1 lagi tiap hari, atau diberi awalan huruf? Bisa ditambahkan; sekarang nomor terus bertambah dan struk memakai tanggal supaya tetap jelas.

## 11. Ringan dan cepat saat banyak yang mengakses

Sudah dibuat:
- **Cache singkat** untuk data publik: menu toko 20 detik, pengaturan toko 15 detik, status pesanan 2,5 detik. Seratus pelanggan yang membuka menu yang sama cukup memicu satu query ke database. Pembuatan pesanan **selalu membaca data segar** (ketersediaan menu, toko buka, harga), jadi cache tidak bisa membuat pelanggan memesan menu yang habis.
- **Polling pelanggan** setiap 6 detik dan berhenti kalau tab tidak terlihat. Layar kasir/dapur hanya menerima perubahan **tokonya sendiri** (filter realtime per toko) dan tidak memuat ulang berlebihan.
- **Pembatas banjir** di pembuatan pesanan (longgar, karena satu kafe bisa berbagi satu Wi-Fi) di atas anti-iseng di database.
- Semua akses data lewat REST (tidak ada masalah "terlalu banyak koneksi database"). Index per toko sudah ada, daftar struk dibatasi 25 per halaman.
- Server di Singapore, sama dengan database.

Yang perlu dipantau seiring bertambahnya toko:
- **Koneksi realtime Supabase**: tiap layar kasir/dapur yang terbuka memakai satu koneksi, dan ada batas per paket. Pantau di Supabase, Reports.
- **CPU/memori database**: kalau terus tinggi, naikkan ukuran compute di Supabase.
- Foto menu: kompres sebelum diunggah (sekitar 100-300 KB, format WebP/JPG) supaya halaman menu ringan di HP pelanggan.

## 12. Deploy dan upload di Vercel

**Mengunggah project ke Vercel** tidak dengan menyalin file. Alurnya:
1. Buat repo GitHub (private) dari folder project. `.env.local`, `node_modules`, dan `.next` otomatis tidak ikut (ada di `.gitignore`).
2. Vercel, **Add New, Project**, pilih repo itu. Framework terdeteksi Next.js otomatis.
3. Isi **Environment Variables** (sama seperti `.env.local`, kecuali `PAYMENT_PROVIDER` dan `DEV_TENANT_SLUG` dikosongkan, dan `NEXT_PUBLIC_ROOT_DOMAIN` diisi domain asli).
4. **Deploy**, lalu tambahkan domain dan wildcard `*.domain` di Settings, Domains.
5. Setiap `git push` berikutnya otomatis ter-deploy.

**Upload foto (logo, QRIS, foto menu) di Vercel.** Disk Vercel tidak permanen, jadi file **tidak disimpan di Vercel**. Alurnya: browser, fungsi Vercel (memeriksa jenis dan ukuran file), lalu **Supabase Storage** (folder per toko). Yang tersimpan hanya alamat gambarnya. Batasnya: 2 MB per gambar, hanya JPG/PNG/WebP, dan dibatasi juga di sisi storage. Batas permintaan Vercel (sekitar 4,5 MB) tidak terlampaui.

## 13. Ide berikutnya (belum dibuat)

- Tutup kas harian (hitung uang tunai di laci dibanding laporan, simpan selisihnya).
- Refund atau koreksi yang tercatat resmi di struk, bukan hanya catatan.
- Nomor antrean yang mulai dari 1 tiap hari.
- Cadangan otomatis laporan bulanan (CSV) dikirim ke email owner.
- Domain milik toko sendiri (`kopibudi.com`).

## 14. Yang perlu diketahui (kelebihan dan batasan)

- **Satu database dipakai bersama**: murah dan mudah dirawat, tapi kalau database bermasalah semua toko ikut terdampak.
  Pakai paket Supabase berbayar dengan backup otomatis untuk klien berbayar, dan jalankan `test-isolation.ts` setiap kali skema diubah.
- Alamat toko memakai **subdomain** (`slug.domain`). Domain milik toko sendiri (`kopibudi.com`) belum didukung.
- Database lama satu toko yang sudah berisi data tidak diupgrade otomatis (0004 menolak berjalan supaya data tidak salah tempat).
  Mulai dari project baru, lalu input ulang menu lewat Admin.
- Kode ini belum bisa dikompilasi dan dijalankan penuh di lingkungan penyusunnya (tanpa internet untuk `npm install`).
  Jalankan `npm run build` dan `test-isolation.ts` di komputer kalian sebelum dipakai klien.

## 15. Checklist sebelum go-live

- [ ] `setup-all.sql` dijalankan di project Supabase **Singapore** yang baru, dan sign up dimatikan. (Kalau sebelumnya sudah menjalankan versi lama: jalankan juga `supabase/migrations/0005_audit_receipts.sql`.)
- [ ] `scripts/test-isolation.ts` dan `scripts/test-concurrency.ts` hasilnya semua LOLOS.
- [ ] `scripts/doctor.ts` tidak ada yang GAGAL.
- [ ] `SUPABASE_SERVICE_ROLE_KEY` dan `SECRETS_ENCRYPTION_KEY` hanya di Environment Variables Vercel (tidak di repo, chat, atau arsip), dan `SECRETS_ENCRYPTION_KEY` sudah dicadangkan di tempat aman.
- [ ] `PAYMENT_PROVIDER` dan `DEV_TENANT_SLUG` kosong di production.
- [ ] Domain utama dan wildcard `*.domain` aktif di Vercel.
- [ ] Toko yang pakai Midtrans: Server Key sudah diisi, mode production sesuai, Notification URL sudah didaftarkan.
- [ ] Sudah uji satu pesanan penuh di satu toko (tunai dan QRIS), dari QR meja sampai selesai.
