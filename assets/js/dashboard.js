/* ==========================================================================
   ChassisLearnAr — Dashboard logic
   ========================================================================== */

import { requireAuth, signOut } from "./auth-guard.js";
import { supabase, isSupabaseConfigured } from "./supabase-client.js";
import { getDemoDashboard } from "./demo-data.js";
import {
  qs,
  qsa,
  initLucide,
  initSidebar,
  initDropdown,
  initSoonLinks,
  showToast,
  getGreeting,
  getInitials,
  formatNumber,
  relativeTime,
  firstName,
  escapeHtml,
  renderAvatar,
  withTimeout,
  setFieldError,
  clearFieldError,
  setButtonLoading,
} from "./ui.js";

const DASHBOARD_DATA_TIMEOUT_MS = 10000;
const PROFILE_SAVE_TIMEOUT_MS = 8000;
const DEMO_SESSION_KEY = "cla_demo_session";
const DEMO_ACCOUNT_KEY = "cla_demo_account";
const KELAS_XI = ["XI TKR 1", "XI TKR 2"];

window.__CLA_DASHBOARD_BOOTED__ = true;

// Bersihkan indikator loading dari versi HTML lama yang mungkin masih
// tersimpan di cache browser.
qs("#dashboard-status")?.remove();

try {
  initLucide();

  const session = await requireAuth();

  if (session) {
    await initDashboard(session);
  }
} catch (error) {
  console.error("[ChassisLearnAr] Gagal memuat dashboard:", error);
  showBootError(error);
} finally {
  const main = qs("#dashboard-main");
  if (main) main.setAttribute("aria-busy", "false");
}

/* --------------------------------------------------------------------------
   Init
   -------------------------------------------------------------------------- */

async function initDashboard(authSession) {
  hideBootError();

  const profile = authSession.profile;
  const displayName = profile.nama_lengkap || "Siswa";
  const kelas = getKelasName(profile);
  const roleLabel = profile.role === "guru" ? "Guru" : "Siswa";

  document.title = `Dashboard — ${displayName} | ChassisLearnAr`;

  setText("#greeting", getGreeting());
  setText("#hero-kelas", kelas);
  setText("#sidebar-name", displayName);
  setText("#sidebar-role", `${roleLabel} · ${kelas}`);
  setText("#topbar-name", displayName);
  setText("#topbar-role", roleLabel);
  setText("#dropdown-name", displayName);
  setText("#dropdown-email", profile.email || "");
  renderHeroIdentity(profile);

  const demoBadge = qs("#demo-badge");
  if (demoBadge) demoBadge.hidden = !authSession.demo;

  const adminNav = qs("#admin-nav");
  if (adminNav) adminNav.hidden = profile.role !== "guru";

  renderAvatar(qs("#sidebar-avatar"), profile);
  renderAvatar(qs("#topbar-avatar"), profile);
  renderAvatar(qs("#hero-avatar"), profile);
  setText("#hero-level", String(profile.level || 1));

  try {
    const data = await withTimeout(
      loadDashboardData(authSession),
      DASHBOARD_DATA_TIMEOUT_MS,
      "Pemuatan data dashboard"
    );

    renderStats(data.stats);
    renderContinue(data.continueLearning);
    renderLeaderboard(data.leaderboard, profile.id);
    renderActivities(data.activities);

    setText(
      "#hero-streak",
      data.stats.streak > 0
        ? `${data.stats.streak} hari beruntun`
        : "Mulai streak hari ini"
    );
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal memuat data dashboard:", error);
    renderDashboardError();
    showToast(
      error?.name === "TimeoutError"
        ? "Data dashboard terlalu lama dimuat. Periksa koneksi internet lalu muat ulang halaman."
        : "Gagal memuat data dashboard. Periksa koneksi internet lalu muat ulang halaman.",
      "error",
      6000
    );
  } finally {
    const main = qs("#dashboard-main");
    if (main) main.setAttribute("aria-busy", "false");
  }

  initLucide();
  initSidebar();
  initDropdown(qs("#profile-trigger"), qs("#profile-dropdown"));
  initProfileSettings(authSession);
  initSoonLinks();
  bindLogout();
  bindSearch();
  showWelcome(authSession);
}

/* --------------------------------------------------------------------------
   Data
   -------------------------------------------------------------------------- */

