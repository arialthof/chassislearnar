/* ==========================================================================
   ChassisLearnAr — Demo dashboard data
   --------------------------------------------------------------------------
   Hanya dipakai saat mode demo (config Supabase belum diisi). Dashboard
   dengan akun Supabase asli tidak pernah memakai data contoh ini.
   ========================================================================== */

export function getDemoDashboard(profile = {}) {
  const name = profile.nama_lengkap || "Rizky Pratama";
  const kelas =
    profile.kelas_nama ||
    (typeof profile.kelas === "string" ? profile.kelas : profile.kelas?.nama) ||
    "XI TKR 1";

  return {
    stats: {
      materiSelesai: 3,
      totalMateri: 8,
      rataSkor: 86,
      koin: Number(profile.koin) || 1250,
      peringkat: 4,
      totalSiswa: 28,
      streak: 3,
      materiTrend: "2 minggu ini",
      skorTrend: "+4 poin",
      koinTrend: "+120 hari ini",
      peringkatTrend: "dari 28 siswa XI",
    },
    continueLearning: {
      kategori: "Sistem Suspensi",
      judul: "Komponen & Cara Kerja Suspensi",
      deskripsi:
        "Pelajari jenis suspensi, per keong, shock absorber, dan cara kerjanya pada kendaraan.",
      progress: 45,
      footLabel: "4 dari 9 halaman",
    },
    leaderboard: [
      { id: "demo-1", nama: "Alya Putri", kelas: "XI TKR 1", koin: 2140 },
      { id: "demo-2", nama: "Bagas Saputra", kelas: "XI TKR 2", koin: 1890 },
      { id: "demo-3", nama: "Citra Lestari", kelas: "XI TKR 1", koin: 1640 },
      {
        id: profile.id || "demo-user",
        nama: name,
        kelas,
        koin: Number(profile.koin) || 1250,
      },
      { id: "demo-5", nama: "Dimas Arya", kelas: "XI TKR 2", koin: 980 },
    ],
    activities: [
      {
        icon: "circle-check",
        tone: "green",
        title: "Menyelesaikan kuis Sistem Rem",
        detail: "Skor 90 · 2 jam lalu",
        badge: "+50 koin",
      },
      {
        icon: "book-open",
        tone: "blue",
        title: "Membaca materi Sistem Suspensi",
        detail: "Halaman 4 dari 9 · Kemarin",
        badge: null,
      },
      {
        icon: "trophy",
        tone: "amber",
        title: "Naik ke peringkat #4",
        detail: "Leaderboard mingguan · 2 hari lalu",
        badge: "+120 XP",
      },
      {
        icon: "gamepad-2",
        tone: "violet",
        title: "Membuka komponen Suspensi",
        detail: "Chassis Garage · 3 hari lalu",
        badge: "Level 3",
      },
    ],
  };
}
