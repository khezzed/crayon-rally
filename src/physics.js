// High-Speed Arcade Driving, Distinct Vehicle Class Stats, Jump Ramp Airtime, Painted Boost Pads,
// Smarter Pickup/Trap-Aware AI with Light Rubber-Banding, Destructible Props & Two-Way Civilian Traffic!
import { v, sin, cos, clamp, damp, wrapAngle } from './math.js';
import { WHEEL_RADIUS } from './car.js';
import { CORRIDOR_LIMIT } from './track.js';

export const TOTAL_LAPS = 3;

const DEFAULT_TUNING = { topSpeedMult: 1.0, accelMult: 1.0, driftMult: 1.0, gripMult: 1.0, weightMass: 1.0 };

export function createCarState({ id, name, isPlayer, swatch, tuning, startSample, lateralOffset, trackIdx, aiProfile }) {
  const pos = startSample.pos
    .clone()
    .addScaledVector(startSample.right, lateralOffset);
  pos.y = startSample.pos.y + lateralOffset * startSample.right.y;

  const yaw = Math.atan2(startSample.tangent.x, startSample.tangent.z);

  return {
    id,
    name,
    isPlayer,
    swatch,
    tuning: tuning || DEFAULT_TUNING,
    pos,
    yaw,
    vf: 0,
    vl: 0,
    airY: 0,
    airVy: 0,
    airRoll: 0,
    airRollVel: 0,
    didBarrelRoll: false,
    onRamp: false,
    activeRampType: null,
    activeRampSpinDir: 0,
    justLaunched: false,
    justBarrelLaunched: false,
    justCliffLaunched: false,
    justLanded: false,
    justBarrelLanded: false,
    justCliffLanded: false,
    didCliffJump: false,
    fellInGap: false,
    gapRespawnTimer: 0,
    padCooldown: 0,
    padJustHit: false,
    shiftPopTimer: 0,
    steerVisual: 0,
    wheelRot: 0,
    roadPitch: 0,
    roadRoll: 0,
    pitch: 0,
    roll: 0,
    heave: 0,
    braking: false,
    drifting: false,
    driftDir: 0,
    driftEntry: 0,
    driftCharge: 0,
    driftTier: 0,
    driftVisualSlip: 0,
    onIce: false,
    boostTimer: 0,
    boostTier: 0,
    boostJustFired: 0,
    onSidewalk: false,
    onCurb: false,
    offRoad: false,
    wrongWay: false,
    hitBump: 0,
    crashShake: 0,
    // Weapon & Power-Up state
    heldItem: null,
    itemAmmo: 0,
    fireCooldown: 0,
    pendingItem: null,
    rouletteTimer: 0,
    shieldTimer: 0,
    highlighterTimer: 0,
    spinOutTimer: 0,
    invulnTimer: 0,
    spinVisual: 0,
    aiItemDelay: 1.8,
    mesh: null,
    trackIdx,
    u: startSample.u,
    prevU: startSample.u,
    lap: 1,
    checkpointMask: 0,
    raceProgress: startSample.u - (startSample.u > 0.8 ? 1 : 0),
    lapStartTime: 0,
    lapTimes: [],
    bestLap: Infinity,
    finished: false,
    finishTime: 0,
    ai: aiProfile || null,
  };
}

// Two-way everyday civilian street traffic spread across all 4 lanes in Free City Drive!
export function createTrafficCar({ id, name, swatch, track, sampleIdx, dir, laneLat, cruiseSpeed }) {
  const s = track.samples[sampleIdx];
  const pos = s.pos.clone().addScaledVector(s.right, laneLat);
  pos.y = s.pos.y + laneLat * s.right.y;
  const yaw = Math.atan2(s.tangent.x * dir, s.tangent.z * dir);

  return {
    id,
    name,
    isTraffic: true,
    swatch,
    pos,
    yaw,
    vf: cruiseSpeed,
    vl: 0,
    dir,
    laneLat,
    cruiseSpeed,
    steerVisual: 0,
    wheelRot: 0,
    roadPitch: 0,
    roadRoll: 0,
    pitch: 0,
    roll: 0,
    heave: 0,
    braking: false,
    boostTimer: 0,
    boostTier: 0,
    wreckTimer: 0,
    spinVel: 0,
    knockVx: 0,
    knockVz: 0,
    justHit: false,
    trackIdx: sampleIdx,
  };
}

