/* ==========================================================================
   ChassisLearnAr — Chassis Garage scene
   Renderer Canvas 2D dan update fisika lintasan.
   ========================================================================== */

import { GAME_CONFIG, clamp } from "./config.js";

const PX_PER_M = GAME_CONFIG.pxPerMeter;
const STEP = GAME_CONFIG.simulationStep;
const MAX_SPEED = GAME_CONFIG.maxSpeed;
const MAX_REVERSE = GAME_CONFIG.maxReverse;
const GRAVITY = GAME_CONFIG.gravity;
const ENGINE_ACCEL = GAME_CONFIG.engineAccel;
const BRAKE_ACCEL = GAME_CONFIG.brakeAccel;
const REVERSE_ACCEL = GAME_CONFIG.reverseAccel;
const COAST_DECEL = GAME_CONFIG.coastDecel;
const COAST_DRAG = GAME_CONFIG.coastDrag;
const COAST_GRAVITY_FACTOR = GAME_CONFIG.coastGravityFactor;
const AIR_TORQUE = GAME_CONFIG.airTorque;
const MAX_AIR_SPIN = GAME_CONFIG.maxAirSpin;
const WHEEL_BASE_HALF = GAME_CONFIG.wheelBaseHalf;
const WHEEL_RADIUS = GAME_CONFIG.wheelRadius;
const FLIP_ANGLE = GAME_CONFIG.flipAngle;
const COIN_INTERVAL_METERS = GAME_CONFIG.coinIntervalMeters;
const COIN_RNG_MODULUS = 2147483647;
const COIN_RNG_MULTIPLIER = 48271;
const lerp = (from, to, amount) => from + (to - from) * amount;
const normalizeAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const ROCK_SHAPES = [
  [
    [-1.05, 0.35],
    [-0.86, -0.35],
    [-0.34, -0.92],
    [0.26, -0.86],
    [0.88, -0.42],
    [1.06, 0.3],
  ],
  [
    [-1.0, 0.32],
    [-0.78, -0.44],
    [-0.16, -1.0],
    [0.42, -0.74],
    [0.95, -0.28],
    [1.02, 0.34],
  ],
  [
    [-1.06, 0.36],
    [-0.68, -0.6],
    [-0.08, -0.84],
    [0.52, -0.86],
    [0.92, -0.16],
    [1.0, 0.32],
  ],
];

function approachAngle(current, target, amount) {
  return current + normalizeAngle(target - current) * amount;
}

function normalizeCoinSeed(value) {
  const seed = Math.floor(Number(value) || 1);
  const seedRange = COIN_RNG_MODULUS - 1;
  return (((seed - 1) % seedRange) + seedRange) % seedRange + 1;
}

