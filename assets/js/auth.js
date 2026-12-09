/* ==========================================================================
   ChassisLearnAr — Authentication page logic
   ========================================================================== */

import {
  supabase,
  isSupabaseConfigured,
  supabaseLoadError,
} from "./supabase-client.js";
import { DEMO_EMAIL, DEMO_PASSWORD } from "./config.js";
import {
  qs,
  qsa,
  initLucide,
  initPasswordToggles,
  showToast,
  setButtonLoading,
  validateEmail,
  setFieldError,
  clearFormErrors,
  bindErrorClear,
  escapeHtml,
  firstName,
  withTimeout,
} from "./ui.js";

const DEMO_ACCOUNT_KEY = "cla_demo_account";
const DEMO_SESSION_KEY = "cla_demo_session";
const SESSION_TIMEOUT_MS = 8000;

const tabs = qs("#auth-tabs");
const loginForm = qs("#login-form");
const registerForm = qs("#register-form");
const authTitle = qs("#auth-title");
const authSubtitle = qs("#auth-subtitle");
const switchText = qs("#auth-switch-text");
const switchButton = qs("#auth-switch-btn");
const alertBox = qs("#auth-alert");
const demoNote = qs("#demo-note");
const verificationPanel = qs("#verification-panel");
const verificationEmailSlot = qs("#verification-email");
const resendButton = qs("#resend-verification");
const resendStatus = qs("#resend-status");

let redirecting = false;
let verificationEmail = "";
let resendTimer = null;

/* --------------------------------------------------------------------------
   Init
   -------------------------------------------------------------------------- */

async function init() {
  initLucide();
  initPasswordToggles();

  bindTabs();
  bindLogin();
  bindRegister();
  bindResendVerification();
  bindForgotPassword();
  bindResetPassword();
  bindDemo();

  await populateKelas();
  handleUrlMessages();
  applyHashTab();

  if (!isSupabaseConfigured) {
    if (demoNote) demoNote.hidden = false;
    const emailNote = qs("#register-email-note");
    if (emailNote) emailNote.hidden = true;
  } else if (supabaseLoadError) {
    showAuthAlert(
      "Layanan autentikasi gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.",
      "error"
    );
  }

  await handleExistingSession();

  window.addEventListener("hashchange", applyHashTab);
}

/* --------------------------------------------------------------------------
   Tabs
   -------------------------------------------------------------------------- */

function bindTabs() {
  qsa(".auth-tabs button", tabs).forEach((button) => {
    button.addEventListener("click", () => switchTab(button.dataset.tab));
  });

  switchButton?.addEventListener("click", () => {
    switchTab(switchButton.dataset.switch || "login");
  });
}

function switchTab(tab, { updateHash = true, keepAlert = false } = {}) {
  const isRegister = tab === "register";

  if (tabs) tabs.dataset.active = isRegister ? "register" : "login";

  qsa(".auth-tabs button", tabs).forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });

  if (loginForm) loginForm.hidden = isRegister;
  if (registerForm) registerForm.hidden = !isRegister;

  if (authTitle) {
    authTitle.textContent = isRegister
      ? "Buat akun baru"
      : "Selamat datang kembali";
  }

  if (authSubtitle) {
    authSubtitle.textContent = isRegister
      ? "Daftar gratis dan mulai belajar sistem chassis."
      : "Masuk untuk melanjutkan perjalanan belajar.";
  }

  if (switchText) {
    switchText.textContent = isRegister
      ? "Sudah punya akun?"
      : "Belum punya akun?";
  }

  if (switchButton) {
    switchButton.textContent = isRegister ? "Masuk sekarang" : "Daftar sekarang";
    switchButton.dataset.switch = isRegister ? "login" : "register";
  }

  if (!keepAlert) {
    clearAuthAlert();
    hideVerificationPanel();
  }

  if (updateHash) {
    history.replaceState(null, "", isRegister ? "#daftar" : "#masuk");
  }
}

function applyHashTab() {
  const hash = window.location.hash.replace("#", "");
  if (hash === "daftar") switchTab("register", { updateHash: false });
  else if (hash === "masuk") switchTab("login", { updateHash: false });
}

/* --------------------------------------------------------------------------
   Alerts
   -------------------------------------------------------------------------- */

