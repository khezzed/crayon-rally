// Stationery & Art-Supply Weapons & Power-Ups System for Crayon Rally
// Upgrades:
// - 3-to-4-lane spread pickup rows across the full 31m wide boulevard (5 zones, 12.5s respawn)
// - Real building OBB collisions + CORRIDOR_LIMIT bounce + hintIdx track lookups on projectiles
// - Backward aiming/firing (Right-Click / F / S+E shoots Pencil Dart backward or lobs Eraser forward!)
// - Smart AI aiming before firing darts + live Paper Airplane target-lock preview & 3D/2D reticle!
// - Combat event hooks for 40ms Hit-Stop + Comic Impact Stamps (POW!, BONK!, ERASED!, WRECKED!)
import { T, pi, tau, sin, cos, v, clamp, wrapAngle } from './math.js';
import { CORRIDOR_LIMIT } from './track.js';
import { wreckTrafficCar } from './physics.js';

export const ITEMS = {
  pencil: { id: 'pencil', name: 'Pencil Dart', color: '#f0b83e', desc: 'Fast forward/rear dart', uses: 3 },
  plane: { id: 'plane', name: 'Paper Airplane', color: '#4db3a3', desc: 'Homing target hunter', uses: 3 },
  eraser: { id: 'eraser', name: 'Pink Eraser', color: '#e87a90', desc: 'Rear trap / fwd lob', uses: 3 },
  highlighter: { id: 'highlighter', name: 'Highlighter Turbo', color: '#f5d242', desc: 'Mega boost & ram!', uses: 1 },
  shield: { id: 'shield', name: 'Paperclip Shield', color: '#7582cc', desc: 'Blocks hits & rams', uses: 1 },
  rubber_band: { id: 'rubber_band', name: 'Rubber Band', color: '#ff7043', desc: 'Slingshot hop-dash!', uses: 2 },
};

const ITEM_KEYS = ['pencil', 'plane', 'eraser', 'highlighter', 'shield', 'rubber_band'];

export function rollItem(rank, totalCars, freeDrive) {
  const r = Math.random();
  if (freeDrive) {
    if (r < 0.24) return 'pencil';
    if (r < 0.46) return 'plane';
    if (r < 0.64) return 'highlighter';
    if (r < 0.80) return 'rubber_band';
    if (r < 0.91) return 'shield';
    return 'eraser';
  }
  if (rank <= 1) {
    if (r < 0.30) return 'eraser';
    if (r < 0.56) return 'shield';
    if (r < 0.78) return 'pencil';
    if (r < 0.90) return 'rubber_band';
    return 'highlighter';
  }
  if (rank >= totalCars - 1) {
    if (r < 0.32) return 'highlighter';
    if (r < 0.60) return 'plane';
    if (r < 0.78) return 'rubber_band';
    if (r < 0.90) return 'pencil';
    return 'shield';
  }
  return ITEM_KEYS[Math.floor(r * ITEM_KEYS.length)];
}

// Fast 2D circle-vs-OBB collision check for projectiles hitting real town buildings!
function testProjectileVsBuildings(pos, colliders, radius = 0.85) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = pos.x - c.x;
    const dz = pos.z - c.z;
    if (dx * dx + dz * dz > c.boundR * c.boundR) continue;
    const lx = dx * c.cosY - dz * c.sinY;
    const lz = dx * c.sinY + dz * c.cosY;
    const clx = clamp(lx, -c.halfW, c.halfW);
    const clz = clamp(lz, -c.halfD, c.halfD);
    let nlx = lx - clx;
    let nlz = lz - clz;
    const d2 = nlx * nlx + nlz * nlz;
    if (d2 < radius * radius) {
      const d = Math.sqrt(d2);
      if (d < 1e-4) {
        const px = c.halfW - Math.abs(lx);
        const pz = c.halfD - Math.abs(lz);
        if (px < pz) { nlx = lx >= 0 ? 1 : -1; nlz = 0; }
        else { nlx = 0; nlz = lz >= 0 ? 1 : -1; }
      } else {
        nlx /= d;
        nlz /= d;
      }
      const wnx = nlx * c.cosY + nlz * c.sinY;
      const wnz = -nlx * c.sinY + nlz * c.cosY;
      return { hit: true, wnx, wnz };
    }
  }
  return null;
}

// Find best homing target ahead of a shooter (used for both live Airplane guidance AND pre-fire HUD lock-on reticle!)
function findHomingTarget(shooter, allRacers, trafficCars) {
  const fx = sin(shooter.yaw);
  const fz = cos(shooter.yaw);
  const candidates = [...allRacers.filter(c => c !== shooter), ...trafficCars.filter(tc => tc.wreckTimer <= 0)];
  let bestTarget = null;
  let bestScore = Infinity;
  for (const cand of candidates) {
    const dx = cand.pos.x - shooter.pos.x;
    const dz = cand.pos.z - shooter.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 4 || dist > 260) continue;
    const aheadDot = (dx * fx + dz * fz) / dist;
    if (aheadDot < 0.25 && dist > 38) continue;
    const score = dist - aheadDot * 72;
    if (score < bestScore) {
      bestScore = score;
      bestTarget = cand;
    }
  }
  return bestTarget;
}

