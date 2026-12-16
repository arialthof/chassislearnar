# Release Checklist Chassis Garage

Status rilis terakhir: **CR-006 Medan batu & auto-advance kuis** (2026-12-16).
CR-005 dan CR-006 sudah lolos verifikasi browser mode demo dan migration CR-005
sudah diterapkan ke Supabase remote; frontend baru belum dipublikasikan dan uji
RPC akun siswa masih diperlukan.

## Dokumentasi

- [x] GAME_SPEC.md diperbarui.
- [x] GAME_RULES.md diperbarui (termasuk ekonomi, upgrade, XP, pencapaian).
- [x] STAGE_1_BASELINE.md tersedia dan mencatat hasil pemeriksaan awal.
- [x] GAME_RULES.md diperbarui jika rule berubah (lihat CR_004_ECONOMY.md).
- [x] Change request dicatat jika ada perubahan spesifikasi.
- [x] Catatan migration tersedia untuk tahap backend berikutnya.
- [x] Fitur yang ditunda tercatat (halaman materi/kuis reguler, panel guru,
      aktivasi UI misi harian).

## Frontend

- [x] Menu game dapat dibuka melalui game.html pada server lokal dan live.
- [x] Garasi dapat dibuka dan ditutup.
- [x] Kontrol gas dan rem berfungsi.
- [x] Keyboard dan layar sentuh berfungsi.
- [x] Jeda, resume, dan akhiri uji berfungsi.
- [x] Lifecycle run state eksplisit tersedia dalam run-state.js.
- [x] Garasi memiliki loader soal Supabase dan fallback demo.
- [x] Jawaban upgrade dikirim ke RPC submit_component_quiz.
- [x] Jawaban salah upgrade menampilkan pembahasan lalu otomatis memuat soal
      baru komponen yang sama setelah ±1,5 detik.
- [x] Jawaban benar upgrade menampilkan konfirmasi lalu otomatis lanjut ke soal
      berikutnya setelah ±1,5 detik selama level belum maksimum.
- [x] Tombol Coba soal lain memuat soal segera dan membatalkan timer otomatis;
      menutup dialog juga membatalkan timer yang menunggu.
- [x] Komponen level maksimum (5/5) berhenti pada tampilan maksimum dan tidak
      memuat soal lanjutan; membuka komponen maksimum hanya menampilkan status.
- [x] Kuis isi koin tetap memuat soal baru lewat tombol manual (tidak ikut
      auto-advance).
- [x] Rintangan batu kecil ber-seed tampil di lintasan dan memberi efek ringan.
- [x] Parameter fisika, kamera, terrain, batu, dan ekonomi terpusat dalam
      game/config.js.
- [x] Input keyboard dan pointer memiliki state terpisah.
- [x] Hasil lintasan ditampilkan lengkap dengan rincian biaya/koin/pencapaian.
- [x] Rekor ditampilkan dengan benar dan dimuat dari server.
- [x] Mode demo dan Supabase berjalan terpisah.
- [x] Tidak ada error Console kritis (pengujian CDP demo, responsif, dan asli).

## Physics

- [x] Kendaraan tidak menembus permukaan.
- [x] Pendaratan memiliki respons yang stabil.
- [x] Kendaraan dapat melompat secara wajar.
- [x] Kendaraan tidak langsung terbalik saat berhenti.
- [x] Mendapat game over saat terbalik.
- [x] Mendapat game over saat bensin habis.
- [x] Jeda menghentikan seluruh pergerakan.
- [x] Pergantian tab tidak menambah progres tak terkontrol.

## Mobile

- [x] Tidak ada overflow horizontal (390×844, 320×568, 844×390).
- [x] Tombol sentuh cukup besar.
- [x] Tidak ada pointer ganda pada pedal.
- [x] Portrait dapat digunakan.
- [x] Landscape dapat digunakan.
- [x] Canvas mengikuti ukuran layar.
- [x] Hasil landscape ringkas muat tanpa scroll internal.

## Backend