function showAuthAlert(message, type = "info") {
  if (!alertBox) return;

  const icon =
    type === "success"
      ? "circle-check"
      : type === "error"
        ? "circle-alert"
        : "info";

  alertBox.className = `auth-alert auth-alert--${type}`;
  alertBox.innerHTML = `<i data-lucide="${icon}"></i><span></span>`;
  alertBox.querySelector("span").textContent = message;
  alertBox.hidden = false;
  initLucide();
}

function clearAuthAlert() {
  if (!alertBox) return;
  alertBox.hidden = true;
  alertBox.textContent = "";
}

/* --------------------------------------------------------------------------
   Email verification panel
   -------------------------------------------------------------------------- */

function showVerificationPanel(email) {
  verificationEmail = email;
  clearAuthAlert();

  if (!verificationPanel) {
    showAuthAlert(
      `Kami mengirim link verifikasi ke ${email}. Cek inbox dan folder spam sebelum masuk.`,
      "success"
    );
    return;
  }

  if (verificationEmailSlot) verificationEmailSlot.textContent = email;
  clearResendStatus();
  resetResendButton();
  verificationPanel.hidden = false;
  initLucide();
  verificationPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideVerificationPanel() {
  if (!verificationPanel) return;
  verificationPanel.hidden = true;
  verificationEmail = "";
  clearResendStatus();
  resetResendButton();
}

function bindResendVerification() {
  if (!resendButton) return;

  resendButton.addEventListener("click", async () => {
    if (!verificationEmail) {
      showAuthAlert(
        "Email verifikasi tidak ditemukan. Silakan masuk terlebih dahulu.",
        "error"
      );
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      showResendStatus(
        "Mode demo aktif: email verifikasi tidak benar-benar dikirim.",
        "info"
      );
      return;
    }

    let cooldown = 0;
    setButtonLoading(resendButton, true, "Mengirim...");

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: verificationEmail,
        options: {
          emailRedirectTo: new URL("index.html?verified=1", location.href).href,
        },
      });

      if (error) throw error;

      showResendStatus(
        "Email verifikasi dikirim ulang. Cek inbox dan folder spam Anda.",
        "success"
      );
      cooldown = 60;
    } catch (error) {
      showResendStatus(mapAuthError(error), "error");
      if (isRateLimitError(error)) cooldown = 60;
    } finally {
      setButtonLoading(resendButton, false);
    }

    if (cooldown) startResendCooldown(cooldown);
  });
}

function startResendCooldown(seconds) {
  if (!resendButton) return;

  window.clearInterval(resendTimer);
  let remaining = seconds;
  resendButton.disabled = true;
  resendButton.textContent = `Kirim ulang dalam ${remaining} dtk`;

  resendTimer = window.setInterval(() => {
    remaining -= 1;

    if (remaining <= 0) {
      window.clearInterval(resendTimer);
      resendTimer = null;
      resendButton.disabled = false;
      resendButton.textContent = "Kirim ulang email verifikasi";
      return;
    }

    resendButton.textContent = `Kirim ulang dalam ${remaining} dtk`;
  }, 1000);
}

function resetResendButton() {
  window.clearInterval(resendTimer);
  resendTimer = null;

  if (!resendButton) return;
  resendButton.disabled = false;
  resendButton.textContent = "Kirim ulang email verifikasi";
}

function showResendStatus(message, type = "info") {
  if (!resendStatus) return;
  resendStatus.className = `auth-verification__status auth-verification__status--${type}`;
  resendStatus.textContent = message;
  resendStatus.hidden = false;
}

function clearResendStatus() {
  if (!resendStatus) return;
  resendStatus.hidden = true;
  resendStatus.textContent = "";
}

/* --------------------------------------------------------------------------
   Login
   -------------------------------------------------------------------------- */

function bindLogin() {
  if (!loginForm) return;

  bindErrorClear(loginForm);

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthAlert();
    clearFormErrors(loginForm);

    const emailInput = qs("#login-email", loginForm);
    const passwordInput = qs("#login-password", loginForm);
    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let valid = true;

    if (!validateEmail(email)) {
      setFieldError(emailInput, "Masukkan email yang valid.");
      valid = false;
    }

    if (password.length < 6) {
      setFieldError(passwordInput, "Password minimal 6 karakter.");
      valid = false;
    }

    if (!valid) return;

    const submit = qs("#login-submit", loginForm);
    setButtonLoading(submit, true, "Memeriksa...");

    try {
      if (!isSupabaseConfigured) {
        await demoLogin(email);
        return;
      }

      if (!supabase) {
        throw new Error(
          "Layanan autentikasi belum siap. Periksa koneksi internet lalu coba lagi."
        );
      }

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      showToast("Berhasil masuk. Mengarahkan ke dashboard...", "success");
      redirectToDashboard();
    } catch (error) {
      if (isEmailNotConfirmedError(error)) {
        showVerificationPanel(email);
        showResendStatus(
          "Email belum diverifikasi. Klik tombol di bawah untuk mengirim ulang email verifikasi.",
          "info"
        );
      } else {
        showAuthAlert(mapAuthError(error), "error");
      }
    } finally {
      setButtonLoading(submit, false);
    }
  });
}

