# ChassisLearnAr

Media pembelajaran interaktif **Sistem Chassis** untuk siswa SMK jurusan Teknik
Kendaraan Ringan Otomotif (TKRO). Website ini dibangun dengan HTML, CSS, dan
JavaScript murni tanpa framework, serta Supabase sebagai backend.

> Mengenal, Memahami, dan Mempelajari Sistem Chassis

## Status

Yang sudah tersedia:

- Halaman login dan daftar (split-screen di desktop, sederhana di ponsel).
- Mode demo tanpa backend sehingga UI bisa langsung dicoba.
- Dashboard siswa: sapaan, statistik belajar, akses cepat, lanjut belajar,
  leaderboard, dan aktivitas terbaru.
- Integrasi awal Supabase Auth: daftar, masuk, verifikasi email, lupa password,
  dan reset password.
- Skema database Supabase lengkap dengan Row Level Security (RLS) untuk
  `profiles`, `kelas`, `materi`, `kuis`, `soal`, `hasil_kuis`,
  `progress_materi`, dan `game_progress`.

Belum dikerjakan: halaman materi, halaman kuis, game Chassis Garage, halaman
profil/riwayat, dan panel guru. Tautan ke halaman tersebut saat ini menampilkan
notifikasi "segera hadir".

## Teknologi

- HTML5, CSS3, JavaScript ES Modules
- [Lucide](https://lucide.dev/) untuk ikon (CDN)
- Google Fonts — Plus Jakarta Sans
- [Supabase](https://supabase.com/) — Auth, Postgres, RLS, Storage (rencana)

## Menjalankan Secara Lokal

Karena memakai ES Modules, website harus dibuka lewat server lokal, bukan
dengan klik dua kali file `index.html`.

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
2. Jalankan isi `supabase/schema.sql` di **SQL Editor**. File ini membuat tabel,
   trigger, view, kebijakan RLS, dan data kelas contoh.
3. Buka **Authentication → Providers → Email**, aktifkan **Confirm email**.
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
│   └── schema.sql              # Skema database + RLS + seed kelas
└── admin/                      # Rencana panel guru
```

## Catatan Keamanan

- `soal.jawaban_benar` tidak dapat dibaca siswa. Gunakan view `soal_siswa`
  untuk menampilkan pertanyaan tanpa kunci jawaban.
- Penilaian kuis sebaiknya dilakukan lewat RPC di server (belum dibuat) agar
  skor tidak bisa dipalsukan dari browser. Kebijakan insert `hasil_kuis`
  sengaja belum dibuka.
- Trigger `protect_profile_fields` mencegah siswa mengubah `role`, `status`,
  `koin`, `xp`, `level`, dan `kelas_id` miliknya sendiri.
- Leaderboard memakai view `public.leaderboard` yang hanya mengekspos kolom
  publik (tanpa email).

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
- Game Chassis Garage: kuis bergaya garasi + simulasi drag & drop.
- Halaman profil, riwayat, dan leaderboard lengkap.
- Panel guru untuk mengelola materi, kuis, kelas, dan nilai siswa.
