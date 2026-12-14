# CR-003 — Diagnostik dan stabilitas pemuatan game

## Gejala

- Game halaman boot dapat tersisa lama.
- Game kadang kembali atau menampilkan error saat sesi dipulihkan.
- Pengguna tidak tahu tahap pemuatan yang gagal.

## Perbaikan

- Menghilangkan listener `INITIAL_SESSION` dari race pemuatan auth.
- Menggunakan `supabase.auth.getSession()` langsung dengan timeout.
- Menambah retry 300 ms jika sesi belum tersedia saat pertama dipanggil.
- Menambahkan detail tahap boot:
  - memeriksa sesi;
  - memuat profil;
  - memuat progres garasi;
  - menyiapkan lintasan dan kontrol.
- Menjaga panel error game dengan opsi Muat ulang, Dashboard, dan Masuk kembali.

## Penyebab yang Tidak Diperbaiki oleh Kode

- Tidak ada sesi login di browser.
- Refresh token telah kedaluwarsa.
- Supabase tidak dapat dijangkau.
- Migration RPC belum diterapkan sehingga kuis tidak bekerja setelah halaman dimuat.

## Pemeriksaan Resource

- Semua resource game utama telah berhasil HTTP 200 pada server lokal.
- JavaScript auth guard dan game main lolos pemeriksaan sintaks.
