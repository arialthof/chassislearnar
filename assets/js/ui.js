/* ==========================================================================
   ChassisLearnAr — Shared UI helpers
   ========================================================================== */

export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) =>
  Array.from(root.querySelectorAll(selector));

/* --------------------------------------------------------------------------
   Timeout
   -------------------------------------------------------------------------- */

export function withTimeout(promise, ms, label = "Permintaan") {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = window.setTimeout(() => {
      const error = new Error(
        `${label} melebihi batas waktu ${Math.round(ms / 1000)} detik.`
      );
      error.name = "TimeoutError";
      reject(error);
    }, ms);
  });

  return Promise.race([promise, timeout]).finally(() =>
    window.clearTimeout(timer)
  );
}

/* --------------------------------------------------------------------------
   Icons
   -------------------------------------------------------------------------- */

export function initLucide() {
  if (window.lucide && typeof window.lucide.createIcons === "function") {
    window.lucide.createIcons({
      attrs: { "stroke-width": 2 },
    });
  }
}

/* --------------------------------------------------------------------------
   Toasts
   -------------------------------------------------------------------------- */

const TOAST_ICONS = {
  success: "circle-check",
  error: "circle-alert",
  warning: "alert-triangle",
  info: "info",
};

export function showToast(message, type = "info", duration = 3800) {
  let stack = qs("#toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "toast-stack";
    stack.id = "toast-stack";
    document.body.append(stack);
  }

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.setAttribute("role", type === "error" ? "alert" : "status");
  toast.innerHTML = `
    <span class="toast__icon"><i data-lucide="${
      TOAST_ICONS[type] || TOAST_ICONS.info
    }"></i></span>
    <div></div>
  `;
  toast.querySelector("div").textContent = message;
  stack.append(toast);
  initLucide();

  const remove = () => {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 220);
  };

  const timer = window.setTimeout(remove, duration);
  toast.addEventListener("click", () => {
    window.clearTimeout(timer);
    remove();
  });
}

/* --------------------------------------------------------------------------
   Button loading state
   -------------------------------------------------------------------------- */

export function setButtonLoading(button, isLoading, loadingText = "Memproses...") {
  if (!button) return;

  if (isLoading) {
    if (!button.dataset.originalHtml) {
      button.dataset.originalHtml = button.innerHTML;
    }
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.innerHTML = `<span class="btn__spinner" aria-hidden="true"></span><span>${loadingText}</span>`;
  } else {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    if (button.dataset.originalHtml) {
      button.innerHTML = button.dataset.originalHtml;
      delete button.dataset.originalHtml;
      initLucide();
    }
  }
}

/* --------------------------------------------------------------------------
   Password visibility
   -------------------------------------------------------------------------- */

export function initPasswordToggles(root = document) {
  qsa(".toggle-password", root).forEach((button) => {
    if (button.dataset.bound === "true") return;
    button.dataset.bound = "true";

    button.addEventListener("click", () => {
      const wrapper = button.closest(".input-wrap");
      const input = wrapper ? wrapper.querySelector("input") : null;
      if (!input) return;

      const isPassword = input.type === "password";
      input.type = isPassword ? "text" : "password";
      button.setAttribute(
        "aria-label",
        isPassword ? "Sembunyikan password" : "Tampilkan password"
      );
      button.innerHTML = `<i data-lucide="${isPassword ? "eye-off" : "eye"}"></i>`;
      initLucide();
    });
  });
}

/* --------------------------------------------------------------------------
   Formatting
   -------------------------------------------------------------------------- */

export function getGreeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}

export function getInitials(name = "") {
  const parts = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2);

  if (!parts.length) return "?";
  return parts.map((part) => part[0].toUpperCase()).join("");
}

export function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "0";
  return new Intl.NumberFormat("id-ID").format(number);
}

