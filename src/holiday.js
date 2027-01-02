// Frostpine Village — Grand 4x-Scale Christmas & Holidays Snow Circuit (~6,250m)
// EXCLUSIVE SNOW MAP for Crayon Rally (live falling snowflakes, powdery snowdrifts, candy-cane curbs,
// snow-capped gingerbread chalets with Christmas lights, giant ornamented Christmas trees, snowmen,
// frozen skating lake with wooden holiday bridge, grounded garland string poles & 90+ smashable gift boxes!)
import { T, pi, tau, sin, cos, v, lerp, sm, clamp, makeRng } from './math.js';
import { ROAD_HALF_WIDTH, CURB_WIDTH, SIDEWALK_OUTER, BARRIER_LIMIT, CORRIDOR_LIMIT } from './track.js';

const ICE_LAKE_Y = 0.50;

const HOLIDAY_CONTROL_POINTS = [
  [-740, 3.0, 330],     // 0: Tinsel Boulevard Start/Finish (heading -Z north!)
  [-740, 3.4, -230],    // 1: Gingerbread Row Straight
  [-655, 7.2, -620],    // 2: Snowdrift Bend
  [-330, 11.4, -810],   // 3: Evergreen Crest
  [120, 12.6, -795],    // 4: Starlight Plaza Ridge
  [485, 11.0, -715],    // 5: Reindeer Run
  [755, 8.2, -480],     // 6: North Pole Avenue
  [810, 5.4, -140],     // 7: Candy-Cane S-Bend North
  [515, 4.2, 65],       // 8: Holly Square Inner Apex!
  [790, 3.6, 290],      // 9: Toyshop Boulevard
  [710, 3.0, 610],      // 10: Frostlake Approach
  [510, 2.8, 790],      // 11: Skating Rink Hairpin
  [245, 3.4, 830],      // 12: Frozen Lake Promenade
  [85, 4.4, 740],       // 13: Bridge Approach
  [-25, 7.6, 725],      // 14: Holiday Timber Bridge over the Frozen Skating Lake!
  [-195, 4.6, 755],     // 15: Snowman Lane Entry
  [-430, 4.0, 835],     // 16: Pinewood Sweeper
  [-675, 3.8, 735],     // 17: Yuletide Hairpin
  [-790, 3.3, 535],     // 18: Final Festive Sweeper
];

export function isInFrozenLake(x, z, margin = 0) {
  const inLake =
    x >= -105 - margin &&
    x <= 275 + margin &&
    z >= 490 - margin &&
    z <= 660 + margin;
  const inChannel =
    x >= -95 - margin &&
    x <= 45 + margin &&
    z >= 620 - margin &&
    z <= 960 + margin;
  return inLake || inChannel;
}

function lakeSignedDist(x, z) {
  const dx1 = Math.max(-105 - x, 0, x - 275);
  const dz1 = Math.max(490 - z, 0, z - 660);
  const d1 = Math.hypot(dx1, dz1);
  const dx2 = Math.max(-95 - x, 0, x - 45);
  const dz2 = Math.max(620 - z, 0, z - 960);
  return Math.min(Math.hypot(dx2, dz2), d1);
}

function winterPeakHeight(a, seed = 0) {
  const r1 = 1.0 - Math.abs(sin(a * 3.0 + 0.55 + seed));
  const r2 = 1.0 - Math.abs(sin(a * 6.0 - 0.95 + seed * 1.6));
  const r3 = 1.0 - Math.abs(sin(a * 11.0 + 1.9 - seed * 0.8));
  return clamp(Math.pow(r1, 1.5) * 0.52 + Math.pow(r2, 1.7) * 0.30 + Math.pow(r3, 1.9) * 0.18, 0.10, 1.0);
}