export function stepTrafficCar(tc, track, colliders, dt, t) {
  tc.justHit = false;
  const N = track.samples.length;
  const q = track.sampleClosest(tc.pos, tc.trackIdx);
  tc.trackIdx = q.index;

  if (tc.wreckTimer > 0) {
    tc.wreckTimer = Math.max(0, tc.wreckTimer - dt);
    tc.pos.x += tc.knockVx * dt;
    tc.pos.z += tc.knockVz * dt;
    tc.knockVx = damp(tc.knockVx, 0, 2.6, dt);
    tc.knockVz = damp(tc.knockVz, 0, 2.6, dt);
    tc.yaw = wrapAngle(tc.yaw + tc.spinVel * dt);
    tc.spinVel = damp(tc.spinVel, 0, 2.2, dt);
    tc.roll = damp(tc.roll, clamp(tc.spinVel * 0.08, -0.25, 0.25), 8, dt);
    tc.vf = Math.hypot(tc.knockVx, tc.knockVz) * 0.5;
    tc.wheelRot += (tc.vf * dt) / WHEEL_RADIUS;

    const qW = track.sampleClosest(tc.pos, tc.trackIdx);
    tc.trackIdx = qW.index;
    const maxLat = qW.isBridge ? track.roadHalfWidth + 0.85 : CORRIDOR_LIMIT;
    if (Math.abs(qW.lateral) > maxLat) {
      const sign = Math.sign(qW.lateral);
      tc.pos.addScaledVector(qW.right, -sign * (Math.abs(qW.lateral) - maxLat));
      tc.knockVx *= -0.45;
      tc.knockVz *= -0.45;
    }
    resolveCarVsBuildings(tc, colliders, true);
    tc.pos.y = damp(tc.pos.y, qW.isBridge ? qW.roadY : track.groundHeightAt(tc.pos.x, tc.pos.z, tc.trackIdx), 20, dt);
    return;
  }

  const lookAhead = 12 * tc.dir;
  const targetIdx = ((q.index + lookAhead) % N + N) % N;
  const sAhead = track.samples[targetIdx];
  // Never let civilian traffic float across an open canyon cliff gap!
  if (q.isGap || sAhead.isGap) {
    const safeIdx = ((q.index + tc.dir * 34) % N + N) % N;
    const safeS = track.samples[safeIdx];
    tc.pos.copy(safeS.pos).addScaledVector(safeS.right, tc.laneLat);
    tc.pos.y = safeS.pos.y + tc.laneLat * safeS.right.y;
    tc.yaw = Math.atan2(safeS.tangent.x * tc.dir, safeS.tangent.z * tc.dir);
    tc.trackIdx = safeIdx;
    return;
  }
  const targetPt = sAhead.pos.clone().addScaledVector(sAhead.right, tc.laneLat);

  const dx = targetPt.x - tc.pos.x;
  const dz = targetPt.z - tc.pos.z;
  const desiredYaw = Math.atan2(dx, dz);
  const yawErr = wrapAngle(desiredYaw - tc.yaw);

  tc.yaw = wrapAngle(tc.yaw + clamp(yawErr * 3.8, -2.6, 2.6) * dt);
  tc.vf = damp(tc.vf, tc.cruiseSpeed, 2.4, dt);

  const fx = sin(tc.yaw);
  const fz = cos(tc.yaw);
  tc.pos.x += fx * tc.vf * dt;
  tc.pos.z += fz * tc.vf * dt;

  const q2 = track.sampleClosest(tc.pos, tc.trackIdx);
  tc.trackIdx = q2.index;
  tc.pos.y = damp(tc.pos.y, q2.roadY, 20, dt);

  tc.steerVisual = damp(tc.steerVisual, clamp(yawErr * 1.1, -0.4, 0.4), 10, dt);
  tc.wheelRot += (tc.vf * dt) / WHEEL_RADIUS;

  const headingDot = fx * q2.tangent.x + fz * q2.tangent.z;
  tc.roadPitch = damp(tc.roadPitch, -Math.asin(clamp(q2.tangent.y * headingDot, -0.4, 0.4)), 10, dt);
  tc.roadRoll = damp(tc.roadRoll, 0, 10, dt);
  tc.pitch = damp(tc.pitch, 0, 10, dt);
  tc.roll = damp(tc.roll, clamp(yawErr * 0.14, -0.1, 0.1), 8, dt);
  tc.heave = Math.sin(t * 28 + tc.id * 3) * 0.008;
}

export function wreckTrafficCar(tc, vx, vz, spinStrength = 6.5) {
  tc.wreckTimer = 2.6;
  tc.knockVx = vx;
  tc.knockVz = vz;
  tc.spinVel = (Math.random() < 0.5 ? 1 : -1) * spinStrength;
  tc.heave = 0.28;
  tc.justHit = true;
}

