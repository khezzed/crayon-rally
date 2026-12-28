// Bellview Town Circuit (~1,620m grand 31m 4-lane wide-boulevard city circuit for Crayon Rally)
// Features: 31m wide asphalt boulevards (NEVER narrowed), painted chalk boost pads,
// wooden stunt jump ramps, arched canal bridge, canal harbor with bobbing boats,
// and sculpted 2-tier 360° panoramic alpine crayon mountain ranges!
import { T, pi, tau, sin, cos, v, lerp, sm, clamp } from './math.js';

const CONTROL_POINTS = [
  [-200, 3.0, 90],    // 0: Grand Boulevard Start/Finish (heading -Z north)
  [-200, 3.2, -62],   // 1: Long Start/Finish Straight (with optional Wooden Stunt Ramp!)
  [-184, 5.5, -158],  // 2: Station Curve (fast uphill right)
  [-102, 8.8, -214],  // 3: Old Town Terrace climb
  [12, 10.6, -218],   // 4: Clocktower Crest (high scenic ridge!)
  [118, 9.2, -192],   // 5: Bellview Sweep (fast downhill right)
  [198, 6.4, -124],   // 6: Market Avenue North
  [214, 4.2, -24],    // 7: Market Square S-Chicane entry
  [118, 3.4, 24],     // 8: Market Lane sharp inner chicane apex!
  [204, 2.8, 102],    // 9: Harbor Approach sweeping exit
  [188, 2.6, 188],    // 10: Harbor Hairpin (wide drift bend)
  [100, 3.2, 224],    // 11: Canal Embankment Boulevard
  [-5, 6.6, 202],     // 12: Arched Stone Canal Bridge crest
  [-96, 4.2, 224],    // 13: Uptown Canyon entry
  [-174, 3.6, 218],   // 14: Tighter Uptown Hairpin!
  [-216, 3.1, 148],   // 15: Final Boulevard Sweeper
];

export const ROAD_HALF_WIDTH = 15.5;      // 31m wide grand 4-lane city boulevard (preserved!)
export const CURB_WIDTH = 1.2;            // Apex curbs / stone gutter
export const SIDEWALK_OUTER = 20.5;       // Raised pedestrian sidewalk outer edge
export const BARRIER_LIMIT = 16.0;        // Bridge smooth boundary for larger 1.46x cars
export const CORRIDOR_LIMIT = 28.5;       // Off-road sidewalk/house-crash corridor limit (sealed at alleys!)
export const CANAL_WATER_Y = 0.45;

// Canal basin & bridge channel geometry test
export function isInCanal(x, z, margin = 0) {
  const inBasin =
    x >= -26 - margin &&
    x <= 122 + margin &&
    z >= 106 - margin &&
    z <= 162 + margin;
  const inChannel =
    x >= -23 - margin &&
    x <= 13 + margin &&
    z >= 145 - margin &&
    z <= 275 + margin;
  return inBasin || inChannel;
}