async function loadDashboardData(authSession) {
  const profile = authSession.profile;

  if (authSession.demo || !isSupabaseConfigured || !supabase) {
    return getDemoDashboard(profile);
  }

  const [materiRes, progressRes, hasilRes, leaderRes] = await Promise.all([
    supabase
      .from("materi")
      .select("id, judul, kategori, deskripsi, urutan", { count: "exact" })
      .eq("published", true)
      .order("urutan", { ascending: true }),
    supabase
      .from("progress_materi")
      .select("materi_id, selesai")
      .eq("user_id", profile.id),
    supabase
      .from("hasil_kuis")
      .select("id, skor, total_poin, waktu_selesai, kuis:kuis_id(judul)")
      .eq("user_id", profile.id)
      .order("waktu_selesai", { ascending: false })
      .limit(6),
    supabase
      .from("leaderboard")
      .select("id, nama_lengkap, koin, xp, level, kelas")
      .in("kelas", KELAS_XI)
      .order("koin", { ascending: false })
      .order("xp", { ascending: false }),
  ]);

  if (materiRes.error) throw materiRes.error;
  if (progressRes.error) throw progressRes.error;
  if (hasilRes.error) throw hasilRes.error;
  if (leaderRes.error) throw leaderRes.error;

  const materiList = materiRes.data || [];
  const progressList = progressRes.data || [];
  const hasilList = hasilRes.data || [];
  const leaderList = (leaderRes.data || []).slice().sort(compareLeaderboard);
  const totalSiswa = leaderList.length;

  const completedIds = new Set(
    progressList.filter((item) => item.selesai).map((item) => item.materi_id)
  );

  const totalMateri = materiList.length;
  const materiSelesai = completedIds.size;

  const rataSkor = hasilList.length
    ? Math.round(
        hasilList.reduce((sum, item) => {
          const percent = item.total_poin
            ? (item.skor / item.total_poin) * 100
            : item.skor;
          return sum + percent;
        }, 0) / hasilList.length
      )
    : 0;

  const leaderboard = leaderList.slice(0, 5).map((row, index) => ({
    id: row.id,
    nama: row.nama_lengkap || "Siswa",
    kelas: row.kelas || "Siswa",
    koin: row.koin || 0,
    rank: index + 1,
  }));

  const myIndex =
    profile.role === "guru"
      ? -1
      : leaderList.findIndex((row) => row.id === profile.id);
  const myRank = myIndex >= 0 ? myIndex + 1 : null;

  const nextMateri = materiList.find(
    (materi) => !completedIds.has(materi.id)
  );

  const continueLearning = nextMateri
    ? {
        kategori: nextMateri.kategori || "Materi Chassis",
        judul: nextMateri.judul,
        deskripsi:
          nextMateri.deskripsi ||
          "Lanjutkan materi ini untuk menambah pemahamanmu.",
        progress: totalMateri
          ? Math.round((materiSelesai / totalMateri) * 100)
          : 0,
        footLabel: `${materiSelesai} dari ${totalMateri} materi selesai`,
      }
    : totalMateri
      ? {
          kategori: "Semua materi",
          judul: "Semua materi sudah selesai",
          deskripsi:
            "Hebat! Kamu sudah menyelesaikan seluruh materi yang tersedia.",
          progress: 100,
          footLabel: `${totalMateri} dari ${totalMateri} materi selesai`,
        }
      : null;

  const activities = hasilList.map((item) => ({
    icon: "circle-check",
    tone: "green",
    title: `Menyelesaikan kuis ${item.kuis?.judul || "Sistem Chassis"}`,
    detail: `Skor ${Math.round(
      item.total_poin ? (item.skor / item.total_poin) * 100 : item.skor
    )} · ${relativeTime(item.waktu_selesai)}`,
    badge: null,
  }));

  return {
    stats: {
      materiSelesai,
      totalMateri,
      rataSkor,
      koin: Number(profile.koin) || 0,
      peringkat: myRank || "-",
      totalSiswa,
      streak: 0,
      materiTrend: totalMateri
        ? `${Math.max(totalMateri - materiSelesai, 0)} materi tersisa`
        : "Belum ada materi",
      skorTrend: hasilList.length ? "Rata-rata kuis" : "Belum ada kuis",
      koinTrend: "Total koin",
      peringkatTrend: `dari ${totalSiswa} siswa XI`,
    },
    continueLearning,
    leaderboard,
    activities,
  };
}

