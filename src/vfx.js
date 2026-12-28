// Pooled 3D Hand-Colored Crayon & Translucent Marker VFX System for Crayon Rally
// Delivers punchy comic starburst explosions, expanding shockwave rings, muzzle flashes,
// glowing comet/slipstream trails, and tumbling ink-outlined crayon shards at locked 60 FPS!
import { T, pi, tau, sin, cos, v, clamp } from './math.js';

function makeSpikyStarGeo(innerR = 0.56, outerR = 1.65) {
  const geo = new T.IcosahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  const p = v();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    // Quantized angular hash so shared vertices stay seamless while alternating spikes pop dramatically!
    const key =
      Math.round(p.x * 10) * 73 +
      Math.round(p.y * 10) * 151 +
      Math.round(p.z * 10) * 283;
    const isSpike = Math.abs(key) % 3 === 0;
    const r = isSpike ? outerR : innerR;
    pos.setXYZ(i, p.x * r, p.y * r, p.z * r);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createVfxSystem(ink) {
  const overlayRoot = ink.group(ink.overlayScene);
  const solidRoot = ink.group(ink.scene);

  // ---- 1. Expanding Translucent Shockwave Rings (28 pooled) ----
  const rings = [];
  const baseTorus = new T.TorusGeometry(1.0, 0.14, 7, 26);
  for (let i = 0; i < 28; i++) {
    const mat = ink.createTranslucentMat({ opacity: 0.0, glow: 0.45, col: 'fae068/e08b26' });
    const mesh = ink.paint(baseTorus.clone(), 'fae068/e08b26', overlayRoot, 0.9, ink.kind.enamel, null, mat);
    mesh.visible = false;
    rings.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.4,
      startR: 0.8,
      endR: 5.0,
      baseOpacity: 0.88,
      vel: v(),
      spinZ: 0,
    });
  }
  let ringCursor = 0;

  function spawnShockwave({
    pos,
    col = 'fae068/e08b26',
    startR = 0.7,
    endR = 5.4,
    duration = 0.42,
    rotX = pi / 2,
    rotY = 0,
    rotZ = 0,
    glow = 0.55,
    opacity = 0.88,
    vel = null,
    spinZ = 0,
  }) {
    const r = rings[ringCursor];
    ringCursor = (ringCursor + 1) % rings.length;
    r.life = r.maxLife = duration;
    r.startR = startR;
    r.endR = endR;
    r.baseOpacity = opacity;
    r.spinZ = spinZ;
    r.vel.set(vel ? vel.x : 0, vel ? vel.y : 0, vel ? vel.z : 0);
    r.mat.setColors(col);
    r.mat.uniforms.uGlow.value = glow;
    r.mat.uniforms.uOpacity.value = opacity;
    r.mesh.position.copy(pos);
    r.mesh.rotation.set(rotX, rotY, rotZ, 'YXZ');
    r.mesh.scale.setScalar(startR);
    r.mesh.visible = true;
  }

  // ---- 2. Spiky 3D Comic Starburst Explosion Cores (12 pooled) ----
  const bursts = [];
  const baseStar = makeSpikyStarGeo(0.54, 1.68);
  for (let i = 0; i < 12; i++) {
    const mat = ink.createTranslucentMat({ opacity: 0.0, glow: 0.7, col: 'fff066/df533c' });
    const mesh = ink.paint(baseStar.clone(), 'fff066/df533c', overlayRoot, 1.0, ink.kind.enamel, null, mat);
    mesh.visible = false;
    bursts.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.36,
      startS: 0.6,
      endS: 3.8,
      baseOpacity: 0.92,
      spinY: 4.5,
    });
  }
  let burstCursor = 0;

  function spawnFlashCore({
    pos,
    col = 'fff066/df533c',
    startS = 0.5,
    endS = 3.8,
    duration = 0.36,
    glow = 0.72,
    opacity = 0.92,
  }) {
    const b = bursts[burstCursor];
    burstCursor = (burstCursor + 1) % bursts.length;
    b.life = b.maxLife = duration;
    b.startS = startS;
    b.endS = endS;
    b.baseOpacity = opacity;
    b.spinY = (Math.random() < 0.5 ? 1 : -1) * 6.5;
    b.mat.setColors(col);
    b.mat.uniforms.uGlow.value = glow;
    b.mat.uniforms.uOpacity.value = opacity;
    b.mesh.position.copy(pos);
    b.mesh.rotation.set(Math.random() * tau, Math.random() * tau, Math.random() * tau);
    b.mesh.scale.setScalar(startS);
    b.mesh.visible = true;
  }

  // ---- 3. Translucent Glowing Trail & Impact Sparks (96 pooled) ----
  const sparks = [];
  const sparkGeo = new T.OctahedronGeometry(0.45, 0);
  for (let i = 0; i < 96; i++) {
    const mat = ink.createTranslucentMat({ opacity: 0.0, glow: 0.55, col: 'fae068/e08b26' });
    const mesh = ink.paint(sparkGeo.clone(), 'fae068/e08b26', overlayRoot, 0.75, ink.kind.enamel, null, mat);
    mesh.visible = false;
    sparks.push({
      mesh,
      mat,
      life: 0,
      maxLife: 0.4,
      vel: v(),
      gravity: 0,
      baseSize: 1.0,
      stretchZ: 1.0,
      baseOpacity: 0.85,
      spin: 5,
      floorY: -999,
    });
  }
  let sparkCursor = 0;

  function spawnSpark({
    pos,
    vel = v(),
    col = 'fae068/e08b26',
    size = 0.9,
    life = 0.38,
    gravity = 0,
    glow = 0.58,
    opacity = 0.86,
    stretchZ = 1.0,
    floorY = -999,
  }) {
    const s = sparks[sparkCursor];
    sparkCursor = (sparkCursor + 1) % sparks.length;
    s.life = s.maxLife = life;
    s.vel.copy(vel);
    s.gravity = gravity;
    s.baseSize = size;
    s.stretchZ = stretchZ;
    s.baseOpacity = opacity;
    s.floorY = floorY;
    s.spin = (Math.random() - 0.5) * 11;
    s.mat.setColors(col);
    s.mat.uniforms.uGlow.value = glow;
    s.mat.uniforms.uOpacity.value = opacity;
    s.mesh.position.copy(pos);
    s.mesh.rotation.set(Math.random() * tau, Math.random() * tau, Math.random() * tau);
    s.mesh.scale.set(size, size, size * stretchZ);
    s.mesh.visible = true;
  }

  // ---- 4. Chunky Ink-Outlined Crayon Debris / Confetti / Eraser Crumbs (60 pooled in G-buffer!) ----
  const SHARD_PALETTES = {
    gold: 'fae068/d4881e',
    crimson: 'df533c/9c222e',
    cyan: '52ccb8/22757d',
    pink: 'f07e9a/b53e5f',
    chalk: 'faf3e1/cfc2a8',
    periwinkle: '7e8ce0/424b94',
  };
  const paletteKeys = Object.keys(SHARD_PALETTES);
  const shards = [];
  const shardGeo = new T.TetrahedronGeometry(0.42, 0);
  for (let i = 0; i < 60; i++) {
    const tag = paletteKeys[i % paletteKeys.length];
    const mesh = ink.paint(shardGeo.clone(), SHARD_PALETTES[tag], solidRoot, 0.95, ink.kind.wax);
    mesh.visible = false;
    shards.push({
      tag,
      mesh,
      life: 0,
      maxLife: 0.75,
      vel: v(),
      rotVel: v(),
      baseScale: 1.0,
      floorY: 0,
    });
  }

  function spawnShards(pos, tags, count = 10, speed = 18, scale = 1.0) {
    let spawned = 0;
    for (let i = 0; i < shards.length && spawned < count; i++) {
      const sh = shards[i];
      if (!tags.includes(sh.tag)) continue;
      if (sh.life > 0.18) continue;
      const a = Math.random() * tau;
      const spd = speed * (0.45 + Math.random() * 0.75);
      sh.life = sh.maxLife = 0.55 + Math.random() * 0.45;
      sh.baseScale = scale * (0.65 + Math.random() * 0.75);
      sh.floorY = pos.y - 0.85;
      sh.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.8,
        pos.y + Math.random() * 0.7,
        pos.z + (Math.random() - 0.5) * 0.8
      );
      sh.vel.set(cos(a) * spd, 6.5 + Math.random() * 10.5, sin(a) * spd);
      sh.rotVel.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      sh.mesh.scale.setScalar(sh.baseScale);
      sh.mesh.visible = true;
      spawned++;
    }
  }

  // ---- 5. High-Level Signature VFX Presets for All 5 Power-Ups & Impacts! ----

  function burstPencilMuzzle(pos, yaw) {
    const fx = sin(yaw), fz = cos(yaw);
    spawnShockwave({
      pos,
      col: 'ffe359/df533c',
      startR: 0.45,
      endR: 2.9,
      duration: 0.28,
      rotX: 0,
      rotY: yaw,
      glow: 0.78,
      opacity: 0.92,
      vel: v(fx * 18, 0, fz * 18),
    });
    for (let i = 0; i < 10; i++) {
      const spread = (Math.random() - 0.5) * 14;
      const up = (Math.random() - 0.3) * 8;
      spawnSpark({
        pos,
        vel: v(fx * (22 + Math.random() * 18) + spread, up, fz * (22 + Math.random() * 18) + spread),
        col: i % 2 === 0 ? 'fff066/e88a25' : 'ff6448/b52424',
        size: 0.65 + Math.random() * 0.45,
        life: 0.28 + Math.random() * 0.16,
        glow: 0.78,
      });
    }
  }

  function burstPencilImpact(pos) {
    const p = pos.clone().add(v(0, 1.0, 0));
    spawnFlashCore({ pos: p, col: 'fff066/df533c', startS: 0.7, endS: 4.3, duration: 0.36, glow: 0.85, opacity: 0.94 });
    spawnShockwave({ pos: p, col: 'ff6242/b82020', startR: 0.9, endR: 7.4, duration: 0.44, rotX: pi / 2, glow: 0.72, opacity: 0.92 });
    spawnShockwave({ pos: p, col: 'ffe866/e08b26', startR: 0.7, endR: 5.8, duration: 0.36, rotX: 0.9, rotY: Math.random() * tau, glow: 0.78, opacity: 0.86 });
    spawnShards(p, ['gold', 'crimson'], 14, 21, 1.15);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * tau + Math.random() * 0.3;
      const spd = 11 + Math.random() * 14;
      spawnSpark({
        pos: p,
        vel: v(cos(a) * spd, 4 + Math.random() * 9, sin(a) * spd),
        col: i % 2 === 0 ? 'fff066/e88a25' : 'ff6242/b82020',
        size: 0.8 + Math.random() * 0.5,
        life: 0.42 + Math.random() * 0.24,
        gravity: 22,
        glow: 0.8,
      });
    }
  }

  function burstPlaneLaunch(pos, yaw) {
    const fx = sin(yaw), fz = cos(yaw);
    spawnShockwave({
      pos,
      col: '6ef0dc/248a8a',
      startR: 0.55,
      endR: 3.4,
      duration: 0.32,
      rotX: 0,
      rotY: yaw,
      glow: 0.75,
      opacity: 0.9,
      vel: v(fx * 14, 1.5, fz * 14),
    });
    for (let i = 0; i < 10; i++) {
      spawnSpark({
        pos,
        vel: v(fx * 15 + (Math.random() - 0.5) * 14, 2 + Math.random() * 6, fz * 15 + (Math.random() - 0.5) * 14),
        col: i % 2 === 0 ? '70f2de/248c8a' : 'faf4e6/c7baa0',
        size: 0.7 + Math.random() * 0.4,
        life: 0.36 + Math.random() * 0.2,
        glow: 0.72,
      });
    }
  }

  function burstPlaneImpact(pos) {
    const p = pos.clone().add(v(0, 1.2, 0));
    spawnFlashCore({ pos: p, col: '70f5e2/22878a', startS: 0.8, endS: 4.6, duration: 0.4, glow: 0.85, opacity: 0.94 });
    spawnShockwave({ pos: p, col: '52dfd0/1f7a80', startR: 1.0, endR: 8.2, duration: 0.48, rotX: pi / 2, glow: 0.75, opacity: 0.92 });
    spawnShockwave({ pos: p, col: 'fff5df/cfc2a8', startR: 0.7, endR: 6.2, duration: 0.38, rotX: 0.75, rotY: Math.random() * tau, glow: 0.7, opacity: 0.85 });
    spawnShards(p, ['cyan', 'chalk', 'crimson'], 16, 22, 1.2);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * tau;
      const spd = 12 + Math.random() * 14;
      spawnSpark({
        pos: p,
        vel: v(cos(a) * spd, 5 + Math.random() * 10, sin(a) * spd),
        col: i % 2 === 0 ? '70f5e2/248a8a' : 'fff5df/d4c6ab',
        size: 0.85 + Math.random() * 0.45,
        life: 0.48 + Math.random() * 0.25,
        gravity: 18,
        glow: 0.78,
      });
    }
  }

  function burstEraserDrop(pos) {
    const p = pos.clone().add(v(0, 0.28, 0));
    spawnShockwave({ pos: p, col: 'ff7ea6/c23663', startR: 0.6, endR: 3.6, duration: 0.35, rotX: pi / 2, glow: 0.65, opacity: 0.88 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * tau;
      spawnSpark({
        pos: p,
        vel: v(cos(a) * 6, 3 + Math.random() * 4, sin(a) * 6),
        col: i % 2 === 0 ? 'ff87ac/c43b66' : 'fff6e8/d6c8b0',
        size: 0.65,
        life: 0.34,
        gravity: 14,
        glow: 0.6,
      });
    }
  }

  function burstEraserDetonate(pos) {
    const p = pos.clone().add(v(0, 0.9, 0));
    spawnFlashCore({ pos: p, col: 'ff8cb0/c93a67', startS: 0.85, endS: 4.8, duration: 0.42, glow: 0.8, opacity: 0.92 });
    spawnShockwave({ pos: p, col: 'ff729e/ba2e5a', startR: 1.0, endR: 8.6, duration: 0.5, rotX: pi / 2, glow: 0.75, opacity: 0.92 });
    spawnShockwave({ pos: p.clone().add(v(0, 0.5, 0)), col: 'fff7e8/d4c6ab', startR: 0.7, endR: 6.4, duration: 0.44, rotX: pi / 2, glow: 0.65, opacity: 0.85 });
    spawnShards(p, ['pink', 'chalk'], 18, 20, 1.35);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * tau + Math.random() * 0.2;
      const spd = 9 + Math.random() * 14;
      spawnSpark({
        pos: p,
        vel: v(cos(a) * spd, 6 + Math.random() * 11, sin(a) * spd),
        col: i % 2 === 0 ? 'ff8ab0/c43b66' : 'fff8ec/d9ccb4',
        size: 1.05 + Math.random() * 0.65,
        life: 0.52 + Math.random() * 0.28,
        gravity: 16,
        glow: 0.65,
      });
    }
  }

  function burstTurboActivate(pos, yaw) {
    const p = pos.clone().add(v(0, 1.15, 0));
    spawnShockwave({ pos: p, col: 'fff44f/e89c17', startR: 1.1, endR: 6.2, duration: 0.4, rotX: 0, rotY: yaw, glow: 0.88, opacity: 0.94 });
    spawnShockwave({ pos: pos.clone().add(v(0, 0.35, 0)), col: 'ff9638/d94b1e', startR: 1.3, endR: 6.8, duration: 0.44, rotX: pi / 2, glow: 0.82, opacity: 0.86 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * tau;
      spawnSpark({
        pos: p,
        vel: v(cos(a) * 14 - sin(yaw) * 14, 2 + Math.random() * 6, sin(a) * 14 - cos(yaw) * 14),
        col: i % 2 === 0 ? 'fff65c/ebb01e' : 'ff8833/c93d18',
        size: 0.85 + Math.random() * 0.45,
        life: 0.38 + Math.random() * 0.18,
        glow: 0.88,
      });
    }
  }

  function burstShieldActivate(pos) {
    const p = pos.clone().add(v(0, 1.1, 0));
    spawnShockwave({ pos: p, col: '6ee3f0/346ea8', startR: 1.0, endR: 5.8, duration: 0.46, rotX: pi / 2, glow: 0.78, opacity: 0.9 });
    spawnShockwave({ pos: p, col: '9ca8ff/4b56a8', startR: 0.9, endR: 4.8, duration: 0.42, rotX: 0.4, rotY: 0.6, glow: 0.72, opacity: 0.84 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * tau;
      spawnSpark({
        pos: p.clone().add(v(cos(a) * 2.2, 0, sin(a) * 2.2)),
        vel: v(cos(a) * 6, 5 + Math.random() * 5, sin(a) * 6),
        col: i % 2 === 0 ? '78eaf5/357da8' : 'a3afff/4f5ab0',
        size: 0.75,
        life: 0.45,
        glow: 0.78,
      });
    }
  }

  function burstShieldBlock(pos) {
    const p = pos.clone().add(v(0, 1.2, 0));
    spawnFlashCore({ pos: p, col: '84effa/425ca8', startS: 0.9, endS: 4.6, duration: 0.38, glow: 0.86, opacity: 0.92 });
    spawnShockwave({ pos: p, col: '75e6f5/2e769e', startR: 1.4, endR: 7.8, duration: 0.46, rotX: pi / 2, glow: 0.82, opacity: 0.94 });
    spawnShockwave({ pos: p, col: 'ffe866/d98d1e', startR: 1.0, endR: 5.8, duration: 0.36, rotX: 0.7, rotY: 0.8, glow: 0.8, opacity: 0.86 });
    spawnShards(p, ['periwinkle', 'cyan', 'gold'], 16, 22, 1.2);
  }

  function burstPickupCollect(pos) {
    const p = pos.clone().add(v(0, 0.3, 0));
    spawnShockwave({ pos: p, col: 'ffe666/e08b26', startR: 0.7, endR: 4.5, duration: 0.36, rotX: pi / 2, glow: 0.75, opacity: 0.88 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * tau;
      spawnSpark({
        pos: p,
        vel: v(cos(a) * 8, 4 + Math.random() * 5, sin(a) * 8),
        col: i % 3 === 0 ? 'ffe666/e08b26' : i % 3 === 1 ? '5ce0cc/22757d' : 'ff6d52/b8252c',
        size: 0.72,
        life: 0.36,
        glow: 0.75,
      });
    }
  }

  // ---- 6. Step All Active Pooled VFX ----
  function step(dt) {
    for (const r of rings) {
      if (r.life <= 0) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
        continue;
      }
      const f = 1 - r.life / r.maxLife;
      const ease = 1 - (1 - f) * (1 - f);
      const rad = r.startR + (r.endR - r.startR) * ease;
      r.mesh.scale.setScalar(rad);
      r.mesh.position.addScaledVector(r.vel, dt);
      if (r.spinZ) r.mesh.rotation.z += r.spinZ * dt;
      r.mat.uniforms.uOpacity.value = r.baseOpacity * (1 - f) * (1 - f * 0.35);
    }

    for (const b of bursts) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) {
        b.mesh.visible = false;
        continue;
      }
      const f = 1 - b.life / b.maxLife;
      const ease = 1 - (1 - f) * (1 - f) * (1 - f);
      b.mesh.scale.setScalar(b.startS + (b.endS - b.startS) * ease);
      b.mesh.rotation.y += b.spinY * dt;
      b.mesh.rotation.x += b.spinY * 0.6 * dt;
      b.mat.uniforms.uOpacity.value = b.baseOpacity * clamp(1 - f * 1.05, 0, 1);
    }

    for (const s of sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      const f = 1 - s.life / s.maxLife;
      s.vel.y -= s.gravity * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < s.floorY) {
        s.mesh.position.y = s.floorY;
        s.vel.y = Math.abs(s.vel.y) * 0.45;
      }
      s.vel.multiplyScalar(1 - Math.min(0.9, dt * 1.8));
      const sc = s.baseSize * (f < 0.2 ? 0.6 + f * 2.5 : Math.max(0.05, 1.1 * (1 - (f - 0.2) / 0.8)));
      s.mesh.scale.set(sc, sc, sc * s.stretchZ);
      s.mesh.rotation.y += s.spin * dt;
      s.mesh.rotation.x += s.spin * 0.7 * dt;
      s.mat.uniforms.uOpacity.value = s.baseOpacity * (1 - f);
    }

    for (const sh of shards) {
      if (sh.life <= 0) continue;
      sh.life -= dt;
      if (sh.life <= 0) {
        sh.mesh.visible = false;
        continue;
      }
      const f = 1 - sh.life / sh.maxLife;
      sh.vel.y -= 32 * dt;
      sh.mesh.position.addScaledVector(sh.vel, dt);
      if (sh.mesh.position.y < sh.floorY) {
        sh.mesh.position.y = sh.floorY;
        sh.vel.y = Math.abs(sh.vel.y) * 0.42;
        sh.vel.x *= 0.78;
        sh.vel.z *= 0.78;
      }
      sh.mesh.rotation.x += sh.rotVel.x * dt;
      sh.mesh.rotation.y += sh.rotVel.y * dt;
      sh.mesh.rotation.z += sh.rotVel.z * dt;
      const sc = sh.baseScale * (f > 0.65 ? clamp((1 - f) / 0.35, 0.05, 1) : 1);
      sh.mesh.scale.setScalar(sc);
    }
  }

  function resetAll() {
    for (const r of rings) { r.life = 0; r.mesh.visible = false; }
    for (const b of bursts) { b.life = 0; b.mesh.visible = false; }
    for (const s of sparks) { s.life = 0; s.mesh.visible = false; }
    for (const sh of shards) { sh.life = 0; sh.mesh.visible = false; }
  }

  return {
    spawnShockwave,
    spawnFlashCore,
    spawnSpark,
    spawnShards,
    burstPencilMuzzle,
    burstPencilImpact,
    burstPlaneLaunch,
    burstPlaneImpact,
    burstEraserDrop,
    burstEraserDetonate,
    burstTurboActivate,
    burstShieldActivate,
    burstShieldBlock,
    burstPickupCollect,
    step,
    resetAll,
  };
}