export function stepCarPhysics(
  car,
  input,
  track,
  colliders,
  dt,
  raceTime,
  racingActive,
  freeDrive = false,
  wetness = 0,
  settings = null,
  aiContext = null
) {
  car.boostJustFired = 0;
  car.justLaunched = false;
  car.justBarrelLaunched = false;
  car.justCliffLaunched = false;
  car.justLanded = false;
  car.justBarrelLanded = false;
  car.justCliffLanded = false;
  car.fellInGap = false;
  car.padJustHit = false;
  car.padCooldown = Math.max(0, (car.padCooldown || 0) - dt);
  car.shiftPopTimer = Math.max(0, (car.shiftPopTimer || 0) - dt);
  car.hitBump = Math.max(0, car.hitBump - dt * 3.8);
  car.crashShake = Math.max(0, car.crashShake - dt * 3.5);

  if (car.gapRespawnTimer > 0) {
    car.gapRespawnTimer -= dt;
    car.vf *= Math.exp(-3.5 * dt);
    car.vl *= Math.exp(-3.5 * dt);
    if (car.gapRespawnTimer <= 0) {
      const targetIdx = typeof track.cliffApproachIdx === 'number'
        ? track.cliffApproachIdx
        : (car.trackIdx - 28 + track.samples.length) % track.samples.length;
      const s = track.samples[targetIdx];
      car.pos.copy(s.pos);
      car.yaw = Math.atan2(s.tangent.x, s.tangent.z);
      car.vf = 26;
      car.vl = 0;
      car.airY = 0;
      car.airVy = 0;
      car.didCliffJump = false;
      car.trackIdx = targetIdx;
    }
    return;
  }

  const tun = car.tuning || DEFAULT_TUNING;
  const q = track.sampleClosest(car.pos, car.trackIdx);
  car.trackIdx = q.index;

  const absLat = q.absLateral;
  const wasSidewalk = car.onSidewalk;
  car.onCurb = absLat > track.roadHalfWidth - 0.15 && absLat <= track.roadHalfWidth + track.curbWidth + 0.1;
  car.onSidewalk = absLat > track.roadHalfWidth + track.curbWidth + 0.1 && absLat <= track.sidewalkOuter + 0.5;
  car.offRoad = absLat > track.sidewalkOuter + 0.5;

  if ((car.onSidewalk || car.offRoad) && !wasSidewalk && Math.abs(car.vf) > 12 && car.airY < 0.2) {
    car.heave = Math.max(car.heave, 0.14);
  }

  const fx = sin(car.yaw);
  const fz = cos(car.yaw);
  const rx = -cos(car.yaw);
  const rz = sin(car.yaw);

  let throttle = 0;
  let brake = 0;
  let steer = 0;
  let driftBtn = false;

  if (racingActive) {
    if (car.isPlayer && !car.finished && !car.aiControlled) {
      throttle = input.throttle;
      brake = input.brake;
      steer = input.steer;
      driftBtn = input.drift;
    } else {
      const aiCtrl = computeAiControl(car, track, q, raceTime, aiContext);
      throttle = aiCtrl.throttle;
      brake = aiCtrl.brake;
      steer = aiCtrl.steer;
      driftBtn = aiCtrl.drift;
    }
  }

  // Handle weapon spin-out state
  if (car.spinOutTimer > 0) {
    car.spinOutTimer = Math.max(0, car.spinOutTimer - dt);
    car.spinVisual += dt * 11.5;
    throttle = 0.15;
    steer = 0;
    driftBtn = false;
  } else {
    car.spinVisual = damp(car.spinVisual, 0, 14, dt);
  }

  car.braking = brake > 0.15 && car.vf > 3.0;

  // ---- Distinct Class-Tuned Arcade Engine & 3-Tier Boost Limits ----
  if (car.boostTimer > 0) {
    car.boostTimer = Math.max(0, car.boostTimer - dt);
    if (car.boostTimer === 0) car.boostTier = 0;
  }
  const isBoosting = car.boostTimer > 0;
  const isHighlighter = car.highlighterTimer > 0;
  const boostMult = isHighlighter ? 1.38 : isBoosting ? 1.16 + car.boostTier * 0.055 : 1.0;

  // Light, fair rubber-banding for AI rivals in Race mode so 3-lap races stay tense!
  let rubberBand = 1.0;
  if (!car.isPlayer && !freeDrive && aiContext && Number.isFinite(aiContext.playerProgress)) {
    const gap = car.raceProgress - aiContext.playerProgress;
    if (gap < -0.05) rubberBand = clamp(1.0 + (-gap - 0.05) * 0.28, 1.0, 1.06);
    else if (gap > 0.08) rubberBand = clamp(1.0 - (gap - 0.08) * 0.22, 0.955, 1.0);
  }

  const baseMaxSpeed = (car.isPlayer ? 74.0 : car.ai.topSpeed * rubberBand) * tun.topSpeedMult;
  const surfaceMult = isHighlighter || car.airY > 0.2 ? 1.0 : car.offRoad ? 0.80 : car.onSidewalk ? 0.90 : 1.0;
  const maxSpeed = baseMaxSpeed * boostMult * surfaceMult;

  const accel = (isHighlighter ? 96.0 : isBoosting ? 78.0 : 56.0) * tun.accelMult * (car.offRoad && !isHighlighter ? 0.78 : 1.0);
  if (throttle > 0.02 && car.airY < 0.25) {
    const speedFactor = clamp(1 - (car.vf / maxSpeed) * 0.62, 0.18, 1.0);
    car.vf += throttle * accel * speedFactor * dt;
  }
  if (brake > 0.02 && car.airY < 0.25) {
    if (car.vf > 2.0) car.vf -= brake * 66.0 * dt;
    else car.vf -= brake * 26.0 * dt;
  }

  const drag = car.airY > 0.25 ? 0.04 : car.offRoad ? 1.05 : car.onSidewalk ? 0.42 : throttle > 0.05 ? 0.11 : 0.72;
  car.vf -= car.vf * drag * dt;
  car.vf = clamp(car.vf, -20.0, maxSpeed);

  // ---- Smooth Mario-Kart / Burnout Arcade Powerslide (Progressive Entry, Playful Hop, Rewarding Mini-Turbo!) ----
  const canDrift = car.vf > 12.0 && car.airY < 0.25;
  if (driftBtn && canDrift && (Math.abs(steer) > 0.05 || car.drifting)) {
    if (!car.drifting) {
      car.drifting = true;
      car.driftDir = Math.sign(steer);
      car.driftEntry = 0.0;
      // Gentle playful kart hop instead of jarring instant sideways teleport!
      car.heave = 0.16;
    }
    car.driftEntry = clamp((car.driftEntry || 0) + dt * 4.4, 0, 1);
  } else {
    if (car.drifting) {
      if (car.driftTier > 0 && car.vf > 12) {
        const durations = [0, 0.95, 1.45, 2.05];
        car.boostTimer = Math.max(car.boostTimer, durations[car.driftTier]);
        car.boostTier = car.driftTier;
        car.boostJustFired = car.driftTier;
      }
      car.drifting = false;
      car.driftDir = 0;
      car.driftEntry = 0;
      car.driftCharge = 0;
      car.driftTier = 0;
    }
  }

  // Deterministic icy patches on Frostpine Snow so the winter track has its own slippery mechanical identity!
  let onIce = false;
  if (track.hasSnow && car.airY < 0.25 && !car.offRoad && !car.onSidewalk) {
    if (track.icePatches && track.icePatches.length > 0) {
      for (let i = 0; i < track.icePatches.length; i++) {
        const ip = track.icePatches[i];
        const dx = car.pos.x - ip.pos.x;
        const dz = car.pos.z - ip.pos.z;
        if (dx * dx + dz * dz < ip.r * ip.r) {
          onIce = true;
          break;
        }
      }
    } else {
      // Smooth wave of slippery packed-ice zones along Frostpine's track progress `u`
      const wave = Math.sin(q.u * Math.PI * 14.0);
      if (wave > 0.72 && Math.abs(q.lateral) < track.roadHalfWidth * 0.88) onIce = true;
    }
  }
  car.onIce = onIce;

  if (car.drifting) {
    const deepCarve = steer * car.driftDir > 0.15 ? 1.42 : 0.95;
    car.driftCharge = clamp(car.driftCharge + dt * 0.78 * deepCarve * tun.driftMult, 0, 1);
    car.driftTier = car.driftCharge >= 0.88 ? 3 : car.driftCharge >= 0.52 ? 2 : car.driftCharge >= 0.20 ? 1 : 0;
  }

  // ---- Steering & Silky Progressive Drift Cornering Dynamics ----
  const speedRatio = clamp(Math.abs(car.vf) / 12.0, 0, 1);
  const reverseSign = car.vf >= -0.2 ? 1 : -1;
  const highSpeedCalm = car.drifting
    ? 1.0
    : 1 - clamp((Math.abs(car.vf) - 36) / 98, 0, 0.34);
  const sens = car.isPlayer && settings ? clamp(settings.steerSensitivity ?? 1.0, 0.45, 1.8) : 1.0;
  const driftStyle = car.isPlayer && settings ? settings.driftStyle : 'standard';
  const driftTurnMult = (driftStyle === 'snappy' ? 1.18 : driftStyle === 'smooth' ? 0.86 : 1.0) * tun.driftMult;
  const airSteerScale = car.airY > 0.25 ? 0.22 : 1.0;
  const entryEase = car.drifting ? (car.driftEntry * car.driftEntry * (3 - 2 * car.driftEntry)) : 0;

  let turnCommand = steer * sens;
  let driftInto = 0;
  if (car.drifting && car.driftDir !== 0) {
    // Steer INTO the drift to carve tight corners; ease off to glide wide; counter-steer to straighten smoothly!
    driftInto = clamp(steer * sens, -1.2, 1.2) * car.driftDir;
    const arcStrength = clamp(0.42 + driftInto * 0.95, -0.30, 1.52);
    const blendedTarget = car.driftDir * arcStrength * driftTurnMult;
    turnCommand = turnCommand + (blendedTarget - turnCommand) * entryEase;

    if (driftInto > 0.2 && car.vf > 48 && car.highlighterTimer <= 0) {
      car.vf = damp(car.vf, 46, 3.2 * clamp(driftInto, 0.25, 1.0), dt);
    }
  }

  // Smooth ramp from normal turn rate (2.35) up to playful kart drift rate (3.65) — zero sudden snap!
  const normalRate = 2.35 * (0.94 + tun.driftMult * 0.06);
  const baseTurnRate = car.drifting ? normalRate + (3.65 - normalRate) * entryEase : normalRate;
  const yawDelta = -turnCommand * baseTurnRate * speedRatio * highSpeedCalm * reverseSign * airSteerScale * dt;
  car.yaw = wrapAngle(car.yaw + yawDelta);

  const cy = cos(yawDelta);
  const sy = sin(yawDelta);
  const oldVf = car.vf;
  const oldVl = car.vl;

  if (car.drifting) {
    car.vf = oldVf * Math.max(0.975, cy);
    const iceGlide = onIce ? 0.88 : 1.0;
    car.vl = oldVl * cy * (onIce ? 0.88 : 0.78);
    // Gentle progressive inward apex pull so the slide arcs smoothly like Mario Kart
    const targetApexPull = (driftInto > 0.05 ? car.driftDir * 4.8 * clamp(driftInto, 0, 1.1) : 0) * entryEase * iceGlide;
    car.vl = damp(car.vl, targetApexPull, onIce ? 6.5 : 10.5, dt);
    car.vl = clamp(car.vl, -8.5, 8.5);
  } else {
    car.vf = oldVf * cy - oldVl * sy * 0.62;
    car.vl = oldVf * sy * (onIce ? 0.62 : 0.44) + oldVl * cy;
    const rainSlip = 1.0 - wetness * 0.14;
    const iceSlip = onIce ? 0.36 : 1.0;
    const lateralGrip = (car.airY > 0.25 ? 1.2 : car.offRoad ? 6.8 : 11.4 * tun.gripMult) * rainSlip * iceSlip;
    car.vl = damp(car.vl, 0, lateralGrip, dt);
    car.vl = clamp(car.vl, -20.0, 20.0);
  }

  // Smooth, natural tail-out visual powerslide angle (zero instant sideways whip!)
  const targetSlip = car.drifting ? -car.driftDir * (0.20 + clamp(Math.abs(turnCommand) * 0.10, 0, 0.15)) * entryEase : 0;
  car.driftVisualSlip = damp(car.driftVisualSlip || 0, targetSlip, car.drifting ? 7.8 : 10.5, dt);

  // ---- Integrate World Position ----
  let vx = fx * car.vf + rx * car.vl;
  let vz = fz * car.vf + rz * car.vl;
  car.pos.x += vx * dt;
  car.pos.z += vz * dt;

  // ---- Painted Chalk Boost Pads ----
  if (racingActive && car.padCooldown <= 0 && car.airY < 0.65 && track.boostPads) {
    for (let i = 0; i < track.boostPads.length; i++) {
      const pad = track.boostPads[i];
      const dx = car.pos.x - pad.pos.x;
      const dz = car.pos.z - pad.pos.z;
      if (dx * dx + dz * dz > 64) continue;
      const along = dx * pad.tangent.x + dz * pad.tangent.z;
      const across = dx * pad.right.x + dz * pad.right.z;
      if (Math.abs(along) < pad.halfL && Math.abs(across) < pad.halfW) {
        car.boostTimer = Math.max(car.boostTimer, 1.05);
        car.boostTier = Math.max(car.boostTier, 2);
        car.vf = Math.max(car.vf, maxSpeed * 1.08);
        car.padCooldown = 0.7;
        car.padJustHit = true;
        break;
      }
    }
  }

  // ---- Collisions: Bridge Parapets, Real Building OBBs, Corridor Seal & Canal Protection ----
  const q2 = track.sampleClosest(car.pos, car.trackIdx);
  car.trackIdx = q2.index;

  if (q2.isBridge) {
    const bridgeLimit = track.roadHalfWidth + 0.85;
    if (Math.abs(q2.lateral) > bridgeLimit) {
      const sign = Math.sign(q2.lateral);
      const excess = Math.abs(q2.lateral) - bridgeLimit;
      car.pos.addScaledVector(q2.right, -sign * excess);
      const outSpeed = (vx * q2.right.x + vz * q2.right.z) * sign;
      if (outSpeed > 0.5) {
        vx -= 1.35 * outSpeed * q2.right.x * sign;
        vz -= 1.35 * outSpeed * q2.right.z * sign;
        car.vf = vx * fx + vz * fz;
        car.vl = vx * rx + vz * rz;
        car.hitBump = Math.max(car.hitBump, clamp(outSpeed / 22, 0.4, 1.0));
        car.crashShake = Math.max(car.crashShake, clamp(outSpeed / 26, 0.25, 0.9));
      }
    }
  } else {
    resolveCarVsBuildings(car, colliders, false, fx, fz, rx, rz);

    const q3 = track.sampleClosest(car.pos, car.trackIdx);
    car.trackIdx = q3.index;
    if (Math.abs(q3.lateral) > CORRIDOR_LIMIT) {
      const sign = Math.sign(q3.lateral);
      const excess = Math.abs(q3.lateral) - CORRIDOR_LIMIT;
      car.pos.addScaledVector(q3.right, -sign * excess);
      vx = fx * car.vf + rx * car.vl;
      vz = fz * car.vf + rz * car.vl;
      const outSpeed = (vx * q3.right.x + vz * q3.right.z) * sign;
      if (outSpeed > 0.5) {
        vx -= 1.32 * outSpeed * q3.right.x * sign;
        vz -= 1.32 * outSpeed * q3.right.z * sign;
        vx *= 0.84;
        vz *= 0.84;
        car.vf = vx * fx + vz * fz;
        car.vl = vx * rx + vz * rz;
        car.hitBump = Math.max(car.hitBump, clamp(outSpeed / 22, 0.4, 1.0));
        car.crashShake = Math.max(car.crashShake, clamp(outSpeed / 24, 0.3, 0.9));
      }
    }

    if (track.isInWater && track.isInWater(car.pos.x, car.pos.z, 1.8)) {
      const toRoad = v().subVectors(q3.center, car.pos);
      toRoad.y = 0;
      toRoad.divideScalar(toRoad.length() || 1);
      car.pos.x += toRoad.x * 2.2;
      car.pos.z += toRoad.z * 2.2;
      car.vf *= 0.45;
      car.vl *= 0.3;
      car.hitBump = Math.max(car.hitBump, 0.8);
    }
  }

  // ---- World-Space Canyon Cliff Launch Ramps & Valley Chasm Gap Physics! ----
  const baseGroundY = q2.isBridge ? q2.roadY : track.groundHeightAt(car.pos.x, car.pos.z, car.trackIdx);
  const wasOnRamp = car.onRamp;
  const prevRampType = car.activeRampType;
  const prevRampSpinDir = car.activeRampSpinDir;
  car.onRamp = false;
  let rampPitchTarget = null;
  let rampRollTarget = null;

  if (track.ramps && track.ramps.length > 0) {
    for (let i = 0; i < track.ramps.length; i++) {
      const rp = track.ramps[i];
      const dx = car.pos.x - rp.pos.x;
      const dz = car.pos.z - rp.pos.z;
      const maxR = Math.hypot(rp.width * 0.5, rp.length * 0.5) + 4.5;
      if (dx * dx + dz * dz > maxR * maxR) continue;
      const along = dx * rp.tangent.x + dz * rp.tangent.z;
      const across = dx * rp.right.x + dz * rp.right.z;
      if (Math.abs(across) <= rp.width * 0.52 && along >= -rp.length * 0.5 && along <= rp.length * 0.5 + 0.9) {
        const frac = clamp((along + rp.length * 0.5) / rp.length, 0, 1);
        const fCurve = Math.pow(frac, 1.24);
        const latFrac = clamp((across + rp.width * 0.5) / rp.width, 0, 1);
        const endH = rp.hL + (rp.hR - rp.hL) * latFrac;
        const deckH = fCurve * endH;
        const rampSurfaceY = (rp.baseY ?? rp.pos.y) + deckH;
        if (car.pos.y <= rampSurfaceY + 1.55) {
          const forwardDot = fx * rp.tangent.x + fz * rp.tangent.z;
          car.pos.y = rampSurfaceY;
          car.airY = Math.max(0.02, rampSurfaceY - baseGroundY);
          car.onRamp = true;
          car.activeRampType = rp.type;
          car.activeRampSpinDir = rp.spinDir || 0;
          const avgH = (rp.hL + rp.hR) * 0.5;
          const slope = (1.24 * Math.pow(Math.max(0.18, frac), 0.24) * avgH) / rp.length;
          if (forwardDot > 0.25 && car.vf > 6) {
            if (rp.type === 'cliff') {
              // Pure momentum-driven canyon cliff jump: gather speed (~150+ km/h) to clear the valley chasm!
              car.airVy = clamp(car.vf * slope * 1.18, 0, 18.2);
            } else {
              car.airVy = Math.max(car.airVy, car.vf * slope * 1.48 + 4.5);
            }
          }
          rampPitchTarget = -Math.atan2(slope * rp.length, rp.length) * Math.sign(forwardDot || 1);
          if (rp.type === 'barrel') {
            rampRollTarget = Math.atan2(fCurve * (rp.hR - rp.hL), rp.width);
          }
        }
        break;
      }
    }
  }

  if (wasOnRamp && !car.onRamp) {
    if (prevRampType === 'cliff' && car.vf > 12) {
      car.justLaunched = true;
      car.justCliffLaunched = true;
      car.didCliffJump = true;
    } else if (car.airVy > 4.0 && car.vf > 18) {
      car.justLaunched = true;
      if (prevRampType === 'barrel' && prevRampSpinDir !== 0) {
        car.justBarrelLaunched = true;
        car.didBarrelRoll = true;
        car.airVy = Math.max(car.airVy, 19.5);
        car.airRollVel = prevRampSpinDir * 6.8;
      }
    }
  }

  // World-space airborne arc (cleanly handles soaring high over deep canyon valley chasms!)
  const isAirborneNow = !car.onRamp && (car.pos.y > baseGroundY + 0.12 || car.airVy > 0.1);
  if (isAirborneNow) {
    car.airVy -= 24.5 * dt;
    car.pos.y += car.airVy * dt;

    if (Math.abs(car.airRollVel) > 0.1) {
      car.airRoll += car.airRollVel * dt;
      const curAir = Math.max(0, car.pos.y - baseGroundY);
      const timeToLand = car.airVy < 0 ? Math.max(0.05, curAir / Math.max(4, -car.airVy)) : 0.9;
      if (timeToLand < 0.28) {
        const nearestTurn = Math.round(car.airRoll / (Math.PI * 2)) * Math.PI * 2;
        car.airRoll = damp(car.airRoll, nearestTurn, 14, dt);
        car.airRollVel = damp(car.airRollVel, 0, 10, dt);
      }
    }

    if (car.pos.y <= baseGroundY) {
      car.pos.y = baseGroundY;
      car.airY = 0;
      car.airRoll = 0;
      car.airRollVel = 0;

      if (q2.isGap && baseGroundY < q2.roadY - 4.0) {
        car.fellInGap = true;
        car.gapRespawnTimer = 0.85;
        car.vf *= 0.22;
        car.vl *= 0.2;
        car.hitBump = 1.0;
        car.crashShake = 0.85;
        car.didCliffJump = false;
      } else if (car.airVy < -5.2) {
        car.justLanded = true;
        car.heave = -0.26;
        car.pitch = 0.11;
        car.crashShake = Math.max(car.crashShake, 0.42);
        if (car.didCliffJump) {
          car.justCliffLanded = true;
          car.didCliffJump = false;
          car.boostTimer = Math.max(car.boostTimer, 1.35);
          car.boostTier = Math.max(car.boostTier, 2);
        } else if (car.didBarrelRoll) {
          car.justBarrelLanded = true;
          car.didBarrelRoll = false;
          car.boostTimer = Math.max(car.boostTimer, 1.65);
          car.boostTier = Math.max(car.boostTier, 3);
        } else {
          car.boostTimer = Math.max(car.boostTimer, 0.85);
          car.boostTier = Math.max(car.boostTier, 2);
        }
      }
      car.didBarrelRoll = false;
      car.didCliffJump = false;
      car.airVy = 0;
    } else {
      car.airY = Math.max(0, car.pos.y - baseGroundY);
    }
  } else if (!car.onRamp) {
    car.airY = 0;
    car.airRoll = damp(car.airRoll || 0, 0, 14, dt);
    car.airRollVel = 0;
    car.pos.y = damp(car.pos.y, baseGroundY, 22, dt);
  }

  // Wrong-way check ONLY in Race mode — NEVER in Free City Drive!
  const headingDot = fx * q2.tangent.x + fz * q2.tangent.z;
  car.wrongWay = racingActive && !freeDrive && car.isPlayer && absLat < CORRIDOR_LIMIT && headingDot < -0.35 && car.vf > 6;

  // ---- 3D Slope, Airtime Pitch & Suspension Articulation ----
  const targetSteerVis = -steer * 0.44;
  car.steerVisual = damp(car.steerVisual, targetSteerVis, 14, dt);
  car.wheelRot += (car.vf * dt) / WHEEL_RADIUS;

  if (rampPitchTarget !== null) {
    car.roadPitch = damp(car.roadPitch, rampPitchTarget, 16, dt);
    car.roadRoll = damp(car.roadRoll, rampRollTarget !== null ? rampRollTarget : 0, 14, dt);
  } else if (car.airY > 0.15) {
    car.roadPitch = damp(car.roadPitch, clamp(-car.airVy * 0.024, -0.42, 0.28), 7, dt);
    car.roadRoll = damp(car.roadRoll, 0, 6, dt);
  } else if (absLat < track.sidewalkOuter + 2) {
    const localForwardSlope = q2.tangent.y * headingDot;
    const localSideSlope = q2.right.y * (rx * q2.right.x + rz * q2.right.z);
    car.roadPitch = damp(car.roadPitch, -Math.asin(clamp(localForwardSlope, -0.45, 0.45)), 12, dt);
    car.roadRoll = damp(car.roadRoll, Math.asin(clamp(localSideSlope, -0.35, 0.35)), 12, dt);
  } else {
    car.roadPitch = damp(car.roadPitch, 0, 8, dt);
    car.roadRoll = damp(car.roadRoll, 0, 8, dt);
  }

  const accelPitch = (car.braking ? 0.068 : 0) - (throttle > 0.1 ? 0.038 : 0) - (isBoosting ? 0.05 : 0);
  car.pitch = damp(car.pitch, accelPitch, 10, dt);

  const targetRoll = clamp(-turnCommand * speedRatio * (car.drifting ? 0.15 : 0.09) - car.vl * 0.006, -0.18, 0.18);
  car.roll = damp(car.roll, targetRoll, 9, dt);

  const rumble = car.airY > 0.15 ? 0 : (car.onCurb ? 0.05 : car.offRoad ? 0.045 : car.onSidewalk ? 0.035 : 0.005) * Math.sin(raceTime * 44 + car.id * 2) * speedRatio;
  car.heave = damp(car.heave, rumble, 16, dt);

  // ---- Strict 6-Sector Ordered Lap Checkpoints (Race Mode, supports 1-6 Laps!) ----
  const targetLaps = clamp(Math.round(aiContext?.totalLaps || TOTAL_LAPS), 1, 6);
  car.prevU = car.u;
  car.u = q2.u;

  if (racingActive && !freeDrive && !car.finished) {
    if (car.u > 0.10 && car.u < 0.26) car.checkpointMask |= 1;
    if (car.u > 0.26 && car.u < 0.42) car.checkpointMask |= 2;
    if (car.u > 0.42 && car.u < 0.58) car.checkpointMask |= 4;
    if (car.u > 0.58 && car.u < 0.74) car.checkpointMask |= 8;
    if (car.u > 0.74 && car.u < 0.92) car.checkpointMask |= 16;

    if (car.prevU > 0.84 && car.u < 0.16 && car.checkpointMask === 31) {
      const lapDuration = raceTime - car.lapStartTime;
      car.lapTimes.push(lapDuration);
      if (lapDuration < car.bestLap) car.bestLap = lapDuration;
      car.lapStartTime = raceTime;
      car.checkpointMask = 0;

      if (car.lap >= targetLaps) {
        car.finished = true;
        car.finishTime = raceTime;
      } else {
        car.lap += 1;
      }
    }
  }

  const uAdjusted = car.lap === 1 && car.checkpointMask === 0 && car.u > 0.85 ? car.u - 1.0 : car.u;
  car.raceProgress = (car.finished ? targetLaps + 1 : car.lap - 1) + uAdjusted;
}