- [x] Schema terbaru diterapkan (`20261215120000_game_economy.sql` remote).
- [x] RLS diuji untuk siswa.
- [x] RLS diuji untuk guru.
- [x] Jawaban kuis tidak terbaca siswa secara langsung.
- [x] Upgrade tidak dapat diubah langsung oleh siswa.
- [x] Koin dan XP tidak dapat dipalsukan dari frontend.
- [x] RPC menggunakan authorization Supabase yang tepat.
- [x] Submit ulang menghasilkan state aman (idempotency key).
- [x] Saldo awal 500, biaya masuk 50, koin lintasan, bonus rekor, dan kuis isi
      koin 100 terverifikasi lewat RPC dan browser asli.
- [x] Reward pencapaian (koin/XP) tercatat dan tercermin di UI.
- [x] Data siswa uji sementara dihapus setelah pengujian.

## Pengujian Koneksi

- [x] Berfungsi saat koneksi normal.
- [x] Berhasil memberi pesan saat koneksi lambat.
- [x] Tidak menunggu tanpa batas.
- [x] Hasil submit gagal dapat dicoba ulang.
- [x] Session timeout memiliki pilihan masuk ulang.

## Rilis

- [x] Versi dicatat (CR-004, 2026-12-16).
- [x] Commit memiliki pesan jelas.
- [x] Branch dan remote sinkron (`main` → `origin/main`).
- [x] GitHub Pages diuji setelah deploy.
- [ ] URL Supabase redirect diverifikasi ulang pada dashboard Supabase.
- [x] Kekurangan yang masih ada dicatat di README dan STAGE_7_10_FINAL.md.

## CR-005 — Verifikasi sebelum rilis

- [x] Migration `20261216120000_gameplay_challenge.sql` diterapkan remote.
- [x] Nilai PRNG SQL dan JavaScript cocok untuk beberapa seed.
- [ ] Reward random 1–10 cocok antara HUD, hasil, dan saldo Supabase
      (mode demo sudah cocok; uji RPC akun siswa belum).
- [x] Bensin pengali 2,8 dan pickup +35% tiap 300 m tetap dapat dimainkan
      sampai pickup berikutnya (run browser mode demo 1.744 m, 5 pickup).
- [x] Terrain acak ber-seed: awal datar/landai, tanjakan dan turunan curam
      muncul, serta kendaraan tidak mudah tersangkut atau terbalik (sampel
      10 seed dan run browser 1.744 m).
- [x] Gas ditekan-tahan; saat dilepas kendaraan melambat dan berhenti bertahap.
- [x] Kondisi gugur bensin habis tetap berfungsi (run browser berakhir
      "Bensin habis").
- [ ] Kondisi gugur kendaraan terbalik diuji ulang setelah perubahan terrain.
- [x] Ilustrasi pedal dan input tekan-tahan diuji desktop/mobile
      (390×844, 360×640, 844×390) serta keyboard/pointer.
- [x] Perilaku rem lalu mundur diverifikasi (mundur ±26,6 m dalam 4,5 detik).

## CR-006 — Verifikasi sebelum rilis

- [x] Perubahan terrain dan batu kecil tidak memerlukan migration baru;
      migration `20261216120000_gameplay_challenge.sql` remote tetap dipakai.
- [x] Simulasi 20 seed: tanpa upgrade rata-rata 1.752 m (0 flip), upgrade
      maksimum rata-rata 5.500 m (0 flip), kemiringan lokal maksimum sampel
      sekitar 54,5°.
- [x] Auto-advance jawaban salah (~1,53 detik) dan benar (~1,61 detik) teruji
      di browser mode demo.
- [x] Aksi manual Coba soal lain dan penutupan dialog membatalkan timer
      auto-advance (diuji dengan MutationObserver).
- [x] Level maksimum 5/5 menghentikan kuis pada tampilan maksimum; membuka
      komponen maksimum hanya menampilkan status maksimum.
- [x] Kuis isi koin tetap manual saat diuji regresi.
- [x] Run browser mode demo dengan terrain/batu final berakhir "Bensin habis"
      di 2.022 m setelah 104,4 detik, 6 pickup bensin, tanpa error JavaScript.
- [ ] Uji end-to-end RPC akun siswa di Supabase (reward koin acak, seed run,
      idempotent submit, upgrade tersimpan).
- [ ] Uji manual kondisi kendaraan terbalik setelah perubahan terrain.
- [ ] Publikasi frontend setelah pengujian selesai (tanpa commit/push sebelum
      diminta).
