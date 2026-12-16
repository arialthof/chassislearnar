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
const DEMO_COINS_KEY = "cla_demo_game_coins";
const ENTRY_FEE = GAME_CONFIG.entryFee;
const STARTER_COINS = GAME_CONFIG.starterCoins;
const NEW_BEST_BONUS = GAME_CONFIG.newBestBonus;
const COIN_QUIZ_ID = "10000000-0000-0000-0000-000000000010";
const COIN_QUIZ_REWARD = GAME_CONFIG.coinQuizReward;
const PROGRESS_TIMEOUT_MS = 5000;
const QUIZ_AUTO_ADVANCE_MS = 1500;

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

/* Bank soal mode demo. Mode Supabase memakai tabel soal lewat view soal_siswa. */
const DEMO_EXTRA_QUESTIONS = {
  suspensi: [
    {
      text: "Komponen suspensi yang berbentuk pegas ulir dan menahan beban kendaraan adalah...",
      options: ["Coil spring", "Stabilizer bar", "Ball joint", "Tie rod"],
      correct: 0,
      explanation:
        "Coil spring adalah pegas ulir yang menahan beban kendaraan dan bekerja bersama shock absorber meredam getaran.",
    },
  ],
  rem: [
    {
      text: "Komponen rem cakram yang menjepit piringan saat pengereman adalah...",
      options: ["Kaliper", "Master silinder", "Booster", "Tromol"],
      correct: 0,
      explanation:
        "Kaliper menekan kampas rem ke piringan cakram sehingga kendaraan melambat.",
    },
  ],
  kemudi: [
    {
      text: "Tipe kemudi yang menggunakan batang rak bergerigi adalah...",
      options: [
        "Rack and pinion",
        "Recirculating ball",
        "Worm and roller",
        "Cam and lever",
      ],
      correct: 0,
      explanation:
        "Rack and pinion mengubah putaran pinion menjadi gerakan lurus pada rak untuk membelokkan roda depan.",
    },
  ],
  roda: [
    {
      text: "Pola tapak ban yang dalam berfungsi untuk...",
      options: [
        "Meningkatkan cengkeraman dan membuang air",
        "Mengurangi berat kendaraan",
        "Menambah tenaga mesin",
        "Mendinginkan radiator",
      ],
      correct: 0,
      explanation:
        "Pola tapak membantu ban mencengkeram permukaan dan mengalirkan air agar tidak mudah selip.",
    },
  ],
};

const DEMO_COIN_QUESTIONS = [
  {
    id: "demo-coin-1",
    text: "Sistem yang meneruskan tenaga mesin ke roda penggerak adalah...",
    options: [
      "Sistem pemindah tenaga",
      "Sistem rem",
      "Sistem kemudi",
      "Sistem suspensi",
    ],
    correct: 0,
    explanation:
      "Sistem pemindah tenaga menyalurkan tenaga dari mesin melalui kopling, transmisi, dan poros ke roda penggerak.",
  },
  {
    id: "demo-coin-2",
    text: "Komponen yang menghubungkan mesin dengan transmisi pada kendaraan manual adalah...",
    options: ["Kopling", "Radiator", "Alternator", "Karburator"],
    correct: 0,
    explanation:
      "Kopling memutus dan menyambung aliran tenaga dari mesin ke transmisi saat kendaraan mulai bergerak atau berpindah gigi.",
  },
  {
    id: "demo-coin-3",
    text: "Fungsi differential pada kendaraan adalah...",
    options: [
      "Memungkinkan roda penggerak berputar dengan kecepatan berbeda saat menikung",
      "Mengerem kendaraan",
      "Mendinginkan oli mesin",
      "Mengatur lampu depan",
    ],
    correct: 0,
    explanation:
      "Differential menyesuaikan putaran roda kiri dan kanan agar kendaraan dapat menikung tanpa roda tergelincir.",
  },
];