function resolveCarVsBuildings(car, colliders, isTraffic, fx = 0, fz = 1, rx = -1, rz = 0) {
  const carR = 1.62;
  let vx = isTraffic ? car.knockVx : fx * car.vf + rx * car.vl;
  let vz = isTraffic ? car.knockVz : fz * car.vf + rz * car.vl;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = car.pos.x - c.x;
    const dz = car.pos.z - c.z;
    if (dx * dx + dz * dz > c.boundR * c.boundR) continue;

    const lx = dx * c.cosY - dz * c.sinY;
    const lz = dx * c.sinY + dz * c.cosY;
    const clx = clamp(lx, -c.halfW, c.halfW);
    const clz = clamp(lz, -c.halfD, c.halfD);
    let nlx = lx - clx;
    let nlz = lz - clz;
    const dist2 = nlx * nlx + nlz * nlz;

    if (dist2 < carR * carR) {
      const dist = Math.sqrt(dist2);
      let pen = carR - dist;
      if (dist < 1e-4) {
        const px = c.halfW - Math.abs(lx);
        const pz = c.halfD - Math.abs(lz);
        if (px < pz) {
          nlx = lx >= 0 ? 1 : -1;
          nlz = 0;
          pen = px + carR;
        } else {
          nlx = 0;
          nlz = lz >= 0 ? 1 : -1;
          pen = pz + carR;
        }
      } else {
        nlx /= dist;
        nlz /= dist;
      }

      const wnx = nlx * c.cosY + nlz * c.sinY;
      const wnz = -nlx * c.sinY + nlz * c.cosY;
      car.pos.x += wnx * pen;
      car.pos.z += wnz * pen;

      const vn = vx * wnx + vz * wnz;
      if (vn < 0) {
        const impact = -vn;
        vx -= 1.36 * vn * wnx;
        vz -= 1.36 * vn * wnz;
        vx *= 0.82;
        vz *= 0.82;

        if (isTraffic) {
          car.knockVx = vx;
          car.knockVz = vz;
        } else {
          car.vf = vx * fx + vz * fz;
          car.vl = vx * rx + vz * rz;
          if (impact > 3.5) {
            car.hitBump = Math.max(car.hitBump, clamp(impact / 22, 0.45, 1.0));
            car.crashShake = Math.max(car.crashShake, clamp(impact / 24, 0.35, 1.0));
            car.pitch = clamp(car.pitch + impact * 0.005, -0.22, 0.22);
          }
        }
      }
    }
  }
}

