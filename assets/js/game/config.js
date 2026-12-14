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