export function canalSignedDist(x, z) {
  const dx1 = Math.max(-26 - x, 0, x - 122);
  const dz1 = Math.max(106 - z, 0, z - 162);
  const d1 = Math.hypot(dx1, dz1);

  const dx2 = Math.max(-23 - x, 0, x - 13);
  const dz2 = Math.max(145 - z, 0, z - 275);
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
      const peakH = 16 + hNorm * 38 + 6 * sin(a * 11.0 + 0.3);
      const spurWave = 14 * sin(a * 13.0 - 0.7) + 8 * cos(a * 21.0);
      const rFoot = 315 + spurWave;
      const rMid = 352 + spurWave * 0.6;
      const rRidge = 392 + 12 * sin(a * 7.0 + 1.2);
      const rBack = 445;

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
      const sharpCrag = Math.pow(1.0 - Math.abs(sin(a * 14.0 + 0.85)), 2.2) * 16;
      const peakH = 44 + hNorm * 92 + sharpCrag;

      // Diagonal buttress spurs coming forward down the mountain face!
      const buttress = 18 * sin(a * 11.0 + 0.5) + 10 * cos(a * 19.0 - 0.4);
      const rFoot = 398 + buttress;
      const rMid = 442 + buttress * 0.65;
      const rSnowline = 472 + buttress * 0.35;
      const rPeak = 496 + 14 * sin(a * 6.0 - 0.6);
      const rBack = 568;

      // Natural uneven snowline sits ~70% up the tall peaks (tucking seamlessly into lower rock in valleys)
      const snowFrac = clamp(0.68 + 0.06 * sin(a * 17.0 + 1.4), 0.62, 0.76);
      const snowBaseY = Math.max(peakH * snowFrac, 68);
      const isSnowPeak = peakH > snowBaseY + 3.0;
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

  const N = 640;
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
    curr.isBridge = curr.pos.x > -34 && curr.pos.x < 24 && curr.pos.z > 175 && curr.pos.z < 228;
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
      for (let i = 0; i < N; i++) {
        const p = samples[i].pos;
        const dx = pos.x - p.x;
        const dz = pos.z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestI = i;
        }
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
    const northSlope = sm(140, -210, z) * 7.6;
    const gentleRoll =
      0.95 * sin(x * 0.014 + 0.5) * cos(z * 0.015 - 0.2) +
      0.55 * sin((x + z) * 0.019);
    const radial = Math.hypot(x, z);
    const outerHills = sm(275, 410, radial) * (16 + 7 * sin(Math.atan2(z, x) * 5 + 0.4));

    let h = 2.6 + northSlope + gentleRoll + outerHills;
    const cd = canalSignedDist(x, z);
    const canalMask = 1 - sm(0, 11, cd);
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

    const crosswalkIndices = [52, 158, 255, 368, 465, 560];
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

    // ---- 5 Painted Chalk Boost Pads (vivid glowing chevron strips embedded flush on the road!) ----
    const padSpecs = [
      { u: 0.145, lat: -7.5 },
      { u: 0.345, lat: 0.0 },
      { u: 0.535, lat: 7.4 },
      { u: 0.780, lat: -7.2 },
      { u: 0.935, lat: 6.8 },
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

  // ---- 3B. High-Launch Wooden Stunt Ramps + Twisted Corkscrew Barrel-Roll Spin Ramps! ----
  const ramps = [];
  {
    const rampGroup = ink.group(worldGroup);
    const rampSpecs = [
      // 1. Tall High-Air Straight Jump Ramp (Grand Boulevard right lane)
      { u: 0.050, lat: 7.5, width: 7.8, length: 17.5, height: 4.35, type: 'jump', spinDir: 0 },
      // 2. Twisted Corkscrew Barrel-Roll Spin Ramp (Grand Boulevard left lane — test within 3 seconds!)
      { u: 0.068, lat: -7.5, width: 8.0, length: 17.5, height: 4.65, heightLow: 2.1, type: 'barrel', spinDir: 1 },
      // 3. Second Twisted Corkscrew Barrel-Roll Spin Ramp (Harbor Approach straight!)
      { u: 0.642, lat: -7.5, width: 8.0, length: 17.5, height: 4.65, heightLow: 2.1, type: 'barrel', spinDir: -1 },
    ];
    for (const rs of rampSpecs) {
      const idx = Math.floor(rs.u * N) % N;
      const s = samples[idx];
      const basePos = s.pos.clone().addScaledVector(s.right, rs.lat);
      basePos.y = s.pos.y + rs.lat * s.right.y;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);

      const rg = ink.group(rampGroup, basePos.x, basePos.y, basePos.z);
      rg.rotation.y = yaw;

      const hw = rs.width * 0.5;
      const hl = rs.length * 0.5;
      const isBarrel = rs.type === 'barrel';
      const hL = isBarrel ? (rs.spinDir > 0 ? rs.height : rs.heightLow) : rs.height;
      const hR = isBarrel ? (rs.spinDir > 0 ? rs.heightLow : rs.height) : rs.height;

      // Sculpted multi-segment curved kicker ramp (smooth concave curve -> steeper higher launch lip!)
      const segs = 6;
      const deckPos = [];
      const deckIdx = [];
      for (let k = 0; k <= segs; k++) {
        const f = k / segs;
        const fCurve = Math.pow(f, 1.32); // Smooth curved kicker!
        const z = -hl + f * rs.length;
        const yL = 0.04 + fCurve * hL;
        const yR = 0.04 + fCurve * hR;
        deckPos.push(-hw, yL, z, hw, yR, z);
        if (k < segs) {
          const b = k * 2;
          deckIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const deckGeo = ink.geom(deckPos, deckIdx);
      ink.paint(deckGeo, isBarrel ? '46b5a6/1f6973' : 'c99252/8a5a26', rg, 1.0, isBarrel ? ink.kind.wax : ink.kind.wood);

      // Solid timber side walls & rear back wall underneath the curved ramp
      const sidePos = [
        // Rear launch wall
        -hw, 0, hl,  hw, 0, hl,  hw, hR, hl,
        -hw, 0, hl,  hw, hR, hl, -hw, hL, hl,
        // Left side wall
        -hw, 0, -hl, -hw, hL, hl, -hw, 0, hl,
        // Right side wall
         hw, 0, -hl,  hw, 0, hl,  hw, hR, hl,
      ];
      const sGeo = new T.BufferGeometry();
      sGeo.setAttribute('position', new T.Float32BufferAttribute(sidePos, 3));
      sGeo.computeVertexNormals();
      ink.paint(sGeo, 'b88246/784b24', rg, 0.92, ink.kind.wood);

      // Sturdy corner timber pillars under the high launch lip
      ink.box(rg, '8f5830/573118', -hw + 0.5, hL * 0.5, hl - 0.5, 0.52, hL, 0.52, 0.85, ink.kind.wood);
      ink.box(rg, '8f5830/573118', hw - 0.5, hR * 0.5, hl - 0.5, 0.52, hR, 0.52, 0.85, ink.kind.wood);

      // Bold launch chevrons / swirling gold & crimson spin-bars across the curved deck!
      for (let c = 0; c < 4; c++) {
        const f = 0.2 + c * 0.22;
        const fC = Math.pow(f, 1.32);
        const cz = -hl + f * rs.length;
        const yMid = 0.14 + fC * (hL + hR) * 0.5;
        const slopeMid = Math.atan2(1.32 * Math.pow(f, 0.32) * (hL + hR) * 0.5, rs.length);
        const bankAng = Math.atan2(fC * (hR - hL), rs.width);
        const col = isBarrel ? (c % 2 === 0 ? 'fae055/d9941e' : 'faf3e1/cfc2a8') : (c === 3 ? 'df533c/9c222e' : 'fae055/d9941e');
        const stripe = ink.box(rg, col, 0, yMid, cz, rs.width - 1.1, 0.08, 1.15, 0.72, ink.kind.enamel);
        stripe.rotation.set(-slopeMid, 0, bankAng, 'YXZ');
      }

      // Painted chalk "LANDING ZONE" chevrons past the launch lip
      const landZ = hl + 26;
      ink.box(rg, 'f6eedb/cfc2a8', 0, 0.07, landZ, rs.width + 0.8, 0.04, 0.6, 0.55, ink.kind.porcelain);
      ink.box(rg, isBarrel ? '4ee0cc/228287' : 'f5c847/ba7d1d', 0, 0.07, landZ + 1.5, rs.width + 0.8, 0.04, 0.6, 0.55, ink.kind.enamel);

      ramps.push({
        pos: basePos,
        tangent: s.tangent.clone(),
        right: s.right.clone(),
        baseY: basePos.y,
        width: rs.width,
        length: rs.length,
        height: rs.height,
        hL,
        hR,
        type: rs.type,
        spinDir: rs.spinDir,
        u: rs.u,
        lat: rs.lat,
      });
    }
    ink.join(rampGroup, true);
  }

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

    for (const px of [-24, -5, 14]) {
      const q = sampleClosest(v(px, 0, 202));
      const h = q.roadY + 2.0;
      const pier = ink.box(bridgeGroup, 'c2b8a3/8c826f', px, q.roadY - h * 0.5 - 0.5, q.center.z, 3.6, h, ROAD_HALF_WIDTH * 2 + 4.4, 0.95, ink.kind.stone);
      pier.rotation.y = Math.atan2(q.tangent.x, q.tangent.z) + pi / 2;
    }
    ink.join(bridgeGroup, true);
  }

  // ---- 5. Rich Multi-Biome Town Ground (White Stone Pavements, Sunlit Grass Meadows, Cobble Plazas & Terracotta Gravel!) ----
  {
    const gridN = 140;
    const minX = -390;
    const maxX = 390;
    const minZ = -390;
    const maxZ = 390;
    const xyz = [];
    const uv = [];
    const ix = [];
    const tints = [];
    const tones = [];

    // Hand-colored crayon terrain biome palette (R,G,B 0..1)
    const B = {
      paveL:   [0.935, 0.905, 0.845], paveD:   [0.755, 0.718, 0.642], // Crisp white/ivory stone pavement!
      grassL:  [0.525, 0.702, 0.408], grassD:  [0.295, 0.468, 0.248], // Lush sunlit crayon grass meadow!
      meadowL: [0.648, 0.735, 0.432], meadowD: [0.398, 0.505, 0.258], // Warm golden-olive park grass!
      cobbleL: [0.768, 0.762, 0.742], cobbleD: [0.535, 0.530, 0.520], // Cool slate-cobble town plaza!
      gravelL: [0.855, 0.742, 0.575], gravelD: [0.635, 0.495, 0.342], // Warm terracotta courtyard gravel!
      hillL:   [0.545, 0.658, 0.408], hillD:   [0.318, 0.442, 0.258], // Outer hillside scrub & meadow!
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
        if (q.isBridge && isInCanal(x, z, 2)) {
          y = -1.8;
        } else if (d <= SIDEWALK_OUTER + 0.4) {
          y = q.roadY - 0.22;
        } else {
          const blend = sm(SIDEWALK_OUTER + 0.4, SIDEWALK_OUTER + 28, d);
          y = lerp(q.roadY + 0.12, townElevation(x, z), blend);
        }
        xyz.push(x, y, z);
        uv.push(fx * 30, fz * 30);

        // Organic spatial patches for varied realistic ground types across Bellview Town!
        const n1 = 0.5 + 0.5 * sin(x * 0.028 + cos(z * 0.024) * 1.4);
        const n2 = 0.5 + 0.5 * cos(x * 0.019 - z * 0.031 + 0.9);
        const radial = Math.hypot(x, z);

        // Start from rich meadow grass vs golden grass
        let cL = mix3(B.grassL, B.meadowL, sm(0.32, 0.72, n1));
        let cD = mix3(B.grassD, B.meadowD, sm(0.32, 0.72, n1));

        // Terracotta gravel courtyards in Market / Old Town zones
        const gravelMask = sm(0.56, 0.78, n2) * (1 - sm(235, 300, radial));
        cL = mix3(cL, B.gravelL, gravelMask * 0.85);
        cD = mix3(cD, B.gravelD, gravelMask * 0.85);

        // Cool slate-cobble stone plazas near downtown center & canal waterfront
        const cobbleMask = sm(0.58, 0.80, 1 - n1) * (1 - sm(180, 260, radial));
        cL = mix3(cL, B.cobbleL, cobbleMask * 0.78);
        cD = mix3(cD, B.cobbleD, cobbleMask * 0.78);

        // Realistic white/ivory paved stone zones bordering avenues & downtown sidewalk aprons (~35% paved, ~65% lush grass/courtyards!)
        const nearRoad = 1 - sm(SIDEWALK_OUTER + 1.5, SIDEWALK_OUTER + 22, d);
        const paveSpot = sm(0.42, 0.68, 0.5 + 0.5 * sin(x * 0.036 + z * 0.029));
        const paveMask = nearRoad * (0.28 + 0.68 * paveSpot);
        cL = mix3(cL, B.paveL, paveMask);
        cD = mix3(cD, B.paveD, paveMask);

        // Outer countryside hills blend smoothly into lush green alpine foothills!
        const hillMask = sm(245, 325, radial);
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
    ink.paintBiome(ink.geom(xyz, ix, uv), tints, tones, worldGroup, 0.22, ink.kind.earth);
  }

  // ---- 6. Turquoise Town Canal Water + Stone Embankment Walls + Bobbing Canal Boats ----
  const boats = [];
  {
    const wBasin = new T.PlaneGeometry(162, 70);
    wBasin.rotateX(-pi / 2);
    const wbMesh = ink.paint(wBasin, '72b6b1/3f7c82', worldGroup, 0.65, ink.kind.water);
    wbMesh.position.set(48, CANAL_WATER_Y, 134);

    const wChan = new T.PlaneGeometry(46, 135);
    wChan.rotateX(-pi / 2);
    const wcMesh = ink.paint(wChan, '72b6b1/3f7c82', worldGroup, 0.65, ink.kind.water);
    wcMesh.position.set(-5, CANAL_WATER_Y - 0.02, 210);

    const quay = ink.group(worldGroup);
    ink.box(quay, 'cdc4b0/968b76', 48, 1.35, 105, 152, 2.8, 2.2, 0.85, ink.kind.stone);
    ink.box(quay, 'cdc4b0/968b76', 68, 1.35, 163, 112, 2.8, 2.2, 0.85, ink.kind.stone);
    ink.box(quay, 'cdc4b0/968b76', 123, 1.35, 134, 2.2, 2.8, 60, 0.85, ink.kind.stone);
    ink.box(quay, 'cdc4b0/968b76', -27, 1.35, 134, 2.2, 2.8, 60, 0.85, ink.kind.stone);
    ink.join(quay, true);

    const boatSpecs = [
      { x: 20, z: 118, yaw: 0.12, col: 'df533c/9c222e' },
      { x: 54, z: 124, yaw: -0.2, col: '4db3a3/226b76' },
      { x: 88, z: 146, yaw: 0.35, col: 'ebb543/b8741e' },
      { x: 35, z: 151, yaw: -0.08, col: '7c86c4/484d87' },
      { x: -6, z: 175, yaw: 1.52, col: 'df533c/9c222e' },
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
      // Prominently framing the Grand Boulevard / Title Screen skyline right above the alpine peaks!
      { x: -165, y: 66, z: -315, sc: 1.38, c1: 'df533c/9c222e', c2: 'f7eed8/c9ba9e', c3: 'f5c847/ba7d1d', phase: 0.4 },
      { x: -255, y: 84, z: -285, sc: 1.15, c1: '45b5a6/1e6e78', c2: 'f7eed8/c9ba9e', c3: 'f08543/b04a1e', phase: 1.7 },
      { x: -72,  y: 78, z: -328, sc: 1.24, c1: 'f5c847/ba7d1d', c2: 'df533c/9c222e', c3: 'faf3e1/cfc2a8', phase: 2.9 },
      // Old Town, Clocktower & Market skyline balloons
      { x: 95,   y: 88, z: -315, sc: 1.28, c1: '7b86cf/434b91', c2: 'f7eed8/c9ba9e', c3: 'f08ca4/b04664', phase: 0.9 },
      { x: 285,  y: 72, z: -170, sc: 1.32, c1: 'f08242/b0481e', c2: 'faf3e1/cfc2a8', c3: '45b5a6/1e6e78', phase: 4.1 },
      { x: 315,  y: 94, z: 45,   sc: 1.18, c1: 'e87a94/a83d59', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 5.3 },
      // Harbor & Canal Bridge horizon balloons
      { x: 185,  y: 76, z: 318,  sc: 1.34, c1: '45b5a6/1e6e78', c2: 'f5c847/ba7d1d', c3: 'df533c/9c222e', phase: 2.2 },
      { x: -55,  y: 86, z: 332,  sc: 1.26, c1: 'df533c/9c222e', c2: 'faf3e1/cfc2a8', c3: '7b86cf/434b91', phase: 3.6 },
      { x: -295, y: 74, z: 120,  sc: 1.22, c1: '6eb368/39703c', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 4.9 },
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
  for (let i = 0; i < N; i += 5) {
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
