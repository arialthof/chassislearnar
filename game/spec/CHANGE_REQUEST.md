# Change Request

Gunakan templat ini sebelum mengubah aturan atau implementasi game di tengah tahap development.

## Format

```text
ID: CR-XXX
Judul:
Tanggal:
Pemohon:
Status: Diajukan | Disetujui | Ditolak | Ditunda | Selesai
Prioritas: Rendah | Sedang | Tinggi
Klasifikasi: Visual | Konten | Rule | Data | Arsitektur

Permintaan:
Alasan:

Fitur terdampak:
File terdampak:
Apakah database berubah:
Apakah migration diperlukan:
Apakah rule berubah:
Apakah UI berubah:
Apakah API berubah:

Nilai lama:
Nilai baru:

Dampak terhadap fitur sebelumnya:
Dampak terhadap data lama:
Risiko:
Rencana rollback:

Implementasi:
Pengujian:
Status selesai:
Commit:
```

## Klasifikasi Perubahan

| Klasifikasi | Contoh | Proses |
|---|---|---|
| Visual | Warna, layout, ikon | Review UI dan cek mobile |
| Konten | Soal, pembahasan, teks | Cek kelengkapan konten |
| Rule | Bensin, koin, XP, level | Perbarui GAME_RULES.md |
| Data | Tabel, kolom, migration | Buat migration baru |
| Arsitektur | Engine, framework, state system | Buat tahapan terpisah |

## Urutan Implementasi

1. Tulis change request.
2. Tentukan dampak terhadap frontend dan backend.
3. Tentukan migrasi atau konversi data lama.
4. Tandai fitur terdampak sebagai perlu pengujian ulang.
5. Implementasikan perubahan.
6. Jalankan pengujian sesuai klasifikasi.
7. Perbarui dokumentasi dan rilis note.
8. Buat commit dengan referensi ID change request.

## Larangan

- Jangan mengubah migration lama yang telah diterapkan pada data produksi.
- Jangan mengandalkan frontend sebagai satu-satunya sumber validasi.
- Jangan mengubah rule reward atau level tanpa memperbarui dokumen aturan.
- Jangan mengganti arsitektur utama tanpa persetujuan tahapan baru.
- Jangan menggabungkan banyak change request dalam satu commit besar.

## Contoh

```text
ID: CR-001
Judul: Mengubah biaya masuk lintasan
Status: Disetujui
Prioritas: Sedang
Klasifikasi: Rule

Permintaan:
Biaya masuk lintasan diubah dari 50 menjadi 25 koin.

Alasan:
Nilai awal terlalu tinggi bagi siswa baru.

Fitur terdampak:
Menu, start_game, profil koin.

Database:
Tidak ada migration jika nilai hanya disimpan sebagai konstanta server.

Nilai lama: 50 koin
Nilai baru: 25 koin

Risiko:
Rata-rata koin siswa tidak berkurang sebanyak perkiraan awal.

Rencana rollback:
Mengembalikan konstanta server menjadi 50.

Pengujian:
Uji siswa dengan koin cukup, kurang, dan nol.
```
