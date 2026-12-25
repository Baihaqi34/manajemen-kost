# Website kos

Landing page untuk calon penghuni dan halaman admin untuk pengelola. Next.js, Tailwind CSS, dan Supabase (PostgreSQL).

```powershell
npm install
npm run dev
```

Buka http://localhost:3200. Selama Supabase belum disambungkan, landing page memakai data contoh dan booking tidak dikirim.

## Menyambungkan Supabase

1. Buat proyek di https://supabase.com/dashboard.
2. Buka **SQL Editor**. Jalankan isi `supabase/migrations/001_awal.sql`, `supabase/seed.sql`, `supabase/migrations/002_denah_dan_penghuni.sql`, `supabase/migrations/003_status_dari_penghuni.sql`, `supabase/migrations/004_dp_booking.sql`, `supabase/migrations/005_tagihan_bulanan.sql`, `supabase/migrations/006_qris.sql`, `supabase/migrations/007_biaya_dan_dp.sql`, `supabase/migrations/008_booking_wajib_dp.sql`, `supabase/migrations/009_pengingat_tagihan.sql`, lalu `supabase/migrations/010_tanggal_keluar.sql`, masing-masing sekali.
3. Matikan pendaftaran akun baru di pengaturan **Authentication**. Login hanya untuk admin.
4. Buat akun admin di **Authentication > Users**, lalu jalankan `supabase/tambah-admin.sql` dengan email akun itu.
5. Salin `.env.example` menjadi `.env.local`. Isi URL dan publishable key dari tombol **Connect**.
6. Jalankan ulang `npm run dev`, lalu masuk di `/admin`.
7. Isi **DP booking** di Pengaturan. Booking online tertutup sebelum ini diisi.

Aplikasi tidak memakai secret key. Jangan menaruhnya di proyek ini.

## Mengubah database

Simpan perubahan sebagai berkas baru di `supabase/migrations`, misalnya `010_nama.sql`, lalu:

```powershell
npx.cmd supabase db push --dry-run --remote
npx.cmd supabase db push --remote
```

Perintah pertama hanya melihat apa yang akan dijalankan. Di komputer baru, jalankan dulu `npx.cmd supabase login` dan `npx.cmd supabase link --project-ref <ref-proyek>`.

## Pembayaran QRIS (Kasera)

1. Isi `KASERA_API_KEY` di `.env.local`. Kunci `kp_test_` adalah mode uji: halaman pembayaran menampilkan tombol simulasi, dan tidak ada uang yang berpindah.
2. Isi `KOS_SERVER_KEY` dengan teks acak yang panjang. Daftarkan sidiknya di **SQL Editor**, sekali untuk setiap kunci:

   ```sql
   insert into private.server_key (hash) values (encode(sha256(convert_to('ISI_KOS_SERVER_KEY', 'UTF8')), 'hex'))
   on conflict (id) do update set hash = excluded.hash;
   ```

3. Setelah situs online dengan https, tambahkan webhook `https://alamat-situs/api/kasera` di dashboard Kasera, pilih ketiga event pembayaran, lalu isi `KASERA_WEBHOOK_SECRET`. Sebelum itu, status ditanyakan ke Kasera selama halaman pembayaran atau halaman admin dibuka.
4. Untuk uang sungguhan, ganti dengan kunci `kp_live_` dan webhook mode live.

Biaya QRIS ditanggung pembayar: Kasera menambahkannya di atas tagihan, dan rinciannya tampil di halaman pembayaran.

Semua kunci ini hanya ada di server. Jangan menaruhnya di repository.

## Pesan WhatsApp (Jalur Gaib)

1. Sambungkan nomor WhatsApp kos di https://jalurgaib.my.id.
2. Isi `WA_API_KEY` dan `WA_DEVICE` (awalannya `dev_`) di `.env.local`, lalu jalankan ulang server.

Pesan dikirim saat DP atau sewa diterima, saat booking dijawab, dan saat admin menekan **Kirim tagihan QRIS** atau **Kirim tautan pembayaran**. Kabar booking baru dikirim ke nomor WhatsApp di Pengaturan. Isi pesannya ada di `src/lib/messages.ts`. Selama `WA_DEVICE` kosong, tidak ada pesan otomatis dan tombolnya membuka WhatsApp biasa.

Pengingat tagihan dikirim sesuai hari yang dipilih di Pengaturan. Server memeriksanya setiap 10 menit antara jam 09.00 dan 20.00 WIB, jadi servernya harus terus menyala (`npm run build`, lalu `npm start`). Di layanan serverless seperti Vercel, pemeriksaan ini tidak berjalan sendiri. Setelah situs online, isi `SITE_URL` supaya tautan di pesan memakai alamat yang benar.

## Hak akses

- Pengunjung: membaca data kos dan mengirim booking lewat server situs, yang membuktikan diri dengan `KOS_SERVER_KEY`. Tidak bisa membaca booking dan data penghuni.
- Admin: akun yang ada di tabel `admins`. Akun lain yang berhasil login tetap ditolak.
- Aturan ini ada di database, bukan hanya di tampilan.

## Tes

`npm test` menguji tabel, aturan akses, dan booking di Postgres tertanam. Proyek Supabase asli tidak disentuh.

## Halaman admin

- **Ringkasan**: kamar terisi, booking dan sewa yang perlu ditangani, serta perkiraan sewa per bulan.
- **Booking**: setujui atau tolak booking yang sudah dibayar lewat QRIS. Uang yang harus dikembalikan juga tampil di sini. Yang disetujui langsung tercatat sebagai penghuni.
- **Penghuni**: tambah, ubah, pindah kamar, dan catat keluar pada tanggal pilihan. Kalau tanggalnya belum tiba, kamarnya baru kosong saat harinya, dan server harus menyala untuk memprosesnya. Status kamar mengikuti penghuninya.
- **Tagihan**: tagihan yang belum dibayar dan riwayat pembayaran semua penghuni. Jatuh tempo mengikuti tanggal masuk, dan tiap penghuni punya halaman QRIS pribadi.
- **Kamar dan lantai**: jumlah gedung, lantai, dan kamar bebas.
- **Tipe kamar**: harga, ukuran, fasilitas, dan denah tiap tipe.
- **Denah kos**: denah lahan. Tampil di landing page setelah disimpan.
- **Pengaturan**: nama kos, alamat, jam kunjungan, WhatsApp, DP booking, dan hari pengingat tagihan.

Tidak ada pendaftaran admin di situs. Admin hanya ditambah lewat `supabase/tambah-admin.sql`.

## Belum ada

- Rekap keuangan dan pengembalian dana otomatis.
