/* ==========================================================================
   ChassisLearnAr — Supabase client
   --------------------------------------------------------------------------
   SDK Supabase dimuat lokal lewat assets/vendor/supabase.js. Client hanya
   dibuat jika config.js sudah diisi. Jika belum, aplikasi memakai mode demo
   sehingga UI tetap bisa dicoba.

   Semua request Supabase diberi batas waktu agar refresh token atau query
   yang macet tidak membuat halaman menunggu selamanya.
   ========================================================================== */

import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const SUPABASE_FETCH_TIMEOUT_MS = 15000;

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

function fetchWithTimeout(input, init = {}) {
  const controller = new AbortController();
  const externalSignal = init?.signal;
  let onExternalAbort = null;

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      onExternalAbort = () => controller.abort();
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = window.setTimeout(
    () => controller.abort(),
    SUPABASE_FETCH_TIMEOUT_MS
  );

  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    window.clearTimeout(timer);
    if (externalSignal && onExternalAbort) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  });
}

let client = null;
let loadError = null;

if (isSupabaseConfigured) {
  try {
    const createClient = window.supabase?.createClient;

    if (typeof createClient !== "function") {
      throw new Error(
        "SDK Supabase tidak termuat. Pastikan assets/vendor/supabase.js tersedia."
      );
    }

    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { fetch: fetchWithTimeout },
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
