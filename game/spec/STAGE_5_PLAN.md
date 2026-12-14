# Tahap 5 — Integrasi Kuis Garasi

## Tujuan

Mengubah kuis pratinjau garasi menjadi kuis database yang dapat menyimpan level komponen dan XP secara aman.

## Implementasi Frontend

- Garasi membaca soal melalui view `soal_siswa`.
- Soal dipilih berdasarkan quiz_id komponen.
- Pilihan opsi berasal dari kolom JSONB `opsi`.
- Jawaban dikirim melalui RPC `submit_component_quiz`.
- Respons RPC menentukan status jawaban benar/salah dan level baru.
- Jawaban benar menyimpan level ke Supabase.
- Jawaban salah dapat dicoba ulang.
- Jawaban benar di mode demo menyimpan level ke localStorage.
- Mode demo tetap dapat berfungsi tanpa backend.

## Mapping Komponen

| Komponen | Quiz ID |
|---|---|
| Suspensi | 10000000-0000-0000-0000-000000000001 |
| Rem | 10000000-0000-0000-0000-000000000002 |
| Kemudi | 10000000-0000-0000-0000-000000000003 |
| Roda | 10000000-0000-0000-0000-000000000004 |

## Seed Database

Migration:

```text
supabase/migrations/20261214094000_seed_game_quiz.sql
```

Seed mencakup:

- empat kuis published;
- satu soal utama per komponen;
- opsi jawaban;
- jawaban benar;
- pembahasan;
- poin soal.

## Alur

```text
Buka komponen
  -> Ambil soal published dari soal_siswa
  -> Tampilkan pertanyaan dan opsi
  -> Kirim teks jawaban ke RPC
  -> Server membandingkan jawaban_benar
  -> Jawaban salah disimpan sebagai riwayat tanpa upgrade
  -> Jawaban benar menaikkan level hingga maksimum 5
  -> Frontend memperbarui garasi dan scene
```

## Belum Dikerjakan

- Migration belum diterapkan ke database remote.
- Soal belum diuji pada Supabase lokal.
- Pembahasan lengkap untuk semua materi belum disiapkan.
- Kuis acak dari beberapa soal belum disiapkan.
- Idempotency khusus kuis belum ditambahkan.
- Batas percobaan kuis belum ditambahkan.

## Pengujian Wajib

- Uji empat komponen dapat memuat soal.
- Uji jawaban benar level naik satu kali.
- Uji jawaban salah tidak mengubah level.
- Uji retry jawaban tidak menghasilkan upgrade ganda.
- Uji level 5 menolak upgrade tambahan.
- Uji mode demo menyimpan level lokal.
- Uji koneksi Supabase gagal memakai fallback demo.
- Uji soal published dan unpublished.
- Uji siswa tidak dapat membaca jawaban_benar raw.
