/* ==========================================================================
   ChassisLearnAr — Chassis Garage controller
   M1: shell, menu, garasi, pratinjau lintasan, HUD, jeda, dan hasil.
   ========================================================================== */

import { requireAuth } from "../auth-guard.js";
import { supabase, isSupabaseConfigured } from "../supabase-client.js";
import {
  qs,
  qsa,
  initLucide,
  showToast,
  withTimeout,
  formatNumber,
  firstName,
  escapeHtml,
} from "../ui.js";
import { createScene } from "./scene.js";
import { createInput } from "./input.js";
import { createRunState, RUN_STATUS } from "./run-state.js";
import { GAME_CONFIG } from "./config.js";

const PREVIEW_BEST_KEY = "cla_game_preview_best";
const DEMO_GAME_KEY = "cla_demo_game_progress";
const ENTRY_FEE = 50;
const PROGRESS_TIMEOUT_MS = 5000;

const COMPONENTS = {
  suspensi: {
    name: "Suspensi",
    icon: "waves",
    tone: "teal",
    description:
      "Sistem suspensi meredam getaran dan menjaga roda tetap menapak saat melewati gundukan.",
    effects: [
      "Mengurangi pantulan kendaraan di lintasan bergelombang.",
      "Menjaga kestabilan saat mendarat dari tanjakan.",
    ],
    question: {
      text: "Komponen yang berfungsi meredam getaran dari jalan sebelum diteruskan ke rangka adalah...",
      options: [
        "Shock absorber",
        "Busi",
        "Radiator",
        "Alternator",
      ],
      correct: 0,
      explanation:
        "Shock absorber bekerja bersama per suspensi untuk menyerap dan meredam getaran agar rangka tidak menerima guncangan langsung.",
    },
  },
  rem: {
    name: "Rem",
    icon: "disc-3",
    tone: "rose",
    description:
      "Sistem rem memperlambat dan menghentikan kendaraan dengan mengubah energi gerak menjadi panas pada komponen pengereman.",
    effects: [
      "Pengereman lebih kuat saat menuruni lintasan.",
      "Kontrol kecepatan lebih baik sebelum tikungan atau gundukan.",
    ],
    question: {
      text: "Fungsi utama sistem rem pada kendaraan adalah...",
      options: [
        "Mengurangi kecepatan dan menghentikan kendaraan",
        "Menambah tenaga putar mesin",
        "Mendinginkan oli transmisi",
        "Mengatur besar arus listrik",
      ],
      correct: 0,
      explanation:
        "Rem mengurangi kecepatan hingga berhenti dengan memanfaatkan gesekan atau gaya elektromagnetik, tergantung jenis remnya.",
    },
  },
  kemudi: {
    name: "Kemudi",
    icon: "steering-wheel",
    tone: "blue",
    description:
      "Sistem kemudi meneruskan putaran roda kemudi ke roda depan dan menjaga arah kendaraan tetap sesuai keinginan pengemudi.",
    effects: [
      "Rotasi kendaraan di udara lebih mudah dikendalikan.",
      "Pendaratan lebih stabil dan tidak mudah berputar berlebihan.",
    ],
    question: {
      text: "Komponen yang meneruskan putaran roda kemudi menuju roda depan adalah...",
      options: [
        "Batang kemudi (steering column)",
        "Poros propeller",
        "Knalpot",
        "Alternator",
      ],
      correct: 0,
      explanation:
        "Batang kemudi meneruskan putaran dari roda kemudi ke mekanisme kemudi, lalu ke roda depan melalui linkage atau rak kemudi.",
    },
  },
  roda: {
    name: "Roda",
    icon: "circle-dot",
    tone: "amber",
    description:
      "Roda dan ban menjadi satu-satunya titik kontak kendaraan dengan jalan. Cengkeraman dan tekanan angin memengaruhi traksi serta konsumsi bahan bakar.",
    effects: [
      "Cengkeraman lebih baik saat menanjak dan melewati tanah lepas.",
      "Mengurangi selip sehingga bahan bakar lebih hemat.",
    ],
    question: {
      text: "Tekanan angin ban yang terlalu rendah dapat menyebabkan...",
      options: [
        "Ban cepat aus dan konsumsi bahan bakar meningkat",
        "Kendaraan otomatis lebih ringan",
        "Rem bekerja lebih dingin",
        "Mesin menghasilkan tenaga lebih besar",
      ],
      correct: 0,
      explanation:
        "Ban kurang angin memperbesar hambatan gelinding, membuat ban cepat aus dan mesin bekerja lebih keras sehingga bahan bakar lebih boros.",
    },
  },
};

