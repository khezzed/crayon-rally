// Redrock Canyon — Grand 4x-Scale Desert Mesa Highway & Turquoise Oasis Circuit (~6,450m)
// Full 31m 4-lane desert highway (preserved!), 3 giant natural red sandstone arches,
// Full-width 31m Cliff-to-Cliff Valley Gap Jump over a 16m-deep canyon chasm,
// Monument Valley layered mesas & Balloon Fiesta balloons, Turquoise Oasis Lagoon & Trestle Bridge!
import { T, pi, tau, sin, cos, v, lerp, sm, clamp, makeRng } from './math.js';
import { ROAD_HALF_WIDTH, CURB_WIDTH, SIDEWALK_OUTER, BARRIER_LIMIT, CORRIDOR_LIMIT } from './track.js';

const CANYON_WATER_Y = 0.55;

const CANYON_CONTROL_POINTS = [
  [-740, 3.0, 340],     // 0: Canyon Start / Twin Arch Highway (heading -Z north!)
  [-740, 3.4, -240],    // 1: Long Twin Arch Straight
  [-650, 7.8, -640],    // 2: Red Mesa Ascent
  [-340, 12.6, -810],   // 3: Red Mesa Overlook Approach
  [80, 13.4, -795],     // 4: Red Mesa Cliff Chasm & Landing Plateau!
  [440, 12.2, -730],    // 5: Eagle Spire Ridge
  [740, 9.2, -520],     // 6: Canyon Gorge Descent
  [825, 5.8, -190],     // 7: Rattlesnake S-Bend North
  [530, 4.6, 20],       // 8: Rattlesnake Inner Canyon Apex!
  [815, 3.8, 260],      // 9: Rattlesnake Exit Sweeper
  [740, 3.2, 580],      // 10: Route-66 Diner Strip
  [540, 2.8, 790],      // 11: Oasis Hairpin
  [260, 3.4, 830],      // 12: Palm Embankment Straight
  [90, 4.4, 740],       // 13: Trestle Approach
  [-35, 7.8, 728],      // 14: Red-Iron Canyon Trestle Bridge over Turquoise Oasis!
  [-210, 4.8, 760],     // 15: West Oasis Bend
  [-440, 4.2, 835],     // 16: Devil's Butte Sweeper
  [-690, 4.0, 720],     // 17: Cactus Flats Hairpin
  [-795, 3.4, 540],     // 18: Final Sandstone Sweeper
];

export function isInOasis(x, z, margin = 0) {
  const inLagoon =
    x >= -115 - margin &&
    x <= 265 + margin &&
    z >= 490 - margin &&
    z <= 660 + margin;
  const inChannel =
    x >= -105 - margin &&
    x <= 35 + margin &&
    z >= 620 - margin &&
    z <= 960 + margin;
  return inLagoon || inChannel;
}

function oasisSignedDist(x, z) {
  const dx1 = Math.max(-115 - x, 0, x - 265);
  const dz1 = Math.max(490 - z, 0, z - 660);
  const d1 = Math.hypot(dx1, dz1);
  const dx2 = Math.max(-105 - x, 0, x - 35);
  const dz2 = Math.max(620 - z, 0, z - 960);
  return Math.min(Math.hypot(dx2, dz2), d1);
}

// Flat-topped Monument Valley mesa & spire elevation profile along azimuth `a`!
function mesaProfile(a, seed = 0) {
  const wave1 = sin(a * 4.0 + 0.5 + seed);
  const wave2 = sin(a * 7.0 - 1.2 + seed * 1.4);
  const wave3 = sin(a * 13.0 + 2.1 - seed * 0.7);
  // Quantize into stepped flat-top table mesas + occasional sharp sandstone spires!
  const raw = 0.5 + 0.30 * wave1 + 0.14 * wave2 + 0.06 * wave3;
  const plateau = Math.floor(raw * 4.2) / 4.2 + clamp((raw * 4.2 - Math.floor(raw * 4.2)) * 3.4, 0, 1) * (1 / 4.2);
  const spire = Math.pow(Math.max(0, sin(a * 11.0 + 0.8 + seed)), 10.0) * 0.42;
  return clamp(plateau * 0.82 + spire, 0.12, 1.08);
}

