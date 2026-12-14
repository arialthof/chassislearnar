# Tahap 6 — Reward dan Rekor

## Tujuan

Mengirim hasil lintasan ke server, menyimpan reward, mengaktifkan idempotency, dan menampilkan rekor serta koin yang valid.

## Alur Frontend

```text
Mulai run
  -> buat idempotency key
  -> simpan waktu mulai
  -> jalankan lintasan
  -> game over
  -> simpan rekor lokal sebagai cache
  -> panggil submit_game_run
  -> tampilkan koin dan XP server
  -> mark state submitted atau failed
```

## Integrasi Frontend

Perubahan utama:

- `activeRunIdempotencyKey` dibuat per run.
- `activeRunStartedAt` dicatat saat mulai.
- `handleRunEnd()` mengirim `{distance, fuel, finish_reason, duration, started_at, idempotency_key}`.
- RPC `submit_game_run` menjadi sumber reward.
- Result dialog menampilkan hasil proses server.
- Duplicate result tidak menambah koin atau XP dua kali.
- Mode demo tetap menampilkan koin nol dan tidak memanggil RPC.

## Reward Baseline Server

Nilai dihitung migration Tahap 4:

- jarak per 100 m: 10 koin;
- jarak per 50 m: 5 XP;
- rekor baru: 50 koin tambahan.

Nilai dapat diubah dengan migration/change request baru.

## Rekor

- Rekor lokal tetap dipakai sebagai cache layar.
- Rekor server dihitung dari maksimum `game_runs.distance` milik user.
- Frontend tidak mengubah rekor server.
- Resubmit idempotency mengembalikan data run lama.

## Belum Dikerjakan

- RPC belum diterapkan pada database production.
- Migration Tahap 4 belum dijalankan pada Supabase lokal.
- Pengujian browser reward belum dijalankan.
- Biaya masuk 50 koin belum dipotong.
- Update XP/level profil pada frontend belum mengambil data terbaru setelah submit.

## Pengujian Wajib

- Start run menghasilkan key unik.
- Manual end mengirim finish_reason manual.
- Fuel end mengirim finish_reason fuel.
- Flip end mengirim finish_reason flip.
- Same idempotency key mengembalikan duplicate true.
- Duplicate tidak menambah koin atau XP.
- Reward server ditampilkan pada result dialog.
- RPC gagal menampilkan “belum tersimpan”.
- Retry run tidak memakai key lama.
- Mode demo tidak memanggil Supabase RPC.
