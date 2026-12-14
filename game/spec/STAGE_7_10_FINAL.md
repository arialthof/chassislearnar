# Tahap 7–10 — Lintasan, Pencapaian, Pengujian, dan Rilis

## Tahap 7 — Lintasan lanjutan

Sudah ditambahkan:

- checkpoint lintasan: 100, 500, 1000, 2000, dan 5000 meter;
- pickup bensin: 250, 750, 1250, 2250, dan 3500 meter;
- pickup menambah 18% bensin;
- kesulitan terrain meningkat hingga batas maksimum;
- event HUD untuk checkpoint dan pickup;
- pembuatan visual marker checkpoint pada terrain;
- parameter lintasan terpusat di config.js.

## Tahap 8 — Pencapaian

Ditambahkan migration:

- `20261215010000_add_game_missions_achievements.sql`
- `20261215011000_add_game_unlock_rpc.sql`

Fitur:

- tabel pencapaian;
- tabel pencapaian siswa;
- tabel misi;
- RPC pembaruan pencapaian;
- leaderboard rekor lintasan;
- pencapaian ditampilkan pada menu game;
- reward pencapaian diproses server.

Pencapaian awal:

- First Ride;
- jarak 500 m;
- jarak 1000 m;
- jarak 5000 m;
- master suspensi/rem/kemudi/roda.

## Tahap 9 — Pengujian

Pengujian wajib:

- browser desktop Chrome/Edge;
- Android Chrome portrait;
- Android/iPhone landscape;
- tablet;
- ukuran lebar 360, 390, 768, 820, 1024, dan 1440;
- profil sesi normal;
- refresh game;
- session invalid;
- mode demo;
- Supabase berhasil;
- Supabase lambat/gagal;
- checkpoint;
- pickup bensin;
- end flip/fuel/manual;
- hasil RPC;
- idempotency key;
- jawaban kuis benar/salah;
- upgrade maksimum;
- pencapaian unlock;
- leaderboard game;
- tab tersembunyi;
- resize dan dynamic viewport;
- safe area iPhone/Android.

Pengujian statis yang sudah lolos:

- sintaks JavaScript utama;
- lint Supabase;
- HTTP semua resource utama game.

## Tahap 10 — Siap Rilis

Sebelum rilis:

1. Terapkan seluruh migration Supabase.
2. Aktifkan atau periksa RLS.
3. Uji semua RPC sebagai siswa.
4. Uji sebagai guru dan anonim.
5. Uji GitHub Pages dengan subpath.
6. Uji redirect Supabase.
7. Uji mode offline/lambat.
8. Pastikan tidak ada console error.
9. Pastikan semua asset lokal dan tidak bergantung CDN.
10. Selesaikan catatan pengujian browser.

Status saat ini:

- implementasi frontend checkpoint/pickup/pencapaian selesai;
- migration pencapaian dan leaderboard dibuat;
- migration belum diterapkan remote;
- belum ada pengujian browser nyata;
- belum dilakukan commit/push sesuai instruksi saat ini.
