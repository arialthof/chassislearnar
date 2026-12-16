# Spesifikasi Chassis Garage

Dokumen ini merupakan spesifikasi final fitur game Chassis Garage pada
ChassisLearnAr. Aturan rinci beserta nilai ekonomi ada di `GAME_RULES.md`.

## Tujuan

Chassis Garage adalah game lintasan off-road tanpa akhir (endless) yang
memperkuat pemahaman siswa terhadap sistem chassis melalui gameplay, kuis
komponen, ekonomi koin, dan progres upgrade.

## Pengguna

- Siswa XI TKR 1 dan XI TKR 2 sebagai pemain utama, dengan leaderboard
  gabungan angkatan XI.
- Guru sebagai pemantau progres pada tahap lanjutan.

## Konsep

Pemain mengendalikan kendaraan melintasi medan pegunungan acak tanpa akhir
dengan tanjakan dan turunan yang semakin menantang serta batu kecil yang
memberi efek ringan. Pemain menjaga bensin, stabilitas kendaraan, dan jarak
tempuh, mengumpulkan koin lintasan serta jeriken, lalu meningkatkan empat
komponen chassis melalui kuis yang otomatis lanjut ke soal berikutnya.
Setiap run memerlukan biaya masuk koin yang diperoleh dari lintasan, bonus
rekor, pencapaian, atau kuis isi koin saat saldo menipis.

## Alur Utama

```text
Masuk
  -> Menu Chassis Garage (saldo, biaya masuk, rekor, pencapaian)
  -> Garasi (upgrade lewat kuis) atau Mulai Uji (biaya 50 koin)
  -> Kendaraan melaju tanpa akhir
  -> Jeda atau game over (bensin habis / terbalik)
  -> Hasil lintasan + rincian koin
  -> Coba lagi, garasi, atau menu
  -> Bila saldo < 50: Kuis isi koin (+100 koin)
```

## Komponen

| Komponen | Efek | Level Maksimum |
|---|---|---:|
| Suspensi | Mengurangi dampak landing dan pantulan | 5 |
| Rem | Memperkuat pengereman dan kontrol menuruni lintasan | 5 |
| Kemudi | Meningkatkan kontrol rotasi di udara dan kestabilan pendaratan | 5 |
| Roda | Meningkatkan traksi dan mengurangi selip | 5 |

Setiap total level memberikan +1% efisiensi bahan bakar hingga maksimum +20%
(20 level).

## Kontrol

- D atau ArrowRight: tahan untuk gas; lepaskan agar kendaraan melambat dan
  berhenti bertahap karena engine braking.
- A atau ArrowLeft: tahan untuk rem; setelah hampir berhenti kendaraan mundur.
- P atau Escape: jeda atau lanjut.
- Tombol sentuh gas dan rem tersedia pada perangkat mobile.

## Kondisi Berakhir

Lintasan berakhir jika:

- bensin mencapai nol (`fuel`);
- kendaraan terbalik cukup lama (`flip`);
- pemain memilih akhiri uji dari menu jeda (`manual`).

## Lintasan dan Bensin

- Lintasan tanpa akhir berupa pegunungan acak ber-seed per run, dengan awal
  datar 45 meter, transisi landai 150 meter, lalu tanjakan/turunan curam yang
  meningkat hingga skala maksimum 1,55 pada 650 meter.
- Batu kecil tersebar acak ber-seed dari slot pertama di 90 meter (jarak
  antar-slot 34 meter, jitter ±7 meter, peluang 55%), dengan radius 10–17 px. Batu tidak ditempatkan
  dekat pickup bensin, checkpoint, atau di lereng sangat curam. Menabrak batu
  saat roda menapak tanah memperlambat kendaraan 9–16% dan memantulkannya
  sedikit tanpa langsung menggugurkan run; efek berlaku sekali per batu.
- Bensin awal 100%; konsumsi dipengaruhi waktu, gas, kecepatan, posisi di
  udara, dan efisiensi upgrade, lalu dikalikan 2,8 agar bensin sangat boros.
