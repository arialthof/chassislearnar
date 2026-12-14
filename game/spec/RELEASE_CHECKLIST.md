# Release Checklist Chassis Garage

## Dokumentasi

- [ ] GAME_SPEC.md diperbarui.
- [ ] GAME_RULES.md diperbarui jika rule berubah.
- [ ] Change request dicatat jika ada perubahan spesifikasi.
- [ ] Catatan migration tersedia.
- [ ] Fitur yang ditunda tercatat.

## Frontend

- [ ] Menu game dapat dibuka.
- [ ] Garasi dapat dibuka dan ditutup.
- [ ] Kontrol gas dan rem berfungsi.
- [ ] Keyboard dan layar sentuh berfungsi.
- [ ] Jeda, resume, dan akhiri uji berfungsi.
- [ ] Hasil lintasan ditampilkan.
- [ ] Rekor ditampilkan dengan benar.
- [ ] Mode demo dan Supabase berjalan terpisah.
- [ ] Tidak ada error Console kritis.

## Physics

- [ ] Kendaraan tidak menembus permukaan.
- [ ] Pendaratan memiliki respons yang stabil.
- [ ] Kendaraan dapat melompat secara wajar.
- [ ] Kendaraan tidak langsung terbalik saat berhenti.
- [ ] Mendapat game over saat terbalik.
- [ ] Mendapat game over saat bensin habis.
- [ ] Jeda menghentikan seluruh pergerakan.
- [ ] Pergantian tab tidak menambah progres tak terkontrol.

## Mobile

- [ ] Tidak ada overflow horizontal.
- [ ] Tombol sentuh cukup besar.
- [ ] Tidak ada pointer ganda pada pedal.
- [ ] Portrait dapat digunakan.
- [ ] Landscape dapat digunakan.
- [ ] Canvas mengikuti ukuran layar.

## Backend

- [ ] Schema terbaru diterapkan.
- [ ] RLS diuji untuk siswa.
- [ ] RLS diuji untuk guru.
- [ ] Jawaban kuis tidak terbaca siswa secara langsung.
- [ ] Upgrade tidak dapat diubah langsung oleh siswa.
- [ ] Koin dan XP tidak dapat dipalsukan dari frontend.
- [ ] RPC menggunakan authorization Supabase yang tepat.
- [ ] Submit ulang menghasilkan state aman.

## Pengujian Koneksi

- [ ] Berfungsi saat koneksi normal.
- [ ] Berhasil memberi pesan saat koneksi lambat.
- [ ] Tidak menunggu tanpa batas.
- [ ] Hasil submit gagal dapat dicoba ulang.
- [ ] Session timeout memiliki pilihan masuk ulang.

## Rilis

- [ ] Versi dicatat.
- [ ] Commit memiliki pesan jelas.
- [ ] Branch dan remote sinkron.
- [ ] GitHub Pages diuji.
- [ ] URL Supabase redirect sudah sesuai.
- [ ] Kekurangan yang masih ada dicatat.
