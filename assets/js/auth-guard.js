/* ==========================================================================
   ChassisLearnAr — Auth guard & session helpers
   ========================================================================== */

import { supabase, isSupabaseConfigured } from "./supabase-client.js";
import { withTimeout } from "./ui.js";

const DEMO_SESSION_KEY = "cla_demo_session";
const PROFILE_TIMEOUT_MS = 5000;
const SESSION_TIMEOUT_MS = 8000;
const SIGNOUT_TIMEOUT_MS = 5000;
const LOGIN_URL = new URL("../../index.html", import.meta.url);
const DASHBOARD_URL = new URL("../../dashboard.html", import.meta.url);

/* --------------------------------------------------------------------------
   Session
   -------------------------------------------------------------------------- */

export async function requireAuth(options = {}) {
  const redirectOnInvalid = options.redirectOnInvalid !== false;
  const allowDemoFallback = options.allowDemoFallback === true;
  if (!isSupabaseConfigured) {
    return getDemoSession(redirectOnInvalid, allowDemoFallback);
  }

  if (!supabase) {
    if (redirectOnInvalid) redirectToLogin("error=auth");
    return null;
  }

  let session = null;

  try {
    const { data, error } = await waitForInitialSession(
      supabase,
      SESSION_TIMEOUT_MS
    );

    if (error) throw error;
    session = data?.session || null;
  } catch (error) {
    // Timeout atau keadaan pemulihan sementara tidak boleh langsung dianggap
    // logout. Pemakai tetap melihat halaman loading/error milik halaman tujuan.
    if (error?.name === "TimeoutError") {
      if (allowDemoFallback) return getDemoSession(true, true);
      throw error;
    }

    console.warn("[ChassisLearnAr] Gagal memuat sesi:", error);

    const invalidSession =
      error?.code === "refresh_token_not_found" ||
      error?.message?.toLower?.().includes("refresh token") ||
      error?.message?.toLower?.().includes("invalid refresh token") ||
      error?.status === 401;

    if (invalidSession) {
      clearLocalAuth();
      if (allowDemoFallback) return getDemoSession(true, true);
      if (redirectOnInvalid) redirectToLogin("error=sesi");
      return null;
    }

    if (allowDemoFallback) return getDemoSession(true, true);
    throw error;
  }

  if (!session) {
    if (allowDemoFallback) return getDemoSession(true, true);
    if (redirectOnInvalid) redirectToLogin();
    return null;
  }

  let profile = null;

  try {
    const { data, error } = await withTimeout(
      supabase
        .from("profiles")
        .select("*, kelas:kelas_id(nama)")
        .eq("id", session.user.id)
        .maybeSingle(),
      PROFILE_TIMEOUT_MS,
      "Pemuatan profil"
    );

    if (error) throw error;
    if (data) {
      profile = {
        ...data,
        kelas_nama: data.kelas?.nama || null,
      };
    }
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memuat profil:", error);
  }

  if (!profile) {
    profile = {
      id: session.user.id,
      nama_lengkap:
        session.user.user_metadata?.nama_lengkap ||
        session.user.email?.split("@")[0] ||
        "Siswa",
      email: session.user.email || "",
      role: "siswa",
      status: "aktif",
      kelas_nama:
        session.user.user_metadata?.kelas_nama || "Kelas belum diatur",
      koin: 0,
      xp: 0,
      level: 1,
    };
  }

  if (profile.status && profile.status !== "aktif") {
    if (redirectOnInvalid) await signOut("error=nonaktif");
    return null;
  }

  return {
    profile,
    user: session.user,
    session,
    demo: false,
  };
}

export async function requireRole(role) {
  const session = await requireAuth();
  if (!session) return null;

  if (session.profile.role !== role) {
    location.replace(DASHBOARD_URL.href);
    return null;
  }

  return session;
}

/* --------------------------------------------------------------------------
   Demo session
   -------------------------------------------------------------------------- */

function getDemoSession(redirectOnInvalid = true, allowGuest = false) {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY);
    if (!raw) {
      if (allowGuest) {
        return {
          profile: {
            id: "guest-demo-user",
            nama_lengkap: "Siswa Demo",
            nama_panggilan: "Demo",
            email: "demo@chassislearnar.id",
            role: "siswa",
            status: "aktif",
            koin: 0,
            xp: 0,
            level: 1,
          },
          user: null,
          session: null,
          demo: true,
        };
      }
      if (redirectOnInvalid) redirectToLogin();
      return null;
    }

    const profile = JSON.parse(raw);
    if (!profile || !profile.email) {
      localStorage.removeItem(DEMO_SESSION_KEY);
      if (redirectOnInvalid) redirectToLogin();
      return null;
    }

    return {
      profile,
      user: null,
      session: null,
      demo: true,
    };
  } catch {
    localStorage.removeItem(DEMO_SESSION_KEY);
    if (redirectOnInvalid) redirectToLogin();
    return null;
  }
}

/* --------------------------------------------------------------------------
   Sign out
   -------------------------------------------------------------------------- */

export async function signOut(query = "") {
  if (isSupabaseConfigured && supabase) {
    try {
      await withTimeout(
        supabase.auth.signOut(),
        SIGNOUT_TIMEOUT_MS,
        "Keluar"
      );
    } catch (error) {
      console.warn("[ChassisLearnAr] Gagal sign out:", error);
    }
  }

  clearLocalAuth();
  location.replace(`${LOGIN_URL.href}${query ? `?${query}` : ""}`);
}

/* --------------------------------------------------------------------------
   Local auth storage
   -------------------------------------------------------------------------- */

export function clearLocalAuth() {
  try {
    localStorage.removeItem(DEMO_SESSION_KEY);

    Object.keys(localStorage).forEach((key) => {
      if (
        key.startsWith("sb-") &&
        (key.includes("auth-token") || key.includes("code-verifier"))
      ) {
        localStorage.removeItem(key);
      }
    });
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal membersihkan sesi lokal:", error);
  }
}

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

async function waitForInitialSession(client, timeoutMs) {
  const first = await withTimeout(
    client.auth.getSession(),
    timeoutMs,
    "Pemuatan sesi"
  );

  if (first?.data?.session || first?.error) return first;

  // Satu retry kecil menutup race ketika tab baru baru saja membuka sesi
  // Supabase setelah navigasi dari dashboard.
  await new Promise((resolve) => window.setTimeout(resolve, 300));

  return withTimeout(
    client.auth.getSession(),
    timeoutMs,
    "Pemuatan sesi"
  );
}

function redirectToLogin(query = "") {
  location.replace(`${LOGIN_URL.href}${query ? `?${query}` : ""}`);
}