const QUIZ_IDS = {
  suspensi: "10000000-0000-0000-0000-000000000001",
  rem: "10000000-0000-0000-0000-000000000002",
  kemudi: "10000000-0000-0000-0000-000000000003",
  roda: "10000000-0000-0000-0000-000000000004",
};

const PART_KEYS = {
  suspensi: "upgrade_suspensi",
  rem: "upgrade_rem",
  kemudi: "upgrade_kemudi",
  roda: "upgrade_roda",
};

let session = null;
let profile = null;
let levels = { suspensi: 0, rem: 0, kemudi: 0, roda: 0 };
let bestDistance = 0;
let scene = null;
let input = null;
let currentScreen = "boot";
let lastHudUpdate = 0;
let componentDialog = null;
let hudEventTimer = null;
let runState = createRunState(0);
let activeRunIdempotencyKey = null;
let activeRunStartedAt = null;
window.__CLA_RUN_STATE__ = runState;

window.__CLA_GAME_BOOTED__ = true;

const bootSafetyTimer = window.setTimeout(() => {
  if (document.getElementById("screen-boot")?.hidden === false) {
    showBootError({ name: "BootTimeoutError" });
  }
}, 12000);

try {
  initLucide();
  setText("#game-boot-detail", "Memeriksa sesi login...");
  session = await requireAuth({
    redirectOnInvalid: false,
    allowDemoFallback: true,
  });

  if (session) {
    await initGame(session);
  } else {
    showBootError({ name: "AuthRequiredError" });
  }
} catch (error) {
  console.error("[ChassisLearnAr] Gagal memuat game:", error);
  showBootError(error);
}

/* --------------------------------------------------------------------------
   Init
   -------------------------------------------------------------------------- */

async function initGame(authSession) {
  setText("#game-boot-detail", "Memuat profil dan komponen chassis...");
  session = authSession;
  profile = session.profile || {};

  setText("#game-coins", formatNumber(Number(profile.koin) || 0));
  setText("#menu-coins", formatNumber(Number(profile.koin) || 0));
  setText("#menu-entry-fee", formatNumber(ENTRY_FEE));
  setText(
    "#menu-name",
    profile.nama_panggilan || firstName(profile.nama_lengkap || "Siswa")
  );

  const demoBadge = qs("#game-demo-badge");
  if (demoBadge) demoBadge.hidden = !session.demo;

  setText("#game-boot-detail", "Memuat progres garasi...");
  levels = await loadGameProgress(authSession);
  bestDistance = readPreviewBest();
  runState = createRunState(bestDistance);
  window.__CLA_RUN_STATE__ = runState;
  renderLevels();
  await loadGameAchievements(authSession);

  componentDialog = qs("#component-dialog");
  bindDialog();

  setText("#game-boot-detail", "Menyiapkan lintasan dan kontrol...");
  const canvas = qs("#game-canvas");
  if (!canvas) throw new Error("Canvas game tidak ditemukan.");

  scene = createScene(canvas, {
    onEnd: handleRunEnd,
    onTick: handleTick,
  });
  scene.setLevels(levels);
  scene.setBest(bestDistance);
  scene.showGarage();

  input = createInput({ onPause: togglePause });
  scene.setInput(input);

  bindMenu();
  bindGarage();
  bindPause();
  bindResult();
  bindKeyboardAndVisibility();

  renderBest();
  showScreen("menu");
  window.clearTimeout(bootSafetyTimer);

  window.addEventListener("pagehide", () => {
    input?.destroy();
    scene?.destroy();
  }, { once: true });
  initLucide();
}

/* --------------------------------------------------------------------------
   Data
   -------------------------------------------------------------------------- */