async function demoLogin(email) {
  await new Promise((resolve) => window.setTimeout(resolve, 450));

  const stored = getDemoAccount();
  const profile =
    stored && stored.email.toLowerCase() === email.toLowerCase()
      ? { ...stored, id: stored.id || "demo-user" }
      : buildDemoProfile(email);

  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify(profile));
  showToast(`Selamat datang, ${firstName(profile.nama_lengkap)}!`, "success");
  window.setTimeout(redirectToDashboard, 380);
}

/* --------------------------------------------------------------------------
   Register
   -------------------------------------------------------------------------- */

function bindRegister() {
  if (!registerForm) return;

  bindErrorClear(registerForm);

  const passwordInput = qs("#register-password", registerForm);
  passwordInput?.addEventListener("input", () =>
    updatePasswordStrength(passwordInput.value)
  );

  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearAuthAlert();
    clearFormErrors(registerForm);

    const namaInput = qs("#register-nama", registerForm);
    const emailInput = qs("#register-email", registerForm);
    const kelasSelect = qs("#register-kelas", registerForm);
    const confirmInput = qs("#register-confirm", registerForm);

    const nama = namaInput.value.trim();
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const confirm = confirmInput.value;
    const kelasNama =
      kelasSelect.selectedOptions[0]?.textContent?.trim() || "";

    let valid = true;

    if (nama.length < 3) {
      setFieldError(namaInput, "Nama minimal 3 karakter.");
      valid = false;
    }

    if (!validateEmail(email)) {
      setFieldError(emailInput, "Masukkan email yang valid.");
      valid = false;
    }

    if (!kelasSelect.value) {
      setFieldError(kelasSelect, "Pilih kelas terlebih dahulu.");
      valid = false;
    }

    if (password.length < 6) {
      setFieldError(passwordInput, "Password minimal 6 karakter.");
      valid = false;
    }

    if (confirm !== password) {
      setFieldError(confirmInput, "Konfirmasi password tidak sama.");
      valid = false;
    }

    if (!valid) return;

    const submit = qs("#register-submit", registerForm);
    setButtonLoading(submit, true, "Membuat akun...");

    try {
      if (!isSupabaseConfigured) {
        registerDemoAccount({ nama, email, kelas: kelasNama });
        return;
      }

      if (!supabase) {
        throw new Error(
          "Layanan autentikasi belum siap. Periksa koneksi internet lalu coba lagi."
        );
      }

      const isUuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          kelasSelect.value
        );

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nama_lengkap: nama,
            kelas_id: isUuid ? kelasSelect.value : null,
            kelas_nama: kelasNama,
          },
          emailRedirectTo: new URL("index.html?verified=1", location.href).href,
        },
      });

      if (error) throw error;

      // Supabase mengembalikan identities kosong untuk email yang sudah
      // terdaftar (agar tidak membocorkan status akun). Tampilkan arahan masuk.
      if (
        Array.isArray(data.user?.identities) &&
        data.user.identities.length === 0
      ) {
        switchTab("login", { updateHash: false, keepAlert: true });
        showAuthAlert(
          "Email ini sudah terdaftar. Silakan masuk. Jika lupa password, gunakan tombol Lupa password.",
          "info"
        );
        qs("#login-email", loginForm).value = email;
        return;
      }

      if (data.session) {
        showToast("Akun berhasil dibuat. Selamat datang!", "success");
        redirectToDashboard();
        return;
      }

      switchTab("login", { updateHash: false, keepAlert: true });
      showVerificationPanel(email);
      qs("#login-email", loginForm).value = email;
      passwordInput.value = "";
      confirmInput.value = "";
    } catch (error) {
      showAuthAlert(mapAuthError(error), "error");

      if (isAlreadyRegisteredError(error)) {
        qs("#login-email", loginForm).value = email;
      }
    } finally {
      setButtonLoading(submit, false);
    }
  });
}