// Build 360° Panoramic Terraced Red-Sandstone Mesas, Buttes & Monument Valley Spires!
function buildCanyonPanorama(ink, worldGroup) {
  const mtnGroup = ink.group(worldGroup);

  // Layer A: Near Redrock Terraced Rim Cliffs (burnt sienna & warm terracotta)
  {
    const segs = 156;
    const xyz = [], uv = [], ix = [];
    const id = ink.allocId();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const h = mesaProfile(a, 0.65);
      const peakH = 48 + h * 108;
      const rNear = 1040 + 36 * sin(a * 9.0 + 0.4);
      const rTop = 1135 + 28 * cos(a * 7.0 - 0.5);
      const rBack = 1280;

      xyz.push(ca * rNear, -3.5, sa * rNear);
      xyz.push(ca * (rNear + 11), peakH * 0.55, sa * (rNear + 11));
      xyz.push(ca * rTop, peakH, sa * rTop);
      xyz.push(ca * rBack, peakH * 0.88, sa * rBack);

      uv.push(f * 36, 0, f * 36, 0.45, f * 36, 1.0, f * 36, 1.35);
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
    ink.paint(g, 'd16a45/8a3426', mtnGroup, 0.72, ink.kind.rock, id);
  }

  // Layer B: Distant Monument Valley Sandstone Mesas & Spires (sunlit coral-ochre & dusty mauve cliffs)
  {
    const segs = 180;
    const xyz = [], uv = [], ix = [];
    const id = ink.allocId();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const h = mesaProfile(a, 2.45);
      const peakH = 115 + h * 180;
      const rBase = 1260 + 42 * sin(a * 8.0);
      const rShoulder = 1365 + 34 * cos(a * 11.0);
      const rPeak = 1480;
      const rBack = 1660;

      xyz.push(ca * rBase, 2.0, sa * rBase);
      xyz.push(ca * rShoulder, peakH * 0.62, sa * rShoulder);
      xyz.push(ca * rPeak, peakH, sa * rPeak);
      xyz.push(ca * rBack, peakH * 0.94, sa * rBack);

      uv.push(f * 44, 0, f * 44, 0.55, f * 44, 1.0, f * 44, 1.4);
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
    ink.paint(g, 'e08d63/8c4f4b', mtnGroup, 0.60, ink.kind.rock, id);
  }

  // Sunlit ochre sandstone cap-rock strata along the tops of tall distant mesas!
  {
    const segs = 180;
    const xyz = [], uv = [], ix = [];
    const capId = ink.allocId();
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const a = f * tau;
      const ca = cos(a), sa = sin(a);
      const h = mesaProfile(a, 2.45);
      const peakH = 115 + h * 180;
      const capBase = Math.max(peakH - 26, peakH * 0.84);
      xyz.push(ca * 1430, capBase, sa * 1430);
      xyz.push(ca * 1478, peakH + 1.5, sa * 1478);
      uv.push(f * 36, 0, f * 36, 1);
      if (i < segs) {
        const b = i * 2;
        ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    ink.paint(g, 'f2c98d/bd7f4c', mtnGroup, 0.50, ink.kind.stone, capId);
  }

  ink.join(mtnGroup, true);
}

export function buildCanyonTrack(ink) {
  const ctrl = CANYON_CONTROL_POINTS.map(([x, y, z]) => v(x, y, z));
  const curve = new T.CatmullRomCurve3(ctrl, true, 'centripetal', 0.48);

  const GAP_START_IDX = 356; // Cliff take-off edge on high Red Mesa Overlook (~13m high!)
  const GAP_END_IDX = 366;   // Far landing cliff (~45m open valley chasm between cliffs!)
  const CLIFF_RAMP_IDX = 353;
  const CLIFF_APPROACH_IDX = 330;

  const N = 1400;
  const samples = [];
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const pos = curve.getPointAt(u);
    const tangent = curve.getTangentAt(u).normalize();
    const right = v().crossVectors(v(0, 1, 0), tangent).normalize();
    const up = v().crossVectors(right, tangent).normalize();
    const isGap = i >= GAP_START_IDX && i <= GAP_END_IDX;
    samples.push({ u, pos, tangent, right, up, s: 0, curvature: 0, bank: 0, isBridge: false, isGap });
  }

  let totalLen = 0;
  for (let i = 0; i < N; i++) {
    const prev = samples[(i - 1 + N) % N];
    const curr = samples[i];
    const next = samples[(i + 1) % N];
    if (i > 0) totalLen += prev.pos.distanceTo(curr.pos);

    const dT = v().subVectors(next.tangent, prev.tangent);
    curr.curvature = dT.dot(curr.right) / Math.max(0.01, prev.pos.distanceTo(next.pos));
    curr.isBridge = curr.pos.x > -120 && curr.pos.x < 55 && curr.pos.z > 670 && curr.pos.z < 795;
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
    const bank = samples[i].isBridge ? 0 : clamp(samples[i].curvature * 4.0, -0.10, 0.10);
    samples[i].bank = bank;
    const cb = cos(bank), sb = sin(bank);
    const r0 = samples[i].right.clone();
    const u0 = samples[i].up.clone();
    samples[i].right.copy(r0).multiplyScalar(cb).addScaledVector(u0, -sb).normalize();
    samples[i].up.copy(u0).multiplyScalar(cb).addScaledVector(r0, sb).normalize();
  }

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
        if (d2 < bestD2) { bestD2 = d2; bestI = idx; }
      }
      if (bestD2 > 60 * 60) hintIdx = -1;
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

    const s0 = samples[bestI];
    const sNext = samples[(bestI + 1) % N];
    const sPrev = samples[(bestI - 1 + N) % N];

    const rel = v().subVectors(pos, s0.pos);
    let seg = v().subVectors(sNext.pos, s0.pos);
    let segLen2 = seg.lengthSq();
    let frac = rel.dot(seg) / Math.max(1e-5, segLen2);
    let a = s0, b = sNext;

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
      absLateral: Math.abs(lateral),
      roadY,
      curvature: lerp(a.curvature, b.curvature, frac),
      isBridge: a.isBridge || b.isBridge,
      isGap: a.isGap && b.isGap,
    };
  }

  function idx_or(i) { return i; }

  function townElevation(x, z) {
    const north = clamp((-z + 240) / 1080, 0, 1);
    const mesa = Math.pow(north, 1.3) * 10.6;
    const undul = 0.85 * sin(x * 0.005) * cos(z * 0.005);
    return 2.6 + mesa + undul;
  }

  // Compute smooth signed distance to the Red Mesa Canyon Valley Gorge (cuts straight across the cliff break!)
  const gapMid = samples[Math.floor((GAP_START_IDX + GAP_END_IDX) * 0.5)];
  const gapSpanHalf = samples[GAP_START_IDX].pos.distanceTo(samples[GAP_END_IDX].pos) * 0.5;
  function valleyChasmDepth(x, z) {
    const dx = x - gapMid.pos.x;
    const dz = z - gapMid.pos.z;
    const along = Math.abs(dx * gapMid.tangent.x + dz * gapMid.tangent.z);
    const across = Math.abs(dx * gapMid.right.x + dz * gapMid.right.z);
    if (along > gapSpanHalf + 12 || across > 130) return 0;
    const alongMask = 1 - sm(Math.max(2, gapSpanHalf - 4.0), gapSpanHalf + 4.0, along);
    const acrossMask = 1 - sm(85, 130, across);
    return alongMask * acrossMask;
  }

  function groundHeightAt(x, z) {
    const cDist = oasisSignedDist(x, z);
    const q = sampleClosest(v(x, 0, z));
    let baseY = townElevation(x, z);

    if (!q.isBridge && !q.isGap && q.absLateral <= SIDEWALK_OUTER + 5.0) {
      baseY = q.roadY - 0.42;
    } else if (!q.isBridge && !q.isGap && q.absLateral < 60) {
      const t = sm(SIDEWALK_OUTER + 5.0, 60, q.absLateral);
      baseY = lerp(q.roadY - 0.14, baseY, t);
    }

    const gorgeCut = valleyChasmDepth(x, z);
    if (gorgeCut > 0.001) {
      const valleyFloorY = -4.2 + 0.8 * sin(x * 0.08) * cos(z * 0.08);
      baseY = lerp(baseY, valleyFloorY, gorgeCut);
    }

    if (cDist < 18) {
      const cut = 1 - sm(0, 18, cDist);
      baseY = lerp(baseY, -1.25, cut);
    }

    const r = Math.hypot(x, z);
    if (r > 930) {
      const rim = sm(930, 1240, r);
      const a = Math.atan2(z, x);
      const ridge = 24 + 52 * mesaProfile(a, 0.65);
      baseY += rim * ridge;
    }

    return baseY;
  }

  function getDistrictName(u) {
    if (u < 0.14 || u >= 0.92) return 'Twin Arch Highway';
    if (u < 0.34) return 'Red Mesa Overlook';
    if (u < 0.54) return 'Rattlesnake Gorge';
    if (u < 0.72) return 'Route-66 Diner Strip';
    if (u < 0.84) return 'Turquoise Oasis Bridge';
    return 'Cactus Flats';
  }

  const worldGroup = ink.group(ink.scene);

  // ---- 1. Multi-Biome Desert Terrain (4x World Scale: 2,500m span!) ----
  {
    const size = 2500;
    const segs = 148;
    const g = new T.PlaneGeometry(size, size, segs, segs);
    g.rotateX(-pi / 2);
    const pos = g.attributes.position;
    const vCount = pos.count;
    const tintArr = new Float32Array(vCount * 3);
    const toneArr = new Float32Array(vCount * 3);

    const colSand  = new T.Color('#e8ab72'), tonSand  = new T.Color('#b0673a');
    const colOchre = new T.Color('#ecc37e'), tonOchre = new T.Color('#b88342');
    const colFlat  = new T.Color('#f0dec0'), tonFlat  = new T.Color('#bfa684');
    const colRed   = new T.Color('#d6764f'), tonRed   = new T.Color('#943f29');
    const colOasis = new T.Color('#84b862'), tonOasis = new T.Color('#477838');
    const tmpC = new T.Color(), tmpT = new T.Color();

    for (let i = 0; i < vCount; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));

      const q = sampleClosest(v(x, 0, z));
      const oDist = oasisSignedDist(x, z);
      const n1 = sin(x * 0.006 + 0.5) * cos(z * 0.006 - 0.8) + 0.45 * sin((x - z) * 0.011);
      const n2 = cos(x * 0.008 - 1.3) * sin(z * 0.008 + 0.9);
      const r = Math.hypot(x, z);

      tmpC.copy(colSand);
      tmpT.copy(tonSand);

      const ochreW = sm(-0.1, 0.55, n1);
      tmpC.lerp(colOchre, ochreW * 0.78);
      tmpT.lerp(tonOchre, ochreW * 0.78);

      const redW = clamp(sm(0.18, 0.72, n2) * 0.75 + sm(820, 1080, r) * 0.72, 0, 1);
      tmpC.lerp(colRed, redW * 0.82);
      tmpT.lerp(tonRed, redW * 0.82);

      const apronW = (1 - sm(18, 42, q.absLateral)) * sm(-0.2, 0.4, sin(x * 0.009 + z * 0.008));
      tmpC.lerp(colFlat, apronW * 0.75);
      tmpT.lerp(tonFlat, apronW * 0.75);

      const oasisW = 1 - sm(4, 65, oDist);
      tmpC.lerp(colOasis, oasisW * 0.92);
      tmpT.lerp(tonOasis, oasisW * 0.92);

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
        const s0 = samples[i], s1 = samples[(i + 1) % N];
        if (s0.isGap || s1.isGap) continue; // Open Canyon Valley Chasm — NO road over the cliff break!
        const isB = s0.isBridge || s1.isBridge;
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

  // ---- 2. 31m 4-Lane Desert Highway Asphalt, Terracotta Shoulders & Canyon Curbs ----
  ink.paint(makeStripGeo(-ROAD_HALF_WIDTH, ROAD_HALF_WIDTH, 0.04, 0.06), '7d726c/4d4340', worldGroup, 0.52, ink.kind.asphalt);

  // Dusty sandstone shoulder aprons alongside the highway
  const sideId = ink.allocId();
  ink.paint(makeStripGeo(-(SIDEWALK_OUTER + 1.0), -(ROAD_HALF_WIDTH + CURB_WIDTH), 0.14, 0.12, true, false), 'ecd8b5/b89c74', worldGroup, 0.65, ink.kind.stone, sideId);
  ink.paint(makeStripGeo(ROAD_HALF_WIDTH + CURB_WIDTH, SIDEWALK_OUTER + 1.0, 0.14, 0.12, true, false), 'ecd8b5/b89c74', worldGroup, 0.65, ink.kind.stone, sideId);

  // Terracotta & sunlit ochre canyon rumble curbs
  const curbGroup = ink.group(worldGroup);
  for (const side of [-1, 1]) {
    const inner = side < 0 ? -(ROAD_HALF_WIDTH + CURB_WIDTH) : ROAD_HALF_WIDTH;
    const outer = side < 0 ? -ROAD_HALF_WIDTH : ROAD_HALF_WIDTH + CURB_WIDTH;
    for (let i = 0; i < N; i += 2) {
      const s0 = samples[i];
      const s1 = samples[(i + 2) % N];
      if ((s0.isBridge && s1.isBridge) || s0.isGap || s1.isGap) continue;
      const onApex = Math.abs(s0.curvature) > 0.009;
      const col = onApex
        ? Math.floor(i / 2) % 2 === 0 ? 'df5a3a/962520' : 'f7eed8/c9ba9e'
        : 'd6ab7d/9c6f46';
      const xyz = [
        ...s0.pos.clone().addScaledVector(s0.right, inner).addScaledVector(s0.up, 0.14).toArray(),
        ...s0.pos.clone().addScaledVector(s0.right, outer).addScaledVector(s0.up, 0.14).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, inner).addScaledVector(s1.up, 0.14).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, outer).addScaledVector(s1.up, 0.14).toArray(),
      ];
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      ink.paint(g, col, curbGroup, 0.55, ink.kind.stone);
    }
  }
  ink.join(curbGroup, true);

  // Highway Double-Yellow Centerlines & 4-Lane White Dashes + Checkered Finish Line
  const markGroup = ink.group(worldGroup);
  for (let i = 0; i < N; i += 4) {
    const s0 = samples[i];
    const s1 = samples[(i + 2) % N];
    if (s0.isGap || s1.isGap) continue;
    for (const off of [-0.42, 0.42]) {
      const g = new T.BufferGeometry();
      const xyz = [
        ...s0.pos.clone().addScaledVector(s0.right, off - 0.14).addScaledVector(s0.up, 0.075).toArray(),
        ...s0.pos.clone().addScaledVector(s0.right, off + 0.14).addScaledVector(s0.up, 0.075).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, off - 0.14).addScaledVector(s1.up, 0.075).toArray(),
        ...s1.pos.clone().addScaledVector(s1.right, off + 0.14).addScaledVector(s1.up, 0.075).toArray(),
      ];
      g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      ink.paint(g, 'f5c847/ba7d1d', markGroup, 0.25, ink.kind.wax);
    }
  }
  for (let i = 0; i < N; i += 6) {
    const s0 = samples[i];
    const s1 = samples[(i + 2) % N];
    if (s0.isGap || s1.isGap) continue;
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
      ink.paint(g, 'f6eedb/cfc2a8', markGroup, 0.22, ink.kind.porcelain);
    }
  }
  // Checkered Start/Finish Line
  {
    const sf = samples[0];
    const yaw = Math.atan2(sf.tangent.x, sf.tangent.z);
    const sfG = ink.group(markGroup, sf.pos.x, sf.pos.y + 0.09, sf.pos.z);
    sfG.rotation.y = yaw;
    const cols = 16;
    const tileW = (ROAD_HALF_WIDTH * 2) / cols;
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < cols; c++) {
        const isDark = (r + c) % 2 === 0;
        const x = -ROAD_HALF_WIDTH + (c + 0.5) * tileW;
        const z = (r - 0.5) * 1.65;
        ink.box(sfG, isDark ? '3c2f33/241b1e' : 'f8f0dc/d4c6ab', x, 0, z, tileW, 0.03, 1.65, 0.35, ink.kind.porcelain);
      }
    }
  }
  ink.join(markGroup, true);

  // ---- 3. 12 Painted Chalk Boost Pads (including Momentum Pad leading into the Cliff Valley Jump!) ----
  const boostPads = [];
  {
    const padRoot = ink.group(worldGroup);
    const padSpecs = [
      { u: 0.068, lat: -5.5 },
      { u: 0.148, lat: 6.0 },
      { u: 0.240, lat: 0.0 },   // Momentum Boost Pad right on the Red Mesa Cliff Jump approach!
      { u: 0.325, lat: 5.5 },
      { u: 0.405, lat: -6.0 },
      { u: 0.490, lat: 5.8 },
      { u: 0.575, lat: -5.2 },
      { u: 0.655, lat: 0.0 },
      { u: 0.735, lat: 4.8 },
      { u: 0.815, lat: -6.2 },
      { u: 0.895, lat: 5.0 },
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
      boostPads.push({ pos: pos.clone(), tangent: s.tangent.clone(), right: s.right.clone(), halfW: 3.2, halfL: 6.0 });
    }
    ink.join(padRoot, true);
  }

  // ---- 4. FULL-WIDTH (31m) CANYON CLIFF LAUNCH RAMP + OPEN VALLEY CHASM & FAR CLIFF LANDING! ----
  // Standalone regular & barrel-roll spinner ramps removed — only this dramatic cliff-to-cliff momentum jump!
  const ramps = [];
  {
    const cliffGroup = ink.group(worldGroup);
    const sTake = samples[GAP_START_IDX - 1];
    const sRamp = samples[CLIFF_RAMP_IDX];
    const sLand = samples[GAP_END_IDX + 1];
    const rampYaw = Math.atan2(sRamp.tangent.x, sRamp.tangent.z);
    const landYaw = Math.atan2(sLand.tangent.x, sLand.tangent.z);

    // 4A. Sculpted Vertical Red Sandstone Cliff Faces plunging 16m down on BOTH sides of the valley!
    for (const [sEdge, edgeYaw, dirSign] of [[sTake, rampYaw, 1], [sLand, landYaw, -1]]) {
      const cg = ink.group(cliffGroup, sEdge.pos.x, sEdge.pos.y, sEdge.pos.z);
      cg.rotation.y = edgeYaw;
      // Layered wide redrock cliff wall strata spanning past both road shoulders into the mesa walls!
      ink.box(cg, 'c95e3d/822b20', 0, -4.5, -dirSign * 2.5, ROAD_HALF_WIDTH * 2 + 28, 9.0, 7.5, 0.92, ink.kind.rock);
      ink.box(cg, 'de7e52/993e28', 0, -11.5, -dirSign * 3.8, ROAD_HALF_WIDTH * 2 + 38, 8.5, 10.5, 0.90, ink.kind.rock);
      ink.box(cg, 'eda96b/b36938', 0, -0.45, -dirSign * 1.4, ROAD_HALF_WIDTH * 2 + 16, 1.1, 4.0, 0.85, ink.kind.stone);
      // Flanking redrock canyon cliff buttresses framing the jump left & right
      for (const side of [-1, 1]) {
        ink.box(cg, 'c95e3d/822b20', side * (ROAD_HALF_WIDTH + 13.5), -3.5, -dirSign * 2.0, 12, 16, 12, 0.9, ink.kind.rock);
      }
    }

    // Sparkling turquoise canyon river stream & scattered red boulders down in the deep valley floor!
    const vg = ink.group(cliffGroup, gapMid.pos.x, -4.0, gapMid.pos.z);
    vg.rotation.y = Math.atan2(gapMid.tangent.x, gapMid.tangent.z);
    const creek = new T.PlaneGeometry(170, 16);
    creek.rotateX(-pi / 2);
    ink.paint(creek, '4dc9c0/227d82', vg, 0.55, ink.kind.water).position.y = 0.25;
    for (let k = -4; k <= 4; k++) {
      ink.oval(vg, 'c95e3d/822b20', k * 14 + 3, 1.1, (k % 2 === 0 ? 11 : -11), 3.6, 2.2, 2.8, 0.85, null, ink.kind.rock, 7);
    }

    // 4B. Full-Width 31m Reinforced Timber & Steel Canyon Launch Ramp leading off the Take-Off Cliff!
    const rampW = ROAD_HALF_WIDTH * 2; // Full 31.0m width across ALL 4 lanes!
    const rampL = 22.0;
    const rampH = 4.6;
    const hw = rampW * 0.5;
    const hl = rampL * 0.5;
    const rg = ink.group(cliffGroup, sRamp.pos.x, sRamp.pos.y, sRamp.pos.z);
    rg.rotation.y = rampYaw;

    const segs = 10;
    const deckPos = [], deckUv = [], deckIx = [];
    for (let i = 0; i <= segs; i++) {
      const f = i / segs;
      const z = -hl + f * rampL;
      const y = 0.05 + rampH * Math.pow(f, 1.24);
      deckPos.push(-hw, y, z, hw, y, z);
      deckUv.push(0, f * 4, 3, f * 4);
      if (i < segs) {
        const b = i * 2;
        deckIx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const deckGeo = new T.BufferGeometry();
    deckGeo.setAttribute('position', new T.Float32BufferAttribute(deckPos, 3));
    deckGeo.setAttribute('uv', new T.Float32BufferAttribute(deckUv, 2));
    deckGeo.setIndex(deckIx);
    deckGeo.computeVertexNormals();
    ink.paint(deckGeo, 'c98746/854b20', rg, 0.94, ink.kind.wood);

    // Side structural walls & deep steel-and-timber cliff trestle pilings under the launch lip!
    for (const side of [-1, 1]) {
      const sx = side * hw;
      const sPos = [], sUv = [], sIx = [];
      for (let i = 0; i <= segs; i++) {
        const f = i / segs;
        const z = -hl + f * rampL;
        sPos.push(sx, 0, z, sx, 0.05 + rampH * Math.pow(f, 1.24), z);
        sUv.push(f * 3, 0, f * 3, 1);
        if (i < segs) {
          const b = i * 2;
          if (side < 0) sIx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
          else sIx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
        }
      }
      const sGeo = new T.BufferGeometry();
      sGeo.setAttribute('position', new T.Float32BufferAttribute(sPos, 3));
      sGeo.setAttribute('uv', new T.Float32BufferAttribute(sUv, 2));
      sGeo.setIndex(sIx);
      sGeo.computeVertexNormals();
      ink.paint(sGeo, '8f522b/542c14', rg, 0.88, ink.kind.wood);
      // Red-steel guardrail curbs along both sides of the wide cliff ramp
      const rail = ink.box(rg, 'df533c/9c222e', sx, rampH * 0.5 + 0.65, 0, 0.65, 0.95, rampL, 0.88, ink.kind.wax);
      rail.rotation.x = -Math.atan2(rampH, rampL);
      // Tall checkered cliff-edge warning beacons flanking the launch lip!
      ink.cyl(rg, '6e4527/3d2312', side * (hw + 1.6), rampH + 1.8, hl, 0.25, 0.3, rampH + 4.4, 7, 0.85, ink.kind.wood);
      ink.oval(rg, 'ffe855/e08b26', side * (hw + 1.6), rampH + 4.4, hl, 0.72, 0.72, 0.72, 0.75, null, ink.kind.enamel, 8);
    }

    // Solid cliff-edge front support wall & trestle beams under launch lip
    ink.box(rg, '8f522b/542c14', 0, rampH * 0.5 - 1.5, hl, rampW, rampH + 3.0, 1.4, 0.9, ink.kind.wood);

    // Bold high-visibility gold & vermilion launch chevrons spanning the full 31m ramp!
    for (let st = 0; st < 5; st++) {
      const f = 0.14 + st * 0.19;
      const sz = -hl + f * rampL;
      const yMid = 0.14 + rampH * Math.pow(f, 1.24);
      const slope = Math.atan2(1.24 * Math.pow(Math.max(0.12, f), 0.24) * rampH, rampL);
      const stripe = ink.box(
        rg,
        st === 4 ? 'df533c/9c222e' : (st % 2 === 0 ? 'ffe855/e08b26' : 'faf3e1/cfc2a8'),
        0, yMid, sz, rampW - 1.4, 0.12, 1.25, 0.72, ink.kind.enamel
      );
      stripe.rotation.x = -slope;
    }

    // Painted Landing Zone stripes on the far Landing Cliff!
    const lg = ink.group(cliffGroup, sLand.pos.x, sLand.pos.y + 0.09, sLand.pos.z);
    lg.rotation.y = landYaw;
    ink.box(lg, 'ffe855/e08b26', 0, 0, 3.0, rampW - 1.2, 0.05, 1.4, 0.65, ink.kind.enamel);
    ink.box(lg, '47d4be/227d80', 0, 0, 5.4, rampW - 1.2, 0.05, 1.2, 0.65, ink.kind.enamel);

    ramps.push({
      pos: sRamp.pos.clone(),
      tangent: sRamp.tangent.clone(),
      right: sRamp.right.clone(),
      baseY: sRamp.pos.y,
      width: rampW,
      length: rampL,
      height: rampH,
      hL: rampH,
      hR: rampH,
      type: 'cliff',
      spinDir: 0,
      u: sRamp.u,
      lat: 0,
    });

    ink.join(cliffGroup, true);
  }

  // ---- 5. Red-Iron & Timber Canyon Trestle Bridge over the Turquoise Oasis! ----
  {
    const bridgeGroup = ink.group(worldGroup);
    ink.paint(makeStripGeo(-(ROAD_HALF_WIDTH + 1.2), ROAD_HALF_WIDTH + 1.2, -0.58, 0.08, false, true), '9c5c34/5c3219', bridgeGroup, 0.8, ink.kind.wood);

    for (let i = 0; i < N; i++) {
      const s = samples[i];
      if (!s.isBridge) continue;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);

      for (const side of [-1, 1]) {
        const railPos = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.85));
        const b = ink.box(bridgeGroup, 'c74c36/7d221c', railPos.x, railPos.y + 0.72, railPos.z, 0.52, 1.45, 3.6, 0.85, ink.kind.wax);
        b.rotation.y = yaw;
      }

      // Tall red-iron trestle truss arches & timber pilings
      if (i % 5 === 0) {
        for (const side of [-1, 1]) {
          const pPos = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 0.9));
          ink.box(bridgeGroup, 'b53f2d/701c16', pPos.x, pPos.y + 3.2, pPos.z, 0.7, 6.2, 0.7, 0.85, ink.kind.wax);
          ink.box(bridgeGroup, '8f522d/542c15', pPos.x, pPos.y * 0.5 - 0.5, pPos.z, 1.4, pPos.y + 2.2, 1.4, 0.85, ink.kind.wood);
        }
        // Overhead red-iron cross truss beam
        const topBeam = ink.box(bridgeGroup, 'c74c36/7d221c', s.pos.x, s.pos.y + 6.1, s.pos.z, ROAD_HALF_WIDTH * 2 + 2.2, 0.65, 0.65, 0.85, ink.kind.wax);
        topBeam.rotation.y = yaw;
      }
    }
    ink.join(bridgeGroup, true);
  }

  // ---- 6. Shimmering Turquoise Desert Oasis Lagoon & Painted Wooden Canoes (4x Scale!) ----
  const boats = [];
  {
    const wLagoon = new T.PlaneGeometry(410, 185);
    wLagoon.rotateX(-pi / 2);
    const wlMesh = ink.paint(wLagoon, '4dc9c0/227d82', worldGroup, 0.65, ink.kind.water);
    wlMesh.position.set(78, CANYON_WATER_Y, 574);

    const wChan = new T.PlaneGeometry(150, 360);
    wChan.rotateX(-pi / 2);
    const wcMesh = ink.paint(wChan, '4dc9c0/227d82', worldGroup, 0.65, ink.kind.water);
    wcMesh.position.set(-35, CANYON_WATER_Y - 0.02, 790);

    const shore = ink.group(worldGroup);
    ink.box(shore, 'b87c4b/7a4824', 58, CANYON_WATER_Y + 0.35, 492, 18, 0.5, 6.8, 0.85, ink.kind.wood);
    ink.box(shore, 'd99562/9c5532', 148, 1.1, 488, 65, 2.2, 5.5, 0.8, ink.kind.rock);
    ink.box(shore, 'd99562/9c5532', 266, 1.2, 574, 5.5, 2.4, 155, 0.8, ink.kind.rock);
    ink.join(shore, true);

    const canoeSpecs = [
      { x: 24, z: 535, yaw: 0.25, col: 'df533c/9c222e' },
      { x: 118, z: 558, yaw: -0.32, col: 'ebb543/b8741e' },
      { x: 192, z: 604, yaw: 0.44, col: 'f6eedb/cfc2a8' },
      { x: -34, z: 668, yaw: 1.54, col: '4db3a3/226b76' },
    ];
    for (let i = 0; i < canoeSpecs.length; i++) {
      const b = canoeSpecs[i];
      const bg = ink.group(worldGroup, b.x, CANYON_WATER_Y + 0.14, b.z);
      bg.rotation.y = b.yaw;
      ink.box(bg, b.col, 0, 0.32, 0, 1.6, 0.65, 5.8, 0.9, ink.kind.wood);
      ink.box(bg, '8f522d/542c15', 0, 0.55, 0, 1.2, 0.18, 1.2, 0.8, ink.kind.wood);
      boats.push({ node: bg, phase: i * 1.6 });
    }
  }

  // ---- 7. 360° Monument Valley Mesas + Albuquerque Balloon Fiesta Hot Air Balloons! ----
  buildCanyonPanorama(ink, worldGroup);

  const balloons = [];
  {
    const makeBandLathe = (r0, y0, r1, y1, r2, y2, segs = 14) =>
      new T.LatheGeometry([new T.Vector2(r0, y0), new T.Vector2(r1, y1), new T.Vector2(r2, y2)], segs);

    const balloonSpecs = [
      { x: -690, y: 122, z: -640, sc: 2.40, c1: 'df533c/9c222e', c2: 'f5c847/ba7d1d', c3: '45b5a6/1e6e78', phase: 0.3 },
      { x: -865, y: 148, z: -555, sc: 2.15, c1: '45b5a6/1e6e78', c2: 'faf3e1/cfc2a8', c3: 'df533c/9c222e', phase: 1.5 },
      { x: -510, y: 134, z: -760, sc: 2.30, c1: 'f5c847/ba7d1d', c2: 'e86b3a/9c361d', c3: 'faf3e1/cfc2a8', phase: 2.7 },
      { x: -95,  y: 155, z: -1010, sc: 2.65, c1: '7b86cf/434b91', c2: 'f5c847/ba7d1d', c3: 'f08ca4/b04664', phase: 0.9 },
      { x: 390,  y: 142, z: -975, sc: 2.55, c1: 'f08242/b0481e', c2: 'faf3e1/cfc2a8', c3: '45b5a6/1e6e78', phase: 4.1 },
      { x: 965,  y: 138, z: -530, sc: 2.50, c1: 'e87a94/a83d59', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 5.2 },
      { x: 1020, y: 152, z: 170,  sc: 2.60, c1: '45b5a6/1e6e78', c2: 'f5c847/ba7d1d', c3: 'df533c/9c222e', phase: 2.1 },
      { x: 635,  y: 144, z: 980,  sc: 2.55, c1: 'df533c/9c222e', c2: 'faf3e1/cfc2a8', c3: '7b86cf/434b91', phase: 3.5 },
      { x: -215, y: 150, z: 1030, sc: 2.60, c1: '6eb368/39703c', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 4.8 },
      { x: -985, y: 136, z: 420,  sc: 2.45, c1: 'f5c847/ba7d1d', c2: '45b5a6/1e6e78', c3: 'df533c/9c222e', phase: 1.1 },
      { x: -160, y: 124, z: -140, sc: 2.00, c1: 'df533c/9c222e', c2: 'f5c847/ba7d1d', c3: 'faf3e1/cfc2a8', phase: 2.4 },
      { x: 250,  y: 130, z: 240,  sc: 2.10, c1: '45b5a6/1e6e78', c2: 'faf3e1/cfc2a8', c3: 'e86b3a/9c361d', phase: 3.9 },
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
    for (const b of boats) {
      b.node.position.y = CANYON_WATER_Y + 0.14 + sin(t * 1.8 + b.phase) * 0.08;
      b.node.rotation.z = sin(t * 1.3 + b.phase) * 0.05;
    }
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
    id: 'canyon',
    name: 'Redrock Canyon',
    hasSnow: false,
    cliffApproachIdx: CLIFF_APPROACH_IDX,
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
    isInWater: isInOasis,
    animate,
    setAtmosphere,
    minimapPoints,
    dispose,
  };
}

