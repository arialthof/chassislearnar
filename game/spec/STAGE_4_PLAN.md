# Tahap 4 — Kontrak API dan Database

## Tujuan

Menambahkan kontrak backend defensif agar jarak, reward, rekor, dan upgrade tidak dihitung atau ditulis langsung oleh browser.

## Migration Baru

File:

```text
supabase/migrations/20261214093000_add_game_contract.sql
```

## Objek Database Ditambahkan

### game_runs

Menyimpan satu hasil lintasan dengan:

- user_id
- distance
- fuel_remaining
- finish_reason
- duration_seconds
- coins_earned
- xp_earned
- is_new_best
- started_at
- finished_at
- idempotency_key

### game_upgrade_history

Menyimpan riwayat jawaban upgrade komponen dengan:

- user_id
- component
- level_before
- level_after
- quiz_id
- question_id
- answer_correct
- created_at

### submit_game_run

Menerima:

- jarak
- sisa bensin
- alasan selesai
- durasi
- waktu mulai
- idempotency key

Mengembalikan:

- run_id
- jarak
- koin
- XP
- status rekor baru
- status duplicate

Aturan:

- Hanya siswa aktif yang dapat submit.
- Jarak, bensin, durasi, dan alasan diverifikasi server.
- Reward dihitung server.
- Idempotency key mencegah duplikasi reward.
- Siswa tidak dapat insert/update/delete tabel run langsung.

### submit_component_quiz

Menerima:

- komponen
- quiz_id
- question_id
- jawaban

Aturan:

- Hanya siswa aktif yang dapat submit.
- Soal harus published dan milik kuis yang dikirim.
- Jawaban divalidasi terhadap jawaban_benar server.
- Jawaban benar menaikkan satu level, maksimum 5.
- Jawaban salah tidak mengubah level.
- Riwayat jawaban disimpan.
- XP diberikan server untuk upgrade benar.

## RLS

- Siswa dapat membaca run miliknya.
- Guru dapat membaca run dan riwayat yang diizinkan kebijakan guru.
- Siswa tidak dapat menulis run langsung.
- Siswa tidak dapat menulis riwayat upgrade langsung.
- Insert dan update sensitif dibatasi oleh RPC.

## Belum Diterapkan

- Migration belum dijalankan pada Supabase lokal.
- Migration belum diterapkan pada Supabase production.
- RPC belum dipanggil frontend.
- Reward game belum mengganti hasil pratinjau.
- Kuis garasi masih statis dan belum memakai soal database.
- Pengujian signed-in siswa dan guru belum dijalankan.

## Pengujian Wajib Sebelum Lanjutan

- Jalankan Supabase lokal.
- Terapkan seluruh migration.
- Uji submit run dengan siswa aktif.
- Uji duplicate idempotency key.
- Uji nilai jarak, bensin, dan durasi yang invalid.
- Uji akun anonim tidak dapat memanggil RPC.
- Uji guru dapat membaca hasil sesuai RLS.
- Uji jawaban kuis benar dan salah.
- Uji soal unpublished ditolak.
- Uji level komponen tidak naik di atas 5.
- Uji retry tidak memberi XP atau koin ganda.