let session = null;
let profile = null;
let levels = { suspensi: 0, rem: 0, kemudi: 0, roda: 0 };
let bestDistance = 0;
let scene = null;
let input = null;
let currentScreen = "boot";
let lastHudUpdate = 0;
let componentDialog = null;
let coinQuizDialog = null;
let componentDialogSession = 0;
let hudEventTimer = null;
let pendingHudEvents = [];
let hudEventFlushScheduled = false;
let runState = createRunState(0);
let activeRunIdempotencyKey = null;
let activeRunCoinSeed = null;
let activeRunStartedAt = null;
let startingRun = false;
let lastRunResult = null;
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
  if (session.demo) {
    profile = { ...profile, koin: readDemoCoins() };
  }

  setText("#menu-entry-fee", formatNumber(ENTRY_FEE));
  setText(
    "#menu-name",
    profile.nama_panggilan || firstName(profile.nama_lengkap || "Siswa")
  );
  updateEconomyUI();

  const demoBadge = qs("#game-demo-badge");
  if (demoBadge) demoBadge.hidden = !session.demo;

  setText("#game-boot-detail", "Memuat progres garasi...");
  bestDistance = readPreviewBest();
  levels = await loadGameProgress(authSession);
  runState = createRunState(bestDistance);
  window.__CLA_RUN_STATE__ = runState;
  renderLevels();
  await loadGameAchievements(authSession);

  componentDialog = qs("#component-dialog");
  coinQuizDialog = qs("#coin-quiz-dialog");
  bindDialog();
  bindCoinQuiz();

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
    const [progressRes, bestRes] = await Promise.allSettled([
      withTimeout(
        supabase
          .from("game_progress")
          .select(
            "upgrade_rem, upgrade_suspensi, upgrade_kemudi, upgrade_roda"
          )
          .eq("user_id", profile.id)
          .maybeSingle(),
        PROGRESS_TIMEOUT_MS,
        "Pemuatan progres game"
      ),
      withTimeout(
        supabase
          .from("game_runs")
          .select("distance")
          .eq("user_id", profile.id)
          .order("distance", { ascending: false })
          .limit(1)
          .maybeSingle(),
        PROGRESS_TIMEOUT_MS,
        "Pemuatan rekor lintasan"
      ),
    ]);

    if (progressRes.status === "fulfilled" && !progressRes.value.error) {
      const bestValue = bestRes.status === "fulfilled" ? bestRes.value : null;
      if (bestValue && !bestValue.error) {
        const serverBest = Math.max(
          0,
          Math.floor(Number(bestValue.data?.distance) || 0)
        );
        if (serverBest > bestDistance) {
          bestDistance = serverBest;
        }
      } else {
        console.warn(
          "[ChassisLearnAr] Gagal memuat rekor server:",
          bestValue?.error || bestRes.reason
        );
      }
      return normalizeLevels(progressRes.value.data || {});
    }

    throw progressRes.status === "rejected"
      ? progressRes.reason
      : progressRes.value.error;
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
        .order("target_distance", { ascending: true, nullsFirst: false }),
      supabase
        .from("game_student_achievements")
        .select("achievement_code, unlocked_at")
        .eq("user_id", profile.id)
        .order("unlocked_at", { ascending: false })
        .limit(3),
    ]);

    if (catalogRes.error) throw catalogRes.error;
    if (unlockedRes.error) throw unlockedRes.error;

    const catalogByCode = new Map(
      (catalogRes.data || []).map((item) => [item.code, item])
    );
    const entries = (unlockedRes.data || [])
      .map((item) => catalogByCode.get(item.achievement_code))
      .filter(Boolean)
      .slice(0, 3);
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

