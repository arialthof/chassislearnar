# Aturan Game Chassis Garage

Dokumen ini adalah rujukan aturan Chassis Garage setelah
`CR_004_ECONOMY.md`, `CR_005_GAMEPLAY_CHALLENGE.md`, dan
`CR_006_MEDAN_BATU_KUIS_OTOMATIS.md`. Setiap perubahan nilai wajib melalui
change request baru.

## Jarak

- Jarak dihitung dalam meter.
- Jarak maksimum pada satu run dipakai sebagai jarak hasil.
- Mundur tidak mengurangi rekor atau jarak maksimum yang sudah dicapai.
- Rekor adalah jarak maksimum yang pernah dicapai satu pengguna.
- Rekor disimpan di server (`game_runs`) dan dimuat saat game dibuka; mode demo
  menyimpan pratinjau rekor di `localStorage`.
- Rekor baru pada run yang tersimpan memberi bonus koin 50.

## Kendali dan Meluncur

- Gas harus ditekan dan ditahan agar kendaraan terus melaju.
- Saat pedal gas dilepas, kendaraan tidak langsung berhenti, tetapi melambat
  secara bertahap karena engine braking dan hambatan kecepatan, lalu berhenti.
- Tarikan gravitasi turunan diredam saat gas dilepas agar kendaraan tetap
  berhenti bertahap, bukan terus meluncur.
- Rem menahan laju kendaraan; setelah hampir berhenti, menahan rem membuat
  kendaraan bergerak mundur.

## Bensin

- Kapasitas bensin adalah 100%.
- Sisa bensin awal setiap run adalah 100%.
- Bensin berkurang saat waktu berjalan; gas dan kecepatan tinggi menambah
  konsumsi, sedangkan kendaraan di udara memakai lebih sedikit bensin.
- Konsumsi dasar dikalikan `2.8` agar bensin sangat boros dan pengelolaan
  bensin menjadi bagian utama tantangan.
- Setiap total level upgrade komponen memberi +1% efisiensi bahan bakar,
  dibatasi maksimum +20% (total level 20).
- Jeriken/pickup bensin berada setiap 300 meter hingga 4.800 meter (300, 600,
  900, ..., 4.800 meter). Jarak dan jumlah isi disesuaikan dengan konsumsi
  tinggi agar run tetap dapat dilanjutkan.
- Setiap jeriken menambah **35%** bensin hingga maksimum 100%.
- Sisa bensin nol mengakhiri lintasan dengan alasan `fuel`.
- Sisa bensin final divalidasi server saat hasil lintasan disimpan.

## Terrain dan Rintangan Batu

- Lintasan berupa medan pegunungan acak tanpa akhir yang dibentuk dari
  value noise berlapis (makro, menengah, detail) dengan seed per run.
- Awal lintasan datar selama 45 meter, lalu bergelombang landai yang meningkat
  bertahap. Skala kesulitan naik dari 0,55 hingga batas maksimum 1,55 pada
  650 meter.
- Amplitudo lapisan: makro 46 m / 182 px, menengah 21 m / 36 px, detail
  9,5 m / 11 px. Kombinasi acak ini dapat membentuk tanjakan curam disusul
  turunan tajam; puncak tanjakan tetap dapat menjadi titik lompat alami.
- Skala kesulitan terrain tidak pernah melebihi batas maksimum yang ditetapkan.
- Batu kecil tersebar acak ber-seed dari slot pertama di 90 meter dengan jarak
  antar-slot 34 meter dan jitter ±7 meter, peluang 55% per slot. Batu tidak ditempatkan dalam
  6 meter dari pickup bensin, 5 meter dari checkpoint, atau pada lereng dengan
  kemiringan lebih dari 1 radian.
- Posisi dan ukuran batu konsisten untuk seed run yang sama dan berbeda
  antar-run.
- Radius batu 10–17 px. Saat roda menapak tanah dan menabrak batu, kendaraan
  diperlambat 9–16% sesuai ukuran batu dan dipantulkan sedikit (kecepatan
  pantul 95–145 px/detik). Efek ini ringan dan tidak langsung menggugurkan
  run. Setiap batu hanya memberi efek sekali per run dan tidak memberi efek
  saat kendaraan melayang di udara.

## Kendaraan Terbalik

