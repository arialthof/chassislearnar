# CR-005 — Tantangan run: bensin, koin acak, pedal, dan medan pegunungan

- **ID:** CR-005
- **Tanggal:** 2026-12-16
- **Status:** Implementasi lokal dan verifikasi browser mode demo selesai;
  migration sudah diterapkan remote; perlu uji RPC akun siswa dan publikasi
  frontend
- **Prioritas:** Tinggi
- **Klasifikasi:** Gameplay + Rule + Data + Visual

> Tindak lanjut medan batu kecil dan auto-advance kuis upgrade dicatat di
> `CR_006_MEDAN_BATU_KUIS_OTOMATIS.md`.

## Permintaan

1. Run berakhir/gugur ketika bensin habis atau kendaraan terbalik.
2. Bensin dibuat sangat boros. Setelah kenaikan 15% lalu 40% belum terasa
   cukup, konsumsi dinaikkan menjadi pengali **2,8**.
3. Pickup bensin disesuaikan dengan konsumsi tinggi: setiap 300 meter hingga
   4.800 meter (300, 600, 900, ..., 4.800 meter), masing-masing menambah 35%
   bensin agar run tetap dapat dilanjutkan.
4. Gas harus ditekan-tahan agar kendaraan melaju; saat gas dilepas kendaraan
   melambat dan berhenti bertahap karena engine braking, bukan terus meluncur.
5. Terrain diganti menjadi medan pegunungan acak ber-seed per run: diawali
   datar 45 meter dan transisi landai, lalu tanjakan/turunan curam yang makin
   menantang hingga skala maksimum pada 800 meter.
6. Setiap pickup koin 50 meter memberi nilai acak 1–10.
7. Nilai koin ditampilkan saat didapat dan harus sama dengan jumlah yang disimpan
   server.
8. Pedal gas dan rem menggunakan ilustrasi pedal, bukan ikon panah; tekan-tahan
   tetap mengaktifkan input.
9. Rem tetap memperlambat kendaraan dan mulai memundurkannya setelah hampir
   berhenti, sesuai perilaku yang dipilih pengguna.

## Aturan implementasi

- Koin menggunakan seed unik yang dibuat dan disimpan server per run.
- Frontend dan fungsi database menggunakan generator Park-Miller yang sama:
  modulus 2.147.483.647 dan multiplier 48.271. Nilai pickup adalah 1–10.
- Seed run yang sama juga menurunkan seed terrain, sehingga medan konsisten
  untuk run tersebut dan berbeda antar-run.
- Terrain memakai value noise berlapis (makro, menengah, detail) dengan
  interpolasi quintic; tidak ada gelombang sinus berulang pada lintasan.
- Engine braking memakai `coastDecel`, `coastDrag`, dan
  `coastGravityFactor`; rem dan perilaku mundur tetap seperti sebelumnya.
- `submit_game_run` menghitung reward dari seed tersimpan dan jarak, bukan dari
  total koin yang dikirim frontend. Submit ulang mempertahankan hasil yang sama.
- Biaya masuk tetap 50 koin, bonus rekor 50 koin, reward XP jarak tetap 5 per
  50 meter, dan upgrade tidak berubah.
- Mode demo membuat seed lokal dan menggunakan generator yang sama.
- Notifikasi HUD yang terjadi bersamaan dalam satu frame (misalnya pickup
  bensin dan koin di 300 m) digabung menjadi satu pil notifikasi agar tidak
  saling menimpa.

## Perubahan file

- `assets/js/game/config.js`: jarak/isi pickup, multiplier konsumsi 2,8,
  parameter coasting, dan konfigurasi terrain acak.
- `assets/js/game/scene.js`: konsumsi BBM, seed PRNG koin dan terrain, nilai
  pickup acak, terrain value noise, serta engine braking saat gas dilepas.
- `assets/js/game/main.js`: seed server/demo, notifikasi koin, penggabungan
  notifikasi HUD simultan, hasil sesuai jumlah koin aktual.
