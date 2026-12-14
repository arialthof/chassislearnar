# CR-002 — Stabilitas sesi saat membuka game

- Status: Implementasi dalam pemeriksaan
- Prioritas: Tinggi
- Klasifikasi: Arsitektur

## Permintaan

Halaman game tidak boleh loncat kembali ke login atau dashboard secara tak terduga ketika:

- sesi Supabase sedang dipulihkan;
- access atau refresh token sedang diperbarui;
- profil sedang dimuat;
- koneksi ke Supabase lambat;
- halaman baru dibuka langsung melalui URL.

## Masalah

`requireAuth()` sebelumnya memanggil `getSession()` lalu menganggap semua kegagalan sebagai logout atau timeout. Game memanggil guard tanpa membedakan sesi belum siap, sesi kedaluwarsa, dan timeout profil.

## Implementasi

Perubahan dibuat pada:

- `assets/js/auth-guard.js`
- `assets/js/game/main.js`
- `game.html`

Perubahan utama:

- Menambahkan opsi `redirectOnInvalid` pada `requireAuth()`.
- Menunggu `INITIAL_SESSION` Supabase sebelum menetapkan sesi kosong.
- Tetap mempertahankan pemeriksaan `getSession()` sebagai fallback race.
- Memisahkan timeout dari refresh token invalid.
- Tidak melakukan redirect otomatis dari game bootstrap.
- Menampilkan panel error khusus jika sesi login tidak tersedia.
- Menambahkan tautan Masuk kembali pada panel error game.

## Aturan Redirect

Redirect dari game tidak boleh terjadi untuk:

- timeout pemulihan sesi;
- timeout pemuatan profil;
- race callback `INITIAL_SESSION`;
- refresh token yang sedang diproses.

Redirect login hanya boleh terjadi jika:

- session benar-benar kosong dan pengguna tidak sedang dalam pemulihan;
- refresh token dinyatakan invalid;
- akun dinonaktifkan.

## Risiko

Sesi invalid dapat membiarkan layar error lebih lama sebelum pengguna memilih masuk kembali. Login sesi benar-benar belum ada tetap dipisahkan sebagai state error.

## Pengujian yang Dibutuhkan

- Masuk dashboard lalu buka game.
- Buka game lalu refresh halaman.
- Buka game dengan sesi valid.
- Buka game dalam mode demo.
- Buka game tanpa sesi.
- Refresh token kedaluwarsa.
- Supabase lambat atau tidak dapat dijangkau.
- Profil gagal dimuat tetapi sesi masih valid.
