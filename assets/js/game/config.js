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
  coastDecel: 130,
  coastDrag: 0.11,
  coastGravityFactor: 0.12,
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
  fuelPickupMeters: [
    300, 600, 900, 1200, 1500, 1800, 2100, 2400,
    2700, 3000, 3300, 3600, 3900, 4200, 4500, 4800,
  ],
  fuelPickupAmount: 35,
  fuelConsumptionMultiplier: 2.8,

  entryFee: 50,
  starterCoins: 500,
  coinIntervalMeters: 50,
  coinValueMin: 1,
  coinValueMax: 10,
  newBestBonus: 50,
  coinQuizReward: 100,

  terrainDifficulty: {
    startScale: 0.55,
    maxScale: 1.55,
    growEveryMeters: 650,
    startFlatMeters: 45,
    startBlendMeters: 150,
    macroMeters: 46,
    macroAmplitude: 182,
    midMeters: 21,
    midAmplitude: 36,
    detailMeters: 9.5,
    detailAmplitude: 11,
  },

  rockObstacles: {
    enabled: true,
    startMeters: 90,
    spacingMeters: 34,
    jitterMeters: 7,
    chance: 0.55,
    minRadius: 10,
    maxRadius: 17,
    pickupClearanceMeters: 6,
    checkpointClearanceMeters: 5,
    maxSlopeRadians: 1,
    speedFactorSmall: 0.91,
    speedFactorLarge: 0.84,
    bounceMin: 95,
    bounceMax: 145,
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
