/* ==========================================================================
   ChassisLearnAr — App configuration
   --------------------------------------------------------------------------
   Isi dua nilai di bawah dengan kredensial project Supabase Anda.
   Selama masih placeholder, website berjalan dalam MODE DEMO sehingga
   halaman login & dashboard bisa langsung dicoba tanpa backend.

   Catatan keamanan:
   - ANON KEY memang aman dipublikasikan (dilindungi Row Level Security).
   - JANGAN pernah menaruh service_role key di file frontend.
   ========================================================================== */

export const APP_NAME = "ChassisLearnAr";
export const APP_SLOGAN =
  "Mengenal, Memahami, dan Mempelajari Sistem Chassis";

export const SUPABASE_URL = "https://YOUR-PROJECT.supabase.co";
export const SUPABASE_ANON_KEY = "YOUR-SUPABASE-ANON-KEY";

/* Akun contoh untuk mode demo (tombol "Isi akun demo"). */
export const DEMO_EMAIL = "rizky.pratama@chassislearnar.id";
export const DEMO_PASSWORD = "demo123";
