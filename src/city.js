// Artist-Grade Crayon City Builder for Bellview Town
// Upgrades every structure with genuine architectural craftsmanship:
// framed 4-pane mullioned windows with sills/lintels/shutters/flower-boxes,
// recessed paneled doorways with transoms & stone steps, overhanging roof eaves & rafters,
// corner stone quoins, floor belt-courses, brick chimneys with pots, iron balconies with balusters,
// downspouts, signage brackets, classic portico pediments, ribbed copper domes, and Art-Deco setbacks!
// Also exports exact oriented 2D building OBB colliders so cars can freely leave the road and crash into houses!
import { T, pi, tau, sin, cos, v, clamp, makeRng } from './math.js';
import { ROAD_HALF_WIDTH, CURB_WIDTH, SIDEWALK_OUTER, CORRIDOR_LIMIT, isInCanal } from './track.js';

const WALL_PALETTES = [
  'f5ebd5/c9bc9e', // Warm cream stucco
  'f0d6a3/bf9a60', // Sunlit ochre
  'ecc2a8/b88267', // Warm peach
  'd5dfc9/96a888', // Soft sage
  'd3dbe3/95a3b5', // Powder blue
  'eed0cf/ba8e90', // Blush rose
  'e8dfcb/b5aa91', // Warm limestone
  'edd899/bd9b55', // Butter yellow
];

const ROOF_PALETTES = [
  'df563f/9c252c', // Terracotta red
  'c96644/8a3524', // Burnt sienna
  '5d7b8c/354e61', // Slate blue
  '7e6980/4e3b52', // Plum shingle
  'd9973f/9c5c1d', // Marigold clay
  '5d8f7e/335c54', // Patina copper-teal
];

const SHUTTER_PALETTES = [
  '4c8f88/295c5c',
  'c7533f/872726',
  '5d75a6/354670',
  '6f8f54/425c30',
  'a87643/6b4423',
];

const AWNING_PALETTES = [
  ['df533c/9c222e', 'f6eedb/cfc2a8'],
  ['4db3a3/226b76', 'f6eedb/cfc2a8'],
  ['ebb543/b8741e', 'f6eedb/cfc2a8'],
  ['7c86c4/484d87', 'f6eedb/cfc2a8'],
];

const FLOWER_COLS = ['df533c/9c222e', 'f5c847/ba7d1d', 'e88ca5/ad4b6c', 'f6eedb/cfc2a8'];

