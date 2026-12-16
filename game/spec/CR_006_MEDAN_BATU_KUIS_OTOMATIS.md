# CR-006 — Medan lebih menantang, batu kecil, dan auto-advance kuis upgrade

- **ID:** CR-006
- **Tanggal:** 2026-12-16
- **Pemohon:** Pengguna
- **Status:** Implementasi lokal dan verifikasi browser mode demo selesai;
  tidak memerlukan migration baru; perlu uji RPC akun siswa, uji manual
  kendaraan terbalik, dan publikasi frontend
- **Prioritas:** Sedang
- **Klasifikasi:** Rule + Visual

## Permintaan

1. Buat medan sedikit lebih menantang dengan variasi tanjakan dan turunan curam.
2. Tambahkan rintangan batu kecil yang tersebar acak namun konsisten per run;
   batu memberi efek ringan (memperlambat atau memantulkan kendaraan), bukan
   langsung menggagalkan run.
3. Kuis upgrade komponen di garasi otomatis lanjut ke soal berikutnya setelah
   jawaban benar, dan otomatis memuat soal baru untuk komponen yang sama
   setelah jawaban salah.
4. Tampilkan umpan balik/pembahasan singkat sekitar 1,5 detik sebelum soal
   berikutnya dimuat. Pemain tetap dapat menutup kuis kapan saja, dan komponen
   yang sudah level maksimum berhenti pada tampilan maksimum.

## Perubahan Nilai

| Parameter terrain | Lama | Baru |
|---|---:|---:|
| `maxScale` | 1,45 | 1,55 |
| `growEveryMeters` | 800 | 650 |
| `macroAmplitude` | 170 px | 182 px |
| `midAmplitude` | 32 px | 36 px |
| `detailAmplitude` | 10 px | 11 px |

`startScale` tetap 0,55; `startFlatMeters` tetap 45 meter; `startBlendMeters`
tetap 150 meter; `macroMeters` 46 m; `midMeters` 21 m; `detailMeters` 9,5 m.

| Parameter batu kecil | Nilai |
|---|---:|
| Slot pertama | 90 meter (± jitter 7 meter) |
| Jarak dasar antar-slot | 34 meter ± jitter 7 meter |
| Peluang batu per slot | 55% |
| Radius | 10–17 px |
| Jarak aman pickup bensin | 6 meter |
| Jarak aman checkpoint | 5 meter |
| Kemiringan maksimum penempatan | 1 radian |
| Faktor kecepatan saat menabrak | 0,91 (kecil) – 0,84 (besar) |
| Pantulan vertikal | 95–145 px/detik |
| Efek per batu | sekali per run, hanya saat roda menapak tanah |

| Parameter kuis | Nilai |
|---|---:|
| Jeda auto-advance | 1,5 detik (`QUIZ_AUTO_ADVANCE_MS = 1500`) |
| Pemicu auto-advance | jawaban benar (level belum maksimum) dan jawaban salah |
| Komponen level maksimum | kuis berhenti pada tampilan maksimum (5/5) |

## Aturan implementasi

- Medan tetap memakai value noise berlapis yang di-seed dari seed koin run
  (`terrainSeed`), sehingga medan dan batu konsisten untuk seed yang sama dan
  berbeda antar-run.
- Posisi dan ukuran batu memakai hash deterministik dari seed terrain; batu
  tidak ditempatkan dekat pickup bensin, checkpoint, atau pada lereng sangat
  curam.
- Efek batu hanya berlaku saat kendaraan menapak tanah dan bergerak; batu
  memperlambat kendaraan sesuai ukuran dan memberi pantulan kecil, tanpa
  mengubah aturan gugur `fuel`/`flip`.
- Auto-advance kuis upgrade memakai satu timer per dialog yang dibatalkan saat:
  dialog ditutup (tombol tutup, Escape, klik latar, atau pindah layar), pemain
  menekan **Coba soal lain**, atau soal berikutnya mulai dimuat. Respons async
  Supabase yang selesai setelah dialog ditutup tidak boleh mengubah DOM dialog
  baru (session guard).
- Setelah jawaban benar yang mencapai level 5/5, atau saat membuka komponen
  yang sudah 5/5, kuis menampilkan status maksimum tanpa memuat soal lanjutan.
- Kuis isi koin tidak berubah dan tetap memuat soal baru melalui tombol manual.
- Tidak ada perubahan database/server; migration
  `20261216120000_gameplay_challenge.sql` yang sudah diterapkan remote tetap
  dipakai untuk seed run.

## Fitur terdampak

- Lintasan: terrain `config.js`/`scene.js`, deteksi tabrakan dan efek batu,
  render batu, debu benturan, reset data batu per run.
- Garasi: dialog kuis upgrade di `main.js`, umpan balik auto-advance dan status
  maksimum, styling feedback/aksi di `game.css`.

## File terdampak

- `assets/js/game/config.js`: parameter terrain baru dan `rockObstacles`.
- `assets/js/game/scene.js`: posisi batu ber-seed, collision/efek ringan, debu,
  render batu, reset cache per run.
- `assets/js/game/main.js`: timer auto-advance, pembatalan saat tutup/aksi
  manual, guard sesi dialog, status maksimum, hint feedback.