async function loadGameProgress(authSession) {
  const demoLevels = readDemoLevels();
  if (authSession.demo || !isSupabaseConfigured || !supabase) {
    return demoLevels;
  }

  try {
    const { data, error } = await withTimeout(
      supabase
        .from("game_progress")
        .select(
          "upgrade_rem, upgrade_suspensi, upgrade_kemudi, upgrade_roda"
        )
        .eq("user_id", profile.id)
        .maybeSingle(),
      PROGRESS_TIMEOUT_MS,
      "Pemuatan progres game"
    );

    if (error) throw error;
    return normalizeLevels(data || {});
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memuat progres game:", error);
    showToast(
      "Progres garasi belum bisa dimuat. Sementara memakai level awal.",
      "info"
    );
    return demoLevels;
  }
}

async function loadGameAchievements(authSession) {
  const container = qs("#game-menu-achievements");
  const list = qs("#game-achievement-list");
  if (!container || !list) return;

  if (authSession.demo || !isSupabaseConfigured || !supabase) {
    container.hidden = true;
    return;
  }

  try {
    const [catalogRes, unlockedRes] = await Promise.all([
      supabase
        .from("game_achievements")
        .select("code, title, description, icon, reward_coins, reward_xp")
        .order("target_distance", { ascending: true, nullsFirst: false })
        .limit(6),
      supabase
        .from("game_student_achievements")
        .select("achievement_code, unlocked_at")
        .eq("user_id", profile.id)
        .order("unlocked_at", { ascending: false })
        .limit(3),
    ]);

    if (catalogRes.error) throw catalogRes.error;
    if (unlockedRes.error) throw unlockedRes.error;

    const catalog = catalogRes.data || [];
    const unlocked = unlockedRes.data || [];
    const unlockedCodes = new Set(unlocked.map((item) => item.achievement_code));

    const entries = catalog.filter((item) => unlockedCodes.has(item.code)).slice(0, 3);
    if (!entries.length) {
      container.hidden = true;
      return;
    }

    list.innerHTML = entries
      .map(
        (item) => `
          <div class="game-menu-achievement">
            <strong>${escapeHtml(item.title)}</strong>
            <span>+${formatNumber(item.reward_coins)} koin</span>
          </div>`
      )
      .join("");
    container.hidden = false;
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memuat pencapaian game:", error);
    container.hidden = true;
  }
}

async function loadComponentQuestion(part) {
  if (session?.demo || !isSupabaseConfigured || !supabase) {
    return {
      quizId: QUIZ_IDS[part],
      questionId: null,
      text: COMPONENTS[part].question.text,
      options: COMPONENTS[part].question.options,
      explanation: COMPONENTS[part].question.explanation,
      correctIndex: COMPONENTS[part].question.correct,
      demo: true,
    };
  }

  try {
    const quizId = QUIZ_IDS[part];
    const { data, error } = await withTimeout(
      supabase
        .from("soal_siswa")
        .select("id, kuis_id, pertanyaan, opsi, pembahasan, poin, urutan")
        .eq("kuis_id", quizId)
        .order("urutan", { ascending: true })
        .limit(1)
        .maybeSingle(),
      PROGRESS_TIMEOUT_MS,
      "Pemuatan kuis upgrade"
    );

    if (error) throw error;
    if (!data) throw new Error("Soal upgrade belum tersedia.");

    const options = Array.isArray(data.opsi)
      ? data.opsi
      : typeof data.opsi === "string"
        ? JSON.parse(data.opsi)
        : [];

    return {
      quizId,
      questionId: data.id,
      text: data.pertanyaan,
      options,
      explanation: data.pembahasan || "Jawaban telah divalidasi.",
      demo: false,
    };
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memuat soal komponen:", error);
    showToast("Soal upgrade belum bisa dimuat. Menggunakan contoh kuis sementara.", "info");
    return {
      quizId: QUIZ_IDS[part],
      questionId: null,
      text: COMPONENTS[part].question.text,
      options: COMPONENTS[part].question.options,
      explanation: COMPONENTS[part].question.explanation,
      correctIndex: COMPONENTS[part].question.correct,
      demo: true,
    };
  }
}

function normalizeLevels(row = {}) {
  return {
    suspensi: clampLevel(row.upgrade_suspensi),
    rem: clampLevel(row.upgrade_rem),
    kemudi: clampLevel(row.upgrade_kemudi),
    roda: clampLevel(row.upgrade_roda),
  };
}

