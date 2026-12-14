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
- Skema database Supabase lengkap dengan Row Level Security (RLS) untuk
  `profiles`, `kelas`, `materi`, `kuis`, `soal`, `hasil_kuis`,
  `progress_materi`, dan `game_progress`.

Belum dikerjakan: halaman materi, halaman kuis, game Chassis Garage, halaman
profil/riwayat lengkap, dan panel guru. Tautan yang belum tersedia menampilkan
notifikasi "segera hadir"; tautan **Profil** di dashboard membuka dialog
pengaturan profil.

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
   kebijakan RLS, serta data kelas. Migration terbaru menyisakan dua kelas
   untuk angkatan XI: **XI TKR 1** dan **XI TKR 2**. Nama kelas memakai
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
├── assets/
│   ├── css/
│   │   ├── base.css            # Token desain, reset, tipografi
│   │   ├── components.css      # Tombol, input, badge, panel, modal
│   │   ├── auth.css            # Halaman login/daftar
│   │   └── app.css             # Shell aplikasi & dashboard
│   ├── img/                    # Logo, favicon, ilustrasi chassis
│   └── js/
│       ├── config.js           # URL & anon key Supabase
│       ├── supabase-client.js  # Inisialisasi client Supabase
│       ├── ui.js               # Helper UI bersama
│       ├── auth.js             # Logika login/daftar/reset password
│       ├── auth-guard.js       # Proteksi halaman & sesi
│       ├── demo-data.js        # Data contoh dashboard
│       └── dashboard.js        # Logika dashboard
├── supabase/
│   ├── config.toml             # Konfigurasi project Supabase lokal
│   └── migrations/             # Skema database + RLS + seed kelas
└── admin/                      # Rencana panel guru
```

## Catatan Keamanan

- `soal.jawaban_benar` tidak dapat dibaca siswa. Gunakan view `soal_siswa`
  untuk menampilkan pertanyaan tanpa kunci jawaban.
- Penilaian kuis sebaiknya dilakukan lewat RPC di server (belum dibuat) agar
  skor tidak bisa dipalsukan dari browser. Kebijakan insert `hasil_kuis`
  sengaja belum dibuka.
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
- Kuis interaktif dengan penilaian otomatis.
- Game Chassis Garage: lintasan off-road tanpa henti, kuis upgrade komponen,
  dan tantangan bensin.
- Halaman profil, riwayat, dan leaderboard lengkap.
- Panel guru untuk mengelola materi, kuis, kelas, dan nilai siswa.
