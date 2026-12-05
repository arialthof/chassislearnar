/* ==========================================================================
   ChassisLearnAr — Supabase client
   --------------------------------------------------------------------------
   Client hanya dibuat jika config.js sudah diisi. Jika belum, aplikasi
   memakai mode demo sehingga UI tetap bisa dicoba.
   ========================================================================== */

import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const looksLikePlaceholder = (value = "") => {
  const text = String(value).trim();
  return (
    text.length < 12 ||
    /YOUR[-_ ]?PROJECT/i.test(text) ||
    /YOUR[-_ ]?SUPABASE/i.test(text) ||
    /YOUR[-_ ]?ANON/i.test(text)
  );
};

export const isSupabaseConfigured =
  !looksLikePlaceholder(SUPABASE_URL) &&
  !looksLikePlaceholder(SUPABASE_ANON_KEY);

let client = null;
let loadError = null;

if (isSupabaseConfigured) {
  try {
    const { createClient } = await import(
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"
    );

    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "implicit",
      },
    });
  } catch (error) {
    loadError = error;
    console.error("[ChassisLearnAr] Gagal memuat Supabase:", error);
  }
}

export const supabase = client;
export const supabaseLoadError = loadError;