function clampLevel(value) {
  return Math.min(5, Math.max(0, Math.floor(Number(value) || 0)));
}

function saveDemoLevels() {
  try {
    localStorage.setItem(DEMO_GAME_KEY, JSON.stringify(levels));
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal menyimpan progres demo:", error);
  }
}

function readDemoLevels() {
  try {
    const raw = localStorage.getItem(DEMO_GAME_KEY);
    if (!raw) return { suspensi: 0, rem: 0, kemudi: 0, roda: 0 };
    return normalizeLevels(JSON.parse(raw));
  } catch {
    return { suspensi: 0, rem: 0, kemudi: 0, roda: 0 };
  }
}

function previewBestKey() {
  return `${PREVIEW_BEST_KEY}:${profile?.id || "guest"}`;
}

function readPreviewBest() {
  try {
    const value = Number(localStorage.getItem(previewBestKey()));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

function savePreviewBest(value) {
  try {
    const distance = Math.max(0, Math.floor(Number(value) || 0));
    if (distance > bestDistance) {
      bestDistance = distance;
      localStorage.setItem(previewBestKey(), String(distance));
    }
  } catch {
    // localStorage bisa diblokir di mode privat; rekor tetap tampil di sesi ini.
    bestDistance = Math.max(bestDistance, Math.floor(Number(value) || 0));
  }
}

/* --------------------------------------------------------------------------
   Rendering data
   -------------------------------------------------------------------------- */

function renderLevels() {
  const total = Object.values(levels).reduce((sum, level) => sum + level, 0);

  qsa(".garage-card").forEach((card) => {
    const part = card.dataset.part;
    const level = levels[part] || 0;
    const levelLabel = card.querySelector("[data-level]");
    const pips = card.querySelector("[data-pips]");
    const button = card.querySelector("[data-upgrade]");
    const title = COMPONENTS[part]?.name || part;

    if (levelLabel) levelLabel.textContent = String(level);
    if (pips) {
      pips.innerHTML = Array.from(
        { length: 5 },
        (_, index) => `<span class="garage-pip${index < level ? " is-filled" : ""}"></span>`
      ).join("");
      pips.setAttribute("aria-label", `Level ${title} ${level} dari 5`);
    }

    if (button) {
      if (level >= 5) {
        button.textContent = "Maksimal";
        button.disabled = true;
      } else {
        button.textContent = "Coba kuis";
        button.disabled = false;
      }
    }
  });

  setText("#menu-upgrades", `${total}/20`);
  setText("#garage-total", `${total}/20`);
}

function renderBest() {
  setText("#menu-best", `${formatNumber(bestDistance)} m`);
  setText("#hud-best", `${formatNumber(bestDistance)} m`);
}

function setText(selector, value) {
  const element = qs(selector);
  if (element) element.textContent = value;
}

/* --------------------------------------------------------------------------
   Screen state
   -------------------------------------------------------------------------- */

function showScreen(name) {
  const screens = {
    boot: qs("#screen-boot"),
    menu: qs("#screen-menu"),
    garage: qs("#screen-garage"),
    pause: qs("#screen-pause"),
    result: qs("#screen-result"),
    error: qs("#screen-error"),
  };

  Object.entries(screens).forEach(([key, element]) => {
    if (element) element.hidden = key !== name;
  });

  const hud = qs("#game-hud");
  if (hud) hud.hidden = !["playing", "pause"].includes(name);

  const app = qs("#game-app");
  if (app) app.dataset.screen = name;

  if (componentDialog?.open) componentDialog.close();

  if (name === "menu" || name === "garage") {
    scene?.showGarage();
    scene?.setBest(bestDistance);
    renderBest();
  }

  if (name === "garage") renderLevels();

  currentScreen = name;
  initLucide();
}

/* --------------------------------------------------------------------------
   Menu & garasi
   -------------------------------------------------------------------------- */

function bindMenu() {
  qs("#game-start")?.addEventListener("click", startRun);
  qs("#game-open-garage")?.addEventListener("click", () => {
    runState.reset();
    renderLevels();
    showScreen("garage");
  });
  qs("#garage-back")?.addEventListener("click", () => {
    runState.reset();
    showScreen("menu");
  });
}

function bindGarage() {
  const grid = qs("#garage-grid");
  if (!grid) return;

  grid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-upgrade]");
    if (!button) return;
    openComponentDialog(button.dataset.upgrade);
  });
}