export function buildCity(ink, track) {
  const rng = makeRng(994513);

  const cityRoot = ink.group(ink.scene);
  const GRID = 8;
  const GRID_MIN = -1150;
  const GRID_SPAN = 2300;
  const chunks = [];
  for (let i = 0; i < GRID * GRID; i++) chunks.push(ink.group(cityRoot));

  function getChunk(x, z) {
    const gx = clamp(Math.floor(((x - GRID_MIN) / GRID_SPAN) * GRID), 0, GRID - 1);
    const gz = clamp(Math.floor(((z - GRID_MIN) / GRID_SPAN) * GRID), 0, GRID - 1);
    return chunks[gz * GRID + gx];
  }

  const placed = [];
  const colliders = []; // Exact OBB colliders for physical off-road car-vs-building crashes!

  function registerCollider(x, z, w, d, yaw) {
    const halfW = w * 0.5;
    const halfD = d * 0.5;
    colliders.push({
      x,
      z,
      halfW,
      halfD,
      cosY: cos(yaw),
      sinY: sin(yaw),
      boundR: Math.hypot(halfW, halfD) + 2.5,
    });
  }

  function overlapsExisting(x, z, r) {
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      const dx = x - p.x;
      const dz = z - p.z;
      const minD = r + p.r;
      if (dx * dx + dz * dz < minD * minD) return true;
    }
    return false;
  }

  function isFootprintClear(cx, cz, w, d, yaw, minRoadDist = SIDEWALK_OUTER + 0.3) {
    const fx = sin(yaw);
    const fz = cos(yaw);
    const rx = cos(yaw);
    const rz = -sin(yaw);
    const hw = w * 0.5;
    const hd = d * 0.5;
    const pts = [
      [0, 0], [-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd],
      [0, -hd], [0, hd], [-hw, 0], [hw, 0],
    ];
    for (const [lx, lz] of pts) {
      const px = cx + rx * lx + fx * lz;
      const pz = cz + rz * lx + fz * lz;
      if (isInCanal(px, pz, 2.8)) return false;
      const q = track.sampleClosest(v(px, 0, pz));
      if (q.absLateral < minRoadDist) return false;
    }
    return true;
  }

  const pick = arr => arr[Math.floor(rng() * arr.length)];

  // =========================================================================
  // REUSABLE ARTIST-GRADE ARCHITECTURAL DETAIL HELPERS
  // =========================================================================

  // Framed 4-pane mullioned window with projecting sill, lintel header, optional shutters & flower box!
  function addWindow(g, x, y, z, w, h, rotY = 0, opts = {}) {
    const wg = ink.group(g, x, y, z);
    if (rotY) wg.rotation.y = rotY;
    const glassCol = opts.warm ? 'eccb72/b58833' : '5d9c9b/2d5f66';
    const frameCol = opts.frameCol || 'f6eedb/c7b89c';
    const sillCol = opts.sillCol || 'dfd6c1/a39782';

    // Outer frame casing
    ink.box(wg, frameCol, 0, 0, 0.04, w + 0.24, h + 0.24, 0.12, 0.72, ink.kind.porcelain);
    // Glass pane
    ink.box(wg, glassCol, 0, 0, 0.09, w, h, 0.08, 0.62, ink.kind.enamel);
    // Crisp cross mullions (4-pane window grid!)
    ink.box(wg, frameCol, 0, 0, 0.14, 0.09, h, 0.06, 0.45, ink.kind.porcelain);
    ink.box(wg, frameCol, 0, 0.06, 0.14, w, 0.09, 0.06, 0.45, ink.kind.porcelain);
    // Projecting carved sill & top lintel cap!
    ink.box(wg, sillCol, 0, -h * 0.5 - 0.12, 0.16, w + 0.44, 0.18, 0.34, 0.75, ink.kind.stone);
    ink.box(wg, sillCol, 0, h * 0.5 + 0.14, 0.13, w + 0.42, 0.2, 0.26, 0.72, ink.kind.stone);

    if (opts.shutter) {
      const sw = w * 0.34;
      ink.box(wg, opts.shutter, -w * 0.5 - sw * 0.5 - 0.14, 0, 0.1, sw, h + 0.08, 0.1, 0.72, ink.kind.wax);
      ink.box(wg, opts.shutter, w * 0.5 + sw * 0.5 + 0.14, 0, 0.1, sw, h + 0.08, 0.1, 0.72, ink.kind.wax);
    }
    if (opts.flowerBox) {
      ink.box(wg, '9c6238/61391c', 0, -h * 0.5 - 0.12, 0.34, w * 0.92, 0.28, 0.32, 0.72, ink.kind.wood);
      const fc = pick(FLOWER_COLS);
      for (let f = -1; f <= 1; f++) {
        ink.oval(wg, '5f9959/336136', f * (w * 0.26), -h * 0.5 + 0.08, 0.36, 0.22, 0.16, 0.2, 0.55, null, ink.kind.wax, 6);
        ink.oval(wg, fc, f * (w * 0.26) + 0.05, -h * 0.5 + 0.18, 0.38, 0.14, 0.12, 0.14, 0.5, null, ink.kind.petal, 6);
      }
    }
  }

  // Detailed recessed entryway door with surround, glass transom light, brass knob, stone steps & sconce lantern!
  function addDoor(g, x, y, z, w, h, rotY = 0, opts = {}) {
    const dg = ink.group(g, x, y, z);
    if (rotY) dg.rotation.y = rotY;
    const doorCol = opts.doorCol || '8f5630/542d16';
    const frameCol = 'e8dfd0/b5aa91';

    // Stone surround frame & stepped threshold stoop
    ink.box(dg, frameCol, 0, h * 0.5, 0.06, w + 0.42, h + 0.3, 0.22, 0.78, ink.kind.stone);
    ink.box(dg, 'd8ceb8/a39782', 0, 0.16, 0.48, w + 0.9, 0.32, 0.9, 0.75, ink.kind.stone);
    // Paneled wood door leaf
    ink.box(dg, doorCol, 0, h * 0.46, 0.14, w, h * 0.86, 0.12, 0.82, ink.kind.wood);
    // Raised inset door panel + warm transom glass window above!
    ink.box(dg, '734222/452310', 0, h * 0.32, 0.21, w * 0.66, h * 0.34, 0.06, 0.55, ink.kind.wood);
    ink.box(dg, 'f0d27a/ba8f34', 0, h * 0.86, 0.16, w * 0.88, h * 0.2, 0.08, 0.65, ink.kind.enamel);
    // Brass doorknob
    ink.oval(dg, 'f5c847/ba7d1d', w * 0.32, h * 0.42, 0.24, 0.08, 0.08, 0.08, 0.5, null, ink.kind.enamel, 6);
    // Wall lantern sconce beside doorway
    if (opts.lantern !== false) {
      ink.box(dg, '3f3740/241e26', w * 0.5 + 0.42, h * 0.78, 0.22, 0.14, 0.14, 0.34, 0.6, ink.kind.ink);
      ink.oval(dg, 'fce178/d99c28', w * 0.5 + 0.42, h * 0.72, 0.34, 0.18, 0.24, 0.18, 0.65, null, ink.kind.enamel, 7);
    }
  }

  // Horizontal stone belt-course molding & corner stone quoins (eliminates blank boxy edges!)
  function addTrimAndQuoins(g, w, h, d, floors, trimCol = 'e5dcc8/b0a48d') {
    // Ground-floor stone wainscot dado & upper cornice crown
    ink.box(g, 'd4cab6/9c917d', 0, 0.75, 0, w + 0.22, 1.5, d + 0.22, 0.68, ink.kind.stone);
    ink.box(g, trimCol, 0, h - 0.18, 0, w + 0.58, 0.42, d + 0.58, 0.82, ink.kind.stone);
    // Floor belt-course bands
    for (let fl = 1; fl < floors; fl++) {
      const fy = (fl / floors) * h;
      ink.box(g, trimCol, 0, fy, 0, w + 0.28, 0.22, d + 0.28, 0.62, ink.kind.stone);
    }
    // Alternating corner stone quoins on all 4 vertical corners!
    const steps = Math.max(3, Math.min(7, Math.floor(h / 1.7)));
    for (let s = 0; s < steps; s++) {
      const qy = 1.6 + s * ((h - 2.4) / steps);
      const wide = s % 2 === 0;
      const qw = wide ? 0.78 : 0.46;
      const qd = wide ? 0.46 : 0.78;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          ink.box(g, trimCol, sx * (w * 0.5 - qw * 0.35), qy, sz * (d * 0.5 - qd * 0.35), qw, 0.62, qd, 0.58, ink.kind.stone);
        }
      }
    }
  }

  // Carved iron-railed balcony with stone corbels & balusters
  function addBalcony(g, x, y, z, w, rotY = 0) {
    const bg = ink.group(g, x, y, z);
    if (rotY) bg.rotation.y = rotY;
    // Floor slab + 2 stone corbel brackets underneath
    ink.box(bg, 'ded5c2/a89d88', 0, 0, 0.55, w, 0.22, 1.18, 0.78, ink.kind.stone);
    ink.box(bg, 'cfc5b0/968b76', -w * 0.36, -0.26, 0.38, 0.26, 0.36, 0.72, 0.65, ink.kind.stone);
    ink.box(bg, 'cfc5b0/968b76', w * 0.36, -0.26, 0.38, 0.26, 0.36, 0.72, 0.65, ink.kind.stone);
    // Iron top handrail + bottom rail + evenly spaced balusters
    ink.box(bg, '3c343d/211c24', 0, 0.88, 1.08, w, 0.1, 0.1, 0.72, ink.kind.ink);
    ink.box(bg, '3c343d/211c24', -w * 0.5 + 0.05, 0.88, 0.55, 0.1, 0.1, 1.08, 0.65, ink.kind.ink);
    ink.box(bg, '3c343d/211c24', w * 0.5 - 0.05, 0.88, 0.55, 0.1, 0.1, 1.08, 0.65, ink.kind.ink);
    const posts = Math.max(4, Math.round(w / 0.68));
    for (let i = 0; i <= posts; i++) {
      const px = -w * 0.48 + (i / posts) * (w * 0.96);
      ink.box(bg, '3c343d/211c24', px, 0.46, 1.08, 0.08, 0.78, 0.08, 0.52, ink.kind.ink);
    }
  }

  // Detailed Brick Chimney with terracotta crown & twin chimney pots!
  function addChimney(g, x, y, z) {
    ink.box(g, 'b86d52/7a3d2b', x, y, z, 1.25, 2.8, 1.25, 0.85, ink.kind.stone);
    ink.box(g, 'd8ceb8/a39782', x, y + 1.48, z, 1.5, 0.28, 1.5, 0.8, ink.kind.stone);
    ink.cyl(g, 'c96644/8a3524', x - 0.28, y + 1.88, z, 0.18, 0.22, 0.58, 7, 0.72, ink.kind.wax);
    ink.cyl(g, 'c96644/8a3524', x + 0.28, y + 1.88, z, 0.18, 0.22, 0.58, 7, 0.72, ink.kind.wax);
  }

  // Hanging wrought-iron sidewalk shop sign bracket!
  function addHangingSign(g, x, y, z, col) {
    ink.box(g, '3f3740/241e26', x, y + 0.55, z + 0.75, 0.1, 0.1, 1.55, 0.7, ink.kind.ink);
    ink.box(g, col, x, y, z + 1.05, 0.16, 0.82, 1.12, 0.85, ink.kind.wax);
    ink.box(g, 'f6eedb/cfc2a8', x, y, z + 1.05, 0.2, 0.48, 0.78, 0.6, ink.kind.porcelain);
  }

  // Roof ridge cap beam + decorative wooden dormer window on a pitched roof!
  function addRoofDormer(g, x, y, z, wallCol, roofCol) {
    const dg = ink.group(g, x, y, z);
    ink.box(dg, wallCol, 0, 0.75, 0, 1.8, 1.55, 1.9, 0.82, ink.kind.porcelain);
    const dr = ink.paint(makePrismRoof(2.2, 1.05, 2.25, false), roofCol, dg, 0.85, ink.kind.wax);
    dr.position.y = 1.52;
    addWindow(dg, 0, 0.78, 0.94, 1.0, 1.02, 0, { warm: true });
  }

  // =========================================================================
  // 11 ARTIST-GRADE ARCHITECTURAL BUILDING GENERATORS
  // =========================================================================

  // 1. STEPPED ART-DECO SKYSCRAPER (Richly detailed pilasters, setbacks, mullions, crown, water tower/spire!)
  function buildSkyscraper(parent, x, y, z, yaw, h = 42, isFg = true) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = rng(14.5, 17.5);
    const d = rng(13.5, 16.0);
    const wall = pick(['e8dfcb/b5aa91', 'd3dbe3/95a3b5', 'f0d6a3/bf9a60', 'eed0cf/ba8e90']);
    const trim = 'd4cab6/998e79';
    const glass = rng() < 0.5 ? '5c9aa0/2e5d66' : '7498b0/426078';

    // Foundation + sculpted stone base podium with fluted pilasters & grand arched marquee
    ink.box(g, trim, 0, -1.6, 0, w + 1.4, 4.2, d + 1.4, 0.75, ink.kind.stone);
    ink.box(g, trim, 0, 3.4, 0, w + 0.9, 6.8, d + 0.9, 0.9, ink.kind.stone);
    ink.box(g, 'e8dfd0/b5aa91', 0, 6.95, 0, w + 1.4, 0.55, d + 1.4, 0.85, ink.kind.stone);

    // Grand Art-Deco canopy marquee + glowing lobby windows + full storefront detailing on ALL podium sides!
    ink.box(g, '3f3740/241e26', 0, 4.1, d * 0.5 + 1.45, 7.2, 0.7, 2.4, 0.9, ink.kind.ink);
    ink.box(g, 'f5c847/ba7d1d', 0, 4.1, d * 0.5 + 2.66, 6.6, 0.34, 0.12, 0.7, ink.kind.enamel);
    ink.box(g, 'f0d27a/ba8f34', 0, 2.0, d * 0.5 + 0.48, 5.8, 3.4, 0.16, 0.82, ink.kind.enamel);
    for (const mx of [-1.8, 0, 1.8]) {
      ink.box(g, '3f3740/241e26', mx, 2.0, d * 0.5 + 0.56, 0.14, 3.4, 0.12, 0.65, ink.kind.ink);
    }
    // Flanking front storefront display windows + crisp upper mezzanine transoms (ZERO blank podium walls!)
    const podAw = pick(AWNING_PALETTES);
    for (const fx of [-w * 0.36, w * 0.36]) {
      addWindow(g, fx, 2.35, d * 0.5 + 0.45, 2.6, 2.4, 0, { warm: true, frameCol: '3f3740/241e26' });
      ink.box(g, podAw[0], fx, 4.0, d * 0.5 + 0.92, 3.0, 0.34, 0.9, 0.78, ink.kind.wax).rotation.x = 0.25;
      addWindow(g, fx, 5.45, d * 0.5 + 0.45, 2.4, 1.35, 0, { frameCol: 'e8dfd0/b5aa91' });
    }
    // Detailed side-street podium storefronts, pilasters, awnings & hanging signs on LEFT and RIGHT sides!
    for (const side of [-1, 1]) {
      const px = side * (w * 0.5 + 0.45);
      const rotY = side > 0 ? pi / 2 : -pi / 2;
      for (const sz of [-d * 0.28, 0, d * 0.28]) {
        addWindow(g, px, 2.4, sz, 2.7, 2.5, rotY, { warm: sz === 0, frameCol: '3f3740/241e26' });
        addWindow(g, px, 5.45, sz, 2.5, 1.35, rotY, { frameCol: 'e8dfd0/b5aa91' });
      }
      for (const pz of [-d * 0.46, -d * 0.14, d * 0.14, d * 0.46]) {
        ink.box(g, 'e8dfd0/b5aa91', side * (w * 0.5 + 0.52), 3.4, pz, 0.34, 6.8, 0.65, 0.75, ink.kind.stone);
      }
      // Side striped café canopy & sign bracket
      const sideAw = ink.box(g, podAw[0], side * (w * 0.5 + 0.95), 4.05, 0, 1.1, 0.22, d * 0.68, 0.78, ink.kind.wax);
      sideAw.rotation.z = -side * 0.24;
    }
    // Back podium windows & pilasters so circling cars never see bare concrete!
    for (const bx of [-w * 0.28, 0, w * 0.28]) {
      addWindow(g, bx, 2.5, -d * 0.5 - 0.45, 2.5, 2.3, pi, { warm: bx === 0, frameCol: '3f3740/241e26' });
      addWindow(g, bx, 5.45, -d * 0.5 - 0.45, 2.4, 1.3, pi, { frameCol: 'e8dfd0/b5aa91' });
    }

    // Main soaring shaft with stepped corner piers, window spandrels & mullions
    const shaftH = h * 0.62;
    const sw = w * 0.84;
    const sd = d * 0.84;
    ink.box(g, wall, 0, 7.0 + shaftH * 0.5, 0, sw, shaftH, sd, 0.95, ink.kind.porcelain);
    const bands = Math.max(5, Math.floor(shaftH / 3.8));
    for (let b = 0; b < bands; b++) {
      const by = 8.9 + b * (shaftH / bands);
      if (by > 7.0 + shaftH - 1.5) continue;
      ink.box(g, glass, 0, by, 0, sw + 0.24, 1.75, sd + 0.24, 0.68, ink.kind.enamel);
      ink.box(g, trim, 0, by - 0.98, 0, sw + 0.36, 0.26, sd + 0.36, 0.62, ink.kind.stone);
    }
    // Deep vertical stone pilasters on all 4 faces!
    for (const px of [-sw * 0.46, -sw * 0.16, sw * 0.16, sw * 0.46]) {
      ink.box(g, wall, px, 7.0 + shaftH * 0.5, sd * 0.5 + 0.2, 0.92, shaftH + 0.6, 0.44, 0.78, ink.kind.stone);
      ink.box(g, wall, px, 7.0 + shaftH * 0.5, -sd * 0.5 - 0.2, 0.92, shaftH + 0.6, 0.44, 0.78, ink.kind.stone);
    }
    for (const pz of [-sd * 0.46, 0, sd * 0.46]) {
      ink.box(g, wall, sw * 0.5 + 0.2, 7.0 + shaftH * 0.5, pz, 0.44, shaftH + 0.6, 0.92, 0.78, ink.kind.stone);
      ink.box(g, wall, -sw * 0.5 - 0.2, 7.0 + shaftH * 0.5, pz, 0.44, shaftH + 0.6, 0.92, 0.78, ink.kind.stone);
    }

    // Recessed stepped upper crown with golden cornice & corner pinnacles
    const crownH = h * 0.23;
    const cw = sw * 0.68;
    const cd = sd * 0.68;
    const cBase = 7.0 + shaftH;
    ink.box(g, trim, 0, cBase + 0.3, 0, sw + 0.7, 0.65, sd + 0.7, 0.85, ink.kind.stone);
    ink.box(g, wall, 0, cBase + crownH * 0.5, 0, cw, crownH, cd, 0.92, ink.kind.porcelain);
    ink.box(g, glass, 0, cBase + crownH * 0.5, 0, cw + 0.22, crownH * 0.5, cd + 0.22, 0.7, ink.kind.enamel);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        ink.box(g, 'f5c847/ba7d1d', sx * cw * 0.52, cBase + crownH + 0.6, sz * cd * 0.52, 0.8, 1.4, 0.8, 0.8, ink.kind.wax);
      }
    }

    const capH = h * 0.15;
    const cap = new T.ConeGeometry(cw * 0.56, capH, 4);
    cap.rotateY(pi / 4);
    const cm = ink.paint(cap, pick(['599487/2d5e58', '5d7b8c/354e61', 'df563f/9c252c']), g, 0.9, ink.kind.wax);
    cm.position.y = cBase + crownH + capH * 0.5;
    ink.cyl(g, '423842/251f26', 0, cBase + crownH + capH + 3.4, 0, 0.14, 0.28, 7.4, 6, 0.75, ink.kind.ink);
    registerCollider(x, z, w + 1.0, d + 1.0, yaw);
    return { w: w + 1.5, d: d + 2.5 };
  }

  // 2. OPEN-AIR MARKET STALLS (Timber frames, cross-bracing, striped canopies, chalk signs, overflowing fruit crates!)
  function buildMarketStalls(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const count = rng() < 0.45 ? 2 : 3;
    const totalW = count * 4.8;
    ink.box(g, 'd8ceb8/a39782', 0, -0.7, 0, totalW + 2.2, 1.6, 6.2, 0.72, ink.kind.stone);

    const produceCols = ['df533c/9c222e', 'f3c548/b87c1e', '6db365/3b733c', '8d68b8/56387d', 'eb8244/ad4a1d'];
    for (let i = 0; i < count; i++) {
      const sx = (i - (count - 1) * 0.5) * 4.8;
      const aw = pick(AWNING_PALETTES);
      // 4 sturdy timber posts + diagonal corner knee braces + back lattice board
      for (const px of [-1.95, 1.95]) {
        for (const pz of [-1.5, 1.5]) {
          ink.box(g, '8f5830/573118', sx + px, 1.75, pz, 0.22, 3.5, 0.22, 0.85, ink.kind.wood);
        }
      }
      ink.box(g, 'b8834a/784b24', sx, 1.25, -1.5, 3.9, 2.3, 0.12, 0.78, ink.kind.wood);
      // Striped scalloped awning roof with front valance skirt!
      for (let st = 0; st < 5; st++) {
        const ax = sx - 1.68 + st * 0.84;
        const cloth = ink.box(g, aw[st % 2], ax, 3.55, 0.1, 0.86, 0.14, 4.0, 0.78, ink.kind.wax);
        cloth.rotation.x = 0.22;
        ink.box(g, aw[st % 2], ax, 2.96, 2.02, 0.84, 0.44, 0.08, 0.72, ink.kind.wax);
      }
      // Slanted wooden display crates & overflowing fruit pyramids!
      ink.box(g, 'c99658/875829', sx, 0.65, 0.45, 3.6, 1.22, 1.6, 0.88, ink.kind.wood);
      for (let cr = -1; cr <= 1; cr++) {
        const cx = sx + cr * 1.08;
        const boxCrate = ink.box(g, 'd9ab6c/966432', cx, 1.4, 0.55, 0.94, 0.34, 1.05, 0.8, ink.kind.wood);
        boxCrate.rotation.x = 0.2;
        const pCol = produceCols[(i * 3 + cr + 6) % produceCols.length];
        for (let b = 0; b < 3; b++) {
          ink.oval(g, pCol, cx + (b - 1) * 0.24, 1.62 + (b === 1 ? 0.14 : 0), 0.55 + (b % 2) * 0.14, 0.26, 0.22, 0.26, 0.65, null, ink.kind.wax, 7);
        }
      }
      // Cute dark sidewalk chalkboard A-frame sign beside first stall
      if (i === 0) {
        const sign = ink.box(g, '3c343d/211c24', sx - 2.45, 0.68, 1.85, 0.72, 1.15, 0.14, 0.82, ink.kind.ink);
        sign.rotation.y = 0.35;
        sign.rotation.x = -0.18;
      }
    }
    registerCollider(x, z, totalW + 0.8, 4.8, yaw);
    return { w: totalW + 2.5, d: 6.5 };
  }

  // 3. OCTAGONAL FLOWER & NEWSSTAND KIOSK (Ornate woodwork, mullioned glass, striped pagoda dome & flower display!)
  function buildKiosk(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const baseCol = pick(['4db3a3/226b76', 'df533c/9c222e', '7c86c4/484d87', '6ca870/3b6e49']);
    const roofCol = pick(ROOF_PALETTES);

    ink.cyl(g, 'd8ceb8/a39782', 0, -0.75, 0, 3.8, 4.0, 1.7, 8, 0.72, ink.kind.stone);
    ink.cyl(g, baseCol, 0, 0.82, 0, 2.35, 2.45, 1.55, 8, 0.95, ink.kind.wax);
    ink.cyl(g, 'f5ebd3/c7b89c', 0, 0.82, 0, 2.46, 2.46, 0.18, 8, 0.72, ink.kind.porcelain);
    ink.cyl(g, 'c99254/8a5a2a', 0, 1.66, 0, 2.85, 2.85, 0.24, 8, 0.9, ink.kind.wood);
    ink.cyl(g, '7abdb8/3f757a', 0, 2.45, 0, 2.05, 2.05, 1.45, 8, 0.85, ink.kind.enamel);
    // 8 slender wooden corner mullions framing the glass!
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * tau;
      ink.box(g, 'f6eedb/cfc2a8', cos(a) * 2.08, 2.45, sin(a) * 2.08, 0.16, 1.55, 0.16, 0.72, ink.kind.porcelain);
    }
    // Overhanging cornice ring + tall pagoda cone roof + lantern cupola
    ink.cyl(g, 'f6eedb/cfc2a8', 0, 3.25, 0, 3.05, 2.85, 0.28, 8, 0.85, ink.kind.porcelain);
    const roof = new T.ConeGeometry(3.35, 2.4, 8);
    const rm = ink.paint(roof, roofCol, g, 0.95, ink.kind.wax);
    rm.position.y = 4.55;
    ink.oval(g, 'f5c847/ba7d1d', 0, 5.95, 0, 0.36, 0.44, 0.36, 0.8, null, ink.kind.enamel, 8);

    // Tiered flower buckets & vintage red postbox surrounding the kiosk
    ink.box(g, 'df533c/9c222e', 3.1, 0.78, 1.35, 0.64, 1.5, 0.64, 0.88, ink.kind.wax);
    ink.box(g, '3f3740/241e26', 3.1, 1.56, 1.35, 0.74, 0.16, 0.74, 0.75, ink.kind.ink);
    for (let f = 0; f < 3; f++) {
      const fx = -2.85 + f * 0.85;
      const fz = 1.65 - (f % 2) * 0.35;
      ink.cyl(g, 'c96644/8a3524', fx, 0.42, fz, 0.36, 0.26, 0.72, 7, 0.78, ink.kind.wax);
      ink.oval(g, FLOWER_COLS[f % FLOWER_COLS.length], fx, 0.92, fz, 0.44, 0.36, 0.44, 0.75, null, ink.kind.petal, 8);
    }
    registerCollider(x, z, 5.4, 5.4, yaw);
    return { w: 7.8, d: 7.2 };
  }

  // 4. ARTIST-GRADE TOWN DUPLEX (Raised railing porch, twin front gables, bay window, shutters, garage, white picket fence & garden!)
  function buildDuplex(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = 13.8;
    const d = 9.6;
    const h = 7.0;
    const wall = pick(WALL_PALETTES);
    const roof = pick(ROOF_PALETTES);
    const shutter = pick(SHUTTER_PALETTES);

    // Lush green front lawn + charming white picket fence along the front edge!
    ink.box(g, '97bd73/5f8747', 0, -1.1, 1.3, w + 4.8, 2.4, d + 6.2, 0.58, ink.kind.earth);
    ink.box(g, 'c9c0ac/948a76', 0, -1.5, 0, w + 0.5, 3.2, d + 0.5, 0.72, ink.kind.stone);
    // Picket fence posts & rails framing the yard (leaving walkway gap in center)
    for (const segX of [-5.8, 5.4]) {
      ink.box(g, 'f6eedb/cfc2a8', segX, 0.62, d * 0.5 + 3.9, 5.2, 0.14, 0.12, 0.65, ink.kind.porcelain);
      ink.box(g, 'f6eedb/cfc2a8', segX, 0.28, d * 0.5 + 3.9, 5.2, 0.14, 0.12, 0.65, ink.kind.porcelain);
      for (let p = -2; p <= 2; p++) {
        ink.box(g, 'f6eedb/cfc2a8', segX + p * 1.15, 0.52, d * 0.5 + 3.9, 0.18, 1.05, 0.18, 0.7, ink.kind.porcelain);
      }
    }

    // Main 2-story duplex body with stone dado, floor trim & corner quoins
    const mainW = w - 2.6;
    const mainG = ink.group(g, -1.3, 0, 0);
    ink.box(mainG, wall, 0, h * 0.5, 0, mainW, h, d, 0.95, ink.kind.porcelain);
    addTrimAndQuoins(mainG, mainW, h, d, 2);

    // Overhanging pitched main roof + ridge beam + twin front gables + dormer!
    const rMesh = ink.paint(makePrismRoof(mainW + 1.1, 3.5, d + 1.1, true), roof, mainG, 0.95, ink.kind.wax);
    rMesh.position.y = h;
    ink.box(mainG, 'e5dcc8/b0a48d', 0, h + 3.52, 0, mainW + 1.2, 0.24, 0.28, 0.75, ink.kind.stone);
    addChimney(mainG, -mainW * 0.36, h + 2.4, -1.2);

    // Twin front gables with framed attic vents, paneled doors, & shuttered windows with flower boxes!
    for (const gx of [-2.8, 2.8]) {
      const gab = ink.paint(makePrismRoof(4.6, 2.8, 5.2, false), roof, mainG, 0.92, ink.kind.wax);
      gab.position.set(gx, h + 0.05, d * 0.5 - 1.9);
      ink.oval(mainG, 'f6eedb/cfc2a8', gx, h + 1.15, d * 0.5 + 0.66, 0.48, 0.48, 0.16, 0.75, null, ink.kind.porcelain, 10);
      addDoor(mainG, gx - 0.75, 0.45, d * 0.5, 1.2, 2.35, 0, { lantern: true });
      addWindow(mainG, gx + 1.15, 1.85, d * 0.5, 1.15, 1.45, 0, { shutter, flowerBox: true });
      addWindow(mainG, gx, 5.15, d * 0.5, 1.4, 1.6, 0, { shutter, warm: gx > 0, flowerBox: true });
    }
    // Side wall windows so passing cars never see blank side walls!
    addWindow(mainG, -mainW * 0.5, 2.1, 1.6, 1.35, 1.55, -pi / 2, { shutter });
    addWindow(mainG, -mainW * 0.5, 5.15, 1.6, 1.35, 1.55, -pi / 2, { shutter, warm: true });
    addWindow(mainG, -mainW * 0.5, 5.15, -2.0, 1.35, 1.55, -pi / 2, { shutter });

    // Raised wooden front porch with balusters, steps & sloped porch roof!
    ink.box(mainG, 'c7985c/875a2b', 0, 0.32, d * 0.5 + 1.45, mainW + 0.2, 0.55, 2.9, 0.85, ink.kind.wood);
    ink.box(mainG, 'dfd6c1/ab9f8a', 0, 0.16, d * 0.5 + 3.2, 3.2, 0.32, 0.9, 0.75, ink.kind.stone);
    const pRoof = ink.box(mainG, roof, 0, 3.45, d * 0.5 + 1.55, mainW + 0.6, 0.22, 3.2, 0.88, ink.kind.wax);
    pRoof.rotation.x = 0.18;
    for (const cx of [-5.2, -1.7, 1.7, 5.2]) {
      ink.box(mainG, 'f6eedb/cfc2a8', cx, 1.9, d * 0.5 + 2.65, 0.26, 2.9, 0.26, 0.82, ink.kind.porcelain);
    }
    // Porch railings on left and right sides
    for (const rx of [-3.45, 3.45]) {
      ink.box(mainG, 'f6eedb/cfc2a8', rx, 1.32, d * 0.5 + 2.65, 3.3, 0.12, 0.12, 0.7, ink.kind.porcelain);
      for (let b = -2; b <= 2; b++) {
        ink.box(mainG, 'f6eedb/cfc2a8', rx + b * 0.62, 0.92, d * 0.5 + 2.65, 0.08, 0.76, 0.08, 0.55, ink.kind.porcelain);
      }
    }

    // Side Garage wing with paneled garage door + glass transoms!
    const gx = w * 0.5 - 1.1;
    ink.box(g, wall, gx, 2.35, -0.4, 4.6, 4.7, 7.8, 0.92, ink.kind.porcelain);
    ink.box(g, 'f6eedb/cfc2a8', gx, 1.65, 3.56, 3.4, 2.85, 0.16, 0.85, ink.kind.porcelain);
    for (let gl = -1; gl <= 1; gl++) {
      ink.box(g, '68aba6/30646b', gx + gl * 0.95, 2.62, 3.64, 0.72, 0.45, 0.08, 0.65, ink.kind.enamel);
    }
    const gRoof = ink.paint(makePrismRoof(5.2, 2.1, 8.4, false), roof, g, 0.9, ink.kind.wax);
    gRoof.position.set(gx, 4.7, -0.4);
    const fx = sin(yaw), fz = cos(yaw);
    registerCollider(x + fx * 1.15, z + fz * 1.15, w + 0.6, d + 4.4, yaw);
    return { w: w + 4.8, d: d + 6.2 };
  }

  // 5. VINTAGE SERVICE STATION / PIT GARAGE (Ribbed canopy, fuel pumps, tire stack, mullioned bay doors & lollipop sign!)
  function buildGasStation(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    ink.box(g, 'd8ceb8/a39782', 0, -0.8, 0, 18.0, 1.8, 13.0, 0.68, ink.kind.stone);

    // Detailed garage building with decorative top parapet trim, 2 windowed bay doors & office shopfront
    ink.box(g, 'f5ebd5/c9bc9e', 0, 2.75, -2.9, 14.0, 5.5, 5.6, 0.95, ink.kind.porcelain);
    ink.box(g, 'df533c/9c222e', 0, 5.5, -2.9, 14.5, 0.6, 6.0, 0.9, ink.kind.wax);
    ink.box(g, 'f6eedb/cfc2a8', 0, 5.95, -2.9, 14.6, 0.3, 6.1, 0.78, ink.kind.porcelain);
    for (const bx of [-3.9, 0.5]) {
      ink.box(g, '423a44/251f26', bx, 1.85, -0.04, 3.55, 3.55, 0.16, 0.88, ink.kind.ink);
      // Roll-up paneled door top + glass panes
      ink.box(g, 'f3e8d2/c4b599', bx, 3.0, 0.04, 3.35, 1.05, 0.14, 0.75, ink.kind.porcelain);
      for (const px of [-1.0, 0, 1.0]) {
        ink.box(g, '68aba6/30646b', bx + px, 3.0, 0.12, 0.72, 0.52, 0.08, 0.6, ink.kind.enamel);
      }
    }
    addWindow(g, 4.7, 2.3, -0.08, 2.6, 2.0, 0, { warm: true });
    // Stacked black crayon spare tires beside the garage!
    for (let st = 0; st < 3; st++) {
      ink.cyl(g, '3a333c/211c24', -6.4, 0.25 + st * 0.42, 0.55, 0.52, 0.52, 0.38, 10, 0.82, ink.kind.ink);
    }

    // Sleek cantilevered flat canopy with ribbed red/teal fascia + glowing under-lights!
    ink.box(g, 'f6eedb/cfc2a8', -1.2, 4.75, 2.6, 13.0, 0.52, 5.6, 0.95, ink.kind.porcelain);
    ink.box(g, 'df533c/9c222e', -1.2, 5.1, 2.6, 13.3, 0.34, 5.85, 0.88, ink.kind.wax);
    ink.box(g, '4db3a3/226b76', -1.2, 4.44, 2.6, 13.1, 0.16, 5.7, 0.75, ink.kind.wax);
    for (const px of [-5.4, 3.0]) {
      ink.cyl(g, 'f6eedb/cfc2a8', px, 2.35, 2.6, 0.36, 0.42, 4.6, 10, 0.9, ink.kind.porcelain);
      ink.cyl(g, 'df533c/9c222e', px, 0.75, 2.6, 0.46, 0.48, 1.3, 10, 0.85, ink.kind.wax);
    }
    // Pump island + 2 vintage glass-globe pumps with dial faces!
    ink.box(g, 'c9c0ac/948a76', -1.2, 0.22, 2.6, 6.4, 0.4, 1.5, 0.8, ink.kind.stone);
    for (const fx of [-2.8, 0.4]) {
      ink.box(g, 'df533c/9c222e', fx, 1.3, 2.6, 0.9, 1.9, 0.72, 0.92, ink.kind.wax);
      ink.box(g, 'f6eedb/cfc2a8', fx, 1.65, 2.98, 0.58, 0.52, 0.08, 0.7, ink.kind.porcelain);
      ink.oval(g, 'fae070/d4972a', fx, 2.55, 2.6, 0.46, 0.46, 0.24, 0.88, null, ink.kind.enamel, 10);
    }
    // Retro roadside lollipop sign with twin rings
    ink.cyl(g, '423842/251f26', 7.2, 3.6, 4.0, 0.18, 0.24, 7.2, 8, 0.82, ink.kind.ink);
    ink.oval(g, 'df533c/9c222e', 7.2, 7.2, 4.0, 1.9, 1.9, 0.36, 0.95, null, ink.kind.wax, 14);
    ink.oval(g, 'f5c847/ba7d1d', 7.2, 7.2, 4.0, 1.38, 1.38, 0.44, 0.82, null, ink.kind.enamel, 12);
    // Register collider on back garage only so players can actually blast RIGHT THROUGH under the gas station canopy!!
    const fx = sin(yaw), fz = cos(yaw);
    registerCollider(x - fx * 2.9, z - fz * 2.9, 14.2, 5.8, yaw);
    return { w: 18.0, d: 13.0 };
  }

  // 6. SAWTOOTH-ROOF BRICK WORKSHOP / MILL (Brick pilasters, steel-grid factory windows, cargo loading dock & banded smokestack!)
  function buildWarehouse(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = 16.0;
    const d = 10.8;
    const h = 7.6;
    const brick = pick(['cc6b4d/8c3a28', 'd68d54/965326', 'b8745c/7a4232']);

    ink.box(g, 'c9c0ac/948a76', 0, -1.5, 0, w + 0.6, 3.2, d + 0.6, 0.72, ink.kind.stone);
    ink.box(g, brick, 0, h * 0.5, 0, w, h, d, 0.95, ink.kind.wax);
    // Structural brick pilasters dividing the facade into 3 rhythmic industrial bays!
    for (const px of [-w * 0.48, -w * 0.16, w * 0.16, w * 0.48]) {
      ink.box(g, brick, px, h * 0.5, d * 0.5 + 0.16, 0.72, h + 0.2, 0.36, 0.82, ink.kind.stone);
      ink.box(g, brick, px, h * 0.5, -d * 0.5 - 0.16, 0.72, h + 0.2, 0.36, 0.82, ink.kind.stone);
    }
    ink.box(g, 'dfd6c1/ab9f8a', 0, h - 0.18, 0, w + 0.48, 0.4, d + 0.48, 0.8, ink.kind.stone);

    // 3-Bay Sawtooth Skylight Roof with iron mullions on each north-light window!
    const bayW = w / 3;
    for (let i = 0; i < 3; i++) {
      const bx = (i - 1) * bayW;
      const smesh = ink.paint(makeSawtoothRoof(bayW, 3.2, d + 0.4), '5d7b8c/354e61', g, 0.9, ink.kind.stone);
      smesh.position.set(bx, h, 0);
      ink.box(g, '7bbdb8/3f757a', bx - bayW * 0.48, h + 1.5, 0, 0.16, 2.6, d - 0.5, 0.72, ink.kind.enamel);
    }

    // Timber loading dock platform + double arched barn/cargo doors + gridded factory windows!
    ink.box(g, 'a67242/694121', -3.0, 0.38, d * 0.5 + 0.95, 5.4, 0.76, 1.9, 0.82, ink.kind.wood);
    ink.box(g, '8a5832/523018', -3.0, 2.65, d * 0.5 + 0.1, 4.4, 4.3, 0.18, 0.9, ink.kind.wood);
    ink.box(g, '5c381d/381f0e', -3.0, 2.65, d * 0.5 + 0.2, 0.16, 4.3, 0.08, 0.65, ink.kind.ink);
    addWindow(g, 2.6, 3.4, d * 0.5, 2.8, 2.8, 0, { warm: true, frameCol: '3f3740/241e26' });
    addWindow(g, 6.0, 3.4, d * 0.5, 2.2, 2.8, 0, { frameCol: '3f3740/241e26' });
    addWindow(g, -w * 0.5, 3.6, 0, 3.4, 2.6, -pi / 2, { frameCol: '3f3740/241e26' });

    // Tall tapered brick smokestack with stone bands!
    const sx = w * 0.5 + 1.6;
    const sz = -d * 0.22;
    ink.box(g, 'c9c0ac/948a76', sx, 1.4, sz, 3.4, 3.2, 3.4, 0.85, ink.kind.stone);
    ink.cyl(g, brick, sx, 9.6, sz, 0.95, 1.52, 16.5, 10, 0.95, ink.kind.stone);
    ink.cyl(g, 'dfd6c1/ab9f8a', sx, 13.0, sz, 1.24, 1.24, 0.42, 10, 0.78, ink.kind.stone);
    ink.cyl(g, 'dfd6c1/ab9f8a', sx, 16.4, sz, 1.12, 1.12, 0.42, 10, 0.78, ink.kind.stone);
    ink.cyl(g, '423842/251f26', sx, 18.0, sz, 1.15, 1.05, 0.6, 10, 0.85, ink.kind.ink);
    registerCollider(x, z, w + 0.5, d + 0.6, yaw);
    return { w: w + 4.5, d: d + 2.0 };
  }

  // 7. CORNER ROTUNDA / TURRET TOWER TOWNHOUSE (Rich balconies, mullioned windows, roof dormers, banded spire!)
  function buildTurretBuilding(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = 11.8;
    const d = 10.4;
    const h = 12.0;
    const wall = pick(WALL_PALETTES);
    const roof = pick(ROOF_PALETTES);
    const shutter = pick(SHUTTER_PALETTES);

    ink.box(g, 'c9c0ac/948a76', 0, -1.5, 0, w + 1.2, 3.2, d + 1.2, 0.72, ink.kind.stone);
    ink.box(g, wall, 0, h * 0.5, 0, w, h, d, 0.95, ink.kind.porcelain);
    addTrimAndQuoins(g, w, h, d, 3);
    const rMesh = ink.paint(makePrismRoof(w + 1.0, 3.6, d + 1.0, true), roof, g, 0.95, ink.kind.wax);
    rMesh.position.y = h;
    addRoofDormer(g, 2.4, h + 0.2, d * 0.34, wall, roof);
    addChimney(g, 4.0, h + 2.6, -1.4);

    // Ornate cylindrical corner turret with stone bands, mullioned curved windows & steep copper spire!
    const tx = -w * 0.44;
    const tz = d * 0.42;
    const th = h + 3.6;
    ink.cyl(g, wall, tx, th * 0.5, tz, 3.15, 3.25, th, 14, 1.0, ink.kind.porcelain);
    for (const ringY of [3.8, 7.8, 11.8, th - 0.15]) {
      ink.cyl(g, 'e5dcc8/b0a48d', tx, ringY, tz, 3.45, 3.35, 0.32, 14, 0.82, ink.kind.stone);
    }
    const spire = new T.ConeGeometry(3.85, 7.2, 14);
    const smesh = ink.paint(spire, '599487/2d5e58', g, 1.0, ink.kind.wax);
    smesh.position.set(tx, th + 3.6, tz);
    ink.oval(g, 'f5c847/ba7d1d', tx, th + 7.45, tz, 0.4, 0.5, 0.4, 0.8, null, ink.kind.enamel, 8);
    for (const wy of [5.6, 9.6, 13.4]) {
      for (const ang of [-0.65, 0.15, 0.95]) {
        addWindow(g, tx + sin(ang) * 3.18, wy, tz + cos(ang) * 3.18, 1.15, 1.65, ang, { warm: wy > 11 });
      }
    }

    // Detailed front doorway, upper shuttered windows, balcony & side windows!
    addDoor(g, 2.2, 0, d * 0.5, 1.45, 2.65, 0, { lantern: true });
    addWindow(g, 2.2, 5.8, d * 0.5, 1.75, 1.9, 0, { shutter, warm: true, flowerBox: true });
    addBalcony(g, 2.2, 8.6, d * 0.5, 3.4, 0);
    addWindow(g, 2.2, 9.8, d * 0.5, 1.75, 1.9, 0, { shutter });
    addWindow(g, w * 0.5, 5.8, 0, 1.5, 1.7, pi / 2, { shutter });
    addWindow(g, w * 0.5, 9.8, 0, 1.5, 1.7, pi / 2, { shutter, warm: true });
    registerCollider(x, z, w + 1.5, d + 1.5, yaw);
    return { w: w + 4.5, d: d + 4.5 };
  }

  // 8. CORNER BOUTIQUE / BAKERY WITH COLONNADE, MULLIONED SHOP WINDOWS, HANGING SIGN & ROOFTOP BILLBOARD!
  function buildBoutiqueShop(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = 12.2;
    const d = 10.0;
    const h = 8.8;
    const wall = pick(WALL_PALETTES);
    const aw = pick(AWNING_PALETTES);
    const shutter = pick(SHUTTER_PALETTES);

    ink.box(g, 'c9c0ac/948a76', 0, -1.5, 0, w + 0.6, 3.2, d + 0.6, 0.72, ink.kind.stone);
    // Recessed ground-floor timber-paneled shopfront under arcade!
    ink.box(g, wall, 0, 2.1, -1.0, w - 0.6, 4.2, d - 2.0, 0.9, ink.kind.porcelain);
    ink.box(g, '9c6238/61391c', 0, 0.55, d * 0.5 - 1.98, w - 1.6, 1.1, 0.2, 0.82, ink.kind.wood);
    // Big multi-pane glowing bakery/boutique display windows!
    for (const wx of [-3.1, 3.1]) {
      addWindow(g, wx, 2.35, d * 0.5 - 1.98, 2.8, 2.2, 0, { warm: true, frameCol: '8f5630/542d16' });
    }
    addDoor(g, 0, 0, d * 0.5 - 1.98, 1.4, 2.7, 0, { lantern: true });

    // 4 Carved Colonnade Columns with bases & capitals!
    for (let i = 0; i < 4; i++) {
      const px = -w * 0.44 + (i / 3) * (w * 0.88);
      ink.box(g, 'd8ceb8/a39782', px, 0.35, d * 0.5 - 0.42, 0.86, 0.7, 0.86, 0.75, ink.kind.stone);
      ink.cyl(g, 'f3e8d2/c4b599', px, 2.2, d * 0.5 - 0.42, 0.32, 0.38, 3.4, 10, 0.85, ink.kind.stone);
      ink.box(g, 'd8ceb8/a39782', px, 3.98, d * 0.5 - 0.42, 0.86, 0.34, 0.86, 0.75, ink.kind.stone);
    }

    // Overhanging upper floor with corner quoins, shutters, flower boxes & balcony!
    ink.box(g, wall, 0, 6.5, 0, w, 4.6, d, 0.95, ink.kind.porcelain);
    ink.box(g, 'e5dcc8/b0a48d', 0, 4.25, 0, w + 0.42, 0.34, d + 0.42, 0.78, ink.kind.stone);
    ink.box(g, 'e5dcc8/b0a48d', 0, h + 0.22, 0, w + 0.62, 0.48, d + 0.62, 0.85, ink.kind.stone);

    // Striped slanted canvas awning + front scalloped flap!
    for (let s = 0; s < 6; s++) {
      const ax = -w * 0.42 + s * (w * 0.168);
      const cloth = ink.box(g, aw[s % 2], ax, 4.0, d * 0.5 + 0.95, w * 0.17 + 0.02, 0.15, 2.2, 0.72, ink.kind.wax);
      cloth.rotation.x = 0.28;
      ink.box(g, aw[s % 2], ax, 3.48, d * 0.5 + 2.0, w * 0.168, 0.42, 0.08, 0.68, ink.kind.wax);
    }
    for (const wx of [-3.5, 0, 3.5]) {
      addWindow(g, wx, 6.55, d * 0.5, 1.45, 1.85, 0, { shutter, flowerBox: true, warm: wx === 0 });
    }
    addWindow(g, w * 0.5, 6.55, 0, 1.45, 1.75, pi / 2, { shutter });
    addWindow(g, -w * 0.5, 6.55, 0, 1.45, 1.75, -pi / 2, { shutter });
    addWindow(g, w * 0.5 - 0.3, 2.3, -1.0, 2.4, 2.0, pi / 2, { warm: true, frameCol: '8f5630/542d16' });
    addWindow(g, -w * 0.5 + 0.3, 2.3, -1.0, 2.4, 2.0, -pi / 2, { warm: false, frameCol: '8f5630/542d16' });
    addHangingSign(g, w * 0.5 - 0.3, 4.9, d * 0.5, aw[0]);

    // Ornate Rooftop Shop Signboard Billboard with truss struts!
    ink.box(g, '423842/251f26', -3.4, h + 1.6, d * 0.36, 0.2, 2.4, 0.2, 0.75, ink.kind.ink);
    ink.box(g, '423842/251f26', 3.4, h + 1.6, d * 0.36, 0.2, 2.4, 0.2, 0.75, ink.kind.ink);
    ink.box(g, aw[0], 0, h + 2.1, d * 0.36, 8.0, 2.05, 0.28, 0.95, ink.kind.wax);
    ink.box(g, 'f6eedb/cfc2a8', 0, h + 2.1, d * 0.36 + 0.16, 6.8, 1.25, 0.08, 0.72, ink.kind.porcelain);
    ink.oval(g, aw[0], 0, h + 2.1, d * 0.36 + 0.22, 0.48, 0.48, 0.06, 0.7, null, ink.kind.wax, 10);
    registerCollider(x, z, w + 0.6, d + 0.6, yaw);
    return { w: w + 1.5, d: d + 2.8 };
  }

  // 9. L-SHAPED TERRACED COURTYARD VILLA (Full trim, quoins, mullioned windows on ALL sides, ornate balconies, pergola garden!)
  function buildTerracedVilla(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const wall = pick(WALL_PALETTES);
    const roof = pick(ROOF_PALETTES);
    const shutter = pick(SHUTTER_PALETTES);

    ink.box(g, 'c9c0ac/948a76', 0, -1.5, 0, 15.8, 3.2, 13.2, 0.72, ink.kind.stone);

    // Tall 4-story main wing (left/back) with full trim, quoins, mullioned windows & iron balconies!
    const mainG = ink.group(g, -2.8, 0, -1.2);
    ink.box(mainG, wall, 0, 7.2, 0, 9.4, 14.4, 10.0, 0.95, ink.kind.porcelain);
    addTrimAndQuoins(mainG, 9.4, 14.4, 10.0, 4);
    const cap = ink.paint(makePrismRoof(10.0, 2.4, 10.6, true), roof, mainG, 0.9, ink.kind.wax);
    cap.position.y = 14.4;
    addChimney(mainG, -2.6, 16.0, -1.2);

    addDoor(mainG, 0, 0, 5.0, 1.45, 2.65, 0, { lantern: true });
    for (const wy of [4.8, 8.6, 12.2]) {
      addBalcony(mainG, 0, wy - 1.05, 5.0, 7.8, 0);
      for (const wx of [-2.8, 0, 2.8]) {
        addWindow(mainG, wx, wy, 5.0, 1.35, 1.85, 0, { shutter, warm: wx === 0 && wy === 8.6, flowerBox: wy === 4.8 });
      }
      // Side walls get detailed mullioned windows too!
      addWindow(mainG, -4.7, wy, 2.0, 1.35, 1.75, -pi / 2, { shutter });
      addWindow(mainG, -4.7, wy, -2.0, 1.35, 1.75, -pi / 2, { shutter, warm: wy === 12.2 });
    }

    // Lower 2-story terrace wing (right) with rooftop timber pergola & lush cypress pots!
    const lowG = ink.group(g, 4.6, 0, 1.2);
    ink.box(lowG, wall, 0, 3.8, 0, 6.2, 7.6, 9.6, 0.95, ink.kind.porcelain);
    addTrimAndQuoins(lowG, 6.2, 7.6, 9.6, 2);
    addWindow(lowG, -1.2, 2.2, 4.8, 1.4, 1.65, 0, { shutter, flowerBox: true });
    addWindow(lowG, 1.4, 2.2, 4.8, 1.4, 1.65, 0, { shutter, warm: true });
    addWindow(lowG, 0, 5.6, 4.8, 1.8, 1.75, 0, { shutter, flowerBox: true });
    addWindow(lowG, 3.1, 2.2, 1.6, 1.4, 1.65, pi / 2, { shutter });
    addWindow(lowG, 3.1, 5.6, 1.6, 1.4, 1.65, pi / 2, { shutter, warm: true });
    addWindow(lowG, 3.1, 5.6, -2.0, 1.4, 1.65, pi / 2, { shutter });

    // Rooftop pergola & garden balustrade!
    ink.box(lowG, '3c343d/211c24', 0, 8.3, 4.5, 5.8, 0.12, 0.12, 0.7, ink.kind.ink);
    for (const px of [-2.2, 2.2]) {
      for (const pz of [-2.8, 2.6]) {
        ink.box(lowG, '8f5830/573118', px, 9.1, pz, 0.24, 3.0, 0.24, 0.78, ink.kind.wood);
      }
    }
    for (let b = 0; b < 5; b++) {
      ink.box(lowG, 'c99254/8a5a2a', 0, 10.6, -2.8 + b * 1.35, 5.2, 0.2, 0.24, 0.72, ink.kind.wood);
    }
    ink.oval(lowG, '5a8c67/2f5c43', 1.8, 9.5, 3.8, 0.85, 2.1, 0.85, 0.82, null, ink.kind.wax, 8);
    ink.oval(lowG, '6da86f/3b6e49', -1.8, 8.9, 3.8, 1.1, 1.2, 1.1, 0.82, null, ink.kind.wax, 8);
    registerCollider(x, z, 15.6, 12.6, yaw);
    return { w: 16.5, d: 13.5 };
  }

  // 10. DOMED CIVIC HALL / GRAND MUSEUM (Full neoclassical fenestration, pilasters, ribbed dome, grand steps!)
  function buildDomedCivic(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = 17.5;
    const d = 13.5;
    const h = 9.6;

    ink.box(g, 'c9c0ac/948a76', 0, -1.5, 0, w + 2.2, 3.2, d + 3.8, 0.75, ink.kind.stone);
    // 3-tier grand stone steps with side pedestals!
    for (let st = 0; st < 3; st++) {
      ink.box(g, 'dfd6c1/ab9f8a', 0, 0.2 + st * 0.28, d * 0.5 + 2.4 - st * 0.55, 11.4, 0.32, 2.4, 0.75, ink.kind.stone);
    }
    ink.box(g, 'f2e8d4/c4b69b', 0, h * 0.5 + 0.5, 0, w, h, d, 0.95, ink.kind.stone);
    addTrimAndQuoins(g, w, h + 0.5, d, 2, 'e5dcc8/b0a48d');

    // Tall grand arched/mullioned neoclassical windows across front & BOTH side facades!
    for (const wx of [-6.4, 6.4]) {
      addWindow(g, wx, 4.8, d * 0.5, 1.9, 3.4, 0, { warm: true });
    }
    for (const wz of [-3.6, 0, 3.6]) {
      addWindow(g, w * 0.5, 4.8, wz, 1.9, 3.4, pi / 2, { warm: wz === 0 });
      addWindow(g, -w * 0.5, 4.8, wz, 1.9, 3.4, -pi / 2, { warm: wz === 0 });
    }
    addDoor(g, 0, 0.85, d * 0.5, 2.4, 3.8, 0, { lantern: true });

    // 4 Fluted Classical Portico Columns with bases, capitals & sculpted triangular pediment!
    for (let i = 0; i < 4; i++) {
      const cx = -4.2 + i * 2.8;
      ink.box(g, 'dfd6c1/ab9f8a', cx, 1.15, d * 0.5 + 1.65, 1.1, 0.6, 1.1, 0.78, ink.kind.stone);
      ink.cyl(g, 'f7efe0/ccc0a8', cx, 5.1, d * 0.5 + 1.65, 0.42, 0.5, 7.4, 12, 0.92, ink.kind.porcelain);
      ink.box(g, 'dfd6c1/ab9f8a', cx, 8.95, d * 0.5 + 1.65, 1.15, 0.45, 1.15, 0.78, ink.kind.stone);
    }
    ink.box(g, 'e8dfd0/b5aa91', 0, 9.45, d * 0.5 + 1.15, 11.2, 0.85, 2.9, 0.9, ink.kind.stone);
    const pm = ink.paint(makePrismRoof(11.6, 2.8, 3.0, false), 'e8dfd0/b5aa91', g, 0.92, ink.kind.stone);
    pm.position.set(0, 9.85, d * 0.5 + 1.15);

    // Drum rotunda with colonnade ring + Ribbed Verdigris Copper Dome + Golden Lantern!
    ink.cyl(g, 'f2e8d4/c4b69b', 0, h + 2.0, -0.4, 5.6, 5.8, 2.9, 16, 0.92, ink.kind.stone);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * tau;
      ink.box(g, '5d9c99/306166', cos(a) * 5.65, h + 2.0, -0.4 + sin(a) * 5.65, 0.95, 1.6, 0.14, 0.65, ink.kind.enamel).rotation.y = -a + pi / 2;
    }
    const domeGeo = new T.SphereGeometry(5.5, 16, 10, 0, tau, 0, pi * 0.52);
    const dm = ink.paint(domeGeo, '599487/2d5e58', g, 1.0, ink.kind.wax);
    dm.position.set(0, h + 3.2, -0.4);
    ink.cyl(g, 'f6eedb/cfc2a8', 0, h + 9.2, -0.4, 1.2, 1.3, 1.9, 10, 0.85, ink.kind.porcelain);
    ink.oval(g, 'f5c847/ba7d1d', 0, h + 10.6, -0.4, 0.6, 0.6, 0.6, 0.82, null, ink.kind.enamel, 8);
    registerCollider(x, z, w + 0.5, d + 2.2, yaw);
    return { w: w + 2.8, d: d + 4.8 };
  }

  // 11. VARIED POCKET PARKS (Classic Gazebo, Fountain Plaza, or Flower Pergola — distinct colors & props every time!)
  // (No outer lawn collider — players can actually cut across the park lawn & crash into the centerpiece!)
  function buildPocketPark(parent, x, y, z, yaw) {
    const g = ink.group(parent, x, y, z);
    g.rotation.y = yaw;
    const w = 15.5;
    const d = 13.5;
    const variant = Math.floor(rand() * 3);
    const lawnCols = ['97bd73/5f8747', '8cb86c/568041', 'a3c478/6a8e4a', '89b37d/4e754a'];
    ink.box(g, 'c9c0ac/948a76', 0, -1.0, 0, w + 0.8, 2.2, d + 0.8, 0.72, ink.kind.stone);
    ink.box(g, pick(lawnCols), 0, 0.12, 0, w, 0.25, d, 0.55, ink.kind.earth);

    // Subtle stone garden path cross
    ink.box(g, 'e6dcc8/b0a28a', 0, 0.22, 0, 2.2, 0.08, d - 1.2, 0.5, ink.kind.stone);
    ink.box(g, 'e6dcc8/b0a28a', 0, 0.22, 0, w - 1.4, 0.08, 2.2, 0.5, ink.kind.stone);

    if (variant === 0) {
      // Classic Ornate 6-sided Wooden Gazebo with varied roof colors
      ink.cyl(g, 'd9a45f/996030', 0, 0.45, 0, 3.3, 3.5, 0.55, 6, 0.88, ink.kind.wood);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * tau;
        ink.cyl(g, 'f6eedb/cfc2a8', cos(a) * 2.85, 2.05, sin(a) * 2.85, 0.14, 0.16, 2.9, 6, 0.82, ink.kind.porcelain);
      }
      const gRoof = new T.ConeGeometry(4.0, 2.4, 6);
      const gm = ink.paint(gRoof, pick(['df563f/9c252c', '599487/2d5e58', 'e3a53b/9e661b', '6b7dc4/39467d']), g, 0.95, ink.kind.wax);
      gm.position.y = 4.65;
      ink.oval(g, 'f5c847/ba7d1d', 0, 5.95, 0, 0.34, 0.34, 0.34, 0.75, null, ink.kind.enamel, 8);
      registerCollider(x, z, 6.2, 6.2, yaw);
    } else if (variant === 1) {
      // Sunlit Stone Fountain Plaza with turquoise water basin & gentle tiered spout
      ink.cyl(g, 'ebe2d0/aba08a', 0, 0.58, 0, 3.5, 3.7, 0.82, 12, 0.82, ink.kind.stone);
      ink.cyl(g, '6ec4cf/327f91', 0, 0.96, 0, 3.05, 3.05, 0.22, 12, 0.5, ink.kind.water);
      ink.cyl(g, 'ebe2d0/aba08a', 0, 1.85, 0, 0.55, 0.8, 1.9, 8, 0.82, ink.kind.stone);
      ink.cyl(g, 'f2ead8/b5a892', 0, 2.75, 0, 1.45, 0.55, 0.45, 10, 0.78, ink.kind.stone);
      ink.oval(g, '9ae4ee/489bb0', 0, 3.35, 0, 0.62, 0.78, 0.62, 0.55, null, ink.kind.water, 8);
      registerCollider(x, z, 6.4, 6.4, yaw);
    } else {
      // Charming Flower-Garden Wooden Pergola with hanging blossom clusters
      const pCols = [[-2.7, -2.1], [2.7, -2.1], [-2.7, 2.1], [2.7, 2.1]];
      for (const [px, pz] of pCols) {
        ink.box(g, 'c28448/7a4920', px, 2.0, pz, 0.42, 3.6, 0.42, 0.78, ink.kind.wood);
      }
      for (let b = -2.4; b <= 2.41; b += 1.2) {
        ink.box(g, 'c28448/7a4920', 0, 3.85, b, 6.6, 0.26, 0.28, 0.72, ink.kind.wood);
      }
      for (let f = 0; f < 5; f++) {
        ink.oval(g, pick(FLOWER_COLS), -2.2 + f * 1.1, 4.15, (f % 2 === 0 ? -1.1 : 1.1), 0.78, 0.52, 0.78, 0.7, null, ink.kind.petal, 7);
      }
      registerCollider(x, z, 5.8, 4.8, yaw);
    }

    const treePalette = ['6ca870/3b6e49', '88b86d/4d7d43', 'd9a94e/9e6a23', 'e07b63/9c4134', '5b9c78/30634c'];
    const treeSpots = [
      [-5.4, -4.0, 1.0 + rand() * 0.25],
      [5.5, -3.6, 0.9 + rand() * 0.25],
      [-5.2, 4.0, 0.85 + rand() * 0.25],
    ];
    for (const [tx, tz, sc] of treeSpots) {
      ink.cyl(g, '8f5d38/59341d', tx, 1.5 * sc, tz, 0.22 * sc, 0.34 * sc, 2.8 * sc, 6, 0.8, ink.kind.bark);
      ink.oval(g, pick(treePalette), tx, 3.8 * sc, tz, 2.0 * sc, 2.1 * sc, 2.0 * sc, 0.88, null, ink.kind.wax, 10);
    }
    // Park benches & randomized flowerbeds
    const benchSide = rand() < 0.5 ? 1 : -1;
    ink.box(g, 'c7884a/824d23', 4.9 * benchSide, 0.62, 3.8, 2.5, 0.24, 0.8, 0.8, ink.kind.wood);
    ink.box(g, 'c7884a/824d23', 4.9 * benchSide, 1.02, 3.45, 2.5, 0.55, 0.12, 0.75, ink.kind.wood);
    for (let fl = 0; fl < 4; fl++) {
      ink.oval(g, pick(FLOWER_COLS), -1.8 + fl * 1.15, 0.42, 5.2, 0.48, 0.32, 0.48, 0.7, null, ink.kind.petal, 7);
    }
    return { w: w + 1.5, d: d + 1.5 };
  }

  const FOOTPRINTS = {
    skyscraper: { w: 18, d: 18 },
    stall: { w: 15.5, d: 7 },
    kiosk: { w: 8, d: 8 },
    duplex: { w: 18.5, d: 15.5 },
    gas_station: { w: 18, d: 13.5 },
    warehouse: { w: 19.5, d: 12.5 },
    turret: { w: 15.5, d: 14.5 },
    shop: { w: 13.5, d: 12.5 },
    villa: { w: 17, d: 14 },
    civic: { w: 20, d: 18 },
    park: { w: 17, d: 15 },
  };

  function placeArchetype(type, x, y, z, yaw, isFg = true) {
    const ch = getChunk(x, z);
    switch (type) {
      case 'skyscraper': return buildSkyscraper(ch, x, y, z, yaw, rng(34, 54), isFg);
      case 'stall': return buildMarketStalls(ch, x, y, z, yaw);
      case 'kiosk': return buildKiosk(ch, x, y, z, yaw);
      case 'duplex': return buildDuplex(ch, x, y, z, yaw);
      case 'gas_station': return buildGasStation(ch, x, y, z, yaw);
      case 'warehouse': return buildWarehouse(ch, x, y, z, yaw);
      case 'turret': return buildTurretBuilding(ch, x, y, z, yaw);
      case 'shop': return buildBoutiqueShop(ch, x, y, z, yaw);
      case 'villa': return buildTerracedVilla(ch, x, y, z, yaw);
      case 'civic': return buildDomedCivic(ch, x, y, z, yaw);
      case 'park': return buildPocketPark(ch, x, y, z, yaw);
      default: return buildBoutiqueShop(ch, x, y, z, yaw);
    }
  }

  // ---- 1. ICONIC CIVIC LANDMARKS (Clocktower + Start Archway!) ----
  {
    const tx = 185;
    const tz = -630;
    const ty = track.groundHeightAt(tx, tz);
    const tower = ink.group(getChunk(tx, tz), tx, ty, tz);
    ink.box(tower, 'dfd6c1/ab9f8a', 0, -0.5, 0, 18, 3.0, 18, 0.85, ink.kind.stone);
    ink.box(tower, 'f3e8d2/c7b89c', 0, 11.5, 0, 8.8, 22, 8.8, 1.0, ink.kind.porcelain);
    addTrimAndQuoins(tower, 8.8, 21.0, 8.8, 4);
    ink.box(tower, 'd8ceb8/a39782', 0, 21.0, 0, 9.8, 0.9, 9.8, 0.9, ink.kind.stone);
    ink.box(tower, 'f3e8d2/c7b89c', 0, 25.0, 0, 7.8, 7.2, 7.8, 1.0, ink.kind.porcelain);
    for (let side = 0; side < 4; side++) {
      const a = side * (pi / 2);
      const cf = ink.group(tower, sin(a) * 4.0, 25.2, cos(a) * 4.0);
      cf.rotation.y = a;
      ink.cyl(cf, 'fbf4e3/d6c8ad', 0, 0, 0, 2.35, 2.35, 0.25, 16, 0.95, ink.kind.enamel).rotation.x = pi / 2;
      const h1 = ink.box(cf, '3a313a/221b22', -0.5, 0.4, 0.18, 1.3, 0.22, 0.1, 0.7, ink.kind.ink);
      h1.rotation.z = -0.55;
      const h2 = ink.box(cf, '3a313a/221b22', 0.65, 0.55, 0.18, 1.8, 0.18, 0.1, 0.7, ink.kind.ink);
      h2.rotation.z = 0.62;
    }
    const spire = new T.ConeGeometry(5.8, 10.5, 4);
    spire.rotateY(pi / 4);
    const spMesh = ink.paint(spire, '599487/2d5e58', tower, 1.0, ink.kind.wax);
    spMesh.position.y = 33.8;
    ink.oval(tower, 'f3c548/b87c1e', 0, 39.5, 0, 0.9, 0.9, 0.9, 0.85, null, ink.kind.enamel, 10);
    placed.push({ x: tx, z: tz, r: 16 });
    registerCollider(tx, tz, 9.6, 9.6, 0);

    // Grand Start/Finish Timber & Stone Archway (with physical colliders on its 2 side stone piers!)
    const s0 = track.samples[0];
    const gantry = ink.group(cityRoot);
    gantry.position.copy(s0.pos);
    const gYaw = Math.atan2(s0.tangent.x, s0.tangent.z);
    gantry.rotation.y = gYaw;
    const span = ROAD_HALF_WIDTH + 2.4;
    const gh = 10.6;
    ink.box(gantry, 'd9d0bc/a39782', -span, 1.2, 0, 2.2, 2.4, 2.2, 0.95, ink.kind.stone);
    ink.box(gantry, 'd9d0bc/a39782', span, 1.2, 0, 2.2, 2.4, 2.2, 0.95, ink.kind.stone);
    ink.box(gantry, 'd9a45f/996030', -span, gh * 0.5 + 1.0, 0, 1.25, gh - 1.2, 1.25, 1.0, ink.kind.wood);
    ink.box(gantry, 'd9a45f/996030', span, gh * 0.5 + 1.0, 0, 1.25, gh - 1.2, 1.25, 1.0, ink.kind.wood);
    ink.box(gantry, 'e2b26e/9e6632', 0, gh + 0.3, 0, span * 2 + 2.8, 1.25, 1.1, 1.0, ink.kind.wood);
    ink.box(gantry, 'f6eedb/d0c1a5', 0, gh + 0.32, 0, span * 1.54, 1.85, 1.25, 1.0, ink.kind.porcelain);
    ink.box(gantry, 'df533c/9c222e', 0, gh + 1.32, 0, span * 1.6, 0.32, 1.32, 0.9, ink.kind.wax);
    ink.box(gantry, 'df533c/9c222e', 0, gh - 0.65, 0, span * 1.6, 0.32, 1.32, 0.9, ink.kind.wax);
    for (let i = -11; i <= 11; i++) {
      const col = Math.abs(i) % 2 === 0 ? '3d333c/251e25' : 'df533c/9c222e';
      ink.box(gantry, col, i * 1.15, gh + 0.32, 0, 0.78, 0.78, 1.35, 0.65, ink.kind.enamel);
    }
    ink.join(gantry, true);
    for (const sgn of [-1, 1]) {
      const p = s0.pos.clone().addScaledVector(s0.right, sgn * span);
      registerCollider(p.x, p.z, 2.2, 2.2, gYaw);
    }
  }

  // ---- 2. BREATHABLE, VARIED ARTIST-GRADE STREET-FRONT BUILDINGS ----
  let streetBuildingCount = 0;
  let civicPlaced = 0;

  for (const side of [-1, 1]) {
    let sDist = 36;
    let lotIdx = 0;
    let lastType = '';

    while (sDist < track.totalLen - 36) {
      const idx = Math.floor((sDist / track.totalLen) * track.samples.length) % track.samples.length;
      const samp = track.samples[idx];
      if (samp.isBridge) {
        sDist += 28;
        continue;
      }

      const u = samp.u;
      let pool;
      if (u > 0.77 && u < 0.94) {
        pool = ['skyscraper', 'villa', 'kiosk', 'shop', 'gas_station', 'park', 'turret'];
      } else if (u >= 0.44 && u <= 0.64) {
        pool = ['stall', 'kiosk', 'shop', 'turret', 'villa', 'park', 'duplex'];
      } else if (u >= 0.14 && u <= 0.43) {
        pool = ['duplex', 'turret', 'civic', 'shop', 'kiosk', 'park', 'stall'];
      } else {
        pool = ['shop', 'gas_station', 'warehouse', 'skyscraper', 'stall', 'kiosk', 'duplex', 'villa', 'park'];
      }

      let type = pick(pool);
      if (type === lastType) type = pick(pool);
      if (type === 'civic' && civicPlaced >= 2) type = 'duplex';
      const fp = FOOTPRINTS[type];

      const extraSetback = type === 'kiosk' || type === 'stall' ? rng(0.8, 1.8) : rng(1.4, 3.6);
      const setback = SIDEWALK_OUTER + fp.d * 0.5 + extraSetback;
      const bx = samp.pos.x + samp.right.x * side * setback;
      const bz = samp.pos.z + samp.right.z * side * setback;
      const yaw = Math.atan2(-samp.right.x * side, -samp.right.z * side);
      const radius = Math.hypot(fp.w, fp.d) * 0.46;

      if (isFootprintClear(bx, bz, fp.w, fp.d, yaw, SIDEWALK_OUTER + 0.1) && !overlapsExisting(bx, bz, radius)) {
        const by = Math.max(samp.pos.y + 0.12, track.groundHeightAt(bx, bz, idx));
        placeArchetype(type, bx, by, bz, yaw, true);
        if (type === 'civic') civicPlaced++;
        placed.push({ x: bx, z: bz, r: radius });
        streetBuildingCount++;
        lastType = type;
        lotIdx++;

        const gap = lotIdx % 3 === 0 ? rng(24.0, 36.0) : rng(14.0, 22.0);
        sDist += fp.w + gap;
      } else {
        sDist += 16.0;
      }
    }
  }

  // ---- 3. BREATHABLE BACKGROUND NEIGHBORHOODS & DOWNTOWN SKYSCRAPER CLUSTER (4x World Scale!) ----
  let infillCount = 0;
  {
    const skylineSpots = [
      [-260, -240], [-110, -80], [140, -180], [290, -40], [-290, 210], [-70, 220], [210, 190],
      [-520, -410], [420, -430], [470, 320], [-450, 460],
    ];
    for (const [sx, sz] of skylineSpots) {
      const q = track.sampleClosest(v(sx, 0, sz));
      if (q.absLateral < SIDEWALK_OUTER + 18 || isInCanal(sx, sz, 10)) continue;
      if (!overlapsExisting(sx, sz, 18)) {
        const sy = track.groundHeightAt(sx, sz, q.index);
        buildSkyscraper(getChunk(sx, sz), sx, sy, sz, Math.floor(rng() * 4) * (pi / 2), rng(42, 68), false);
        placed.push({ x: sx, z: sz, r: 18 });
        infillCount++;
      }
    }

    const step = 92.0;
    const bgPool = ['duplex', 'villa', 'warehouse', 'turret', 'shop', 'park', 'skyscraper'];
    for (let gx = -960; gx <= 960; gx += step) {
      for (let gz = -960; gz <= 960; gz += step) {
        const bx = gx + rng(-16, 16);
        const bz = gz + rng(-16, 16);
        if (Math.hypot(bx, bz) > 1020) continue;
        if (isInCanal(bx, bz, 12)) continue;
        if (Math.hypot(bx - 185, bz + 630) < 36) continue;
        if (rng() > 0.36) continue;

        const q = track.sampleClosest(v(bx, 0, bz));
        if (q.absLateral < SIDEWALK_OUTER + 20) continue;

        const isCenter = Math.hypot(bx, bz) < 380;
        const type = isCenter && rng() < 0.28 ? 'skyscraper' : pick(bgPool);
        const fp = FOOTPRINTS[type];
        const yaw = Math.floor(rng() * 4) * (pi / 2) + rng(-0.08, 0.08);
        const radius = Math.hypot(fp.w, fp.d) * 0.52;

        if (!overlapsExisting(bx, bz, radius) && isFootprintClear(bx, bz, fp.w, fp.d, yaw, SIDEWALK_OUTER + 15)) {
          const by = track.groundHeightAt(bx, bz, q.index);
          placeArchetype(type, bx, by, bz, yaw, false);
          placed.push({ x: bx, z: bz, r: radius });
          infillCount++;
        }
      }
    }
  }

  // ---- 4. CITY STREET DRESSING (Streetlamps, Corner Chevrons >>>, Overhead Bunting, Street Trees!) ----
  const buntingFlags = [];
  {
    const N = track.samples.length;
    const flagCols = ['df533c/9c222e', 'efb944/bd7c20', '53b3a4/246d78', 'f5ebd3/cbbba0'];
    const triGeo = ink.geom([-0.58, 0, 0, 0.58, 0, 0, 0, -1.2, 0], [0, 1, 2], [0, 0, 1, 0, 0.5, 1]);

    for (let i = 0; i < N; i += 12) {
      const s = samplesAt(track, i);
      if (s.isBridge) continue;
      const chunk = getChunk(s.pos.x, s.pos.z);

      for (const side of [-1, 1]) {
        if ((i / 12 + (side > 0 ? 1 : 0)) % 2 !== 0) continue;
        const lp = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 3.9));
        const ly = lp.y + 0.24;
        ink.cyl(chunk, '433a44/251f26', lp.x, ly + 2.8, lp.z, 0.12, 0.22, 5.6, 6, 0.8, ink.kind.ink);
        const arm = ink.box(
          chunk,
          '433a44/251f26',
          lp.x - s.right.x * side * 0.6,
          ly + 5.5,
          lp.z - s.right.z * side * 0.6,
          1.3,
          0.14,
          0.14,
          0.72,
          ink.kind.ink
        );
        arm.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
        ink.oval(
          chunk,
          'fce178/d99c28',
          lp.x - s.right.x * side * 1.12,
          ly + 5.2,
          lp.z - s.right.z * side * 1.12,
          0.36,
          0.44,
          0.36,
          0.78,
          null,
          ink.kind.enamel,
          8
        );
      }

      if (Math.abs(s.curvature) > 0.0085) {
        const outSide = s.curvature > 0 ? -1 : 1;
        const cp = s.pos.clone().addScaledVector(s.right, outSide * (ROAD_HALF_WIDTH + 2.75));
        const cy = cp.y + 0.25;
        const signG = ink.group(chunk, cp.x, cy, cp.z);
        signG.rotation.y = Math.atan2(-s.tangent.x, -s.tangent.z);
        ink.cyl(signG, '4a414a/2a242b', 0, 1.1, 0, 0.1, 0.1, 2.2, 6, 0.75, ink.kind.ink);
        ink.box(signG, 'df533c/9c222e', 0, 2.25, 0, 2.5, 1.3, 0.18, 0.95, ink.kind.wax);
        const dir = s.curvature > 0 ? 1 : -1;
        for (const ox of [-0.54, 0.46]) {
          const topBar = ink.box(signG, 'f6eedb/cfc2a8', ox, 2.44, 0.12, 0.8, 0.24, 0.08, 0.65, ink.kind.porcelain);
          topBar.rotation.z = -0.58 * dir;
          const botBar = ink.box(signG, 'f6eedb/cfc2a8', ox, 2.06, 0.12, 0.8, 0.24, 0.08, 0.65, ink.kind.porcelain);
          botBar.rotation.z = 0.58 * dir;
        }
      }

      if (i % 36 === 0) {
        const side = (i / 36) % 2 === 0 ? 1 : -1;
        const tp = s.pos.clone().addScaledVector(s.right, side * (ROAD_HALF_WIDTH + 3.75));
        const ty = tp.y + 0.24;
        ink.box(chunk, 'c7b9a1/8e7f6b', tp.x, ty + 0.4, tp.z, 1.45, 0.8, 1.45, 0.78, ink.kind.stone);
        ink.cyl(chunk, '8e5d38/59341d', tp.x, ty + 1.9, tp.z, 0.18, 0.26, 2.6, 6, 0.75, ink.kind.bark);
        ink.oval(chunk, pick(['6da86f/3b6e49', '88b86d/4d7d43', 'd9a94e/9e6a23']), tp.x, ty + 3.9, tp.z, 1.7, 1.8, 1.7, 0.85, null, ink.kind.wax, 10);
        registerCollider(tp.x, tp.z, 1.5, 1.5, 0);
      }

      // Striped wooden street-circuit barricades + trees/hedges in side-lot gaps (NO flat boxes sticking out of sloped ground!)
      if (i > 18 && i < N - 18 && i % 24 === 0) {
        for (const side of [-1, 1]) {
          const bp = s.pos.clone().addScaledVector(s.right, side * (CORRIDOR_LIMIT - 0.5));
          if (isInCanal(bp.x, bp.z, 3.0)) continue;
          if (!overlapsExisting(bp.x, bp.z, 3.6)) {
            const by = track.groundHeightAt(bp.x, bp.z, i);
            const barG = ink.group(chunk, bp.x, by, bp.z);
            barG.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
            const lotStyle = (i / 24 + (side > 0 ? 1 : 0)) % 3;
            if (lotStyle === 1) {
              ink.cyl(barG, '8e5d38/59341d', side * 5.8, 1.8, -3.2, 0.22, 0.34, 3.4, 6, 0.75, ink.kind.bark);
              ink.oval(barG, pick(['6da86f/3b6e49', '88b86d/4d7d43', 'd9a94e/9e6a23']), side * 5.8, 4.3, -3.2, 2.2, 2.4, 2.2, 0.85, null, ink.kind.wax, 10);
              ink.oval(barG, '6aa167/3a6b42', side * 4.5, 0.9, 3.4, 1.6, 1.1, 1.6, 0.78, null, ink.kind.wax, 8);
            } else if (lotStyle === 2) {
              ink.oval(barG, '4e825a/2a543c', side * 6.0, 3.1, 3.5, 1.0, 3.2, 1.0, 0.82, null, ink.kind.wax, 8);
              ink.oval(barG, '5a8c67/2f5c43', side * 6.0, 2.7, -3.5, 0.9, 2.6, 0.9, 0.82, null, ink.kind.wax, 8);
            }
            ink.box(barG, '9e6638/613a1d', 0, 0.65, -2.2, 0.55, 1.3, 0.24, 0.75, ink.kind.wood);
            ink.box(barG, '9e6638/613a1d', 0, 0.65, 2.2, 0.55, 1.3, 0.24, 0.75, ink.kind.wood);
            for (let st = -2; st <= 2; st++) {
              const col = Math.abs(st) % 2 === 0 ? 'df533c/9c222e' : 'f6eedb/cfc2a8';
              ink.box(barG, col, 0, 1.05, st * 1.15, 0.22, 0.58, 1.15, 0.78, ink.kind.wax);
            }
            if (i % 48 === 0) {
              ink.box(barG, '6aa167/3a6b42', side * 1.6, 0.72, -4.4, 2.2, 1.25, 2.8, 0.72, ink.kind.wax);
              ink.box(barG, '7db56e/477a45', side * 1.6, 0.72, 4.4, 2.2, 1.25, 2.8, 0.72, ink.kind.wax);
            } else if (i % 72 === 24) {
              const pCol = pick(['8bb5cf/537c9c', 'df9e9a/a35c5c', 'dfb870/a67c3b', '8ec4b4/548a7e']);
              const pc = ink.group(barG, side * 4.4, 0.18, 0);
              pc.rotation.y = (i % 2 === 0 ? 0.15 : -0.15);
              ink.box(pc, pCol, 0, 0.85, 0, 2.4, 0.92, 4.8, 0.85, ink.kind.wax);
              ink.box(pc, pCol, 0, 1.62, -0.25, 2.0, 0.78, 2.5, 0.82, ink.kind.wax);
              ink.box(pc, '5ea8a6/2b5e66', 0, 1.60, -0.25, 2.08, 0.52, 2.2, 0.7, ink.kind.enamel);
              for (const wx of [-1.15, 1.15]) {
                for (const wz of [-1.45, 1.45]) {
                  ink.cyl(pc, '38303a/1f1920', wx, 0.45, wz, 0.45, 0.45, 0.35, 10, 0.8, ink.kind.ink).rotation.z = pi / 2;
                }
              }
            }
          }
        }
      }
    }

    // Grounded Festive Bunting Strings spaced across the 6.3km Grand Circuit!
    for (const bi of [22, 58, 240, 480, 720, 960, 1180, 1340]) {
      const s = samplesAt(track, bi);
      const bg = ink.group(cityRoot);
      bg.position.copy(s.pos);
      bg.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      const wireY = 10.6;
      const poleX = ROAD_HALF_WIDTH + CURB_WIDTH + 2.1;

      // Grounded left & right steel-and-stone bunting poles anchored into the sidewalk!
      for (const side of [-1, 1]) {
        ink.box(bg, 'cfc4ae/968b76', side * poleX, 0.45, 0, 0.95, 1.1, 0.95, 0.88, ink.kind.stone);
        ink.cyl(bg, '4a3a42/2b2126', side * poleX, wireY * 0.5 + 0.3, 0, 0.16, 0.24, wireY + 0.6, 8, 0.85, ink.kind.ink);
        ink.oval(bg, 'ebb543/b8741e', side * poleX, wireY + 0.72, 0, 0.28, 0.32, 0.28, 0.75, null, ink.kind.enamel, 7);
      }

      // Segmented catenary cable visibly anchored from left pole top -> sagging gracefully -> right pole top!
      const segs = 12;
      for (let j = 0; j < segs; j++) {
        const f0 = j / segs, f1 = (j + 1) / segs;
        const x0 = -poleX + f0 * (poleX * 2);
        const x1 = -poleX + f1 * (poleX * 2);
        const y0 = wireY - (1 - Math.pow(f0 * 2 - 1, 2)) * 1.35;
        const y1 = wireY - (1 - Math.pow(f1 * 2 - 1, 2)) * 1.35;
        const len = Math.hypot(x1 - x0, y1 - y0) + 0.08;
        const seg = ink.box(bg, '423134/2a1f22', (x0 + x1) * 0.5, (y0 + y1) * 0.5, 0, len, 0.11, 0.11, 0.65, ink.kind.ink);
        seg.rotation.z = Math.atan2(y1 - y0, x1 - x0);
      }

      for (let k = -11; k <= 11; k++) {
        const tNorm = k / 12;
        const fx = tNorm * (poleX - 0.6);
        const sag = -(1 - tNorm * tNorm) * 1.35;
        const fg = ink.group(bg, fx, wireY + sag, 0);
        ink.paint(triGeo.clone(), flagCols[(k + 24) % flagCols.length], fg, 0.72, ink.kind.petal);
        buntingFlags.push({ node: fg, phase: bi * 0.1 + k * 0.45 });
      }
    }
  }

  // ---- 5. DESTRUCTIBLE ROADSIDE PROPS (Market Fruit Crates, Cones, Picket Fences & Cafe Umbrellas!) ----
  // Smash right through them on wide drifts or off-road lines for flying crayon chunks & Free Drive combo score!
  const props = [];
  const propRoot = ink.group(cityRoot);
  {
    const N = track.samples.length;
    const propTypes = ['crates', 'cones', 'cafe', 'fence'];
    for (let i = 20; i < N - 20; i += 18) {
      const s = samplesAt(track, i);
      if (s.isBridge) continue;
      // Avoid crowding directly around Start Archway or ramp decks
      if (i < 16 || i > N - 16) continue;
      const side = ((i / 14) | 0) % 2 === 0 ? 1 : -1;
      const lat = side * (ROAD_HALF_WIDTH + CURB_WIDTH + 1.55);
      const pPos = s.pos.clone().addScaledVector(s.right, lat);
      pPos.y = s.pos.y + lat * s.right.y + 0.28;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);
      const pKind = propTypes[((i / 14) | 0) % propTypes.length];
      const pg = ink.group(propRoot, pPos.x, pPos.y, pPos.z);
      pg.rotation.y = yaw;

      let colorTags = ['gold', 'crimson'];
      let sfx = 'wood';
      let radius = 1.65;

      if (pKind === 'crates') {
        ink.box(pg, 'c99252/8a5a26', -0.45, 0.45, 0, 0.95, 0.9, 0.95, 0.85, ink.kind.wood);
        ink.box(pg, 'd9ab6c/966432', 0.55, 0.45, 0.15, 0.92, 0.88, 0.92, 0.85, ink.kind.wood);
        ink.box(pg, 'b87c42/784b24', 0.05, 1.25, 0.05, 0.86, 0.78, 0.86, 0.85, ink.kind.wood);
        // Bright crayon apples/oranges spilling out on top!
        ink.oval(pg, 'df533c/9c222e', -0.1, 1.72, 0.1, 0.26, 0.24, 0.26, 0.65, null, ink.kind.wax, 7);
        ink.oval(pg, 'f5c847/ba7d1d', 0.22, 1.70, -0.05, 0.24, 0.22, 0.24, 0.65, null, ink.kind.wax, 7);
        colorTags = ['gold', 'crimson'];
        sfx = 'wood';
      } else if (pKind === 'cones') {
        for (const oz of [-0.9, 0.0, 0.9]) {
          ink.box(pg, '38303a/1f1920', 0, 0.06, oz, 0.62, 0.12, 0.62, 0.75, ink.kind.ink);
          ink.cyl(pg, 'ff6e38/b83318', 0, 0.52, oz, 0.08, 0.28, 0.88, 8, 0.88, ink.kind.wax);
          ink.cyl(pg, 'faf3e1/cfc2a8', 0, 0.58, oz, 0.16, 0.21, 0.22, 8, 0.7, ink.kind.porcelain);
        }
        colorTags = ['crimson', 'chalk'];
        sfx = 'plastic';
      } else if (pKind === 'cafe') {
        const umbCol = pick(['df533c/9c222e', '4db3a3/226b76', 'ebb543/b8741e']);
        ink.cyl(pg, '423842/251f26', 0, 0.55, 0, 0.08, 0.12, 1.1, 7, 0.75, ink.kind.ink);
        ink.cyl(pg, 'f6eedb/cfc2a8', 0, 1.05, 0, 0.88, 0.88, 0.12, 12, 0.88, ink.kind.porcelain);
        ink.cyl(pg, 'c99252/8a5a26', 0, 1.95, 0, 0.06, 0.06, 2.2, 6, 0.72, ink.kind.wood);
        const can = new T.ConeGeometry(1.55, 0.68, 8);
        const cm = ink.paint(can, umbCol, pg, 0.92, ink.kind.wax);
        cm.position.y = 2.85;
        colorTags = ['cyan', 'crimson', 'chalk'];
        sfx = 'wood';
        radius = 1.75;
      } else {
        // Crisp white wooden sidewalk picket fence section!
        ink.box(pg, 'f6eedb/cfc2a8', 0, 0.88, 0, 0.14, 0.16, 3.2, 0.78, ink.kind.porcelain);
        ink.box(pg, 'f6eedb/cfc2a8', 0, 0.36, 0, 0.14, 0.16, 3.2, 0.78, ink.kind.porcelain);
        for (let p = -2; p <= 2; p++) {
          ink.box(pg, 'f6eedb/cfc2a8', 0, 0.62, p * 0.7, 0.18, 1.24, 0.22, 0.82, ink.kind.porcelain);
        }
        colorTags = ['chalk', 'gold'];
        sfx = 'wood';
        radius = 1.75;
      }

      props.push({
        node: pg,
        homePos: pPos.clone(),
        homeYaw: yaw,
        pos: pPos.clone(),
        vel: v(),
        rotVel: v(),
        radius,
        kind: pKind,
        colorTags,
        sfx,
        smashed: false,
        flyTimer: 0,
        respawnTimer: 0,
      });
    }
  }

  for (const ch of chunks) {
    if (ch.children.length > 0) ink.join(ch, true);
  }

  function smashProp(prop, vx, vz) {
    if (prop.smashed) return false;
    prop.smashed = true;
    prop.flyTimer = 0.85;
    prop.respawnTimer = 18.0;
    prop.vel.set(vx * 0.65 + (Math.random() - 0.5) * 14, 11 + Math.random() * 8, vz * 0.65 + (Math.random() - 0.5) * 14);
    prop.rotVel.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 16);
    return true;
  }

  function stepProps(dt) {
    for (const pr of props) {
      if (!pr.smashed) continue;
      if (pr.flyTimer > 0) {
        pr.flyTimer -= dt;
        pr.vel.y -= 28 * dt;
        pr.pos.addScaledVector(pr.vel, dt);
        pr.node.position.copy(pr.pos);
        pr.node.rotation.x += pr.rotVel.x * dt;
        pr.node.rotation.y += pr.rotVel.y * dt;
        pr.node.rotation.z += pr.rotVel.z * dt;
        const sc = clamp(pr.flyTimer / 0.35, 0.05, 1.0);
        pr.node.scale.setScalar(sc);
        if (pr.flyTimer <= 0) pr.node.visible = false;
      } else {
        pr.respawnTimer -= dt;
        if (pr.respawnTimer <= 0) {
          pr.smashed = false;
          pr.pos.copy(pr.homePos);
          pr.node.position.copy(pr.homePos);
          pr.node.rotation.set(0, pr.homeYaw, 0);
          pr.node.scale.setScalar(1);
          pr.node.visible = true;
        }
      }
    }
  }

  function resetProps() {
    for (const pr of props) {
      pr.smashed = false;
      pr.flyTimer = 0;
      pr.respawnTimer = 0;
      pr.pos.copy(pr.homePos);
      pr.node.position.copy(pr.homePos);
      pr.node.rotation.set(0, pr.homeYaw, 0);
      pr.node.scale.setScalar(1);
      pr.node.visible = true;
    }
  }

  // ---- Sky Life: Gliding Paper Birds & Drifting Pastel Cloud Puffs above Bellview Town! ----
  const skyBirds = [];
  for (let i = 0; i < 14; i++) {
    const birdG = ink.group(cityRoot);
    const wingGeo = new T.BoxGeometry(1.85, 0.08, 0.48);
    const leftW = ink.paint(wingGeo, '3d3138/21191e', birdG, 0.4, ink.kind.ink);
    leftW.position.x = -0.85;
    const rightW = ink.paint(wingGeo, '3d3138/21191e', birdG, 0.4, ink.kind.ink);
    rightW.position.x = 0.85;
    const r = 110 + (i % 5) * 65;
    skyBirds.push({
      node: birdG,
      leftW,
      rightW,
      cx: (i % 3 - 1) * 180,
      cz: 220 + (i % 4) * 170,
      y: 44 + (i % 5) * 14,
      radius: r,
      speed: 0.14 + (i % 4) * 0.045,
      phase: i * 1.37,
    });
  }

  function animate(t) {
    for (const f of buntingFlags) {
      f.node.rotation.x = sin(t * 4.5 + f.phase) * 0.25 + 0.1;
    }
    for (const b of skyBirds) {
      const a = t * b.speed + b.phase;
      const nx = b.cx + cos(a) * b.radius;
      const nz = b.cz + sin(a) * b.radius;
      b.node.position.set(nx, b.y + sin(t * 1.1 + b.phase) * 2.2, nz);
      b.node.rotation.y = -a + Math.PI;
      const flap = sin(t * 7.8 + b.phase * 2.1) * 0.48;
      b.leftW.rotation.z = flap;
      b.rightW.rotation.z = -flap;
    }
  }

  function dispose() {
    ink.scene.remove(cityRoot);
  }

  return {
    buildingCount: streetBuildingCount + infillCount + 1,
    streetBuildingCount,
    infillCount,
    colliders,
    props,
    smashProp,
    stepProps,
    resetProps,
    animate,
    dispose,
  };
}

