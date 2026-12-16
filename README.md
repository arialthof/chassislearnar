# ChassisLearnAr

Media pembelajaran interaktif **Sistem Chassis** untuk siswa SMK jurusan Teknik
Kendaraan Ringan Otomotif (TKRO). Website ini dibangun dengan HTML, CSS, dan
JavaScript murni tanpa framework, serta Supabase sebagai backend.

> Mengenal, Memahami, dan Mempelajari Sistem Chassis

**Live:** <https://arialthof.github.io/chassislearnar/>

## Status

Yang sudah tersedia:

- Halaman login dan daftar (split-screen di desktop, sederhana di ponsel).
- Mode demo opsional (nonaktif secara default karena Supabase sudah terhubung).
- Dashboard siswa: sapaan memakai nama panggilan, nama lengkap di bawah
  sapaan, statistik belajar, akses cepat, lanjut belajar, leaderboard angkatan
  XI, dan aktivitas terbaru.
- Pengaturan profil lewat dialog di dashboard: siswa dapat mengisi atau
  mengosongkan nama panggilan (2–30 karakter). Jika kosong, sapaan memakai
  nama depan. Nama di sidebar, topbar, dan leaderboard tetap nama lengkap.
- Pendaftaran saat ini dibuka untuk siswa **XI TKR 1** dan **XI TKR 2**.
  Leaderboard menggabungkan kedua kelas; koin yang ditampilkan adalah total
  kumulatif, bukan koin mingguan.
- Integrasi Supabase Auth: daftar, masuk, lupa password, dan reset password.
  Pada mode sederhana saat ini, pendaftaran langsung masuk ke dashboard karena
  verifikasi email dinonaktifkan. Alur verifikasi email tetap tersedia sebagai
  opsi untuk pemakaian sekolah luas.
- Dashboard tidak menunggu selamanya jika sesi atau server lambat. Jika
  pemeriksaan sesi melewati batas waktu, muncul panel error dengan tombol
  **Muat ulang** dan **Masuk ulang**.
- **Chassis Garage: Uji Lintas Medan** (`game.html`): game lintasan off-road
  tanpa akhir berbasis Canvas 2D dengan kontrol keyboard dan sentuh, responsif
  untuk ponsel portrait/landscape maupun laptop.
  - Saldo awal siswa 500 koin, biaya masuk 50 koin per run, koin acak 1–10
    setiap 50 meter, dan bonus rekor baru 50 koin. Bensin sangat boros
    (pengali 2,8); jeriken menambah 35% setiap 300 meter hingga 4.800 meter.
  - Medan berupa pegunungan acak ber-seed per run, diawali lintasan datar dan
    landai lalu meningkat menjadi tanjakan/turunan curam. Batu kecil acak
    tersebar setelah area awal dan memberi efek ringan (memperlambat serta
    memantulkan kendaraan). Gas harus ditahan; saat dilepas kendaraan melambat
    dan berhenti bertahap.
  - Empat upgrade komponen (Suspensi, Rem, Kemudi, Roda) sampai level 5,
    gratis, dan menaikkan level lewat satu jawaban benar kuis komponen. Kuis
    upgrade otomatis lanjut ke soal berikutnya setelah ±1,5 detik baik saat
    jawaban benar maupun salah, lalu berhenti pada tampilan maksimum saat level
    5/5; upgrade memberi 40 XP dan tidak memakai koin.
  - Kuis isi koin terpisah memberi 100 koin saat saldo kurang dari 50 koin.
  - Hasil lintasan, rekor, biaya masuk, upgrade, pencapaian, dan leaderboard
    disimpan di Supabase. Pencapaian (`first_ride`, jarak 500/1.000/5.000 m,
    master komponen) memberi bonus koin dan XP yang langsung tercermin di UI.
  - Mode demo lokal dengan aturan ekonomi dan progres garasi yang sama.