// Smarter AI: hunts active pickups when empty-handed, dodges nearby Pink Eraser traps & targets Boost Pads!
function computeAiControl(car, track, q, raceTime, aiContext) {
  const N = track.samples.length;
  const ai = car.ai || { topSpeed: 66.0, laneOffset: 0, lookAhead: 18 };
  const fx = sin(car.yaw), fz = cos(car.yaw);

  const weave = Math.sin(raceTime * 0.42 + car.id * 1.9) * 2.5;
  let targetLat = clamp(ai.laneOffset + weave, -track.roadHalfWidth * 0.72, track.roadHalfWidth * 0.72);

  // 1. Seek nearby active pickup when AI holds no item!
  if (!car.heldItem && car.rouletteTimer <= 0 && aiContext?.pickups) {
    let bestD = 54;
    let bestLat = null;
    for (const pk of aiContext.pickups) {
      if (!pk.active) continue;
      const dx = pk.basePos.x - car.pos.x;
      const dz = pk.basePos.z - car.pos.z;
      const ahead = dx * fx + dz * fz;
      if (ahead > 8 && ahead < bestD) {
        const latDiff = Math.abs(pk.lat - q.lateral);
        if (latDiff < 9.5) {
          bestD = ahead;
          bestLat = pk.lat;
        }
      }
    }
    if (bestLat !== null) targetLat = bestLat;
  }

  // 2. Aim for painted Chalk Boost Pads if nearby along the line!
  if (track.boostPads) {
    for (const pad of track.boostPads) {
      const dx = pad.pos.x - car.pos.x;
      const dz = pad.pos.z - car.pos.z;
      const ahead = dx * fx + dz * fz;
      if (ahead > 8 && ahead < 46 && Math.abs(pad.lat - q.lateral) < 6.5) {
        targetLat = pad.lat;
        break;
      }
    }
  }

  // 3. Dodge nearby armed Pink Eraser traps!
  if (aiContext?.traps) {
    for (const tr of aiContext.traps) {
      if (tr.armDelay > 0) continue;
      const dx = tr.pos.x - car.pos.x;
      const dz = tr.pos.z - car.pos.z;
      const ahead = dx * fx + dz * fz;
      if (ahead > 3 && ahead < 36) {
        const side = dx * q.right.x + dz * q.right.z;
        if (Math.abs(side) < 4.8) {
          const dodgeDir = q.lateral > 0 ? -1 : 1;
          targetLat = clamp(q.lateral + dodgeDir * 6.5, -track.roadHalfWidth * 0.78, track.roadHalfWidth * 0.78);
          break;
        }
      }
    }
  }

  const lookIdx = (q.index + ai.lookAhead) % N;
  const sAhead = track.samples[lookIdx];
  const targetPt = sAhead.pos.clone().addScaledVector(sAhead.right, targetLat);

  const dx = targetPt.x - car.pos.x;
  const dz = targetPt.z - car.pos.z;
  const desiredYaw = Math.atan2(dx, dz);
  const yawErr = wrapAngle(desiredYaw - car.yaw);

  const steer = clamp(-yawErr * 2.3, -1, 1);

  const farIdx = (q.index + ai.lookAhead + 10) % N;
  const curvAhead = Math.max(Math.abs(sAhead.curvature), Math.abs(track.samples[farIdx].curvature));
  let cornerSpeed = clamp(78 - curvAhead * 680, 36, ai.topSpeed);

  // Full-throttle surge when approaching a Canyon Cliff Gap Launch Ramp so AI clears the valley cleanly!
  let nearCliff = false;
  if (track.ramps) {
    for (const rp of track.ramps) {
      if (rp.type !== 'cliff') continue;
      const d2 = (rp.pos.x - car.pos.x) ** 2 + (rp.pos.z - car.pos.z) ** 2;
      if (d2 < 115 * 115) {
        nearCliff = true;
        targetLat = clamp(targetLat, -8.5, 8.5);
        cornerSpeed = Math.max(cornerSpeed, 74);
        break;
      }
    }
  }

  // Extra-spicy showcase drifting & traffic-hunting when AI bot is driving the Hero Trailer Car!
  if (car.aiControlled && aiContext?.freeDrive && aiContext?.trafficCars && aiContext.trafficCars.length > 0) {
    let bestD = 58;
    for (const tc of aiContext.trafficCars) {
      if (tc.wreckTimer > 0.2) continue;
      const dx = tc.pos.x - car.pos.x;
      const dz = tc.pos.z - car.pos.z;
      const ahead = dx * fx + dz * fz;
      if (ahead > 5 && ahead < bestD) {
        const qT = track.sampleClosest(tc.pos, tc.trackIdx);
        if (Math.abs(qT.lateral - q.lateral) < 11) {
          bestD = ahead;
          targetLat = clamp(qT.lateral, -track.roadHalfWidth * 0.8, track.roadHalfWidth * 0.8);
        }
      }
    }
  }

  const throttle = nearCliff || car.vf < cornerSpeed ? 1.0 : 0.34;
  const brake = !nearCliff && car.vf > cornerSpeed + 9.0 ? 0.65 : 0;
  const drift = Math.abs(yawErr) > (car.aiControlled ? 0.20 : 0.34) && car.vf > 32 && curvAhead > (car.aiControlled ? 0.0085 : 0.014);

  return { throttle, brake, steer, drift };
}