function samplesAt(track, i) {
  const N = track.samples.length;
  return track.samples[((i % N) + N) % N];
}

function makePrismRoof(w, h, d, ridgeAlongX = true) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pos = ridgeAlongX
    ? [
        -hw, 0, hd,  hw, 0, hd,  hw, h, 0,   -hw, 0, hd,  hw, h, 0,  -hw, h, 0,
         hw, 0, -hd, -hw, 0, -hd, -hw, h, 0,  hw, 0, -hd, -hw, h, 0,  hw, h, 0,
        -hw, 0, -hd, -hw, 0, hd, -hw, h, 0,
         hw, 0, hd,   hw, 0, -hd, hw, h, 0,
      ]
    : [
         hw, 0, hd,   hw, 0, -hd, 0, h, -hd,  hw, 0, hd,  0, h, -hd,  0, h, hd,
        -hw, 0, -hd, -hw, 0, hd,  0, h, hd,  -hw, 0, -hd, 0, h, hd,   0, h, -hd,
        -hw, 0, hd,   hw, 0, hd,  0, h, hd,
         hw, 0, -hd, -hw, 0, -hd, 0, h, -hd,
      ];
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

function makeSawtoothRoof(w, h, d) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const pos = [
    -hw, h, hd,  hw, 0, hd,  hw, 0, -hd,
    -hw, h, hd,  hw, 0, -hd, -hw, h, -hd,
    -hw, 0, -hd, -hw, 0, hd, -hw, h, hd,
    -hw, 0, -hd, -hw, h, hd, -hw, h, -hd,
    -hw, 0, hd,  hw, 0, hd,  -hw, h, hd,
     hw, 0, -hd, -hw, 0, -hd, -hw, h, -hd,
  ];
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}
