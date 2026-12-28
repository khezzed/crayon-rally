// Bellview Town Grand Circuit (~6,300m 4x-scale 31m 4-lane city circuit for Crayon Rally)
// Features: 31m wide asphalt boulevards (NEVER narrowed), 12 painted chalk boost pads,
// arched canal bridge, canal harbor with bobbing boats, multi-biome terrain,
// and sculpted 2-tier 360° panoramic alpine crayon mountain ranges + hot air balloons!
import { T, pi, tau, sin, cos, v, lerp, sm, clamp } from './math.js';

const CONTROL_POINTS = [
  [-740, 3.0, 320],     // 0: Grand Boulevard Start/Finish (heading -Z north)
  [-740, 3.4, -220],    // 1: Long Grand Boulevard Straight
  [-700, 6.2, -590],    // 2: Station Curve (fast uphill right)
  [-440, 9.8, -790],    // 3: Old Town Terrace climb
  [-90, 12.2, -830],    // 4: North Ridge Straight
  [210, 13.4, -710],    // 5: Clocktower Crest (high scenic ridge!)
  [480, 11.2, -790],    // 6: Bellview Hilltop Switchback
  [740, 8.4, -580],     // 7: Skyline Descent
  [810, 5.8, -240],     // 8: Financial District Boulevard
  [540, 4.4, -80],      // 9: Market Square S-Chicane West
  [790, 3.8, 170],      // 10: Market Square S-Chicane East
  [760, 3.2, 510],      // 11: East Harbor Straight
  [590, 2.8, 760],      // 12: Harbor Hairpin
  [310, 3.4, 830],      // 13: Waterfront Embankment
  [120, 4.2, 740],      // 14: Canal Approach
  [-20, 7.6, 725],      // 15: Grand Arched Stone Canal Bridge Crest!
  [-180, 4.6, 750],     // 16: West Canal Bank
  [-390, 4.0, 845],     // 17: Riverside Park Sweeper
  [-620, 4.8, 790],     // 18: Uptown Canyon Bend
  [-790, 4.2, 620],     // 19: Uptown Hairpin!
];

export const ROAD_HALF_WIDTH = 15.5;      // 31m wide grand 4-lane city boulevard (preserved!)
export const CURB_WIDTH = 1.2;            // Apex curbs / stone gutter
export const SIDEWALK_OUTER = 20.5;       // Raised pedestrian sidewalk outer edge
export const BARRIER_LIMIT = 16.0;        // Bridge smooth boundary for larger 1.46x cars
export const CORRIDOR_LIMIT = 28.5;       // Off-road sidewalk/house-crash corridor limit (sealed at alleys!)
export const CANAL_WATER_Y = 0.45;

// Canal basin & bridge channel geometry test (scaled to 4x grand circuit!)
export function isInCanal(x, z, margin = 0) {
  const inBasin =
    x >= -95 - margin &&
    x <= 265 + margin &&
    z >= 490 - margin &&
    z <= 655 + margin;
  const inChannel =
    x >= -85 - margin &&
    x <= 45 + margin &&
    z >= 620 - margin &&
    z <= 960 + margin;
  return inBasin || inChannel;
}

export function canalSignedDist(x, z) {
  const dx1 = Math.max(-95 - x, 0, x - 265);
  const dz1 = Math.max(490 - z, 0, z - 655);
  const d1 = Math.hypot(dx1, dz1);

  const dx2 = Math.max(-85 - x, 0, x - 45);
  const dz2 = Math.max(620 - z, 0, z - 960);
  const d2 = Math.min(Math.hypot(dx2, dz2), d1);
  return d2;
}

// Ridged multifractal alpine mountain height profile along azimuth angle `a` (zero round blobs!)
function alpineRidgeHeight(a, seed = 0) {
  const r1 = 1.0 - Math.abs(sin(a * 3.0 + 0.42 + seed));
  const r2 = 1.0 - Math.abs(sin(a * 5.0 - 1.15 + seed * 1.7));
  const r3 = 1.0 - Math.abs(sin(a * 9.0 + 2.31 - seed * 0.9));
  const r4 = 1.0 - Math.abs(sin(a * 17.0 - 0.65 + seed * 2.1));
  const base = Math.pow(r1, 1.55) * 0.48 + Math.pow(r2, 1.75) * 0.30 + Math.pow(r3, 1.9) * 0.15 + Math.pow(r4, 1.8) * 0.07;
  // Asymmetric dramatic peaks & valleys so the horizon feels like a real mountain range!
  const macro = 0.62 + 0.38 * sin(a * 2.0 + 0.9 + seed) * cos(a * 1.0 - 0.5);
  return clamp(base * macro, 0.08, 1.0);
}

