/* ==========================================================================
   ChassisLearnAr — Chassis Garage run state
   State lifecycle game yang eksplisit dan dapat diaudit.
   ========================================================================== */

export const RUN_STATUS = Object.freeze({
  READY: "ready",
  RUNNING: "running",
  PAUSED: "paused",
  ENDING: "ending",
  SUBMITTED: "submitted",
  FAILED: "failed",
});

export function createRunState(initialBest = 0) {
  let state = {
    status: RUN_STATUS.READY,
    startedAt: null,
    finishedAt: null,
    submittedAt: null,
    distance: 0,
    fuel: 100,
    bestDistance: Math.max(0, Math.floor(Number(initialBest) || 0)),
    finishReason: null,
    coinsEarned: 0,
    xpEarned: 0,
  };

  function transition(nextStatus) {
    const allowed = {
      [RUN_STATUS.READY]: [RUN_STATUS.RUNNING],
      [RUN_STATUS.RUNNING]: [RUN_STATUS.PAUSED, RUN_STATUS.ENDING],
      [RUN_STATUS.PAUSED]: [RUN_STATUS.RUNNING, RUN_STATUS.ENDING],
      [RUN_STATUS.ENDING]: [RUN_STATUS.SUBMITTED, RUN_STATUS.FAILED],
      [RUN_STATUS.SUBMITTED]: [RUN_STATUS.READY],
      [RUN_STATUS.FAILED]: [RUN_STATUS.ENDING, RUN_STATUS.READY],
    };

    if (!Object.values(RUN_STATUS).includes(nextStatus)) {
      throw new Error(`Status run tidak dikenal: ${nextStatus}`);
    }

    if (!allowed[state.status]?.includes(nextStatus)) {
      return false;
    }

    state.status = nextStatus;
    return true;
  }

  return {
    snapshot() {
      return { ...state };
    },

    start() {
      if (!transition(RUN_STATUS.RUNNING)) return false;
      state.startedAt = new Date().toISOString();
      state.finishedAt = null;
      state.submittedAt = null;
      state.distance = 0;
      state.fuel = 100;
      state.finishReason = null;
      state.coinsEarned = 0;
      state.xpEarned = 0;
      return true;
    },

    pause() {
      return transition(RUN_STATUS.PAUSED);
    },

    resume() {
      return transition(RUN_STATUS.RUNNING);
    },

    update({ distance = 0, fuel = 100 } = {}) {
      state.distance = Math.max(state.distance, Math.max(0, Math.floor(distance)));
      state.fuel = Math.max(0, Math.min(100, Number(fuel) || 0));
    },

    end(reason = "manual", distance = 0, fuel = 100) {
      if (!transition(RUN_STATUS.ENDING)) return false;
      state.finishedAt = new Date().toISOString();
      state.finishReason = reason;
      state.distance = Math.max(0, Math.floor(distance));
      state.fuel = Math.max(0, Math.min(100, Number(fuel) || 0));
      state.bestDistance = Math.max(state.bestDistance, state.distance);
      return true;
    },

    submitted() {
      if (!transition(RUN_STATUS.SUBMITTED)) return false;
      state.submittedAt = new Date().toISOString();
      return true;
    },

    failed() {
      if (!transition(RUN_STATUS.FAILED)) return false;
      return true;
    },

    retrySubmit() {
      return transition(RUN_STATUS.ENDING);
    },

    reset() {
      state.status = RUN_STATUS.READY;
      state.startedAt = null;
      state.finishedAt = null;
      state.submittedAt = null;
      state.distance = 0;
      state.fuel = 100;
      state.finishReason = null;
      state.coinsEarned = 0;
      state.xpEarned = 0;
      return true;
    },

    setBest(distance) {
      state.bestDistance = Math.max(state.bestDistance, Math.floor(Number(distance) || 0));
    },

    setReward(coins = 0, xp = 0) {
      state.coinsEarned = Math.max(0, Math.floor(Number(coins) || 0));
      state.xpEarned = Math.max(0, Math.floor(Number(xp) || 0));
    },

    get status() {
      return state.status;
    },
  };
}