function startRun() {
  if (!scene) return;
  if (runState.status === RUN_STATUS.SUBMITTED || runState.status === RUN_STATUS.FAILED) {
    runState.reset();
  }
  runState.setBest(bestDistance);
  if (!runState.start()) return;
  activeRunStartedAt = new Date().toISOString();
  activeRunIdempotencyKey =
    typeof crypto?.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  input?.reset();
  scene.setBest(bestDistance);
  scene.startRun({ best: bestDistance });
  showScreen("playing");
  updateHud({ distance: 0, fuel: 100, bestDistance });
  initLucide();
}

/* --------------------------------------------------------------------------
   HUD & hasil
   -------------------------------------------------------------------------- */

function handleTick(data) {
  if (data.checkpoint) {
    showHudEvent(`Checkpoint ${formatNumber(data.checkpoint)} m`);
  }
  if (data.fuelPickup) {
    showHudEvent(`Bensin +${GAME_CONFIG.fuelPickupAmount}%`);
  }

  const now = performance.now();
  if (now - lastHudUpdate < 90) return;
  lastHudUpdate = now;
  updateHud(data);
}

function showHudEvent(message) {
  const event = qs("#hud-event");
  if (!event) return;

  event.textContent = message;
  event.hidden = false;
  if (hudEventTimer) window.clearTimeout(hudEventTimer);
  hudEventTimer = window.setTimeout(() => {
    event.hidden = true;
  }, 1800);
}

function updateHud(data) {
  const distance = Math.max(0, Math.floor(data.distance || 0));
  const fuel = Math.max(0, Math.min(100, Math.round(data.fuel ?? 100)));
  runState.update({ distance, fuel });
  const currentBest = Math.max(bestDistance, distance);

  setText("#hud-distance", `${formatNumber(distance)} m`);
  setText("#hud-fuel-value", `${fuel}%`);
  setText("#hud-best", `${formatNumber(currentBest)} m`);

  const fill = qs("#hud-fuel-fill");
  if (fill) fill.style.width = `${fuel}%`;

  const fuelTrack = qs(".hud-fuel");
  if (fuelTrack) fuelTrack.classList.toggle("is-low", fuel <= 25);

  const progress = qs(".hud-fuel__track");
  if (progress) progress.setAttribute("aria-valuenow", String(fuel));
}

async function handleRunEnd(result) {
  const distance = Math.max(0, Math.floor(result.distance || 0));
  const fuel = Math.max(0, Math.min(100, Math.floor(result.fuel ?? 0)));
  runState.end(result.reason || "manual", distance, fuel);
  const previousBest = bestDistance;
  savePreviewBest(distance);
  scene?.setBest(bestDistance);
  renderBest();

  const isRecord = distance > previousBest;
  const reason = result.reason;

  const titles = {
    fuel: "Bensin habis",
    flip: "Kendaraan terbalik",
    manual: "Uji selesai",
  };
  const icons = {
    fuel: "fuel",
    flip: "rotate-ccw",
    manual: "flag",
  };

  setText("#result-title", titles[reason] || titles.manual);
  setText(
    "#result-subtitle",
    isRecord
      ? "Rekor baru! Jarakmu lebih jauh dari sebelumnya."
      : reason === "flip"
        ? "Kendaraan berhenti dalam posisi terbalik. Jaga pendaratan di lintasan berikutnya."
        : "Catat jarakmu, lalu coba lagi untuk menembus rekor."
  );
  setText("#result-distance", `${formatNumber(distance)} m`);
  setText("#result-best", `${formatNumber(bestDistance)} m`);
  setText("#result-coins", "Memproses...");
  runState.setReward(0, 0);

  const icon = qs("#result-icon");
  if (icon) {
    icon.innerHTML = `<i data-lucide="${icons[reason] || icons.manual}"></i>`;
  }

  showScreen("result");

  if (!session?.demo) {
    await submitRunReward({ distance, fuel, reason });
  } else {
    setText("#result-coins", "0");
  }
}

