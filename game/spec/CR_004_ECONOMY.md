# CR-004 — Ekonomi inti Chassis Garage

- **ID:** CR-004
- **Judul:** Biaya masuk, koin lintasan, saldo awal, dan kuis isi koin
- **Tanggal:** 2026-12-15
- **Pemohon:** Pengembangan Chassis Garage
- **Status:** Selesai
- **Prioritas:** Tinggi
- **Klasifikasi:** Rule + Data + Visual

## Permintaan

Mengaktifkan ekonomi inti yang sudah ditetapkan pada rencana awal:

1. Saldo awal siswa baru 500 koin.
2. Biaya masuk lintasan 50 koin, dipotong di server sebelum run dimulai.
3. Koin lintasan 5 koin setiap 50 meter (otomatis terkumpul sesuai jarak).
4. Bonus rekor baru 50 koin.
5. Jeriken menambah 25% bensin.
6. Kuis isi koin terpisah memberi 100 koin saat saldo kurang dari 50 koin.
7. Upgrade garasi tetap gratis, tanpa koin, dan tanpa batas tiga soal per run.
8. Jawaban salah pada kuis upgrade memuat soal lain dari bank soal komponen.

## Alasan

Ekonomi inti sebelumnya masih berupa pratinjau: biaya masuk hanya ditampilkan,
koin lintasan bernilai nol, dan kuis isi koin belum tersedia. Selain itu ditemukan
dua penghambat mode Supabase:

- view `soal_siswa` belum mengekspos kolom `pembahasan` yang dibaca frontend;
- trigger `protect_profile_fields` ikut memblokir pembaruan koin/XP dari RPC
  `security definer`.

## Nilai Lama vs Nilai Baru

| Nilai | Lama | Baru |
|---|---|---|
| Saldo awal | 0 | 500 |
| Biaya masuk | Ditampilkan, tidak dipotong | 50 koin, dipotong RPC `start_game_run` |
| Koin lintasan | 0 | 5 koin per 50 m |
| Bonus rekor | 50 koin | 50 koin (tetap) |
| Jeriken | +18% | +25% |
| Kuis isi koin | Belum ada | 100 koin jika saldo < 50 |
| Bank soal komponen | 1 soal/komponen | 3 soal/komponen |
| Bank soal isi koin | Belum ada | 5 soal |

## Dampak

- Frontend: menu, HUD, hasil, dialog kuis isi koin, mode demo.
- Database: migration `20261215120000_game_economy.sql`.
- Rule: `game/spec/GAME_RULES.md` diperbarui.
- Keamanan: `game_progress` tidak lagi dapat ditulis langsung oleh siswa;
  siswa hanya membaca progres sendiri.

## Risiko dan Rollback

- Risiko: siswa lama dengan saldo 0 mendapat saldo awal 500 satu kali.
  Hanya diterapkan pada siswa tanpa riwayat run.
- Rollback: hentikan pemakaian RPC baru, lalu kembalikan nilai default kolom dan
  formula reward melalui migration baru. Data biaya masuk tersimpan di
  `game_entry_fees` untuk audit.

## Implementasi

- `assets/js/game/config.js`: konstanta ekonomi (`entryFee: 50`,
  `starterCoins: 500`, `coinIntervalMeters: 50`, `coinValue: 5`,
  `newBestBonus: 50`, `coinQuizReward: 100`, `fuelPickupAmount: 25`).
- `assets/js/game/scene.js`: pickup koin setiap 50 m, total koin run, dan
  penggambaran koin/jeriken.
- `assets/js/game/main.js`: penagihan biaya masuk async, saldo demo lokal,
  rincian hasil, submit ulang idempotent, dialog kuis isi koin, retry soal baru,
  pemuatan rekor server, serta sinkronisasi reward pencapaian ke saldo, XP/level,
  topbar, menu, hasil, dan dialog upgrade.
- `game.html` dan `assets/css/game.css`: HUD koin, peringatan saldo rendah,
  rincian hasil (termasuk bonus pencapaian), dialog kuis isi koin, dan
  penyesuaian responsif portrait/landscape.
- `supabase/migrations/20261215120000_game_economy.sql`: skema dan RPC ekonomi,
  perbaikan view `soal_siswa`, trigger profil, hak akses `game_progress`, serta
  bank soal tambahan.

## Pengujian

- `node --check` seluruh modul game lulus.
- Pengujian RPC via psql transaksi rollback lulus (biaya masuk, duplikat,
  submit, kuis komponen, kuis isi koin, penjagaan izin).
- Pengujian CDP mode demo lulus (30 assertion).
- Pengujian CDP responsif 390×844, 320×568, 844×390 lulus (109 assertion).
- Pengujian CDP mode Supabase asli dengan siswa sementara lulus (44 assertion),
  termasuk reward pencapaian `first_ride` dan `suspensi_master`.
- Migration diterapkan ke Supabase remote dan data siswa sementara dihapus.

## Commit

Perubahan digabungkan dalam commit rilis ekonomi Chassis Garage pada branch
`main` (lihat riwayat git).
