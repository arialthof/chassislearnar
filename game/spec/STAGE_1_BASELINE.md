# Tahap 1 — Baseline Game Saat Ini

Tanggal pemeriksaan: 14 Desember 2026

## Status

Tahap 1 berfokus pada pencatatan baseline implementasi game sebelum pemisahan engine atau penambahan backend lanjutan.

## Pemeriksaan Sintaks

Pemeriksaan sintaks berhasil untuk:

- `assets/js/game/main.js`
- `assets/js/game/scene.js`
- `assets/js/game/input.js`

## Pemeriksaan HTTP Lokal

Server pengujian:

```text
python3 -u -m http.server 5510 --bind 127.0.0.1
```

Hasil pemeriksaan:

- 16 dari 16 file wajib berhasil dimuat dengan HTTP 200.
- `game.html` dapat diakses.
- CSS game dan komponen dapat diakses.
- Vendor Lucide dan Supabase dapat diakses.
- JavaScript game dapat diakses.
- Image logo game dapat diakses.

## Komponen yang Sudah Ada

- Canvas lintasan;
- fisika kendaraan 2D;
- kontrol keyboard gas dan rem;
- kontrol sentuh gas dan rem;
- jeda dan lanjut;
- penghitung jarak;
- penghitung bensin;
- rekor lokal;
- deteksi bensin habis;
- deteksi kendaraan terbalik;
- pembacaan level Supabase atau data demo;
- empat komponen garasi;
- kuis pratinjau komponen;
- pembahasan jawaban contoh.

## Komponen yang Belum Ada

- Validasi kuis melalui server;
- Penyimpanan level jawaban benar;
- Biaya masuk koin;
- Koin lintasan;
- Reward XP;
- Penyimpanan rekor Supabase;
- Riwayat game run;
- Riwayat upgrade;
- Misi harian;
- Pencapaian;
- Leaderboard game;

## Parameter Fisika Baseline

```text
PX_PER_M = 22
STEP = 1/60 detik
MAX_SPEED = 26
MAX_REVERSE = 6
GRAVITY = 1000
ENGINE_ACCEL = 780
BRAKE_ACCEL = 1050
REVERSE_ACCEL = 320
ROLL_RESIST = 45
AIR_TORQUE = 3.4
MAX_AIR_SPIN = 3.6
WHEEL_BASE_HALF = 82
WHEEL_RADIUS = 35
FLIP_ANGLE = 1.25 radian
```

## Kesimpulan Baseline

Baseline teknis `Chassis Garage` sudah dapat dimuat melalui server lokal dan file JavaScript utamanya lolos pemeriksaan sintaks. Fitur gameplay saat ini merupakan versi pratinjau: fisika dan tampilan aktif, tetapi ekonomi, validasi kuis, rekor server, dan penyimpanan upgrade belum aktif.

Tahap berikutnya baru boleh melanjutkan setelah Tahap 1 disetujui dan diterapkan.