// Build a continuous 360° sculpted multi-tier crayon mountain range with sharp arêtes, valleys & snow crests!
function buildPanoramicMountains(ink, worldGroup) {
  const mtnGroup = ink.group(worldGroup);

  // ---- LAYER A: Near Rolling Foothill Ridge (sage-olive & sunlit Mediterranean hillside slopes) ----
  {
    const segs = 160;
    const xyz = [];
    const uv = [];
    const ix = [];
    const footId = ink.allocId();

    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const hNorm = alpineRidgeHeight(a, 1.85);
      const peakH = 42 + hNorm * 82 + 12 * sin(a * 11.0 + 0.3);
      const spurWave = 36 * sin(a * 13.0 - 0.7) + 20 * cos(a * 21.0);
      const rFoot = 1040 + spurWave;
      const rMid = 1140 + spurWave * 0.6;
      const rRidge = 1245 + 32 * sin(a * 7.0 + 1.2);
      const rBack = 1380;

      // 4 vertices per slice: inner valley foot, mid-slope shoulder, sharp ridge crest, outer back drop
      xyz.push(
        ca * rFoot, -4, sa * rFoot,
        ca * rMid, peakH * 0.54, sa * rMid,
        ca * rRidge, peakH, sa * rRidge,
        ca * rBack, -8, sa * rBack
      );
      uv.push(f * 30, 0, f * 30, 0.45, f * 30, 0.8, f * 30, 1);

      if (i < segs) {
        const k = i * 4;
        const k2 = (i + 1) * 4;
        for (let b = 0; b < 3; b++) {
          ix.push(k + b, k2 + b, k + b + 1, k + b + 1, k2 + b, k2 + b + 1);
        }
      }
    }
    ink.paint(ink.geom(xyz, ix, uv), '96aa86/5c7557', mtnGroup, 0.34, ink.kind.earth, footId);
  }

  // ---- LAYER B: Distant Majestic Alpine Mountain Range (Rocky Slopes + Jagged Snow-Dusted Summit Ridges!) ----
  {
    const segs = 216;
    const lowerXyz = [];
    const lowerUv = [];
    const lowerIx = [];
    const snowXyz = [];
    const snowUv = [];
    const snowIx = [];
    const rockId = ink.allocId();
    const snowId = ink.allocId();

    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const hNorm = alpineRidgeHeight(a, 0.0);
      const sharpCrag = Math.pow(1.0 - Math.abs(sin(a * 14.0 + 0.85)), 2.2) * 34;
      const peakH = 105 + hNorm * 195 + sharpCrag;

      // Diagonal buttress spurs coming forward down the mountain face!
      const buttress = 48 * sin(a * 11.0 + 0.5) + 26 * cos(a * 19.0 - 0.4);
      const rFoot = 1240 + buttress;
      const rMid = 1365 + buttress * 0.65;
      const rSnowline = 1445 + buttress * 0.35;
      const rPeak = 1525 + 38 * sin(a * 6.0 - 0.6);
      const rBack = 1690;

      // Natural uneven snowline sits ~70% up the tall peaks (tucking seamlessly into lower rock in valleys)
      const snowFrac = clamp(0.68 + 0.06 * sin(a * 17.0 + 1.4), 0.62, 0.76);
      const snowBaseY = Math.max(peakH * snowFrac, 155);
      const isSnowPeak = peakH > snowBaseY + 6.0;
      const upperSplitY = isSnowPeak ? snowBaseY : peakH * 0.82;

      // Rocky mountain body (foot -> mid buttress -> snowline shoulder -> back)
      lowerXyz.push(
        ca * rFoot, -6, sa * rFoot,
        ca * rMid, peakH * 0.46, sa * rMid,
        ca * rSnowline, upperSplitY, sa * rSnowline,
        ca * rPeak, isSnowPeak ? upperSplitY + 1.5 : peakH, sa * rPeak,
        ca * rBack, -12, sa * rBack
      );
      lowerUv.push(f * 36, 0, f * 36, 0.35, f * 36, 0.72, f * 36, 0.9, f * 36, 1);

      if (i < segs) {
        const k = i * 5;
        const k2 = (i + 1) * 5;
        for (let b = 0; b < 4; b++) {
          lowerIx.push(k + b, k2 + b, k + b + 1, k + b + 1, k2 + b, k2 + b + 1);
        }
      }

      // Luminous jagged snow-capped / sun-bleached alpine summit ribbon sitting right along the upper peaks!
      const capBottomY = isSnowPeak ? snowBaseY - 2.5 : peakH - 0.5;
      const capTopY = isSnowPeak ? peakH + 0.6 : peakH - 0.5;
      snowXyz.push(
        ca * (rSnowline - 2), capBottomY, sa * (rSnowline - 2),
        ca * rPeak, capTopY, sa * rPeak,
        ca * (rPeak + 24), capBottomY - 4, sa * (rPeak + 24)
      );
      snowUv.push(f * 36, 0, f * 36, 0.5, f * 36, 1);

      if (i < segs) {
        const k = i * 3;
        const k2 = (i + 1) * 3;
        snowIx.push(k, k2, k + 1, k + 1, k2, k2 + 1);
        snowIx.push(k + 1, k2 + 1, k + 2, k + 2, k2 + 1, k2 + 2);
      }
    }

    ink.paint(ink.geom(lowerXyz, lowerIx, lowerUv), '8d95b0/586082', mtnGroup, 0.32, ink.kind.stone, rockId);
    ink.paint(ink.geom(snowXyz, snowIx, snowUv), 'f3eee2/c8c3d4', mtnGroup, 0.24, ink.kind.porcelain, snowId);
  }

  ink.join(mtnGroup);
}