- Jeriken di 300, 600, 900, ..., 4800 meter menambah 35% bensin. Kehabisan
  bensin langsung menggugurkan run.
- Checkpoint visual di 100, 500, 1000, 2000, dan 5000 meter.

## Rekor

- Rekor adalah jarak maksimum yang dicapai pemain pada `game_runs`.
- Rekor server dimuat saat game dibuka; pratinjau terakhir juga disimpan lokal
  sebagai fallback tampilan.
- Rekor baru pada run tersimpan memberi bonus 50 koin.
- Submit memakai idempotency key per run sehingga aman diulang.

## Garasi

- Setiap komponen memiliki level 0–5; total maksimum 20 level.
- Upgrade gratis tanpa biaya koin.
- Setiap kenaikan level memerlukan satu jawaban benar dari kuis komponen.
- Jawaban salah tidak menaikkan level; pembahasan singkat ditampilkan lalu soal
  baru untuk komponen yang sama dimuat otomatis setelah jeda 1,5 detik. Tombol
  **Coba soal lain** tetap tersedia untuk memuat soal baru segera dan
  membatalkan timer otomatis.
- Jawaban benar menampilkan konfirmasi dan pembahasan, memberi 40 XP, lalu
  otomatis memuat soal berikutnya setelah jeda 1,5 detik selama level belum
  maksimum.
- Menutup dialog kuis membatalkan timer auto-advance yang belum berjalan.
- Komponen yang sudah mencapai level maksimum (5/5) berhenti pada tampilan
  maksimum: tidak ada soal lanjutan otomatis, jawaban benar tidak menaikkan
  level, dan membuka komponen maksimum hanya menampilkan status maksimum.
- Auto-advance hanya berlaku untuk kuis upgrade komponen; kuis isi koin tetap
  manual.
- Validasi dan penyimpanan dilakukan server lewat RPC `submit_component_quiz`;
  `game_progress` hanya dapat dibaca langsung oleh siswa.
- Riwayat percobaan tercatat di `game_upgrade_history`.

## Ekonomi dan Hasil

- Saldo awal siswa baru 500 koin.
- Biaya masuk 50 koin dipotong server saat run dimulai (`start_game_run`).
- Koin lintasan bernilai acak 1–10 per pickup setiap 50 meter. Seed dibuat
  server saat run dimulai dan dipakai ulang saat submit (`submit_game_run`),
  bersama bonus rekor baru 50 koin.
- Kuis isi koin terpisah (`submit_coin_quiz`) memberi 100 koin hanya saat saldo
  kurang dari 50 koin; jawaban salah memuat soal baru.
- Pencapaian (`refresh_game_achievements`) memberi koin dan XP satu kali saat
  terbuka dan langsung ditampilkan di saldo, hasil, dialog upgrade, dan menu.
- Hasil lintasan menampilkan jarak, rekor, koin didapat, biaya masuk, koin
  lintasan, bonus rekor, bonus pencapaian, dan saldo akhir.

## Mode Demo

- Tersedia sebagai fallback bila sesi Supabase tidak tersedia.
- Menggunakan `localStorage` untuk sesi demo, saldo (`cla_demo_game_coins`,
  mulai 500), progres garasi (`cla_demo_game_progress`), dan rekor pratinjau.
- Ekonomi, kuis, retry soal baru, auto-advance kuis upgrade, dan rintangan batu
  disimulasikan lokal dengan aturan sama.
- Tidak menulis ke database produksi dan tidak menampilkan pencapaian server.

## MVP Saat Ini

Sudah tersedia:

- Canvas lintasan endless dengan fisika 2D, terrain pegunungan acak ber-seed,
  dan batu kecil ber-seed yang memperlambat/memantulkan kendaraan secara ringan;
- garasi visual dan empat komponen upgrade level 0–5;
- gas tekan-tahan, rem lalu mundur, meluncur berhenti bertahap, kontrol udara,
  keyboard, dan tombol sentuh;