function compareLeaderboard(a, b) {
  const koinDiff = (Number(b.koin) || 0) - (Number(a.koin) || 0);
  if (koinDiff) return koinDiff;

  const xpDiff = (Number(b.xp) || 0) - (Number(a.xp) || 0);
  if (xpDiff) return xpDiff;

  return String(a.nama_lengkap || "").localeCompare(
    String(b.nama_lengkap || ""),
    "id"
  );
}

/* --------------------------------------------------------------------------
   Renderers
   -------------------------------------------------------------------------- */

function renderStats(stats, { showTrends = true } = {}) {
  const materi = qs("#stat-materi");
  if (materi) {
    materi.innerHTML = `${stats.materiSelesai}<span>/${stats.totalMateri}</span>`;
  }

  setText("#stat-skor", stats.rataSkor);
  setText(
    "#stat-koin",
    typeof stats.koin === "number" ? formatNumber(stats.koin) : stats.koin
  );
  setText(
    "#stat-peringkat",
    stats.peringkat === "-" ? "-" : `#${stats.peringkat}`
  );

  setText("#stat-materi-trend", stats.materiTrend || "");
  setText("#stat-skor-trend", stats.skorTrend || "");
  setText("#stat-koin-trend", stats.koinTrend || "");
  setText("#stat-peringkat-trend", stats.peringkatTrend || "");

  qsa(".stat-trend").forEach((trend) => {
    trend.hidden = !showTrends;
  });
}

function renderContinue(data) {
  const card = qs("#continue-card");
  if (!card) return;

  if (!data) {
    card.innerHTML = `
      <div class="panel__head">
        <div>
          <h2>Lanjut Belajar</h2>
          <p>Materi yang terakhir kamu buka.</p>
        </div>
      </div>
      <div class="empty-state">
        <span class="empty-state__icon"><i data-lucide="book-open"></i></span>
        <strong>Materi belum tersedia</strong>
        <p>Materi akan muncul di sini setelah guru menambahkannya.</p>
      </div>
    `;
    initLucide();
    return;
  }

  setText("#continue-kategori", data.kategori);
  setText("#continue-judul", data.judul);
  setText("#continue-deskripsi", data.deskripsi);
  setText("#continue-foot-label", data.footLabel);

  const progress = qs("#continue-progress");
  if (progress) {
    progress.style.width = `${Math.max(0, Math.min(100, data.progress))}%`;
  }

  const percent = qs("#continue-percent");
  if (percent) percent.hidden = false;

  setText(
    "#continue-percent",
    data.progress >= 100
      ? "Selesai"
      : data.progress > 0
        ? `${data.progress}% selesai`
        : "Belum dimulai"
  );
}

function renderLeaderboard(rows, profileId) {
  const list = qs("#leaderboard");
  if (!list) return;

  if (!rows || !rows.length) {
    list.innerHTML = `
      <li class="empty-state">
        <span class="empty-state__icon"><i data-lucide="trophy"></i></span>
        <strong>Belum ada peringkat XI</strong>
        <p>Peringkat angkatan XI akan muncul setelah siswa mulai belajar.</p>
      </li>
    `;
    initLucide();
    return;
  }

  list.innerHTML = rows
    .map((row, index) => {
      const rank = row.rank || index + 1;
      const isMe = row.id === profileId;
      const rankClass = rank <= 3 ? ` leader-rank--${rank}` : "";

      return `
        <li class="leader-row${isMe ? " is-me" : ""}">
          <span class="leader-rank${rankClass}">${rank}</span>
          <span class="avatar avatar--sm">${escapeHtml(
            getInitials(row.nama)
          )}</span>
          <div class="leader-info">
            <strong>${escapeHtml(row.nama)}${
              isMe ? ' <span class="you">Kamu</span>' : ""
            }</strong>
            <span>${escapeHtml(row.kelas || "Siswa")}</span>
          </div>
          <span class="leader-coins">
            <i data-lucide="coins"></i>${formatNumber(row.koin)}
          </span>
        </li>
      `;
    })
    .join("");

  initLucide();
}

function renderActivities(rows) {
  const list = qs("#activity-list");
  if (!list) return;

  if (!rows || !rows.length) {
    list.innerHTML = `
      <li class="empty-state">
        <span class="empty-state__icon"><i data-lucide="sparkles"></i></span>
        <strong>Belum ada aktivitas</strong>
        <p>Mulai materi atau kuis pertamamu untuk melihat progres di sini.</p>
      </li>
    `;
    initLucide();
    return;
  }

  list.innerHTML = rows
    .map(
      (row) => `
        <li class="activity-row">
          <span class="activity-icon activity-icon--${row.tone || "blue"}">
            <i data-lucide="${row.icon || "circle-check"}"></i>
          </span>
          <div class="activity-info">
            <strong>${escapeHtml(row.title)}</strong>
            <span>${escapeHtml(row.detail)}</span>
          </div>
          ${
            row.badge
              ? `<span class="badge badge--soft">${escapeHtml(row.badge)}</span>`
              : ""
          }
        </li>
      `
    )
    .join("");

  initLucide();
}

