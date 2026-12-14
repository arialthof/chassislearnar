# Spesifikasi Chassis Garage

Dokumen ini merupakan baseline spesifikasi untuk fitur game Chassis Garage pada ChassisLearnAr.

## Tujuan

Chassis Garage adalah game lintasan off-road yang memperkuat pemahaman siswa terhadap sistem chassis melalui gameplay, kuis komponen, dan progres upgrade.

## Pengguna

- Siswa XI TKR 1 dan XI TKR 2 sebagai pemain utama.
- Guru sebagai pengelola materi dan pemantau progres pada tahap lanjutan.

## Konsep MVP

Pemain mengendalikan kendaraan melintasi lintasan berdasarkan permukaan medan. Pemain menjaga bensin, stabilitas kendaraan, dan jarak tempuh. Komponen chassis dapat ditingkatkan melalui jawaban kuis.

## Alur Utama

```text
Masuk
  -> Menu Chassis Garage
  -> Garasi atau Mulai Uji
  -> Kendaraan melaju
  -> Jeda atau game over
  -> Hasil lintasan
  -> Coba lagi, garasi, atau menu
```

## Komponen

| Komponen | Efek | Level Maksimum |
|---|---|---:|
| Suspensi | Mengurangi dampak landing dan pantulan | 5 |
| Rem | Memperkuat pengereman dan kontrol mundur | 5 |
| Kemudi | Meningkatkan kontrol rotasi di udara | 5 |
| Roda | Meningkatkan traksi dan akselerasi | 5 |

## Kontrol

- D atau ArrowRight: gas.
- A atau ArrowLeft: rem atau mundur.
- P atau Escape: jeda atau lanjut.
- Tombol sentuh gas dan rem tersedia pada perangkat mobile.

## Kondisi Berakhir

Lintasan berakhir jika:

- bensin mencapai nol;
- kendaraan terbalik cukup lama;
- pemain memilih akhiri uji dari menu jeda.

## Rekor

- Rekor adalah jarak maksimum yang dicapai pemain.
- Rekor saat ini disimpan lokal per pengguna.
- Pada tahap backend, rekor harus divalidasi dan disimpan Supabase.

## Garasi

- Setiap komponen memiliki level 0–5.
- Upgrade maksimum adalah 20 total level.
- Upgrade harus memerlukan jawaban kuis pada tahap terintegrasi.
- Jawaban salah tidak meningkatkan level.
- Jawaban benar dapat meningkatkan satu level.

## MVP Saat Ini

Sudah tersedia:

- Canvas lintasan;
- fisika 2D;
- garasi visual;
- empat komponen upgrade;
- gas dan rem;
- kontrol udara;
- HUD jarak dan bensin;
- jeda dan resume;
- deteksi bensin habis;
- deteksi kendaraan terbalik;
- rekor lokal;
- pembacaan progres dari Supabase.

Belum tersedia:

- biaya masuk koin;
- reward koin lintasan;
- reward XP lintasan;
- kuis dari database;
- penyimpanan upgrade jawaban benar;
- hasil lintasan server;
- riwayat lintasan;
- misi harian;
- pencapaian;
- leaderboard game.

## Parameter Fisika Baseline

Nilai berikut adalah baseline teknis yang dapat berubah melalui change request.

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

## Kriteria Kesiapan MVP Lengkap

MVP dianggap lengkap jika:

- game berjalan pada desktop dan mobile;
- permainan dapat dijeda dan dilanjutkan;
- kuis upgrade berasal dari database;
- jawaban divalidasi server;
- upgrade tersimpan permanen;
- koin dan XP tidak dapat dipalsukan dari frontend;
- rekor tersimpan server;
- hasil lintasan memiliki riwayat;
- koneksi lambat memiliki penanganan error.