export function buildTrack(ink) {
  const ctrl = CONTROL_POINTS.map(([x, y, z]) => v(x, y, z));
  const curve = new T.CatmullRomCurve3(ctrl, true, 'catmullrom', 0.5);

  const N = 1400;
  const samples = [];
  const upWorld = v(0, 1, 0);

  for (let i = 0; i < N; i++) {
    const u = i / N;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = v().crossVectors(tangent, upWorld).normalize();
    const up = v().crossVectors(right, tangent).normalize();
    samples.push({ u, pos, tangent, right, up, s: 0, curvature: 0, bank: 0, isBridge: false });
  }

  let totalLen = 0;
  for (let i = 0; i < N; i++) {
    const prev = samples[(i - 1 + N) % N];
    const curr = samples[i];
    const next = samples[(i + 1) % N];
    if (i > 0) totalLen += prev.pos.distanceTo(curr.pos);

    const dT = v().subVectors(next.tangent, prev.tangent);
    curr.curvature = dT.dot(curr.right) / Math.max(0.01, prev.pos.distanceTo(next.pos));
    curr.isBridge = curr.pos.x > -105 && curr.pos.x < 68 && curr.pos.z > 670 && curr.pos.z < 795;
  }
  totalLen += samples[N - 1].pos.distanceTo(samples[0].pos);

  for (let pass = 0; pass < 5; pass++) {
    const tmp = samples.map((s, i) => {
      const a = samples[(i - 1 + N) % N].curvature;
      const b = s.curvature;
      const c = samples[(i + 1) % N].curvature;
      return (a + 2 * b + c) * 0.25;
    });
    for (let i = 0; i < N; i++) samples[i].curvature = tmp[i];
  }

  let acc = 0;
  for (let i = 0; i < N; i++) {
    if (i > 0) acc += samples[i - 1].pos.distanceTo(samples[i].pos);
    samples[i].s = acc;
    const bank = samples[i].isBridge ? 0 : clamp(samples[i].curvature * 3.8, -0.095, 0.095);
    samples[i].bank = bank;
    const cb = cos(bank);
    const sb = sin(bank);
    const r0 = samples[i].right.clone();
    const u0 = samples[i].up.clone();
    samples[i].right.copy(r0).multiplyScalar(cb).addScaledVector(u0, -sb).normalize();
    samples[i].up.copy(u0).multiplyScalar(cb).addScaledVector(r0, sb).normalize();
  }

  // ---- Fast Spatial Lookup ----
  function sampleClosest(pos, hintIdx = -1) {
    let bestI = 0;
    let bestD2 = Infinity;

    if (hintIdx >= 0) {
      const win = 36;
      for (let off = -win; off <= win; off++) {
        const idx = (hintIdx + off + N) % N;
        const p = samples[idx].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestI = idx;
        }
      }
      if (bestD2 > 60 * 60) hintIdx = -1;
    }

    if (hintIdx < 0) {
      // Fast 2-pass search (coarse stride 10 -> refine ±12) for instant 4x-track loading!
      let coarseI = 0;
      for (let i = 0; i < N; i += 10) {
        const p = samples[i].pos;
        const d2 = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2;
        if (d2 < bestD2) { bestD2 = d2; coarseI = i; }
      }
      bestI = coarseI;
      for (let off = -12; off <= 12; off++) {
        const idx = (coarseI + off + N) % N;
        const p = samples[idx].pos;
        const d2 = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2;
        if (d2 < bestD2) { bestD2 = d2; bestI = idx; }
      }
    }

    const s0 = samples[bestI];
    const sNext = samples[(bestI + 1) % N];
    const sPrev = samples[(bestI - 1 + N) % N];

    const rel = v().subVectors(pos, s0.pos);
    let seg = v().subVectors(sNext.pos, s0.pos);
    let segLen2 = seg.lengthSq();
    let frac = rel.dot(seg) / Math.max(1e-5, segLen2);
    let a = s0;
    let b = sNext;

    if (frac < 0) {
      seg = v().subVectors(s0.pos, sPrev.pos);
      segLen2 = seg.lengthSq();
      frac = 1 + rel.dot(seg) / Math.max(1e-5, segLen2);
      a = sPrev;
      b = s0;
    }
    frac = clamp(frac, 0, 1);

    const center = v().lerpVectors(a.pos, b.pos, frac);
    const tangent = v().lerpVectors(a.tangent, b.tangent, frac).normalize();
    const right = v().lerpVectors(a.right, b.right, frac).normalize();
    const up = v().lerpVectors(a.up, b.up, frac).normalize();

    const diff = v().subVectors(pos, center);
    const lateral = diff.dot(right);
    const roadY = center.y + lateral * right.y;
    const u = ((a.u + (1 / N) * frac) % 1 + 1) % 1;

    return {
      index: bestI,
      u,
      center,
      tangent,
      right,
      up,
      lateral,
      roadY,
      absLateral: Math.abs(lateral),
      curvature: lerp(a.curvature, b.curvature, frac),
      isBridge: a.isBridge || b.isBridge,
    };
  }

  function townElevation(x, z) {
    const northSlope = sm(540, -820, z) * 9.8;
    const gentleRoll =
      1.15 * sin(x * 0.0055 + 0.5) * cos(z * 0.0055 - 0.2) +
      0.65 * sin((x + z) * 0.0075);
    const radial = Math.hypot(x, z);
    const outerHills = sm(940, 1280, radial) * (28 + 12 * sin(Math.atan2(z, x) * 5 + 0.4));

    let h = 2.6 + northSlope + gentleRoll + outerHills;
    const cd = canalSignedDist(x, z);
    const canalMask = 1 - sm(0, 18, cd);
    h = lerp(h, -1.8, canalMask);
    return h;
  }

  function groundHeightAt(x, z, hintIdx = -1) {
    const q = sampleClosest(v(x, 0, z), hintIdx);
    const d = q.absLateral;
    if (d <= ROAD_HALF_WIDTH + CURB_WIDTH + 0.2) return q.roadY;
    if (d <= SIDEWALK_OUTER) return q.roadY + 0.24;
    if (q.isBridge) return townElevation(x, z);
    const blend = sm(SIDEWALK_OUTER, SIDEWALK_OUTER + 24, d);
    return lerp(q.roadY + 0.15, townElevation(x, z), blend);
  }

  function getDistrictName(u) {
    if (u < 0.13 || u > 0.93) return 'Grand Boulevard';
    if (u < 0.28) return 'Old Town Terrace';
    if (u < 0.42) return 'Clocktower Crest';
    if (u < 0.62) return 'Market Chicane';
    if (u < 0.79) return 'Canal Bridge';
    return 'Uptown Hairpin';
  }

  const worldGroup = ink.group(ink.scene);

  // ---- 1. Wide 31m 4-Lane Asphalt Boulevard Ribbon (Preserved!) ----
  {
    const xyz = [];
    const uv = [];
    const ix = [];
    const roadId = ink.allocId();
    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const uTex = i / N;
      const pL = s.pos.clone().addScaledVector(s.right, -ROAD_HALF_WIDTH);
      const pR = s.pos.clone().addScaledVector(s.right, ROAD_HALF_WIDTH);
      xyz.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      uv.push(uTex, 0, uTex, 1);
      if (i < N) {
        const k = i * 2;
        ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    ink.paint(ink.geom(xyz, ix, uv), '66646e/43414c', worldGroup, 1.0, ink.kind.asphalt, roadId);
  }

  // ---- 2. Painted Red/Cream Apex Curbs & Raised Stone Sidewalks ----
  {
    const curbGroup = ink.group(worldGroup);
    const segStep = 3;
    const sidewalkIdL = ink.allocId();
    const sidewalkIdR = ink.allocId();

    for (const side of [-1, 1]) {
      for (let i = 0; i < N; i += segStep) {
        const sMid = samples[(i + 1) % N];
        const sharpCorner = Math.abs(sMid.curvature) > 0.0052;
        const isRed = ((i / segStep) | 0) % 2 === 0;
        const col = sharpCorner
          ? isRed
            ? 'df533c/9c222e'
            : 'f3e7ce/c5b392'
          : isRed
          ? 'd4cbb6/9e937f'
          : 'e4dcc9/b5aa94';

        const xyz = [];
        const uv = [];
        const ix = [];
        for (let k = 0; k <= segStep; k++) {
          const s = samples[(i + k) % N];
          const pIn = s.pos
            .clone()
            .addScaledVector(s.right, side * (ROAD_HALF_WIDTH - 0.12))
            .addScaledVector(s.up, 0.02);
          const pOut = s.pos
            .clone()
            .addScaledVector(s.right, side * (ROAD_HALF_WIDTH + CURB_WIDTH))
            .addScaledVector(s.up, 0.07);
          if (side > 0) xyz.push(pIn.x, pIn.y, pIn.z, pOut.x, pOut.y, pOut.z);
          else xyz.push(pOut.x, pOut.y, pOut.z, pIn.x, pIn.y, pIn.z);
          uv.push(k / segStep, 0, k / segStep, 1);
          if (k < segStep) {
            const b = k * 2;
            ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          }
        }
        ink.paint(ink.geom(xyz, ix, uv), col, curbGroup, sharpCorner ? 0.65 : 0.42, ink.kind.stone);
      }

      const sXyz = [];
      const sUv = [];
      const sIx = [];
      const swId = side > 0 ? sidewalkIdR : sidewalkIdL;
      const innerD = ROAD_HALF_WIDTH + CURB_WIDTH - 0.05;
      for (let i = 0; i <= N; i++) {
        const s = samples[i % N];
        const swOuter = s.isBridge ? ROAD_HALF_WIDTH + 2.6 : SIDEWALK_OUTER;
        const pInBot = s.pos.clone().addScaledVector(s.right, side * innerD).addScaledVector(s.up, 0.02);
        const pInTop = s.pos.clone().addScaledVector(s.right, side * innerD).addScaledVector(s.up, 0.28);
        const pOutTop = s.pos.clone().addScaledVector(s.right, side * swOuter).addScaledVector(s.up, 0.28);
        sXyz.push(
          pInBot.x, pInBot.y, pInBot.z,
          pInTop.x, pInTop.y, pInTop.z,
          pOutTop.x, pOutTop.y, pOutTop.z
        );
        const uTex = (i / N) * 180;
        sUv.push(uTex, 0, uTex, 0.15, uTex, 1);
        if (i < N) {
          const k = i * 3;
          const k2 = (i + 1) * 3;
          if (side > 0) {
            sIx.push(k, k + 1, k2, k + 1, k2 + 1, k2);
            sIx.push(k + 1, k + 2, k2 + 1, k + 2, k2 + 2, k2 + 1);
          } else {
            sIx.push(k, k2, k + 1, k + 1, k2, k2 + 1);
            sIx.push(k + 1, k2 + 1, k + 2, k + 2, k2 + 1, k2 + 2);
          }
        }
      }
      ink.paint(ink.geom(sXyz, sIx, sUv), 'e2d9c5/b3a792', curbGroup, 0.62, ink.kind.stone, swId);
    }
    ink.join(curbGroup);
  }

  // ---- 3. 4-Lane Boulevard Dashes, Zebra Crosswalks, Painted Chalk Boost Pads & Start Line ----
  const boostPads = [];
  {
    const marks = ink.group(worldGroup);
    const dashId = ink.allocId();
    const centerDashId = ink.allocId();

    for (let i = 6; i < N - 4; i += 6) {
      const s0 = samples[i];
      const s1 = samples[(i + 2) % N];
      for (const lane of [
        { x: -7.75, col: 'f2e8d2/cbc0a6', id: dashId, hw: 0.22 },
        { x: 0.0, col: 'f5c847/ba7d1d', id: centerDashId, hw: 0.25 },
        { x: 7.75, col: 'f2e8d2/cbc0a6', id: dashId, hw: 0.22 },
      ]) {
        const halfW = lane.hw;
        const p0L = s0.pos.clone().addScaledVector(s0.right, lane.x - halfW).addScaledVector(s0.up, 0.05);
        const p0R = s0.pos.clone().addScaledVector(s0.right, lane.x + halfW).addScaledVector(s0.up, 0.05);
        const p1L = s1.pos.clone().addScaledVector(s1.right, lane.x - halfW).addScaledVector(s1.up, 0.05);
        const p1R = s1.pos.clone().addScaledVector(s1.right, lane.x + halfW).addScaledVector(s1.up, 0.05);
        ink.paint(
          ink.geom(
            [p0L.x, p0L.y, p0L.z, p0R.x, p0R.y, p0R.z, p1L.x, p1L.y, p1L.z, p1R.x, p1R.y, p1R.z],
            [0, 1, 2, 1, 3, 2],
            [0, 0, 1, 0, 0, 1, 1, 1]
          ),
          lane.col,
          marks,
          0.35,
          ink.kind.porcelain,
          lane.id
        );
      }
    }

    const crosswalkIndices = [64, 210, 390, 580, 790, 990, 1180, 1320];
    const zebraId = ink.allocId();
    for (const ci of crosswalkIndices) {
      const s = samples[ci];
      const stripes = 11;
      const spanW = ROAD_HALF_WIDTH * 2 - 2.4;
      const stepW = spanW / stripes;
      for (let k = 0; k < stripes; k++) {
        const cx = -spanW * 0.5 + (k + 0.5) * stepW;
        const hw = stepW * 0.3;
        const hl = 1.85;
        const pt = (lx, lz) =>
          s.pos
            .clone()
            .addScaledVector(s.right, lx)
            .addScaledVector(s.tangent, lz)
            .addScaledVector(s.up, 0.055);
        const a = pt(cx - hw, -hl);
        const b = pt(cx + hw, -hl);
        const c = pt(cx - hw, hl);
        const d = pt(cx + hw, hl);
        ink.paint(
          ink.geom([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z], [0, 1, 2, 1, 3, 2], [0, 0, 1, 0, 0, 1, 1, 1]),
          'f4ebd7/cfc2a8',
          marks,
          0.42,
          ink.kind.porcelain,
          zebraId
        );
      }
    }

    // ---- 12 Painted Chalk Boost Pads spaced across the 4x-length 6.3km Grand Circuit! ----
    const padSpecs = [
      { u: 0.070, lat: -7.5 },
      { u: 0.150, lat: 6.5 },
      { u: 0.235, lat: -5.5 },
      { u: 0.320, lat: 0.0 },
      { u: 0.405, lat: 7.4 },
      { u: 0.490, lat: -6.8 },
      { u: 0.575, lat: 6.2 },
      { u: 0.655, lat: 0.0 },
      { u: 0.740, lat: -7.2 },
      { u: 0.820, lat: 6.8 },
      { u: 0.895, lat: -5.0 },
      { u: 0.960, lat: 5.5 },
    ];
    const chevCols = ['4ee0cc/228287', 'fae055/d9941e', 'ff6e54/bf2c2e'];
    for (const ps of padSpecs) {
      const idx = Math.floor(ps.u * N) % N;
      const s = samples[idx];
      const center = s.pos.clone().addScaledVector(s.right, ps.lat);
      center.y = s.pos.y + ps.lat * s.right.y;

      const padG = ink.group(marks, center.x, center.y + 0.08, center.z);
      padG.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      // Dark outlined chalk strip base + 4 glowing forward chevrons!
      ink.box(padG, '3b3440/241e28', 0, 0, 0, 4.8, 0.04, 11.4, 0.85, ink.kind.ink);
      for (let c = 0; c < 4; c++) {
        const cz = -3.8 + c * 2.55;
        const col = chevCols[c % chevCols.length];
        const wingL = ink.box(padG, col, -0.95, 0.035, cz, 2.15, 0.04, 0.72, 0.65, ink.kind.enamel);
        wingL.rotation.y = 0.52;
        const wingR = ink.box(padG, col, 0.95, 0.035, cz, 2.15, 0.04, 0.72, 0.65, ink.kind.enamel);
        wingR.rotation.y = -0.52;
      }

      boostPads.push({
        pos: center,
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        u: ps.u,
        lat: ps.lat,
        halfW: 2.75,
        halfL: 6.2,
      });
    }

    // Checkered Start/Finish Line at sample 0
    const sStart = samples[0];
    const cols = 20;
    const rows = 2;
    const tileW = (ROAD_HALF_WIDTH * 2 - 0.6) / cols;
    const tileL = 1.3;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isDark = (r + c) % 2 === 0;
        const x0 = -(ROAD_HALF_WIDTH - 0.3) + c * tileW;
        const x1 = x0 + tileW;
        const z0 = (r - 1) * tileL;
        const z1 = z0 + tileL;
        const pt = (lx, lz) =>
          sStart.pos
            .clone()
            .addScaledVector(sStart.right, lx)
            .addScaledVector(sStart.tangent, lz)
            .addScaledVector(sStart.up, 0.06);
        const a = pt(x0, z0);
        const b = pt(x1, z0);
        const d = pt(x0, z1);
        const e = pt(x1, z1);
        ink.paint(
          ink.geom([a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z, e.x, e.y, e.z], [0, 1, 2, 1, 3, 2], [0, 0, 1, 0, 0, 1, 1, 1]),
          isDark ? '3c333b/251e25' : 'f6eedb/d4c6ab',
          marks,
          0.5,
          isDark ? ink.kind.ink : ink.kind.porcelain
        );
      }
    }
    ink.join(marks);
  }

  // ---- 3B. Clean Boulevard (Standalone Stunt & Spinner Ramps Removed) ----
  const ramps = [];

  // ---- 4. Arched Stone Bridge Parapets & Underside over the Canal ----
  {
    const bridgeGroup = ink.group(worldGroup);
    const bridgeSamples = samples.filter(s => s.isBridge);
    for (let i = 0; i < bridgeSamples.length - 1; i += 2) {
      const s = bridgeSamples[i];
      const sNext = bridgeSamples[Math.min(bridgeSamples.length - 1, i + 2)];
      const yaw = Math.atan2(sNext.pos.x - s.pos.x, sNext.pos.z - s.pos.z);
      const segLen = s.pos.distanceTo(sNext.pos) + 0.25;
      const mid = s.pos.clone().lerp(sNext.pos, 0.5);

      const slab = ink.box(bridgeGroup, 'cbc1ab/968b77', mid.x, mid.y - 0.65, mid.z, ROAD_HALF_WIDTH * 2 + 5.2, 1.15, segLen, 0.85, ink.kind.stone);
      slab.rotation.y = yaw;

      for (const side of [-1, 1]) {
        const wallPos = mid.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 2.2));
        const parapet = ink.box(bridgeGroup, 'dbd2be/a49984', wallPos.x, wallPos.y + 0.72, wallPos.z, 0.65, 1.35, segLen, 0.9, ink.kind.stone);
        parapet.rotation.y = yaw;
        if (i % 6 === 0) {
          ink.box(bridgeGroup, 'e8dfd0/b8ac95', wallPos.x, wallPos.y + 1.55, wallPos.z, 0.95, 0.35, 0.95, 0.85, ink.kind.stone);
          ink.oval(bridgeGroup, 'fae178/d69c2b', wallPos.x, wallPos.y + 2.05, wallPos.z, 0.36, 0.42, 0.36, 0.75, null, ink.kind.enamel, 8);
        }
      }
    }

    for (const px of [-68, -20, 28]) {
      const q = sampleClosest(v(px, 0, 725));
      const h = q.roadY + 2.0;
      const pier = ink.box(bridgeGroup, 'c2b8a3/8c826f', px, q.roadY - h * 0.5 - 0.5, q.center.z, 4.2, h, ROAD_HALF_WIDTH * 2 + 4.4, 0.95, ink.kind.stone);
      pier.rotation.y = Math.atan2(q.tangent.x, q.tangent.z) + pi / 2;
    }
    ink.join(bridgeGroup, true);
  }

  // ---- 5. Rich Multi-Biome Town Ground (ZERO road/sidewalk ground spikes — cleanly recessed beneath corridors!) ----
  {
    const gridN = 152;
    const minX = -1280;
    const maxX = 1280;
    const minZ = -1280;
    const maxZ = 1280;
    const xyz = [];
    const uv = [];
    const ix = [];
    const tints = [];
    const tones = [];

    const B = {
      paveL:   [0.935, 0.905, 0.845], paveD:   [0.755, 0.718, 0.642],
      grassL:  [0.525, 0.702, 0.408], grassD:  [0.295, 0.468, 0.248],
      meadowL: [0.648, 0.735, 0.432], meadowD: [0.398, 0.505, 0.258],
      cobbleL: [0.768, 0.762, 0.742], cobbleD: [0.535, 0.530, 0.520],
      gravelL: [0.855, 0.742, 0.575], gravelD: [0.635, 0.495, 0.342],
      hillL:   [0.545, 0.658, 0.408], hillD:   [0.318, 0.442, 0.258],
    };
    const mix3 = (a, b, f) => [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)];

    for (let iz = 0; iz <= gridN; iz++) {
      const fz = iz / gridN;
      const z = lerp(minZ, maxZ, fz);
      for (let ixIdx = 0; ixIdx <= gridN; ixIdx++) {
        const fx = ixIdx / gridN;
        const x = lerp(minX, maxX, fx);
        const q = sampleClosest(v(x, 0, z), -1);
        const d = q.absLateral;
        let y;
        if (q.isBridge && isInCanal(x, z, 4)) {
          y = -1.8;
        } else if (d <= SIDEWALK_OUTER + 5.0) {
          // Keep terrain cleanly below the road & sidewalk slab so ZERO jagged white triangles ever poke through!
          y = q.roadY - 0.45;
        } else {
          const blend = sm(SIDEWALK_OUTER + 5.0, SIDEWALK_OUTER + 42, d);
          y = lerp(q.roadY - 0.12, townElevation(x, z), blend);
        }
        xyz.push(x, y, z);
        uv.push(fx * 72, fz * 72);

        const n1 = 0.5 + 0.5 * sin(x * 0.011 + cos(z * 0.010) * 1.4);
        const n2 = 0.5 + 0.5 * cos(x * 0.008 - z * 0.012 + 0.9);
        const radial = Math.hypot(x, z);

        let cL = mix3(B.grassL, B.meadowL, sm(0.32, 0.72, n1));
        let cD = mix3(B.grassD, B.meadowD, sm(0.32, 0.72, n1));

        const gravelMask = sm(0.56, 0.78, n2) * (1 - sm(820, 1020, radial));
        cL = mix3(cL, B.gravelL, gravelMask * 0.85);
        cD = mix3(cD, B.gravelD, gravelMask * 0.85);

        const cobbleMask = sm(0.58, 0.80, 1 - n1) * (1 - sm(700, 920, radial));
        cL = mix3(cL, B.cobbleL, cobbleMask * 0.78);
        cD = mix3(cD, B.cobbleD, cobbleMask * 0.78);

        const nearRoad = 1 - sm(SIDEWALK_OUTER + 4, SIDEWALK_OUTER + 38, d);
        const paveSpot = sm(0.45, 0.72, 0.5 + 0.5 * sin(x * 0.015 + z * 0.013));
        const paveMask = nearRoad * (0.24 + 0.65 * paveSpot);
        cL = mix3(cL, B.paveL, paveMask);
        cD = mix3(cD, B.paveD, paveMask);

        const hillMask = sm(880, 1120, radial);
        cL = mix3(cL, B.hillL, hillMask);
        cD = mix3(cD, B.hillD, hillMask);

        tints.push(cL[0], cL[1], cL[2]);
        tones.push(cD[0], cD[1], cD[2]);

        if (iz < gridN && ixIdx < gridN) {
          const k = iz * (gridN + 1) + ixIdx;
          const k2 = k + gridN + 1;
          ix.push(k, k2, k + 1, k + 1, k2, k2 + 1);
        }
      }
    }
    ink.paintBiome(ink.geom(xyz, ix, uv), tints, tones, worldGroup, 0.18, ink.kind.earth);
  }

  // ---- 6. Turquoise Town Canal Water + Stone Embankment Walls + Bobbing Canal Boats ----
  const boats = [];
  {
    const wBasin = new T.PlaneGeometry(390, 185);
    wBasin.rotateX(-pi / 2);
    const wbMesh = ink.paint(wBasin, '72b6b1/3f7c82', worldGroup, 0.65, ink.kind.water);
    wbMesh.position.set(85, CANAL_WATER_Y, 572);

    const wChan = new T.PlaneGeometry(148, 360);
    wChan.rotateX(-pi / 2);
    const wcMesh = ink.paint(wChan, '72b6b1/3f7c82', worldGroup, 0.65, ink.kind.water);
    wcMesh.position.set(-20, CANAL_WATER_Y - 0.02, 790);

    const quay = ink.group(worldGroup);
    ink.box(quay, 'cdc4b0/968b76', 85, 1.35, 488, 365, 2.8, 3.0, 0.85, ink.kind.stone);
    ink.box(quay, 'cdc4b0/968b76', 155, 1.35, 656, 225, 2.8, 3.0, 0.85, ink.kind.stone);
    ink.box(quay, 'cdc4b0/968b76', 266, 1.35, 572, 3.0, 2.8, 170, 0.85, ink.kind.stone);
    ink.box(quay, 'cdc4b0/968b76', -96, 1.35, 572, 3.0, 2.8, 170, 0.85, ink.kind.stone);
    ink.join(quay, true);

    const boatSpecs = [
      { x: 35, z: 530, yaw: 0.12, col: 'df533c/9c222e' },
      { x: 110, z: 550, yaw: -0.2, col: '4db3a3/226b76' },
      { x: 195, z: 595, yaw: 0.35, col: 'ebb543/b8741e' },
      { x: 70, z: 615, yaw: -0.08, col: '7c86c4/484d87' },
      { x: -18, z: 670, yaw: 1.52, col: 'df533c/9c222e' },
    ];
    for (let i = 0; i < boatSpecs.length; i++) {
      const b = boatSpecs[i];
      const bg = ink.group(worldGroup, b.x, CANAL_WATER_Y + 0.15, b.z);
      bg.rotation.y = b.yaw;
      ink.box(bg, b.col, 0, 0.45, 0, 2.6, 0.95, 6.4, 0.95, ink.kind.wax);
      ink.box(bg, 'f5ebd3/c7b89c', 0, 1.25, -0.4, 1.9, 1.0, 2.6, 0.9, ink.kind.porcelain);
      ink.box(bg, 'df533c/9c222e', 0, 1.82, -0.4, 2.1, 0.22, 2.8, 0.85, ink.kind.wax);
      ink.box(bg, '5da09c/326469', 0, 1.3, 0.92, 1.3, 0.55, 0.12, 0.7, ink.kind.enamel);
      boats.push({ node: bg, phase: i * 1.4 });
    }
  }

  // ---- 7. Sculpted 2-Tier Panoramic Alpine Mountain Range + Artistic Crayon Hot Air Balloons! ----
  buildPanoramicMountains(ink, worldGroup);

  const balloons = [];
  {
    // Sculpted classic teardrop balloon envelope profile (narrow burner throat -> plump crown!)
    const makeBandLathe = (r0, y0, r1, y1, r2, y2, segs = 14) => {
      const pts = [new T.Vector2(r0, y0), new T.Vector2(r1, y1), new T.Vector2(r2, y2)];
      return new T.LatheGeometry(pts, segs);
    };

    const balloonSpecs = [
      // Prominently framing Grand Boulevard / Title Screen & the entire 4x alpine skyline!
      { x: -690, y: 118, z: -640, sc: 2.35, c1: 'df533c/9c222e', c2: 'f7eed8/c9ba9e', c3: 'f5c847/ba7d1d', phase: 0.4 },
      { x: -860, y: 145, z: -560, sc: 2.15, c1: '45b5a6/1e6e78', c2: 'f7eed8/c9ba9e', c3: 'f08543/b04a1e', phase: 1.7 },
      { x: -520, y: 132, z: -760, sc: 2.25, c1: 'f5c847/ba7d1d', c2: 'df533c/9c222e', c3: 'faf3e1/cfc2a8', phase: 2.9 },
      { x: -120, y: 155, z: -1020, sc: 2.65, c1: '7b86cf/434b91', c2: 'f7eed8/c9ba9e', c3: 'f08ca4/b04664', phase: 0.9 },
      { x: 360,  y: 142, z: -980, sc: 2.55, c1: 'f08242/b0481e', c2: 'faf3e1/cfc2a8', c3: '45b5a6/1e6e78', phase: 4.1 },
      { x: 960,  y: 138, z: -540, sc: 2.50, c1: 'e87a94/a83d59', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 5.3 },
      { x: 1020, y: 152, z: 160,  sc: 2.60, c1: '45b5a6/1e6e78', c2: 'f5c847/ba7d1d', c3: 'df533c/9c222e', phase: 2.2 },
      { x: 640,  y: 144, z: 980,  sc: 2.55, c1: 'df533c/9c222e', c2: 'faf3e1/cfc2a8', c3: '7b86cf/434b91', phase: 3.6 },
      { x: -220, y: 150, z: 1040, sc: 2.60, c1: '6eb368/39703c', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 4.9 },
      { x: -980, y: 136, z: 420,  sc: 2.45, c1: 'f5c847/ba7d1d', c2: '45b5a6/1e6e78', c3: 'df533c/9c222e', phase: 1.2 },
      // Inner valley floating festival balloons visible from across the town!
      { x: -180, y: 122, z: -120, sc: 1.95, c1: 'df533c/9c222e', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 2.4 },
      { x: 260,  y: 128, z: 240,  sc: 2.05, c1: '45b5a6/1e6e78', c2: 'faf3e1/cfc2a8', c3: '7b86cf/434b91', phase: 3.8 },
    ];

    for (const bs of balloonSpecs) {
      const bg = ink.group(worldGroup, bs.x, bs.y, bs.z);
      bg.scale.setScalar(bs.sc);

      // 4-tier striped painterly teardrop envelope (crown -> upper bulge -> decorative belly band -> tapered lower skirt)
      ink.paint(makeBandLathe(0.01, 14.8, 4.4, 14.2, 7.6, 11.4, 14), bs.c1, bg, 0.85, ink.kind.wax);
      ink.paint(makeBandLathe(7.6, 11.4, 8.6, 8.6, 7.8, 5.8, 14), bs.c2, bg, 0.85, ink.kind.porcelain);
      ink.paint(makeBandLathe(7.8, 5.8, 6.2, 3.4, 4.2, 1.4, 14), bs.c3, bg, 0.85, ink.kind.wax);
      ink.paint(makeBandLathe(4.2, 1.4, 2.9, 0.2, 2.1, -0.7, 14), bs.c1, bg, 0.82, ink.kind.wax);

      // Vertical contrasting crayon meridian gores + decorative scalloped equatorial ring!
      for (let r = 0; r < 6; r++) {
        const a = (r / 6) * tau;
        const gore = ink.box(bg, r % 2 === 0 ? bs.c1 : bs.c3, cos(a) * 8.15, 8.5, sin(a) * 8.15, 0.45, 5.2, 1.5, 0.65, ink.kind.wax);
        gore.rotation.y = -a;
      }
      const eqRing = ink.paint(new T.TorusGeometry(8.25, 0.24, 6, 18), bs.c1, bg, 0.72, ink.kind.wax);
      eqRing.rotation.x = pi / 2;
      eqRing.position.y = 8.6;

      // Glowing golden propane burner flame nestled in the throat (glows like a warm lantern at sunset & night!)
      ink.oval(bg, 'ffe866/e88524', 0, -0.65, 0, 1.45, 1.8, 1.45, 0.6, null, ink.kind.enamel, 8);

      // 4 slender suspension ropes descending to the woven wicker gondola basket!
      for (const sx of [-1.15, 1.15]) {
        for (const sz of [-1.15, 1.15]) {
          ink.box(bg, '4a3a3e/2a2024', sx, -2.55, sz, 0.12, 3.8, 0.12, 0.5, ink.kind.ink);
        }
      }
      ink.box(bg, 'c99252/875829', 0, -5.0, 0, 2.9, 2.1, 2.9, 0.9, ink.kind.wood);
      ink.box(bg, '8f5830/573118', 0, -3.95, 0, 3.15, 0.34, 3.15, 0.85, ink.kind.wood);

      ink.join(bg, true);
      balloons.push({
        node: bg,
        baseX: bs.x,
        baseY: bs.y,
        baseZ: bs.z,
        phase: bs.phase,
      });
    }
  }

  function animate(t) {
    for (const b of boats) {
      b.node.position.y = CANAL_WATER_Y + 0.14 + sin(t * 1.9 + b.phase) * 0.1;
      b.node.rotation.z = sin(t * 1.4 + b.phase) * 0.06;
    }
    for (const bl of balloons) {
      bl.node.position.y = bl.baseY + sin(t * 0.55 + bl.phase) * 3.8;
      bl.node.position.x = bl.baseX + cos(t * 0.18 + bl.phase) * 5.2;
      bl.node.rotation.y = t * 0.12 + bl.phase;
      bl.node.rotation.z = sin(t * 0.72 + bl.phase) * 0.045;
    }
  }

  const minimapPoints = [];
  for (let i = 0; i < N; i += 10) {
    minimapPoints.push({ x: samples[i].pos.x, z: samples[i].pos.z });
  }

  function setAtmosphere() {
    // Handled natively at infinity in pencil.frag ray-based sky atmosphere & painted crayon clouds
  }

  function dispose() {
    ink.scene.remove(worldGroup);
  }

  return {
    id: 'bellview',
    name: 'Bellview Town',
    hasSnow: false,
    samples,
    totalLen,
    roadHalfWidth: ROAD_HALF_WIDTH,
    curbWidth: CURB_WIDTH,
    sidewalkOuter: SIDEWALK_OUTER,
    barrierLimit: BARRIER_LIMIT,
    corridorLimit: CORRIDOR_LIMIT,
    boostPads,
    ramps,
    sampleClosest,
    groundHeightAt,
    townElevation,
    getDistrictName,
    isInWater: isInCanal,
    animate,
    setAtmosphere,
    minimapPoints,
    dispose,
  };
}