- HUD jarak, bensin, koin run, dan kecepatan;
- jeda, resume, dan akhiri uji;
- deteksi bensin habis dan kendaraan terbalik;
- checkpoint dan pickup jeriken +35% setiap 300 meter hingga 4.800 meter;
- bensin sangat boros (pengali 2,8); bensin habis menggugurkan run;
- biaya masuk 50 koin, saldo awal 500, pickup koin acak 1–10, dan bonus rekor;
- kuis isi koin 100 saat saldo < 50;
- kuis upgrade dari database, auto-advance setelah jawaban benar/salah dengan
  jeda 1,5 detik, berhenti pada level maksimum, dan upgrade tersimpan permanen;
- hasil lintasan server lengkap dengan rincian koin;
- riwayat lintasan, biaya masuk, dan upgrade;
- pencapaian dengan reward koin/XP dan leaderboard rekor lintasan;
- penanganan error koneksi, submit ulang, dan fallback mode demo.

Di luar cakupan saat ini:

- aktivasi misi harian (tabel `game_missions` sudah tersedia);
- panel guru untuk mengelola konten game.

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
COAST_DECEL = 130
COAST_DRAG = 0.11
COAST_GRAVITY_FACTOR = 0.12
AIR_TORQUE = 3.4
MAX_AIR_SPIN = 3.6
WHEEL_BASE_HALF = 82
WHEEL_RADIUS = 35
FLIP_ANGLE = 1.25 radian
```

```text
TERRAIN_START_FLAT = 45 meter
TERRAIN_START_SCALE = 0.55
TERRAIN_MAX_SCALE = 1.55
TERRAIN_GROW_EVERY = 650 meter
TERRAIN_START_BLEND = 150 meter
TERRAIN_MACRO = 46 meter / 182 px
TERRAIN_MID = 21 meter / 36 px
TERRAIN_DETAIL = 9.5 meter / 11 px
ROCK_START_METERS = 90 meter
ROCK_SPACING = 34 meter ± 7 meter, peluang 55%
ROCK_RADIUS = 10–17 px
ROCK_CLEARANCE = pickup bensin 6 meter, checkpoint 5 meter
ROCK_SPEED_FACTOR = 0.91 (kecil) – 0.84 (besar)
ROCK_BOUNCE = 95–145 px/detik
QUIZ_AUTO_ADVANCE_DELAY = 1.5 detik
```

## Parameter Ekonomi

```text
STARTER_COINS = 500
ENTRY_FEE = 50
COIN_INTERVAL = 50 meter
COIN_VALUE = random integer 1–10 dari seed per run
NEW_BEST_BONUS = 50
COIN_QUIZ_REWARD = 100 (hanya saat saldo < 50)
FUEL_CAPACITY = 100
FUEL_CONSUMPTION_MULTIPLIER = 2.8
FUEL_PICKUP_AMOUNT = 35
FUEL_PICKUP_METERS = [300, 600, 900, ..., 4800]
UPGRADE_MAX_LEVEL = 5 per komponen, 20 total
UPGRADE_QUIZ_XP = 40
RUN_XP = 5 per 50 meter
LEVEL_FORMULA = max(1, 1 + floor(xp / 500))
```

## Kriteria Kesiapan MVP Lengkap

MVP dianggap lengkap jika:

- game berjalan pada desktop dan mobile portrait/landscape;
- permainan dapat dijeda dan dilanjutkan;
- kuis upgrade dan kuis isi koin berasal dari database;
- jawaban divalidasi server;
- upgrade, koin, XP, dan pencapaian tersimpan permanen;
- koin dan XP tidak dapat dipalsukan dari frontend;
- rekor dan hasil lintasan tersimpan server;
- hasil lintasan memiliki riwayat dan rincian ekonomi;
- koneksi lambat/gagal memiliki penanganan error dan submit ulang.