function showBootError(error) {
  const main = qs("#dashboard-main");
  if (main) main.setAttribute("aria-busy", "false");

  const message =
    error?.name === "TimeoutError"
      ? "Sesi login terlalu lama diperiksa. Periksa koneksi internet, lalu muat ulang."
      : "Sesi atau koneksi ke server tidak merespons. Periksa koneksi internet, lalu muat ulang.";

  if (typeof window.__CLA_SHOW_BOOT_ERROR__ === "function") {
    window.__CLA_SHOW_BOOT_ERROR__(message);
  } else {
    const overlay = qs("#boot-error");
    if (overlay) {
      const text = qs("#boot-error-message");
      if (text) text.textContent = message;
      overlay.hidden = false;
    }
  }

  initLucide();
}

function hideBootError() {
  if (typeof window.__CLA_HIDE_BOOT_ERROR__ === "function") {
    window.__CLA_HIDE_BOOT_ERROR__();
    return;
  }

  const overlay = qs("#boot-error");
  if (overlay) overlay.hidden = true;
}

function renderDashboardError() {
  renderStats(
    {
      materiSelesai: "–",
      totalMateri: "–",
      rataSkor: "–",
      koin: "–",
      peringkat: "-",
      totalSiswa: 0,
      streak: 0,
      materiTrend: "",
      skorTrend: "",
      koinTrend: "",
      peringkatTrend: "",
    },
    { showTrends: false }
  );

  setText("#hero-streak", "Data belum tersedia");

  renderContinueError();
  renderListError("#leaderboard", "Peringkat belum bisa dimuat");
  renderListError("#activity-list", "Aktivitas belum bisa dimuat");
}

function renderContinueError() {
  const card = qs("#continue-card");
  if (!card) return;

  card.innerHTML = `
    <div class="panel__head">
      <div>
        <h2>Lanjut Belajar</h2>
        <p>Materi yang terakhir kamu buka.</p>
      </div>
    </div>
    <div class="empty-state">
      <span class="empty-state__icon"><i data-lucide="circle-alert"></i></span>
      <strong>Data belum bisa dimuat</strong>
      <p>Periksa koneksi internet lalu muat ulang halaman.</p>
    </div>
  `;
  initLucide();
}

function renderListError(selector, title) {
  const list = qs(selector);
  if (!list) return;

  list.innerHTML = `
    <li class="empty-state">
      <span class="empty-state__icon"><i data-lucide="circle-alert"></i></span>
      <strong>${escapeHtml(title)}</strong>
      <p>Periksa koneksi internet lalu muat ulang halaman.</p>
    </li>
  `;
  initLucide();
}

/* --------------------------------------------------------------------------
   Interactions
   -------------------------------------------------------------------------- */