function registerDemoAccount({ nama, email, kelas }) {
  const account = {
    id: "demo-user",
    nama_lengkap: nama,
    email,
    role: "siswa",
    kelas: kelas || "XI TKR 1",
    koin: 1250,
    xp: 1420,
    level: 4,
    status: "aktif",
  };

  localStorage.setItem(DEMO_ACCOUNT_KEY, JSON.stringify(account));

  switchTab("login", { updateHash: false, keepAlert: true });
  showAuthAlert(
    "Akun demo berhasil dibuat. Silakan masuk menggunakan email dan password yang baru saja Anda isi.",
    "success"
  );
  qs("#login-email", loginForm).value = email;
  qs("#login-password", loginForm).value = "";
  showToast("Akun demo berhasil dibuat.", "success");
}

function updatePasswordStrength(value) {
  const strength = qs("#password-strength");
  if (!strength) return;

  let score = 0;
  if (value.length >= 6) score += 1;
  if (value.length >= 10) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;

  score = Math.min(4, score);
  if (!value) score = 0;

  strength.dataset.score = String(score);

  const label = strength.querySelector("small");
  if (!label) return;

  const labels = {
    0: "Minimal 6 karakter",
    1: "Lemah — tambah panjang password",
    2: "Cukup — tambah angka atau simbol",
    3: "Kuat",
    4: "Sangat kuat",
  };

  label.textContent = labels[score];
}

/* --------------------------------------------------------------------------
   Forgot & reset password
   -------------------------------------------------------------------------- */

function bindForgotPassword() {
  const dialog = qs("#forgot-dialog");
  const openButton = qs("#forgot-password");
  const form = qs("#forgot-form");
  if (!dialog || !openButton || !form) return;

  bindErrorClear(form);

  openButton.addEventListener("click", () => {
    clearAuthAlert();
    clearFormErrors(form);
    if (typeof dialog.showModal === "function") dialog.showModal();
  });

  qs("#forgot-close", dialog)?.addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFormErrors(form);

    const emailInput = qs("#forgot-email", form);
    const email = emailInput.value.trim();
    const submit = qs("#forgot-submit", form);

    if (!validateEmail(email)) {
      setFieldError(emailInput, "Masukkan email yang valid.");
      return;
    }

    if (!isSupabaseConfigured) {
      dialog.close();
      showToast(
        "Mode demo aktif: gunakan password apa pun (min. 6 karakter) untuk masuk.",
        "info"
      );
      return;
    }

    setButtonLoading(submit, true, "Mengirim...");

    try {
      if (!supabase) throw new Error("Layanan autentikasi belum siap.");

      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: new URL("index.html", location.href).href,
      });

      if (error) throw error;

      dialog.close();
      showAuthAlert(
        "Jika email terdaftar, link reset password sudah dikirim. Cek inbox dan folder spam Anda.",
        "success"
      );
    } catch (error) {
      showToast(mapAuthError(error), "error");
    } finally {
      setButtonLoading(submit, false);
    }
  });
}

function bindResetPassword() {
  const dialog = qs("#reset-dialog");
  const form = qs("#reset-form");
  if (!dialog || !form) return;

  bindErrorClear(form);
  qs("#reset-close", dialog)?.addEventListener("click", () => dialog.close());

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const passwordInput = qs("#reset-password", form);
    const confirmInput = qs("#reset-confirm", form);
    const password = passwordInput.value;
    const confirm = confirmInput.value;

    clearFormErrors(form);

    if (password.length < 6) {
      setFieldError(passwordInput, "Password minimal 6 karakter.");
      return;
    }

    if (confirm !== password) {
      setFieldError(confirmInput, "Konfirmasi password tidak sama.");
      return;
    }

    const submit = qs("#reset-submit", form);
    setButtonLoading(submit, true, "Menyimpan...");

    try {
      if (!supabase) throw new Error("Layanan autentikasi belum siap.");

      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      await supabase.auth.signOut();
      dialog.close();
      switchTab("login", { updateHash: false, keepAlert: true });
      showAuthAlert(
        "Password berhasil diperbarui. Silakan masuk dengan password baru Anda.",
        "success"
      );
    } catch (error) {
      showAuthAlert(mapAuthError(error), "error");
    } finally {
      setButtonLoading(submit, false);
    }
  });
}