// Weight-aware car-to-car collisions with ZERO artificial side-by-side forward slowdown!
export function resolveCarCollisions(cars) {
  const minDist = 3.75;
  const minDist2 = minDist * minDist;

  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      if (Math.abs((a.airY || 0) - (b.airY || 0)) > 2.2) continue;
      const dx = b.pos.x - a.pos.x;
      const dz = b.pos.z - a.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 1e-4 && d2 < minDist2) {
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const nz = dz / d;

        const mA = a.tuning?.weightMass || 1.0;
        const mB = b.tuning?.weightMass || 1.0;
        const invSum = 1 / (mA + mB);
        const shareA = mB * invSum; // Heavy car gets pushed less!
        const shareB = mA * invSum;

        const overlap = (minDist - d) * 1.04;
        a.pos.x -= nx * overlap * shareA;
        a.pos.z -= nz * overlap * shareA;
        b.pos.x += nx * overlap * shareB;
        b.pos.z += nz * overlap * shareB;

        const afx = sin(a.yaw), afz = cos(a.yaw), arx = -cos(a.yaw), arz = sin(a.yaw);
        const bfx = sin(b.yaw), bfz = cos(b.yaw), brx = -cos(b.yaw), brz = sin(b.yaw);
        const avx = afx * a.vf + arx * a.vl;
        const avz = afz * a.vf + arz * a.vl;
        const bvx = bfx * b.vf + brx * b.vl;
        const bvz = bfz * b.vf + brz * b.vl;

        const relVn = (bvx - avx) * nx + (bvz - avz) * nz;
        if (relVn < 0) {
          const aFrontHit = Math.abs(afx * nx + afz * nz);
          const bFrontHit = Math.abs(bfx * nx + bfz * nz);
          const impulse = -relVn * 0.65;

          const aLatN = arx * nx + arz * nz;
          const bLatN = brx * nx + brz * nz;
          a.vl -= aLatN * Math.max(3.2, impulse) * shareA * 2.0;
          b.vl += bLatN * Math.max(3.2, impulse) * shareB * 2.0;

          if (aFrontHit > 0.68 && bFrontHit > 0.68) {
            const aFwdN = afx * nx + afz * nz;
            const bFwdN = bfx * nx + bfz * nz;
            a.vf -= aFwdN * impulse * 0.45 * shareA * 2.0;
            b.vf += bFwdN * impulse * 0.45 * shareB * 2.0;
          }
          a.hitBump = Math.max(a.hitBump, clamp(-relVn / 24, 0.25, 0.75));
          b.hitBump = Math.max(b.hitBump, clamp(-relVn / 24, 0.25, 0.75));
        }
      }
    }
  }
}