- Skema database Supabase lengkap dengan Row Level Security (RLS) untuk
  `profiles`, `kelas`, `materi`, `kuis`, `soal`, `hasil_kuis`,
  `progress_materi`, `game_progress`, `game_runs`, `game_entry_fees`,
  `game_upgrade_history`, `game_achievements`,
  `game_student_achievements`, dan `game_missions`.

Belum dikerjakan: halaman materi, halaman kuis reguler, halaman
profil/riwayat lengkap, panel guru, dan aktivasi UI misi harian. Tautan yang
belum tersedia menampilkan notifikasi "segera hadir"; tautan **Profil** di
dashboard membuka dialog pengaturan profil.

## Teknologi

- HTML5, CSS3, JavaScript ES Modules
- [Lucide](https://lucide.dev/) untuk ikon (lokal)
- Plus Jakarta Sans (lokal, latin + latin-ext)
- [Supabase](https://supabase.com/) — Auth, Postgres, RLS, Storage (rencana)

Semua aset tampilan dimuat dari repo, bukan CDN, agar halaman tetap tampil
saat jaringan sekolah lambat atau memblokir CDN:

- `assets/vendor/supabase.js` — Supabase JS 2.120.0 (MIT)
- `assets/vendor/lucide.min.js` — Lucide 1.88.0 (ISC)
- `assets/fonts/` — Plus Jakarta Sans (SIL Open Font License 1.1)
- `assets/css/fonts.css` — definisi `@font-face` lokal

Versi dan sumber lengkap ada di `assets/vendor/README.md`.

## Menjalankan Secara Lokal

Karena memakai ES Modules, website harus dibuka lewat server lokal, bukan
dengan klik dua kali file `index.html`. Jika dibuka lewat `file://`, halaman
akan menampilkan peringatan kuning dan form daftar maupun masuk tidak berfungsi.

```bash
cd chassislearnar
python3 -m http.server 5500
```

Buka <http://localhost:5500>.

Alternatif:

```bash
npx serve .
```

## Mode Demo

Selama `assets/js/config.js` belum diisi dengan URL dan anon key Supabase,
website otomatis berjalan dalam **mode demo**:

- Masuk dengan email apa pun dan password minimal 6 karakter.
- Akun demo bisa dibuat lewat tab **Daftar**.
- Data dashboard diambil dari `assets/js/demo-data.js` dan disimpan di
  `localStorage` (`cla_demo_session`, `cla_demo_account`).
- Chassis Garage mode demo menyimpan saldo koin di `cla_demo_game_coins`
  (mulai 500), progres garasi di `cla_demo_game_progress`, dan rekor pratinjau
  di `localStorage`. Biaya masuk, reward, kuis, dan pencapaian disimulasikan
  lokal tanpa menulis ke Supabase.

Gunakan tombol **Isi akun demo** di halaman login untuk mencoba lebih cepat.

## Menghubungkan Supabase

1. Buat project baru di <https://supabase.com/dashboard>.
2. Terapkan skema database. Pilih **salah satu**:

   **Via Supabase CLI (disarankan)**

   ```bash
   cd chassislearnar
   supabase login          # sekali saja per mesin
   supabase link --project-ref <project-ref>
   supabase db push
   ```

   Migration ada di `supabase/migrations/` dan membuat tabel, trigger, view,
   RPC game, kebijakan RLS, serta data kelas. Migration ekonomi
   (`20261215120000_game_economy.sql`) mengatur biaya masuk dan kuis isi koin;
   `20261216120000_gameplay_challenge.sql` menambahkan seed server per run
   untuk reward koin acak dan sinkronisasi submit. Terapkan seluruh migration
   sebelum memperbarui frontend game. Dua kelas angkatan
   XI yang tersedia: **XI TKR 1** dan **XI TKR 2**; nama kelas memakai
   **TKR**, sedangkan nama jurusan tetap **TKRO** (Teknik Kendaraan Ringan
   Otomotif).

   **Via SQL Editor**

   Buka **SQL Editor → New query**, tempel seluruh isi file terbaru di
   `supabase/migrations/`, lalu klik **Run**.

3. Buka **Authentication → Providers → Email**. Untuk mode sederhana saat ini,
   biarkan **Confirm email** nonaktif agar siswa langsung masuk ke dashboard
   setelah mendaftar. Untuk pemakaian sekolah luas, aktifkan **Confirm email**
   dan siapkan custom SMTP (lihat bagian opsional di bawah).
4. Buka **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:5500`
   - **Redirect URLs**:
     - `http://localhost:5500/**`
     - `https://<username>.github.io/chassislearnar/**` (setelah deploy)
5. Salin **Project URL** dan **anon public key** dari
   **Project Settings → API** ke `assets/js/config.js`:

   ```js
   export const SUPABASE_URL = "https://xxxxx.supabase.co";
   export const SUPABASE_ANON_KEY = "eyJhbGciOi...";
   ```

6. Muat ulang halaman. Mode demo akan mati otomatis dan autentikasi memakai
   Supabase.

> Anon key memang aman dipublikasikan selama RLS aktif. Jangan pernah menaruh
> `service_role` key di file frontend.

### Email Verifikasi & SMTP (Opsional)

Mode sederhana saat ini memakai `mailer_autoconfirm = true` dan tidak mengirim
email verifikasi, sehingga Brevo belum diperlukan. Bagian ini hanya perlu
diterapkan jika aplikasi nanti dipakai sekolah luas dan akun siswa harus
diverifikasi lewat email.

Pengirim email bawaan Supabase hanya boleh dipakai untuk pengujian:

- Maksimal **2 email per jam** per project.
- Hanya bisa mengirim ke alamat yang terdaftar sebagai **member project**.

Untuk siswa umum, wajib memakai **custom SMTP**. Tanpa itu pendaftaran akan
gagal dengan error `429 over_email_send_rate_limit` atau
`email_address_not_authorized`.

Langkah mengaktifkan Brevo:

1. Buat akun di <https://www.brevo.com/>.
2. Verifikasi alamat pengirim di **Senders & IP → Senders**. Untuk produksi,
   sebaiknya verifikasi domain sekolah sekaligus (SPF/DKIM).
3. Buka **SMTP & API → SMTP**, lalu catat:
   - Host: `smtp-relay.brevo.com`
   - Port: `587`
   - Login: email akun Brevo
   - Password: **SMTP key** (bukan password akun Brevo)
4. Di Supabase, buka **Authentication → SMTP Settings**
   (`https://supabase.com/dashboard/project/cdvwqqfajsvnghljvequ/auth/smtp`),
   lalu:
   - Aktifkan **Custom SMTP**
   - Isi host, port, username, dan password dari langkah 3
   - **Sender name**: `ChassisLearnAr`
   - **Sender email**: alamat yang sudah diverifikasi di Brevo
   - Simpan
5. Klik **Send test email** dan pastikan email masuk.
6. Daftar akun baru dari website, cek inbox/spam, klik link verifikasi, lalu
   masuk.

Catatan:

- Kredensial SMTP hanya disimpan di dashboard Supabase. Jangan menaruhnya di
  `config.js`, frontend, atau repo.
- Setelah custom SMTP aktif, batas 2 email/jam tidak berlaku. Batas mengikuti
  kuota Brevo (gratis 300 email/hari).
- Supabase menerapkan batas awal 30 email/jam setelah SMTP kustom aktif. Batas
  ini bisa diubah di **Authentication → Rate Limits**.
- Error `email_address_not_authorized` berarti alamat tujuan belum diizinkan
  oleh pengirim bawaan Supabase.

### Membuat Akun Guru

1. Di Supabase, buka **Authentication → Users → Add user**.
2. Isi email dan password guru, lalu centang **Auto Confirm User**.
3. Jalankan SQL berikut (ganti emailnya):

   ```sql
   update public.profiles
   set role = 'guru', status = 'aktif'
   where email = 'guru@sekolah.sch.id';
   ```

Panel guru belum dibuat, tetapi tautan **Panel Guru** akan muncul di sidebar
setelah akun tersebut masuk.

## Struktur Folder

```text
chassislearnar/
├── index.html                  # Login & daftar
├── dashboard.html              # Dashboard siswa
├── game.html                   # Chassis Garage
├── assets/
│   ├── css/
│   │   ├── base.css            # Token desain, reset, tipografi
│   │   ├── components.css      # Tombol, input, badge, panel, modal
│   │   ├── auth.css            # Halaman login/daftar
│   │   ├── app.css             # Shell aplikasi & dashboard
│   │   └── game.css            # Tampilan Chassis Garage
│   ├── img/                    # Logo, favicon, ilustrasi chassis
│   └── js/
│       ├── config.js           # URL & anon key Supabase
│       ├── supabase-client.js  # Inisialisasi client Supabase
│       ├── ui.js               # Helper UI bersama
│       ├── auth.js             # Logika login/daftar/reset password
│       ├── auth-guard.js       # Proteksi halaman & sesi
│       ├── demo-data.js        # Data contoh dashboard
│       ├── dashboard.js        # Logika dashboard
│       └── game/               # Controller, scene Canvas, input, config, run state
├── game/spec/                  # Spesifikasi, aturan, CR, dan checklist rilis
├── supabase/
│   ├── config.toml             # Konfigurasi project Supabase lokal
│   └── migrations/             # Skema database + RLS + RPC + seed kelas/soal
└── admin/                      # Rencana panel guru
```

## Catatan Keamanan

- `soal.jawaban_benar` tidak dapat dibaca siswa. Gunakan view `soal_siswa`
  untuk menampilkan pertanyaan tanpa kunci jawaban.
- Penilaian kuis, upgrade komponen, ekonomi koin, pencapaian, dan hasil
  lintasan dilakukan lewat RPC server (`submit_component_quiz`,
  `submit_coin_quiz`, `start_game_run`, `submit_game_run`,
  `refresh_game_achievements`) agar tidak bisa dipalsukan dari browser.
  `game_progress` hanya dapat dibaca siswa; penulisan langsung ditolak.
- Biaya masuk dicatat di `game_entry_fees` dan submit lintasan memakai
  idempotency key untuk mencegah penagihan/reward ganda.
- Trigger `protect_profile_fields` mencegah siswa mengubah `role`, `status`,
  `koin`, `xp`, `level`, dan `kelas_id` miliknya sendiri. Siswa tetap boleh
  mengubah `nama_lengkap` dan `nama_panggilan` miliknya; nama panggilan dibatasi
  2–30 karakter dan tidak diekspos di leaderboard.
- Leaderboard memakai view `public.leaderboard` yang hanya mengekspos kolom
  publik (tanpa email). Dashboard memfilter siswa dari XI TKR 1 dan XI TKR 2,
  lalu mengurutkan berdasarkan total koin, XP, dan nama.
- View `leaderboard` dan `soal_siswa` sengaja berjalan sebagai *security
  definer* agar siswa bisa membaca kolom aman dari tabel yang dilindungi RLS.
  Keduanya tidak mengekspos email, kunci jawaban, atau data pribadi lain.
  Supabase linter akan menandai keduanya; ini disengaja.
- `is_guru()` tetap dapat dipanggil role `authenticated` karena dipakai di
  dalam policy RLS. Fungsi trigger internal sudah dicabut dari akses RPC.

## Deploy ke GitHub Pages

1. Buat repository GitHub, lalu push folder ini sebagai root repository.
2. Buka **Settings → Pages**, pilih branch `main` dan folder `/ (root)`.
3. Tambahkan URL GitHub Pages ke **Redirect URLs** Supabase:
   `https://<username>.github.io/chassislearnar/**`.
4. Semua path aset sudah relatif, sehingga situs tetap berjalan di subpath
   GitHub Pages.

## Rencana Berikutnya

- Halaman daftar materi dan detail materi (teks, gambar, video).
- Halaman kuis reguler dengan penilaian otomatis.
- Halaman profil, riwayat, dan leaderboard lengkap.
- Panel guru untuk mengelola materi, kuis, kelas, dan nilai siswa.
- Aktivasi UI misi harian Chassis Garage.
