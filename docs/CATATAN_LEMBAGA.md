# Lembaga pada laporan TB-40

Tautan siap pakai untuk Rumah Belajar Al Fithrah adalah [/?org=rumah-belajar-al-fitrah](https://tb40.insanmustaqbal.or.id/?org=rumah-belajar-al-fitrah).

Parameter `org` berlaku saat kamu memulai tes baru. Melanjutkan tes lama tidak mengubah lembaganya. Daftar slug yang dikenal ada di `src/lib/orgs.ts`. Peramban menyimpan slug per ID sesi dan menyertakannya dalam tautan serta kode QR laporan. Slug yang tidak dikenal diabaikan.

## Kontrak PocketBase yang diperlukan

1. Buat koleksi `organizations` dengan kolom teks wajib `slug` (unik, berindeks) dan `name`. Masukkan kedua data berikut.

   | slug | name |
   | --- | --- |
   | rumah-belajar-al-fitrah | Rumah Belajar Al Fithrah |
   | yayasan-bina-insan-mustaqbal | Yayasan Bina Insan Mustaqbal |

2. Tambahkan relasi opsional `org_id` pada `submissions` ke satu rekaman `organizations`. Pada `POST /api/v0.3/submissions`, terima `org_id` berupa **slug**, cari rekaman berdasarkan slug, lalu simpan ID internal PocketBase sebagai relasi. Abaikan slug yang tidak dikenal. Sesi tanpa lembaga tetap sah. Pertahankan relasi saat memperbarui profil, kontak, dan jawaban.
3. Kembalikan `org_id` berupa slug dan `org_name` berupa nama resmi pada tingkat teratas respons pembuatan, `GET /api/v0.3/submissions/{id}`, `GET /api/v0.3/submissions/{id}/share`, serta setiap peserta di `GET /api/v0.3/events/{eventId}/submissions`. Kolom boleh kosong untuk data lama. Gunakan hasil perluasan relasi saat membaca peserta secara berkelompok.

Nama dari API diutamakan. Jika belum tersedia, laporan mencari nama berdasarkan slug API, parameter URL, lalu slug sesi milik peramban. Tanpa dukungan API, tautan yang hanya memuat ID tidak membawa lembaga ke perangkat lain. Daftar peserta dan CSV juga memerlukan data API.

## Batas kepemilikan

Daftar ID di peramban mencegah sesi tertukar di antarmuka. Migrasi satu kali menganggap ID aktif lama sebagai milik peramban karena tidak ada riwayat untuk memverifikasinya. Jika ID lama sudah tertimpa, ID asli tidak dapat dipulihkan dari kunci tersebut.

Batasi akses jawaban dan perubahan sesi di server dengan autentikasi atau kredensial penyuntingan terpisah. ID laporan, slug URL, serta penyimpanan lokal dapat diubah oleh pengguna. Endpoint publik untuk berbagi cukup memberikan hasil dan metadata laporan, tanpa jawaban mentah atau kontak.