- `assets/css/game.css`: `.quiz-feedback__meta` dan `.quiz-actions`.
- `game/spec/GAME_RULES.md`, `game/spec/GAME_SPEC.md`,
  `game/spec/RELEASE_CHECKLIST.md`, `README.md`: aturan, parameter, dan
  status verifikasi.

## Dampak terhadap fitur sebelumnya

- Ekonomi koin, bensin, pickup, checkpoint, dan seed server tidak berubah.
- Jalur gugur bensin habis dan kendaraan terbalik tidak diubah; batu hanya
  memberi hambatan ringan.
- Kuis isi koin tetap manual dan tidak terpengaruh timer kuis upgrade.
- Pencapaian dan XP kuis upgrade tetap memakai RPC yang sama.

## Risiko dan rollback

- Risiko: perubahan terrain meningkatkan kemiringan lokal dan dapat memengaruhi
  kenyamanan berkendara. Mitigasi: kenaikan amplitudo/skala bertahap, sampel 20
  seed disimulasikan, dan run browser mode demo diverifikasi.
- Risiko: timer otomatis dapat menimpa aksi manual atau dialog yang ditutup.
  Mitigasi: timer dibatalkan di semua jalur tutup/aksi manual dan dicek dengan
  session guard; diuji dengan MutationObserver.
- Rollback: kembalikan nilai `terrainDifficulty` dan nonaktifkan
  `rockObstacles.enabled`, serta hapus timer auto-advance di `main.js`.

## Implementasi

- `config.js`: terrain `maxScale 1.55`, `growEveryMeters 650`,
  `macroAmplitude 182`, `midAmplitude 36`, `detailAmplitude 11`; konfigurasi
  `rockObstacles` (slot pertama 90 m, jarak 34 m, jitter 7 m, peluang 0,55, radius
  10–17 px, faktor kecepatan 0,91–0,84, pantulan 95–145 px/detik).
- `scene.js`: `getRock` deterministik, cache & `hitRocks` di-reset tiap
  `startRun`, collision ringan + pantulan + debu, render batu yang ikut
  bergeser bersama kamera/terrain.
- `main.js`: `QUIZ_AUTO_ADVANCE_MS = 1500`, `scheduleAutoAdvance`,
  `cancelAutoAdvance`, cleanup event `close` dialog, session dialog untuk
  respons async, status maksimum pada pembukaan/penyelesaian kuis, dan hint
  waktu otomatis pada feedback.
- `game.css`: gaya hint dan tombol aksi kuis.

## Pengujian

Pemeriksaan yang lulus:

- Sintaks semua modul JavaScript game (`node --input-type=module --check`) dan
  `git diff --check`.
- Simulasi Node 20 seed dengan fisika dan konfigurasi final:
  - run tanpa upgrade: rata-rata 1.752 m (min 1.455 m, maks 2.051 m), 0 flip,
    rata-rata 23,4 benturan batu ringan;
  - run upgrade maksimum: rata-rata 5.500 m (min 5.402 m, maks 5.567 m), 0 flip;
  - kemiringan lokal awal rata-rata 20,0° (p90 25,0°, maks 27,3°); kemiringan
    lokal penuh hingga sekitar 54,5° pada sampel 20 seed.
- Browser Firefox headless via Marionette (server lokal, mode demo):
  - jawaban salah menampilkan pembahasan dan otomatis memuat soal baru setelah
    1,53 detik;
  - jawaban benar menaikkan level (0/5 → 1/5), menampilkan konfirmasi, dan
    otomatis lanjut setelah 1,61 detik;
  - tombol **Coba soal lain** memuat soal segera, membatalkan timer (hanya satu
    pemuatan soal dalam 2,3 detik), dan tidak ditimpa timer;
  - menutup dialog saat timer menunggu tidak memicu pemuatan soal (tidak ada
    mutasi DOM setelah 2,1 detik); membuka ulang dialog bersih tanpa timer
    lama;
  - level naik bertahap 2/5, 3/5, 4/5 dengan auto-advance, lalu jawaban benar
    kelima mencapai 5/5: tombol kartu menjadi **Maksimal** dan nonaktif,
    feedback menampilkan status maksimum + tombol **Tutup**, dan tidak ada
    auto-advance selama 2,1 detik;
  - membuka komponen yang sudah 5/5 hanya menampilkan status maksimum tanpa
    memuat soal;
  - kuis isi koin tetap manual (soal tidak berubah setelah 1,9 detik dan tombol
    coba soal lain tetap berfungsi);
  - tidak ada error JavaScript selama pengujian.
- Browser run mode demo dengan terrain dan batu final (gas ditahan):
  berakhir **Bensin habis** di 2.022 m setelah 104,4 detik; pickup bensin
  +35% terjadi di 300, 600, 900, 1.200, 1.500, dan 1.800 m; batu terlihat pada
  tangkapan layar (120 m dan 500 m); tidak ada error JavaScript.

Masih diperlukan:

- Uji end-to-end RPC Supabase dengan akun siswa (reward koin acak, seed run,
  submit idempotent, upgrade tersimpan) — sama seperti sisa CR-005.
- Uji manual kondisi kendaraan terbalik setelah perubahan terrain.
- Playtest tuning kesulitan dengan level upgrade nyata pada beberapa seed.
- Publikasi frontend setelah pengujian selesai (tanpa commit/push sebelum
  diminta).