// Player vs. Civilian Traffic crash physics (Dakar Baja truck smashes traffic even harder with near-zero slowdown!)
export function resolvePlayerTrafficCollisions(player, trafficCars) {
  if ((player.airY || 0) > 2.2) return false;
  const minDist = 3.75;
  const minDist2 = minDist * minDist;
  const pfx = sin(player.yaw);
  const pfz = cos(player.yaw);
  const prx = -cos(player.yaw);
  const prz = sin(player.yaw);
  const pvx = pfx * player.vf + prx * player.vl;
  const pvz = pfz * player.vf + prz * player.vl;
  const mass = player.tuning?.weightMass || 1.0;

  let hitAny = false;
  for (let i = 0; i < trafficCars.length; i++) {
    const tc = trafficCars[i];
    const dx = tc.pos.x - player.pos.x;
    const dz = tc.pos.z - player.pos.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > 1e-4 && d2 < minDist2) {
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const nz = dz / d;
      const overlap = minDist - d;

      player.pos.x -= nx * overlap * (0.28 / mass);
      player.pos.z -= nz * overlap * (0.28 / mass);
      tc.pos.x += nx * overlap * 0.85;
      tc.pos.z += nz * overlap * 0.85;

      const speed = Math.hypot(pvx, pvz);
      const knockSpeed = Math.max(22, speed * (0.82 * Math.sqrt(mass)));
      wreckTrafficCar(
        tc,
        nx * knockSpeed + pvx * 0.38,
        nz * knockSpeed + pvz * 0.38,
        clamp(5.0 + speed * 0.13, 5.5, 13.0)
      );

      const headOn = Math.abs(pfx * nx + pfz * nz);
      if (headOn > 0.72 && player.highlighterTimer <= 0 && player.shieldTimer <= 0) {
        player.vf *= clamp(0.84 + (mass - 1.0) * 0.14, 0.82, 0.96);
      }
      player.hitBump = 0.9;
      player.crashShake = Math.max(player.crashShake, clamp(speed / 38, 0.35, 0.85));
      hitAny = true;
    }
  }
  return hitAny;
}