function parseQuestionOptions(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function pickUnseenQuestion(pool, seen = new Set()) {
  if (!Array.isArray(pool) || !pool.length) return null;
  let available = pool.filter((item) => !seen.has(item.id));
  if (!available.length) {
    seen.clear();
    available = pool;
  }
  const picked = available[Math.floor(Math.random() * available.length)];
  seen.add(picked.id);
  return picked;
}

function demoComponentQuestion(part) {
  const component = COMPONENTS[part];
  const pool = [component.question, ...(DEMO_EXTRA_QUESTIONS[part] || [])];
  return pool.map((item, index) => ({
    id: `demo-${part}-${index + 1}`,
    text: item.text,
    options: item.options,
    explanation: item.explanation,
    correctIndex: item.correct,
  }));
}

async function loadComponentQuestion(part, seen = new Set()) {
  if (session?.demo || !isSupabaseConfigured || !supabase) {
    const picked =
      pickUnseenQuestion(demoComponentQuestion(part), seen) ||
      demoComponentQuestion(part)[0];
    return {
      quizId: QUIZ_IDS[part],
      questionId: null,
      text: picked.text,
      options: picked.options,
      explanation: picked.explanation,
      correctIndex: picked.correctIndex,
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
        .limit(20),
      PROGRESS_TIMEOUT_MS,
      "Pemuatan kuis upgrade"
    );

    if (error) throw error;

    const rows = (data || []).map((row) => ({
      id: row.id,
      quizId,
      questionId: row.id,
      text: row.pertanyaan,
      options: parseQuestionOptions(row.opsi),
      explanation: row.pembahasan || "Jawaban telah divalidasi.",
      correctIndex: -1,
      demo: false,
    }));

    if (!rows.length) throw new Error("Soal upgrade belum tersedia.");
    return pickUnseenQuestion(rows, seen) || rows[0];
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memuat soal komponen:", error);
    showToast("Soal upgrade belum bisa dimuat. Menggunakan contoh kuis sementara.", "info");
    const picked = demoComponentQuestion(part)[0];
    return {
      quizId: QUIZ_IDS[part],
      questionId: null,
      text: picked.text,
      options: picked.options,
      explanation: picked.explanation,
      correctIndex: picked.correctIndex,
      demo: true,
    };
  }
}

async function loadCoinQuizQuestion(seen = new Set()) {
  if (session?.demo || !isSupabaseConfigured || !supabase) {
    const picked =
      pickUnseenQuestion(DEMO_COIN_QUESTIONS, seen) || DEMO_COIN_QUESTIONS[0];
    return {
      quizId: COIN_QUIZ_ID,
      questionId: null,
      text: picked.text,
      options: picked.options,
      explanation: picked.explanation,
      correctIndex: picked.correct,
      demo: true,
    };
  }

  const { data, error } = await withTimeout(
    supabase
      .from("soal_siswa")
      .select("id, kuis_id, pertanyaan, opsi, pembahasan, poin, urutan")
      .eq("kuis_id", COIN_QUIZ_ID)
      .order("urutan", { ascending: true })
      .limit(20),
    PROGRESS_TIMEOUT_MS,
    "Pemuatan kuis isi koin"
  );

  if (error) throw error;

  const rows = (data || []).map((row) => ({
    id: row.id,
    quizId: COIN_QUIZ_ID,
    questionId: row.id,
    text: row.pertanyaan,
    options: parseQuestionOptions(row.opsi),
    explanation: row.pembahasan || "Jawaban telah divalidasi.",
    correctIndex: -1,
    demo: false,
  }));

  if (!rows.length) throw new Error("Soal kuis isi koin belum tersedia.");
  return pickUnseenQuestion(rows, seen) || rows[0];
}

function normalizeLevels(row = {}) {
  return {
    suspensi: clampLevel(row.upgrade_suspensi ?? row.suspensi),
    rem: clampLevel(row.upgrade_rem ?? row.rem),
    kemudi: clampLevel(row.upgrade_kemudi ?? row.kemudi),
    roda: clampLevel(row.upgrade_roda ?? row.roda),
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

function readDemoCoins() {
  try {
    const raw = localStorage.getItem(DEMO_COINS_KEY);
    if (raw !== null) {
      const value = Math.floor(Number(raw));
      if (Number.isFinite(value) && value >= 0) return value;
    }
  } catch {
    // localStorage dapat diblokir; pakai saldo awal sesi ini.
  }
  writeDemoCoins(STARTER_COINS);
  return STARTER_COINS;
}

function writeDemoCoins(value) {
  try {
    localStorage.setItem(
      DEMO_COINS_KEY,
      String(Math.max(0, Math.floor(Number(value) || 0)))
    );
  } catch {
    // Abaikan; saldo tetap hidup di memori selama sesi.
  }
}

function getCoins() {
  return Math.max(0, Math.floor(Number(profile?.koin) || 0));
}

function setCoins(value) {
  const coins = Math.max(0, Math.floor(Number(value) || 0));
  if (!profile) profile = {};
  profile.koin = coins;
  if (session?.demo) writeDemoCoins(coins);
  updateEconomyUI();
}

function updateEconomyUI() {
  const coins = getCoins();
  setText("#game-coins", formatNumber(coins));
  setText("#menu-coins", formatNumber(coins));
  setText("#menu-coin-warning-fee", formatNumber(ENTRY_FEE));

  const warning = qs("#menu-coin-warning");
  if (warning) warning.hidden = coins >= ENTRY_FEE;

  const dialogBalance = qs("#coin-quiz-balance");
  if (dialogBalance) dialogBalance.textContent = formatNumber(coins);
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
  if (coinQuizDialog?.open) coinQuizDialog.close();

  if (name === "menu" || name === "garage") {
    scene?.showGarage();
    scene?.setBest(bestDistance);
    renderBest();
    updateEconomyUI();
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
  qs("#game-coin-quiz")?.addEventListener("click", openCoinQuiz);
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

async function startRun() {
  if (!scene || startingRun) return;
  if (runState.status === RUN_STATUS.SUBMITTED || runState.status === RUN_STATUS.FAILED) {
    runState.reset();
  }
  if (getCoins() < ENTRY_FEE) {
    showToast(
      `Koin tidak cukup. Butuh ${formatNumber(ENTRY_FEE)} koin untuk biaya masuk.`,
      "info"
    );
    openCoinQuiz();
    return;
  }

  startingRun = true;
  const startButton = qs("#game-start");
  if (startButton) startButton.disabled = true;

  try {
    runState.setBest(bestDistance);
    if (!runState.start()) return;

    activeRunIdempotencyKey =
      typeof crypto?.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const paid = await chargeEntryFee();
    if (!paid) {
      runState.reset();
      activeRunIdempotencyKey = null;
      activeRunCoinSeed = null;
      activeRunStartedAt = null;
      return;
    }

    activeRunStartedAt = new Date().toISOString();
    input?.reset();
    scene.setBest(bestDistance);
    scene.startRun({ best: bestDistance, coinSeed: activeRunCoinSeed });
    showScreen("playing");
    updateHud({ distance: 0, fuel: 100, bestDistance, coins: 0 });
    showHudEvent(`Biaya masuk -${formatNumber(ENTRY_FEE)} koin`);
    initLucide();
  } finally {
    startingRun = false;
    if (startButton) startButton.disabled = false;
  }
}

function createCoinSeed() {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return (values[0] % 2147483646) + 1;
  }
  return Math.floor(Math.random() * 2147483646) + 1;
}

async function chargeEntryFee() {
  const coins = getCoins();
  if (coins < ENTRY_FEE) {
    showToast(
      `Koin tidak cukup. Butuh ${formatNumber(ENTRY_FEE)} koin untuk biaya masuk.`,
      "info"
    );
    return false;
  }

  if (session?.demo) {
    activeRunCoinSeed = createCoinSeed();
    setCoins(coins - ENTRY_FEE);
    return true;
  }

  if (!isSupabaseConfigured || !supabase) {
    showToast("Koneksi server belum siap. Coba lagi beberapa saat.", "error");
    return false;
  }

  try {
    const { error: schemaError } = await withTimeout(
      supabase.from("game_entry_fees").select("coin_seed").limit(0),
      PROGRESS_TIMEOUT_MS,
      "Pemeriksaan dukungan koin acak"
    );
    if (schemaError) {
      throw new Error("Migration gameplay challenge belum diterapkan.");
    }

    const { data, error } = await withTimeout(
      supabase.rpc("start_game_run", {
        p_idempotency_key: activeRunIdempotencyKey,
      }),
      PROGRESS_TIMEOUT_MS,
      "Biaya masuk lintasan"
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;
    if (!result) throw new Error("Respons biaya masuk tidak diterima.");

    const coinSeed = Math.floor(Number(result.coin_seed));
    if (!Number.isInteger(coinSeed) || coinSeed < 1 || coinSeed > 2147483646) {
      throw new Error(
        "Seed koin run belum tersedia. Terapkan migration gameplay terbaru."
      );
    }
    activeRunCoinSeed = coinSeed;
    setCoins(result.balance);
    return true;
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal memproses biaya masuk:", error);
    const message = String(error?.message || "").toLowerCase();
    if (message.includes("koin tidak cukup") || message.includes("coin_seed")) {
      showToast(
        `Koin tidak cukup. Butuh ${formatNumber(ENTRY_FEE)} koin untuk biaya masuk.`,
        "info"
      );
      if (message.includes("koin tidak cukup")) openCoinQuiz();
    } else if (message.includes("migration gameplay challenge")) {
      showToast(
        "Pembaruan game belum siap di server. Coba lagi setelah admin menerapkan migration.",
        "error",
        6000
      );
    } else if (error?.name === "TimeoutError") {
      showToast(
        "Biaya masuk belum terkonfirmasi. Periksa koneksi lalu coba lagi.",
        "error",
        5000
      );
    } else {
      showToast("Biaya masuk belum bisa diproses. Coba lagi.", "error", 5000);
    }
    return false;
  }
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
  if (data.coinPickup) {
    const coinCounter = qs(".hud-stat__coins");
    if (coinCounter) {
      coinCounter.classList.remove("is-pulse");
      void coinCounter.offsetWidth;
      coinCounter.classList.add("is-pulse");
    }
    showHudEvent(`+${formatNumber(data.coinValue)} koin`);
    lastHudUpdate = 0;
  }

  const now = performance.now();
  if (now - lastHudUpdate < 90) return;
  lastHudUpdate = now;
  updateHud(data);
}

function showHudEvent(message) {
  pendingHudEvents.push(message);
  if (hudEventFlushScheduled) return;
  hudEventFlushScheduled = true;
  queueMicrotask(() => {
    hudEventFlushScheduled = false;
    const event = qs("#hud-event");
    const messages = pendingHudEvents;
    pendingHudEvents = [];
    if (!event || messages.length === 0) return;

    event.textContent = messages.join(" · ");
    event.hidden = false;
    if (hudEventTimer) window.clearTimeout(hudEventTimer);
    hudEventTimer = window.setTimeout(() => {
      event.hidden = true;
    }, 1800);
  });
}

function updateHud(data) {
  const distance = Math.max(0, Math.floor(data.distance || 0));
  const fuel = Math.max(0, Math.min(100, Math.round(data.fuel ?? 100)));
  runState.update({ distance, fuel });
  const currentBest = Math.max(bestDistance, distance);
  const runCoins = Math.max(0, Math.floor(Number(data.coins) || 0));

  setText("#hud-distance", `${formatNumber(distance)} m`);
  setText("#hud-fuel-value", `${fuel}%`);
  setText("#hud-best", `${formatNumber(currentBest)} m`);
  setText("#hud-coins", formatNumber(runCoins));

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
  const trackCoins = Math.max(0, Math.floor(Number(result.coins) || 0));
  const bonusCoins = session?.demo && isRecord ? NEW_BEST_BONUS : 0;
  const provisionalCoins = trackCoins + bonusCoins;
  lastRunResult = { distance, fuel, reason };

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
  setText("#result-coins", formatNumber(provisionalCoins));
  setText("#result-track-coins", formatNumber(trackCoins));
  setText("#result-bonus", formatNumber(bonusCoins));
  setText("#result-fee", `-${formatNumber(ENTRY_FEE)}`);
  setText("#result-balance", formatNumber(getCoins()));
  runState.setReward(provisionalCoins, 0);

  const saveButton = qs("#result-save");
  if (saveButton) saveButton.hidden = true;

  const icon = qs("#result-icon");
  if (icon) {
    icon.innerHTML = `<i data-lucide="${icons[reason] || icons.manual}"></i>`;
  }

  showScreen("result");

  if (session?.demo) {
    if (provisionalCoins > 0) {
      setCoins(getCoins() + provisionalCoins);
    }
    setText("#result-balance", formatNumber(getCoins()));
    runState.submitted();
    showToast(
      `Uji selesai: +${formatNumber(provisionalCoins)} koin. Saldo ${formatNumber(getCoins())} koin.`,
      "success",
      4000
    );
    return;
  }

  await submitRunReward(lastRunResult);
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

    const summary = Array.isArray(data) ? data[0] : data;
    const unlockedCoins = Math.max(
      0,
      Math.floor(Number(summary?.unlocked_coins) || 0)
    );
    const unlockedXp = Math.max(0, Math.floor(Number(summary?.unlocked_xp) || 0));

    if (unlockedCoins > 0 || unlockedXp > 0) {
      const nextXp = Number(profile?.xp || 0) + unlockedXp;
      profile = {
        ...profile,
        koin: getCoins() + unlockedCoins,
        xp: nextXp,
        level: Math.max(1, 1 + Math.floor(nextXp / 500)),
      };
      setCoins(profile.koin);

      try {
        const { data: freshProfile, error: profileError } = await withTimeout(
          supabase
            .from("profiles")
            .select("koin, xp, level")
            .eq("id", profile.id)
            .maybeSingle(),
          PROGRESS_TIMEOUT_MS,
          "Pemuatan saldo pencapaian"
        );

        if (!profileError && freshProfile) {
          profile = { ...profile, ...freshProfile };
          setCoins(freshProfile.koin);
        }
      } catch (profileError) {
        console.warn(
          "[ChassisLearnAr] Gagal menyinkronkan saldo pencapaian:",
          profileError
        );
      }
    }

    await loadGameAchievements(session);
    return { ...(summary || {}), unlockedCoins, unlockedXp };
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

  const saveButton = qs("#result-save");
  if (saveButton) saveButton.hidden = true;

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
    const trackCoins = Number(result.track_coins) || 0;
    const bonusCoins = Number(result.bonus_coins) || 0;
    const entryFee = Number(result.entry_fee) || ENTRY_FEE;
    const balance = Number(result.balance);

    if (Number.isFinite(balance)) setCoins(balance);
    profile = {
      ...profile,
      xp: Number(profile.xp || 0) + (result.duplicate ? 0 : xp),
    };

    const achievement = await refreshGameAchievements();
    const achievementCoins = achievement?.unlockedCoins || 0;
    const achievementXp = achievement?.unlockedXp || 0;
    const totalCoins = coins + achievementCoins;
    const totalXp = xp + achievementXp;

    runState.setReward(totalCoins, totalXp);
    setText("#result-coins", formatNumber(totalCoins));
    setText("#result-track-coins", formatNumber(trackCoins));
    setText("#result-bonus", formatNumber(bonusCoins));
    setText("#result-achievement", formatNumber(achievementCoins));
    const achievementRow = qs("#result-achievement-row");
    if (achievementRow) achievementRow.hidden = achievementCoins <= 0;
    setText("#result-fee", `-${formatNumber(entryFee)}`);
    setText("#result-balance", formatNumber(getCoins()));

    runState.submitted();

    const achievementNote =
      achievementCoins > 0 || achievementXp > 0
        ? ` Bonus pencapaian: +${formatNumber(achievementCoins)} koin dan +${formatNumber(achievementXp)} XP.`
        : "";
    showToast(
      result.duplicate
        ? `Hasil lintasan ini sudah tersimpan sebelumnya.${achievementNote}`
        : `Lintasan tersimpan: +${formatNumber(totalCoins)} koin dan +${formatNumber(totalXp)} XP.${achievementNote}`,
      "success",
      5500
    );
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal menyimpan hasil lintasan:", error);
    runState.failed();
    setText("#result-coins", "Belum tersimpan");
    if (saveButton) saveButton.hidden = false;
    showToast(
      "Hasil lintasan belum berhasil disimpan. Tekan Simpan ulang hasil atau cek koneksi.",
      "error",
      6000
    );
  }
}

function bindResult() {
  const saveButton = qs("#result-save");
  saveButton?.addEventListener("click", async () => {
    if (!lastRunResult || !activeRunIdempotencyKey) return;
    saveButton.disabled = true;
    try {
      if (runState.status === RUN_STATUS.FAILED) runState.retrySubmit();
      await submitRunReward(lastRunResult);
    } finally {
      saveButton.disabled = false;
    }
  });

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
    activeRunCoinSeed = null;
    activeRunStartedAt = null;
    lastRunResult = null;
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

function bindCoinQuiz() {
  if (!coinQuizDialog) return;

  coinQuizDialog.addEventListener("click", (event) => {
    if (event.target === coinQuizDialog) coinQuizDialog.close();
  });
}

function renderComponentMaxedState(root, component) {
  const quiz = root.querySelector("[data-component-quiz]");
  if (!quiz) return;

  const maxLevel = GAME_CONFIG.maxUpgradeLevel;
  const questionElement = quiz.querySelector(".quiz-question");
  const optionsElement = quiz.querySelector("[data-quiz-options]");
  const feedback = quiz.querySelector("[data-quiz-feedback]");

  if (questionElement) {
    questionElement.textContent = `${component.name} sudah mencapai level maksimum.`;
  }
  if (optionsElement) optionsElement.innerHTML = "";
  if (!feedback) return;

  feedback.innerHTML = `
    <div class="quiz-feedback is-correct">
      Level ${escapeHtml(component.name)} sudah maksimal (${maxLevel}/${maxLevel}). Tidak ada soal upgrade baru untuk komponen ini.
    </div>`;
  appendCloseDialogAction(feedback, componentDialog);
}

function appendCloseDialogAction(container, dialog = componentDialog) {
  if (!container || !dialog) return;
  const actions = document.createElement("div");
  actions.className = "quiz-actions";
  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "btn btn-soft btn-sm";
  closeButton.textContent = "Tutup";
  closeButton.addEventListener("click", () => dialog.close());
  actions.append(closeButton);
  container.append(actions);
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

  const dialogSession = ++componentDialogSession;
  const seenQuestions = new Set();
  let loadingQuestion = false;
  let autoAdvanceTimer = 0;
  let dialogClosed = false;

  const isDialogActive = () =>
    !dialogClosed &&
    componentDialog.open &&
    dialogSession === componentDialogSession;

  const cancelAutoAdvance = () => {
    if (!autoAdvanceTimer) return;
    window.clearTimeout(autoAdvanceTimer);
    autoAdvanceTimer = 0;
  };

  componentDialog.addEventListener(
    "close",
    () => {
      dialogClosed = true;
      cancelAutoAdvance();
      if (componentDialogSession === dialogSession) {
        componentDialogSession += 1;
      }
    },
    { once: true }
  );

  const requestNextQuestion = () => {
    cancelAutoAdvance();
    loadNextQuestion();
  };

  const scheduleAutoAdvance = () => {
    cancelAutoAdvance();
    if (!isDialogActive()) return;
    if ((levels[part] || 0) >= GAME_CONFIG.maxUpgradeLevel) return;
    autoAdvanceTimer = window.setTimeout(() => {
      autoAdvanceTimer = 0;
      if (!isDialogActive()) return;
      loadNextQuestion();
    }, QUIZ_AUTO_ADVANCE_MS);
  };

  const loadNextQuestion = async () => {
    cancelAutoAdvance();
    if (!isDialogActive()) return;

    if ((levels[part] || 0) >= GAME_CONFIG.maxUpgradeLevel) {
      renderComponentMaxedState(content, component);
      initLucide();
      return;
    }

    if (loadingQuestion) return;
    loadingQuestion = true;

    const questionElement = content.querySelector(
      "[data-component-quiz] .quiz-question"
    );
    const optionsElement = content.querySelector("[data-quiz-options]");
    const feedback = content.querySelector("[data-quiz-feedback]");
    if (questionElement) questionElement.textContent = "Memuat soal...";
    if (optionsElement) optionsElement.innerHTML = "";
    if (feedback) {
      feedback.innerHTML = `<div class="quiz-feedback">Memuat soal...</div>`;
    }

    try {
      const question = await loadComponentQuestion(part, seenQuestions);
      if (!isDialogActive()) return;
      renderComponentQuestion(content, part, component, question, requestNextQuestion, {
        scheduleAutoAdvance,
        isActive: isDialogActive,
      });
      initLucide();
    } catch (error) {
      console.error("[ChassisLearnAr] Gagal memuat soal upgrade:", error);
      if (!isDialogActive()) return;
      if (feedback) {
        feedback.innerHTML = `
          <div class="quiz-feedback is-wrong">
            Soal upgrade belum bisa dimuat. Periksa koneksi lalu coba lagi.
          </div>`;
        appendRetryQuestionButton(feedback, requestNextQuestion, "Muat ulang");
      }
    } finally {
      loadingQuestion = false;
    }
  };

  if ((levels[part] || 0) >= GAME_CONFIG.maxUpgradeLevel) {
    renderComponentMaxedState(content, component);
    initLucide();
  } else {
    await loadNextQuestion();
  }
}

function updateComponentDialogLevel(root, level) {
  const label = root.querySelector(".component-level strong");
  if (label) label.textContent = `${level}/5`;
  const pips = root.querySelector(".component-level .garage-pips");
  if (pips) {
    pips.innerHTML = Array.from(
      { length: 5 },
      (_, index) => `<span class="garage-pip${index < level ? " is-filled" : ""}"></span>`
    ).join("");
    pips.setAttribute("aria-label", `Level ${level} dari 5`);
  }
}

function appendRetryQuestionButton(container, onRetry, label = "Coba soal lain") {
  const retry = document.createElement("button");
  retry.type = "button";
  retry.className = "btn btn-soft btn-sm";
  retry.style.marginTop = "0.5rem";
  retry.textContent = label;
  retry.addEventListener("click", () => {
    retry.disabled = true;
    if (typeof onRetry === "function") onRetry();
  });
  container.append(retry);
}

function renderComponentQuestion(root, part, component, question, onRetry, controls = {}) {
  const quiz = root.querySelector("[data-component-quiz]");
  if (!quiz) return;

  const questionElement = quiz.querySelector(".quiz-question");
  const optionsElement = quiz.querySelector("[data-quiz-options]");
  const feedback = quiz.querySelector("[data-quiz-feedback]");
  if (!questionElement || !optionsElement || !feedback) return;

  questionElement.textContent = question.text;
  feedback.innerHTML = "";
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
      submitComponentAnswer(
        root,
        part,
        component,
        question,
        Number(button.dataset.option),
        onRetry,
        controls
      );
    });
  });
}

async function submitComponentAnswer(
  root,
  part,
  component,
  question,
  selectedIndex,
  onRetry,
  controls = {}
) {
  const options = Array.from(root.querySelectorAll("[data-option]"));
  const feedback = root.querySelector("[data-quiz-feedback]");
  if (!feedback) return;

  const { scheduleAutoAdvance = null, isActive = () => true } = controls;
  const maxLevel = GAME_CONFIG.maxUpgradeLevel;
  const autoWrongHint = `<span class="quiz-feedback__meta">Soal baru untuk komponen ini dimuat otomatis...</span>`;
  const autoCorrectHint = `<span class="quiz-feedback__meta">Soal berikutnya dimuat otomatis...</span>`;
  const maxedHint = `<span class="quiz-feedback__meta">Level maksimum tercapai. Kuis upgrade komponen ini selesai.</span>`;

  options.forEach((option) => {
    option.disabled = true;
  });

  if (question.demo) {
    const isCorrect = selectedIndex === question.correctIndex;
    options.forEach((option, index) => {
      if (isCorrect && index === selectedIndex) option.classList.add("is-correct");
      if (!isCorrect && index === selectedIndex) option.classList.add("is-wrong");
      if (!isCorrect && index === question.correctIndex) option.classList.add("is-correct");
    });

    if (isCorrect) {
      let levelNote = "";
      if ((levels[part] || 0) < maxLevel) {
        levels[part] = (levels[part] || 0) + 1;
        saveDemoLevels();
        renderLevels();
        scene?.setLevels(levels);
        updateComponentDialogLevel(root, levels[part]);
        levelNote = ` Level ${escapeHtml(component.name)} berhasil naik menjadi ${levels[part]}/${maxLevel}${
          levels[part] >= maxLevel ? " (maksimal)" : ""
        } pada mode demo.`;
      } else {
        levelNote = ` Level ${escapeHtml(component.name)} sudah maksimal (${maxLevel}/${maxLevel}).`;
      }
      const reachedMax = (levels[part] || 0) >= maxLevel;
      feedback.innerHTML = `
        <div class="quiz-feedback is-correct">
          Jawaban benar.${levelNote} ${escapeHtml(question.explanation)}
          ${reachedMax ? maxedHint : autoCorrectHint}
        </div>`;
      if (reachedMax) {
        appendCloseDialogAction(feedback, componentDialog);
      } else if (typeof scheduleAutoAdvance === "function") {
        scheduleAutoAdvance();
      }
      return;
    }

    feedback.innerHTML = `
      <div class="quiz-feedback is-wrong">
        Belum tepat. ${escapeHtml(question.explanation)}
        ${autoWrongHint}
      </div>`;
    appendRetryQuestionButton(feedback, onRetry);
    if (typeof scheduleAutoAdvance === "function") scheduleAutoAdvance();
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
    if (!isActive()) return;

    const isCorrect = Boolean(result.answer_correct);
    options.forEach((option, index) => {
      if (index === selectedIndex && isCorrect) option.classList.add("is-correct");
      if (index === selectedIndex && !isCorrect) option.classList.add("is-wrong");
    });

    if (isCorrect) {
      const level = Number(result.level) || levels[part] || 0;
      const isUpgraded = Boolean(result.upgraded);
      if (isUpgraded || level > (levels[part] || 0)) {
        levels[part] = level;
        renderLevels();
        scene?.setLevels(levels);
        updateComponentDialogLevel(root, level);
      }
      const reachedMax =
        Math.max(level, levels[part] || 0) >= maxLevel;
      const achievement = await refreshGameAchievements();
      if (!isActive()) return;
      const achievementCoins = achievement?.unlockedCoins || 0;
      const achievementXp = achievement?.unlockedXp || 0;
      const achievementNote =
        achievementCoins > 0 || achievementXp > 0
          ? ` Bonus pencapaian: +${formatNumber(achievementCoins)} koin dan +${formatNumber(achievementXp)} XP.`
          : "";
      const levelNote = isUpgraded
        ? `Level ${escapeHtml(component.name)} meningkat menjadi ${level}/${maxLevel}.`
        : reachedMax
          ? `Level ${escapeHtml(component.name)} sudah maksimal (${level}/${maxLevel}).`
          : `Level ${escapeHtml(component.name)} belum berubah.`;
      feedback.innerHTML = `
        <div class="quiz-feedback is-correct">
          Jawaban benar. ${levelNote}${achievementNote}
          ${escapeHtml(question.explanation)}
          ${reachedMax ? maxedHint : autoCorrectHint}
        </div>`;
      if (reachedMax) {
        appendCloseDialogAction(feedback, componentDialog);
      } else if (typeof scheduleAutoAdvance === "function") {
        scheduleAutoAdvance();
      }
      return;
    }

    feedback.innerHTML = `
      <div class="quiz-feedback is-wrong">
        Belum tepat. ${escapeHtml(question.explanation)}
        ${autoWrongHint}
      </div>`;
    appendRetryQuestionButton(feedback, onRetry);
    if (typeof scheduleAutoAdvance === "function") scheduleAutoAdvance();
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal menyimpan upgrade:", error);
    if (!isActive()) return;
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

/* --------------------------------------------------------------------------
   Kuis isi koin
   -------------------------------------------------------------------------- */

async function openCoinQuiz() {
  if (!coinQuizDialog) return;
  if (componentDialog?.open) componentDialog.close();

  const content = qs("#coin-quiz-content");
  if (!content) return;

  content.innerHTML = `
    <div class="component-head">
      <span class="garage-icon garage-icon--amber">
        <i data-lucide="coins"></i>
      </span>
      <div class="component-head__text">
        <span class="game-eyebrow">Saldo koin</span>
        <h2>Kuis Isi Koin</h2>
      </div>
      <button type="button" class="component-close" data-close aria-label="Tutup">
        <i data-lucide="x"></i>
      </button>
    </div>

    <p class="game-panel__lead">
      Jawab satu soal dengan benar untuk mendapatkan
      <strong>+${formatNumber(COIN_QUIZ_REWARD)} koin</strong>. Kuis ini memberi
      reward saat saldo kurang dari ${formatNumber(ENTRY_FEE)} koin.
    </p>

    <div class="coin-quiz-balance">
      <span>Saldo koinmu</span>
      <strong id="coin-quiz-balance">${formatNumber(getCoins())}</strong>
    </div>

    <div class="quiz-preview" data-coin-quiz>
      <div class="quiz-preview__head">
        <span>Kuis isi koin</span>
        <small>Reward ${formatNumber(COIN_QUIZ_REWARD)} koin</small>
      </div>
      <p class="quiz-question">Memuat soal...</p>
      <div class="quiz-options" data-quiz-options></div>
      <div data-quiz-feedback></div>
    </div>
  `;

  content.querySelector("[data-close]")?.addEventListener("click", () => {
    coinQuizDialog.close();
  });

  coinQuizDialog.showModal();
  initLucide();

  const seenQuestions = new Set();
  let loadingQuestion = false;

  const loadNextQuestion = async () => {
    if (loadingQuestion) return;
    loadingQuestion = true;

    const questionElement = content.querySelector("[data-coin-quiz] .quiz-question");
    const optionsElement = content.querySelector("[data-coin-quiz] [data-quiz-options]");
    const feedback = content.querySelector("[data-coin-quiz] [data-quiz-feedback]");
    if (questionElement) questionElement.textContent = "Memuat soal...";
    if (optionsElement) optionsElement.innerHTML = "";
    if (feedback) feedback.innerHTML = "";

    try {
      const question = await loadCoinQuizQuestion(seenQuestions);
      if (!coinQuizDialog.open) return;
      renderCoinQuizQuestion(content, question, loadNextQuestion);
      initLucide();
    } catch (error) {
      console.error("[ChassisLearnAr] Gagal memuat soal kuis isi koin:", error);
      if (feedback) {
        feedback.innerHTML = `
          <div class="quiz-feedback is-wrong">
            Soal kuis isi koin belum bisa dimuat. Periksa koneksi lalu coba lagi.
          </div>`;
        appendRetryQuestionButton(feedback, loadNextQuestion, "Muat ulang");
      }
    } finally {
      loadingQuestion = false;
    }
  };

  await loadNextQuestion();
}

function renderCoinQuizQuestion(root, question, onRetry) {
  const quiz = root.querySelector("[data-coin-quiz]");
  if (!quiz) return;

  const questionElement = quiz.querySelector(".quiz-question");
  const optionsElement = quiz.querySelector("[data-quiz-options]");
  const feedback = quiz.querySelector("[data-quiz-feedback]");
  if (!questionElement || !optionsElement || !feedback) return;

  questionElement.textContent = question.text;
  feedback.innerHTML = "";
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
      submitCoinQuizAnswer(root, question, Number(button.dataset.option), onRetry);
    });
  });
}