- `game.html`, `assets/css/game.css`, dan `assets/img/pedal-*.svg`: visual pedal
  dengan ukuran responsif (76–94 px desktop, 70–82 px mobile potret, 58–74 px
  landscape).
- `supabase/migrations/20261216120000_gameplay_challenge.sql`: seed run dan
  perhitungan reward acak server.
- `README.md`, `game/spec/GAME_RULES.md`, `game/spec/GAME_SPEC.md`,
  `game/spec/RELEASE_CHECKLIST.md`: pembaruan aturan dan dokumentasi.

## Verifikasi

Pemeriksaan awal yang sudah lulus:

- Sintaks semua modul JavaScript game (`node --input-type=module --check`).
- Urutan PRNG JavaScript dibandingkan dengan operasi integer BigInt yang sama
  seperti SQL untuk empat seed dan 20.000 pickup per seed.
- Kedua SVG pedal valid sebagai XML.
- `supabase db lint --local` pada schema lokal yang sedang tersedia.
- Migration `20261216120000_gameplay_challenge.sql` diterapkan ke Supabase
  remote dan diverifikasi lewat riwayat migration, definisi fungsi, serta
  kecocokan hasil reward SQL dengan generator JavaScript.
- Sampel terrain beberapa seed: awal datar, lalu kemiringan acak hingga
  sekitar 50°; simulasi fisika menunjukkan kendaraan berhenti 2–4 detik
  setelah gas dilepas.
- Simulasi run penuh tanpa upgrade berakhir sekitar 1,8–2,4 km; dengan upgrade
  maksimum dapat melewati 5 km.
- `git diff --check`.

Pemeriksaan browser (Firefox headless via Marionette, server lokal, mode demo)
yang lulus:

- Boot menu demo menampilkan saldo 500, badge Demo, dan ilustrasi pedal SVG.
- Run dimulai memotong biaya masuk 50 (`500 → 450`) dengan HUD jarak 0 m dan
  bensin 100%.
- Gas keyboard ditahan 3 detik mencapai 57 m / 89% dan pedal berstatus
  `aria-pressed="true"`; setelah dilepas kendaraan meluncur sampai 93 m lalu
  berhenti dan jarak stabil.
- Pickup bensin di 300, 600, 900, 1.200, dan 1.500 m menaikkan bensin +35%
  (terpantau +34 karena pembakaran di antara sampel) dengan notifikasi HUD
  tergabung, misalnya `Bensin +35% · +1 koin`.
- Run penuh hanya dengan gas berakhir `Bensin habis` pada 1.744 m setelah 75,3
  detik; koin lintasan 182 + bonus rekor 50 = 232; saldo 450 → 682.
- Tombol `Uji lagi` memulai run baru (saldo 682 → 632, HUD jarak 0 m, bensin
  100%); jeda dan `Akhiri uji` menghasilkan `Uji selesai`.
- Rem setelah berhenti memundurkan kendaraan sekitar 26,6 m dalam 4,5 detik
  (posisi tanda 100 m bergeser 585 px pada tangkapan layar).
- Tata letak responsif diuji dalam iframe 390×844, 360×640, dan 844×390: tanpa
  overflow horizontal/vertikal, pedal (70 px potret, 58 px landscape) berada di
  dalam viewport, tidak menimpa HUD, dan input pointer menggerakkan kendaraan
  14–15 m dalam 1,2 detik.
- Tidak ada error JavaScript selama pengujian browser.

Masih diperlukan:

- Uji RPC end-to-end dengan akun siswa Supabase: seed konsisten, reward tepat,
  submit idempotent, dan saldo cocok dengan database, termasuk pengecekan
  terrain yang memakai seed dari server.
- Uji manual kondisi gugur kendaraan terbalik setelah perubahan terrain dan
  playtest tuning bensin, pickup, serta kesulitan terrain pada beberapa level
  upgrade nyata.
- Publikasikan frontend setelah pengujian selesai (tanpa commit/push sebelum
  diminta).