async function refreshGameAchievements() {
  if (!isSupabaseConfigured || !supabase) return null;

  try {
    const { data, error } = await withTimeout(
      supabase.rpc("refresh_game_achievements"),
      PROGRESS_TIMEOUT_MS,
      "Pembaruan pencapaian"
    );

    if (error) throw error;
    await loadGameAchievements(session);
    return Array.isArray(data) ? data[0] : data;
  } catch (error) {
    console.warn("[ChassisLearnAr] Pencapaian belum bisa diperbarui:", error);
    return null;
  }
}

async function submitRunReward({ distance, fuel, reason }) {
  if (!isSupabaseConfigured || !supabase) {
    setText("#result-coins", "0");
    return;
  }

  const startedAt = activeRunStartedAt;
  const durationSeconds = startedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
    : 0;

  try {
    const { data, error } = await withTimeout(
      supabase.rpc("submit_game_run", {
        p_distance: distance,
        p_fuel_remaining: fuel,
        p_finish_reason: reason,
        p_duration_seconds: durationSeconds,
        p_started_at: startedAt,
        p_idempotency_key: activeRunIdempotencyKey,
      }),
      PROGRESS_TIMEOUT_MS,
      "Penyimpanan hasil lintasan"
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;
    if (!result) throw new Error("Respons hasil lintasan tidak diterima.");

    const coins = Number(result.coins_earned) || 0;
    const xp = Number(result.xp_earned) || 0;
    runState.setReward(coins, xp);
    setText("#result-coins", formatNumber(coins));

    profile = {
      ...profile,
      koin: Number(profile.koin || 0) + (result.duplicate ? 0 : coins),
      xp: Number(profile.xp || 0) + (result.duplicate ? 0 : xp),
    };
    setText("#game-coins", formatNumber(profile.koin));
    setText("#menu-coins", formatNumber(profile.koin));

    if (!runState.submitted()) {
      // Jika state sudah berubah oleh navigasi, submit tetap tidak mengubah UI run lain.
    }
    await refreshGameAchievements();

    showToast(
      result.duplicate
        ? "Hasil lintasan ini sudah tersimpan sebelumnya."
        : `Lintasan tersimpan: +${formatNumber(coins)} koin dan +${formatNumber(xp)} XP.`,
      "success",
      5000
    );
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal menyimpan hasil lintasan:", error);
    runState.failed();
    setText("#result-coins", "Belum tersimpan");
    showToast(
      "Hasil lintasan belum berhasil disimpan. Coba muat ulang atau cek koneksi.",
      "error",
      6000
    );
  }
}

function bindResult() {
  qs("#result-retry")?.addEventListener("click", () => {
    runState.reset();
    startRun();
  });
  qs("#result-garage")?.addEventListener("click", () => {
    renderLevels();
    showScreen("garage");
  });
  qs("#result-menu")?.addEventListener("click", () => {
    activeRunIdempotencyKey = null;
    activeRunStartedAt = null;
    runState.reset();
    showScreen("menu");
  });
}

/* --------------------------------------------------------------------------
   Pause
   -------------------------------------------------------------------------- */

function bindPause() {
  qs("#game-pause")?.addEventListener("click", togglePause);
  qs("#pause-resume")?.addEventListener("click", resumeRun);
  qs("#pause-end")?.addEventListener("click", () => {
    scene?.endRun();
  });
  qs("#pause-menu")?.addEventListener("click", () => {
    runState.reset();
    scene?.stop({ toGarage: true });
    input?.reset();
    showScreen("menu");
  });
}

function togglePause() {
  if (currentScreen === "playing") {
    runState.pause();
    scene?.pause();
    input?.reset();
    showScreen("pause");
    return;
  }

  if (currentScreen === "pause") {
    resumeRun();
  }
}

function resumeRun() {
  if (!runState.resume()) return;
  scene?.resume();
  showScreen("playing");
}

function bindKeyboardAndVisibility() {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && currentScreen === "playing") {
      runState.pause();
      input?.reset();
      scene?.pause();
      showScreen("pause");
    }
  });
}

/* --------------------------------------------------------------------------
   Dialog komponen & contoh kuis
   -------------------------------------------------------------------------- */

function bindDialog() {
  if (!componentDialog) return;

  componentDialog.addEventListener("click", (event) => {
    if (event.target === componentDialog) componentDialog.close();
  });
}