async function submitCoinQuizAnswer(root, question, selectedIndex, onRetry) {
  const quiz = root.querySelector("[data-coin-quiz]");
  if (!quiz) return;

  const options = Array.from(quiz.querySelectorAll("[data-option]"));
  const feedback = quiz.querySelector("[data-quiz-feedback]");
  if (!feedback) return;

  options.forEach((option) => {
    option.disabled = true;
  });

  const markOptions = (isCorrect) => {
    options.forEach((option, index) => {
      if (isCorrect && index === selectedIndex) option.classList.add("is-correct");
      if (!isCorrect && index === selectedIndex) option.classList.add("is-wrong");
      if (!isCorrect && question.demo && index === question.correctIndex) {
        option.classList.add("is-correct");
      }
    });
  };

  if (question.demo) {
    const isCorrect = selectedIndex === question.correctIndex;
    markOptions(isCorrect);

    if (!isCorrect) {
      feedback.innerHTML = `
        <div class="quiz-feedback is-wrong">
          Belum tepat. ${escapeHtml(question.explanation)}
        </div>`;
      appendRetryQuestionButton(feedback, onRetry);
      return;
    }

    let coinsEarned = 0;
    const balance = getCoins();
    if (balance < ENTRY_FEE) {
      coinsEarned = COIN_QUIZ_REWARD;
      setCoins(balance + coinsEarned);
    }
    renderCoinQuizSuccess(feedback, coinsEarned, question.explanation);
    return;
  }

  if (!question.questionId) {
    feedback.innerHTML = `
      <div class="quiz-feedback is-wrong">
        Soal kuis tidak tersedia. Coba muat ulang.
      </div>`;
    appendRetryQuestionButton(feedback, onRetry, "Muat ulang");
    return;
  }

  feedback.innerHTML = `<div class="quiz-feedback">Memvalidasi jawaban...</div>`;
  const selectedAnswer = String(question.options[selectedIndex] ?? "");

  try {
    const { data, error } = await withTimeout(
      supabase.rpc("submit_coin_quiz", {
        p_quiz_id: question.quizId,
        p_question_id: question.questionId,
        p_answer: selectedAnswer,
      }),
      PROGRESS_TIMEOUT_MS,
      "Kuis isi koin"
    );

    if (error) throw error;

    const result = Array.isArray(data) ? data[0] : data;
    if (!result) throw new Error("Respons kuis isi koin tidak diterima.");

    const isCorrect = Boolean(result.answer_correct);
    const balance = Number(result.balance);
    if (Number.isFinite(balance)) setCoins(balance);

    markOptions(isCorrect);

    if (!isCorrect) {
      feedback.innerHTML = `
        <div class="quiz-feedback is-wrong">
          Belum tepat. ${escapeHtml(question.explanation)}
        </div>`;
      appendRetryQuestionButton(feedback, onRetry);
      return;
    }

    const coinsEarned = Number(result.coins_earned) || 0;
    renderCoinQuizSuccess(feedback, coinsEarned, question.explanation);
  } catch (error) {
    console.error("[ChassisLearnAr] Gagal memvalidasi kuis isi koin:", error);
    feedback.innerHTML = `
      <div class="quiz-feedback is-wrong">
        Jawaban belum bisa divalidasi. Periksa koneksi lalu coba lagi.
      </div>`;
    options.forEach((option) => {
      option.disabled = false;
      option.classList.remove("is-correct", "is-wrong");
    });
  }
}