- Sudut roll absolut lebih besar dari `FLIP_ANGLE` dianggap berisiko terbalik.
- Kendaraan terbalik selama satu detik mengakhiri lintasan dengan alasan `flip`.
- Sudut roll berkurang secara otomatis saat kendaraan kembali stabil.

## Komponen

- Empat komponen dapat ditingkatkan: suspensi, rem, kemudi, dan roda.
- Level setiap komponen berada pada rentang 0–5.
- Total level maksimum adalah 20.
- Level tidak boleh berubah melalui input HTML atau JavaScript di browser;
  `game_progress` hanya dapat dibaca siswa dan diubah lewat RPC upgrade.

Efek level:

| Komponen | Efek |
|---|---|
| Suspensi | Mengurangi dampak landing dan pantulan |
| Rem | Meningkatkan kekuatan pengereman dan kontrol menuruni lintasan |
| Kemudi | Meningkatkan rotasi dan kestabilan pendaratan di udara |
| Roda | Meningkatkan cengkeraman/traksi dan mengurangi selip |
| Semua komponen | +1% efisiensi bensin per total level, maksimum +20% |

## Upgrade

Aturan final upgrade:

- Upgrade maksimal level 5 per komponen dan 20 total level.
- Upgrade **gratis** dan tidak memotong maupun memberi koin.
- Setiap kenaikan level memerlukan satu jawaban benar pada kuis komponen.
- Jawaban salah tidak mengubah level dan tidak memberi reward. Pembahasan
  singkat ditampilkan, lalu soal baru untuk komponen yang sama dimuat otomatis
  setelah jeda 1,5 detik. Pemain juga tetap dapat menekan **Coba soal lain**
  untuk memuat soal baru segera; aksi manual membatalkan timer otomatis.
- Jawaban benar menaikkan satu level komponen, menampilkan pembahasan, dan
  memberi **40 XP** sesuai RPC `submit_component_quiz`. Jika level belum
  maksimum, soal berikutnya dimuat otomatis setelah jeda 1,5 detik.
- Tidak ada batas tiga soal per run; bank soal komponen yang sama dipakai
  bergantian.
- Menutup dialog kuis (tombol tutup, tombol Escape, atau klik latar) membatalkan
  timer auto-advance yang belum berjalan.
- Jika level sudah maksimal (5/5), jawaban benar tidak menaikkan level lagi dan
  kuis berhenti pada tampilan level maksimum tanpa memuat soal lanjutan.
  Membuka komponen yang sudah maksimum hanya menampilkan status maksimum tanpa
  memuat soal baru.
- Auto-advance hanya berlaku untuk kuis upgrade komponen; kuis isi koin tetap
  memuat soal baru lewat tombol manual.
- Validasi jawaban dan penyimpanan upgrade dilakukan server.
- Riwayat jawaban salah dan benar dicatat di `game_upgrade_history`.
- Kuis upgrade tidak dibatasi per run dan tidak memengaruhi biaya masuk.

## Ekonomi Koin

Saldo dan reward dihitung server. Frontend hanya menampilkan nilai dari server
(mode demo memakai simulasi lokal dengan aturan yang sama).

| Nilai | Aturan |
|---|---|
| Saldo awal siswa baru | 500 koin |
| Biaya masuk per run | 50 koin, dipotong saat run dimulai |
| Koin lintasan | 1–10 koin acak setiap 50 meter, konsisten per run |
| Bonus rekor baru | 50 koin |
| Reward kuis isi koin | 100 koin, hanya jika saldo < 50 koin |
| Upgrade komponen | Gratis, tanpa koin |
| Batas kuis isi koin | Kuis reguler terpisah, bukan kuis upgrade |

Ketentuan tambahan:

- `start_game_run` memotong biaya masuk 50 koin secara atomik sebelum run
  dimulai. Jika saldo kurang dari 50, run tidak dapat dimulai dan pemain
  diarahkan ke kuis isi koin.
- Biaya masuk dicatat di `game_entry_fees` dengan idempotency key run.
- Saat `start_game_run`, server membuat dan menyimpan seed koin per run.
  Frontend dan server memakai generator Park-Miller yang sama untuk menghasilkan
  nilai 1–10 pada tiap pickup 50 meter.