/* --------------------------------------------------------------------------
   Demo mode
   -------------------------------------------------------------------------- */

function bindDemo() {
  const fillButton = qs("#fill-demo");
  if (!fillButton) return;

  fillButton.addEventListener("click", () => {
    qs("#login-email").value = DEMO_EMAIL;
    qs("#login-password").value = DEMO_PASSWORD;
    showAuthAlert(
      'Akun demo sudah diisi. Klik tombol "Masuk" untuk melihat dashboard.',
      "info"
    );
    qs("#login-submit")?.focus();
  });
}

function getDemoAccount() {
  try {
    const raw = localStorage.getItem(DEMO_ACCOUNT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function buildDemoProfile(email) {
  const local = email
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

  return {
    id: "demo-user",
    nama_lengkap: local || "Siswa Demo",
    email,
    role: "siswa",
    kelas: "XI TKR 1",
    koin: 1250,
    xp: 1420,
    level: 4,
    status: "aktif",
  };
}

/* --------------------------------------------------------------------------
   Kelas options
   -------------------------------------------------------------------------- */

async function populateKelas() {
  const select = qs("#register-kelas");
  if (!select) return;

  const fallback = ["XI TKR 1", "XI TKR 2"];

  const applyOptions = (items) => {
    select.innerHTML =
      '<option value="" selected disabled>Pilih kelas</option>' +
      items
        .map(
          (item) =>
            `<option value="${escapeHtml(item.value)}">${escapeHtml(
              item.label
            )}</option>`
        )
        .join("");
  };

  if (!isSupabaseConfigured || !supabase) {
    applyOptions(fallback.map((nama) => ({ value: nama, label: nama })));
    return;
  }

  try {
    const { data, error } = await supabase
      .from("kelas")
      .select("id, nama")
      .eq("tingkat", "XI")
      .order("nama");

    if (error) throw error;

    if (data && data.length) {
      applyOptions(data.map((kelas) => ({ value: kelas.id, label: kelas.nama })));
    } else {
      applyOptions(fallback.map((nama) => ({ value: nama, label: nama })));
    }
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memuat kelas:", error);
    applyOptions(fallback.map((nama) => ({ value: nama, label: nama })));
  }
}

/* --------------------------------------------------------------------------
   Existing session / email confirmation / recovery
   -------------------------------------------------------------------------- */

async function handleExistingSession() {
  if (!isSupabaseConfigured || !supabase) return;

  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  const isRecovery = hashParams.get("type") === "recovery";
  const hashError = hashParams.get("error_description");

  if (hashError) {
    showAuthAlert(decodeURIComponent(hashError.replaceAll("+", " ")), "error");
    return;
  }

  let session = null;

  try {
    const { data, error } = await withTimeout(
      supabase.auth.getSession(),
      SESSION_TIMEOUT_MS,
      "Pemuatan sesi"
    );

    if (error) throw error;
    session = data.session;
  } catch (error) {
    console.warn("[ChassisLearnAr] Gagal memeriksa sesi:", error);
    showAuthAlert(
      "Sesi sebelumnya tidak dapat diperiksa. Silakan masuk kembali.",
      "error"
    );
    return;
  }

  if (isRecovery) {
    if (session) {
      const dialog = qs("#reset-dialog");
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    } else {
      showAuthAlert(
        "Link reset password tidak valid atau sudah kedaluwarsa. Silakan minta link baru.",
        "error"
      );
    }
    return;
  }

  if (session) {
    const welcome =
      location.hash.includes("access_token") ||
      new URLSearchParams(location.search).has("verified");
    redirectToDashboard(welcome);
    return;
  }

  supabase.auth.onAuthStateChange((event, nextSession) => {
    if (event === "SIGNED_IN" && nextSession) {
      const welcome =
        location.hash.includes("access_token") ||
        new URLSearchParams(location.search).has("verified");
      redirectToDashboard(welcome);
    }
  });
}

/* --------------------------------------------------------------------------
   URL messages
   -------------------------------------------------------------------------- */

function handleUrlMessages() {
  const params = new URLSearchParams(location.search);

  if (params.get("error") === "nonaktif") {
    showAuthAlert(
      "Akun Anda sedang dinonaktifkan. Hubungi guru untuk mengaktifkan kembali.",
      "error"
    );
  }

  if (params.get("error") === "sesi") {
    showAuthAlert(
      "Sesi tidak dapat diperiksa atau sudah berakhir. Silakan masuk kembali.",
      "error"
    );
  }

  if (params.has("verified")) {
    showAuthAlert(
      "Email berhasil diverifikasi. Silakan masuk untuk melanjutkan.",
      "success"
    );
  }
}

/* --------------------------------------------------------------------------
   Helpers
   -------------------------------------------------------------------------- */

function redirectToDashboard(welcome = false) {
  if (redirecting) return;
  redirecting = true;
  location.replace(`dashboard.html${welcome ? "?welcome=1" : ""}`);
}

function authErrorText(error) {
  if (!error) return "";
  if (typeof error === "string") return error.toLowerCase();
  return `${error.code || ""} ${error.message || ""}`.toLowerCase();
}

function isEmailNotConfirmedError(error) {
  const text = authErrorText(error);
  return (
    text.includes("email_not_confirmed") ||
    text.includes("email not confirmed")
  );
}

function isAlreadyRegisteredError(error) {
  const text = authErrorText(error);
  return (
    text.includes("user_already_exists") ||
    text.includes("user already registered") ||
    text.includes("email_exists")
  );
}

function isRateLimitError(error) {
  const text = authErrorText(error);
  return (
    error?.status === 429 ||
    text.includes("over_email_send_rate_limit") ||
    text.includes("rate limit") ||
    text.includes("too many requests") ||
    text.includes("over_request_rate_limit")
  );
}

function mapAuthError(error) {
  const text = authErrorText(error);
  const fallback = typeof error === "string" ? error : error?.message || "";

  // Batas email bawaan Supabase (2 email/jam) dibedakan dari rate limit umum.
  if (
    text.includes("over_email_send_rate_limit") ||
    text.includes("email rate limit exceeded")
  ) {
    return "Email verifikasi belum bisa dikirim karena batas email bawaan Supabase (maksimal 2 email/jam). Tunggu sekitar satu jam lalu coba lagi. Untuk pemakaian nyata, guru/admin perlu mengaktifkan SMTP kustom.";
  }

  if (
    text.includes("email_address_not_authorized") ||
    text.includes("email address not authorized")
  ) {
    return "Email tujuan belum diizinkan oleh server email Supabase. Tanpa SMTP kustom, verifikasi hanya bisa dikirim ke email anggota project. Hubungi guru/admin.";
  }

  if (
    error?.status === 429 ||
    text.includes("over_request_rate_limit") ||
    text.includes("too many requests") ||
    text.includes("rate limit")
  ) {
    return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  }

  if (
    text.includes("invalid_credentials") ||
    text.includes("invalid login credentials")
  ) {
    return "Email atau password salah.";
  }

  if (
    text.includes("email_not_confirmed") ||
    text.includes("email not confirmed")
  ) {
    return "Email belum diverifikasi. Cek inbox Anda atau kirim ulang email verifikasi dari panel di atas.";
  }

  if (
    text.includes("user_already_exists") ||
    text.includes("user already registered") ||
    text.includes("email_exists")
  ) {
    return "Email sudah terdaftar. Silakan masuk, atau gunakan tombol Lupa password.";
  }

  if (
    text.includes("weak_password") ||
    text.includes("password should be at least") ||
    text.includes("password is too weak")
  ) {
    return "Password terlalu lemah. Gunakan minimal 6 karakter.";
  }

  if (
    text.includes("same_password") ||
    text.includes("should be different from the old password")
  ) {
    return "Password baru harus berbeda dari password sebelumnya.";
  }

  if (text.includes("signup_disabled") || text.includes("signup is disabled")) {
    return "Pendaftaran akun sedang dinonaktifkan.";
  }

  if (
    text.includes("email_provider_disabled") ||
    text.includes("email logins are disabled")
  ) {
    return "Pendaftaran dan masuk lewat email sedang dinonaktifkan.";
  }

  if (
    text.includes("unable to validate email") ||
    text.includes("validation_failed")
  ) {
    return "Format email tidak valid.";
  }

  if (
    text.includes("failed to fetch") ||
    text.includes("networkerror") ||
    text.includes("load failed")
  ) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet lalu coba lagi.";
  }

  return fallback || "Terjadi kesalahan. Silakan coba lagi.";
}

init().catch((error) => {
  console.error("[ChassisLearnAr] Auth init error:", error);
  showAuthAlert(
    "Terjadi kesalahan saat memuat halaman. Muat ulang halaman lalu coba lagi.",
    "error"
  );
});
