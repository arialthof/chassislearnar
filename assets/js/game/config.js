/* ==========================================================================
   ChassisLearnAr — Chassis Garage configuration
   Parameter gameplay terpusat agar dapat disesuaikan dan diuji.
   ========================================================================== */

export const GAME_CONFIG = Object.freeze({
  pxPerMeter: 22,
  simulationStep: 1 / 60,
  maxSimulationSteps: 5,

  maxSpeed: 26,
  maxReverse: 6,
  gravity: 1000,
  engineAccel: 780,
  brakeAccel: 1050,
  reverseAccel: 320,
  rollResist: 45,
  airTorque: 3.4,
  maxAirSpin: 3.6,

  wheelBaseHalf: 82,
  wheelRadius: 35,
  flipAngle: 1.25,
  flipDuration: 1,

  maxUpgradeLevel: 5,
  maxTotalUpgradeLevel: 20,

  cameraFollowSpeed: 5.5,
  cameraTopRatio: 0.24,
  cameraBottomRatio: 0.74,

  launchGrace: 0.18,
  landingDustThreshold: 220,

  checkpoints: [100, 500, 1000, 2000, 5000],
  fuelPickupMeters: [250, 750, 1250, 2250, 3500],
  fuelPickupAmount: 25,

  entryFee: 50,
  starterCoins: 500,
  coinIntervalMeters: 50,
  coinValue: 5,
  newBestBonus: 50,
  coinQuizReward: 100,

  terrainDifficulty: {
    startScale: 0.8,
    maxScale: 1.55,
    growEveryMeters: 900,
  },
});

export function clampLevel(value) {
  return Math.min(
    GAME_CONFIG.maxUpgradeLevel,
    Math.max(0, Math.floor(Number(value) || 0))
  );
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