- `submit_game_run` menghitung ulang jumlah nilai pickup dari seed server dan
  jarak run, lalu menambahkan bonus rekor baru 50 koin dan XP lintasan
  (`floor(jarak / 50) * 5`). Idempotency key mencegah biaya/reward ganda dan
  menjaga nilai pickup tetap sama saat submit diulang.
- Bila saldo kurang dari 50, menu menampilkan peringatan dan tombol **Kuis isi
  koin**. `submit_coin_quiz` hanya memberi 100 koin jika saldo saat itu < 50;
  jawaban salah tidak memberi reward dan memuat soal baru.
- Rincian hasil menampilkan biaya masuk, koin lintasan, bonus rekor, bonus
  pencapaian (jika ada), dan saldo koin akhir.
- Frontend tidak boleh menambah atau mengurangi koin secara langsung pada mode
  Supabase.

## XP dan Level Siswa

- XP lintasan: 5 XP setiap 50 meter (`floor(jarak / 50) * 5`).
- XP jawaban benar kuis upgrade: 40 XP per kenaikan level.
- XP pencapaian diberikan saat pencapaian terbuka (lihat tabel pencapaian).
- Level siswa dihitung server: `max(1, 1 + floor(xp / 500))`.
- XP dan level tidak dapat diubah langsung dari frontend.

## Pencapaian

Pencapaian dihitung dan diberikan oleh RPC `refresh_game_achievements`.
Pencapaian hanya diberikan sekali per siswa, lalu reward koin dan XP
ditambahkan ke profil server.

| Kode | Judul | Syarat | Koin | XP |
|---|---|---|---:|---:|
| `first_ride` | First Ride | 1 run tersimpan | 25 | 20 |
| `distance_500` | Jarak 500 m | rekor ≥ 500 m | 50 | 40 |
| `distance_1000` | Jarak 1.000 m | rekor ≥ 1.000 m | 100 | 80 |
| `distance_5000` | Jarak 5.000 m | rekor ≥ 5.000 m | 500 | 300 |
| `suspensi_master` | Master Suspensi | suspensi level 5 | 100 | 60 |
| `rem_master` | Master Rem | rem level 5 | 100 | 60 |
| `kemudi_master` | Master Kemudi | kemudi level 5 | 100 | 60 |
| `roda_master` | Master Roda | roda level 5 | 100 | 60 |

- Reward pencapaian tercermin di saldo topbar/menu, rincian hasil (baris
  **Bonus pencapaian**), total **Koin didapat**, catatan dialog upgrade, dan
  daftar pencapaian terbaru di menu.
- Menu menampilkan maksimal tiga pencapaian terbaru yang sudah terbuka.
- Kuis upgrade dan submit run memicu pembaruan pencapaian.

## Hasil

Setiap hasil lintasan menyimpan atau menampilkan:

- jarak;
- rekor;
- sisa bensin;
- alasan selesai (`fuel`, `flip`, atau `manual`);
- koin yang diperoleh (lintasan + bonus rekor + bonus pencapaian);
- XP yang diperoleh;
- status rekor baru;
- rincian biaya masuk dan saldo koin.

Jika submit hasil gagal, tombol **Simpan ulang hasil** tersedia dan memakai
idempotency key yang sama.

## Mode Demo

- Menggunakan akun lokal (`cla_demo_session`) dan data demo.
- Saldo koin demo disimpan di `localStorage` (`cla_demo_game_coins`) dan
  dimulai dari 500 koin.
- Biaya masuk, koin lintasan, bonus rekor, dan kuis isi koin disimulasikan
  lokal dengan aturan yang sama.
- Progres garasi demo disimpan di `cla_demo_game_progress`.
- Rekor pratinjau demo disimpan di `localStorage`.
- Pencapaian server tidak ditampilkan pada mode demo.
- Mode demo tidak mengubah data siswa atau database produksi.

## Perubahan Nilai

Perubahan terhadap nilai berikut wajib melalui change request:

- konsumsi bensin dan nilai jeriken;
- batas kecepatan;
- sudut terbalik;
- saldo awal, biaya masuk, dan reward koin;
- reward XP dan formula level siswa;
- efek setiap level;
- jumlah percobaan kuis dan aturan soal baru;
- jeda auto-advance kuis upgrade dan aturan berhenti di level maksimum;
- parameter terrain dan rintangan batu kecil;
- batas level;
- daftar dan reward pencapaian.