export function createWeaponSystem(ink, track, audio, spawnBurst, vfx, triggerFlash = () => {}, onCombatEvent = () => {}) {
  const root = ink.group(ink.scene);
  const pickupRoot = ink.group(ink.overlayScene);

  // ---- 1. OPAQUE Cartoony 3D Stationery Power-Up Pickups — STRICTLY 3 cleanly spaced items per row! ----
  // Placed directly in `root` (`ink.scene`) with opaque crayon materials & bold comic ink outlines (zero transparency, zero ground clipping!).
  // Spread across 8 widely spaced zones (~800m apart on 4x-length grand circuits) so rows NEVER cluster!
  const pickups = [];
  const rowZones = [
    { u: 0.045, items: [{ lat: -10.2, id: 'plane' },       { lat: 0.0, id: 'pencil' },      { lat: 10.2, id: 'shield' }] },
    { u: 0.165, items: [{ lat: -10.2, id: 'eraser' },      { lat: 0.0, id: 'highlighter' }, { lat: 10.2, id: 'pencil' }] },
    { u: 0.295, items: [{ lat: -10.2, id: 'highlighter' }, { lat: 0.0, id: 'rubber_band' }, { lat: 10.2, id: 'plane' }] },
    { u: 0.420, items: [{ lat: -10.2, id: 'pencil' },      { lat: 0.0, id: 'eraser' },      { lat: 10.2, id: 'highlighter' }] },
    { u: 0.545, items: [{ lat: -10.2, id: 'shield' },      { lat: 0.0, id: 'plane' },       { lat: 10.2, id: 'eraser' }] },
    { u: 0.670, items: [{ lat: -10.2, id: 'rubber_band' }, { lat: 0.0, id: 'highlighter' }, { lat: 10.2, id: 'shield' }] },
    { u: 0.795, items: [{ lat: -10.2, id: 'eraser' },      { lat: 0.0, id: 'plane' },       { lat: 10.2, id: 'pencil' }] },
    { u: 0.915, items: [{ lat: -10.2, id: 'highlighter' }, { lat: 0.0, id: 'shield' },      { lat: 10.2, id: 'eraser' }] },
  ];

  const groundHaloGeo = new T.RingGeometry(1.18, 1.72, 24);
  groundHaloGeo.rotateX(-pi / 2);
  const groundShadowGeo = new T.CircleGeometry(1.14, 22);
  groundShadowGeo.rotateX(-pi / 2);
  const UP_VEC = v(0, 1, 0);

  // Build a bold, OPAQUE, chunky cartoony hand-inked 3D stationery model for each pickup type!
  // All parts kept comfortably within ±1.72m vertically around local y=0 so hovering at y=2.75 NEVER clips the ground!
  function buildPickupVisual(itemId, parent) {
    const g = ink.group(parent);

    if (itemId === 'pencil') {
      // Chunky Cartoony #2 Yellow Wooden Pencil tilted diagonally for an iconic comic silhouette!
      const tilt = ink.group(g);
      tilt.rotation.set(0.42, 0, -0.48);
      tilt.scale.setScalar(1.36);
      const barrel = ink.cyl(tilt, 'ffd92e/c47d12', 0, 0, 0, 0.38, 0.38, 2.05, 6, 1.75, ink.kind.wax);
      barrel.rotation.x = pi / 2;
      const cone = ink.cyl(tilt, 'fae0b4/ba8c4e', 0, 0, 1.38, 0.05, 0.38, 0.72, 6, 1.65, ink.kind.wood);
      cone.rotation.x = pi / 2;
      const tip = ink.cyl(tilt, '2b2430/141018', 0, 0, 1.78, 0.01, 0.14, 0.28, 6, 1.60, ink.kind.ink);
      tip.rotation.x = pi / 2;
      const fer = ink.cyl(tilt, 'e8edf7/9aa4b8', 0, 0, -1.18, 0.40, 0.40, 0.36, 8, 1.60, ink.kind.porcelain);
      fer.rotation.x = pi / 2;
      const er = ink.cyl(tilt, 'ff6e96/b83358', 0, 0, -1.54, 0.39, 0.39, 0.46, 8, 1.70, ink.kind.wax);
      er.rotation.x = pi / 2;
      return { g, haloCol: 'ffd92e/c47d12' };
    }

    if (itemId === 'plane') {
      // Crisp Cartoony Folded Origami Paper Airplane with bold red racing stripe & teal wing tips!
      const tilt = ink.group(g);
      tilt.rotation.set(-0.20, 0, 0.16);
      tilt.scale.setScalar(1.42);
      const wingPos = [
        0, 0.14, 1.78,  -1.70, 0.08, -1.16,  -0.22, 0.02, -0.96,
        0, 0.14, 1.78,   0.22, 0.02, -0.96,   1.70, 0.08, -1.16,
        0, 0.14, 1.78,  -0.22, 0.02, -0.96,   0, -0.56, -0.88,
        0, 0.14, 1.78,   0, -0.56, -0.88,     0.22, 0.02, -0.96,
      ];
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(wingPos, 3));
      geo.computeVertexNormals();
      ink.paint(geo, 'fffdf5/d6cbb2', tilt, 1.80, ink.kind.porcelain);
      ink.box(tilt, 'f04230/9c2028', 0, 0.18, 0.22, 0.36, 0.09, 1.65, 1.55, ink.kind.wax);
      ink.box(tilt, '38ccb4/1b6e73', -1.12, 0.14, -0.74, 0.66, 0.08, 0.74, 1.50, ink.kind.wax);
      ink.box(tilt, '38ccb4/1b6e73', 1.12, 0.14, -0.74, 0.66, 0.08, 0.74, 1.50, ink.kind.wax);
      return { g, haloCol: '47dbbf/1d787a' };
    }

    if (itemId === 'shield') {
      // Iconic Chunky Cartoony Cobalt-Blue Bent-Wire Paperclip (cleanly centered, zero ground clipping!)
      const clip = ink.group(g);
      clip.rotation.z = -0.18;
      clip.scale.setScalar(1.20);
      const cCol = '5788ff/284299';
      const wireR = 0.19;
      ink.cyl(clip, cCol, -0.58, 0.02, 0, wireR, wireR, 1.68, 8, 1.70, ink.kind.wax);
      ink.cyl(clip, cCol,  0.58, 0.16, 0, wireR, wireR, 1.42, 8, 1.70, ink.kind.wax);
      ink.cyl(clip, cCol, -0.26, 0.10, 0, wireR, wireR, 1.28, 8, 1.70, ink.kind.wax);
      ink.cyl(clip, cCol,  0.26, -0.08, 0, wireR, wireR, 0.94, 8, 1.70, ink.kind.wax);
      const topArch = ink.paint(new T.TorusGeometry(0.58, wireR, 8, 16, pi), cCol, clip, 1.70, ink.kind.wax);
      topArch.position.set(0, 0.86, 0);
      const botArch = ink.paint(new T.TorusGeometry(0.42, wireR, 8, 16, pi), cCol, clip, 1.70, ink.kind.wax);
      botArch.rotation.z = pi;
      botArch.position.set(-0.16, -0.78, 0);
      const midArch = ink.paint(new T.TorusGeometry(0.26, wireR, 8, 14, pi), cCol, clip, 1.70, ink.kind.wax);
      midArch.position.set(0, 0.72, 0);
      return { g, haloCol: '618bff/2e479c' };
    }

    if (itemId === 'eraser') {
      // Chunky Cartoony Bubble-Pink & Sky-Blue Rubber Eraser Block with Cream Paper Sleeve!
      const tilt = ink.group(g);
      tilt.rotation.set(0.32, 0, -0.26);
      tilt.scale.setScalar(1.40);
      ink.box(tilt, 'ff6996/b82f57', 0, 0, 0.50, 1.60, 0.80, 1.38, 1.75, ink.kind.wax);
      ink.box(tilt, '57a6f0/265b94', 0, 0, -0.64, 1.60, 0.80, 0.92, 1.75, ink.kind.wax);
      ink.box(tilt, 'fffcf0/cfc2a8', 0, 0, -0.08, 1.70, 0.88, 0.56, 1.65, ink.kind.porcelain);
      return { g, haloCol: 'ff6e99/b82f57' };
    }

    if (itemId === 'rubber_band') {
      // Chunky Cartoony Coiled Coral & Cream Rubber Band Slingshot!
      const coil = ink.group(g);
      coil.rotation.set(0.35, 0.25, -0.35);
      coil.scale.setScalar(1.25);
      const r1 = ink.paint(new T.TorusGeometry(0.95, 0.20, 8, 20), 'ff7043/b83918', coil, 1.70, ink.kind.wax);
      r1.rotation.x = 0.25;
      const r2 = ink.paint(new T.TorusGeometry(0.72, 0.16, 8, 18), 'ffd57a/b88628', coil, 1.65, ink.kind.wax);
      r2.rotation.set(-0.55, 0.35, 0.15);
      return { g, haloCol: 'ff8559/b83918' };
    }

    // 'highlighter' — Chunky Cartoony Electric-Yellow Chisel-Tip Highlighter Marker!
    const tilt = ink.group(g);
    tilt.rotation.set(0.30, 0, -0.46);
    tilt.scale.setScalar(1.40);
    ink.box(tilt, 'fff536/d4971a', 0, 0, -0.14, 1.02, 0.64, 1.88, 1.75, ink.kind.enamel);
    ink.box(tilt, 'fffcf0/cfc2a8', 0, 0, 0.88, 0.94, 0.58, 0.36, 1.65, ink.kind.porcelain);
    ink.box(tilt, '302736/16111a', 0, 0, -1.18, 1.06, 0.66, 0.38, 1.65, ink.kind.ink);
    const nib = ink.box(tilt, 'fff95c/e8a81c', 0, 0.06, 1.22, 0.66, 0.30, 0.44, 1.65, ink.kind.enamel);
    nib.rotation.x = -0.35;
    return { g, haloCol: 'fff238/d4971a' };
  }

  for (const zone of rowZones) {
    let idx = Math.floor(zone.u * track.samples.length) % track.samples.length;
    while (track.samples[idx]?.isGap) idx = (idx + 3) % track.samples.length;
    const s = track.samples[idx];
    for (let j = 0; j < zone.items.length; j++) {
      const { lat, id: itemId } = zone.items[j];
      const groundPos = s.pos.clone().addScaledVector(s.right, lat);
      groundPos.y = s.pos.y + lat * s.right.y + 0.08;

      // Put pickups directly in `root` (`ink.scene`) so they render 100% OPAQUE with crisp comic outlines!
      const wrapG = ink.group(root, groundPos.x, groundPos.y, groundPos.z);
      const coreWrap = ink.group(wrapG, 0, 2.75, 0);
      const { g: itemMesh, haloCol } = buildPickupVisual(itemId, coreWrap);

      // Ground halo + cartoony dark shadow disc aligned flush with road normal so it NEVER clips on hills/banking!
      const groundDisc = ink.group(wrapG, 0, 0.03, 0);
      groundDisc.quaternion.setFromUnitVectors(UP_VEC, s.up);
      ink.paint(groundShadowGeo.clone(), '3d3138/21191e', groundDisc, 0.0, ink.kind.ink);
      ink.paint(groundHaloGeo.clone(), haloCol, groundDisc, 1.15, ink.kind.enamel);

      pickups.push({
        node: wrapG,
        coreWrap,
        itemMesh,
        itemId,
        basePos: groundPos.clone().add(v(0, 2.2, 0)),
        lat,
        active: true,
        respawnTimer: 0,
        phase: zone.u * 18 + j * 1.4,
      });
    }
  }

  // ---- 2. Shared Translucent Materials for Luminous Weapon Auras, Jet Plumes & Shield Domes ----
  const matPencilCone = ink.createTranslucentMat({ opacity: 0.56, glow: 0.78 });
  const matPencilRing = ink.createTranslucentMat({ opacity: 0.72, glow: 0.82 });
  const matPlaneAura = ink.createTranslucentMat({ opacity: 0.52, glow: 0.72 });
  const matEraserRing = ink.createTranslucentMat({ opacity: 0.62, glow: 0.68 });
  const matTurboOuter = ink.createTranslucentMat({ opacity: 0.64, glow: 0.88 });
  const matTurboCore = ink.createTranslucentMat({ opacity: 0.86, glow: 0.96 });
  const matShieldDome = ink.createTranslucentMat({ opacity: 0.34, glow: 0.48 });
  const matShieldRing = ink.createTranslucentMat({ opacity: 0.72, glow: 0.76 });
  const matLockRing = ink.createTranslucentMat({ opacity: 0.78, glow: 0.84 });
  const matDizzyStar = ink.createTranslucentMat({ opacity: 0.88, glow: 0.82 });

  // ---- 3. Active Projectiles, Homing Planes, Dropped Erasers & Per-Car Attached VFX ----
  const projectiles = [];
  const traps = [];
  const shieldVisuals = new Map();
  const turboVisuals = new Map();
  const dizzyVisuals = new Map();

  // Reusable 3D Holographic Target-Lock Beacon for Paper Airplanes!
  const targetLockGroup = ink.group(pickupRoot);
  const lockRingOuter = ink.paint(new T.TorusGeometry(2.35, 0.14, 7, 24), 'ff5947/b82020', targetLockGroup, 0.9, ink.kind.enamel, null, matLockRing);
  lockRingOuter.rotation.x = pi / 2;
  const lockRingInner = ink.paint(new T.TorusGeometry(1.55, 0.11, 7, 20), '5ef0da/227d80', targetLockGroup, 0.9, ink.kind.enamel, null, matLockRing);
  lockRingInner.rotation.x = pi / 2;
  const lockDiamond = ink.paint(new T.OctahedronGeometry(0.68, 0), 'ff5947/b82020', targetLockGroup, 0.95, ink.kind.enamel, null, matLockRing);
  lockDiamond.position.y = 1.6;
  targetLockGroup.visible = false;

  function makePencilMesh() {
    const g = ink.group(root);
    g.scale.setScalar(1.38);
    const barrel = ink.cyl(g, 'f5c847/ba7d1d', 0, 0, 0, 0.26, 0.26, 2.35, 6, 1.05, ink.kind.wax);
    barrel.rotation.x = pi / 2;
    const cone = ink.cyl(g, 'edd4a4/b89154', 0, 0, 1.54, 0.04, 0.26, 0.78, 6, 0.98, ink.kind.wood);
    cone.rotation.x = pi / 2;
    const tip = ink.cyl(g, '38303a/1e1920', 0, 0, 1.98, 0.01, 0.1, 0.28, 6, 0.9, ink.kind.ink);
    tip.rotation.x = pi / 2;
    const fer = ink.cyl(g, 'd8dce6/9ea6b8', 0, 0, -1.3, 0.27, 0.27, 0.3, 8, 0.88, ink.kind.porcelain);
    fer.rotation.x = pi / 2;
    const er = ink.cyl(g, 'eb889e/b04661', 0, 0, -1.6, 0.26, 0.26, 0.36, 8, 0.92, ink.kind.wax);
    er.rotation.x = pi / 2;

    const fx = ink.group(pickupRoot);
    const machGeo = new T.CylinderGeometry(0.08, 1.15, 3.9, 10, 1, true);
    const machCone = ink.paint(machGeo, 'ffe65e/e86a24', fx, 0.85, ink.kind.enamel, null, matPencilCone);
    machCone.rotation.x = pi / 2;
    machCone.position.z = 0.65;
    const spinRing = ink.paint(new T.TorusGeometry(0.92, 0.11, 6, 18), 'ff6642/b82020', fx, 0.9, ink.kind.enamel, null, matPencilRing);
    spinRing.position.z = -0.35;
    return { g, fx, spinRing };
  }

  function makePlaneMesh() {
    const g = ink.group(root);
    g.scale.setScalar(1.42);
    const wingPos = [
      0, 0.1, 1.85,  -1.65, 0.06, -1.2,  -0.2, 0.02, -1.0,
      0, 0.1, 1.85,   0.2, 0.02, -1.0,    1.65, 0.06, -1.2,
      0, 0.1, 1.85,  -0.2, 0.02, -1.0,    0, -0.5, -0.9,
      0, 0.1, 1.85,   0, -0.5, -0.9,      0.2, 0.02, -1.0,
    ];
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(wingPos, 3));
    geo.computeVertexNormals();
    ink.paint(geo, 'faf3e1/cfc2a8', g, 1.2, ink.kind.porcelain);
    ink.box(g, 'df533c/9c222e', 0, 0.13, 0.25, 0.28, 0.06, 1.65, 0.8, ink.kind.wax);
    ink.box(g, '4db3a3/226b76', -1.15, 0.09, -0.78, 0.55, 0.05, 0.72, 0.75, ink.kind.wax);
    ink.box(g, '4db3a3/226b76', 1.15, 0.09, -0.78, 0.55, 0.05, 0.72, 0.75, ink.kind.wax);

    const fx = ink.group(pickupRoot);
    const slipGeo = new T.CylinderGeometry(0.12, 1.85, 3.8, 8, 1, true);
    const slip = ink.paint(slipGeo, '6ef2dc/227d80', fx, 0.8, ink.kind.enamel, null, matPlaneAura);
    slip.rotation.x = pi / 2;
    slip.scale.set(1.25, 1.0, 0.36);
    slip.position.z = 0.2;
    const halo = ink.paint(new T.TorusGeometry(1.45, 0.09, 6, 18), '6ef2dc/227d80', fx, 0.85, ink.kind.enamel, null, matPlaneAura);
    halo.position.z = -1.2;
    return { g, fx, halo };
  }

  function makeEraserMesh() {
    const g = ink.group(root);
    g.scale.setScalar(1.38);
    ink.box(g, 'f27e9a/b53c5d', 0, 0.4, 0.4, 1.72, 0.74, 1.7, 1.1, ink.kind.wax);
    ink.box(g, '5c8fc9/2e568c', 0, 0.4, -0.82, 1.72, 0.74, 0.82, 1.05, ink.kind.wax);
    ink.box(g, 'f6eedb/cfc2a8', 0, 0.42, -0.26, 1.8, 0.78, 0.46, 0.9, ink.kind.porcelain);

    const fx = ink.group(pickupRoot);
    const outerRing = ink.paint(new T.TorusGeometry(2.35, 0.13, 6, 24), 'ff75a0/bf2e5c', fx, 0.88, ink.kind.enamel, null, matEraserRing);
    outerRing.rotation.x = pi / 2;
    outerRing.position.y = 0.18;
    const innerRing = ink.paint(new T.TorusGeometry(1.65, 0.09, 6, 18), 'fff2d6/d4b89c', fx, 0.82, ink.kind.enamel, null, matEraserRing);
    innerRing.rotation.x = 0.45;
    innerRing.position.y = 0.82;
    return { g, fx, outerRing, innerRing };
  }

  function ensureShieldVisual(car) {
    if (shieldVisuals.has(car)) return shieldVisuals.get(car);
    const clips = ink.group(root);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * tau;
      const clip = ink.group(clips, cos(a) * 3.2, 1.35, sin(a) * 3.2);
      clip.rotation.y = -a;
      ink.box(clip, '6ab8cc/35738c', 0, 0.6, 0, 0.16, 0.16, 1.08, 0.95, ink.kind.enamel);
      ink.box(clip, '6ab8cc/35738c', 0, -0.6, 0, 0.16, 0.16, 1.08, 0.95, ink.kind.enamel);
      ink.box(clip, '6ab8cc/35738c', 0, 0, 0.52, 0.16, 1.24, 0.16, 0.95, ink.kind.enamel);
      ink.box(clip, '6ab8cc/35738c', 0, 0.12, -0.52, 0.16, 1.02, 0.16, 0.95, ink.kind.enamel);
      ink.box(clip, 'f6eedb/cfc2a8', 0, 0, 0.18, 0.12, 0.82, 0.12, 0.78, ink.kind.porcelain);
    }
    clips.visible = false;

    const domeWrap = ink.group(pickupRoot);
    const domeGeo = new T.IcosahedronGeometry(1.0, 2);
    domeGeo.scale(2.95, 2.05, 3.75);
    const dome = ink.paint(domeGeo, '6de6f2/425cb0', domeWrap, 0.95, ink.kind.enamel, null, matShieldDome);
    dome.position.y = 1.45;
    const ringA = ink.paint(new T.TorusGeometry(3.45, 0.13, 7, 28), '78f0fa/2f7ea3', domeWrap, 0.9, ink.kind.enamel, null, matShieldRing);
    ringA.position.y = 1.35;
    ringA.rotation.x = pi / 2 + 0.25;
    const ringB = ink.paint(new T.TorusGeometry(3.15, 0.11, 7, 24), 'ffe666/d98d1e', domeWrap, 0.9, ink.kind.enamel, null, matShieldRing);
    ringB.position.y = 1.45;
    ringB.rotation.x = pi / 2 - 0.35;
    domeWrap.visible = false;

    const rec = { clips, domeWrap, dome, ringA, ringB };
    shieldVisuals.set(car, rec);
    return rec;
  }

  function ensureTurboVisual(car) {
    if (turboVisuals.has(car)) return turboVisuals.get(car);
    const wrap = ink.group(pickupRoot);
    const cones = [];
    const outerPts = [
      new T.Vector2(0.01, -2.8),
      new T.Vector2(0.36, -1.6),
      new T.Vector2(0.58, -0.45),
      new T.Vector2(0.46, 0.18),
      new T.Vector2(0.18, 0.42),
    ];
    const corePts = [
      new T.Vector2(0.01, -1.95),
      new T.Vector2(0.22, -1.05),
      new T.Vector2(0.34, -0.32),
      new T.Vector2(0.24, 0.12),
      new T.Vector2(0.1, 0.3),
    ];
    const outerGeo = new T.LatheGeometry(outerPts, 10);
    outerGeo.rotateX(pi / 2);
    const coreGeo = new T.LatheGeometry(corePts, 8);
    coreGeo.rotateX(pi / 2);

    for (const sx of [-0.67, 0.67]) {
      const jet = ink.group(wrap, sx, 0.44, -3.55);
      ink.paint(outerGeo.clone(), 'fff44f/f0981f', jet, 0.9, ink.kind.enamel, null, matTurboOuter);
      ink.paint(coreGeo.clone(), 'fffde0/ffe142', jet, 0.85, ink.kind.enamel, null, matTurboCore);
      cones.push(jet);
    }
    const halo = ink.paint(new T.TorusGeometry(2.35, 0.13, 6, 22), 'fff44f/f29d1d', wrap, 0.9, ink.kind.enamel, null, matTurboOuter);
    halo.position.set(0, 1.35, -0.4);
    wrap.visible = false;

    const rec = { wrap, cones, halo };
    turboVisuals.set(car, rec);
    return rec;
  }

  function ensureDizzyVisual(car) {
    if (dizzyVisuals.has(car)) return dizzyVisuals.get(car);
    const g = ink.group(pickupRoot);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * tau;
      const st = ink.paint(new T.OctahedronGeometry(0.46, 0), i % 2 === 0 ? 'fff05c/e08b26' : 'ff6647/b82020', g, 0.95, ink.kind.enamel, null, matDizzyStar);
      st.position.set(cos(a) * 1.45, 0, sin(a) * 1.45);
    }
    g.visible = false;
    dizzyVisuals.set(car, g);
    return g;
  }

  // ---- 4. Fire / Activate Held Item (supports forward OR backward/reversed aiming!) ----
  function useItem(car, allRacers, trafficCars, showBanner, fireBackward = false) {
    if (!car.heldItem || car.rouletteTimer > 0 || car.fireCooldown > 0) return false;
    const item = car.heldItem;
    car.itemAmmo = Math.max(0, (car.itemAmmo || 1) - 1);
    car.fireCooldown = 0.28;
    if (car.itemAmmo <= 0) {
      car.heldItem = null;
      car.itemAmmo = 0;
    }

    const dirSign = fireBackward ? -1 : 1;
    const fx = sin(car.yaw) * dirSign;
    const fz = cos(car.yaw) * dirSign;
    const fireYaw = wrapAngle(car.yaw + (fireBackward ? pi : 0));

    if (item === 'pencil') {
      const built = makePencilMesh();
      const pos = car.pos.clone().add(v(fx * 4.4, 1.25, fz * 4.4));
      built.g.position.copy(pos);
      built.g.rotation.y = fireYaw;
      built.fx.position.copy(pos);
      built.fx.rotation.y = fireYaw;
      projectiles.push({
        kind: 'pencil',
        owner: car,
        mesh: built.g,
        fxMesh: built.fx,
        spinRing: built.spinRing,
        pos,
        vx: fx * 148,
        vz: fz * 148,
        yaw: fireYaw,
        trackIdx: car.trackIdx,
        bounces: 1,
        trailTimer: 0,
        life: 3.5,
      });
      vfx.burstPencilMuzzle(pos, fireYaw);
      if (car.isPlayer) {
        audio.playWeapon('pencil');
        triggerFlash('#f5c847', 0.24);
        car.crashShake = Math.max(car.crashShake, 0.25);
        if (fireBackward) showBanner('REAR DART!', '#f0b83e', 0.8);
      }
      return true;
    }

    if (item === 'plane') {
      const pfx = sin(car.yaw), pfz = cos(car.yaw);
      const built = makePlaneMesh();
      const pos = car.pos.clone().add(v(pfx * 4.0, 2.25, pfz * 4.0));
      built.g.position.copy(pos);
      built.g.rotation.y = car.yaw;
      built.fx.position.copy(pos);
      built.fx.rotation.y = car.yaw;

      const bestTarget = findHomingTarget(car, allRacers, trafficCars);
      projectiles.push({
        kind: 'plane',
        owner: car,
        target: bestTarget,
        mesh: built.g,
        fxMesh: built.fx,
        halo: built.halo,
        pos,
        speed: 114,
        yaw: car.yaw,
        trackIdx: car.trackIdx,
        trailTimer: 0,
        life: 5.5,
      });
      vfx.burstPlaneLaunch(pos, car.yaw);
      if (car.isPlayer) {
        audio.playWeapon('plane');
        triggerFlash('#4db3a3', 0.26);
        showBanner('PAPER AIRPLANE!', '#4db3a3', 0.95);
      }
      return true;
    }

    if (item === 'eraser') {
      const built = makeEraserMesh();
      // Default drops cleanly behind car; reversed (`fireBackward` = Right-Click / F) lobs forward!
      const dropFx = sin(car.yaw);
      const dropFz = cos(car.yaw);
      const lobForward = fireBackward;
      const startOff = lobForward ? 4.8 : -4.8;
      const pos = car.pos.clone().add(v(dropFx * startOff, lobForward ? 1.4 : 0.06, dropFz * startOff));
      built.g.position.copy(pos);
      built.g.rotation.y = car.yaw + 0.35;
      built.fx.position.copy(pos);
      traps.push({
        owner: car,
        mesh: built.g,
        fxMesh: built.fx,
        outerRing: built.outerRing,
        innerRing: built.innerRing,
        pos,
        vx: lobForward ? dropFx * (Math.max(45, car.vf + 34)) : 0,
        vz: lobForward ? dropFz * (Math.max(45, car.vf + 34)) : 0,
        vy: lobForward ? 11.5 : 0,
        lobbed: lobForward,
        armDelay: lobForward ? 0.16 : 0.42,
        sparkTimer: 0,
        life: 24.0,
      });
      vfx.burstEraserDrop(pos);
      if (car.isPlayer) {
        audio.playWeapon('eraser');
        triggerFlash('#e87a90', 0.24);
        showBanner(lobForward ? 'ERASER LOBBED!' : 'ERASER DROPPED!', '#e87a90', 0.85);
      }
      return true;
    }

    if (item === 'highlighter') {
      car.boostTimer = Math.max(car.boostTimer, 2.8);
      car.boostTier = 3;
      car.highlighterTimer = 2.8;
      car.turboRingTimer = 0.08;
      ensureTurboVisual(car);
      vfx.burstTurboActivate(car.pos, car.yaw);
      if (car.isPlayer) {
        audio.playWeapon('highlighter');
        triggerFlash('#ffe642', 0.42);
        car.crashShake = Math.max(car.crashShake, 0.48);
        showBanner('HIGHLIGHTER TURBO!!', '#ebb543', 1.2);
      }
      return true;
    }

    if (item === 'rubber_band') {
      car.boostTimer = Math.max(car.boostTimer, 1.15);
      car.boostTier = Math.max(car.boostTier, 2);
      car.vf = Math.max(car.vf + 22, 68);
      car.airVy = Math.max(car.airVy, 7.2);
      car.heave = 0.24;
      car.shieldTimer = Math.max(car.shieldTimer, 1.0);
      ensureShieldVisual(car);
      vfx.burstTurboActivate(car.pos, car.yaw);
      if (car.isPlayer) {
        audio.playWeapon('highlighter');
        triggerFlash('#ff7043', 0.28);
        car.crashShake = Math.max(car.crashShake, 0.34);
        showBanner('SLINGSHOT DASH!', '#ff7043', 0.95);
      }
      return true;
    }

    if (item === 'shield') {
      car.shieldTimer = 9.5;
      ensureShieldVisual(car);
      vfx.burstShieldActivate(car.pos);
      if (car.isPlayer) {
        audio.playWeapon('shield');
        triggerFlash('#6de6f2', 0.36);
        showBanner('PAPERCLIP SHIELD!', '#52a3cc', 1.05);
      }
      return true;
    }
    return false;
  }

  function hitRacer(victim, attacker, kindLabel, weaponKind, showBanner) {
    if (victim.invulnTimer > 0 || victim.highlighterTimer > 0) return false;
    if (victim.shieldTimer > 0) {
      victim.shieldTimer = 0;
      vfx.burstShieldBlock(victim.pos);
      spawnBurst(victim.pos, 7, true);
      onCombatEvent({ type: 'block', pos: victim.pos, label: 'BLOCKED!', color: '#52a3cc', hitStop: victim.isPlayer ? 0.036 : 0 });
      if (victim.isPlayer) {
        audio.playWeapon('block');
        triggerFlash('#6de6f2', 0.38);
        showBanner('SHIELD BLOCKED!', '#52a3cc', 1.05);
      }
      return true;
    }
    victim.spinOutTimer = 1.5;
    victim.invulnTimer = 2.6;
    victim.vf *= 0.38;
    victim.heave = 0.28;
    victim.crashShake = 1.0;
    ensureDizzyVisual(victim);

    const stampLabel = weaponKind === 'eraser' ? 'ERASED!' : weaponKind === 'plane' ? 'POW!' : 'BONK!';
    const stampCol = weaponKind === 'eraser' ? '#e87a90' : weaponKind === 'plane' ? '#4db3a3' : '#f0b83e';
    if (weaponKind === 'plane') vfx.burstPlaneImpact(victim.pos);
    else if (weaponKind === 'eraser') vfx.burstEraserDetonate(victim.pos);
    else vfx.burstPencilImpact(victim.pos);
    spawnBurst(victim.pos, 10, true);

    const involvesPlayer = victim.isPlayer || (attacker && attacker.isPlayer);
    onCombatEvent({
      type: 'hit',
      pos: victim.pos,
      label: stampLabel,
      color: stampCol,
      hitStop: involvesPlayer ? 0.04 : 0,
    });

    if (victim.isPlayer) {
      audio.playWeapon('hit');
      triggerFlash('#df533c', 0.45);
      showBanner(`HIT BY ${kindLabel}!`, '#df533c', 1.15);
    } else if (attacker && attacker.isPlayer) {
      audio.playWeapon('hit');
      triggerFlash('#f5c847', 0.25);
      showBanner('DIRECT HIT!', '#ebb543', 1.0);
    }
    return true;
  }

  // ---- 5. Step Pickups, Projectiles, Traps, Shields, Turbo Jets & Smart AI Aiming ----
  function step(dt, t, racers, trafficCars, colliders, city, player, freeDrive, showBanner, onWreck) {
    // 1. Animate & check WYSIWYG 3D Stationery Power-Up pickups (what you see is exactly what you get!)
    for (const pk of pickups) {
      if (!pk.active) {
        pk.respawnTimer -= dt;
        if (pk.respawnTimer <= 0) {
          pk.active = true;
          pk.node.visible = true;
        }
        continue;
      }
      pk.coreWrap.position.y = 2.75 + sin(t * 2.9 + pk.phase) * 0.20;
      pk.itemMesh.rotation.y = t * 1.85 + pk.phase;

      for (const c of racers) {
        const dx = c.pos.x - pk.basePos.x;
        const dz = c.pos.z - pk.basePos.z;
        if (dx * dx + dz * dz < 4.2 * 4.2) {
          // ALWAYS disappear immediately when taken by any car!
          pk.active = false;
          pk.node.visible = false;
          pk.respawnTimer = 12.5;
          vfx.burstPickupCollect(pk.basePos);
          spawnBurst(pk.basePos, 6, true);

          const picked = pk.itemId;
          const info = ITEMS[picked];
          const maxUses = info?.uses || 1;
          c.rouletteTimer = 0;
          c.pendingItem = null;

          if (c.heldItem === picked && maxUses > 1 && c.itemAmmo < maxUses) {
            c.itemAmmo = Math.min(maxUses, c.itemAmmo + 1);
          } else {
            c.heldItem = picked;
            c.itemAmmo = maxUses;
          }

          if (c.isPlayer) {
            audio.playWeapon('ready');
            if (showBanner && info) {
              const usesTag = maxUses > 1 ? ` ×${c.itemAmmo}` : '';
              showBanner(`${info.name.toUpperCase()}${usesTag}`, info.color, 0.95);
            }
          }
          break;
        }
      }
    }

    // 2. Step roulettes, cooldowns, shield domes, turbo jets, dizzy halos & SMART AI weapon usage!
    for (const c of racers) {
      if (c.fireCooldown > 0) c.fireCooldown = Math.max(0, c.fireCooldown - dt);
      if (c.rouletteTimer > 0) {
        c.rouletteTimer = Math.max(0, c.rouletteTimer - dt);
        if (c.rouletteTimer === 0 && c.pendingItem) {
          c.heldItem = c.pendingItem;
          c.itemAmmo = ITEMS[c.pendingItem]?.uses || 1;
          c.pendingItem = null;
          if (c.isPlayer) audio.playWeapon('ready');
        }
      }
      if (c.shieldTimer > 0) c.shieldTimer = Math.max(0, c.shieldTimer - dt);
      if (c.highlighterTimer > 0) c.highlighterTimer = Math.max(0, c.highlighterTimer - dt);
      if (c.invulnTimer > 0) c.invulnTimer = Math.max(0, c.invulnTimer - dt);

      const sv = shieldVisuals.get(c);
      if (sv) {
        const active = c.shieldTimer > 0;
        sv.clips.visible = active;
        sv.domeWrap.visible = active;
        if (active) {
          const pulse = 1.0 + 0.045 * sin(t * 10);
          sv.clips.position.copy(c.pos);
          sv.clips.rotation.y = t * 4.6;
          sv.domeWrap.position.copy(c.pos);
          sv.domeWrap.rotation.y = c.yaw;
          sv.dome.scale.setScalar(pulse);
          sv.ringA.rotation.z = t * 3.4;
          sv.ringB.rotation.z = -t * 4.2;
          if (Math.random() < 0.25) {
            const a = Math.random() * tau;
            vfx.spawnSpark({
              pos: c.pos.clone().add(v(cos(a) * 2.8, 1.0 + Math.random() * 1.4, sin(a) * 2.8)),
              vel: v(0, 2.2, 0),
              col: Math.random() < 0.5 ? '75f0fa/2f7ea3' : 'ffe666/d98d1e',
              size: 0.45,
              life: 0.34,
              glow: 0.8,
            });
          }
        }
      }

      const tv = turboVisuals.get(c);
      if (tv) {
        const active = c.highlighterTimer > 0;
        tv.wrap.visible = active;
        if (active) {
          tv.wrap.position.copy(c.pos);
          tv.wrap.rotation.set(c.roadPitch, c.yaw, c.roadRoll, 'YXZ');
          for (let k = 0; k < tv.cones.length; k++) {
            const flick = 0.85 + 0.38 * sin(t * 52 + k * 2.1);
            tv.cones[k].scale.set(0.92 + 0.16 * flick, 0.92 + 0.16 * flick, 0.85 + 0.52 * flick);
          }
          const hs = 0.96 + 0.12 * sin(t * 24);
          tv.halo.scale.set(hs, hs, 1);

          c.turboRingTimer = (c.turboRingTimer || 0) - dt;
          if (c.turboRingTimer <= 0) {
            c.turboRingTimer = 0.15;
            const bfx = sin(c.yaw), bfz = cos(c.yaw);
            vfx.spawnShockwave({
              pos: c.pos.clone().add(v(-bfx * 2.2, 1.25, -bfz * 2.2)),
              col: 'fff44f/f0981f',
              startR: 1.5,
              endR: 4.4,
              duration: 0.3,
              rotX: 0,
              rotY: c.yaw,
              glow: 0.85,
              opacity: 0.78,
              vel: v(-bfx * 16, 0, -bfz * 16),
            });
          }
          if (Math.random() < 0.72) {
            const bfx = sin(c.yaw), bfz = cos(c.yaw);
            vfx.spawnSpark({
              pos: c.pos.clone().add(v(-bfx * 3.4 + (Math.random() - 0.5) * 1.6, 0.65 + Math.random() * 0.7, -bfz * 3.4 + (Math.random() - 0.5) * 1.6)),
              vel: v(-bfx * 18 + (Math.random() - 0.5) * 6, 1.5 + Math.random() * 3.5, -bfz * 18 + (Math.random() - 0.5) * 6),
              col: Math.random() < 0.65 ? 'fff455/eba31c' : 'ff7e33/c93a18',
              size: 0.68 + Math.random() * 0.4,
              life: 0.32,
              glow: 0.88,
            });
          }
        }
      }

      const dv = dizzyVisuals.get(c);
      if (dv) {
        const stunned = c.spinOutTimer > 0;
        dv.visible = stunned;
        if (stunned) {
          dv.position.set(c.pos.x, c.pos.y + 3.15 + sin(t * 14) * 0.14, c.pos.z);
          dv.rotation.y = t * 7.5;
        }
      }

      // Shield or Highlighter Turbo blasts right through civilian traffic cars!
      if ((c.shieldTimer > 0 || c.highlighterTimer > 0) && Math.abs(c.vf) > 15) {
        for (const tc of trafficCars) {
          if (tc.wreckTimer > 0.2) continue;
          const dx = tc.pos.x - c.pos.x;
          const dz = tc.pos.z - c.pos.z;
          if (dx * dx + dz * dz < 4.5 * 4.5) {
            const d = Math.hypot(dx, dz) || 1;
            wreckTrafficCar(tc, (dx / d) * 52 + sin(c.yaw) * 30, (dz / d) * 52 + cos(c.yaw) * 30, 13.5);
            if (c.shieldTimer > 0) vfx.burstShieldBlock(tc.pos);
            else vfx.burstPencilImpact(tc.pos);
            spawnBurst(tc.pos, 10, true);
            if (c.isPlayer) {
              audio.playWeapon('hit');
              onCombatEvent({ type: 'wreck', pos: tc.pos, label: 'WRECKED!', color: '#df533c', hitStop: 0.038 });
              onWreck(tc.pos);
            }
          }
        }
      }

      // Smart AI item firing: aims Pencil Darts before shooting, drops Erasers when pursued!
      if (!c.isPlayer && c.heldItem && c.rouletteTimer <= 0) {
        c.aiItemDelay = (c.aiItemDelay ?? 1.4) - dt;
        if (c.aiItemDelay <= 0) {
          const item = c.heldItem;
          let shouldFire = false;
          let fireBack = false;
          const cfx = sin(c.yaw), cfz = cos(c.yaw);

          if (item === 'pencil') {
            for (const other of racers) {
              if (other === c) continue;
              const dx = other.pos.x - c.pos.x;
              const dz = other.pos.z - c.pos.z;
              const dist = Math.hypot(dx, dz);
              if (dist > 6 && dist < 90) {
                const dot = (dx * cfx + dz * cfz) / dist;
                if (dot > 0.96) { shouldFire = true; fireBack = false; break; }
                if (dot < -0.95 && dist < 40) { shouldFire = true; fireBack = true; break; }
              }
            }
          } else if (item === 'eraser') {
            for (const other of racers) {
              if (other === c) continue;
              const dx = other.pos.x - c.pos.x;
              const dz = other.pos.z - c.pos.z;
              const dist = Math.hypot(dx, dz);
              if (dist > 6 && dist < 45 && (dx * cfx + dz * cfz) / dist < -0.5) {
                shouldFire = true;
                break;
              }
            }
          } else {
            shouldFire = true;
          }

          if (shouldFire) {
            useItem(c, racers, trafficCars, showBanner, fireBack);
            c.aiItemDelay = 1.6 + Math.random() * 1.8;
          } else {
            c.aiItemDelay = 0.25;
          }
        }
      }
    }

    // 3. Step Projectiles (with hintIdx lookups, CORRIDOR_LIMIT bounce & real Building OBB collisions!)
    let incomingWarning = false;
    let lockedTarget = null;
    let lockedActive = false;
    const corridorWall = CORRIDOR_LIMIT - 0.5;

    for (let i = projectiles.length - 1; i >= 0; i--) {
      const pr = projectiles[i];
      pr.life -= dt;
      let remove = pr.life <= 0;

      if (pr.kind === 'pencil') {
        pr.pos.x += pr.vx * dt;
        pr.pos.z += pr.vz * dt;
        const q = track.sampleClosest(pr.pos, pr.trackIdx);
        pr.trackIdx = q.index;
        pr.pos.y = (q.isBridge ? q.roadY : track.groundHeightAt(pr.pos.x, pr.pos.z, pr.trackIdx)) + 1.25;
        const moveYaw = Math.atan2(pr.vx, pr.vz);
        pr.mesh.position.copy(pr.pos);
        pr.mesh.rotation.y = moveYaw;
        pr.mesh.rotation.z += dt * 16;
        pr.fxMesh.position.copy(pr.pos);
        pr.fxMesh.rotation.y = moveYaw;
        pr.spinRing.rotation.z -= dt * 14;
        const pulse = 0.92 + 0.16 * sin(t * 36);
        pr.fxMesh.scale.set(pulse, pulse, 1.0 + 0.14 * sin(t * 42));

        pr.trailTimer -= dt;
        if (pr.trailTimer <= 0) {
          pr.trailTimer = 0.024;
          const spd = Math.hypot(pr.vx, pr.vz) || 1;
          const tailPos = pr.pos.clone().add(v(-(pr.vx / spd) * 2.2, 0, -(pr.vz / spd) * 2.2));
          vfx.spawnSpark({
            pos: tailPos,
            vel: v((Math.random() - 0.5) * 5, 1.2 + Math.random() * 2.5, (Math.random() - 0.5) * 5),
            col: Math.random() < 0.6 ? 'fff066/e88a25' : 'ff6242/b82020',
            size: 0.72 + Math.random() * 0.35,
            life: 0.28,
            glow: 0.84,
          });
        }

        // Real Building OBB collision for Pencil Dart (bounces cleanly once, explodes on 2nd!)
        const bHit = testProjectileVsBuildings(pr.pos, colliders, 0.9);
        if (bHit) {
          if (pr.bounces > 0) {
            pr.bounces--;
            const vn = pr.vx * bHit.wnx + pr.vz * bHit.wnz;
            if (vn < 0) {
              pr.vx -= 2 * vn * bHit.wnx;
              pr.vz -= 2 * vn * bHit.wnz;
            }
            pr.pos.x += bHit.wnx * 1.1;
            pr.pos.z += bHit.wnz * 1.1;
            vfx.spawnShockwave({ pos: pr.pos, col: 'ffe65e/e08b26', startR: 0.5, endR: 3.6, duration: 0.28, rotX: pi / 2, glow: 0.8 });
            spawnBurst(pr.pos, 5, true);
          } else {
            vfx.burstPencilImpact(pr.pos);
            remove = true;
          }
        }

        // Corridor / bridge parapet bounce using exact CORRIDOR_LIMIT
        const wallLim = q.isBridge ? track.roadHalfWidth + 0.8 : corridorWall;
        if (!remove && Math.abs(q.lateral) > wallLim) {
          if (pr.bounces > 0) {
            pr.bounces--;
            const sgn = Math.sign(q.lateral);
            const vn = (pr.vx * q.right.x + pr.vz * q.right.z) * sgn;
            if (vn > 0) {
              pr.vx -= 2 * vn * q.right.x * sgn;
              pr.vz -= 2 * vn * q.right.z * sgn;
            }
            vfx.spawnShockwave({ pos: pr.pos, col: 'ffe65e/e08b26', startR: 0.5, endR: 3.6, duration: 0.28, rotX: pi / 2, glow: 0.8 });
            spawnBurst(pr.pos, 5, true);
          } else {
            vfx.burstPencilImpact(pr.pos);
            remove = true;
          }
        }
      } else if (pr.kind === 'plane') {
        let desiredYaw = pr.yaw;
        if (pr.target) {
          const dx = pr.target.pos.x - pr.pos.x;
          const dz = pr.target.pos.z - pr.pos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 82) {
            desiredYaw = Math.atan2(dx, dz);
          } else {
            const q = track.sampleClosest(pr.pos, pr.trackIdx);
            pr.trackIdx = q.index;
            const sAhead = track.samples[(q.index + 12) % track.samples.length];
            desiredYaw = Math.atan2(sAhead.pos.x - pr.pos.x, sAhead.pos.z - pr.pos.z);
          }
          if (pr.target === player && dist < 95) incomingWarning = true;
          if (!lockedTarget && (pr.owner === player || pr.target === player)) {
            lockedTarget = pr.target;
            lockedActive = true;
          }
        }
        const err = wrapAngle(desiredYaw - pr.yaw);
        pr.yaw = wrapAngle(pr.yaw + clamp(err * 6.8, -5.4, 5.4) * dt);
        pr.pos.x += sin(pr.yaw) * pr.speed * dt;
        pr.pos.z += cos(pr.yaw) * pr.speed * dt;
        const q = track.sampleClosest(pr.pos, pr.trackIdx);
        pr.trackIdx = q.index;
        pr.pos.y = q.roadY + 2.15 + sin(t * 10) * 0.26;
        const roll = clamp(-err * 0.72, -0.6, 0.6);
        pr.mesh.position.copy(pr.pos);
        pr.mesh.rotation.set(0, pr.yaw, roll, 'YXZ');
        pr.fxMesh.position.copy(pr.pos);
        pr.fxMesh.rotation.set(0, pr.yaw, roll, 'YXZ');
        pr.halo.rotation.z = t * 8;

        // Building OBB collision for Paper Airplane!
        if (testProjectileVsBuildings(pr.pos, colliders, 1.0)) {
          vfx.burstPlaneImpact(pr.pos);
          remove = true;
        }

        pr.trailTimer -= dt;
        if (pr.trailTimer <= 0) {
          pr.trailTimer = 0.03;
          const rx = -cos(pr.yaw), rz = sin(pr.yaw);
          const bfx = sin(pr.yaw), bfz = cos(pr.yaw);
          for (const side of [-1, 1]) {
            const wp = pr.pos.clone().add(v(rx * side * 1.85 - bfx * 1.4, -0.05, rz * side * 1.85 - bfz * 1.4));
            vfx.spawnSpark({
              pos: wp,
              vel: v((Math.random() - 0.5) * 2.5, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 2.5),
              col: side > 0 ? '6ef5e0/22878a' : 'fff5df/cfc2a8',
              size: 0.58,
              life: 0.34,
              glow: 0.76,
            });
          }
        }
      }

      // Smash destructible props along projectile path!
      if (!remove && city?.props) {
        for (const prop of city.props) {
          if (prop.smashed) continue;
          const dx = prop.pos.x - pr.pos.x;
          const dz = prop.pos.z - pr.pos.z;
          if (dx * dx + dz * dz < (prop.radius + 1.2) * (prop.radius + 1.2)) {
            city.smashProp(prop, pr.vx || sin(pr.yaw) * 45, pr.vz || cos(pr.yaw) * 45);
            vfx.spawnShards(prop.pos, prop.colorTags, 8, 16, 1.0);
          }
        }
      }

      // Check hits against racers
      if (!remove) {
        for (const c of racers) {
          if (c === pr.owner && pr.life > (pr.kind === 'pencil' ? 3.2 : 5.0)) continue;
          const dx = c.pos.x - pr.pos.x;
          const dz = c.pos.z - pr.pos.z;
          if (dx * dx + dz * dz < 3.6 * 3.6) {
            hitRacer(c, pr.owner, pr.kind === 'plane' ? 'PAPER PLANE' : 'PENCIL DART', pr.kind, showBanner);
            remove = true;
            break;
          }
        }
      }

      // Check hits against civilian traffic cars
      if (!remove && trafficCars.length > 0) {
        for (const tc of trafficCars) {
          const dx = tc.pos.x - pr.pos.x;
          const dz = tc.pos.z - pr.pos.z;
          if (dx * dx + dz * dz < 3.8 * 3.8) {
            const ivx = pr.kind === 'pencil' ? pr.vx * 0.45 : sin(pr.yaw) * 54;
            const ivz = pr.kind === 'pencil' ? pr.vz * 0.45 : cos(pr.yaw) * 54;
            wreckTrafficCar(tc, ivx, ivz, 14.0);
            if (pr.kind === 'plane') vfx.burstPlaneImpact(tc.pos);
            else vfx.burstPencilImpact(tc.pos);
            spawnBurst(tc.pos, 12, true);
            if (pr.owner && pr.owner.isPlayer) {
              audio.playWeapon('hit');
              onCombatEvent({ type: 'wreck', pos: tc.pos, label: pr.kind === 'plane' ? 'POW!' : 'BONK!', color: '#df533c', hitStop: 0.04 });
              onWreck(tc.pos);
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        root.remove(pr.mesh);
        pickupRoot.remove(pr.fxMesh);
        projectiles.splice(i, 1);
      }
    }

    // Pre-fire Lock-On Preview whenever the player is holding a Paper Airplane!
    if (!lockedTarget && player && player.heldItem === 'plane' && player.rouletteTimer <= 0) {
      lockedTarget = findHomingTarget(player, racers, trafficCars);
      lockedActive = false;
    }

    // Update 3D Holographic Target-Lock Beacon hovering over locked target!
    if (lockedTarget) {
      targetLockGroup.visible = true;
      targetLockGroup.position.set(lockedTarget.pos.x, lockedTarget.pos.y + 3.2, lockedTarget.pos.z);
      const sPulse = 1.0 + 0.14 * sin(t * (lockedActive ? 16 : 9));
      lockRingOuter.rotation.z = t * (lockedActive ? 5.2 : 2.6);
      lockRingOuter.scale.setScalar(sPulse);
      lockRingInner.rotation.z = -t * (lockedActive ? 6.8 : 3.4);
      lockDiamond.rotation.y = t * 5.2;
      lockDiamond.position.y = 1.65 + sin(t * 10) * 0.3;
    } else {
      targetLockGroup.visible = false;
    }

    // 4. Step Dropped & Forward-Lobbed Pink Eraser Traps
    for (let i = traps.length - 1; i >= 0; i--) {
      const tr = traps[i];
      tr.life -= dt;
      tr.armDelay = Math.max(0, tr.armDelay - dt);
      let remove = tr.life <= 0;

      // Forward-lobbed Eraser arc physics!
      if (tr.lobbed) {
        tr.pos.x += tr.vx * dt;
        tr.pos.z += tr.vz * dt;
        tr.vy -= 30 * dt;
        tr.pos.y += tr.vy * dt;
        const gY = track.groundHeightAt(tr.pos.x, tr.pos.z);
        if (tr.pos.y <= gY + 0.06) {
          tr.pos.y = gY + 0.06;
          tr.vx = tr.vz = tr.vy = 0;
          tr.lobbed = false;
          vfx.burstEraserDrop(tr.pos);
        }
        tr.mesh.position.copy(tr.pos);
        tr.fxMesh.position.copy(tr.pos);
      }

      const bob = 1.0 + 0.08 * sin(t * 8 + i);
      tr.mesh.scale.set(1.38 * bob, 1.38 / Math.sqrt(bob), 1.38 * bob);
      tr.outerRing.rotation.z = t * 2.8;
      tr.outerRing.scale.setScalar(0.94 + 0.12 * sin(t * 7 + i));
      tr.innerRing.rotation.z = -t * 3.8;
      tr.innerRing.rotation.y = t * 2.2;

      tr.sparkTimer -= dt;
      if (tr.sparkTimer <= 0) {
        tr.sparkTimer = 0.24;
        const a = Math.random() * tau;
        vfx.spawnSpark({
          pos: tr.pos.clone().add(v(cos(a) * 1.4, 0.35, sin(a) * 1.4)),
          vel: v(0, 2.8 + Math.random() * 1.8, 0),
          col: Math.random() < 0.65 ? 'ff7ea6/c23663' : 'fff5e0/d4c6ab',
          size: 0.45,
          life: 0.42,
          glow: 0.7,
        });
      }

      if (!remove && tr.armDelay <= 0) {
        for (const c of racers) {
          if (c === tr.owner && tr.life > 23.2) continue;
          const dx = c.pos.x - tr.pos.x;
          const dz = c.pos.z - tr.pos.z;
          if (dx * dx + dz * dz < 3.3 * 3.3) {
            hitRacer(c, tr.owner, 'PINK ERASER', 'eraser', showBanner);
            remove = true;
            break;
          }
        }
      }
      if (!remove && tr.armDelay <= 0 && trafficCars.length > 0) {
        for (const tc of trafficCars) {
          const dx = tc.pos.x - tr.pos.x;
          const dz = tc.pos.z - tr.pos.z;
          if (dx * dx + dz * dz < 3.5 * 3.5) {
            wreckTrafficCar(tc, -sin(tc.yaw) * 28, -cos(tc.yaw) * 28, 12.0);
            vfx.burstEraserDetonate(tc.pos);
            spawnBurst(tc.pos, 10, true);
            if (tr.owner && tr.owner.isPlayer) {
              audio.playWeapon('hit');
              onCombatEvent({ type: 'wreck', pos: tc.pos, label: 'ERASED!', color: '#e87a90', hitStop: 0.04 });
              onWreck(tc.pos);
            }
            remove = true;
            break;
          }
        }
      }

      if (remove) {
        root.remove(tr.mesh);
        pickupRoot.remove(tr.fxMesh);
        traps.splice(i, 1);
      }
    }

    return { incomingWarning, lockedTarget, lockedActive };
  }

  function resetAll() {
    for (const pr of projectiles) {
      root.remove(pr.mesh);
      pickupRoot.remove(pr.fxMesh);
    }
    projectiles.length = 0;
    for (const tr of traps) {
      root.remove(tr.mesh);
      pickupRoot.remove(tr.fxMesh);
    }
    traps.length = 0;
    targetLockGroup.visible = false;
    for (const sv of shieldVisuals.values()) {
      sv.clips.visible = false;
      sv.domeWrap.visible = false;
    }
    for (const tv of turboVisuals.values()) tv.wrap.visible = false;
    for (const dv of dizzyVisuals.values()) dv.visible = false;
    for (const pk of pickups) {
      pk.active = true;
      pk.node.visible = true;
      pk.respawnTimer = 0;
    }
  }

  function dispose() {
    resetAll();
    ink.scene.remove(root);
    ink.overlayScene.remove(pickupRoot);
  }

  return { useItem, step, resetAll, dispose, pickups, traps };
}
