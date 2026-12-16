# Aturan Game Chassis Garage

Dokumen ini adalah rujukan aturan final Chassis Garage setelah
`CR_004_ECONOMY.md` diterapkan. Setiap perubahan nilai wajib melalui change
request baru.

## Jarak

- Jarak dihitung dalam meter.
- Jarak maksimum pada satu run dipakai sebagai jarak hasil.
- Mundur tidak mengurangi rekor atau jarak maksimum yang sudah dicapai.
- Rekor adalah jarak maksimum yang pernah dicapai satu pengguna.
- Rekor disimpan di server (`game_runs`) dan dimuat saat game dibuka; mode demo
  menyimpan pratinjau rekor di `localStorage`.
- Rekor baru pada run yang tersimpan memberi bonus koin 50.

## Bensin

- Kapasitas bensin adalah 100%.
- Sisa bensin awal setiap run adalah 100%.
- Bensin berkurang saat waktu berjalan; gas dan kecepatan tinggi menambah
  konsumsi, sedangkan kendaraan di udara memakai lebih sedikit bensin.
- Setiap total level upgrade komponen memberi +1% efisiensi bahan bakar,
  dibatasi maksimum +20% (total level 20).
- Jeriken/pickup bensin berada di 250, 750, 1250, 2250, dan 3500 meter.
- Setiap jeriken menambah **25%** bensin hingga maksimum 100%.
- Sisa bensin nol mengakhiri lintasan dengan alasan `fuel`.
- Sisa bensin final divalidasi server saat hasil lintasan disimpan.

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
- Jawaban salah tidak mengubah level dan tidak memberi reward.
- Setelah jawaban salah, pemain dapat memilih **soal baru** dari bank soal
  komponen yang sama; tidak ada batas tiga soal per run.
- Jawaban benar menaikkan satu level komponen, menampilkan pembahasan, dan
  memberi **40 XP** sesuai RPC `submit_component_quiz`.
- Jika level sudah maksimal (5/5), jawaban benar tidak menaikkan level lagi.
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
| Koin lintasan | 5 koin setiap 50 meter |
| Bonus rekor baru | 50 koin |
| Reward kuis isi koin | 100 koin, hanya jika saldo < 50 koin |
| Upgrade komponen | Gratis, tanpa koin |
| Batas kuis isi koin | Kuis reguler terpisah, bukan kuis upgrade |

Ketentuan tambahan:

- `start_game_run` memotong biaya masuk 50 koin secara atomik sebelum run
  dimulai. Jika saldo kurang dari 50, run tidak dapat dimulai dan pemain
  diarahkan ke kuis isi koin.
- Biaya masuk dicatat di `game_entry_fees` dengan idempotency key run.
- `submit_game_run` menghitung koin lintasan (`floor(jarak / 50) * 5`), bonus
  rekor baru 50, dan XP lintasan (`floor(jarak / 50) * 5`), lalu menambahkan
  koin ke saldo. Idempotency key mencegah penagihan atau reward ganda saat
  submit diulang.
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
- batas level;
- daftar dan reward pencapaian.