export function createScene(canvas, options = {}) {
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser tidak mendukung Canvas 2D untuk menampilkan game.");
  }
  const onEnd = typeof options.onEnd === "function" ? options.onEnd : () => {};
  const onTick = typeof options.onTick === "function" ? options.onTick : () => {};

  let width = 1;
  let height = 1;
  let dpr = 1;
  let mode = "garage";
  let running = false;
  let paused = false;
  let ended = false;
  let time = 0;
  let lastFrame = 0;
  let accumulator = 0;
  let animationId = 0;
  let input = { state: { gas: false, brake: false } };

  let distance = 0;
  let speed = 0;
  let fuel = 100;
  let wheelAngle = 0;
  let bestDistance = 0;
  let cameraY = 0;
  let carX = 0;
  let carY = 0;
  let carVX = 0;
  let carVY = 0;
  let carAngle = 0;
  let carAngVel = 0;
  let grounded = true;
  let airTime = 0;
  let flipTime = 0;
  let suspension = 0;
  let launchGrace = 0;
  let upgradeLevels = { suspensi: 0, rem: 0, kemudi: 0, roda: 0 };
  let dust = [];
  let garageMotes = [];
  let spawnTimer = 0;
  let reachedCheckpoints = new Set();
  let reachedFuelPickups = new Set();
  let runCoins = 0;
  let nextCoinMarker = COIN_INTERVAL_METERS;
  let coinRngState = 1;
  let terrainSeed = 1;
  let coinPulse = 0;
  let rockCache = new Map();
  let hitRocks = new Set();

  const state = {
    distance: 0,
    speed: 0,
    fuel: 100,
    coins: 0,
    bestDistance: 0,
  };

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */

  function setInput(nextInput) {
    input = nextInput || { state: { gas: false, brake: false } };
  }

  function setBest(value) {
    bestDistance = Math.max(0, Number(value) || 0);
    state.bestDistance = bestDistance;
  }

  function startRun({ best = 0, coinSeed = 1 } = {}) {
    bestDistance = Math.max(0, Number(best) || 0);
    coinRngState = normalizeCoinSeed(coinSeed);
    terrainSeed = normalizeCoinSeed(coinRngState * 48271 + 17);
    rockCache = new Map();
    hitRocks = new Set();
    distance = 0;
    speed = 0;
    fuel = 100;
    wheelAngle = 0;

    carX = 0;
    carAngle = surfaceSlope(0);
    carY = surfaceY(0) - WHEEL_RADIUS;
    carVX = 0;
    carVY = 0;
    carAngVel = 0;
    grounded = true;
    airTime = 0;
    flipTime = 0;
    suspension = 0;
    launchGrace = 0;
    cameraY = carY - height * 0.58;

    dust = [];
    spawnTimer = 0;
    reachedCheckpoints = new Set();
    reachedFuelPickups = new Set();
    runCoins = 0;
    nextCoinMarker = COIN_INTERVAL_METERS;
    coinPulse = 0;
    accumulator = 0;
    lastFrame = performance.now();
    mode = "run";
    running = true;
    paused = false;
    ended = false;
    time = 0;
    syncState();
    emitTick();
  }

  function setLevels(levels = {}) {
    upgradeLevels = {
      suspensi: clamp(Number(levels.suspensi) || 0, 0, 5),
      rem: clamp(Number(levels.rem) || 0, 0, 5),
      kemudi: clamp(Number(levels.kemudi) || 0, 0, 5),
      roda: clamp(Number(levels.roda) || 0, 0, 5),
    };
  }

  function pause() {
    if (!running || paused) return;
    paused = true;
    accumulator = 0;
    lastFrame = performance.now();
  }

  function resume() {
    if (!running || !paused) return;
    paused = false;
    lastFrame = performance.now();
  }

  function stop({ toGarage = false } = {}) {
    running = false;
    paused = false;
    ended = true;
    if (toGarage) {
      mode = "garage";
      dust = [];
    }
  }

  function showGarage() {
    running = false;
    paused = false;
    ended = false;
    mode = "garage";
    speed = 0;
    dust = [];
  }

  function destroy() {
    cancelAnimationFrame(animationId);
    observer?.disconnect();
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  }

  /* ------------------------------------------------------------------------
     Resize & loop
     ------------------------------------------------------------------------ */

  function resize() {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    render();
  }

  const observer =
    typeof ResizeObserver === "function" ? new ResizeObserver(resize) : null;
  observer?.observe(canvas);
  function handleVisibilityChange() {
    if (document.hidden && running && !paused) pause();
  }

  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", handleVisibilityChange);
  resize();

  lastFrame = performance.now();
  animationId = requestAnimationFrame(loop);

  function loop(now) {
    const elapsed = Math.min(
      0.1,
      Math.max(0, (now - lastFrame) / 1000)
    );
    lastFrame = now;

    if (!paused && running) {
      accumulator += elapsed;

      let steps = 0;
      while (accumulator >= STEP && steps < GAME_CONFIG.maxSimulationSteps) {
        update(STEP);
        accumulator -= STEP;
        steps += 1;
      }

      time += elapsed;
    }

    render();
    animationId = requestAnimationFrame(loop);
  }

  function update(dt) {
    if (mode === "run" && running) {
      updateRun(dt);
    } else {
      updateGarageDust(dt);
    }
  }

  function nextCoinValue() {
    coinRngState = (coinRngState * COIN_RNG_MULTIPLIER) % COIN_RNG_MODULUS;
    const range = GAME_CONFIG.coinValueMax - GAME_CONFIG.coinValueMin + 1;
    return GAME_CONFIG.coinValueMin + (coinRngState % range);
  }

  function updateRun(dt) {
    launchGrace = Math.max(0, launchGrace - dt);
    const gas = Boolean(input.state.gas);
    const brake = Boolean(input.state.brake);
    const totalLevels = Object.values(upgradeLevels).reduce(
      (sum, level) => sum + level,
      0
    );
    const efficiency = 1 / (1 + Math.min(20, totalLevels) * 0.01);
    const grip = 1 + upgradeLevels.roda * 0.1;
    const brakeForce = 1 + upgradeLevels.rem * 0.14;
    const airControl = 1 + upgradeLevels.kemudi * 0.16;
    const damping = 1 + upgradeLevels.suspensi * 0.18;
    const maxPxSpeed = MAX_SPEED * PX_PER_M;
    const prevX = carX;
    const wasGrounded = grounded;

    if (grounded) {
      const roll = Math.abs(normalizeAngle(carAngle));
      if (roll < FLIP_ANGLE) {
        carAngle = approachAngle(
          carAngle,
          surfaceSlope(carX),
          Math.min(1, dt * 14)
        );
      }

      if (gas) {
        // Tenaga mesin menyusut mendekati kecepatan maksimum.
        const headroom = Math.max(0, 1 - carVX / maxPxSpeed);
        carVX += ENGINE_ACCEL * grip * headroom * dt;
      }

      if (brake) {
        if (carVX > 4) carVX -= BRAKE_ACCEL * brakeForce * dt;
        else carVX -= REVERSE_ACCEL * dt;
      } else if (!gas) {
        // Engine braking: saat gas dilepas, kendaraan melambat bertahap
        // hingga berhenti, bukan terus meluncur dengan kecepatan lama.
        const coast = (COAST_DECEL + Math.abs(carVX) * COAST_DRAG) * dt;
        carVX =
          Math.abs(carVX) <= coast ? 0 : carVX - Math.sign(carVX) * coast;
      }

      // Komponen gravitasi sepanjang kemiringan lintasan. Saat gas dilepas,
      // engine braking menahan sebagian tarikan turunan agar kendaraan tidak
      // terus meluncur dan tetap berhenti secara perlahan.
      const gravityFactor = !gas && !brake ? COAST_GRAVITY_FACTOR : 1;
      carVX += GRAVITY * Math.sin(carAngle) * 0.9 * gravityFactor * dt;
      carVX *= Math.max(0, 1 - 0.08 * dt);
      carVX = clamp(carVX, -MAX_REVERSE * PX_PER_M, maxPxSpeed);
    } else {
      // Di udara gas/rem memutar chassis, bukan menambah kecepatan maju.
      if (gas) carAngVel -= AIR_TORQUE * airControl * dt;
      if (brake) carAngVel += AIR_TORQUE * airControl * dt;
      carAngVel *= Math.max(0, 1 - 1.15 * dt);
      carAngVel = clamp(carAngVel, -MAX_AIR_SPIN, MAX_AIR_SPIN);
      carAngle += carAngVel * dt;
      carVX *= Math.max(0, 1 - 0.045 * dt);
    }

    carVY += GRAVITY * dt;
    carX += carVX * dt;
    carY += carVY * dt;
    wheelAngle += (carVX / WHEEL_RADIUS) * dt;

    const cos = Math.cos(carAngle);
    const sin = Math.sin(carAngle);
    const frontX = carX + cos * WHEEL_BASE_HALF;
    const frontY = carY + sin * WHEEL_BASE_HALF;
    const rearX = carX - cos * WHEEL_BASE_HALF;
    const rearY = carY - sin * WHEEL_BASE_HALF;
    const frontSurface = surfaceY(frontX);
    const rearSurface = surfaceY(rearX);
    const frontPen = frontY + WHEEL_RADIUS - frontSurface;
    const rearPen = rearY + WHEEL_RADIUS - rearSurface;
    const penetration = Math.max(frontPen, rearPen);

    if (penetration > 0 && launchGrace <= 0) {
      const landingSpeed = carVY;
      const slope = Math.atan2(
        frontSurface - rearSurface,
        WHEEL_BASE_HALF * 2
      );

      carY -= penetration;

      if (!grounded) {
        const angleGap = Math.abs(normalizeAngle(carAngle - slope));
        if (angleGap < FLIP_ANGLE) {
          carAngle = approachAngle(carAngle, slope, 0.6);
        }
        carAngVel *= 0.2;
        suspension = clamp(landingSpeed / 1000, 0, 1) * damping;
        carVX *= landingSpeed > 600 ? 0.9 : 0.97;
        if (landingSpeed > GAME_CONFIG.landingDustThreshold) {
          spawnLandingDust(landingSpeed);
        }
        grounded = true;
        airTime = 0;
      }

      carVY = 0;
    } else if (grounded && penetration > -4) {
      // Roda masih sangat dekat dengan tanah; jaga kontak agar tidak bergetar.
      carY -= penetration;
      carVY = 0;
    } else if (grounded) {
      // Lintasan menurun lebih cepat dari kendaraan: mulai melayang.
      grounded = false;
      airTime = 0;
      carAngVel = clamp(carVY / 420, -1.8, 1.8);
    } else {
      airTime += dt;
    }

    if (grounded) {
      const surface = surfaceY(carX);
      const prevSurface = surfaceY(prevX);
      const followVY = clamp((surface - prevSurface) / dt, -1300, 950);

      // Cegah bagian tengah chassis menembus tanah di tanjakan tajam.
      const centerPen = carY + WHEEL_RADIUS * 0.55 - surface;
      if (centerPen > 0) carY -= centerPen;

      carVY = followVY * (wasGrounded ? 1.25 : 0.6);

      // Puncak tanjakan menjadi titik lompat alami saat kecepatan cukup.
      const aheadSlope = surfaceSlope(carX + 110);
      const currentSlope = surfaceSlope(carX);
      const cresting = aheadSlope > currentSlope + 0.035;
      if (
        Math.abs(carVX) > 320 &&
        followVY < -80 &&
        cresting
      ) {
        grounded = false;
        airTime = 0;
        launchGrace = GAME_CONFIG.launchGrace;
        carVY = Math.min(followVY * 1.45, -200 - Math.abs(carVX) * 0.3);
        carAngVel = clamp(currentSlope * 0.8, -1.1, 1.1);
      }
    }

    // Batu kecil: menghambat ringan dan memantulkan sedikit kendaraan yang
    // menapak tanah. Setiap batu hanya memberi efek sekali per run.
    const rockObstacles = GAME_CONFIG.rockObstacles;
    if (rockObstacles?.enabled && grounded && Math.abs(carVX) > 20) {
      const meterNow = carX / PX_PER_M;
      const baseIndex = Math.floor(
        (meterNow - rockObstacles.startMeters) / rockObstacles.spacingMeters
      );

      for (let index = baseIndex - 2; index <= baseIndex + 2; index += 1) {
        if (index < 0 || hitRocks.has(index)) continue;
        const rock = getRock(index);
        if (!rock) continue;

        const threshold = WHEEL_RADIUS * 0.55 + rock.radius;
        const frontClose = Math.abs(frontX - rock.x) <= threshold;
        const rearClose = Math.abs(rearX - rock.x) <= threshold;
        if (!frontClose && !rearClose) continue;

        const rockTop = surfaceY(rock.x) - rock.radius * 1.55;
        const wheelBottom = Math.min(
          frontY + WHEEL_RADIUS,
          rearY + WHEEL_RADIUS
        );
        if (wheelBottom < rockTop - 6) continue;

        hitRocks.add(index);
        const speedFactor =
          rockObstacles.speedFactorSmall -
          rock.severity *
            (rockObstacles.speedFactorSmall -
              rockObstacles.speedFactorLarge);
        carVX *= speedFactor;
        const bounce =
          rockObstacles.bounceMin +
          (rockObstacles.bounceMax - rockObstacles.bounceMin) *
            rock.severity;
        carY -= 3;
        carVY = Math.min(carVY, -bounce);
        carAngVel *= 0.4;
        grounded = false;
        airTime = 0;
        suspension = Math.max(suspension, 0.75 + rock.severity * 0.25);
        spawnRockDust(rock, rock.severity);
      }
    }

    speed = carVX / PX_PER_M;
    distance = Math.max(distance, carX / PX_PER_M);

    GAME_CONFIG.checkpoints.forEach((checkpoint) => {
      if (distance >= checkpoint && !reachedCheckpoints.has(checkpoint)) {
        reachedCheckpoints.add(checkpoint);
        onTick({
          distance,
          fuel,
          speed,
          bestDistance,
          checkpoint,
          gas: Boolean(input.state.gas),
          brake: Boolean(input.state.brake),
        });
      }
    });

    GAME_CONFIG.fuelPickupMeters.forEach((pickupMeter) => {
      if (distance >= pickupMeter && !reachedFuelPickups.has(pickupMeter)) {
        reachedFuelPickups.add(pickupMeter);
        fuel = Math.min(100, fuel + GAME_CONFIG.fuelPickupAmount);
        onTick({
          distance,
          fuel,
          speed,
          bestDistance,
          coins: runCoins,
          fuelPickup: pickupMeter,
          gas: Boolean(input.state.gas),
          brake: Boolean(input.state.brake),
        });
      }
    });

    while (distance >= nextCoinMarker) {
      const coinValue = nextCoinValue();
      runCoins += coinValue;
      coinPulse = 1;
      onTick({
        distance,
        fuel,
        speed,
        bestDistance,
        coins: runCoins,
        coinPickup: nextCoinMarker,
        coinValue,
        gas: Boolean(input.state.gas),
        brake: Boolean(input.state.brake),
      });
      nextCoinMarker += COIN_INTERVAL_METERS;
    }
    coinPulse = Math.max(0, coinPulse - dt * 2.6);

    const targetCameraY = carY - height * 0.58;
    cameraY = lerp(
      cameraY,
      targetCameraY,
      Math.min(1, dt * GAME_CONFIG.cameraFollowSpeed)
    );
    const carOnScreen = carY - cameraY;
    if (carOnScreen > height * GAME_CONFIG.cameraBottomRatio) {
      cameraY = carY - height * GAME_CONFIG.cameraBottomRatio;
    }
    if (carOnScreen < height * GAME_CONFIG.cameraTopRatio) {
      cameraY = carY - height * GAME_CONFIG.cameraTopRatio;
    }

    suspension = Math.max(0, suspension - dt * 2.4);

    const fuelBurn =
      (0.22 +
        (gas ? 0.95 : 0) +
        Math.min(1, Math.abs(speed) / MAX_SPEED) * 0.25) *
      (grounded ? 1 : 0.55) *
      efficiency *
      GAME_CONFIG.fuelConsumptionMultiplier;
    fuel = Math.max(0, fuel - fuelBurn * dt);

    const roll = Math.abs(normalizeAngle(carAngle));
    if (grounded && roll > FLIP_ANGLE) {
      flipTime += dt;
      if (flipTime > GAME_CONFIG.flipDuration) {
        finish("flip");
        return;
      }
    } else {
      flipTime = Math.max(0, flipTime - dt * 2);
    }

    updateDust(dt, gas, brake);

    if (fuel <= 0) {
      finish("fuel");
      return;
    }

    syncState();
    emitTick();
  }

  function syncState() {
    state.distance = distance;
    state.speed = speed;
    state.fuel = fuel;
    state.coins = runCoins;
    state.bestDistance = bestDistance;
  }

  function emitTick() {
    onTick({
      distance,
      fuel,
      speed,
      coins: runCoins,
      bestDistance,
      gas: Boolean(input.state.gas),
      brake: Boolean(input.state.brake),
    });
  }

  function finish(reason = "manual") {
    if (!running || ended) return;
    running = false;
    paused = false;
    ended = true;

    const finalDistance = Math.max(0, Math.floor(distance));
    if (finalDistance > bestDistance) bestDistance = finalDistance;
    syncState();

    onEnd({
      reason,
      distance: finalDistance,
      bestDistance,
      fuel: Math.floor(fuel),
      coins: runCoins,
    });
  }

  /* ------------------------------------------------------------------------
     Render
     ------------------------------------------------------------------------ */

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    if (mode === "run") {
      renderRun();
    } else {
      renderGarage();
    }
  }

  /* ------------------------------------------------------------------------
     Terrain helpers
     ------------------------------------------------------------------------ */

  function terrainNoiseHash(index, salt) {
    let hash =
      Math.imul(index | 0, 0x27d4eb2d) ^
      Math.imul(terrainSeed | 0, 0x9e3779b1) ^
      Math.imul(salt | 0, 0x85ebca6b);
    hash ^= hash >>> 15;
    hash = Math.imul(hash, 0x2c1b3c6d);
    hash ^= hash >>> 12;
    hash = Math.imul(hash, 0x297a2d39);
    hash ^= hash >>> 15;
    return (hash >>> 0) / 4294967296;
  }

  function valueNoise(meters, cellMeters, salt) {
    const position = meters / cellMeters;
    const index = Math.floor(position);
    const fraction = position - index;
    const eased =
      fraction * fraction * fraction * (fraction * (fraction * 6 - 15) + 10);
    const left = terrainNoiseHash(index, salt);
    const right = terrainNoiseHash(index + 1, salt);
    return (left + (right - left) * eased) * 2 - 1;
  }

  function terrainScaleAt(worldX) {
    const meters = Math.max(0, worldX / PX_PER_M);
    const terrain = GAME_CONFIG.terrainDifficulty;
    const blend = clamp(
      (meters - terrain.startFlatMeters) / terrain.startBlendMeters,
      0,
      1
    );
    const easedBlend = blend * blend * (3 - 2 * blend);
    if (easedBlend <= 0) return 0;
    const growth = Math.min(
      terrain.maxScale - terrain.startScale,
      (meters / terrain.growEveryMeters) * (terrain.maxScale - terrain.startScale)
    );
    return (terrain.startScale + growth) * easedBlend;
  }

  function terrainAt(worldX) {
    const terrain = GAME_CONFIG.terrainDifficulty;
    const meters = worldX / PX_PER_M;
    return (
      valueNoise(meters, terrain.macroMeters, 11) * terrain.macroAmplitude +
      valueNoise(meters, terrain.midMeters, 29) * terrain.midAmplitude +
      valueNoise(meters, terrain.detailMeters, 47) * terrain.detailAmplitude
    );
  }

  function surfaceY(worldX) {
    return terrainAt(worldX) * terrainScaleAt(worldX);
  }

  function surfaceSlope(worldX) {
    const dx = 26;
    return Math.atan2(surfaceY(worldX + dx) - surfaceY(worldX - dx), dx * 2);
  }

  function groundScreenY(worldX) {
    return surfaceY(worldX) - cameraY;
  }

  function getRock(index) {
    if (rockCache.has(index)) return rockCache.get(index);

    const rockObstacles = GAME_CONFIG.rockObstacles;
    let rock = null;

    if (rockObstacles?.enabled) {
      const baseMeter =
        rockObstacles.startMeters + index * rockObstacles.spacingMeters;
      if (terrainNoiseHash(index, 131) <= rockObstacles.chance) {
        const jitter =
          (terrainNoiseHash(index, 137) - 0.5) *
          2 *
          rockObstacles.jitterMeters;
        const meter = baseMeter + jitter;
        const worldX = meter * PX_PER_M;
        const nearPickup = GAME_CONFIG.fuelPickupMeters.some(
          (pickup) =>
            Math.abs(meter - pickup) < rockObstacles.pickupClearanceMeters
        );
        const nearCheckpoint = GAME_CONFIG.checkpoints.some(
          (checkpoint) =>
            Math.abs(meter - checkpoint) <
            rockObstacles.checkpointClearanceMeters
        );
        const tooSteep =
          Math.abs(surfaceSlope(worldX)) > rockObstacles.maxSlopeRadians;

        if (meter > 0 && !nearPickup && !nearCheckpoint && !tooSteep) {
          const sizeT = Math.pow(terrainNoiseHash(index, 139), 1.4);
          const radius =
            rockObstacles.minRadius +
            (rockObstacles.maxRadius - rockObstacles.minRadius) * sizeT;
          rock = {
            index,
            meter,
            x: worldX,
            radius,
            severity: clamp(
              (radius - rockObstacles.minRadius) /
                Math.max(0.0001, rockObstacles.maxRadius - rockObstacles.minRadius),
              0,
              1
            ),
            variant: Math.floor(terrainNoiseHash(index, 151) * 3),
          };
        }
      }
    }

    rockCache.set(index, rock);
    return rock;
  }

  /* ------------------------------------------------------------------------
     Run scene
     ------------------------------------------------------------------------ */

  function renderRun() {
    const w = width;
    const h = height;
    const cameraX = carX;
    const carScreenX = w * (w <= 820 ? 0.4 : 0.38);
    const carScreenY = carY - cameraY;
    const groundY = groundScreenY(carX);
    const baseScale = Math.min(w / 1200, h / 760);
    const portraitFactor = w < h ? 0.82 : 1;
    const scale = clamp(baseScale * portraitFactor, 0.58, 1.15);

    const gas = Boolean(input.state.gas);
    const brake = Boolean(input.state.brake);
    const moving = Math.abs(speed) > 1;
    const bob =
      (grounded
        ? Math.sin(time * 18) * 1.2 * (Math.abs(speed) / MAX_SPEED)
        : 0) +
      (grounded ? Math.sin(time * 3.2) * 0.6 : 0) +
      suspension * 5;
    const bodyPitch = grounded ? (gas ? -0.03 : brake ? 0.04 : 0) : 0;
    const airHeight = Math.max(0, carY + WHEEL_RADIUS - surfaceY(carX));
    const shadowFade = clamp(1 - airHeight / 520, 0.2, 1);
    const shadowScale = clamp(1 - airHeight / 1600, 0.55, 1);

    drawSky(cameraX, w, h);
    drawParallaxHills(cameraX, w, h);
    drawTerrain(cameraX, carScreenX, w, h);
    drawRocks(cameraX, carScreenX, w);
    drawPickups(cameraX, carScreenX, w, scale);
    drawDistanceMarkers(cameraX, carScreenX, w, h);

    // Bayangan kendaraan.
    ctx.save();
    ctx.globalAlpha = 0.24 * shadowFade;
    ctx.fillStyle = "#0a1a33";
    ctx.beginPath();
    ctx.ellipse(
      carScreenX,
      groundY + 4,
      108 * scale * shadowScale,
      15 * scale * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    drawDust(dust);

    drawCar(ctx, carScreenX, carScreenY, scale, carAngle, wheelAngle, {
      bob,
      bodyPitch,
      gas,
      brake,
      moving,
      time,
    });

    if (moving) {
      drawSpeedLines(carScreenX, carScreenY + 18 * scale, scale, speed);
    }
  }

  /* ------------------------------------------------------------------------
     Sky & background
     ------------------------------------------------------------------------ */

  function drawSky(cameraX, w, h) {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#8bd3f7");
    sky.addColorStop(0.45, "#c9ecfb");
    sky.addColorStop(0.78, "#f7e6c8");
    sky.addColorStop(1, "#f3cf9e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Matahari.
    const sunX = w * 0.74;
    const sunY = h * 0.18;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 120);
    glow.addColorStop(0, "rgba(255, 248, 205, 0.95)");
    glow.addColorStop(0.35, "rgba(255, 237, 160, 0.45)");
    glow.addColorStop(1, "rgba(255, 237, 160, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 130, sunY - 130, 260, 260);

    ctx.fillStyle = "#fff8d7";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 32, 0, Math.PI * 2);
    ctx.fill();

    drawClouds(cameraX, w, h);
    drawBirds(w, h);
  }

  function drawClouds(cameraX, w, h) {
    const drift = (cameraX * 0.035) % (w + 420);
    const clouds = [
      { x: w * 0.1, y: h * 0.16, s: 1.1, a: 0.72 },
      { x: w * 0.46, y: h * 0.1, s: 0.7, a: 0.5 },
      { x: w * 0.82, y: h * 0.23, s: 0.9, a: 0.42 },
    ];

    ctx.save();
    clouds.forEach((cloud, index) => {
      const x = ((cloud.x - drift + w + 420) % (w + 420)) - 210;
      ctx.globalAlpha = cloud.a;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.ellipse(x, cloud.y, 52 * cloud.s, 18 * cloud.s, 0, 0, Math.PI * 2);
      ctx.ellipse(
        x - 38 * cloud.s,
        cloud.y + 4 * cloud.s,
        30 * cloud.s,
        13 * cloud.s,
        0,
        0,
        Math.PI * 2
      );
      ctx.ellipse(
        x + 40 * cloud.s,
        cloud.y + 5 * cloud.s,
        34 * cloud.s,
        14 * cloud.s,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    ctx.restore();
  }

  function drawBirds(w, h) {
    ctx.save();
    ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
    ctx.lineWidth = 1.4;
    const birds = [
      [w * 0.62, h * 0.2, 5],
      [w * 0.66, h * 0.16, 3.5],
      [w * 0.7, h * 0.24, 4],
    ];
    birds.forEach(([x, y, size], index) => {
      const flap = Math.sin(time * 3 + index) * 2;
      ctx.beginPath();
      ctx.moveTo(x - size, y);
      ctx.quadraticCurveTo(x - size * 0.4, y - size * 0.8 + flap, x, y);
      ctx.quadraticCurveTo(
        x + size * 0.4,
        y - size * 0.8 - flap,
        x + size,
        y
      );
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawParallaxHills(cameraX, w, h) {
    drawHillLayer(cameraX, w, h, 0.05, h * 0.55, 46, "#8fd5c1", "#78c9b4");
    drawHillLayer(cameraX, w, h, 0.13, h * 0.62, 58, "#61b89b", "#4da88c");

    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.fillStyle = "#2f7e66";
    ctx.fillRect(0, h * 0.67, w, h * 0.33);
    ctx.restore();
  }

  function drawHillLayer(cameraX, w, h, parallax, baseY, amplitude, color, edge) {
    const offset = cameraX * parallax;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-20, h);
    for (let x = -20; x <= w + 20; x += 18) {
      const y =
        baseY +
        Math.sin((x + offset) * 0.004) * amplitude +
        Math.sin((x + offset) * 0.009 + 2) * amplitude * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w + 20, h);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, baseY - amplitude, 0, h);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, edge);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Terrain
     ------------------------------------------------------------------------ */

  function drawTerrain(cameraX, carScreenX, w, h) {
    const points = [];
    for (let x = -30; x <= w + 30; x += 12) {
      const worldX = cameraX + (x - carScreenX);
      points.push([x, groundScreenY(worldX)]);
    }

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-30, h + 30);
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(w + 30, h + 30);
    ctx.closePath();

    const groundGradient = ctx.createLinearGradient(0, h * 0.6, 0, h);
    groundGradient.addColorStop(0, "#4f9a5a");
    groundGradient.addColorStop(0.12, "#7a5a37");
    groundGradient.addColorStop(0.55, "#5f432a");
    groundGradient.addColorStop(1, "#3c2a1c");
    ctx.fillStyle = groundGradient;
    ctx.fill();
    ctx.restore();

    // Garis rumput.
    ctx.save();
    ctx.beginPath();
    points.forEach(([x, y], index) => {
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = "#6ee7a8";
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.strokeStyle = "#2f855a";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    drawGrassTufts(cameraX, carScreenX, w);
    drawGroundDetails(cameraX, carScreenX, w, h);
  }

  function drawGrassTufts(cameraX, carScreenX, w) {
    if (width < 500) return;

    const spacing = 74;
    const start = Math.floor((cameraX - carScreenX) / spacing) - 1;
    const end = Math.ceil((cameraX + w - carScreenX) / spacing) + 1;

    ctx.save();
    ctx.strokeStyle = "rgba(21, 128, 61, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";

    for (let index = start; index <= end; index += 1) {
      const worldX = index * spacing;
      const x = carScreenX + (worldX - cameraX);
      const y = groundScreenY(worldX);
      const sway = Math.sin(time * 2 + index) * 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 1);
      ctx.lineTo(x - 3 + sway, y - 7);
      ctx.moveTo(x + 2, y + 1);
      ctx.lineTo(x + 5 + sway, y - 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGroundDetails(cameraX, carScreenX, w, h) {
    const spacing = 190;
    const start = Math.floor((cameraX - carScreenX) / spacing) - 1;
    const end = Math.ceil((cameraX + w - carScreenX) / spacing) + 1;

    ctx.save();
    for (let index = start; index <= end; index += 1) {
      const worldX = index * spacing + ((index * 53) % 90);
      const x = carScreenX + (worldX - cameraX);
      const y = groundScreenY(worldX);
      const kind = Math.abs(index * 7) % 3;

      if (kind === 0) {
        ctx.fillStyle = "rgba(63, 43, 28, 0.55)";
        ctx.beginPath();
        ctx.ellipse(x, y + 14, 17, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#6b7280";
        ctx.beginPath();
        ctx.ellipse(x - 3, y + 8, 8, 5, -0.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind === 1) {
        ctx.strokeStyle = "#3f6212";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y + 2);
        ctx.lineTo(x, y - 14);
        ctx.moveTo(x - 7, y);
        ctx.quadraticCurveTo(x - 2, y - 15, x, y - 14);
        ctx.moveTo(x + 7, y);
        ctx.quadraticCurveTo(x + 2, y - 15, x, y - 14);
        ctx.stroke();
        ctx.fillStyle = "rgba(132, 204, 22, 0.28)";
        ctx.beginPath();
        ctx.ellipse(x, y - 16, 11, 7, 0.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
        ctx.beginPath();
        ctx.ellipse(x, y + 22, 9, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawRocks(cameraX, carScreenX, w) {
    const rockObstacles = GAME_CONFIG.rockObstacles;
    if (!rockObstacles?.enabled) return;

    const minMeter = (cameraX - carScreenX) / PX_PER_M - 4;
    const maxMeter = (cameraX + (w - carScreenX)) / PX_PER_M + 4;
    const startIndex = Math.max(
      0,
      Math.floor(
        (minMeter - rockObstacles.startMeters) / rockObstacles.spacingMeters
      ) - 1
    );
    const endIndex =
      Math.ceil(
        (maxMeter - rockObstacles.startMeters) / rockObstacles.spacingMeters
      ) + 1;

    for (let index = startIndex; index <= endIndex; index += 1) {
      const rock = getRock(index);
      if (!rock) continue;
      const screenX = carScreenX + (rock.x - cameraX);
      if (screenX < -60 || screenX > w + 60) continue;

      const groundY = groundScreenY(rock.x);
      const radius = rock.radius;
      const hit = hitRocks.has(index);
      const shape =
        ROCK_SHAPES[rock.variant % ROCK_SHAPES.length] || ROCK_SHAPES[0];

      ctx.save();
      ctx.translate(screenX + (hit ? 2.5 : 0), groundY);

      // Bayangan batu.
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.ellipse(2, 1.5, radius * 1.12, radius * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.rotate(hit ? 0.2 : 0);
      ctx.translate(0, -radius * 0.42);

      const gradient = ctx.createLinearGradient(0, -radius, 0, radius * 0.4);
      gradient.addColorStop(0, "#cbd5e1");
      gradient.addColorStop(0.45, "#94a3b8");
      gradient.addColorStop(1, "#475569");
      ctx.fillStyle = gradient;
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1.8;
      ctx.lineJoin = "round";
      ctx.beginPath();
      shape.forEach(([sx, sy], pointIndex) => {
        const x = sx * radius;
        const y = sy * radius;
        if (pointIndex === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Kilau dan retakan kecil agar batu terbaca sebagai rintangan.
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.ellipse(
        -radius * 0.28,
        -radius * 0.45,
        radius * 0.32,
        radius * 0.16,
        -0.45,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.globalAlpha = 0.38;
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(radius * 0.12, -radius * 0.5);
      ctx.lineTo(radius * 0.3, -radius * 0.12);
      ctx.lineTo(radius * 0.1, radius * 0.08);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPickups(cameraX, carScreenX, w, scale) {
    const viewMinMeters = (cameraX - carScreenX) / PX_PER_M - 12;
    const viewMaxMeters = (cameraX + (w - carScreenX)) / PX_PER_M + 12;

    // Koin lintasan setiap 50 m. Koin terkumpul otomatis sesuai jarak.
    const firstCoin = Math.max(
      nextCoinMarker,
      Math.ceil(viewMinMeters / COIN_INTERVAL_METERS) * COIN_INTERVAL_METERS
    );
    for (
      let meter = firstCoin;
      meter <= viewMaxMeters;
      meter += COIN_INTERVAL_METERS
    ) {
      if (meter <= 0 || meter < nextCoinMarker) continue;
      const worldX = meter * PX_PER_M;
      const x = carScreenX + (worldX - cameraX);
      if (x < -60 || x > w + 60) continue;
      const y = groundScreenY(worldX) - 56 * scale;
      drawCoin(
        x,
        y - Math.sin(time * 3 + meter * 0.04) * 3,
        time + meter * 0.02,
        scale
      );
    }

    // Jeriken bensin di titik pickup.
    GAME_CONFIG.fuelPickupMeters.forEach((meter) => {
      if (reachedFuelPickups.has(meter)) return;
      const worldX = meter * PX_PER_M;
      const x = carScreenX + (worldX - cameraX);
      if (x < -80 || x > w + 80) return;
      const y = groundScreenY(worldX);
      drawFuelPickup(x, y, scale, meter);
    });
  }

  function drawCoin(x, y, phase, scale) {
    const s = scale * 0.92;
    const spin = Math.cos(phase * 2.8);
    const squash = Math.max(0.3, Math.abs(spin));

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#0a1a33";
    ctx.beginPath();
    ctx.ellipse(0, 34 * s, 15 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.scale(squash * s, s);
    const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 27);
    glow.addColorStop(0, "rgba(253, 230, 138, 0.85)");
    glow.addColorStop(1, "rgba(253, 230, 138, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 27, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spin >= 0 ? "#fbbf24" : "#f59e0b";
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#b45309";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.strokeStyle = "#fde68a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#92400e";
    ctx.beginPath();
    for (let index = 0; index < 8; index += 1) {
      const radius = index % 2 === 0 ? 6.5 : 3;
      const angle = (index / 8) * Math.PI * 2 - Math.PI / 2;
      const px = Math.cos(angle) * radius;
      const py = Math.sin(angle) * radius;
      if (index === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFuelPickup(x, groundY, scale, meter) {
    const s = scale * 1.02;
    const bob = Math.sin(time * 2.6 + meter * 0.01) * 2.5;

    ctx.save();
    ctx.translate(x, groundY + bob);
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = "#0a1a33";
    ctx.beginPath();
    ctx.ellipse(0, 4 * s, 24 * s, 6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.scale(s, s);
    const glow = ctx.createRadialGradient(0, -34, 4, 0, -34, 50);
    glow.addColorStop(0, "rgba(248, 113, 113, 0.34)");
    glow.addColorStop(1, "rgba(248, 113, 113, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -34, 50, 0, Math.PI * 2);
    ctx.fill();

    // Badan jeriken.
    ctx.fillStyle = "#dc2626";
    roundRectPath(ctx, -18, -58, 36, 46, 7);
    ctx.fill();
    ctx.strokeStyle = "#991b1b";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Pegangan dan tutup.
    ctx.fillStyle = "#b91c1c";
    roundRectPath(ctx, -10, -68, 20, 10, 4);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    roundRectPath(ctx, 6, -76, 10, 8, 2);
    ctx.fill();

    // Label.
    ctx.fillStyle = "#fef3c7";
    roundRectPath(ctx, -14, -46, 28, 22, 4);
    ctx.fill();
    ctx.fillStyle = "#b91c1c";
    ctx.font = "800 8px 'Plus Jakarta Sans', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`+${GAME_CONFIG.fuelPickupAmount}%`, 0, -34);

    // Panah isi.
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-18, -35);
    ctx.lineTo(-26, -35);
    ctx.moveTo(-22, -39);
    ctx.lineTo(-26, -35);
    ctx.lineTo(-22, -31);
    ctx.stroke();

    // Label atas.
    ctx.fillStyle = "#7f1d1d";
    roundRectPath(ctx, -25, -92, 50, 16, 6);
    ctx.fill();
    ctx.fillStyle = "#fef2f2";
    ctx.font = "800 8px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("BENSIN", 0, -83);
    ctx.restore();
  }

  function drawDistanceMarkers(cameraX, carScreenX, w) {
    const markerSpacing = 100;
    const start = Math.max(0, Math.floor(distance / markerSpacing) - 1);
    const end = Math.ceil((distance + w / PX_PER_M) / markerSpacing) + 1;

    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "800 11px 'Plus Jakarta Sans', sans-serif";

    for (let marker = start; marker <= end; marker += 1) {
      if (marker <= 0) continue;
      const worldX = marker * markerSpacing * PX_PER_M;
      const x = carScreenX + (worldX - cameraX);
      if (x < -80 || x > w + 80) continue;

      const y = groundScreenY(worldX);
      const isCheckpoint = GAME_CONFIG.checkpoints.includes(marker * markerSpacing);
      ctx.strokeStyle = isCheckpoint ? "#0ea5e9" : "#78350f";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - 64);
      ctx.stroke();

      ctx.fillStyle = "#f59e0b";
      roundRectPath(ctx, x - 27, y - 86, 54, 25, 6);
      ctx.fill();
      ctx.strokeStyle = "#b45309";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#3f2a14";
      ctx.fillText(`${marker * markerSpacing} m`, x, y - 69);
    }
    ctx.restore();
  }

  function drawSpeedLines(carScreenX, groundY, scale, speed) {
    if (speed < 12) return;
    const alpha = clamp((speed - 12) / 18, 0, 0.35);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    for (let index = 0; index < 4; index += 1) {
      const y = groundY - 30 * scale - index * 12;
      const length = 24 + index * 8;
      const x = carScreenX - 150 * scale - ((time * 90 + index * 37) % 40);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - length, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Particles
     ------------------------------------------------------------------------ */

  function spawnRockDust(rock, severity) {
    const carScreenX = width * (width <= 820 ? 0.4 : 0.38);
    const x = carScreenX + (rock.x - carX);
    const y = groundScreenY(rock.x) - rock.radius * 0.25;
    const amount = 3 + Math.round(severity * 2);

    for (let index = 0; index < amount; index += 1) {
      dust.push({
        x: x + (Math.random() - 0.5) * rock.radius * 1.6,
        y: y + (Math.random() - 0.5) * 6,
        vx: -40 - Math.random() * 90,
        vy: -24 - Math.random() * 54,
        size: 4 + Math.random() * (5 + severity * 3),
        life: 0.35 + Math.random() * 0.3,
        maxLife: 0.65,
        color: "196, 178, 150",
      });
    }
  }

  function spawnLandingDust(strength) {
    const scale = clamp(Math.min(width / 1200, height / 760), 0.65, 1.15);
    const carScreenX = width * (width <= 820 ? 0.4 : 0.38);
    const carScreenY = carY - cameraY;
    const cos = Math.cos(carAngle);
    const sin = Math.sin(carAngle);
    const amount = Math.round(clamp(strength / 220, 2, 8));

    for (let index = 0; index < amount; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      dust.push({
        x:
          carScreenX +
          cos * side * WHEEL_BASE_HALF * scale +
          (Math.random() - 0.5) * 20,
        y:
          carScreenY +
          sin * side * WHEEL_BASE_HALF * scale +
          WHEEL_RADIUS * scale * 0.7 +
          (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 140,
        vy: -20 - Math.random() * 70,
        size: 6 + Math.random() * 8,
        life: 0.45 + Math.random() * 0.4,
        maxLife: 0.85,
        color: "216, 180, 120",
      });
    }
  }

  function updateDust(dt, gas, brake) {
    dust = dust.filter((particle) => {
      particle.life -= dt;
      if (particle.life <= 0) return false;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 18 * dt;
      return true;
    });

    if (!grounded || (!gas && !brake)) return;

    spawnTimer -= dt;
    if (spawnTimer > 0 || speed < 2) return;
    spawnTimer = 0.045;

    const scale = clamp(Math.min(width / 1200, height / 760), 0.65, 1.15);
    const carScreenX = width * (width <= 820 ? 0.4 : 0.38);
    const carScreenY = carY - cameraY;
    const cos = Math.cos(carAngle);
    const sin = Math.sin(carAngle);

    dust.push({
      x:
        carScreenX -
        cos * 86 * scale +
        (Math.random() - 0.5) * 12,
      y:
        carScreenY -
        sin * 86 * scale +
        WHEEL_RADIUS * scale * 0.7 +
        (Math.random() - 0.5) * 6,
      vx: -70 - Math.random() * 90,
      vy: -18 - Math.random() * 32,
      size: 5 + Math.random() * 9,
      life: 0.45 + Math.random() * 0.35,
      maxLife: 0.8,
      color: gas ? "216, 180, 120" : "203, 213, 225",
    });
  }

  function updateGarageDust(dt) {
    if (mode !== "garage") return;
    if (Math.random() < dt * 1.2) {
      garageMotes.push({
        x: Math.random() * width,
        y: height * (0.25 + Math.random() * 0.45),
        vx: (Math.random() - 0.5) * 5,
        vy: -2 - Math.random() * 5,
        size: 1 + Math.random() * 2.2,
        life: 3 + Math.random() * 3,
        maxLife: 6,
      });
    }

    garageMotes = garageMotes.filter((mote) => {
      mote.life -= dt;
      if (mote.life <= 0) return false;
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      return true;
    });
  }

  function drawDust(particles) {
    ctx.save();
    particles.forEach((particle) => {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1) * 0.5;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `rgba(${particle.color}, 0.75)`;
      ctx.beginPath();
      ctx.arc(
        particle.x,
        particle.y,
        particle.size * (1.4 - particle.life / particle.maxLife * 0.4),
        0,
        Math.PI * 2
      );
      ctx.fill();
    });
    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Workshop / garage scene
     ------------------------------------------------------------------------ */

  function renderGarage() {
    const w = width;
    const h = height;
    const mobile = w <= 820;

    drawWorkshopShell(w, h);

    const floorY = mobile ? h * 0.46 : h * 0.68;
    const carX = mobile ? w * 0.54 : w * 0.7;
    const carScale = mobile
      ? clamp(w / 560, 0.54, 0.82)
      : clamp(Math.min(w / 1500, h / 900), 0.82, 1.12);
    const carY = floorY - 40 * carScale;

    drawLiftPlatform(carX, floorY, carScale);

    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = "#0a1a33";
    ctx.beginPath();
    ctx.ellipse(carX, floorY + 3, 128 * carScale, 17 * carScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const idleBob = Math.sin(time * 2.1) * 1.1;
    const wheelIdle = Math.sin(time * 0.6) * 0.04;

    drawCar(ctx, carX, carY, carScale, 0, wheelIdle, {
      bob: idleBob,
      bodyPitch: 0,
      gas: false,
      brake: false,
      moving: false,
      time,
      garage: true,
    });

    drawGarageMotes();
    drawForegroundVignette(w, h);
  }

  function drawWorkshopShell(w, h) {
    const mobile = w <= 820;

    // Dinding.
    const wall = ctx.createLinearGradient(0, 0, 0, h);
    wall.addColorStop(0, "#efe0c8");
    wall.addColorStop(0.55, "#e6cfad");
    wall.addColorStop(1, "#d8b98d");
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, w, h);

    // Panel dinding vertikal.
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = "#8a6542";
    ctx.lineWidth = 1;
    const plankWidth = mobile ? 42 : 64;
    for (let x = 0; x < w; x += plankWidth) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h * 0.72);
      ctx.stroke();
    }
    ctx.restore();

    // Balok kayu atas.
    ctx.fillStyle = "#7b5233";
    ctx.fillRect(0, 0, w, mobile ? 16 : 22);
    ctx.fillStyle = "#96663f";
    ctx.fillRect(0, mobile ? 16 : 22, w, 5);

    // Pintu garasi.
    const doorW = Math.min(w * 0.52, 720);
    const doorX = w * 0.5 - doorW * 0.5;
    const doorY = mobile ? 30 : 40;
    const doorH = h * 0.48;

    ctx.save();
    ctx.fillStyle = "#d5b994";
    roundRectPath(ctx, doorX, doorY, doorW, doorH, 8);
    ctx.fill();
    ctx.fillStyle = "rgba(120, 82, 50, 0.32)";
    for (let y = doorY + 8; y < doorY + doorH; y += 16) {
      ctx.fillRect(doorX + 5, y, doorW - 10, 3);
    }
    ctx.strokeStyle = "#a98259";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();

    // Rak kiri.
    drawShelf(w * 0.035, h * 0.28, mobile ? 96 : 165, mobile ? 0.72 : 1);
    drawShelf(w * 0.78, h * 0.23, mobile ? 86 : 150, mobile ? 0.7 : 1);

    // Papan alat.
    drawToolBoard(w * (mobile ? 0.72 : 0.79), h * (mobile ? 0.42 : 0.44), mobile ? 0.64 : 1);

    // Lampu gantung.
    drawHangingLamp(w * (mobile ? 0.24 : 0.2), h * 0.28, mobile ? 0.7 : 1);
    drawHangingLamp(w * (mobile ? 0.74 : 0.62), h * 0.22, mobile ? 0.64 : 0.9);

    // Lantai.
    const floorY = mobile ? h * 0.46 : h * 0.68;
    const floor = ctx.createLinearGradient(0, floorY, 0, h);
    floor.addColorStop(0, "#b98250");
    floor.addColorStop(0.45, "#9c6439");
    floor.addColorStop(1, "#70452a");
    ctx.fillStyle = floor;
    ctx.fillRect(0, floorY, w, h - floorY);

    ctx.save();
    ctx.strokeStyle = "rgba(74, 44, 24, 0.32)";
    ctx.lineWidth = 2;
    for (let x = -w; x < w * 2; x += mobile ? 80 : 130) {
      ctx.beginPath();
      ctx.moveTo(x, floorY);
      ctx.lineTo(x + w * 0.2, h);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(70, 41, 22, 0.22)";
    for (let y = floorY + 24; y < h; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    // Ban dan peralatan di lantai.
    drawTireStack(mobile ? w * 0.1 : w * 0.11, floorY + (mobile ? 18 : 34), mobile ? 0.7 : 1);
    drawToolCart(mobile ? w * 0.9 : w * 0.91, floorY + (mobile ? 24 : 42), mobile ? 0.66 : 0.94);
  }

  function drawShelf(x, y, width, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#714a2c";
    ctx.fillRect(0, 0, width, 10);
    ctx.fillRect(0, 74, width, 10);
    ctx.fillRect(0, 148, width, 10);
    ctx.fillStyle = "#835636";
    ctx.fillRect(0, -8, 8, 170);
    ctx.fillRect(width - 8, -8, 8, 170);

    ctx.fillStyle = "#c2410c";
    roundRectPath(ctx, 12, -34, 30, 34, 4);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    roundRectPath(ctx, 48, -24, 24, 24, 3);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    roundRectPath(ctx, 78, -28, 21, 28, 3);
    ctx.fill();

    ctx.fillStyle = "#0d9488";
    roundRectPath(ctx, 12, 14, 26, 56, 4);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    roundRectPath(ctx, 46, 26, 31, 44, 5);
    ctx.fill();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(102, 58, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(102, 58, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#84cc16";
    roundRectPath(ctx, 14, 88, 24, 54, 3);
    ctx.fill();
    ctx.fillStyle = "#38bdf8";
    roundRectPath(ctx, 44, 100, 28, 42, 3);
    ctx.fill();
    ctx.fillStyle = "#eab308";
    roundRectPath(ctx, 78, 82, 30, 60, 4);
    ctx.fill();
    ctx.restore();
  }

  function drawToolBoard(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#8b5e3c";
    roundRectPath(ctx, -88, -42, 176, 84, 7);
    ctx.fill();
    ctx.strokeStyle = "#6b4428";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = "#d6d3d1";
    ctx.fillStyle = "#d6d3d1";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";

    // Kunci pas.
    ctx.beginPath();
    ctx.moveTo(-62, -20);
    ctx.lineTo(-34, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-66, -25, 8, 0.5, 4.6);
    ctx.arc(-29, 19, 8, 0.5, 4.6);
    ctx.stroke();

    // Obeng.
    ctx.beginPath();
    ctx.moveTo(-6, -26);
    ctx.lineTo(5, -3);
    ctx.stroke();
    ctx.fillStyle = "#f59e0b";
    roundRectPath(ctx, -10, -33, 10, 14, 3);
    ctx.fill();

    // Palu.
    ctx.strokeStyle = "#a8a29e";
    ctx.beginPath();
    ctx.moveTo(30, -24);
    ctx.lineTo(44, 16);
    ctx.stroke();
    ctx.fillStyle = "#57534e";
    roundRectPath(ctx, 24, -32, 26, 12, 3);
    ctx.fill();
    ctx.restore();
  }

  function drawHangingLamp(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.strokeStyle = "#4b3621";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -y + 20);
    ctx.lineTo(0, 0);
    ctx.stroke();

    const glow = ctx.createRadialGradient(0, 20, 4, 0, 20, 90);
    glow.addColorStop(0, "rgba(255, 238, 175, 0.42)");
    glow.addColorStop(1, "rgba(255, 238, 175, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 20, 90, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#475569";
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.lineTo(12, 16);
    ctx.lineTo(-12, 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath();
    ctx.ellipse(0, 16, 10, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTireStack(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    for (let index = 0; index < 3; index += 1) {
      ctx.fillStyle = index % 2 === 0 ? "#1f2937" : "#111827";
      ctx.beginPath();
      ctx.ellipse(0, -index * 17, 28, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#374151";
      ctx.beginPath();
      ctx.ellipse(0, -index * 17 - 4, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawToolCart(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#b91c1c";
    roundRectPath(ctx, -34, -48, 68, 52, 6);
    ctx.fill();
    ctx.fillStyle = "#7f1d1d";
    ctx.fillRect(-30, -18, 60, 5);
    ctx.fillRect(-30, -38, 60, 4);
    ctx.strokeStyle = "#450a0a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, 4);
    ctx.lineTo(-14, 14);
    ctx.moveTo(20, 4);
    ctx.lineTo(14, 14);
    ctx.stroke();
    ctx.restore();
  }

  function drawLiftPlatform(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#334155";
    roundRectPath(ctx, -136, -10, 272, 14, 4);
    ctx.fill();
    ctx.fillStyle = "#475569";
    roundRectPath(ctx, -120, -15, 240, 7, 3);
    ctx.fill();
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-104, 4, 18, 16);
    ctx.fillRect(86, 4, 18, 16);
    ctx.restore();
  }

  function drawGarageMotes() {
    ctx.save();
    garageMotes.forEach((mote) => {
      ctx.globalAlpha = clamp(mote.life / mote.maxLife, 0, 1) * 0.36;
      ctx.fillStyle = "#fff7d6";
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawForegroundVignette(w, h) {
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      Math.min(w, h) * 0.3,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.75
    );
    vignette.addColorStop(0, "rgba(5, 19, 39, 0)");
    vignette.addColorStop(1, "rgba(5, 19, 39, 0.34)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  /* ------------------------------------------------------------------------
     Kendaraan
     ------------------------------------------------------------------------ */

  function drawCar(c, x, y, scale, angle, wheelAngle, opts = {}) {
    const bob = opts.bob || 0;
    const pitch = opts.bodyPitch || 0;
    const gas = Boolean(opts.gas);
    const garage = Boolean(opts.garage);

    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.rotate(angle);

    // Bodi kendaraan digambar lebih dulu, roda berada di depannya agar
    // siluet off-road terbaca jelas.
    c.save();
    c.translate(0, bob);
    c.rotate(pitch);

    // Rangka bawah.
    c.fillStyle = "#1e293b";
    roundRectPath(c, -124, 3, 246, 11, 5);
    c.fill();

    // Bak mesin belakang.
    const engine = c.createLinearGradient(-122, -60, -64, -4);
    engine.addColorStop(0, "#9a3412");
    engine.addColorStop(1, "#ea580c");
    c.fillStyle = engine;
    roundRectPath(c, -124, -60, 60, 56, 10);
    c.fill();
    c.fillStyle = "#7c2d12";
    for (let index = 0; index < 4; index += 1) {
      roundRectPath(c, -118, -52 + index * 11, 38, 4, 2);
      c.fill();
    }

    // Bodi utama: dek mesin tinggi, kabin terbuka, dan kap depan.
    const body = c.createLinearGradient(-120, -70, 112, 18);
    body.addColorStop(0, "#fb923c");
    body.addColorStop(0.55, "#f97316");
    body.addColorStop(1, "#ea580c");
    c.fillStyle = body;
    c.beginPath();
    c.moveTo(-126, -24);
    c.quadraticCurveTo(-126, -54, -106, -60);
    c.lineTo(-64, -60);
    c.lineTo(-56, -48);
    c.quadraticCurveTo(-50, -36, -42, -33);
    c.lineTo(12, -33);
    c.quadraticCurveTo(26, -36, 34, -47);
    c.lineTo(78, -49);
    c.quadraticCurveTo(108, -47, 120, -28);
    c.quadraticCurveTo(128, -16, 124, -2);
    c.lineTo(118, 11);
    c.lineTo(-116, 11);
    c.quadraticCurveTo(-128, 5, -126, -24);
    c.closePath();
    c.fill();

    // Garis belt bodi.
    c.strokeStyle = "#ffedd5";
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(-112, -37);
    c.quadraticCurveTo(-20, -40, 98, -34);
    c.stroke();

    // Pintu dan gagang.
    c.fillStyle = "#ea580c";
    roundRectPath(c, -44, -34, 64, 38, 8);
    c.fill();
    c.strokeStyle = "rgba(124, 45, 18, 0.55)";
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = "#7c2d12";
    roundRectPath(c, 8, -18, 11, 3, 1.5);
    c.fill();

    // Ventilasi kap depan.
    c.fillStyle = "#c2410c";
    for (let index = 0; index < 3; index += 1) {
      roundRectPath(c, 62 + index * 11, -38, 7, 12, 2);
      c.fill();
    }

    // Cowl di bawah kaca depan.
    c.fillStyle = "#c2410c";
    roundRectPath(c, 22, -47, 22, 14, 4);
    c.fill();

    // Rak jeriken di dek belakang.
    c.strokeStyle = "#0f172a";
    c.lineWidth = 3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-116, -62);
    c.lineTo(-72, -62);
    c.moveTo(-108, -62);
    c.lineTo(-108, -54);
    c.stroke();

    drawJerrycan(c);

    // Nomor kendaraan di pintu.
    c.fillStyle = "#fff7ed";
    roundRectPath(c, -6, -20, 32, 15, 4);
    c.fill();
    c.fillStyle = "#7c2d12";
    c.font = "800 9px 'Plus Jakarta Sans', sans-serif";
    c.textAlign = "center";
    c.fillText("CG-01", 10, -9);

    // Kisi depan dan lampu.
    c.fillStyle = "#7c2d12";
    roundRectPath(c, 110, -30, 14, 24, 4);
    c.fill();
    c.fillStyle = "#9a3412";
    for (let index = 0; index < 3; index += 1) {
      c.fillRect(112, -26 + index * 7, 10, 2);
    }

    c.save();
    c.shadowColor = "rgba(250, 204, 21, 0.9)";
    c.shadowBlur = 16;
    c.fillStyle = "#fde047";
    c.beginPath();
    c.arc(120, -14, 7.5, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.fillStyle = "#ef4444";
    c.beginPath();
    c.arc(-122, -22, 5, 0, Math.PI * 2);
    c.fill();

    // Bumper depan dan belakang.
    c.fillStyle = "#334155";
    roundRectPath(c, 118, -8, 12, 24, 5);
    c.fill();
    roundRectPath(c, -136, -10, 10, 22, 4);
    c.fill();

    // Knalpot di buritan.
    c.strokeStyle = "#94a3b8";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-130, -32);
    c.lineTo(-146, -27);
    c.stroke();
    c.fillStyle = "#64748b";
    roundRectPath(c, -160, -32, 16, 11, 4);
    c.fill();

    // Roll cage.
    c.strokeStyle = "#0f172a";
    c.lineWidth = 7;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(-54, -31);
    c.lineTo(-42, -98);
    c.lineTo(16, -100);
    c.lineTo(40, -56);
    c.stroke();
    c.strokeStyle = "#f97316";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-48, -34);
    c.lineTo(-38, -93);
    c.lineTo(13, -95);
    c.lineTo(35, -55);
    c.stroke();

    // Kaca depan.
    c.fillStyle = "rgba(186, 230, 253, 0.62)";
    c.strokeStyle = "#0f172a";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(27, -63);
    c.lineTo(41, -48);
    c.lineTo(35, -35);
    c.lineTo(21, -49);
    c.closePath();
    c.fill();
    c.stroke();

    // Kursi dan pengemudi.
    c.fillStyle = "#0f172a";
    roundRectPath(c, -40, -62, 36, 31, 6);
    c.fill();
    c.fillStyle = "#334155";
    roundRectPath(c, -36, -58, 27, 16, 4);
    c.fill();

    drawDriver(c, time);

    // Setir.
    c.strokeStyle = "#0f172a";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(18, -47, 10, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(18, -37);
    c.lineTo(23, -25);
    c.stroke();

    c.restore();

    // Roda.
    drawWheel(c, -80, 0, 35, wheelAngle);
    drawWheel(c, 84, 0, 35, wheelAngle);

    // Fender tebal di atas roda.
    drawFender(c, -80, 0);
    drawFender(c, 84, 0);

    // Lengan suspensi.
    c.strokeStyle = "#334155";
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-48, 8);
    c.lineTo(-80, 0);
    c.moveTo(56, 8);
    c.lineTo(84, 0);
    c.stroke();

    // Efek gas.
    if (gas && !garage) {
      c.save();
      c.globalAlpha = 0.18 + Math.sin(time * 18) * 0.04;
      c.fillStyle = "#e2e8f0";
      for (let index = 0; index < 3; index += 1) {
        const puff = (time * 60 + index * 23) % 50;
        c.beginPath();
        c.arc(-150 - puff * 0.5, -26 - puff * 0.18, 4 + puff * 0.08, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    c.restore();
  }

  function drawJerrycan(c) {
    c.fillStyle = "#dc2626";
    roundRectPath(c, -101, -94, 24, 30, 4);
    c.fill();
    c.strokeStyle = "#991b1b";
    c.lineWidth = 1.5;
    c.stroke();

    c.fillStyle = "#b91c1c";
    roundRectPath(c, -98, -100, 18, 8, 2);
    c.fill();
    c.fillStyle = "#facc15";
    roundRectPath(c, -92, -105, 7, 6, 1.5);
    c.fill();

    c.strokeStyle = "#7f1d1d";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-96, -88);
    c.lineTo(-81, -74);
    c.moveTo(-81, -88);
    c.lineTo(-96, -74);
    c.stroke();

    c.fillStyle = "#fef3c7";
    roundRectPath(c, -96, -84, 14, 10, 2);
    c.fill();
    c.fillStyle = "#b91c1c";
    c.font = "800 6px 'Plus Jakarta Sans', sans-serif";
    c.textAlign = "center";
    c.fillText("BBM", -89, -77);
  }

  function drawFender(c, x, y) {
    c.save();
    c.fillStyle = "#c2410c";
    c.beginPath();
    c.arc(x, y, 43, Math.PI * 1.06, Math.PI * 1.94);
    c.arc(x, y, 34.5, Math.PI * 1.94, Math.PI * 1.06, true);
    c.closePath();
    c.fill();
    c.strokeStyle = "#7c2d12";
    c.lineWidth = 1.5;
    c.stroke();
    c.restore();
  }

  function drawDriver(c, time) {
    c.save();
    // Badan.
    c.fillStyle = "#1d4ed8";
    roundRectPath(c, -22, -67, 27, 30, 7);
    c.fill();
    // Lengan ke setir.
    c.strokeStyle = "#1e3a8a";
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(0, -55);
    c.lineTo(17, -48);
    c.stroke();
    // Helm.
    c.fillStyle = "#f8fafc";
    c.beginPath();
    c.arc(-4, -77, 14, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#f97316";
    c.beginPath();
    c.arc(-4, -77, 14, Math.PI * 1.04, Math.PI * 1.96);
    c.lineTo(-4, -77);
    c.closePath();
    c.fill();
    c.fillStyle = "#0f172a";
    roundRectPath(c, 2, -80, 8, 5, 2);
    c.fill();
    // Gerakan kecil saat mengemudi.
    c.globalAlpha = 0.22;
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(8, -94, 1.5 + Math.sin(time * 4) * 0.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawWheel(c, x, y, radius, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);

    // Ban.
    c.fillStyle = "#111827";
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#0b1220";
    c.lineWidth = 3;
    c.stroke();

    // Tapak ban.
    c.strokeStyle = "rgba(71, 85, 105, 0.9)";
    c.lineWidth = 2;
    for (let index = 0; index < 10; index += 1) {
      const a = (index / 10) * Math.PI * 2;
      c.beginPath();
      c.moveTo(Math.cos(a) * (radius - 3), Math.sin(a) * (radius - 3));
      c.lineTo(Math.cos(a) * (radius + 1), Math.sin(a) * (radius + 1));
      c.stroke();
    }

    // Velg.
    const rim = c.createRadialGradient(-6, -8, 2, 0, 0, radius * 0.62);
    rim.addColorStop(0, "#f8fafc");
    rim.addColorStop(0.55, "#cbd5e1");
    rim.addColorStop(1, "#64748b");
    c.fillStyle = rim;
    c.beginPath();
    c.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "#94a3b8";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
    c.stroke();

    // Jari-jari.
    c.strokeStyle = "#475569";
    c.lineWidth = 3;
    for (let index = 0; index < 5; index += 1) {
      const a = (index / 5) * Math.PI * 2;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(Math.cos(a) * radius * 0.48, Math.sin(a) * radius * 0.48);
      c.stroke();
    }

    // Hub.
    c.fillStyle = "#334155";
    c.beginPath();
    c.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#f97316";
    c.beginPath();
    c.arc(0, 0, radius * 0.08, 0, Math.PI * 2);
    c.fill();

    c.restore();
  }

  function drawSpring(c, x1, y1, x2, y2, coils, width, color) {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.beginPath();
    c.moveTo(x1, y1);

    const steps = coils * 2;
    for (let index = 1; index <= steps; index += 1) {
      const progress = index / (steps + 1);
      const y = y1 + (y2 - y1) * progress;
      const offset = index % 2 === 0 ? -7 : 7;
      c.lineTo(x1 + offset, y);
    }

    c.lineTo(x2, y2);
    c.stroke();
    c.restore();
  }

  function roundRectPath(c, x, y, w, h, radius) {
    const r = Math.min(radius, Math.abs(w) / 2, Math.abs(h) / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  return {
    setInput,
    setBest,
    setLevels,
    startRun,
    pause,
    resume,
    endRun: () => finish("manual"),
    stop,
    showGarage,
    destroy,
    getState: () => ({ ...state }),
  };
}