// =========================================================================
// REDROCK CANYON SCENERY, LANDMARKS, ARCHES, WINDMILLS, CACTI & SMASHABLE PROPS
// =========================================================================
export function buildCanyonScenery(ink, track) {
  const rng = makeRng(774219);
  const canyonRoot = ink.group(ink.scene);

  const GRID = 8;
  const GRID_MIN = -1150;
  const GRID_SPAN = 2300;
  const chunks = [];
  for (let i = 0; i < GRID * GRID; i++) chunks.push(ink.group(canyonRoot));

  function getChunk(x, z) {
    const gx = clamp(Math.floor(((x - GRID_MIN) / GRID_SPAN) * GRID), 0, GRID - 1);
    const gz = clamp(Math.floor(((z - GRID_MIN) / GRID_SPAN) * GRID), 0, GRID - 1);
    return chunks[gz * GRID + gx];
  }

  const placed = [];
  const colliders = [];
  const windmills = [];
  const flags = [];

  function registerCollider(x, z, w, d, yaw) {
    const halfW = w * 0.5, halfD = d * 0.5;
    colliders.push({
      x, z, halfW, halfD,
      cosY: cos(yaw), sinY: sin(yaw),
      boundR: Math.hypot(halfW, halfD) + 2.5,
    });
  }

  function overlaps(x, z, r) {
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const dx = x - p.x, dz = z - p.z;
      const md = r + p.r;
      if (dx * dx + dz * dz < md * md) return true;
    }
    return false;
  }

  function isFootprintClear(cx, cz, w, d, yaw, minRoadDist = SIDEWALK_OUTER + 0.5) {
    const fx = sin(yaw), fz = cos(yaw), rx = cos(yaw), rz = -sin(yaw);
    const hw = w * 0.5, hd = d * 0.5;
    const pts = [[0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]];
    for (const [lx, lz] of pts) {
      const px = cx + rx * lx + fx * lz;
      const pz = cz + rz * lx + fz * lz;
      if (isInOasis(px, pz, 3.0)) return false;
      const q = track.sampleClosest(v(px, 0, pz));
      if (q.absLateral < minRoadDist) return false;
    }
    return true;
  }

  // ---- 1. Sculpted Canyon Timber Start/Finish Gantry ----
  {
    const sf = track.samples[0];
    const yaw = Math.atan2(sf.tangent.x, sf.tangent.z);
    const g = ink.group(canyonRoot, sf.pos.x, sf.pos.y, sf.pos.z);
    g.rotation.y = yaw;
    const span = ROAD_HALF_WIDTH + 3.0;
    for (const side of [-1, 1]) {
      ink.box(g, 'b57843/754621', side * span, 6.2, 0, 2.2, 12.8, 2.2, 0.95, ink.kind.wood);
      ink.box(g, 'd99562/9c5532', side * span, 0.9, 0, 3.4, 2.0, 3.4, 0.95, ink.kind.rock);
      // Cross-brace struts
      const br = ink.box(g, '8f522d/542c15', side * (span - 1.6), 9.2, 0, 3.6, 0.55, 0.55, 0.85, ink.kind.wood);
      br.rotation.z = side * 0.65;
    }
    ink.box(g, 'df5a3a/962520', 0, 11.4, 0, span * 2 + 2.4, 2.4, 1.3, 0.95, ink.kind.wax);
    for (let k = -9; k <= 9; k++) {
      ink.box(g, k % 2 === 0 ? 'f8f0dc/cfc2a8' : '3d2e33/241b1e', k * 1.9, 11.4, 0.72, 1.45, 1.25, 0.14, 0.65, ink.kind.porcelain);
      ink.box(g, k % 2 === 0 ? 'f8f0dc/cfc2a8' : '3d2e33/241b1e', k * 1.9, 11.4, -0.72, 1.45, 1.25, 0.14, 0.65, ink.kind.porcelain);
    }
    ink.join(g, true);
  }

  // ---- 2. Three Colossal Natural Red Sandstone Archways Spanning Over the 4-Lane Highway! ----
  for (const archU of [0.068, 0.445, 0.785]) {
    const s = track.samples[Math.floor(archU * track.samples.length)];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const ag = ink.group(canyonRoot, s.pos.x, s.pos.y, s.pos.z);
    ag.rotation.y = yaw;

    const pillarX = ROAD_HALF_WIDTH + 9.2;
    // Left & Right layered sandstone abutment pillars (outside the 31m road + shoulder!)
    for (const side of [-1, 1]) {
      ink.box(ag, 'c9603e/822e22', side * pillarX, 6.5, 0, 9.5, 15.0, 11.5, 0.92, ink.kind.rock);
      ink.box(ag, 'de7e54/99402b', side * (pillarX - 1.2), 14.5, 0, 8.2, 7.5, 10.2, 0.90, ink.kind.rock);
      ink.box(ag, 'eda76b/b36939', side * (pillarX - 3.6), 19.2, 0, 7.5, 4.2, 8.8, 0.85, ink.kind.rock);
      const wp = s.pos.clone().addScaledVector(s.right, side * pillarX);
      registerCollider(wp.x, wp.z, 9.2, 11.0, yaw);
      placed.push({ x: wp.x, z: wp.z, r: 9.0 });
    }

    // Sweeping sculpted natural sandstone arch span overhead (clear 16m headroom!)
    const archSegs = 9;
    for (let k = 0; k < archSegs; k++) {
      const f = k / (archSegs - 1);
      const x = lerp(-pillarX + 4.5, pillarX - 4.5, f);
      const arc = Math.sin(f * pi);
      const y = 18.8 + arc * 6.8;
      const thick = 4.6 - arc * 1.1;
      const seg = ink.box(ag, k % 2 === 0 ? 'd66c45/8f3424' : 'e38b59/a34b2e', x, y, 0, 7.2, thick, 7.6 - arc * 1.4, 0.88, ink.kind.rock);
      seg.rotation.z = (0.5 - f) * 0.48;
    }
    ink.join(ag, true);
  }

  // ---- Helper Builders for Desert Landmarks & Flora ----
  function addSaguaro(parent, x, y, z, scale = 1.0, rotY = 0) {
    const cg = ink.group(parent, x, y, z);
    cg.rotation.y = rotY;
    cg.scale.setScalar(scale);
    ink.cyl(cg, '5c9652/2e5c31', 0, 2.8, 0, 0.44, 0.56, 5.6, 8, 0.88, ink.kind.leaf);
    ink.oval(cg, '5c9652/2e5c31', 0, 5.6, 0, 0.44, 0.42, 0.44, 0.85, null, ink.kind.leaf, 7);
    // Classic left & right curved saguaro arms
    ink.box(cg, '5c9652/2e5c31', 0.95, 2.9, 0, 1.35, 0.58, 0.58, 0.85, ink.kind.leaf);
    ink.cyl(cg, '5c9652/2e5c31', 1.45, 3.9, 0, 0.34, 0.38, 2.2, 7, 0.85, ink.kind.leaf);
    ink.box(cg, '5c9652/2e5c31', -0.9, 2.2, 0.1, 1.25, 0.55, 0.55, 0.85, ink.kind.leaf);
    ink.cyl(cg, '5c9652/2e5c31', -1.35, 3.1, 0.1, 0.32, 0.36, 1.9, 7, 0.85, ink.kind.leaf);
    // Tiny yellow cactus flower on crown!
    ink.oval(cg, 'ffe052/d98d1e', 0, 6.08, 0, 0.28, 0.22, 0.28, 0.7, null, ink.kind.enamel, 6);
  }

  function addPalmTree(parent, x, y, z, scale = 1.0, rotY = 0) {
    const pg = ink.group(parent, x, y, z);
    pg.rotation.y = rotY;
    pg.scale.setScalar(scale);
    // Gently leaning segmented palm trunk
    for (let s = 0; s < 5; s++) {
      const seg = ink.cyl(pg, s % 2 === 0 ? 'b8834d/784b26' : 'a36e3b/663c1c', s * 0.28, 1.0 + s * 1.9, 0, 0.34 - s * 0.03, 0.42 - s * 0.03, 2.0, 7, 0.85, ink.kind.wood);
      seg.rotation.z = -0.14;
    }
    const crownX = 1.25, crownY = 9.8;
    // 7 arched radiating palm fronds!
    for (let f = 0; f < 7; f++) {
      const a = (f / 7) * tau;
      const fg = ink.group(pg, crownX, crownY, 0);
      fg.rotation.y = a;
      const b1 = ink.box(fg, '5aa14d/2c612d', 1.8, 0.4, 0, 3.6, 0.22, 1.05, 0.8, ink.kind.leaf);
      b1.rotation.z = 0.22;
      const b2 = ink.box(fg, '6cb85c/367536', 4.3, -0.35, 0, 2.8, 0.18, 0.85, 0.75, ink.kind.leaf);
      b2.rotation.z = -0.45;
    }
  }

  function addRedButte(parent, x, y, z, w, h, d, yaw) {
    const bg = ink.group(parent, x, y, z);
    bg.rotation.y = yaw;
    // Stepped 3-tier striated canyon sandstone butte!
    ink.box(bg, 'c95e3d/822b20', 0, h * 0.22, 0, w, h * 0.48, d, 0.92, ink.kind.rock);
    ink.box(bg, 'de7e52/993e28', w * 0.04, h * 0.58, -d * 0.03, w * 0.76, h * 0.34, d * 0.76, 0.90, ink.kind.rock);
    ink.box(bg, 'eda96b/b36938', -w * 0.03, h * 0.84, d * 0.02, w * 0.56, h * 0.22, d * 0.56, 0.86, ink.kind.stone);
  }

  // ---- Reusable Detailed Southwest / Route-66 Window & Trim Helper ----
  function addCanyonWindow(g, x, y, z, w, h, rotY = 0, opts = {}) {
    const wg = ink.group(g, x, y, z);
    wg.rotation.y = rotY;
    const frameCol = opts.frameCol || '3fa39c/1e6369';
    const lintelCol = opts.lintelCol || '7d4a26/4a2912';
    const warm = opts.warm !== false;
    // Recessed wooden frame + glowing warm interior glass + cross mullions!
    ink.box(wg, frameCol, 0, 0, 0.08, w + 0.34, h + 0.34, 0.16, 0.80, ink.kind.wood);
    ink.box(wg, warm ? 'ffe885/e09c2b' : '7eb2c9/3f6a82', 0, 0, 0.13, w, h, 0.08, 0.65, ink.kind.enamel);
    ink.box(wg, frameCol, 0, 0, 0.17, 0.11, h + 0.04, 0.06, 0.58, ink.kind.wood);
    ink.box(wg, frameCol, 0, 0.05, 0.17, w + 0.04, 0.11, 0.06, 0.58, ink.kind.wood);
    // Heavy hand-hewn Southwest timber lintel & stone sill!
    ink.box(wg, lintelCol, 0, h * 0.5 + 0.24, 0.18, w + 0.88, 0.28, 0.34, 0.82, ink.kind.wood);
    ink.box(wg, 'd9c4a3/9e8462', 0, -h * 0.5 - 0.16, 0.18, w + 0.52, 0.22, 0.30, 0.72, ink.kind.stone);
    if (opts.shutter) {
      const sw = Math.min(0.68, w * 0.38);
      ink.box(wg, opts.shutter, -(w * 0.5 + sw * 0.5 + 0.14), 0, 0.14, sw, h + 0.14, 0.11, 0.75, ink.kind.wax);
      ink.box(wg, opts.shutter, +(w * 0.5 + sw * 0.5 + 0.14), 0, 0.14, sw, h + 0.14, 0.11, 0.75, ink.kind.wax);
    }
    if (opts.cactusPot) {
      ink.cyl(wg, 'c9603e/822e22', 0, -h * 0.5 + 0.06, 0.28, 0.22, 0.16, 0.28, 7, 0.72, ink.kind.stone);
      ink.oval(wg, '5c9652/2e5c31', 0, -h * 0.5 + 0.28, 0.28, 0.18, 0.22, 0.18, 0.7, null, ink.kind.leaf, 6);
    }
  }

  // 1. 1950s STREAMLINE-MODERNE ROUTE-66 CHROME DINER (Curved Fins, Neon Starburst Pylon, Striped Awning & Umbrella Patio!)
  function addRoute66Diner(parent, x, y, z, yaw) {
    const dg = ink.group(parent, x, y, z);
    dg.rotation.y = yaw;
    const w = 19.5, h = 6.6, d = 10.6;
    const fz = d * 0.5;

    // Deep sandstone terrace foundation + warm terracotta diner patio!
    ink.box(dg, 'd6c2a3/9e8666', 0, -0.7, 1.4, w + 4.4, 2.0, d + 6.4, 0.80, ink.kind.stone);
    // Main cream/brushed-chrome streamlined diner car body with crisp turquoise base & chrome wraparound bands!
    ink.box(dg, 'f7f0de/cfc2a8', 0, h * 0.5 + 0.3, 0, w, h, d, 0.95, ink.kind.porcelain);
    // Pastel-turquoise enameled lower wainscoting + ribbed horizontal chrome speed stripes wrapping ALL 4 sides!
    ink.box(dg, '45b5a6/1e6e78', 0, 1.35, 0, w + 0.38, 2.1, d + 0.38, 0.92, ink.kind.wax);
    for (const sy of [0.75, 1.85, 5.95]) {
      ink.box(dg, 'e3e8f0/9aa4b8', 0, sy, 0, w + 0.55, 0.18, d + 0.55, 0.78, ink.kind.porcelain);
    }
    // Bold red-and-cream checkered mosaic diner beltline on front AND both sides!
    for (let c = -8; c <= 8; c++) {
      ink.box(dg, c % 2 === 0 ? 'df533c/9c222e' : 'faf3e1/cfc2a8', c * 1.15, 2.65, fz + 0.24, 1.10, 0.62, 0.16, 0.72, ink.kind.wax);
    }
    for (const side of [-1, 1]) {
      for (let c = -4; c <= 4; c++) {
        ink.box(dg, c % 2 === 0 ? 'df533c/9c222e' : 'faf3e1/cfc2a8', side * (w * 0.5 + 0.24), 2.65, c * 1.15, 0.16, 0.62, 1.10, 0.72, ink.kind.wax);
      }
    }

    // Dramatic Sweeping Cantilevered Mid-Century Boomerang Roof Canopy + Striped Retro Awning!
    const roofWing = ink.box(dg, 'df533c/9c222e', 0, h + 0.65, 1.05, w + 3.2, 0.85, d + 4.2, 0.94, ink.kind.wax);
    roofWing.rotation.x = -0.05;
    ink.box(dg, 'faf3e1/cfc2a8', 0, h + 1.18, 1.05, w + 2.6, 0.35, d + 3.6, 0.85, ink.kind.porcelain);
    // Angled V-shaped mid-century chrome canopy support struts
    for (const px of [-7.8, 0, 7.8]) {
      const st = ink.cyl(dg, 'd8dfe8/8f99ad', px, 3.6, fz + 2.4, 0.16, 0.20, 6.2, 7, 0.82, ink.kind.porcelain);
      st.rotation.x = -0.14;
    }
    // Striped red & cream slanted retro window awning!
    for (let s = 0; s < 9; s++) {
      const ax = -8.0 + s * 2.0;
      const aw = ink.box(dg, s % 2 === 0 ? 'df533c/9c222e' : 'faf3e1/cfc2a8', ax, 5.45, fz + 1.05, 2.02, 0.16, 2.1, 0.74, ink.kind.wax);
      aw.rotation.x = 0.28;
    }

    // Wraparound glowing panoramic diner windows on FRONT & BOTH SIDES + recessed entrance doorway!
    ink.box(dg, '3d2e33/241b1e', 0, 2.4, fz + 0.14, 2.4, 3.6, 0.22, 0.85, ink.kind.ink);
    ink.box(dg, 'ffe885/e09c2b', 0, 2.7, fz + 0.22, 1.75, 2.4, 0.10, 0.72, ink.kind.enamel);
    for (const wx of [-6.8, -3.4, 3.4, 6.8]) {
      addCanyonWindow(dg, wx, 4.15, fz, 2.75, 2.05, 0, { frameCol: '423842/241e26', lintelCol: 'e3e8f0/9aa4b8', warm: true });
    }
    for (const side of [-1, 1]) {
      addCanyonWindow(dg, side * (w * 0.5), 4.15, -2.1, 3.4, 2.05, side * (pi / 2), { frameCol: '423842/241e26', lintelCol: 'e3e8f0/9aa4b8', warm: true });
      addCanyonWindow(dg, side * (w * 0.5), 4.15,  2.1, 3.4, 2.05, side * (pi / 2), { frameCol: '423842/241e26', lintelCol: 'e3e8f0/9aa4b8', warm: true });
    }

    // Rooftop Marquee Lettering Frame + Iconic Towering Route-66 Googie Starburst Neon Pylon Sign!
    ink.box(dg, '423842/241e26', -4.2, h + 1.9, fz + 0.9, 0.22, 1.5, 0.22, 0.72, ink.kind.ink);
    ink.box(dg, '423842/241e26',  4.2, h + 1.9, fz + 0.9, 0.22, 1.5, 0.22, 0.72, ink.kind.ink);
    ink.box(dg, 'ffe866/e08b26', 0, h + 2.6, fz + 0.9, 11.2, 2.2, 0.55, 0.92, ink.kind.enamel);
    ink.box(dg, 'df533c/9c222e', 0, h + 2.6, fz + 1.22, 9.8, 1.32, 0.14, 0.78, ink.kind.wax);

    // Tall angled desert neon pylon standing beside the diner!
    const pyX = w * 0.5 + 3.4;
    const pylon = ink.box(dg, '45b5a6/1e6e78', pyX, 6.5, fz + 1.8, 0.65, 13.0, 0.65, 0.90, ink.kind.wax);
    pylon.rotation.z = -0.09;
    ink.box(dg, 'df533c/9c222e', pyX + 0.6, 11.4, fz + 1.8, 5.2, 2.2, 0.45, 0.92, ink.kind.wax);
    ink.box(dg, 'ffe866/e08b26', pyX + 0.6, 11.4, fz + 2.08, 4.2, 1.25, 0.14, 0.78, ink.kind.enamel);
    ink.box(dg, 'faf3e1/cfc2a8', pyX + 0.4, 8.8, fz + 1.8, 4.0, 1.35, 0.36, 0.85, ink.kind.porcelain);
    // Diamond starburst crown on top of pylon!
    const star = ink.box(dg, 'ffe866/e08b26', pyX + 0.9, 13.6, fz + 1.8, 1.65, 1.65, 0.38, 0.85, ink.kind.enamel);
    star.rotation.z = pi / 4;

    // Retro Shaded Patio Picnic Tables with Striped Umbrellas!
    for (const ux of [-6.4, 6.4]) {
      ink.cyl(dg, 'c98746/854b20', ux, 0.9, fz + 3.2, 0.95, 0.95, 0.16, 10, 0.75, ink.kind.wood);
      ink.cyl(dg, '423842/241e26', ux, 1.7, fz + 3.2, 0.08, 0.08, 3.2, 6, 0.68, ink.kind.ink);
      const umb = ink.paint(new T.ConeGeometry(2.15, 0.95, 8), ux < 0 ? 'df533c/9c222e' : '45b5a6/1e6e78', dg, 0.85, ink.kind.wax);
      umb.position.set(ux, 3.55, fz + 3.2);
    }

    registerCollider(x, z, w + 1.2, d + 1.2, yaw);
    placed.push({ x, z, r: 14.0 });
  }

  // 2. VINTAGE ROUTE-66 CANYON SERVICE GARAGE & GAS STATION (Tilted Googie Canopy, Detailed Pumps, Garage Bays & Lollipop Sign!)
  function addDesertGasStation(parent, x, y, z, yaw) {
    const gg = ink.group(parent, x, y, z);
    gg.rotation.y = yaw;

    // Deep concrete forecourt pad
    ink.box(gg, 'dfd4be/a89b82', 0, -0.55, 0.5, 19.5, 1.8, 16.5, 0.76, ink.kind.stone);

    // Sculpted Art-Deco Red-Stone & Cream Stucco Service Garage Building!
    ink.box(gg, 'f7edd6/c9bc9e', 0, 3.1, -3.8, 15.2, 6.0, 7.2, 0.95, ink.kind.porcelain);
    ink.box(gg, 'c9603e/822e22', 0, 0.95, -3.8, 15.6, 1.6, 7.6, 0.90, ink.kind.stone);
    // Stepped Art-Deco crown parapet with red & teal speed-bands
    ink.box(gg, 'df533c/9c222e', 0, 6.3, -3.8, 15.8, 0.85, 7.8, 0.92, ink.kind.wax);
    ink.box(gg, 'f7edd6/c9bc9e', 0, 7.25, -3.8, 9.6, 1.25, 7.4, 0.90, ink.kind.porcelain);
    ink.box(gg, '45b5a6/1e6e78', 0, 7.95, -3.8, 10.0, 0.36, 7.7, 0.85, ink.kind.wax);

    // Recessed Twin Service-Bay Garage Doors with transom glass & checkered header!
    for (const bx of [-4.4, -0.2]) {
      ink.box(gg, '3b3238/1f191e', bx, 2.45, -0.15, 3.65, 4.3, 0.24, 0.85, ink.kind.ink);
      ink.box(gg, '45b5a6/1e6e78', bx, 2.35, -0.05, 3.35, 3.9, 0.16, 0.85, ink.kind.wax);
      for (const gy of [1.2, 2.2, 3.2]) {
        ink.box(gg, '274f57/142e33', bx, gy, 0.06, 3.3, 0.10, 0.06, 0.65, ink.kind.ink);
      }
      ink.box(gg, 'ffe885/e09c2b', bx, 3.85, 0.06, 3.0, 0.72, 0.08, 0.72, ink.kind.enamel);
    }
    // Corner Showroom Office with glowing wraparound windows & glass door!
    addCanyonWindow(gg, 4.8, 3.4, -0.2, 3.8, 2.6, 0, { frameCol: 'df533c/9c222e', lintelCol: '45b5a6/1e6e78', warm: true });
    addCanyonWindow(gg, 7.6, 3.4, -3.6, 3.6, 2.6, pi / 2, { frameCol: 'df533c/9c222e', lintelCol: '45b5a6/1e6e78', warm: true });

    // Rooftop Vintage Garage Signboard + Stacked Spare Tires & Oil Drums outside!
    ink.box(gg, 'ffe866/e08b26', 0, 9.1, -0.35, 8.2, 1.65, 0.42, 0.90, ink.kind.enamel);
    ink.box(gg, 'df533c/9c222e', 0, 9.1, -0.10, 7.0, 0.92, 0.12, 0.75, ink.kind.wax);
    for (let t = 0; t < 3; t++) {
      ink.cyl(gg, '302a30/181418', -8.4, 0.55 + t * 0.52, -2.5, 0.62, 0.62, 0.45, 10, 0.82, ink.kind.ink);
    }
    ink.cyl(gg, 'df533c/9c222e', -8.4, 1.0, -4.4, 0.52, 0.52, 1.55, 8, 0.85, ink.kind.wax);
    ink.cyl(gg, '45b5a6/1e6e78', -8.4, 1.0, -5.7, 0.52, 0.52, 1.55, 8, 0.85, ink.kind.wax);

    // Sweeping Tilted Googie Cantilevered Fuel Canopy with V-truss columns & glowing soffit lamps!
    const canopy = ink.box(gg, 'f7edd6/c9bc9e', 0, 5.85, 4.2, 14.4, 0.68, 6.4, 0.94, ink.kind.porcelain);
    canopy.rotation.x = -0.10;
    const cTrim = ink.box(gg, 'df533c/9c222e', 0, 6.32, 4.2, 14.9, 0.42, 6.8, 0.92, ink.kind.wax);
    cTrim.rotation.x = -0.10;
    for (const lx of [-4.2, 0, 4.2]) {
      ink.oval(gg, 'ffe885/e09c2b', lx, 5.42, 4.2, 0.62, 0.20, 0.62, 0.65, null, ink.kind.enamel, 8);
    }
    // Concrete fuel island + dual V-columns + detailed Vintage Rounded-Top Glass-Globe Gas Pumps!
    ink.box(gg, 'cfc3ab/968973', 0, 0.35, 4.2, 11.4, 0.45, 2.2, 0.80, ink.kind.stone);
    for (const px of [-4.4, 4.4]) {
      const cA = ink.box(gg, 'df533c/9c222e', px, 3.0, 3.7, 0.42, 5.4, 0.42, 0.88, ink.kind.wax);
      cA.rotation.x = 0.14;
      const cB = ink.box(gg, 'df533c/9c222e', px, 3.0, 4.7, 0.42, 5.4, 0.42, 0.88, ink.kind.wax);
      cB.rotation.x = -0.14;
    }
    for (const gx of [-2.1, 2.1]) {
      ink.box(gg, 'df533c/9c222e', gx, 1.45, 4.2, 1.08, 2.15, 0.82, 0.90, ink.kind.wax);
      ink.box(gg, 'faf3e1/cfc2a8', gx, 1.85, 4.65, 0.74, 0.68, 0.10, 0.72, ink.kind.porcelain);
      ink.oval(gg, 'ffe866/e08b26', gx, 2.95, 4.2, 0.48, 0.48, 0.28, 0.78, null, ink.kind.enamel, 9);
      ink.box(gg, '302a30/181418', gx + 0.64, 1.55, 4.2, 0.16, 1.35, 0.16, 0.70, ink.kind.ink);
    }

    // Tall Iconic Vintage Lollipop Roadside Emblem Sign!
    ink.cyl(gg, '423842/241e26', 8.8, 5.2, 5.4, 0.24, 0.28, 10.4, 8, 0.88, ink.kind.ink);
    ink.oval(gg, 'df533c/9c222e', 8.8, 10.4, 5.4, 2.35, 2.35, 0.45, 0.95, null, ink.kind.wax, 14);
    ink.oval(gg, 'ffe866/e08b26', 8.8, 10.4, 5.4, 1.72, 1.72, 0.54, 0.85, null, ink.kind.enamel, 12);
    ink.box(gg, '45b5a6/1e6e78', 8.8, 10.4, 5.4, 2.55, 0.55, 0.60, 0.80, ink.kind.wax);

    registerCollider(x, z, 15.6, 7.6, yaw);
    placed.push({ x, z, r: 13.5 });
  }

  // 3. TERRACED SOUTHWEST ADOBE PUEBLO HACIENDA / CANTINA (2-Tier Massing, Covered Timber Portal, Vigas, Ladder, Chili Ristras & Kiva Chimney!)
  function addAdobeOutpost(parent, x, y, z, yaw, w, h, d, col) {
    const ag = ink.group(parent, x, y, z);
    ag.rotation.y = yaw;
    const fz = d * 0.5;
    const beamCol = '7d4a26/4a2912';
    const turq = '3fa39c/1e6369';

    // Deep sandstone terrace plinth so buildings anchor firmly into sloped desert dunes!
    ink.box(ag, 'd6b692/9c7956', 0, -0.65, 0.5, w + 1.8, 2.1, d + 4.2, 0.82, ink.kind.stone);

    // Main lower adobe pueblo volume + stepped crenellated parapet walls!
    ink.box(ag, col, 0, h * 0.5 + 0.35, 0, w, h, d, 0.95, ink.kind.porcelain);
    ink.box(ag, col, 0, h + 0.72, 0, w + 0.32, 0.78, d + 0.32, 0.90, ink.kind.stone);
    // Tapered rounded adobe corner buttresses (classic Santa Fe / Taos pueblo craft!)
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        ink.cyl(ag, col, sx * (w * 0.5), h * 0.42, sz * (d * 0.5), 0.48, 0.78, h * 0.88, 7, 0.84, ink.kind.stone);
      }
    }

    // Painted Turquoise & Terracotta Southwestern Talavera Tile Frieze Band!
    ink.box(ag, turq, 0, h - 0.15, fz + 0.12, w + 0.18, 0.36, 0.14, 0.78, ink.kind.wax);
    for (let k = -3; k <= 3; k++) {
      ink.box(ag, k % 2 === 0 ? 'df533c/9c222e' : 'f5c847/ba7d1d', k * (w * 0.13), h - 0.15, fz + 0.20, 0.55, 0.22, 0.08, 0.65, ink.kind.enamel);
    }

    // Offset Raised 2nd-Story Pueblo Adobe Tower + Beehive Kiva Fireplace Chimney!
    const tw = w * 0.54, th = Math.max(3.2, h * 0.58), td = d * 0.56;
    const tx = -w * 0.18, tz = -d * 0.14;
    ink.box(ag, col, tx, h + 0.4 + th * 0.5, tz, tw, th, td, 0.94, ink.kind.porcelain);
    ink.box(ag, col, tx, h + 0.4 + th + 0.36, tz, tw + 0.28, 0.72, td + 0.28, 0.88, ink.kind.stone);
    // Rounded beehive adobe kiva chimney on the opposite roof corner!
    ink.cyl(ag, 'd68356/944726', w * 0.30, h + 1.85, -d * 0.20, 0.55, 0.95, 2.5, 8, 0.88, ink.kind.stone);
    ink.cyl(ag, '4a383c/261c1f', w * 0.30, h + 3.15, -d * 0.20, 0.52, 0.52, 0.24, 8, 0.78, ink.kind.ink);

    // Authentic Protruding Round Wooden Viga Roof Beams on BOTH stories & BOTH sides!
    const vCount = Math.max(4, Math.floor(w / 2.2));
    for (let k = 0; k < vCount; k++) {
      const vx = lerp(-w * 0.40, w * 0.40, k / (vCount - 1));
      ink.cyl(ag, beamCol, vx, h - 0.55, fz + 0.38, 0.16, 0.16, 0.95, 6, 0.78, ink.kind.wood).rotation.x = pi / 2;
      ink.cyl(ag, beamCol, vx, h - 0.55, -fz - 0.38, 0.16, 0.16, 0.95, 6, 0.78, ink.kind.wood).rotation.x = pi / 2;
    }
    for (let k = 0; k < 3; k++) {
      const vx = lerp(tx - tw * 0.34, tx + tw * 0.34, k / 2);
      ink.cyl(ag, beamCol, vx, h + th - 0.15, tz + td * 0.5 + 0.34, 0.14, 0.14, 0.82, 6, 0.75, ink.kind.wood).rotation.x = pi / 2;
    }

    // Deep Covered Timber Portal / Shaded Veranda Porch with Carved Corbels & Pergola Slats!
    const porchD = 2.6;
    const pY = Math.min(3.85, h - 0.75);
    const pCols = [-w * 0.44, -w * 0.15, w * 0.15, w * 0.44];
    for (const px of pCols) {
      ink.cyl(ag, beamCol, px, pY * 0.5 + 0.2, fz + porchD, 0.20, 0.24, pY, 7, 0.84, ink.kind.wood);
      // Hand-carved Southwest corbel bracket atop each post!
      ink.box(ag, beamCol, px, pY + 0.05, fz + porchD, 1.05, 0.34, 0.36, 0.78, ink.kind.wood);
    }
    ink.box(ag, beamCol, 0, pY + 0.34, fz + porchD, w * 0.94, 0.34, 0.34, 0.85, ink.kind.wood);
    // Shaded pergola timber rafters spanning back to the adobe wall
    for (let r = 0; r < 6; r++) {
      const rx = lerp(-w * 0.43, w * 0.43, r / 5);
      ink.box(ag, '9c6238/5e381d', rx, pY + 0.56, fz + porchD * 0.5, 0.18, 0.18, porchD + 0.65, 0.72, ink.kind.wood);
    }

    // Handcrafted Wooden Pueblo Ladder Leaning up to the Rooftop Terrace!
    const ladG = ink.group(ag, w * 0.34, 0.3, fz + porchD + 0.45);
    ladG.rotation.x = -0.34;
    const ladH = h + 2.2;
    ink.cyl(ladG, '8f562e/543018', -0.42, ladH * 0.5, 0, 0.09, 0.11, ladH, 6, 0.76, ink.kind.wood);
    ink.cyl(ladG, '8f562e/543018',  0.42, ladH * 0.5, 0, 0.09, 0.11, ladH, 6, 0.76, ink.kind.wood);
    for (let ry = 0.8; ry < ladH - 0.6; ry += 0.78) {
      ink.box(ladG, '8f562e/543018', 0, ry, 0, 0.94, 0.11, 0.11, 0.68, ink.kind.wood);
    }

    // Arched Recessed Timber Doorway + Bright Red Hanging Chili Ristras + Terracotta Amphora Pottery!
    ink.box(ag, '6e3d1e/3d1f0d', 0, 1.85, fz + 0.10, 2.15, 3.1, 0.24, 0.88, ink.kind.wood);
    ink.box(ag, turq, 0, 3.55, fz + 0.16, 2.75, 0.34, 0.30, 0.80, ink.kind.wax);
    for (const side of [-1, 1]) {
      // Bright crimson Southwest chili pepper ristra strings!
      ink.cyl(ag, 'df3b30/8f1c1c', side * 1.48, 2.45, fz + 0.22, 0.16, 0.26, 1.25, 7, 0.78, ink.kind.wax);
      // Hand-thrown terracotta water jugs beside the doorway!
      ink.oval(ag, 'c9603e/822e22', side * 2.1, 0.88, fz + 1.1, 0.48, 0.58, 0.48, 0.80, null, ink.kind.stone, 7);
    }

    // Turquoise-Framed Mullioned Windows with Cactus Pots on Ground, Upper Tower & Both Sides!
    for (const wx of [-w * 0.30, w * 0.30]) {
      addCanyonWindow(ag, wx, Math.min(2.4, h * 0.48), fz, 1.65, 1.65, 0, { frameCol: turq, shutter: turq, warm: true, cactusPot: true });
    }
    addCanyonWindow(ag, tx, h + 0.4 + th * 0.52, tz + td * 0.5, 1.55, 1.45, 0, { frameCol: turq, warm: true });
    for (const side of [-1, 1]) {
      addCanyonWindow(ag, side * (w * 0.5), Math.min(2.4, h * 0.48), 0, 1.7, 1.55, side * (pi / 2), { frameCol: turq, shutter: turq, warm: true });
    }

    registerCollider(x, z, w + 0.8, d + 1.4, yaw);
    placed.push({ x, z, r: Math.hypot(w, d) * 0.5 + 2.8 });
  }

  // 4. OLD WEST TIMBER CANYON SALOON & TRADING POST (False-Front Western Pediment, Boardwalk Porch, Swinging Doors & Wagon Wheel!)
  function addWesternOutpost(parent, x, y, z, yaw) {
    const wg = ink.group(parent, x, y, z);
    wg.rotation.y = yaw;
    const w = 13.4, h = 7.4, d = 9.4;
    const fz = d * 0.5;
    const plankWall = rng() < 0.5 ? 'c78b54/824f26' : 'b87c4b/754422';
    const trimCol = '6e3d1e/3d1f0d';
    const signCol = rng() < 0.5 ? 'df533c/9c222e' : '3fa39c/1e6369';

    // Raised wooden boardwalk deck + stone base
    ink.box(wg, 'a87948/694422', 0, -0.25, 1.35, w + 1.4, 1.9, d + 4.4, 0.85, ink.kind.wood);
    ink.box(wg, plankWall, 0, h * 0.5 + 0.65, 0, w, h, d, 0.95, ink.kind.wood);

    // Classic Stepped Old-West False-Front Facade Crown & Painted Timber Signboard!
    ink.box(wg, plankWall, 0, h + 1.75, fz - 0.35, w + 0.35, 2.4, 0.85, 0.94, ink.kind.wood);
    ink.box(wg, plankWall, 0, h + 3.45, fz - 0.35, w * 0.56, 1.35, 0.90, 0.92, ink.kind.wood);
    ink.box(wg, trimCol, 0, h + 2.95, fz - 0.35, w + 0.65, 0.32, 1.05, 0.85, ink.kind.wood);
    ink.box(wg, trimCol, 0, h + 4.2, fz - 0.35, w * 0.62, 0.34, 1.10, 0.85, ink.kind.wood);
    // Bold painted Western Trading Post / Saloon Marquee Board!
    ink.box(wg, 'faf0d7/c7b594', 0, h + 1.75, fz + 0.16, w * 0.80, 1.55, 0.22, 0.88, ink.kind.porcelain);
    ink.box(wg, signCol, 0, h + 1.75, fz + 0.30, w * 0.72, 0.86, 0.10, 0.76, ink.kind.wax);

    // Covered Wooden Boardwalk Porch with Turned Timber Posts, Hitching Rail & Striped Sunshade!
    const porchD = 2.75;
    for (const px of [-5.8, -2.1, 2.1, 5.8]) {
      ink.cyl(wg, trimCol, px, 2.65, fz + porchD, 0.19, 0.23, 4.1, 7, 0.84, ink.kind.wood);
    }
    // Porch railings left & right of center steps + iconic cowboy horse hitching rail!
    ink.box(wg, trimCol, -4.0, 1.75, fz + porchD, 3.6, 0.16, 0.16, 0.75, ink.kind.wood);
    ink.box(wg, trimCol,  4.0, 1.75, fz + porchD, 3.6, 0.16, 0.16, 0.75, ink.kind.wood);
    ink.box(wg, '8c552e/543018', 4.4, 1.4, fz + porchD + 1.35, 3.8, 0.16, 0.16, 0.75, ink.kind.wood);
    ink.cyl(wg, '8c552e/543018', 2.6, 0.9, fz + porchD + 1.35, 0.10, 0.12, 1.4, 6, 0.72, ink.kind.wood);
    ink.cyl(wg, '8c552e/543018', 6.2, 0.9, fz + porchD + 1.35, 0.10, 0.12, 1.4, 6, 0.72, ink.kind.wood);
    // Slanted wooden porch roof + upstairs balcony railing!
    const pRoof = ink.box(wg, '8c4d2b/542b16', 0, 4.85, fz + porchD * 0.52, w + 0.9, 0.32, porchD + 0.8, 0.88, ink.kind.wood);
    pRoof.rotation.x = 0.18;
    ink.box(wg, trimCol, 0, 5.9, fz + porchD * 0.88, w * 0.92, 0.18, 0.18, 0.75, ink.kind.wood);
    for (let bx = -5.6; bx <= 5.6; bx += 1.12) {
      ink.box(wg, trimCol, bx, 5.4, fz + porchD * 0.88, 0.12, 0.88, 0.12, 0.65, ink.kind.wood);
    }

    // Swinging Double Batwing Saloon Doors + Glowing Brass Porch Lanterns!
    ink.box(wg, '302428/181114', 0, 2.35, fz + 0.08, 2.4, 3.4, 0.16, 0.82, ink.kind.ink);
    ink.box(wg, '9c5c2e/5e3214', -0.58, 2.15, fz + 0.20, 1.04, 2.05, 0.14, 0.84, ink.kind.wood);
    ink.box(wg, '9c5c2e/5e3214',  0.58, 2.15, fz + 0.20, 1.04, 2.05, 0.14, 0.84, ink.kind.wood);
    ink.oval(wg, 'ffe875/d98d1e', -1.55, 3.25, fz + 0.30, 0.24, 0.34, 0.24, 0.72, null, ink.kind.enamel, 6);
    ink.oval(wg, 'ffe875/d98d1e',  1.55, 3.25, fz + 0.30, 0.24, 0.34, 0.24, 0.72, null, ink.kind.enamel, 6);

    // Shuttered multi-pane saloon windows downstairs, upstairs & both sides!
    for (const wx of [-4.2, 4.2]) {
      addCanyonWindow(wg, wx, 2.65, fz, 1.9, 1.85, 0, { frameCol: trimCol, shutter: signCol, warm: true });
      addCanyonWindow(wg, wx, 6.25, fz, 1.75, 1.75, 0, { frameCol: trimCol, shutter: signCol, warm: true });
    }
    addCanyonWindow(wg, 0, 6.25, fz, 1.85, 1.85, 0, { frameCol: trimCol, warm: true });
    for (const side of [-1, 1]) {
      addCanyonWindow(wg, side * (w * 0.5), 2.65, 0, 1.9, 1.75, side * (pi / 2), { frameCol: trimCol, shutter: signCol, warm: true });
      addCanyonWindow(wg, side * (w * 0.5), 6.25, 0, 1.75, 1.65, side * (pi / 2), { frameCol: trimCol, warm: false });
    }

    // Whiskey Barrels & Spoked Wooden Wagon Wheel resting beside the porch!
    ink.cyl(wg, '8c5227/542c13', -4.8, 1.25, fz + 1.3, 0.52, 0.46, 1.25, 8, 0.82, ink.kind.wood);
    ink.cyl(wg, '423842/241e26', -4.8, 1.45, fz + 1.3, 0.54, 0.54, 0.12, 8, 0.70, ink.kind.ink);
    const wheelG = ink.group(wg, -6.2, 1.65, fz + 1.85);
    wheelG.rotation.y = 0.25;
    wheelG.rotation.z = 0.16;
    ink.paint(new T.TorusGeometry(0.95, 0.11, 6, 14), trimCol, wheelG, 0.85, ink.kind.wood);
    for (let sp = 0; sp < 4; sp++) {
      const spoke = ink.box(wheelG, '9c6238/5e381d', 0, 0, 0, 1.85, 0.09, 0.09, 0.72, ink.kind.wood);
      spoke.rotation.z = (sp / 4) * pi;
    }

    registerCollider(x, z, w + 0.8, d + 1.6, yaw);
    placed.push({ x, z, r: 10.5 });
  }

  function addWindmill(parent, x, y, z, yaw) {
    const wg = ink.group(parent, x, y, z);
    wg.rotation.y = yaw;
    // Wooden 4-leg desert windmill tower
    for (const sx of [-1.4, 1.4]) {
      for (const sz of [-1.4, 1.4]) {
        const leg = ink.box(wg, '9c6238/5e381d', sx * 0.65, 6.2, sz * 0.65, 0.38, 12.8, 0.38, 0.85, ink.kind.wood);
        leg.rotation.z = sx > 0 ? 0.1 : -0.1;
        leg.rotation.x = sz > 0 ? -0.1 : 0.1;
      }
    }
    ink.box(wg, '8c552e/543018', 0, 4.2, 0, 2.8, 0.3, 2.8, 0.75, ink.kind.wood);
    ink.box(wg, '8c552e/543018', 0, 8.2, 0, 1.9, 0.3, 1.9, 0.75, ink.kind.wood);
    // Tail vane
    ink.box(wg, 'df533c/9c222e', 0, 12.5, -2.5, 0.18, 1.6, 3.0, 0.85, ink.kind.wax);
    // Animated spinning rotor hub!
    const rotor = ink.group(wg, 0, 12.5, 1.1);
    ink.cyl(rotor, '4a3a3e/2a2024', 0, 0, 0, 0.45, 0.45, 0.55, 8, 0.8, ink.kind.ink).rotation.x = pi / 2;
    for (let b = 0; b < 8; b++) {
      const a = (b / 8) * tau;
      const blade = ink.box(rotor, b % 2 === 0 ? 'f5ebd3/c9bc9e' : 'e0a85a/a86d28', cos(a) * 2.1, sin(a) * 2.1, 0.12, 3.4, 0.68, 0.12, 0.78, ink.kind.wood);
      blade.rotation.z = a;
    }
    windmills.push({ rotor, speed: 1.4 + rng() * 0.9 });
    registerCollider(x, z, 3.4, 3.4, yaw);
    placed.push({ x, z, r: 4.5 });
  }

  // ---- 3. Place Sparse, High-Craft Desert Landmarks, Sandstone Buttes, Adobe Haciendas & Saloons along the Highway ----
  const N = track.samples.length;
  const adobeCols = ['f2dfc2/c2a680', 'edc59a/b88658', 'e8b18c/b0714c', 'f5ebd6/c9bc9e'];

  const heroLandmarks = [
    { u: 0.024, side: 1, dist: 32.0, kind: 'diner' },
    { u: 0.165, side: 1, dist: 31.5, kind: 'gas' },
    { u: 0.345, side: 1, dist: 31.5, kind: 'saloon' },
    { u: 0.565, side: -1, dist: 32.0, kind: 'diner' },
    { u: 0.675, side: 1, dist: 31.5, kind: 'saloon' },
    { u: 0.875, side: 1, dist: 31.5, kind: 'gas' },
  ];
  for (const lm of heroLandmarks) {
    const s = track.samples[Math.floor(lm.u * N) % N];
    const p = s.pos.clone().addScaledVector(s.right, lm.side * lm.dist);
    const yaw = Math.atan2(-s.right.x * lm.side, -s.right.z * lm.side);
    const y = track.groundHeightAt(p.x, p.z) - 0.15;
    if (isFootprintClear(p.x, p.z, 20, 14, yaw)) {
      const ch = getChunk(p.x, p.z);
      if (lm.kind === 'diner') addRoute66Diner(ch, p.x, y, p.z, yaw);
      else if (lm.kind === 'saloon') addWesternOutpost(ch, p.x, y, p.z, yaw);
      else addDesertGasStation(ch, p.x, y, p.z, yaw);
    }
  }

  // Keep the fitting open, sparse desert spacing — every roadside building is an artistic Southwest setpiece!
  for (let i = 14; i < N - 14; i += 14) {
    const s = track.samples[i];
    if (s.isBridge || s.isGap || (i >= 342 && i <= 376)) continue;
    for (const side of [-1, 1]) {
      if (rng() < 0.24) continue;
      const dist = 29.5 + rng() * 14;
      const p = s.pos.clone().addScaledVector(s.right, side * dist);
      const yaw = Math.atan2(-s.right.x * side, -s.right.z * side) + (rng() - 0.5) * 0.35;
      const roll = rng();
      const ch = getChunk(p.x, p.z);
      const y = track.groundHeightAt(p.x, p.z) - 0.25;

      if (roll < 0.42) {
        const bw = 9 + rng() * 10, bh = 10 + rng() * 16, bd = 8 + rng() * 9;
        if (!overlaps(p.x, p.z, Math.hypot(bw, bd) * 0.5 + 2) && isFootprintClear(p.x, p.z, bw, bd, yaw)) {
          addRedButte(ch, p.x, y, p.z, bw, bh, bd, yaw);
          registerCollider(p.x, p.z, bw * 0.94, bd * 0.94, yaw);
          placed.push({ x: p.x, z: p.z, r: Math.hypot(bw, bd) * 0.5 + 2.5 });
        }
      } else if (roll < 0.58) {
        const aw = 10.5 + rng() * 4.5, ah = 5.0 + rng() * 2.4, ad = 8.4 + rng() * 3.2;
        if (!overlaps(p.x, p.z, 11.5) && isFootprintClear(p.x, p.z, aw, ad, yaw)) {
          addAdobeOutpost(ch, p.x, y, p.z, yaw, aw, ah, ad, adobeCols[Math.floor(rng() * adobeCols.length)]);
        }
      } else if (roll < 0.72) {
        if (!overlaps(p.x, p.z, 11.5) && isFootprintClear(p.x, p.z, 14, 11, yaw)) {
          addWesternOutpost(ch, p.x, y, p.z, yaw);
        }
      } else if (roll < 0.76) {
        // Reduced windmill frequency so they remain charming desert landmarks instead of repeating everywhere
        if (!overlaps(p.x, p.z, 6.0) && isFootprintClear(p.x, p.z, 4, 4, yaw)) {
          addWindmill(canyonRoot, p.x, y, p.z, yaw);
        }
      } else if (roll < 0.87) {
        // Layered desert hoodoo spire & stepped sandstone boulder formations for extra rock variety!
        if (!overlaps(p.x, p.z, 7.5) && isFootprintClear(p.x, p.z, 6, 6, yaw)) {
          const hScale = 0.85 + rng() * 0.8;
          ink.cyl(ch, 'c96842/853520', p.x, y + 2.8 * hScale, p.z, 1.3 * hScale, 2.2 * hScale, 5.6 * hScale, 7, 0.9, ink.kind.stone);
          ink.oval(ch, 'de8458/99472b', p.x, y + 5.9 * hScale, p.z, 2.3 * hScale, 0.95 * hScale, 2.0 * hScale, 0.9, null, ink.kind.stone, 8);
          ink.oval(ch, 'b85b37/78311d', p.x + 2.8, y + 1.1, p.z + 1.6, 2.1, 1.4, 1.7, 0.85, null, ink.kind.stone, 7);
          registerCollider(p.x, p.z, 3.8 * hScale, 3.8 * hScale, yaw);
          placed.push({ x: p.x, z: p.z, r: 6.5 });
        }
      } else {
        // Saguaro cactus cluster & red canyon boulders
        if (!overlaps(p.x, p.z, 5.0) && isFootprintClear(p.x, p.z, 4, 4, yaw)) {
          addSaguaro(ch, p.x, y, p.z, 0.9 + rng() * 0.45, rng() * tau);
          addSaguaro(ch, p.x + 3.2, track.groundHeightAt(p.x + 3.2, p.z + 2.1), p.z + 2.1, 0.65 + rng() * 0.3, rng() * tau);
          ink.oval(ch, 'd6764f/943f29', p.x - 2.4, y + 1.1, p.z - 1.5, 2.2, 1.4, 1.8, 0.85, null, ink.kind.rock, 7);
          placed.push({ x: p.x, z: p.z, r: 5.5 });
        }
      }
    }
  }

  // Lush Date Palm Groves encircling the Turquoise Oasis Lagoon (4x Scale!)
  const palmSpots = [
    [-112, 480], [-45, 476], [28, 475], [115, 478], [198, 480], [268, 490], [284, 545],
    [282, 608], [265, 668], [195, 678], [112, 678], [45, 675], [-125, 550], [-128, 618],
  ];
  for (const [px, pz] of palmSpots) {
    const ch = getChunk(px, pz);
    const py = track.groundHeightAt(px, pz) - 0.15;
    addPalmTree(ch, px, py, pz, 1.05 + rng() * 0.45, rng() * tau);
  }

  // Scenic background Canyon Buttes & Saguaro Cacti scattered across the 4x desert valley floor
  for (let k = 0; k < 110; k++) {
    const a = rng() * tau;
    const rad = 120 + rng() * 840;
    const px = cos(a) * rad, pz = sin(a) * rad;
    if (isInOasis(px, pz, 16)) continue;
    const q = track.sampleClosest(v(px, 0, pz));
    if (q.absLateral < 46) continue;
    if (overlaps(px, pz, 16)) continue;
    const ch = getChunk(px, pz);
    const py = track.groundHeightAt(px, pz) - 0.3;
    if (k % 2 === 0) {
      addRedButte(ch, px, py, pz, 22 + rng() * 24, 20 + rng() * 34, 18 + rng() * 20, rng() * tau);
      placed.push({ x: px, z: pz, r: 24 });
    } else {
      addSaguaro(ch, px, py, pz, 1.1 + rng() * 0.55, rng() * tau);
      placed.push({ x: px, z: pz, r: 6 });
    }
  }

  // Desert Canyon Roadside Highway Lantern Posts (glow warm golden amber at Sunset & Night!)
  for (let i = 0; i < N; i += 22) {
    const s = track.samples[i];
    if (s.isBridge || s.isGap || (i >= 342 && i <= 376)) continue;
    const side = (i / 14) % 2 === 0 ? 1 : -1;
    const p = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 2.2));
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const ch = getChunk(p.x, p.z);
    const lg = ink.group(ch, p.x, s.pos.y, p.z);
    lg.rotation.y = yaw;
    ink.cyl(lg, '6e4527/3d2312', 0, 3.8, 0, 0.16, 0.22, 7.6, 6, 0.82, ink.kind.wood);
    ink.box(lg, '6e4527/3d2312', -side * 0.9, 7.35, 0, 2.0, 0.2, 0.2, 0.78, ink.kind.wood);
    ink.oval(lg, 'ffe57a/d98d1e', -side * 1.75, 7.0, 0, 0.55, 0.62, 0.55, 0.7, null, ink.kind.enamel, 7);
  }

  // Grounded Festive Southwest Pennant Bunting across the 6.4km Canyon Highway!
  for (const u of [0.018, 0.042, 0.325, 0.545, 0.675, 0.865]) {
    const s = track.samples[Math.floor(u * N) % N];
    if (s.isGap || s.isBridge) continue;
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    const bg = ink.group(canyonRoot, s.pos.x, s.pos.y, s.pos.z);
    bg.rotation.y = yaw;
    const wireY = 9.4;
    const poleX = ROAD_HALF_WIDTH + CURB_WIDTH + 2.2;

    // Grounded timber canyon poles with sandstone footing blocks!
    for (const side of [-1, 1]) {
      ink.box(bg, 'd99562/9c5532', side * poleX, 0.55, 0, 1.2, 1.3, 1.2, 0.88, ink.kind.rock);
      ink.cyl(bg, '8c552e/543018', side * poleX, wireY * 0.5 + 0.3, 0, 0.22, 0.30, wireY + 0.6, 8, 0.85, ink.kind.wood);
      ink.oval(bg, 'f5c847/ba7d1d', side * poleX, wireY + 0.72, 0, 0.32, 0.35, 0.32, 0.75, null, ink.kind.enamel, 7);
    }

    // Segmented catenary string visibly anchored from left pole top -> sagging gently -> right pole top!
    const segs = 12;
    for (let j = 0; j < segs; j++) {
      const f0 = j / segs, f1 = (j + 1) / segs;
      const x0 = -poleX + f0 * (poleX * 2);
      const x1 = -poleX + f1 * (poleX * 2);
      const y0 = wireY - (1 - Math.pow(f0 * 2 - 1, 2)) * 1.15;
      const y1 = wireY - (1 - Math.pow(f1 * 2 - 1, 2)) * 1.15;
      const len = Math.hypot(x1 - x0, y1 - y0) + 0.08;
      const seg = ink.box(bg, '4a3a3e/2a2024', (x0 + x1) * 0.5, (y0 + y1) * 0.5, 0, len, 0.11, 0.11, 0.6, ink.kind.ink);
      seg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    }

    const flagCols = ['df533c/9c222e', '4db3a3/226b76', 'f5c847/ba7d1d', 'f08242/b0481e'];
    for (let f = -9; f <= 9; f++) {
      const tNorm = f / 10;
      const fx = tNorm * (poleX - 0.7);
      const sag = -(1 - tNorm * tNorm) * 1.15;
      const fl = ink.box(bg, flagCols[Math.abs(f) % flagCols.length], fx, wireY + sag - 0.58, 0, 0.95, 1.15, 0.08, 0.65, ink.kind.wax);
      flags.push({ node: fl, phase: f * 0.55 + u * 20 });
    }
  }

  // Join static chunk meshes for ultra-fast rendering!
  for (const ch of chunks) ink.join(ch, true);

  // ---- 4. ~55 Smashable Desert Roadside Props (Supply Crates, Highway Barrels, Route Signs & Corral Fences!) ----
  const propRoot = ink.group(canyonRoot);
  const props = [];

  for (let i = 16; i < N - 16; i += 16) {
    const s = track.samples[i];
    if (s.isBridge || s.isGap || (i >= 342 && i <= 376)) continue;
    const side = (i % 16 === 6) ? 1 : -1;
    const lat = side * (ROAD_HALF_WIDTH + 3.0 + rng() * 2.2);
    const p = s.pos.clone().addScaledVector(s.right, lat);
    const py = s.pos.y + lat * s.right.y + 0.12;
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);

    const node = ink.group(propRoot, p.x, py, p.z);
    node.rotation.y = yaw;
    const kindIdx = i % 3;
    let colorTags, sfx;

    if (kindIdx === 0) {
      // Wooden Canyon Supply Crates
      ink.box(node, 'c98a4b/875123', 0, 0.72, 0, 1.45, 1.45, 1.45, 0.88, ink.kind.wood);
      ink.box(node, '8c5227/542c13', 0, 0.72, 0.75, 1.5, 0.22, 0.08, 0.7, ink.kind.wood);
      ink.box(node, 'df533c/9c222e', 0.1, 1.85, 0, 0.95, 0.95, 0.95, 0.85, ink.kind.wax);
      colorTags = ['c98a4b/875123', 'df533c/9c222e', 'f5c847/ba7d1d'];
      sfx = 'wood';
    } else if (kindIdx === 1) {
      // Striped Orange & Cream Highway Caution Barrels
      ink.cyl(node, 'f07838/b04019', 0, 0.85, 0, 0.58, 0.62, 1.7, 9, 0.88, ink.kind.wax);
      ink.cyl(node, 'faf3e1/cfc2a8', 0, 1.05, 0, 0.61, 0.61, 0.38, 9, 0.75, ink.kind.porcelain);
      colorTags = ['f07838/b04019', 'faf3e1/cfc2a8'];
      sfx = 'plastic';
    } else {
      // Wooden Desert Trail Signpost
      ink.box(node, '8c552e/543018', 0, 1.25, 0, 0.28, 2.5, 0.28, 0.82, ink.kind.wood);
      ink.box(node, 'f5c847/ba7d1d', 0, 2.1, 0.14, 1.75, 0.95, 0.14, 0.85, ink.kind.enamel);
      colorTags = ['8c552e/543018', 'f5c847/ba7d1d'];
      sfx = 'wood';
    }

    props.push({
      node,
      homePos: v(p.x, py, p.z),
      homeYaw: yaw,
      pos: v(p.x, py, p.z),
      vel: v(0, 0, 0),
      rotVel: v(0, 0, 0),
      radius: 1.35,
      intact: true,
      respawnTimer: 0,
      flyTimer: 0,
      colorTags,
      sfx,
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

  // Playful Canyon Wildlife: hopping Jackrabbits & slithering Desert Snakes crossing the road!
  const critters = [];
  const critterSteps = [0.09, 0.21, 0.34, 0.49, 0.62, 0.77, 0.88];
  for (let i = 0; i < critterSteps.length; i++) {
    let idx = Math.floor(critterSteps[i] * track.samples.length) % track.samples.length;
    if (track.samples[idx].isGap || track.samples[idx].isBridge) continue;
    const s = track.samples[idx];
    const isRabbit = i % 2 === 0;
    const g = ink.group(canyonRoot, s.pos.x, s.pos.y, s.pos.z);
    if (isRabbit) {
      ink.oval(g, 'd9be9c/997b59', 0, 0.55, 0, 0.48, 0.42, 0.68, 0.8, null, ink.kind.wax, 8);
      ink.oval(g, 'e6ceb0/a88a67', 0, 0.92, 0.52, 0.32, 0.30, 0.36, 0.8, null, ink.kind.wax, 8);
      ink.oval(g, 'd9be9c/997b59', -0.14, 1.45, 0.46, 0.09, 0.38, 0.11, 0.7, null, ink.kind.wax, 6);
      ink.oval(g, 'd9be9c/997b59', 0.14, 1.45, 0.46, 0.09, 0.38, 0.11, 0.7, null, ink.kind.wax, 6);
      ink.oval(g, 'faf3e1/cfc2a8', 0, 0.55, -0.72, 0.2, 0.2, 0.2, 0.6, null, ink.kind.porcelain, 6);
    } else {
      for (let seg = 0; seg < 4; seg++) {
        ink.oval(g, seg % 2 === 0 ? 'a6b058/646e2b' : '828f44/4c571f', 0, 0.18, 0.4 - seg * 0.42, 0.22 - seg * 0.03, 0.16, 0.28, 0.65, null, ink.kind.wax, 6);
      }
    }
    critters.push({
      node: g,
      center: s.pos.clone(),
      right: s.right.clone(),
      isRabbit,
      speed: isRabbit ? 0.34 + (i % 3) * 0.06 : 0.22 + (i % 2) * 0.05,
      phase: i * 1.9,
      span: 16.5,
    });
  }

  function animate(t) {
    for (const wm of windmills) {
      wm.rotor.rotation.z = t * wm.speed;
    }
    for (const fl of flags) {
      fl.node.rotation.x = sin(t * 4.4 + fl.phase) * 0.25 + 0.1;
    }
    for (const cr of critters) {
      const wave = sin(t * cr.speed + cr.phase);
      const lat = wave * cr.span;
      const dir = Math.cos(t * cr.speed + cr.phase) >= 0 ? 1 : -1;
      const hop = cr.isRabbit ? Math.abs(sin(t * 6.5 + cr.phase)) * 0.85 : 0;
      const slither = cr.isRabbit ? 0 : sin(t * 9.0 + cr.phase) * 0.18;
      cr.node.position.set(
        cr.center.x + cr.right.x * lat,
        cr.center.y + cr.right.y * lat + hop,
        cr.center.z + cr.right.z * lat
      );
      cr.node.rotation.y = Math.atan2(cr.right.x * dir, cr.right.z * dir) + slither;
    }
  }

  function dispose() {
    ink.scene.remove(canyonRoot);
  }

  return {
    colliders,
    props,
    smashProp,
    stepProps,
    resetProps,
    animate,
    dispose,
  };
}
