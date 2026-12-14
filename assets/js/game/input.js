/* ==========================================================================
   ChassisLearnAr — Game input
   Keyboard dan tombol sentuh gas/rem.
   ========================================================================== */

const GAS_KEYS = new Set(["ArrowRight", "KeyD"]);
const BRAKE_KEYS = new Set(["ArrowLeft", "KeyA"]);
const PAUSE_KEYS = new Set(["Escape", "KeyP"]);

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

export function createInput({ onPause } = {}) {
  const state = { gas: false, brake: false };
  const pedals = {
    gas: document.querySelector("#pedal-gas"),
    brake: document.querySelector("#pedal-brake"),
  };
  const activePointers = new Map();

  function setState(kind, active) {
    state[kind] = active;
    const pedal = pedals[kind];
    if (pedal) {
      pedal.classList.toggle("is-pressed", active);
      pedal.setAttribute("aria-pressed", String(active));
    }
  }

  function reset() {
    activePointers.clear();
    setState("gas", false);
    setState("brake", false);
  }

  Object.entries(pedals).forEach(([kind, pedal]) => {
    if (!pedal) return;

    pedal.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      activePointers.set(event.pointerId, kind);
      setState(kind, true);
      try {
        pedal.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture tidak kritis; event up tetap menonaktifkan pedal.
      }
    });

    const release = (event) => {
      const boundKind = activePointers.get(event.pointerId);
      if (!boundKind) return;
      activePointers.delete(event.pointerId);
      const stillPressed = [...activePointers.values()].includes(boundKind);
      setState(boundKind, stillPressed);
    };

    pedal.addEventListener("pointerup", release);
    pedal.addEventListener("pointercancel", release);
    pedal.addEventListener("lostpointercapture", release);
    pedal.addEventListener("contextmenu", (event) => event.preventDefault());
  });

  function onKeyDown(event) {
    if (isTypingTarget(event.target)) return;

    if (GAS_KEYS.has(event.code)) {
      event.preventDefault();
      setState("gas", true);
      return;
    }

    if (BRAKE_KEYS.has(event.code)) {
      event.preventDefault();
      setState("brake", true);
      return;
    }

    if (PAUSE_KEYS.has(event.code) && !event.repeat) {
      event.preventDefault();
      onPause?.();
    }
  }

  function onKeyUp(event) {
    if (isTypingTarget(event.target)) return;

    if (GAS_KEYS.has(event.code)) {
      event.preventDefault();
      setState("gas", false);
      return;
    }

    if (BRAKE_KEYS.has(event.code)) {
      event.preventDefault();
      setState("brake", false);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) reset();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", onVisibilityChange);

  return {
    state,
    reset,
    destroy() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", reset);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    },
  };
}