// Smash through destructible roadside props with ZERO slowdown!
export function resolveCarProps(car, city, onPropSmash) {
  if (!city.props || (car.airY || 0) > 1.9) return;
  const fx = sin(car.yaw), fz = cos(car.yaw);
  const vx = fx * car.vf, vz = fz * car.vf;
  for (let i = 0; i < city.props.length; i++) {
    const pr = city.props[i];
    if (pr.smashed) continue;
    const dx = pr.pos.x - car.pos.x;
    const dz = pr.pos.z - car.pos.z;
    const hitR = pr.radius + 1.6;
    if (dx * dx + dz * dz < hitR * hitR) {
      if (city.smashProp(pr, vx, vz)) {
        onPropSmash(car, pr);
      }
    }
  }
}

export function resetCarToTrack(car, track) {
  const q = track.sampleClosest(car.pos, car.trackIdx);
  car.pos.copy(q.center);
  car.pos.y = q.center.y + 0.15;
  car.yaw = Math.atan2(q.tangent.x, q.tangent.z);
  car.vf = 0;
  car.vl = 0;
  car.airY = 0;
  car.airVy = 0;
  car.onRamp = false;
  car.drifting = false;
  car.driftCharge = 0;
  car.driftTier = 0;
  car.boostTimer = 0;
  car.boostTier = 0;
}