async function openComponentDialog(part) {
  const component = COMPONENTS[part];
  if (!component || !componentDialog) return;

  const level = levels[part] || 0;
  const content = qs("#component-dialog-content");
  if (!content) return;

  content.innerHTML = `
    <div class="component-head">
      <span class="garage-icon garage-icon--${component.tone}">
        <i data-lucide="${component.icon}"></i>
      </span>
      <div class="component-head__text">
        <span class="game-eyebrow">Komponen chassis</span>
        <h2>${escapeHtml(component.name)}</h2>
      </div>
      <button type="button" class="component-close" data-close aria-label="Tutup">
        <i data-lucide="x"></i>
      </button>
    </div>

    <p class="game-panel__lead">${escapeHtml(component.description)}</p>

    <div class="component-level">
      <span>Level komponen</span>
      <div class="garage-pips" aria-label="Level ${level} dari 5">
        ${Array.from(
          { length: 5 },
          (_, index) =>
            `<span class="garage-pip${index < level ? " is-filled" : ""}"></span>`
        ).join("")}
      </div>
      <strong>${level}/5</strong>
    </div>

    <ul class="component-effects">
      ${component.effects
        .map(
          (effect) =>
            `<li><i data-lucide="check"></i><span>${escapeHtml(effect)}</span></li>`
        )
        .join("")}
      <li><i data-lucide="fuel"></i><span>+1% efisiensi BBM untuk setiap level.</span></li>
    </ul>

    <div class="quiz-preview" data-component-quiz>
      <div class="quiz-preview__head">
        <span>Kuis upgrade komponen</span>
        <small>Tanpa biaya koin</small>
      </div>
      <p class="quiz-question">Memuat soal...</p>
      <div class="quiz-options" data-quiz-options></div>
      <div data-quiz-feedback></div>
    </div>
  `;

  content.querySelector("[data-close]")?.addEventListener("click", () => {
    componentDialog.close();
  });

  componentDialog.showModal();

  const question = await loadComponentQuestion(part);
  renderComponentQuestion(content, part, component, question);
  initLucide();
  initLucide();
}

function renderComponentQuestion(root, part, component, question) {
  const quiz = root.querySelector("[data-component-quiz]");
  if (!quiz) return;

  const questionElement = quiz.querySelector(".quiz-question");
  const optionsElement = quiz.querySelector("[data-quiz-options]");
  const feedback = quiz.querySelector("[data-quiz-feedback]");
  if (!questionElement || !optionsElement || !feedback) return;

  questionElement.textContent = question.text;
  optionsElement.innerHTML = question.options
    .map(
      (option, index) => `
        <button type="button" class="quiz-option" data-option="${index}">
          <span class="quiz-option__key">${String.fromCharCode(65 + index)}</span>
          <span>${escapeHtml(String(option))}</span>
        </button>`
    )
    .join("");

  optionsElement.querySelectorAll("[data-option]").forEach((button) => {
    button.addEventListener("click", () => {
      submitComponentAnswer(root, part, component, question, Number(button.dataset.option));
    });
  });
}