// 360° Snow-Blanketed Winter Evergreen Mountains & Sugar-Frosted Alpine Peaks!
function buildWinterPanorama(ink, worldGroup) {
  const mtnGroup = ink.group(worldGroup);

  // Layer A: Near Frosted Pine Foothills (deep pine-spruce & crisp snow slopes)
  {
    const segs = 160;
    const xyz = [], uv = [], ix = [];
    const id = ink.allocId();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const h = winterPeakHeight(a, 1.2);
      const peakH = 48 + h * 102;
      const rFoot = 1040 + 36 * sin(a * 11.0);
      const rPeak = 1175 + 28 * cos(a * 7.0);
      const rBack = 1340;

      xyz.push(ca * rFoot, -3.0, sa * rFoot);
      xyz.push(ca * (rFoot + 16), peakH * 0.55, sa * (rFoot + 16));
      xyz.push(ca * rPeak, peakH, sa * rPeak);
      xyz.push(ca * rBack, peakH * 0.5, sa * rBack);
      uv.push(f * 36, 0, f * 36, 0.5, f * 36, 1, f * 36, 1.4);
      if (i < segs) {
        const b = i * 4;
        for (let r = 0; r < 3; r++) {
          ix.push(b + r, b + r + 1, b + r + 4);
          ix.push(b + r + 1, b + r + 5, b + r + 4);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    ink.paint(g, '89b0a6/476c6e', mtnGroup, 0.65, ink.kind.rock, id);
  }

  // Layer B: Tall Snow-Blanketed Christmas Alps (glistening ice-white peaks with periwinkle-blue shadow facets!)
  {
    const segs = 180;
    const xyz = [], uv = [], ix = [];
    const id = ink.allocId();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const h = winterPeakHeight(a, 3.1);
      const peakH = 128 + h * 210;
      const rBase = 1260, rPeak = 1480, rBack = 1660;
      xyz.push(ca * rBase, 2.0, sa * rBase);
      xyz.push(ca * 1365, peakH * 0.58, sa * 1365);
      xyz.push(ca * rPeak, peakH, sa * rPeak);
      xyz.push(ca * rBack, peakH * 0.45, sa * rBack);
      uv.push(f * 44, 0, f * 44, 0.55, f * 44, 1, f * 44, 1.4);
      if (i < segs) {
        const b = i * 4;
        for (let r = 0; r < 3; r++) {
          ix.push(b + r, b + r + 1, b + r + 4);
          ix.push(b + r + 1, b + r + 5, b + r + 4);
        }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    ink.paint(g, 'eef5fc/8ca6c9', mtnGroup, 0.55, ink.kind.porcelain, id);
  }

  ink.join(mtnGroup, true);
}

export function buildHolidayTrack(ink) {
  const ctrl = HOLIDAY_CONTROL_POINTS.map(([x, y, z]) => v(x, y, z));
  const curve = new T.CatmullRomCurve3(ctrl, true, 'centripetal', 0.48);

  const N = 1400;
  const samples = [];
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = v().crossVectors(v(0, 1, 0), tangent).normalize();
    const up = v().crossVectors(right, tangent).normalize();
    samples.push({ u, pos, tangent, right, up, s: 0, curvature: 0, bank: 0, isBridge: false, isGap: false });
  }

  let totalLen = 0;
  for (let i = 0; i < N; i++) {
    const prev = samples[(i - 1 + N) % N];
    const curr = samples[i];
    const next = samples[(i + 1) % N];
    if (i > 0) totalLen += prev.pos.distanceTo(curr.pos);
    const dT = v().subVectors(next.tangent, prev.tangent);
    curr.curvature = dT.dot(curr.right) / Math.max(0.01, prev.pos.distanceTo(next.pos));
    curr.isBridge = curr.pos.x > -110 && curr.pos.x < 65 && curr.pos.z > 670 && curr.pos.z < 795;
  }
  totalLen += samples[N - 1].pos.distanceTo(samples[0].pos);

  for (let pass = 0; pass < 5; pass++) {
    const tmp = samples.map((s, i) => (samples[(i - 1 + N) % N].curvature + 2 * s.curvature + samples[(i + 1) % N].curvature) * 0.25);
    for (let i = 0; i < N; i++) samples[i].curvature = tmp[i];
  }

  let acc = 0;
  for (let i = 0; i < N; i++) {
    if (i > 0) acc += samples[i - 1].pos.distanceTo(samples[i].pos);
    samples[i].s = acc;
    const bank = samples[i].isBridge ? 0 : clamp(samples[i].curvature * 3.8, -0.095, 0.095);
    samples[i].bank = bank;
    const cb = cos(bank), sb = sin(bank);
    const r0 = samples[i].right.clone(), u0 = samples[i].up.clone();
    samples[i].right.copy(r0).multiplyScalar(cb).addScaledVector(u0, -sb).normalize();
    samples[i].up.copy(u0).multiplyScalar(cb).addScaledVector(r0, sb).normalize();
  }

  function sampleClosest(pos, hintIdx = -1) {
    let bestI = 0, bestD2 = Infinity;
    if (hintIdx >= 0) {
      const win = 36;
      for (let off = -win; off <= win; off++) {
        const idx = (hintIdx + off + N) % N;
        const p = samples[idx].pos;
        const d2 = (pos.x - p.x) ** 2 + (pos.z - p.z) ** 2;
        if (d2 < bestD2) { bestD2 = d2; bestI = idx; }
      }
      if (bestD2 > 3600) hintIdx = -1;
    }
    if (hintIdx < 0) {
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

    const s0 = samples[bestI], sNext = samples[(bestI + 1) % N], sPrev = samples[(bestI - 1 + N) % N];
    const rel = v().subVectors(pos, s0.pos);
    let seg = v().subVectors(sNext.pos, s0.pos);
    let frac = rel.dot(seg) / Math.max(1e-5, seg.lengthSq());
    let a = s0, b = sNext;
    if (frac < 0) {
      seg = v().subVectors(s0.pos, sPrev.pos);
      frac = 1 + rel.dot(seg) / Math.max(1e-5, seg.lengthSq());
      a = sPrev; b = s0;
    }
    frac = clamp(frac, 0, 1);

    const center = v().lerpVectors(a.pos, b.pos, frac);
    const tangent = v().lerpVectors(a.tangent, b.tangent, frac).normalize();
    const right = v().lerpVectors(a.right, b.right, frac).normalize();
    const up = v().lerpVectors(a.up, b.up, frac).normalize();
    const lateral = v().subVectors(pos, center).dot(right);
    const roadY = center.y + lateral * right.y;
    const u = ((a.u + (1 / N) * frac) % 1 + 1) % 1;

    return {
      index: bestI, u, center, tangent, right, up, lateral, absLateral: Math.abs(lateral),
      roadY, curvature: lerp(a.curvature, b.curvature, frac), isBridge: a.isBridge || b.isBridge, isGap: false,
    };
  }

  function townElevation(x, z) {
    const north = clamp((-z + 240) / 1060, 0, 1);
    return 2.6 + Math.pow(north, 1.25) * 9.8 + 0.75 * sin(x * 0.0055) * cos(z * 0.0055);
  }

  function groundHeightAt(x, z) {
    const cDist = lakeSignedDist(x, z);
    const q = sampleClosest(v(x, 0, z));
    let baseY = townElevation(x, z);
    if (!q.isBridge && q.absLateral <= SIDEWALK_OUTER + 5.0) {
      baseY = q.roadY - 0.42;
    } else if (!q.isBridge && q.absLateral < 60) {
      baseY = lerp(q.roadY - 0.14, baseY, sm(SIDEWALK_OUTER + 5.0, 60, q.absLateral));
    }
    if (cDist < 18) baseY = lerp(baseY, -1.1, 1 - sm(0, 18, cDist));
    const r = Math.hypot(x, z);
    if (r > 930) {
      const a = Math.atan2(z, x);
      baseY += sm(930, 1240, r) * (24 + 48 * winterPeakHeight(a, 1.2));
    }
    return baseY;
  }

  function getDistrictName(u) {
    if (u < 0.14 || u >= 0.92) return 'Tinsel Boulevard';
    if (u < 0.34) return 'Gingerbread Crest';
    if (u < 0.54) return 'Starlight Pine Woods';
    if (u < 0.72) return 'Toyshop Square';
    if (u < 0.84) return 'Frostlake Bridge';
    return 'Snowman Lane';
  }

  const worldGroup = ink.group(ink.scene);

  // ---- 1. Exclusive Multi-Biome Snowy Winter Terrain (4x World Scale: 2,500m span!) ----
  {
    const size = 2500, segs = 148;
    const g = new T.PlaneGeometry(size, size, segs, segs);
    g.rotateX(-pi / 2);
    const pos = g.attributes.position;
    const vCount = pos.count;
    const tintArr = new Float32Array(vCount * 3);
    const toneArr = new Float32Array(vCount * 3);

    const colSnow  = new T.Color('#f4f7fc'), tonSnow  = new T.Color('#b6cae3');
    const colIce   = new T.Color('#dcebf7'), tonIce   = new T.Color('#8eb0d1');
    const colPine  = new T.Color('#89b098'), tonPine  = new T.Color('#476e5e');
    const colPlaza = new T.Color('#e6ebf0'), tonPlaza = new T.Color('#a3b0bf');
    const tmpC = new T.Color(), tmpT = new T.Color();

    for (let i = 0; i < vCount; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));

      const q = sampleClosest(v(x, 0, z));
      const n1 = sin(x * 0.006 + 0.4) * cos(z * 0.006 - 0.7) + 0.45 * sin((x + z) * 0.011);
      const n2 = cos(x * 0.008 - 1.1) * sin(z * 0.008 + 0.8);
      const r = Math.hypot(x, z);

      tmpC.copy(colSnow);
      tmpT.copy(tonSnow);

      const iceW = sm(-0.15, 0.55, n1);
      tmpC.lerp(colIce, iceW * 0.75);
      tmpT.lerp(tonIce, iceW * 0.75);

      const pineW = clamp(sm(0.28, 0.78, n2) * 0.55 + sm(820, 1080, r) * 0.48, 0, 1);
      tmpC.lerp(colPine, pineW * 0.65);
      tmpT.lerp(tonPine, pineW * 0.65);

      const plazaW = (1 - sm(18, 42, q.absLateral)) * sm(-0.1, 0.5, sin(x * 0.009 - z * 0.008));
      tmpC.lerp(colPlaza, plazaW * 0.65);
      tmpT.lerp(tonPlaza, plazaW * 0.65);

      tintArr[i * 3] = tmpC.r; tintArr[i * 3 + 1] = tmpC.g; tintArr[i * 3 + 2] = tmpC.b;
      toneArr[i * 3] = tmpT.r; toneArr[i * 3 + 1] = tmpT.g; toneArr[i * 3 + 2] = tmpT.b;
    }
    g.computeVertexNormals();
    ink.paintBiome(g, tintArr, toneArr, worldGroup, 0.0, ink.kind.ground);
  }

  function makeStripGeo(innerLat, outerLat, yOffset, uScale = 0.075, skipBridge = false, onlyBridge = false) {
    const xyz = [], uv = [], ix = [];
    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      const dist = i === N ? totalLen : s.s;
      const pL = s.pos.clone().addScaledVector(s.right, innerLat).addScaledVector(s.up, yOffset);
      const pR = s.pos.clone().addScaledVector(s.right, outerLat).addScaledVector(s.up, yOffset);
      xyz.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      uv.push(0, dist * uScale, Math.abs(outerLat - innerLat) * uScale, dist * uScale);
      if (i < N) {
        const isB = samples[i].isBridge || samples[(i + 1) % N].isBridge;
        if ((skipBridge && isB) || (onlyBridge && !isB)) continue;
        const base = i * 2;
        ix.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  }

  // ---- 2. 31m 4-Lane Frosted Winter Road, Snowy Sidewalks & Candy-Cane Red/White Curbs! ----
  ink.paint(makeStripGeo(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.04, 0.06), '7a8696/475363', worldGroup, 0.52, ink.kind.asphalt);

  const sideId = ink.allocId();
  ink.paint(makeStripGeo(-(SIDEWALK_OUTER + 1.0), -(ROAD_HALF_WIDTH + CURB_WIDTH), 0.16, 0.12, true, false), 'f2f6fc/b3c6de', worldGroup, 0.65, ink.kind.porcelain, sideId);
  ink.paint(makeStripGeo(ROAD_HALF_WIDTH + CURB_WIDTH, SIDEWALK_OUTER + 1.0, 0.16, 0.12, true, false), 'f2f6fc/b3c6de', worldGroup, 0.65, ink.kind.porcelain, sideId);

  // Candy-Cane Red & Snow-White Festive Curbs!
  const curbGroup = ink.group(worldGroup);
  for (const side of [-1, 1]) {
    const inner = side < 0 ? -(ROAD_HALF_WIDTH + CURB_WIDTH) : ROAD_HALF_WIDTH;
    const outer = side < 0 ? -ROAD_HALF_WIDTH : ROAD_HALF_WIDTH + CURB_WIDTH;
    for (let i = 0; i < N; i += 2) {
      const s0 = samples[i], s1 = samples[(i + 2) % N];
      if (s0.isBridge && s1.isBridge) continue;
      const isCandy = Math.abs(s0.curvature) > 0.0085 || i < 45;
      const col = isCandy
        ? (Math.floor(i / 2) % 2 === 0 ? 'e03a3e/961b26' : 'f8fbff/bfd0e3')
        : 'e6eef7/a6bad1';
      const xyz = [
        ...s0.pos.clone().addScaledVector(s0.right, inner).addScaledVector(s0.up, 0.16).toArray(),
        ...s0.pos.clone().addScaledVector(s0.right, outer).addScaledVector(s0.up, 0.16).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, inner).addScaledVector(s1.up, 0.16).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, outer).addScaledVector(s1.up, 0.16).toArray(),
      ];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      ink.paint(g, col, curbGroup, 0.55, ink.kind.porcelain);
    }
  }
  ink.join(curbGroup, true);

  // Golden Centerlines, Snow-White Lane Dashes & Festive Red/White Checkered Start Line
  const markGroup = ink.group(worldGroup);
  for (let i = 0; i < N; i += 4) {
    const s0 = samples[i], s1 = samples[(i + 2) % N];
    const g = new T.BufferGeometry();
    const xyz = [
      ...s0.pos.clone().addScaledVector(s0.right, -0.24).addScaledVector(s0.up, 0.075).toArray(),
      ...s0.pos.clone().addScaledVector(s0.right, 0.24).addScaledVector(s0.up, 0.075).toArray(),
      ...s1.pos.clone().addScaledVector(s1.right, -0.24).addScaledVector(s1.up, 0.075).toArray(),
      ...s1.pos.clone().addScaledVector(s1.right, 0.24).addScaledVector(s1.up, 0.075).toArray(),
    ];
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
    g.setIndex([0, 1, 2, 1, 3, 2]);
    g.computeVertexNormals();
    ink.paint(g, 'fad455/c4871d', markGroup, 0.25, ink.kind.wax);
  }
  for (let i = 0; i < N; i += 6) {
    const s0 = samples[i], s1 = samples[(i + 2) % N];
    for (const laneX of [-7.75, 7.75]) {
      const g = new T.BufferGeometry();
      const xyz = [
        ...s0.pos.clone().addScaledVector(s0.right, laneX - 0.16).addScaledVector(s0.up, 0.075).toArray(),
        ...s0.pos.clone().addScaledVector(s0.right, laneX + 0.16).addScaledVector(s0.up, 0.075).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, laneX - 0.16).addScaledVector(s1.up, 0.075).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, laneX + 0.16).addScaledVector(s1.up, 0.075).toArray(),
      ];
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      ink.paint(g, 'f6faff/c2d2e3', markGroup, 0.22, ink.kind.porcelain);
    }
  }
  {
    const sf = samples[0];
    const yaw = Math.atan2(sf.tangent.x, sf.tangent.z);
    const sfG = ink.group(markGroup, sf.pos.x, sf.pos.y + 0.09, sf.pos.z);
    sfG.rotation.y = yaw;
    const cols = 16;
    const tileW = (ROAD_HALF_WIDTH * 2) / cols;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        const isRed = (r + c) % 2 === 0;
        const x = -ROAD_HALF_WIDTH + (c + 0.5) * tileW;
        const z = (r - 0.5) * 1.65;
        ink.box(sfG, isRed ? 'df3b3f/941b26' : 'f8fbff/c2d2e3', x, 0, z, tileW, 0.03, 1.65, 0.35, ink.kind.porcelain);
      }
    }
  }
  ink.join(markGroup, true);

  // ---- 3. 12 Festive Mint & Gold Painted Boost Pads (Zero Ramps!) ----
  const boostPads = [];
  const ramps = [];
  {
    const padRoot = ink.group(worldGroup);
    const padSpecs = [
      { u: 0.072, lat: -6.0 },
      { u: 0.155, lat: 5.5 },
      { u: 0.240, lat: -5.2 },
      { u: 0.325, lat: 5.5 },
      { u: 0.410, lat: 0.0 },
      { u: 0.495, lat: -6.2 },
      { u: 0.580, lat: 5.8 },
      { u: 0.665, lat: -5.0 },
      { u: 0.750, lat: 5.0 },
      { u: 0.830, lat: -6.0 },
      { u: 0.905, lat: 5.2 },
      { u: 0.960, lat: 0.0 },
    ];
    for (const ps of padSpecs) {
      const idx = Math.floor(ps.u * N) % N;
      const s = samples[idx];
      const pos = s.pos.clone().addScaledVector(s.right, ps.lat);
      pos.y = s.pos.y + ps.lat * s.right.y + 0.09;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);

      const pg = ink.group(padRoot, pos.x, pos.y, pos.z);
      pg.rotation.y = yaw;
      ink.box(pg, '47d4be/227d80', 0, 0, 0, 5.8, 0.05, 11.2, 0.72, ink.kind.enamel);
      ink.box(pg, '2c2228/1a1418', 0, -0.01, 0, 6.2, 0.04, 11.6, 0.45, ink.kind.ink);
      for (const cz of [-3.3, 0, 3.3]) {
        const lBar = ink.box(pg, 'ffe855/e08b26', -1.05, 0.045, cz, 2.55, 0.04, 0.95, 0.65, ink.kind.enamel);
        lBar.rotation.y = -0.58;
        const rBar = ink.box(pg, 'ffe855/e08b26', 1.05, 0.045, cz, 2.55, 0.04, 0.95, 0.65, ink.kind.enamel);
        rBar.rotation.y = 0.58;
      }
      boostPads.push({ pos: pos.clone(), tangent: s.tangent.clone(), right: s.right.clone(), halfW: 3.2, halfL: 6.0, lat: ps.lat });
    }
    ink.join(padRoot, true);
  }

  // ---- 4. Timber Holiday Bridge over the Frozen Ice Skating Lake! ----
  {
    const bridgeGroup = ink.group(worldGroup);
    ink.paint(makeStripGeo(-(ROAD_HALF_WIDTH + 1.2), ROAD_HALF_WIDTH + 1.2, -0.58, 0.08, false, true), '9c6038/5e361c', bridgeGroup, 0.8, ink.kind.wood);
    for (let i = 0; i < N; i++) {
      const s = samples[i];
      if (!s.isBridge) continue;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);
      for (const side of [-1, 1]) {
        const rp = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.9));
        const b = ink.box(bridgeGroup, 'df3b3f/941b26', rp.x, rp.y + 0.72, rp.z, 0.52, 1.45, 3.6, 0.85, ink.kind.wax);
        b.rotation.y = yaw;
        // Snow-cap strip along bridge parapet
        const cap = ink.box(bridgeGroup, 'f6faff/bfd0e3', rp.x, rp.y + 1.52, rp.z, 0.62, 0.25, 3.6, 0.65, ink.kind.porcelain);
        cap.rotation.y = yaw;
      }
      if (i % 5 === 0) {
        for (const side of [-1, 1]) {
          const pPos = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.95));
          ink.box(bridgeGroup, '8c552e/543018', pPos.x, pPos.y * 0.5 - 0.5, pPos.z, 1.4, pPos.y + 2.2, 1.4, 0.85, ink.kind.wood);
          ink.cyl(bridgeGroup, '4a3a3e/2a2024', pPos.x, pPos.y + 2.2, pPos.z, 0.14, 0.18, 2.2, 6, 0.8, ink.kind.ink);
          ink.oval(bridgeGroup, 'ffe57a/d98d1e', pPos.x, pPos.y + 3.45, pPos.z, 0.48, 0.52, 0.48, 0.75, null, ink.kind.enamel, 7);
        }
      }
    }
    ink.join(bridgeGroup, true);
  }

  // ---- 5. Gleaming Frozen Ice Skating Lake & Decorated Ice Rink Tree (4x Scale!) ----
  {
    const wLake = new T.PlaneGeometry(410, 185);
    wLake.rotateX(-pi / 2);
    ink.paint(wLake, '9adcf0/5ea4c4', worldGroup, 0.55, ink.kind.enamel).position.set(85, ICE_LAKE_Y, 574);

    const wChan = new T.PlaneGeometry(150, 360);
    wChan.rotateX(-pi / 2);
    ink.paint(wChan, '9adcf0/5ea4c4', worldGroup, 0.55, ink.kind.enamel).position.set(-25, ICE_LAKE_Y - 0.02, 790);

    const quay = ink.group(worldGroup);
    ink.box(quay, 'eef5fc/b3c6de', 85, 1.25, 488, 370, 2.4, 3.5, 0.82, ink.kind.porcelain);
    ink.box(quay, 'eef5fc/b3c6de', 155, 1.25, 662, 235, 2.4, 3.5, 0.82, ink.kind.porcelain);
    ink.oval(quay, 'f5f9ff/b8cce0', 110, ICE_LAKE_Y + 0.4, 574, 15.0, 2.2, 15.0, 0.75, null, ink.kind.porcelain, 10);
    ink.cyl(quay, '7d4a26/4a2912', 110, ICE_LAKE_Y + 3.4, 574, 1.2, 1.5, 5.5, 8, 0.85, ink.kind.wood);
    for (let t = 0; t < 4; t++) {
      const r = 8.4 - t * 1.65;
      const y = ICE_LAKE_Y + 6.2 + t * 4.2;
      ink.cyl(quay, '2f7a4d/194730', 110, y, 574, 0.4, r, 5.2, 9, 0.88, ink.kind.leaf);
      ink.cyl(quay, 'f4f8fd/b8cce0', 110, y + 1.1, 574, 0.3, r * 0.78, 1.7, 9, 0.65, ink.kind.porcelain);
    }
    ink.oval(quay, 'ffe855/e08b26', 110, ICE_LAKE_Y + 23.0, 574, 1.65, 1.85, 0.7, 0.8, null, ink.kind.enamel, 8);
    ink.join(quay, true);
  }

  // ---- 6. 360° Snow-Blanketed Winter Alps + Festive Holiday Hot Air Balloons! ----
  buildWinterPanorama(ink, worldGroup);

  const balloons = [];
  {
    const makeBandLathe = (r0, y0, r1, y1, r2, y2, segs = 14) =>
      new T.LatheGeometry([new T.Vector2(r0, y0), new T.Vector2(r1, y1), new T.Vector2(r2, y2)], segs);

    const balloonSpecs = [
      { x: -690, y: 120, z: -640, sc: 2.38, c1: 'df3b3f/941b26', c2: 'f8fbff/c2d2e3', c3: '348c52/1b5233', phase: 0.4 },
      { x: -860, y: 146, z: -560, sc: 2.15, c1: '348c52/1b5233', c2: 'f5c847/ba7d1d', c3: 'df3b3f/941b26', phase: 1.6 },
      { x: -515, y: 132, z: -760, sc: 2.28, c1: 'f5c847/ba7d1d', c2: 'df3b3f/941b26', c3: 'f8fbff/c2d2e3', phase: 2.8 },
      { x: -110, y: 154, z: -1010, sc: 2.60, c1: '4d9ee0/245d99', c2: 'f8fbff/c2d2e3', c3: 'f5c847/ba7d1d', phase: 0.9 },
      { x: 380,  y: 142, z: -975, sc: 2.55, c1: 'df3b3f/941b26', c2: 'f5c847/ba7d1d', c3: '348c52/1b5233', phase: 4.1 },
      { x: 960,  y: 138, z: -535, sc: 2.50, c1: '348c52/1b5233', c2: 'f8fbff/c2d2e3', c3: 'df3b3f/941b26', phase: 5.2 },
      { x: 1020, y: 152, z: 165,  sc: 2.60, c1: 'df3b3f/941b26', c2: 'f8fbff/c2d2e3', c3: 'f5c847/ba7d1d', phase: 2.2 },
      { x: 640,  y: 144, z: 980,  sc: 2.55, c1: '4d9ee0/245d99', c2: 'f8fbff/c2d2e3', c3: 'df3b3f/941b26', phase: 3.5 },
      { x: -220, y: 150, z: 1035, sc: 2.60, c1: '348c52/1b5233', c2: 'f5c847/ba7d1d', c3: 'f8fbff/c2d2e3', phase: 4.8 },
      { x: -980, y: 136, z: 420,  sc: 2.45, c1: 'df3b3f/941b26', c2: 'f8fbff/c2d2e3', c3: '348c52/1b5233', phase: 1.3 },
      { x: -175, y: 124, z: -130, sc: 2.00, c1: 'df3b3f/941b26', c2: 'f5c847/ba7d1d', c3: 'f8fbff/c2d2e3', phase: 2.5 },
      { x: 255,  y: 128, z: 245,  sc: 2.05, c1: '348c52/1b5233', c2: 'f8fbff/c2d2e3', c3: 'f5c847/ba7d1d', phase: 3.9 },
    ];

    for (const bs of balloonSpecs) {
      const bg = ink.group(worldGroup, bs.x, bs.y, bs.z);
      bg.scale.setScalar(bs.sc);
      ink.paint(makeBandLathe(0.01, 14.8, 4.4, 14.2, 7.6, 11.4, 14), bs.c1, bg, 0.85, ink.kind.wax);
      ink.paint(makeBandLathe(7.6, 11.4, 8.6, 8.6, 7.8, 5.8, 14), bs.c2, bg, 0.85, ink.kind.porcelain);
      ink.paint(makeBandLathe(7.8, 5.8, 6.2, 3.4, 4.2, 1.4, 14), bs.c3, bg, 0.85, ink.kind.wax);
      ink.paint(makeBandLathe(4.2, 1.4, 2.9, 0.2, 2.1, -0.7, 14), bs.c1, bg, 0.82, ink.kind.wax);
      for (let r = 0; r < 6; r++) {
        const a = (r / 6) * tau;
        const gore = ink.box(bg, r % 2 === 0 ? bs.c1 : bs.c3, cos(a) * 8.15, 8.5, sin(a) * 8.15, 0.45, 5.2, 1.5, 0.65, ink.kind.wax);
        gore.rotation.y = -a;
      }
      const eqRing = ink.paint(new T.TorusGeometry(8.25, 0.24, 6, 18), bs.c1, bg, 0.72, ink.kind.wax);
      eqRing.rotation.x = pi / 2;
      eqRing.position.y = 8.6;
      ink.oval(bg, 'ffe866/e88524', 0, -0.65, 0, 1.45, 1.8, 1.45, 0.6, null, ink.kind.enamel, 8);
      for (const sx of [-1.15, 1.15]) {
        for (const sz of [-1.15, 1.15]) {
          ink.box(bg, '4a3a3e/2a2024', sx, -2.55, sz, 0.12, 3.8, 0.12, 0.5, ink.kind.ink);
        }
      }
      ink.box(bg, 'c99252/875829', 0, -5.0, 0, 2.9, 2.1, 2.9, 0.9, ink.kind.wood);
      ink.box(bg, '8f5830/573118', 0, -3.95, 0, 3.15, 0.34, 3.15, 0.85, ink.kind.wood);
      ink.join(bg, true);
      balloons.push({ node: bg, baseX: bs.x, baseY: bs.y, baseZ: bs.z, phase: bs.phase });
    }
  }

  function animate(t) {
    for (const bl of balloons) {
      bl.node.position.y = bl.baseY + sin(t * 0.55 + bl.phase) * 3.8;
      bl.node.position.x = bl.baseX + cos(t * 0.18 + bl.phase) * 5.2;
      bl.node.rotation.y = t * 0.12 + bl.phase;
      bl.node.rotation.z = sin(t * 0.72 + bl.phase) * 0.045;
    }
  }

  const minimapPoints = [];
  for (let i = 0; i < N; i += 10) minimapPoints.push({ x: samples[i].pos.x, z: samples[i].pos.z });

  function setAtmosphere() {}
  function dispose() { ink.scene.remove(worldGroup); }

  return {
    id: 'frostpine',
    name: 'Frostpine Village',
    hasSnow: true, // EXCLUSIVE SNOW FLAG!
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
    isInWater: isInFrozenLake,
    animate,
    setAtmosphere,
    minimapPoints,
    dispose,
  };
}

