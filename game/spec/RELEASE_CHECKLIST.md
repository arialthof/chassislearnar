# Release Checklist Chassis Garage

Status rilis akhir: **CR-004 Ekonomi inti & penyelesaian Tahap 7–10**
(2026-12-16).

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
- [x] Jawaban salah upgrade memuat soal baru dari bank soal komponen.
- [x] Parameter fisika, kamera, dan ekonomi terpusat dalam game/config.js.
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