function renderCoinQuizSuccess(feedback, coinsEarned, explanation) {
  const balance = getCoins();
  const rewardText =
    coinsEarned > 0
      ? `+${formatNumber(coinsEarned)} koin ditambahkan.`
      : "Saldo koinmu sudah cukup untuk biaya masuk, jadi tidak ada reward tambahan.";

  feedback.innerHTML = `
    <div class="quiz-feedback is-correct">
      Jawaban benar! ${rewardText} Saldo sekarang
      <strong>${formatNumber(balance)} koin</strong>.
      ${escapeHtml(explanation)}
    </div>`;

  const actions = document.createElement("div");
  actions.className = "coin-quiz-actions";

  if (coinsEarned > 0) {
    const startButton = document.createElement("button");
    startButton.type = "button";
    startButton.className = "btn btn-primary btn-sm";
    startButton.innerHTML = `<i data-lucide="play"></i> Mulai uji`;
    startButton.addEventListener("click", () => {
      coinQuizDialog?.close();
      startRun();
    });
    actions.append(startButton);
  }

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "btn btn-outline btn-sm";
  closeButton.textContent = "Tutup";
  closeButton.addEventListener("click", () => coinQuizDialog?.close());
  actions.append(closeButton);

  feedback.append(actions);
  initLucide();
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