async function submitComponentAnswer(root, part, component, question, selectedIndex) {
  const options = Array.from(root.querySelectorAll("[data-option]"));
  const feedback = root.querySelector("[data-quiz-feedback]");
  if (!feedback) return;

  options.forEach((option) => {
    option.disabled = true;
  });

  if (question.demo) {
    const isCorrect = selectedIndex === question.correctIndex;
    answerPreviewQuiz(root, component, selectedIndex);

    if (isCorrect && levels[part] < 5) {
      levels[part] += 1;
      saveDemoLevels();
      renderLevels();
      scene?.setLevels(levels);

      const levelText = root.querySelector(".component-level strong");
      if (levelText) levelText.textContent = `${levels[part]}/5`;

      const feedback = root.querySelector("[data-quiz-feedback]");
      if (feedback) {
        const current = feedback.querySelector(".quiz-feedback");
        if (current) {
          current.textContent = `Jawaban benar. Level ${component.name} berhasil naik menjadi ${levels[part]}/5 pada mode demo. ${question.explanation}`;
        }
      }
    }
    return;
  }

  if (!question.questionId) {
    feedback.innerHTML = `
      <div class="quiz-feedback is-wrong">
        Soal upgrade tidak tersedia. Pilih komponen lain atau coba muat kembali.
      </div>`;
    return;
  }

  const selectedAnswer = String(question.options[selectedIndex] ?? "");
  feedback.innerHTML = `<div class="quiz-feedback">Memvalidasi jawaban...</div>`;

  try {
    const { data, error } = await withTimeout(
      supabase.rpc("submit_component_quiz", {
        p_component: part,
        p_quiz_id: question.quizId,
        p_question_id: question.questionId,
        p_answer: selectedAnswer,
      }),
      PROGRESS_TIMEOUT_MS,
      "Penyimpanan upgrade"
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;
    if (!result) throw new Error("Respons upgrade tidak diterima.");

    const isCorrect = Boolean(result.answer_correct);
    options.forEach((option, index) => {
      if (index === selectedIndex && isCorrect) option.classList.add("is-correct");
      if (index === selectedIndex && !isCorrect) option.classList.add("is-wrong");
    });

    feedback.innerHTML = `
      <div class="quiz-feedback ${isCorrect ? "is-correct" : "is-wrong"}">
        ${isCorrect
          ? `Jawaban benar. Level ${escapeHtml(component.name)} meningkat menjadi ${Number(result.level) || 0}/5.`
          : `Belum tepat. ${escapeHtml(question.explanation)}`}
      </div>`;

    if (isCorrect && result.upgraded) {
      levels[part] = Number(result.level) || levels[part] || 0;
      renderLevels();
      scene?.setLevels(levels);
      await refreshGameAchievements();
    }

    if (!isCorrect) {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.className = "btn btn-soft btn-sm";
      retry.style.marginTop = "0.5rem";
      retry.textContent = "Coba lagi";
      retry.addEventListener("click", () => {
        options.forEach((option) => {
          option.disabled = false;
          option.classList.remove("is-correct", "is-wrong");
        });
        feedback.innerHTML = "";
      });
      feedback.append(retry);
    }
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal menyimpan upgrade:", error);
    feedback.innerHTML = `
      <div class="quiz-feedback is-wrong">
        Upgrade belum bisa disimpan. Periksa koneksi lalu coba lagi.
      </div>`;

    options.forEach((option) => {
      option.disabled = false;
      option.classList.remove("is-correct", "is-wrong");
    });
  }
}

function answerPreviewQuiz(root, component, selectedIndex) {
  const options = Array.from(root.querySelectorAll("[data-option]"));
  const feedback = root.querySelector("[data-quiz-feedback]");
  if (!options.length || !feedback) return;

  const correct = component.question.correct;
  const isCorrect = selectedIndex === correct;

  options.forEach((option, index) => {
    option.disabled = true;
    if (index === correct) option.classList.add("is-correct");
    if (index === selectedIndex && !isCorrect) option.classList.add("is-wrong");
  });

  feedback.innerHTML = `
    <div class="quiz-feedback ${isCorrect ? "is-correct" : "is-wrong"}">
      ${isCorrect ? "Jawaban benar. " : "Belum tepat. "}
      ${escapeHtml(component.question.explanation)}
    </div>
  `;

  if (!isCorrect) {
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-soft btn-sm";
    retry.style.marginTop = "0.5rem";
    retry.textContent = "Coba lagi";
    retry.addEventListener("click", () => {
      options.forEach((option) => {
        option.disabled = false;
        option.classList.remove("is-correct", "is-wrong");
      });
      feedback.innerHTML = "";
    });
    feedback.append(retry);
  }
}

/* --------------------------------------------------------------------------
   Error
   -------------------------------------------------------------------------- */

function showBootError(error) {
  const message =
    error?.name === "TimeoutError"
      ? "Pemuatan sesi terlalu lama. Periksa koneksi internet, lalu muat ulang halaman."
      : error?.name === "BootTimeoutError"
        ? "Pemuatan game melebihi batas waktu. Muat ulang halaman atau kembali ke dashboard."
        : error?.name === "AuthRequiredError"
        ? "Sesi login tidak ditemukan atau sudah berakhir. Masuk kembali sebelum membuka game."
        : "Periksa koneksi internet atau coba masuk kembali dari dashboard.";

  setText("#game-error-message", message);
  showScreen("error");

  qs("#game-error-retry")?.addEventListener("click", () => location.reload(), {
    once: true,
  });
}
