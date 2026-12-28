// Dynamic Self-Fading Crayon Road Ribbons (Skid Marks & Highlighter Streaks) + Dust Puff Pool
import { T, v, clamp } from './math.js';

export function createRibbonPool(ink, maxQuads, colorPair, width = 0.27, maxAge = 7.0, matKind = ink.kind.wax) {
  const positions = new Float32Array(maxQuads * 6 * 3);
  const normals = new Float32Array(maxQuads * 6 * 3);
  const uvs = new Float32Array(maxQuads * 6 * 2);
  for (let i = 0; i < maxQuads * 6; i++) normals[i * 3 + 1] = 1;

  const geo = new T.BufferGeometry();
  const posAttr = new T.BufferAttribute(positions, 3);
  posAttr.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.BufferAttribute(uvs, 2));
  const mesh = ink.paint(geo, colorPair, ink.scene, 0.0, matKind);
  mesh.frustumCulled = false;

  const slots = Array.from({ length: maxQuads }, () => ({
    active: false,
    born: 0,
    x0: 0, y0: 0, z0: 0,
    x1: 0, y1: 0, z1: 0,
    nx: 0, nz: 0,
  }));

  let cursor = 0;
  let dirty = false;
  const prevPts = Array.from({ length: 6 }, () => [null, null]);

  function writeQuad(idx, s, scaleW) {
    const base = idx * 18;
    if (scaleW <= 0.01) {
      for (let k = 0; k < 18; k++) positions[base + k] = 0;
      return;
    }
    const nx = s.nx * scaleW;
    const nz = s.nz * scaleW;
    const aX = s.x0 - nx, aZ = s.z0 - nz;
    const bX = s.x0 + nx, bZ = s.z0 + nz;
    const cX = s.x1 - nx, cZ = s.z1 - nz;
    const dX = s.x1 + nx, dZ = s.z1 + nz;
    positions[base + 0] = aX; positions[base + 1] = s.y0; positions[base + 2] = aZ;
    positions[base + 3] = bX; positions[base + 4] = s.y0; positions[base + 5] = bZ;
    positions[base + 6] = cX; positions[base + 7] = s.y1; positions[base + 8] = cZ;
    positions[base + 9] = bX; positions[base + 10] = s.y0; positions[base + 11] = bZ;
    positions[base + 12] = dX; positions[base + 13] = s.y1; positions[base + 14] = dZ;
    positions[base + 15] = cX; positions[base + 16] = s.y1; positions[base + 17] = cZ;
  }

  return {
    push(p0, p1, nowSec) {
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const len = Math.hypot(dx, dz);
      if (len < 0.14 || len > 5.0) return;
      const idx = cursor;
      cursor = (cursor + 1) % maxQuads;
      const s = slots[idx];
      s.active = true;
      s.born = nowSec;
      s.x0 = p0.x; s.y0 = p0.y + 0.055; s.z0 = p0.z;
      s.x1 = p1.x; s.y1 = p1.y + 0.055; s.z1 = p1.z;
      s.nx = (-dz / len) * width;
      s.nz = (dx / len) * width;
      writeQuad(idx, s, 1.0);
      dirty = true;
    },
    update(nowSec) {
      const fadeDur = 2.0;
      for (let i = 0; i < maxQuads; i++) {
        const s = slots[i];
        if (!s.active) continue;
        const age = nowSec - s.born;
        if (age >= maxAge) {
          s.active = false;
          writeQuad(i, s, 0);
          dirty = true;
        } else if (age > maxAge - fadeDur) {
          const frac = clamp((maxAge - age) / fadeDur, 0, 1);
          writeQuad(i, s, frac);
          dirty = true;
        }
      }
    },
    prevPts,
    flush() {
      if (dirty) {
        posAttr.needsUpdate = true;
        dirty = false;
      }
    },
    clear() {
      positions.fill(0);
      posAttr.needsUpdate = true;
      cursor = 0;
      for (let i = 0; i < maxQuads; i++) slots[i].active = false;
      for (let i = 0; i < 6; i++) {
        prevPts[i][0] = null;
        prevPts[i][1] = null;
      }
    },
  };
}

export function createDustPool(ink) {
  const dustPool = [];
  const dustGroup = ink.group(ink.scene);
  const dustColors = ['f6eedc/cfc1a6', 'ebd49e/bfa063', 'eb8299/b34461', '4db3a3/226b76', 'f5c847/ba7d1d'];
  for (let i = 0; i < 84; i++) {
    const col = dustColors[i % dustColors.length];
    const mesh = ink.oval(dustGroup, col, 0, -50, 0, 0.28, 0.19, 0.28, 0.48, null, ink.kind.wax, 8);
    mesh.visible = false;
    dustPool.push({ mesh, life: 0, maxLife: 0.42, vel: v(), spin: 0 });
  }
  let dustCursor = 0;

  function spawnDust(pos, vx, vz, warm = false) {
    const p = dustPool[dustCursor];
    dustCursor = (dustCursor + 1) % dustPool.length;
    p.life = p.maxLife = warm ? 0.36 : 0.46;
    p.mesh.visible = true;
    p.mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.35,
      pos.y + 0.18,
      pos.z + (Math.random() - 0.5) * 0.35
    );
    p.mesh.scale.setScalar(0.55);
    p.vel.set(vx * 0.12 + (Math.random() - 0.5) * 2.2, 1.1 + Math.random() * 1.4, vz * 0.12 + (Math.random() - 0.5) * 2.2);
    p.spin = (Math.random() - 0.5) * 4.0;
  }

  function spawnBurst(pos, count = 8, colorful = true) {
    for (let i = 0; i < count; i++) {
      spawnDust(pos, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, colorful);
    }
  }

  function update(dt) {
    for (const p of dustPool) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - dt * 2.8);
      const frac = 1 - p.life / p.maxLife;
      const sc = frac < 0.32 ? 0.55 + frac * 1.7 : Math.max(0.02, 1.1 * (1 - (frac - 0.32) / 0.68));
      p.mesh.scale.setScalar(sc);
      p.mesh.rotation.y += p.spin * dt;
    }
  }

  return { spawnDust, spawnBurst, update };
}