// =========================================================================
// FROSTPINE VILLAGE HOLIDAY ARCHITECTURE, CHRISTMAS TREES, SNOWMEN & GIFT PROPS
// =========================================================================
export function buildHolidayScenery(ink, track) {
  const rng = makeRng(251225);
  const holidayRoot = ink.group(ink.scene);

  const GRID = 8;
  const GRID_MIN = -1150;
  const GRID_SPAN = 2300;
  const chunks = [];
  for (let i = 0; i < GRID * GRID; i++) chunks.push(ink.group(holidayRoot));

  function getChunk(x, z) {
    const gx = clamp(Math.floor(((x - GRID_MIN) / GRID_SPAN) * GRID), 0, GRID - 1);
    const gz = clamp(Math.floor(((z - GRID_MIN) / GRID_SPAN) * GRID), 0, GRID - 1);
    return chunks[gz * GRID + gx];
  }

  const placed = [];
  const colliders = [];
  const flags = [];

  function registerCollider(x, z, w, d, yaw) {
    const halfW = w * 0.5, halfD = d * 0.5;
    colliders.push({
      x, z, halfW, halfD, cosY: cos(yaw), sinY: sin(yaw),
      boundR: Math.hypot(halfW, halfD) + 2.5,
    });
  }

  function overlaps(x, z, r) {
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if ((x - p.x) ** 2 + (z - p.z) ** 2 < (r + p.r) ** 2) return true;
    }
    return false;
  }

  function isFootprintClear(cx, cz, w, d, yaw, minRoadDist = SIDEWALK_OUTER + 0.5) {
    const fx = sin(yaw), fz = cos(yaw), rx = cos(yaw), rz = -sin(yaw);
    const hw = w * 0.5, hd = d * 0.5;
    for (const [lx, lz] of [[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]]) {
      const px = cx + rx * lx + fx * lz, pz = cz + rz * lx + fz * lz;
      if (isInFrozenLake(px, pz, 3.0)) return false;
      if (track.sampleClosest(v(px, 0, pz)).absLateral < minRoadDist) return false;
    }
    return true;
  }

  // ---- 1. Candy-Cane & Pine Garland Christmas Start/Finish Archway ----
  {
    const sf = track.samples[0];
    const yaw = Math.atan2(sf.tangent.x, sf.tangent.z);
    const g = ink.group(holidayRoot, sf.pos.x, sf.pos.y, sf.pos.z);
    g.rotation.y = yaw;
    const span = ROAD_HALF_WIDTH + 3.0;
    for (const side of [-1, 1]) {
      // Candy-cane red & white striped start towers!
      for (let s = 0; s < 6; s++) {
        ink.cyl(g, s % 2 === 0 ? 'e03a3e/961b26' : 'f8fbff/c2d2e3', side * span, 1.1 + s * 2.0, 0, 1.05, 1.05, 2.05, 10, 0.9, ink.kind.porcelain);
      }
      ink.oval(g, 'ffe855/e08b26', side * span, 12.6, 0, 1.2, 1.2, 1.2, 0.8, null, ink.kind.enamel, 8);
    }
    // Lush pine garland overhead beam + glowing gold star & holiday lights!
    ink.box(g, '2d7849/18472e', 0, 11.4, 0, span * 2 + 2.2, 2.5, 1.5, 0.95, ink.kind.leaf);
    ink.box(g, 'f6faff/bfd0e3', 0, 12.7, 0, span * 2 + 2.4, 0.45, 1.65, 0.72, ink.kind.porcelain);
    ink.oval(g, 'ffe855/e08b26', 0, 14.1, 0, 1.7, 1.7, 0.55, 0.85, null, ink.kind.enamel, 8);
    const bulbCols = ['ff595e/a81c26', 'ffe855/d98d1e', '4ee0cc/227d80', 'f8fbff/bfd0e3'];
    for (let k = -9; k <= 9; k++) {
      ink.oval(g, bulbCols[Math.abs(k) % bulbCols.length], k * 1.9, 10.6, 0.85, 0.36, 0.42, 0.36, 0.7, null, ink.kind.enamel, 7);
      ink.oval(g, bulbCols[Math.abs(k) % bulbCols.length], k * 1.9, 10.6, -0.85, 0.36, 0.42, 0.36, 0.7, null, ink.kind.enamel, 7);
    }
    ink.join(g, true);
  }

  // ---- Reusable Holiday Asset Builders ----
  function addChristmasTree(parent, x, y, z, scale = 1.0, decorated = true) {
    const tg = ink.group(parent, x, y, z);
    tg.scale.setScalar(scale);
    ink.cyl(tg, '7d4a26/4a2912', 0, 1.3, 0, 0.48, 0.62, 2.6, 7, 0.85, ink.kind.wood);
    for (let tier = 0; tier < 4; tier++) {
      const r = 3.6 - tier * 0.72;
      const ty = 2.8 + tier * 2.15;
      ink.cyl(tg, '2d7849/18472e', 0, ty, 0, 0.25, r, 2.85, 9, 0.9, ink.kind.leaf);
      ink.cyl(tg, 'f5f9ff/b8cce0', 0, ty + 0.65, 0, 0.2, r * 0.76, 0.95, 9, 0.65, ink.kind.porcelain);
      if (decorated) {
        const orbCols = ['e03a3e/961b26', 'ffe855/d98d1e', '4ea8e0/245d99', 'f0789c/ad3b60'];
        for (let b = 0; b < 5; b++) {
          const a = (b / 5) * tau + tier * 0.7;
          ink.oval(tg, orbCols[(b + tier) % orbCols.length], cos(a) * (r * 0.72), ty - 0.55, sin(a) * (r * 0.72), 0.32, 0.32, 0.32, 0.7, null, ink.kind.enamel, 6);
        }
      }
    }
    if (decorated) {
      ink.oval(tg, 'ffe855/e08b26', 0, 11.4, 0, 0.78, 0.92, 0.36, 0.8, null, ink.kind.enamel, 7);
    }
  }

  function addSnowman(parent, x, y, z, yaw = 0, scale = 1.0) {
    const sg = ink.group(parent, x, y, z);
    sg.rotation.y = yaw;
    sg.scale.setScalar(scale);
    ink.oval(sg, 'f7fbff/bdd0e6', 0, 0.95, 0, 1.05, 0.98, 1.05, 0.88, null, ink.kind.porcelain, 9);
    ink.oval(sg, 'f7fbff/bdd0e6', 0, 2.25, 0, 0.78, 0.75, 0.78, 0.88, null, ink.kind.porcelain, 9);
    ink.oval(sg, 'f7fbff/bdd0e6', 0, 3.25, 0, 0.55, 0.54, 0.55, 0.88, null, ink.kind.porcelain, 8);
    // Bright holiday scarf + top hat + carrot nose!
    const scarfCol = rng() < 0.5 ? 'e03a3e/961b26' : '3fa69b/1d5e63';
    ink.cyl(sg, scarfCol, 0, 2.82, 0, 0.58, 0.62, 0.32, 8, 0.82, ink.kind.wax);
    ink.box(sg, scarfCol, 0.45, 2.35, 0.45, 0.24, 0.9, 0.16, 0.75, ink.kind.wax);
    ink.cyl(sg, '2e242b/171217', 0, 3.78, 0, 0.66, 0.66, 0.14, 8, 0.85, ink.kind.ink);
    ink.cyl(sg, '2e242b/171217', 0, 4.25, 0, 0.42, 0.44, 0.85, 8, 0.85, ink.kind.ink);
    ink.cyl(sg, 'f07832/b04215', 0, 3.22, 0.62, 0.04, 0.14, 0.68, 6, 0.75, ink.kind.wax).rotation.x = pi / 2;
    // Twig arms
    const aL = ink.box(sg, '7d4a26/4a2912', -1.05, 2.4, 0, 1.2, 0.12, 0.12, 0.7, ink.kind.wood);
    aL.rotation.z = 0.32;
    const aR = ink.box(sg, '7d4a26/4a2912', 1.05, 2.4, 0, 1.2, 0.12, 0.12, 0.7, ink.kind.wood);
    aR.rotation.z = -0.32;
  }

  // ---- Reusable Richly Detailed Alpine Holiday Architecture Builders ----
  function addWinterWindow(g, x, y, z, w, h, rotY = 0, opts = {}) {
    const wg = ink.group(g, x, y, z);
    wg.rotation.y = rotY;
    const warm = opts.warm !== false;
    const frameCol = opts.frameCol || '6e4122/3f2210';
    ink.box(wg, frameCol, 0, 0, 0.08, w + 0.34, h + 0.34, 0.16, 0.78, ink.kind.wood);
    ink.box(wg, warm ? 'ffe885/e09c2b' : '82b5d6/436d91', 0, 0, 0.13, w, h, 0.08, 0.65, ink.kind.enamel);
    // Crisp wooden cross mullions
    ink.box(wg, frameCol, 0, 0, 0.17, 0.11, h + 0.04, 0.06, 0.55, ink.kind.wood);
    ink.box(wg, frameCol, 0, 0.05, 0.17, w + 0.04, 0.11, 0.06, 0.55, ink.kind.wood);
    // Snow-laden windowsill ledge
    ink.box(wg, 'f7fbff/bfd0e6', 0, -h * 0.5 - 0.18, 0.22, w + 0.52, 0.24, 0.34, 0.68, ink.kind.porcelain);
    if (opts.shutter) {
      const sw = Math.min(0.68, w * 0.36);
      ink.box(wg, opts.shutter, -(w * 0.5 + sw * 0.5 + 0.12), 0, 0.14, sw, h + 0.16, 0.11, 0.72, ink.kind.wax);
      ink.box(wg, opts.shutter, +(w * 0.5 + sw * 0.5 + 0.12), 0, 0.14, sw, h + 0.16, 0.11, 0.72, ink.kind.wax);
    }
    if (opts.garland) {
      ink.box(wg, '2d7849/18472e', 0, h * 0.5 + 0.22, 0.20, w + 0.55, 0.26, 0.22, 0.68, ink.kind.leaf);
    }
  }

  function addSnowRoof(parent, yBase, w, d, roofH, roofCol, opts = {}) {
    const hw = w * 0.5 + 0.95, hd = d * 0.5 + 0.95;
    const rPos = [
      -hw, 0, hd,  hw, 0, hd,  hw, roofH, 0,  -hw, 0, hd,  hw, roofH, 0, -hw, roofH, 0,
       hw, 0, -hd, -hw, 0, -hd, -hw, roofH, 0,  hw, 0, -hd, -hw, roofH, 0,  hw, roofH, 0,
      -hw, 0, -hd, -hw, 0, hd, -hw, roofH, 0,
       hw, 0, hd,   hw, 0, -hd, hw, roofH, 0,
    ];
    const rGeo = new T.BufferGeometry();
    rGeo.setAttribute('position', new T.Float32BufferAttribute(rPos, 3));
    rGeo.computeVertexNormals();
    const rMesh = ink.paint(rGeo, roofCol, parent, 0.94, ink.kind.wax);
    rMesh.position.y = yBase;

    // Thick pillowy snow blanket crowning the pitched alpine roof!
    const snowRoof = ink.paint(rGeo.clone(), 'f7fbff/bfd0e6', parent, 0.76, ink.kind.porcelain);
    snowRoof.position.y = yBase + 0.42;
    snowRoof.scale.set(1.015, 0.97, 1.015);

    // Snow-capped brick chimney
    const cx = opts.chimneyX ?? w * 0.28;
    ink.box(parent, 'c95740/852720', cx, yBase + roofH * 0.66, -d * 0.16, 1.45, 3.4, 1.45, 0.88, ink.kind.stone);
    ink.box(parent, 'f7fbff/bfd0e6', cx, yBase + roofH * 0.66 + 1.75, -d * 0.16, 1.72, 0.42, 1.72, 0.72, ink.kind.porcelain);

    // Optional cozy front dormer window popping out of the snowy roof!
    if (opts.dormer) {
      const dg = ink.group(parent, opts.dormerX ?? 0, yBase + roofH * 0.34, hd * 0.48);
      ink.box(dg, opts.dormerWall || 'f2e3cc/c2ad8e', 0, 0.85, 0, 2.5, 1.85, 2.3, 0.85, ink.kind.porcelain);
      addWinterWindow(dg, 0, 0.9, 1.15, 1.25, 1.15, 0, { warm: true });
      const dr = ink.box(dg, 'f7fbff/bfd0e6', 0, 2.0, 0.15, 3.0, 0.55, 2.8, 0.78, ink.kind.porcelain);
      dr.rotation.x = 0.24;
    }

    // Colorful glowing Christmas string lights lining the front eave!
    const lightCols = ['ff595e/a81c26', 'ffe855/d98d1e', '4ee0cc/227d80', '66b2ff/245d99'];
    const nBulbs = Math.max(5, Math.floor(w / 1.7));
    for (let b = 0; b < nBulbs; b++) {
      const bx = lerp(-hw + 0.65, hw - 0.65, b / (nBulbs - 1));
      ink.oval(parent, lightCols[b % lightCols.length], bx, yBase - 0.14, hd + 0.06, 0.24, 0.28, 0.24, 0.65, null, ink.kind.enamel, 6);
    }
  }

  // 1. Half-Timbered Bavarian Alpine Chalet (Stone Plinth, Timber Framing, Carved Balcony, Shuttered Windows & Dormer!)
  function addAlpineChalet(parent, x, y, z, yaw, w, h, d, wallCol, roofCol, shutterCol = '2f7a4d/194730', registerCol = true) {
    const cg = ink.group(parent, x, y, z);
    cg.rotation.y = yaw;
    const timber = '6e4122/3f2210';

    // Deep snow-anchored alpine stone foundation so it NEVER floats on hillsides!
    ink.box(cg, 'c7d1de/8493a8', 0, -0.5, 0, w + 0.55, 3.4, d + 0.55, 0.90, ink.kind.stone);
    ink.box(cg, wallCol, 0, 1.2 + h * 0.5, 0, w, h, d, 0.94, ink.kind.porcelain);

    // Authentic half-timber corner posts, horizontal floor-line belt & diagonal timber braces!
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        ink.box(cg, timber, sx * (w * 0.5 - 0.08), 1.2 + h * 0.5, sz * (d * 0.5 - 0.08), 0.42, h + 0.06, 0.42, 0.78, ink.kind.wood);
      }
    }
    if (h > 5.8) {
      ink.box(cg, timber, 0, 1.2 + h * 0.52, 0, w + 0.28, 0.36, d + 0.28, 0.80, ink.kind.wood);
    }

    // Carved Wooden Alpine Balcony on upper floor (when tall enough)
    const fz = d * 0.5;
    if (h > 6.2) {
      const by = 1.2 + h * 0.52;
      const bw = w * 0.68;
      ink.box(cg, '8c562e/543018', 0, by, fz + 0.95, bw, 0.28, 1.9, 0.85, ink.kind.wood);
      ink.box(cg, 'f7fbff/bfd0e6', 0, by + 0.18, fz + 1.65, bw + 0.15, 0.16, 0.45, 0.65, ink.kind.porcelain);
      ink.box(cg, '784724/472712', 0, by + 1.05, fz + 1.82, bw, 0.18, 0.18, 0.72, ink.kind.wood);
      for (let rx = -bw * 0.46; rx <= bw * 0.47; rx += 0.95) {
        ink.box(cg, '784724/472712', rx, by + 0.56, fz + 1.82, 0.14, 0.95, 0.14, 0.62, ink.kind.wood);
      }
      for (const cx of [-bw * 0.38, 0, bw * 0.38]) {
        ink.box(cg, timber, cx, by - 0.38, fz + 0.65, 0.28, 0.55, 1.25, 0.72, ink.kind.wood);
      }
    }

    // Cozy Front Timber Doorway with Holiday Holly Wreath, Red Bow, Porch Awning & Golden Lantern!
    ink.box(cg, '7d4724/4a2812', 0, 2.55, fz + 0.08, 2.15, 3.1, 0.24, 0.88, ink.kind.wood);
    ink.box(cg, 'f7fbff/bfd0e6', 0, 4.35, fz + 0.62, 3.1, 0.34, 1.25, 0.75, ink.kind.porcelain);
    ink.paint(new T.TorusGeometry(0.54, 0.17, 6, 14), '2d7849/18472e', cg, 0.75, ink.kind.leaf).position.set(0, 3.0, fz + 0.24);
    ink.oval(cg, 'e03a3e/961b26', 0, 2.54, fz + 0.30, 0.24, 0.24, 0.14, 0.7, null, ink.kind.enamel, 6);
    ink.oval(cg, 'ffe875/d98d1e', 1.48, 3.45, fz + 0.26, 0.24, 0.32, 0.24, 0.68, null, ink.kind.enamel, 6);

    // Multi-pane glowing shuttered windows on FRONT & BOTH SIDES!
    for (const wx of [-w * 0.32, w * 0.32]) {
      addWinterWindow(cg, wx, 3.05, fz, 1.85, 1.85, 0, { shutter: shutterCol, warm: true, garland: true });
      if (h > 6.2) {
        addWinterWindow(cg, wx, 1.2 + h * 0.76, fz, 1.75, 1.75, 0, { shutter: shutterCol, warm: true });
      }
    }
    for (const side of [-1, 1]) {
      addWinterWindow(cg, side * (w * 0.5), 3.1, 0, 1.8, 1.75, side * (pi / 2), { shutter: shutterCol, warm: true });
      if (h > 6.2) {
        addWinterWindow(cg, side * (w * 0.5), 1.2 + h * 0.76, 0, 1.7, 1.65, side * (pi / 2), { shutter: shutterCol, warm: rng() < 0.7 });
      }
    }

    const roofH = Math.max(3.6, w * 0.33);
    addSnowRoof(cg, 1.2 + h, w, d, roofH, roofCol, { dormer: w >= 10.5, dormerWall: wallCol });

    if (registerCol) {
      registerCollider(x, z, w + 0.6, d + 0.6, yaw);
      placed.push({ x, z, r: Math.hypot(w, d) * 0.5 + 1.8 });
    }
  }

  // 2. Grand Two-Story Alpine Ski Lodge & Fireplace Resort Inn (Stone Chimney Tower, Skis & Grand Gable Glass!)
  function addSkiLodge(parent, x, y, z, yaw) {
    const lg = ink.group(parent, x, y, z);
    lg.rotation.y = yaw;
    const w = 20.5, h = 8.4, d = 12.0;

    // Deep stone base + warm cedar log walls
    ink.box(lg, 'c2ccd9/7f8ea3', 0, -0.5, 0, w + 0.7, 3.4, d + 0.7, 0.90, ink.kind.stone);
    ink.box(lg, 'c9874e/824d22', 0, 1.2 + h * 0.5, 0, w, h, d, 0.95, ink.kind.wood);
    ink.box(lg, '6e4122/3f2210', 0, 5.4, 0, w + 0.35, 0.42, d + 0.35, 0.82, ink.kind.wood);

    // Tall exterior cobblestone fireplace chimney climbing the right facade!
    ink.box(lg, 'aeb9c7/707d91', w * 0.5 + 0.8, 7.6, -1.2, 2.4, 15.8, 3.2, 0.92, ink.kind.stone);
    ink.box(lg, 'f7fbff/bfd0e6', w * 0.5 + 0.8, 15.7, -1.2, 2.7, 0.48, 3.5, 0.75, ink.kind.porcelain);

    // Grand Front Covered Timber Portico with A-Frame Gable Glass & Glowing Lodge Sign!
    const fz = d * 0.5;
    for (const px of [-3.8, 3.8]) {
      ink.cyl(lg, '6e4122/3f2210', px, 3.8, fz + 2.4, 0.38, 0.44, 5.6, 8, 0.85, ink.kind.wood);
      ink.box(lg, 'c2ccd9/7f8ea3', px, 1.1, fz + 2.4, 1.15, 1.2, 1.15, 0.85, ink.kind.stone);
    }
    ink.box(lg, '784724/472712', 0, 6.6, fz + 2.4, 8.6, 0.52, 0.52, 0.85, ink.kind.wood);
    const pRoof = ink.box(lg, 'f7fbff/bfd0e6', 0, 7.6, fz + 1.4, 9.6, 0.68, 4.4, 0.85, ink.kind.porcelain);
    pRoof.rotation.x = 0.24;
    // Glowing golden lodge signboard on portico beam
    ink.box(lg, '2f7a4d/194730', 0, 6.6, fz + 2.75, 6.4, 1.25, 0.24, 0.88, ink.kind.wax);
    ink.box(lg, 'ffe866/e08b26', 0, 6.6, fz + 2.90, 5.4, 0.65, 0.12, 0.72, ink.kind.enamel);

    // Grand double doorway + giant glowing panoramic fireplace lodge windows!
    ink.box(lg, '6e4122/3f2210', 0, 2.75, fz + 0.1, 3.2, 3.5, 0.24, 0.88, ink.kind.wood);
    ink.paint(new T.TorusGeometry(0.62, 0.18, 6, 14), '2d7849/18472e', lg, 0.75, ink.kind.leaf).position.set(0, 3.2, fz + 0.26);
    for (const wx of [-6.8, 6.8]) {
      addWinterWindow(lg, wx, 3.2, fz, 3.0, 2.2, 0, { shutter: 'e03a3e/961b26', warm: true, garland: true });
      addWinterWindow(lg, wx, 7.2, fz, 2.8, 2.0, 0, { shutter: '2f7a4d/194730', warm: true });
    }
    addWinterWindow(lg, 0, 7.2, fz, 3.6, 2.1, 0, { warm: true });

    // Colorful Alpine Skis leaning in a snow rack outside the lodge porch!
    const skiCols = ['e03a3e/961b26', '4ea8e0/245d99', 'ffe855/d98d1e', '4ee0cc/227d80'];
    for (let s = 0; s < 4; s++) {
      const sk = ink.box(lg, skiCols[s], -5.8 + s * 0.52, 2.1, fz + 1.5, 0.24, 2.65, 0.10, 0.75, ink.kind.enamel);
      sk.rotation.x = -0.22;
      sk.rotation.z = (s - 1.5) * 0.08;
    }

    addSnowRoof(lg, 1.2 + h, w, d, 5.4, '2f7a4d/194730', { dormer: true, dormerX: -5.2, dormerWall: 'f2e3cc/c2ad8e', chimneyX: -w * 0.34 });
    addSnowRoof(lg, 1.2 + h + 0.01, w * 0.38, d * 0.5, 3.2, 'e03a3e/961b26', { chimneyX: 0 });
    registerCollider(x, z, w + 1.0, d + 2.2, yaw);
    placed.push({ x, z, r: 13.5 });
  }

  // 3. Festive Gingerbread Toy Workshop & Bakery (Candy-Cane Columns, Striped Awning & Gift Stacks!)
  function addToyWorkshop(parent, x, y, z, yaw) {
    addAlpineChalet(parent, x, y, z, yaw, 18.5, 8.2, 11.5, 'd68c54/8c4f24', 'e03a3e/961b26', '2f7a4d/194730', true);
    const sg = ink.group(parent, x, y, z);
    sg.rotation.y = yaw;
    const fz = 11.5 * 0.5;
    // Striped red & cream festive toyshop awning across the storefront!
    for (let s = 0; s < 8; s++) {
      const ax = -7.0 + s * 2.0;
      const aw = ink.box(sg, s % 2 === 0 ? 'e03a3e/961b26' : 'f8fbff/c2d2e3', ax, 4.6, fz + 1.15, 2.02, 0.18, 2.4, 0.75, ink.kind.wax);
      aw.rotation.x = 0.30;
    }
    // Candy-cane striped corner porch pillars!
    for (const px of [-7.8, 7.8]) {
      for (let k = 0; k < 4; k++) {
        ink.cyl(sg, k % 2 === 0 ? 'e03a3e/961b26' : 'f8fbff/c2d2e3', px, 1.5 + k * 0.92, fz + 2.1, 0.30, 0.30, 0.94, 8, 0.82, ink.kind.porcelain);
      }
    }
    // Glowing Toyshop marquee & stacked gift boxes out front!
    ink.box(sg, 'ffe866/e08b26', 0, 9.8, fz + 0.55, 11.4, 2.1, 0.55, 0.92, ink.kind.enamel);
    ink.box(sg, 'e03a3e/961b26', 0, 9.8, fz + 0.88, 9.8, 1.25, 0.14, 0.78, ink.kind.wax);
    ink.box(sg, '348c52/1b5233', -5.4, 1.25, fz + 1.4, 2.2, 2.2, 2.2, 0.85, ink.kind.wax);
    ink.box(sg, 'ffe855/d98d1e', -5.4, 1.25, fz + 1.4, 2.35, 0.36, 2.35, 0.7, ink.kind.enamel);
    ink.box(sg, 'e03a3e/961b26', 5.2, 1.1, fz + 1.5, 1.9, 1.9, 1.9, 0.85, ink.kind.wax);
    ink.box(sg, 'f8fbff/c2d2e3', 5.2, 1.1, fz + 1.5, 0.35, 2.02, 2.02, 0.7, ink.kind.porcelain);
  }

  // 4. Snowy Alpine Clock-Tower Chapel / Town Hall (Soaring Snow-Dusted Steeple & Glowing Clockface!)
  function addWinterBellTower(parent, x, y, z, yaw) {
    const bg = ink.group(parent, x, y, z);
    bg.rotation.y = yaw;
    // Flanking cozy hall wing + tall square alpine clock tower
    ink.box(bg, 'c7d1de/8493a8', 0, -0.5, 0, 14.4, 3.4, 10.6, 0.90, ink.kind.stone);
    ink.box(bg, 'f5ebda/c7b79c', 2.0, 4.6, 0, 10.0, 6.8, 9.6, 0.94, ink.kind.porcelain);
    addSnowRoof(bg, 8.0, 10.0, 9.6, 4.2, '4a6d8c/27415c', { chimneyX: 4.0 });

    // Tall corner bell/clock tower rising 17m into the snowy sky!
    const tx = -4.2, tz = 1.6;
    ink.box(bg, 'f5ebda/c7b79c', tx, 9.2, tz, 5.4, 16.4, 5.4, 0.96, ink.kind.porcelain);
    for (const ry of [6.0, 11.5, 17.2]) {
      ink.box(bg, 'c7d1de/8493a8', tx, ry, tz, 5.9, 0.45, 5.9, 0.84, ink.kind.stone);
    }
    // Glowing golden clockfaces on front & side of the steeple!
    for (const [cx, cz, ry] of [[tx, tz + 2.82, 0], [tx - 2.82, tz, -pi / 2], [tx + 2.82, tz, pi / 2]]) {
      const cf = ink.group(bg, cx, 14.4, cz);
      cf.rotation.y = ry;
      const dial = ink.cyl(cf, 'fff7d6/d9b366', 0, 0, 0, 1.55, 1.55, 0.22, 14, 0.85, ink.kind.enamel);
      dial.rotation.x = pi / 2;
      ink.box(cf, '33262b/1a1317', 0, 0.42, 0.14, 0.16, 0.95, 0.08, 0.65, ink.kind.ink);
      ink.box(cf, '33262b/1a1317', 0.35, 0, 0.14, 0.75, 0.16, 0.08, 0.65, ink.kind.ink);
    }
    // Steep snow-dusted teal copper spire + glowing gold star finial!
    const spire = ink.paint(new T.ConeGeometry(4.1, 8.2, 4), '458a82/225454', bg, 0.95, ink.kind.wax);
    spire.position.set(tx, 21.5, tz);
    spire.rotation.y = pi / 4;
    const snowCap = ink.paint(new T.ConeGeometry(3.4, 5.6, 4), 'f7fbff/bfd0e6', bg, 0.72, ink.kind.porcelain);
    snowCap.position.set(tx, 22.8, tz);
    snowCap.rotation.y = pi / 4;
    ink.oval(bg, 'ffe855/e08b26', tx, 26.1, tz, 0.75, 0.85, 0.35, 0.82, null, ink.kind.enamel, 8);

    // Arched glowing stained-glass windows + festive doorway
    addWinterWindow(bg, 2.2, 4.2, 4.8, 2.1, 2.8, 0, { shutter: 'e03a3e/961b26', warm: true, garland: true });
    addWinterWindow(bg, 5.4, 4.2, 4.8, 1.7, 2.4, 0, { shutter: '2f7a4d/194730', warm: true });
    ink.box(bg, '6e4122/3f2210', tx, 2.8, tz + 2.75, 2.2, 3.4, 0.25, 0.88, ink.kind.wood);
    ink.paint(new T.TorusGeometry(0.55, 0.16, 6, 14), '2d7849/18472e', bg, 0.75, ink.kind.leaf).position.set(tx, 3.2, tz + 2.92);

    registerCollider(x, z, 14.5, 11.2, yaw);
    placed.push({ x, z, r: 10.5 });
  }

  // 5. Festive Hot-Cocoa & Holiday Market Kiosk (Tucked Between Larger Chalets!)
  function addCocoaKiosk(parent, x, y, z, yaw) {
    const kg = ink.group(parent, x, y, z);
    kg.rotation.y = yaw;
    const colA = rng() < 0.5 ? 'e03a3e/961b26' : '2f7a4d/194730';
    ink.box(kg, '8c562e/543018', 0, 1.0, 0, 5.6, 2.4, 4.2, 0.90, ink.kind.wood);
    ink.box(kg, 'f7fbff/bfd0e6', 0, 2.25, 2.15, 5.9, 0.24, 0.75, 0.72, ink.kind.porcelain);
    for (const px of [-2.4, 2.4]) {
      for (const pz of [-1.8, 1.8]) {
        ink.cyl(kg, '6e4122/3f2210', px, 3.4, pz, 0.18, 0.20, 2.8, 6, 0.80, ink.kind.wood);
      }
    }
    // Warm glowing interior counter backdrop + mugs
    ink.box(kg, 'ffe880/d99626', 0, 3.3, -1.65, 4.8, 2.2, 0.25, 0.72, ink.kind.enamel);
    ink.cyl(kg, 'e03a3e/961b26', -1.2, 2.55, 2.1, 0.24, 0.22, 0.45, 7, 0.72, ink.kind.wax);
    ink.cyl(kg, '4ea8e0/245d99', 1.1, 2.55, 2.1, 0.24, 0.22, 0.45, 7, 0.72, ink.kind.wax);
    // Striped festive chalet canopy roof with thick snow cap!
    for (let s = 0; s < 5; s++) {
      ink.box(kg, s % 2 === 0 ? colA : 'f8fbff/c2d2e3', -2.5 + s * 1.25, 4.95, 0, 1.28, 0.36, 5.4, 0.82, ink.kind.wax);
    }
    ink.box(kg, 'f7fbff/bfd0e6', 0, 5.35, 0, 6.6, 0.48, 5.6, 0.76, ink.kind.porcelain);
    registerCollider(x, z, 6.0, 4.8, yaw);
    placed.push({ x, z, r: 5.5 });
  }

  // ---- 2. Populate a Dense, Cozy Alpine Holiday Village around the Entire 6.2km Snow Circuit! ----
  const N = track.samples.length;
  const chaletWalls = ['d99b66/945b2e', 'f4e7d0/c2ad8e', 'ecc2a8/b37c62', 'd8e6f0/92a8ba', 'f0d6cc/b58d82', 'f7ecd6/c9b798', 'e3cca6/a8885e'];
  const chaletRoofs = ['df3b3f/941b26', '2f7a4d/194730', '4a6d8c/27415c', '8c4a62/542438', 'b85d3b/78351e'];
  const chaletShutters = ['2f7a4d/194730', 'e03a3e/961b26', '3c6e91/20425c', '8f4d62/572739'];

  // Hero Frostpine Landmarks: Toy Workshops, Grand Ski Lodges & Alpine Clock-Tower Chapels!
  const heroWinterStops = [
    { u: 0.022, side: 1, kind: 'workshop' },
    { u: 0.065, side: -1, kind: 'bell' },
    { u: 0.145, side: 1, kind: 'lodge' },
    { u: 0.240, side: -1, kind: 'workshop' },
    { u: 0.335, side: 1, kind: 'bell' },
    { u: 0.435, side: -1, kind: 'lodge' },
    { u: 0.540, side: 1, kind: 'workshop' },
    { u: 0.640, side: -1, kind: 'bell' },
    { u: 0.765, side: 1, kind: 'lodge' },
    { u: 0.860, side: -1, kind: 'workshop' },
    { u: 0.945, side: 1, kind: 'bell' },
  ];
  for (const ws of heroWinterStops) {
    const s = track.samples[Math.floor(ws.u * N) % N];
    if (s.isBridge) continue;
    const p = s.pos.clone().addScaledVector(s.right, ws.side * 32.0);
    const yaw = Math.atan2(-s.right.x * ws.side, -s.right.z * ws.side);
    const y = track.groundHeightAt(p.x, p.z) - 0.15;
    if (!overlaps(p.x, p.z, 11) && isFootprintClear(p.x, p.z, 21, 14, yaw)) {
      const ch = getChunk(p.x, p.z);
      if (ws.kind === 'workshop') addToyWorkshop(ch, p.x, y, p.z, yaw);
      else if (ws.kind === 'lodge') addSkiLodge(ch, p.x, y, p.z, yaw);
      else addWinterBellTower(ch, p.x, y, p.z, yaw);
    }
  }

  // Dense, Lively Street-Front Alpine Village Houses (every ~22m on BOTH sides of the snowy boulevard!)
  for (let i = 8; i < N - 8; i += 5) {
    const s = track.samples[i];
    if (s.isBridge) continue;
    for (const side of [-1, 1]) {
      if (rng() < 0.08) continue;
      const dist = 27.5 + rng() * 9.0;
      const p = s.pos.clone().addScaledVector(s.right, side * dist);
      const yaw = Math.atan2(-s.right.x * side, -s.right.z * side) + (rng() - 0.5) * 0.22;
      const y = track.groundHeightAt(p.x, p.z) - 0.15;
      const ch = getChunk(p.x, p.z);
      const roll = rng();

      if (roll < 0.64) {
        // Cozy Alpine Chalets & Snow Cottages (tall 2-story chalets mixed with snug cottages!)
        const tall = rng() < 0.58;
        const w = tall ? 10.5 + rng() * 5.2 : 7.8 + rng() * 3.4;
        const h = tall ? 6.8 + rng() * 3.2 : 4.5 + rng() * 1.6;
        const d = tall ? 8.8 + rng() * 3.4 : 7.2 + rng() * 2.4;
        if (!overlaps(p.x, p.z, Math.hypot(w, d) * 0.5 + 1.6) && isFootprintClear(p.x, p.z, w, d, yaw)) {
          addAlpineChalet(
            ch, p.x, y, p.z, yaw, w, h, d,
            chaletWalls[Math.floor(rng() * chaletWalls.length)],
            chaletRoofs[Math.floor(rng() * chaletRoofs.length)],
            chaletShutters[Math.floor(rng() * chaletShutters.length)]
          );
        }
      } else if (roll < 0.78) {
        // Charming Hot-Cocoa Market Kiosk right near the snowy sidewalk!
        if (!overlaps(p.x, p.z, 5.2) && isFootprintClear(p.x, p.z, 6.5, 5.2, yaw)) {
          addCocoaKiosk(ch, p.x, y, p.z, yaw);
        }
      } else if (roll < 0.91) {
        if (!overlaps(p.x, p.z, 4.8) && isFootprintClear(p.x, p.z, 5, 5, yaw)) {
          addChristmasTree(ch, p.x, y, p.z, 0.95 + rng() * 0.55, rng() < 0.78);
          registerCollider(p.x, p.z, 3.2, 3.2, yaw);
          placed.push({ x: p.x, z: p.z, r: 4.8 });
        }
      } else {
        if (!overlaps(p.x, p.z, 4.2) && isFootprintClear(p.x, p.z, 3, 3, yaw)) {
          addSnowman(ch, p.x, y, p.z, yaw, 1.05 + rng() * 0.35);
          placed.push({ x: p.x, z: p.z, r: 4.2 });
        }
      }
    }
  }

  // Second-Row & Hillside Frostpine Village Neighborhoods (185 cozy snow-roofed chalets filling the snowy meadows!)
  for (let k = 0; k < 240; k++) {
    const a = rng() * tau;
    const rad = 110 + rng() * 820;
    const px = cos(a) * rad, pz = sin(a) * rad;
    if (isInFrozenLake(px, pz, 16)) continue;
    const q = track.sampleClosest(v(px, 0, pz));
    if (q.absLateral < 42) continue;
    if (overlaps(px, pz, 13)) continue;
    const ch = getChunk(px, pz);
    const py = track.groundHeightAt(px, pz) - 0.25;
    const yaw = Math.atan2(q.center.x - px, q.center.z - pz) + (rng() - 0.5) * 0.7;

    if (k < 170) {
      if (k % 17 === 0) {
        addWinterBellTower(ch, px, py, pz, yaw);
      } else if (k % 11 === 0) {
        addSkiLodge(ch, px, py, pz, yaw);
      } else {
        const w = 9.0 + rng() * 6.5, h = 5.4 + rng() * 4.4, d = 8.0 + rng() * 4.2;
        addAlpineChalet(
          ch, px, py, pz, yaw, w, h, d,
          chaletWalls[Math.floor(rng() * chaletWalls.length)],
          chaletRoofs[Math.floor(rng() * chaletRoofs.length)],
          chaletShutters[Math.floor(rng() * chaletShutters.length)],
          false
        );
        placed.push({ x: px, z: pz, r: Math.hypot(w, d) * 0.5 + 3.0 });
      }
    } else {
      addChristmasTree(ch, px, py, pz, 1.2 + rng() * 0.85, k % 2 === 0);
      placed.push({ x: px, z: pz, r: 8.5 });
    }
  }

  // Evergreen Snow Forests & Holiday Trees framing the outer snowy hillsides!
  for (let k = 0; k < 140; k++) {
    const a = rng() * tau;
    const rad = 160 + rng() * 820;
    const px = cos(a) * rad, pz = sin(a) * rad;
    if (isInFrozenLake(px, pz, 14)) continue;
    if (track.sampleClosest(v(px, 0, pz)).absLateral < 46) continue;
    if (overlaps(px, pz, 10)) continue;
    const ch = getChunk(px, pz);
    addChristmasTree(ch, px, track.groundHeightAt(px, pz) - 0.2, pz, 1.2 + rng() * 0.75, k % 3 === 0);
    placed.push({ x: px, z: pz, r: 9 });
  }

  // Warm Holiday Streetlamps with red bows along the snowy sidewalks!
  for (let i = 0; i < N; i += 22) {
    const s = track.samples[i];
    if (s.isBridge) continue;
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 2.2));
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const lg = ink.group(getChunk(p.x, p.z), p.x, s.pos.y, p.z);
    lg.rotation.y = yaw;
    ink.cyl(lg, '2f4a3c/1a2b23', 0, 3.8, 0, 0.16, 0.22, 7.6, 6, 0.82, ink.kind.ink);
    ink.box(lg, '2f4a3c/1a2b23', -side * 0.9, 7.35, 0, 2.0, 0.2, 0.2, 0.78, ink.kind.ink);
    ink.oval(lg, 'ffe57a/d98d1e', -side * 1.75, 7.0, 0, 0.56, 0.64, 0.56, 0.72, null, ink.kind.enamel, 7);
    ink.box(lg, 'e03a3e/961b26', 0, 5.4, 0, 0.55, 0.55, 0.55, 0.75, ink.kind.wax);
  }

  // Grounded Festive Holiday Garland & Pennant Strings across the 6.2km Snow Circuit!
  for (const u of [0.018, 0.042, 0.245, 0.465, 0.675, 0.865]) {
    const s = track.samples[Math.floor(u * N) % N];
    if (s.isBridge) continue;
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const bg = ink.group(holidayRoot, s.pos.x, s.pos.y, s.pos.z);
    bg.rotation.y = yaw;
    const wireY = 9.8;
    const poleX = ROAD_HALF_WIDTH + CURB_WIDTH + 2.2;

    // Grounded candy-striped holiday wooden posts with snow-capped stone pedestals!
    for (const side of [-1, 1]) {
      ink.box(bg, 'e6eef7/a6bad1', side * poleX, 0.5, 0, 1.15, 1.2, 1.15, 0.86, ink.kind.porcelain);
      ink.cyl(bg, '7d4a26/4a2912', side * poleX, wireY * 0.5 + 0.3, 0, 0.22, 0.28, wireY + 0.6, 8, 0.85, ink.kind.wood);
      ink.oval(bg, 'ffe855/e08b26', side * poleX, wireY + 0.72, 0, 0.38, 0.40, 0.38, 0.78, null, ink.kind.enamel, 7);
    }

    // Segmented catenary evergreen garland string anchored cleanly from pole to pole!
    const segs = 12;
    for (let j = 0; j < segs; j++) {
      const f0 = j / segs, f1 = (j + 1) / segs;
      const x0 = -poleX + f0 * (poleX * 2);
      const x1 = -poleX + f1 * (poleX * 2);
      const y0 = wireY - (1 - Math.pow(f0 * 2 - 1, 2)) * 1.25;
      const y1 = wireY - (1 - Math.pow(f1 * 2 - 1, 2)) * 1.25;
      const len = Math.hypot(x1 - x0, y1 - y0) + 0.08;
      const seg = ink.box(bg, '2d7849/18472e', (x0 + x1) * 0.5, (y0 + y1) * 0.5, 0, len, 0.24, 0.24, 0.72, ink.kind.leaf);
      seg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    }

    const flagCols = ['e03a3e/961b26', '348c52/1b5233', 'ffe855/d98d1e', 'f8fbff/c2d2e3'];
    for (let f = -9; f <= 9; f++) {
      const tNorm = f / 10;
      const fx = tNorm * (poleX - 0.7);
      const sag = -(1 - tNorm * tNorm) * 1.25;
      const fl = ink.oval(bg, flagCols[Math.abs(f) % flagCols.length], fx, wireY + sag - 0.55, 0, 0.42, 0.50, 0.42, 0.72, null, ink.kind.enamel, 7);
      flags.push({ node: fl, phase: f * 0.55 + u * 20 });
    }
  }

  for (const ch of chunks) ink.join(ch, true);

  // ---- 3. ~55 Smashable Holiday Roadside Props (Wrapped Christmas Gifts, Candy-Cane Posts & Mini-Snowmen!) ----
  const propRoot = ink.group(holidayRoot);
  const props = [];
  const giftCols = [
    ['e03a3e/961b26', 'ffe855/d98d1e'],
    ['348c52/1b5233', 'e03a3e/961b26'],
    ['4ea8e0/245d99', 'f8fbff/c2d2e3'],
    ['9c5cb8/5c2c7a', 'ffe855/d98d1e'],
  ];

  for (let i = 16; i < N - 16; i += 16) {
    const s = track.samples[i];
    if (s.isBridge) continue;
    const side = (i % 16 === 6) ? 1 : -1;
    const lat = side * (ROAD_HALF_WIDTH + 2.9 + rng() * 2.0);
    const p = s.pos.clone().addScaledVector(s.right, lat);
    const py = s.pos.y + lat * s.right.y + 0.14;
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);

    const node = ink.group(propRoot, p.x, py, p.z);
    node.rotation.y = yaw;
    const kindIdx = i % 3;
    let colorTags, sfx;

    if (kindIdx === 0) {
      // Giant Colorful Wrapped Christmas Gift Box with Ribbon & Bow!
      const [boxC, ribC] = giftCols[(i / 8 | 0) % giftCols.length];
      ink.box(node, boxC, 0, 0.8, 0, 1.6, 1.6, 1.6, 0.88, ink.kind.wax);
      ink.box(node, ribC, 0, 0.8, 0, 1.68, 0.34, 1.68, 0.72, ink.kind.enamel);
      ink.box(node, ribC, 0, 0.8, 0, 0.34, 1.68, 1.68, 0.72, ink.kind.enamel);
      ink.oval(node, ribC, 0, 1.75, 0, 0.55, 0.32, 0.55, 0.7, null, ink.kind.enamel, 6);
      colorTags = [boxC, ribC, 'f8fbff/c2d2e3'];
      sfx = 'wood';
    } else if (kindIdx === 1) {
      // Striped Candy-Cane Roadside Post!
      ink.cyl(node, 'e03a3e/961b26', 0, 0.75, 0, 0.24, 0.24, 1.5, 7, 0.85, ink.kind.wax);
      ink.cyl(node, 'f8fbff/c2d2e3', 0, 1.75, 0, 0.24, 0.24, 0.7, 7, 0.82, ink.kind.porcelain);
      ink.oval(node, 'e03a3e/961b26', 0.28, 2.25, 0, 0.42, 0.34, 0.24, 0.8, null, ink.kind.wax, 7);
      colorTags = ['e03a3e/961b26', 'f8fbff/c2d2e3'];
      sfx = 'plastic';
    } else {
      // Cheerful Smashable Mini-Snowman!
      ink.oval(node, 'f7fbff/bdd0e6', 0, 0.65, 0, 0.72, 0.68, 0.72, 0.85, null, ink.kind.porcelain, 7);
      ink.oval(node, 'f7fbff/bdd0e6', 0, 1.52, 0, 0.50, 0.48, 0.50, 0.85, null, ink.kind.porcelain, 7);
      ink.cyl(node, 'e03a3e/961b26', 0, 1.15, 0, 0.46, 0.46, 0.22, 7, 0.75, ink.kind.wax);
      colorTags = ['f7fbff/bdd0e6', 'e03a3e/961b26', 'f07832/b04215'];
      sfx = 'plastic';
    }

    props.push({
      node, homePos: v(p.x, py, p.z), homeYaw: yaw, pos: v(p.x, py, p.z),
      vel: v(0, 0, 0), rotVel: v(0, 0, 0), radius: 1.35, intact: true,
      respawnTimer: 0, flyTimer: 0, colorTags, sfx,
    });
  }

  function smashProp(pr, vx, vz) {
    if (!pr.intact) return;
    pr.intact = false;
    pr.respawnTimer = 16.0;
    pr.flyTimer = 1.05;
    pr.vel.set(vx * 0.95 + (Math.random() - 0.5) * 14, 10.5 + Math.random() * 6, vz * 0.95 + (Math.random() - 0.5) * 14);
    pr.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 14);
  }

  function stepProps(dt) {
    for (const pr of props) {
      if (pr.intact) continue;
      if (pr.flyTimer > 0) {
        pr.flyTimer -= dt;
        pr.vel.y -= 28 * dt;
        pr.pos.addScaledVector(pr.vel, dt);
        pr.node.position.copy(pr.pos);
        pr.node.rotation.x += pr.rotVel.x * dt;
        pr.node.rotation.y += pr.rotVel.y * dt;
        pr.node.rotation.z += pr.rotVel.z * dt;
        if (pr.flyTimer <= 0) pr.node.visible = false;
      } else {
        pr.respawnTimer -= dt;
        if (pr.respawnTimer <= 0) {
          pr.intact = true;
          pr.pos.copy(pr.homePos);
          pr.node.position.copy(pr.homePos);
          pr.node.rotation.set(0, pr.homeYaw, 0);
          pr.node.visible = true;
        }
      }
    }
  }

  function resetProps() {
    for (const pr of props) {
      pr.intact = true;
      pr.flyTimer = 0;
      pr.respawnTimer = 0;
      pr.pos.copy(pr.homePos);
      pr.node.position.copy(pr.homePos);
      pr.node.rotation.set(0, pr.homeYaw, 0);
      pr.node.visible = true;
    }
  }

  // Visible gleaming icy patches on Frostpine's road matching the slippery physics zones in physics.js!
  const icePatchGeo = new T.PlaneGeometry(13.5, 9.5);
  icePatchGeo.rotateX(-pi / 2);
  for (let i = 0; i < track.samples.length; i += 3) {
    const s = track.samples[i];
    if (s.isBridge || s.isGap) continue;
    if (Math.sin(s.u * Math.PI * 14.0) > 0.74) {
      const m = ink.paint(icePatchGeo.clone(), 'bfe8fa/72b4d4', holidayRoot, 0.45, ink.kind.enamel);
      m.position.set(s.pos.x, s.pos.y + 0.045, s.pos.z);
      m.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
    }
  }

  // Charming snow-rimmed mini frozen ponds scattered near the village edge for extra winter variety!
  const pondFrac = [0.11, 0.27, 0.48, 0.71, 0.87];
  for (let i = 0; i < pondFrac.length; i++) {
    const idx = Math.floor(pondFrac[i] * track.samples.length) % track.samples.length;
    const s = track.samples[idx];
    if (s.isBridge) continue;
    const side = i % 2 === 0 ? 1 : -1;
    const px = s.pos.x + s.right.x * side * 34;
    const pz = s.pos.z + s.right.z * side * 34;
    const py = track.groundHeightAt(px, pz) + 0.08;
    const ch = getChunk(px, pz);
    ink.oval(ch, 'f5f9ff/b8cce0', px, py, pz, 9.2, 0.5, 6.8, 0.7, null, ink.kind.porcelain, 12);
    ink.oval(ch, 'a6e2f5/61a7c4', px, py + 0.16, pz, 7.6, 0.35, 5.4, 0.55, null, ink.kind.enamel, 12);
    ink.oval(ch, 'ffffff/dcebfa', px - 2.0, py + 0.28, pz - 1.1, 2.2, 0.12, 0.9, 0.35, null, ink.kind.porcelain, 8);
  }

  function animate(t) {
    for (const fl of flags) {
      fl.node.position.y += sin(t * 3.8 + fl.phase) * 0.002;
    }
  }

  function dispose() {
    ink.scene.remove(holidayRoot);
  }

  return { colliders, props, smashProp, stepProps, resetProps, animate, dispose };
}
