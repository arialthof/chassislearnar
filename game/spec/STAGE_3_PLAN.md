# Tahap 3 — State Game Eksplisit

## Tujuan

Menyatukan lifecycle game agar status jalan, jeda, selesai, dan submit dapat ditelusuri secara konsisten sebelum backend ditambahkan.

## State yang Digunakan

```text
ready
  -> running
  -> paused
  -> ending
  -> submitted | failed
```

## Implementasi

Tahap ini menambahkan:

- `assets/js/game/run-state.js`;
- status run terstandar;
- snapshot jarak, bensin, rekor, dan finish reason;
- transition pause dan resume;
- transition ending setelah run selesai;
- state retry, submitted, dan failed;
- hook reward sementara dengan nilai nol;
- debug state melalui `window.__CLA_RUN_STATE__`.

## Transisi Utama

```text
ready -> running
running -> paused
paused -> running
running/paused -> ending
ending -> submitted/failed
submitted/failed -> ready
```

## Belum Dikerjakan

- Tabel backend game_runs;
- RPC submit_game_run;
- retry submit ke server;
- penghitung XP;
- penghitung koin lintasan;
- penyimpanan rekor Supabase;
- integrasi daily mission.

## Hasil Pengujian Awal

- Module `run-state.js` lolos pemeriksaan sintaks Node.
- Skenario lifecycle `ready -> running -> paused -> running -> ending -> submitted -> ready` berhasil.
- Snapshot reset kembali ke jarak 0, bensin 100, finish reason null.
- Rekor awal tetap dipertahankan pada snapshot.
- Semua resource terkait Tahap 3 berhasil dimuat melalui HTTP 200.

## Pengujian Browser Wajib

- Mulai run menghasilkan status `running`.
- Jeda menghasilkan `paused`.
- Resume menghasilkan `running`.
- Bensin habis menghasilkan `ending` lalu layar hasil.
- Kendaraan terbalik menghasilkan `ending` lalu layar hasil.
- Akhiri uji menghasilkan result manual.
- Kembali menu menghasilkan `ready`.
- Mulai ulang dari submitted/failed menghasilkan `ready` lalu `running`.
- Snapshot jarak tidak mengecil.
- Sisa bensin berada pada rentang 0–100.
