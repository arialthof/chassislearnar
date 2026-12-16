# Tahap 7–10 — Lintasan, Pencapaian, Pengujian, dan Rilis

## Tahap 7 — Lintasan lanjutan

Sudah ditambahkan:

- checkpoint lintasan: 100, 500, 1000, 2000, dan 5000 meter;
- pickup bensin/jeriken: 250, 750, 1250, 2250, dan 3500 meter;
- pickup menambah **25%** bensin (hingga maksimum 100%);
- kesulitan terrain meningkat hingga batas maksimum;
- event HUD untuk checkpoint dan pickup;
- pembuatan visual marker checkpoint dan jeriken pada terrain;
- koin lintasan setiap 50 meter dan indikator koin pada HUD;
- parameter lintasan dan ekonomi terpusat di `assets/js/game/config.js`.

## Tahap 8 — Pencapaian dan Ekonomi

Migration tersedia dan sudah diterapkan ke project Supabase remote:

- `20261215010000_add_game_missions_achievements.sql`
- `20261215011000_add_game_unlock_rpc.sql`
- `20261215120000_game_economy.sql`

Fitur:

- tabel pencapaian, pencapaian siswa, dan misi (misi belum diaktifkan di UI);
- RPC `refresh_game_achievements` yang memberi reward koin dan XP satu kali;
- leaderboard rekor lintasan (`game_leaderboard`);
- saldo awal 500 koin, biaya masuk 50 koin, koin lintasan 5 per 50 m, bonus
  rekor 50 koin, dan XP lintasan 5 per 50 m;
- RPC `start_game_run`, `submit_game_run`, dan `submit_coin_quiz` (100 koin
  hanya saat saldo < 50);
- tabel `game_entry_fees` untuk audit biaya masuk dan idempotency;
- `game_progress` hanya dapat dibaca siswa; perubahan level lewat RPC upgrade;
- bank soal komponen 3 soal/komponen dan kuis isi koin 5 soal;
- jawaban salah kuis upgrade memuat soal baru, tanpa batas tiga soal per run;
- frontend menampilkan saldo, peringatan saldo rendah, dialog kuis isi koin,
  rincian hasil (termasuk **Bonus pencapaian**), serta daftar pencapaian menu;
- reward pencapaian langsung memperbarui saldo, XP/level profil di memori,
  topbar, menu, hasil lintasan, dan catatan dialog upgrade.

Pencapaian:

- First Ride (`first_ride`, +25 koin/+20 XP);
- Jarak 500 m (+50/+40), 1.000 m (+100/+80), 5.000 m (+500/+300);
- Master Suspensi/Rem/Kemudi/Roda (+100 koin/+60 XP per komponen).

## Tahap 9 — Pengujian

Pengujian yang sudah dijalankan:

- `node --check` pada seluruh modul JavaScript game;
- lint migration dan penerapan migration ke Supabase remote;
- pengujian RPC langsung via psql dalam transaksi rollback (biaya masuk,
  idempotensi/duplikat, submit run, kuis komponen, kuis isi koin, dan
  penjagaan izin);
- pengujian browser mode demo end-to-end (saldo awal 500, biaya 50, koin
  lintasan, bonus rekor, persistensi upgrade, jawaban salah → soal baru,
  peringatan saldo rendah, kuis isi koin salah → soal baru → +100, mulai run
  setelah kuis);
- pengujian browser mode Supabase asli dengan siswa sementara: login, biaya
  masuk tercatat di `game_entry_fees`, submit run dan pencapaian `first_ride`
  tercatat serta tampil di hasil/menu, saldo dan XP/level cocok dengan DB,
  kuis upgrade salah → soal baru → benar, riwayat upgrade tercatat, level 5
  memicu `suspensi_master` (+100 koin/+60 XP) dan langsung tercermin di UI,
  run kedua non-rekor tanpa reward koin, serta saldo akhir cocok dengan DB;
- pengujian responsif CDP pada 390×844, 320×568, dan 844×390: tidak ada
  overflow horizontal; menu, HUD, jeda, hasil, garasi, dialog komponen, dan
  kuis isi koin berada dalam viewport atau dapat digulir; hasil landscape
  ringkas muat tanpa scroll internal bahkan dengan baris bonus pencapaian;
- tidak ada error runtime atau console error pada halaman game;
- data siswa uji sementara dihapus setelah pengujian.

## Tahap 10 — Siap Rilis

Status saat ini:

- implementasi frontend game lengkap (gameplay, garasi, ekonomi, kuis,
  pencapaian, hasil, mode demo, responsif);
- seluruh migration Supabase sudah diterapkan remote;
- pengujian browser nyata (desktop, portrait, landscape) lulus;
- tidak ada console error pada halaman game;
- seluruh aset lokal (tanpa CDN);
- rilis di-commit ke branch `main`, di-push ke remote, dan diverifikasi di
  GitHub Pages.

Checklist rilis terperinci ada di `RELEASE_CHECKLIST.md`.

Catatan tindak lanjut di luar cakupan game:

- halaman materi dan kuis reguler;
- halaman profil/riwayat lengkap;
- panel guru;
- aktivasi UI misi harian.