export function relativeTime(dateValue) {
  if (!dateValue) return "";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";

  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);

  if (minutes < 1) return "Baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;

  const days = Math.round(hours / 24);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;

  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function firstName(name = "") {
  const clean = String(name).trim();
  if (!clean) return "Siswa";
  return clean.split(/\s+/)[0];
}

/* --------------------------------------------------------------------------
   Form helpers
   -------------------------------------------------------------------------- */

export function validateEmail(value = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(String(value).trim());
}

export function setFieldError(input, message) {
  const field = input.closest(".field");
  if (!field) return;

  field.classList.add("has-error");
  const error = field.querySelector(".field-error");
  if (error) error.textContent = message;
  input.setAttribute("aria-invalid", "true");
}

export function clearFieldError(input) {
  const field = input.closest(".field");
  if (!field) return;

  field.classList.remove("has-error");
  input.removeAttribute("aria-invalid");
}

export function clearFormErrors(form) {
  qsa(".field", form).forEach((field) => field.classList.remove("has-error"));
  qsa("[aria-invalid]", form).forEach((input) =>
    input.removeAttribute("aria-invalid")
  );
}

export function bindErrorClear(form) {
  qsa("input, select, textarea", form).forEach((input) => {
    input.addEventListener("input", () => clearFieldError(input));
    input.addEventListener("change", () => clearFieldError(input));
  });
}

/* --------------------------------------------------------------------------
   Avatar
   -------------------------------------------------------------------------- */

export function renderAvatar(element, profile) {
  if (!element || !profile) return;

  if (profile.avatar_url) {
    element.innerHTML = "";
    const image = document.createElement("img");
    image.src = profile.avatar_url;
    image.alt = profile.nama_lengkap || "Avatar";
    element.append(image);
    return;
  }

  element.textContent = getInitials(profile.nama_lengkap || "Siswa");
}

/* --------------------------------------------------------------------------
   Dropdown
   -------------------------------------------------------------------------- */

export function initDropdown(trigger, dropdown) {
  if (!trigger || !dropdown) return;

  const close = () => {
    dropdown.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
  };

  trigger.addEventListener("click", (event) => {
    event.stopPropagation();
    const isOpen = dropdown.classList.toggle("is-open");
    trigger.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", (event) => {
    if (!dropdown.contains(event.target) && !trigger.contains(event.target)) {
      close();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}

/* --------------------------------------------------------------------------
   Sidebar (mobile drawer)
   -------------------------------------------------------------------------- */

export function initSidebar() {
  const sidebar = qs("#sidebar");
  const overlay = qs("#sidebar-overlay");
  const openButton = qs("#sidebar-toggle");
  const closeButton = qs("#sidebar-close");

  if (!sidebar || !overlay) return;

  const open = () => {
    sidebar.classList.add("is-open");
    overlay.classList.add("is-open");
    document.body.classList.add("is-locked");
    openButton?.setAttribute("aria-expanded", "true");
  };

  const close = () => {
    sidebar.classList.remove("is-open");
    overlay.classList.remove("is-open");
    document.body.classList.remove("is-locked");
    openButton?.setAttribute("aria-expanded", "false");
  };

  openButton?.addEventListener("click", open);
  closeButton?.addEventListener("click", close);
  overlay.addEventListener("click", close);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });

  qsa(".nav-item", sidebar).forEach((item) => {
    item.addEventListener("click", () => {
      if (window.matchMedia("(max-width: 1023px)").matches) close();
    });
  });
}

/* --------------------------------------------------------------------------
   "Coming soon" links
   -------------------------------------------------------------------------- */

export function initSoonLinks(root = document) {
  qsa("[data-soon]", root).forEach((element) => {
    if (element.dataset.soonBound === "true") return;
    element.dataset.soonBound = "true";

    element.addEventListener("click", (event) => {
      event.preventDefault();
      const label = element.dataset.soon || "Fitur ini";
      showToast(
        `${label} segera hadir. Fokus saat ini ada di halaman login dan dashboard.`,
        "info"
      );
    });
  });
}
