# Aturan Game Chassis Garage

## Jarak

- Jarak dihitung dalam meter.
- Jarak maksimum pada satu run dipakai sebagai jarak hasil.
- Mundur tidak mengurangi rekor atau jarak maksimum yang sudah dicapai.
- Rekor adalah jarak maksimum yang pernah dicapai satu pengguna.

## Bensin

- Sisa bensin awal adalah 100%.
- Bensin berkurang saat waktu berjalan.
- Menggunakan gas menambah konsumsi bensin.
- Bergerak cepat menambah konsumsi bensin.
- Kendaraan di udara memakai lebih sedikit bensin daripada kendaraan di tanah.
- Upgrade komponen mengurangi konsumsi berdasarkan total level.
- Sisa bensin nol mengakhiri lintasan dengan alasan `fuel`.

## Kendaraan Terbalik

- Sudut roll absolut lebih besar dari `FLIP_ANGLE` dianggap berisiko terbalik.
- Kendaraan terbalik selama satu detik mengakhiri lintasan dengan alasan `flip`.
- Sudut roll berkurang secara otomatis saat kendaraan kembali stabil.

## Komponen

- Empat komponen dapat ditingkatkan: suspensi, rem, kemudi, dan roda.
- Level setiap komponen berada pada rentang 0–5.
- Total level maksimum adalah 20.
- Level tidak boleh berubah melalui input HTML atau JavaScript di browser.

Efek level:

| Komponen | Efek |
|---|---|
| Suspensi | Mengurangi dampak landing dan pantulan |
| Rem | Meningkatkan kekuatan pengereman |
| Kemudi | Meningkatkan rotasi dan kontrol di udara |
| Roda | Meningkatkan grip dan akselerasi |
| Semua komponen | Mengurangi konsumsi bensin sedikit demi sedikit |

## Upgrade

Aturan baseline upgrade:

- Upgrade maksimal level 5.
- Pemain dapat membuka informasi dan kuis komponen dari garasi.
- Jawaban benar menaikkan satu level komponen.
- Jawaban salah tidak mengubah level.
- Jawaban benar memiliki pembahasan.
- Soal dapat dipakai ulang sesuai aturan kuis yang ditetapkan pada tahap integrasi.
- Validasi jawaban dan penyimpanan upgrade harus dilakukan server.

## Koin

Nilai koin awal belum ditetapkan sebagai rule final.

Aturan baseline:

- Biaya masuk direncanakan 50 koin.
- Mode pratinjau saat ini tidak memotong koin.
- Koin lintasan saat ini bernilai nol.
- Koin akhir lintasan harus dihitung server.
- Frontend tidak boleh menambah atau mengurangi koin secara langsung.

## XP

XP lintasan dan kuis belum diimplementasikan. Nilai final menentukan:

- XP jawaban kuis benar;
- XP penyelesaian lintasan;
- XP rekor baru;
- aturan kenaikan level siswa.

## Hasil

Setiap hasil lintasan menyimpan atau menampilkan:

- jarak;
- rekor;
- sisa bensin;
- alasan selesai;
- koin yang diperoleh;
- XP yang diperoleh;
- status rekor baru.

## Mode Demo

- Menggunakan akun lokal dan data demo.
- Rekor disimpan di `localStorage`.
- Progres garasi demo disimpan lokal.
- Tidak mengubah data siswa atau database produksi.

## Perubahan Nilai

Perubahan terhadap nilai berikut wajib melalui change request:

- konsumsi bensin;
- batas kecepatan;
- sudut terbalik;
- harga biaya masuk;
- reward koin;
- reward XP;
- efek setiap level;
- jumlah percobaan kuis;
- batas level.
