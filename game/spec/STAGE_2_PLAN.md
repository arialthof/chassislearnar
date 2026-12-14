# Tahap 2 — Stabilkan Engine dan Input

## Tujuan

Memastikan fisika, loop, visibilitas halaman, keyboard, dan kontrol sentuh stabil sebelum backend kuis dan reward ditambahkan.

## Perubahan yang Sudah Dimulai

- Menambahkan `assets/js/game/config.js` sebagai sumber parameter fisika dan kamera.
- Memindahkan parameter scene ke konfigurasi terpusat.
- Menambahkan batas jumlah fixed-step simulation per frame.
- Menghentikan update fisika saat scene tidak sedang running.
- Menjeda game saat halaman tersembunyi.
- Mereset timestamp dan accumulator saat pause.
- Memisahkan state keyboard dan pointer pada pedal.
- Menggunakan keydown repeat sebagai satu press, bukan input berulang.
- Menyinkronkan tab visibility ke layar pause.

## Pengujian Wajib

### Engine

- Kendaraan tetap stabil di permukaan datar.
- Kendaraan tidak menembus tanah saat tanjakan tajam.
- Kendaraan dapat melompat secara wajar.
- Pendaratan tidak memicu game over palsu.
- Kendaraan terbalik hanya game over setelah durasi flip terlampaui.
- Bensin habis menghasilkan hasil `fuel`.
- Bensin tidak berkurang saat game dijeda.

### Input

- D dan ArrowRight menyalakan gas.
- A dan ArrowLeft menyalakan rem atau mundur.
- Pointer gas dan keyboard gas dapat aktif bersamaan tanpa saling menutup.
- Lepas satu sumber input tidak mematikan sumber lain.
- Window blur mereset kedua pedal.
- Pergantian tab mereset input dan membuka jeda.
- Escape atau P mereset state pedal saat jeda.

### Koneksi dan Lifecycle

- Resize tidak merusak canvas.
- DPR dibatasi agar tidak membebani perangkat.
- Pindah halaman menghentikan listener dan animation frame.
- Background tab tidak melanjutkan jarak atau bensin.
- Resume memperbarui timestamp, tanpa lonjakan fisika.

## Hasil yang Belum Dikerjakan

- Pemisahan penuh `physics.js` dari `scene.js`.
- Pemisahan penuh `terrain.js` dari renderer.
- Pengujian browser otomatis.
- Variasi terrain lanjutan.
- Checkpoint dan bensin lintasan.