function initProfileSettings(authSession) {
  const dialog = qs("#profile-settings-dialog");
  const form = qs("#profile-settings-form");
  const input = qs("#profile-settings-nickname");
  const saveButton = qs("#profile-settings-save");
  if (!dialog || !form || !input || !saveButton) return;

  const profile = authSession.profile;
  const fullNameEl = qs("#profile-settings-fullname");
  const emailEl = qs("#profile-settings-email");
  const kelasEl = qs("#profile-settings-kelas");
  const closeButton = qs("#profile-settings-close");
  const cancelButton = qs("#profile-settings-cancel");

  if (fullNameEl) fullNameEl.textContent = profile.nama_lengkap || "—";
  if (emailEl) emailEl.textContent = profile.email || "—";
  if (kelasEl) kelasEl.textContent = getKelasName(profile);

  const close = () => {
    if (typeof dialog.close === "function") {
      dialog.close();
    } else {
      dialog.removeAttribute("open");
    }
  };

  const open = () => {
    clearFieldError(input);
    input.value = profile.nama_panggilan || "";
    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    window.setTimeout(() => input.focus(), 0);
  };

  qsa("[data-profile-settings]").forEach((trigger) => {
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      open();
    });
  });

  closeButton?.addEventListener("click", close);
  cancelButton?.addEventListener("click", close);
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });

  input.addEventListener("input", () => clearFieldError(input));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFieldError(input);

    const raw = input.value.trim().replace(/\s+/g, " ");
    const nickname = raw || null;

    if (nickname && (nickname.length < 2 || nickname.length > 30)) {
      setFieldError(input, "Nama panggilan harus 2–30 karakter.");
      input.focus();
      return;
    }

    if (nickname === (profile.nama_panggilan || null)) {
      close();
      return;
    }

    setButtonLoading(saveButton, true, "Menyimpan...");

    try {
      if (authSession.demo) {
        profile.nama_panggilan = nickname;
        persistDemoProfile(profile);
      } else {
        if (!isSupabaseConfigured || !supabase) {
          throw new Error("Layanan profil belum siap.");
        }

        const { data, error } = await withTimeout(
          supabase
            .from("profiles")
            .update({ nama_panggilan: nickname })
            .eq("id", profile.id)
            .select("nama_panggilan")
            .maybeSingle(),
          PROFILE_SAVE_TIMEOUT_MS,
          "Menyimpan nama panggilan"
        );

        if (error) throw error;
        profile.nama_panggilan = data?.nama_panggilan ?? nickname;
      }

      renderHeroIdentity(profile);
      close();
      showToast(
        nickname
          ? `Nama panggilan diperbarui menjadi “${nickname}”.`
          : "Nama panggilan dikosongkan. Sapaan memakai nama depan.",
        "success"
      );
    } catch (error) {
      console.error("[ChassisLearnAr] Gagal menyimpan nama panggilan:", error);
      showToast(
        error?.name === "TimeoutError"
          ? "Penyimpanan terlalu lama. Periksa koneksi internet lalu coba lagi."
          : "Gagal menyimpan nama panggilan. Periksa koneksi internet lalu coba lagi.",
        "error",
        6000
      );
    } finally {
      setButtonLoading(saveButton, false);
    }
  });
}

function persistDemoProfile(profile) {
  try {
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));

    const raw = localStorage.getItem(DEMO_ACCOUNT_KEY);
    if (!raw) return;

    const account = JSON.parse(raw);
    if (
      account &&
      String(account.email || "").toLowerCase() ===
        String(profile.email || "").toLowerCase()
    ) {
      localStorage.setItem(
        DEMO_ACCOUNT_KEY,
        JSON.stringify({ ...account, nama_panggilan: profile.nama_panggilan })
      );
    }
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal menyimpan profil demo:", error);
  }
}

function bindLogout() {
  qsa("#logout-btn, #sidebar-logout").forEach((button) => {
    button.addEventListener("click", async () => {
      button.disabled = true;
      await signOut();
    });
  });
}

function bindSearch() {
  const search = qs("#global-search");
  if (!search) return;

  search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();

    const keyword = search.value.trim();
    if (!keyword) return;

    showToast(
      `Pencarian "${keyword}" akan aktif setelah halaman materi dibuat.`,
      "info"
    );
  });

  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      search.focus();
      search.select();
    }
  });
}

function showWelcome(authSession) {
  const params = new URLSearchParams(location.search);

  if (params.has("welcome") && !authSession.demo) {
    showToast(
      `Email berhasil diverifikasi. Selamat datang, ${firstName(
        authSession.profile.nama_lengkap
      )}!`,
      "success",
      5000
    );
    return;
  }

  if (authSession.demo && !sessionStorage.getItem("cla_demo_notice")) {
    sessionStorage.setItem("cla_demo_notice", "1");
    showToast(
      "Mode demo aktif — data yang tampil adalah contoh. Isi config.js untuk terhubung ke Supabase.",
      "info",
      5500
    );
  }
}

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

function getHeroName(profile) {
  const nickname = String(profile?.nama_panggilan || "").trim();
  return nickname || firstName(profile?.nama_lengkap || "");
}

function getKelasName(profile) {
  return (
    profile.kelas_nama ||
    (typeof profile.kelas === "string" ? profile.kelas : profile.kelas?.nama) ||
    "Kelas belum diatur"
  );
}

function renderHeroIdentity(profile) {
  setText("#hero-name", getHeroName(profile));
  setText("#hero-fullname", profile.nama_lengkap || "Siswa");
}

function setText(selector, value) {
  const element = qs(selector);
  if (element) element.textContent = value ?? "";
}
