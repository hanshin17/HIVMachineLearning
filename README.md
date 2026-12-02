
# RuangAman

Aplikasi berbahasa Indonesia untuk skrining mandiri, konseling dan tes HIV dengan nama samaran (VCT), serta pendampingan terapi ARV. React dan Vite menggunakan satu API Express. Prisma menyimpan data pada SQLite.

## Jalankan di komputer

Gunakan Node.js 22.13 atau yang lebih baru. Buat `.env` dari `.env.example` (`Copy-Item .env.example .env` di PowerShell), lalu jalankan:

```sh
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Buka [RuangAman](http://localhost:5173). Vite meneruskan permintaan API ke port 3001. `npm run build` memeriksa tipe dan membangun aplikasi. `npm test` menjalankan pemeriksaan alur API dengan basis data sementara.

## Akun demonstrasi

Semua akun contoh memakai kata sandi `password123`. Akun, catatan, dan pesan yang dibuat oleh skrip seed bersifat fiktif.

| Peran | Email |
| --- | --- |
| Petugas klinik | `admin@ruangaman.id` |
| Konselor | `dr.nadia@ruangaman.id`, `konselor.budi@ruangaman.id` |
| Pasien | `pasien1@ruangaman.id`, `pasien2@ruangaman.id`, `pasien3@ruangaman.id` |
| Pengunjung | `publik1@ruangaman.id`, `publik2@ruangaman.id` |

Janji demo berakhiran `8841` (sudah hadir) dan `8842` (terjadwal) dan dapat ditemukan di halaman petugas. Hasil reaktif membutuhkan konfirmasi diagnosis sebelum akses pasien diberikan. Konselor yang ditugaskan mengaktifkan jadwal terapi setelah mencocokkannya dengan rencana perawatan. Rencana tes ulang nonreaktif dapat disesuaikan petugas sesuai penilaian klinis.

## Menyiapkan layanan produksi

Pakai basis data yang terpisah dari demo, jalankan migrasi, dan buat akun petugas serta konselor melalui proses administrasi klinik. Registrasi umum hanya membuat akun pengunjung. Tetapkan `JWT_SECRET` ke rahasia acak yang kuat, `PUBLIC_ORIGIN` ke alamat publik HTTPS, dan `CLINIC_TIME_ZONE` ke zona waktu layanan. Setelah `npm run build`, `npm start` menyajikan hasil produksi dan API pada satu origin. Tempatkan Express di belakang proksi HTTPS. Cookie produksi memerlukan HTTPS.

Sebelum memasukkan data pasien sungguhan, tinjau alur klinis, akses staf, masa simpan dan penghapusan data, audit, pencadangan dan pemulihan, serta persyaratan privasi bersama fasilitas kesehatan. Tampilan pengingat adalah pratinjau dan tiket memakai ilustrasi QR. Pesan diperbarui secara berkala saat percakapan terbuka.

Untuk pindah ke PostgreSQL atau Supabase, ubah provider Prisma dan URL koneksi, buat riwayat migrasi baru untuk PostgreSQL, lalu pindahkan data dengan proses yang menjaga relasi dan zona waktu. Migrasi SQLite di repositori khusus untuk SQLite.

## Gambar beranda

Foto ilustrasi disimpan di `public/konsultasi.png` dan dibuat dengan ImageGen bawaan. Prompt yang digunakan:

> Photorealistic editorial healthcare website hero photograph, landscape 4:3. In a warm modern Indonesian community health clinic, an Indonesian woman doctor wearing a cream hijab and sage green scrubs listens with an empathetic subtle smile to an adult Indonesian woman patient in a muted sand-colored sweater seen from the back three-quarter view on the left. The doctor is on the right looking at her patient, natural candid conversation, hands resting at a pale wood table. Soft daylight from windows, muted sage and ivory palette, quiet realistic atmosphere, subtle plants. Medium waist-up framing, no graphics, no typography, no watermark.
