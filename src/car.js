// Artist-Crafted Stylized Crayon Rally Cars (~1.46x arcade scale) + Distinct Class Stats + Graphite Ghost Car
// Sculpted multi-part automotive craft: tapered aerodynamic noses, recessed headlight buckets, curved fender haunches,
// hood vents/scoops, sculpted A/B/C roof pillars with diagonal white crayon glass sheen, interior roll cages,
// finned rear diffusers, multi-element swan-neck & bi-plane wings, racing number roundels, deep-dish rims with
// colored brake calipers, and exhaust gear-shift backfire pops!
import { T, pi, sin, cos, v } from './math.js';

export const CAR_PRESETS = [
  {
    id: 'coupe',
    style: 'coupe',
    name: 'Apex GT Fastback #7',
    shortName: 'Apex GT Fastback',
    tagline: 'Widebody aerodynamic fastback · Highest top speed',
    body: 'e34f39/9e1f2c',
    stripe: 'f7eed8/ccbda2',
    accent: 'f5c847/ba7d1d',
    caliper: 'ff5a42/b51d24',
    helmet: 'f7eed8/ccbda2',
    swatch: '#e34f39',
    stats: { topSpeed: 9.5, accel: 8.2, driftControl: 8.2, weight: 6.8 },
    tuning: { topSpeedMult: 1.06, accelMult: 0.99, driftMult: 1.02, gripMult: 1.02, weightMass: 1.06 },
  },
  {
    id: 'hatch',
    style: 'hatch',
    name: 'Group-B Rally Legend #12',
    shortName: 'Group-B Legend',
    tagline: 'Wedge widebody rally icon · Blistering launch & drifts',
    body: '3cb8a6/1b6c78',
    stripe: 'f7eed8/ccbda2',
    accent: 'e34f39/9e1f2c',
    caliper: 'f5c847/ba7d1d',
    helmet: 'f5c847/ba7d1d',
    swatch: '#3cb8a6',
    stats: { topSpeed: 8.4, accel: 9.6, driftControl: 9.3, weight: 6.0 },
    tuning: { topSpeedMult: 0.985, accelMult: 1.11, driftMult: 1.13, gripMult: 1.06, weightMass: 0.94 },
  },
  {
    id: 'roadster',
    style: 'roadster',
    name: 'Vintage GP Speedster #4',
    shortName: 'GP Speedster',
    tagline: 'Open-cockpit grand prix racer · Razor-sharp drift control',
    body: 'f0b83e/b87418',
    stripe: '3f3142/241a26',
    accent: 'e34f39/9e1f2c',
    caliper: 'e34f39/9e1f2c',
    helmet: '3cb8a6/1b6c78',
    swatch: '#f0b83e',
    stats: { topSpeed: 8.8, accel: 8.8, driftControl: 9.8, weight: 5.0 },
    tuning: { topSpeedMult: 1.015, accelMult: 1.05, driftMult: 1.20, gripMult: 1.10, weightMass: 0.82 },
  },
  {
    id: 'van',
    style: 'van',
    name: 'Dakar Baja Trophy #9',
    shortName: 'Dakar Baja Truck',
    tagline: 'Long-travel desert truck · Heavyweight ramming power',
    body: '6d7cd1/3d458a',
    stripe: 'f7eed8/ccbda2',
    accent: 'f5c847/ba7d1d',
    caliper: '3cb8a6/1b6c78',
    helmet: 'e34f39/9e1f2c',
    swatch: '#6d7cd1',
    stats: { topSpeed: 8.2, accel: 8.6, driftControl: 7.4, weight: 9.8 },
    tuning: { topSpeedMult: 0.975, accelMult: 1.04, driftMult: 0.93, gripMult: 0.98, weightMass: 1.52 },
  },
  // High-contrast AI rival liveries
  {
    id: 'coral_hatch',
    style: 'hatch',
    name: 'Tangerine Turbo #21',
    shortName: 'Group-B Legend',
    tagline: 'AI Rival',
    body: 'f0803a/ad461c',
    stripe: 'f7eed8/ccbda2',
    accent: '3cb8a6/1b6c78',
    caliper: 'f5c847/ba7d1d',
    helmet: 'f7eed8/ccbda2',
    swatch: '#f0803a',
    stats: { topSpeed: 8.4, accel: 9.2, driftControl: 9.0, weight: 6.2 },
    tuning: { topSpeedMult: 1.0, accelMult: 1.05, driftMult: 1.08, gripMult: 1.04, weightMass: 0.96 },
  },
  {
    id: 'sage_coupe',
    style: 'coupe',
    name: 'Emerald Apex #3',
    shortName: 'Apex GT Fastback',
    tagline: 'AI Rival',
    body: '56b368/297041',
    stripe: 'f5c847/ba7d1d',
    accent: 'f7eed8/ccbda2',
    caliper: 'e34f39/9e1f2c',
    helmet: 'e34f39/9e1f2c',
    swatch: '#56b368',
    stats: { topSpeed: 9.2, accel: 8.2, driftControl: 8.2, weight: 6.8 },
    tuning: { topSpeedMult: 1.03, accelMult: 1.0, driftMult: 1.02, gripMult: 1.02, weightMass: 1.04 },
  },
];

// Cozy everyday civilian car liveries cruising Bellview Town during Free City Drive
export const TRAFFIC_PRESETS = [
  { id: 'civ_cream_hatch', style: 'hatch', name: 'Town Commuter', body: 'ede2c8/bab096', stripe: 'd4cab0/a39982', accent: '4db3a3/226b76', caliper: '88828a/4f4a52', helmet: '7a6a5e/4a3d36', swatch: '#cfc3a9' },
  { id: 'civ_sky_coupe', style: 'coupe', name: 'Sky Sedan', body: '8bb5cf/537c9c', stripe: 'e8eef2/b5c2cc', accent: 'ebb543/b8741e', caliper: '88828a/4f4a52', helmet: '423842/251f26', swatch: '#8bb5cf' },
  { id: 'civ_olive_van', style: 'van', name: 'Bakery Delivery', body: '93ab7b/5c754a', stripe: 'f5ebd3/c7b89c', accent: 'df533c/9c222e', caliper: '88828a/4f4a52', helmet: '8f5830/573118', swatch: '#93ab7b' },
  { id: 'civ_rose_roadster', style: 'roadster', name: 'Sunday Cruiser', body: 'de9ea3/a3606a', stripe: 'f5ebd3/c7b89c', accent: 'f5c847/ba7d1d', caliper: '88828a/4f4a52', helmet: 'f5ebd3/c7b89c', swatch: '#de9ea3' },
  { id: 'civ_ochre_van', style: 'van', name: 'Market Van', body: 'dfb870/a67c3b', stripe: 'f6eedb/cfc2a8', accent: '5d7b8c/354e61', caliper: '88828a/4f4a52', helmet: '5d7b8c/354e61', swatch: '#dfb870' },
  { id: 'civ_slate_hatch', style: 'hatch', name: 'City Hatch', body: '8e94ad/5b607a', stripe: 'd8dce6/a6acc0', accent: 'e88246/ad461c', caliper: '88828a/4f4a52', helmet: '423842/251f26', swatch: '#8e94ad' },
  { id: 'civ_terracotta_coupe', style: 'coupe', name: 'Terracotta Coupe', body: 'cf7b5d/914933', stripe: 'f5ebd3/c7b89c', accent: '599487/2d5e58', caliper: '88828a/4f4a52', helmet: 'f5ebd3/c7b89c', swatch: '#cf7b5d' },
  { id: 'civ_mint_van', style: 'van', name: 'Florist Truck', body: '8ec4b4/548a7e', stripe: 'f6eedb/cfc2a8', accent: 'f5c847/ba7d1d', caliper: '88828a/4f4a52', helmet: 'df533c/9c222e', swatch: '#8ec4b4' },
];

export const CAR_SCALE = 1.46;
export const WHEEL_RADIUS = 0.44 * CAR_SCALE;

function extrudeSideProfile(shape, width, bevel = 0.1) {
  const depth = Math.max(0.1, width - bevel * 2);
  const geo = new T.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-pi / 2);
  geo.computeVertexNormals();
  return geo;
}

// Helper: diagonal hand-drawn white crayon glass sheen streaks across a windshield!
function addGlassSheen(ink, parent, y, z, w, rotX, isFront = true) {
  const sg = ink.group(parent, 0, y, z + (isFront ? 0.085 : -0.095));
  sg.rotation.x = rotX;
  const s1 = ink.box(sg, 'fbf6ea/dcd2be', -w * 0.22, 0.02, 0, 0.14, 0.42, 0.04, 0.35, ink.kind.porcelain);
  s1.rotation.z = -0.35;
  const s2 = ink.box(sg, 'fbf6ea/dcd2be', -w * 0.06, -0.02, 0, 0.07, 0.34, 0.04, 0.3, ink.kind.porcelain);
  s2.rotation.z = -0.35;
}

// Helper: painted racing number roundel with crisp ink number stroke on doors or hood!
function addNumberRoundel(ink, parent, x, y, z, rotY = 0, rotX = 0, radius = 0.3) {
  const rg = ink.group(parent, x, y, z);
  rg.rotation.set(rotX, rotY, 0, 'YXZ');
  const disc = ink.cyl(rg, 'faf3e1/cfc2a8', 0, 0, 0, radius, radius, 0.05, 14, 0.78, ink.kind.porcelain);
  disc.rotation.x = pi / 2;
  // Crisp stylized racing digit bar inside the roundel
  ink.box(rg, '382e36/1f1920', 0, 0.01, 0.032, radius * 0.38, radius * 1.05, 0.025, 0.5, ink.kind.ink);
  ink.box(rg, '382e36/1f1920', -radius * 0.16, radius * 0.36, 0.032, radius * 0.58, radius * 0.24, 0.025, 0.45, ink.kind.ink);
}

// Helper: interior tubular roll cage visible cleanly through tinted windows!
function addInteriorCage(ink, parent, yBot, yTop, zFront, zRear, halfW, col = 'f5c847/ba7d1d') {
  for (const sx of [-halfW, halfW]) {
    const post = ink.cyl(parent, col, sx, (yBot + yTop) * 0.5, zRear, 0.04, 0.04, yTop - yBot, 6, 0.55, ink.kind.enamel);
    post.rotation.x = -0.15;
    const roofRail = ink.cyl(parent, col, sx, yTop - 0.06, (zFront + zRear) * 0.5, 0.038, 0.038, Math.abs(zFront - zRear), 6, 0.5, ink.kind.enamel);
    roofRail.rotation.x = pi / 2;
  }
  const cross = ink.cyl(parent, col, 0, yTop - 0.08, zRear, 0.042, 0.042, halfW * 2, 6, 0.55, ink.kind.enamel);
  cross.rotation.z = pi / 2;
  const diag = ink.cyl(parent, col, 0, (yBot + yTop) * 0.5, zRear - 0.02, 0.038, 0.038, Math.hypot(halfW * 1.8, yTop - yBot), 6, 0.5, ink.kind.enamel);
  diag.rotation.z = 0.85;
}

export function buildCar(ink, preset) {
  const root = ink.group(ink.scene);
  const tiltFrame = ink.group(root);
  const scaled = ink.group(tiltFrame);
  scaled.scale.setScalar(CAR_SCALE);

  const body = ink.group(scaled);
  const style = preset.style || 'coupe';
  const caliperCol = preset.caliper || 'ff5a42/b51d24';
  const isTruck = style === 'van';

  let helmet;
  let scarf = null;
  let rearZ = -2.14;
  let frontZ = 2.16;
  let wheelBaseFront = 1.28;
  let wheelBaseRear = -1.24;
  let rideLift = isTruck ? 0.16 : 0;

  if (style === 'coupe') {
    // =========================================================================
    // 1. APEX GT FASTBACK — Low sculpted widebody sports coupe, tapered nose,
    //    hood NACA vents, sculpted A/B/C pillars, louvers & swan-neck GT wing!
    // =========================================================================
    const lower = new T.Shape();
    lower.moveTo(-2.02, 0.30);
    lower.lineTo(1.94, 0.28);
    lower.quadraticCurveTo(2.22, 0.36, 2.12, 0.62);
    lower.quadraticCurveTo(1.78, 0.84, 0.92, 0.92);
    lower.lineTo(-1.86, 0.96);
    lower.quadraticCurveTo(-2.12, 0.88, -2.02, 0.30);
    ink.paint(extrudeSideProfile(lower, 1.94, 0.11), preset.body, body, 1.28, ink.kind.wax);

    // Tapered aerodynamic front nose cone fairing + chin splitter + side dive-plane canards!
    const nose = ink.box(body, preset.body, 0, 0.50, 2.02, 1.62, 0.34, 0.42, 1.0, ink.kind.wax);
    nose.rotation.x = 0.22;
    ink.box(body, '38303a/1f1920', 0, 0.22, 2.18, 2.10, 0.09, 0.44, 0.92, ink.kind.ink);
    for (const sx of [-1, 1]) {
      const canard = ink.box(body, preset.accent, sx * 1.02, 0.42, 1.96, 0.18, 0.06, 0.36, 0.85, ink.kind.wax);
      canard.rotation.z = sx * 0.22;
    }

    // Recessed twin dark headlight buckets + glowing projector lenses + amber side markers!
    for (const sx of [-0.66, 0.66]) {
      ink.box(body, '38303a/1f1920', sx, 0.60, 2.16, 0.52, 0.22, 0.14, 0.88, ink.kind.ink);
      ink.box(body, 'fff08a/d99b2a', sx * 0.96, 0.60, 2.22, 0.34, 0.14, 0.07, 0.82, ink.kind.enamel);
      ink.box(body, 'f5a236/b86214', sx * 1.22, 0.60, 2.21, 0.12, 0.13, 0.07, 0.72, ink.kind.enamel);
    }

    // Sculpted fastback cabin greenhouse with crisp aerodynamic rake, A/B/C pillars & diagonal crayon glass sheen!
    const cab = new T.Shape();
    cab.moveTo(-1.54, 0.88);
    cab.lineTo(0.84, 0.88);
    cab.lineTo(0.24, 1.48);
    cab.lineTo(-0.76, 1.48);
    cab.quadraticCurveTo(-1.26, 1.34, -1.54, 0.88);
    ink.paint(extrudeSideProfile(cab, 1.48, 0.08), preset.body, body, 1.22, ink.kind.wax);

    const ws = ink.box(body, '5ea8a6/2b5e66', 0, 1.22, 0.62, 1.38, 0.68, 0.14, 0.9, ink.kind.enamel);
    ws.rotation.x = -0.785;
    addGlassSheen(ink, body, 1.24, 0.67, 1.34, -0.785, true);

    const rw = ink.box(body, '5ea8a6/2b5e66', 0, 1.24, -1.20, 1.34, 0.56, 0.16, 0.9, ink.kind.enamel);
    rw.rotation.x = 0.74;
    for (let lv = 0; lv < 4; lv++) {
      const lMesh = ink.box(body, '38303a/1f1920', 0, 1.42 - lv * 0.12, -1.04 - lv * 0.14, 1.24, 0.045, 0.14, 0.72, ink.kind.ink);
      lMesh.rotation.x = 0.26;
    }
    ink.box(body, '5ea8a6/2b5e66', 0, 1.18, -0.26, 1.60, 0.36, 1.12, 0.85, ink.kind.enamel);
    // Crisp dark A- & B-pillars + visible tubular interior roll cage!
    for (const sx of [-0.74, 0.74]) {
      const aPil = ink.box(body, '38303a/1f1920', sx, 1.22, 0.61, 0.08, 0.72, 0.09, 0.65, ink.kind.ink);
      aPil.rotation.x = -0.785;
      ink.box(body, '38303a/1f1920', sx, 1.19, -0.32, 0.08, 0.40, 0.09, 0.6, ink.kind.ink);
    }
    addInteriorCage(ink, body, 0.92, 1.40, 0.12, -0.68, 0.58, preset.accent);

    // Muscular widebody fender haunches + sculpted side air intakes + aero skirts + side mirrors!
    for (const sx of [-1, 1]) {
      ink.oval(body, preset.body, sx * 0.98, 0.54, wheelBaseFront, 0.26, 0.46, 0.68, 0.98, null, ink.kind.wax, 12);
      ink.oval(body, preset.body, sx * 1.06, 0.60, wheelBaseRear, 0.32, 0.52, 0.78, 1.0, null, ink.kind.wax, 12);
      // Dark sculpted side aero intake duct ahead of rear wheel!
      ink.box(body, '38303a/1f1920', sx * 1.00, 0.58, -0.46, 0.14, 0.28, 0.46, 0.8, ink.kind.ink);
      ink.box(body, preset.accent, sx * 1.04, 0.25, 0, 0.16, 0.12, 1.88, 0.82, ink.kind.wax);
      ink.box(body, preset.body, sx * 0.96, 1.00, 0.46, 0.28, 0.14, 0.20, 0.85, ink.kind.wax);
      // Side door racing number roundels!
      addNumberRoundel(ink, body, sx * 1.02, 0.64, 0.16, sx > 0 ? pi / 2 : -pi / 2, 0, 0.25);
    }

    // Dual hood heat extractor louvers + twin offset GT racing stripes + hood roundel!
    for (const hx of [-0.42, 0.42]) {
      ink.box(body, '38303a/1f1920', hx, 0.90, 1.28, 0.32, 0.08, 0.52, 0.8, ink.kind.ink);
    }
    ink.box(body, preset.stripe, -0.18, 0.91, 1.24, 0.15, 0.04, 1.48, 0.62, ink.kind.porcelain);
    ink.box(body, preset.stripe, 0.18, 0.91, 1.24, 0.15, 0.04, 1.48, 0.62, ink.kind.porcelain);
    ink.box(body, preset.stripe, -0.18, 1.50, -0.32, 0.15, 0.04, 0.96, 0.62, ink.kind.porcelain);
    ink.box(body, preset.stripe, 0.18, 1.50, -0.32, 0.15, 0.04, 0.96, 0.62, ink.kind.porcelain);

    // Multi-Element Swan-Neck GT Rear Wing with curved uprights & big endplates!
    const mainPlane = ink.box(body, preset.body, 0, 1.38, -1.86, 2.12, 0.09, 0.38, 1.1, ink.kind.wax);
    mainPlane.rotation.x = 0.12;
    const upperFlap = ink.box(body, preset.accent, 0, 1.50, -2.02, 2.08, 0.06, 0.20, 0.95, ink.kind.wax);
    upperFlap.rotation.x = 0.28;
    for (const sx of [-1.06, 1.06]) {
      ink.box(body, preset.accent, sx, 1.42, -1.90, 0.08, 0.42, 0.60, 0.98, ink.kind.wax);
    }
    for (const sx of [-0.52, 0.52]) {
      const swan = ink.box(body, '38303a/1f1920', sx, 1.18, -1.78, 0.09, 0.54, 0.16, 0.85, ink.kind.ink);
      swan.rotation.x = -0.28;
      ink.box(body, '38303a/1f1920', sx, 1.46, -1.82, 0.09, 0.08, 0.28, 0.78, ink.kind.ink);
    }

    rearZ = -2.20;
    frontZ = 2.24;
    helmet = ink.group(body, -0.24, 1.08, -0.16);
  } else if (style === 'hatch') {
    // =========================================================================
    // 2. GROUP-B RALLY LEGEND — Blistered box-fender wedge, quad rally light pod,
    //    sculpted roof scoop, bi-plane wing, mudflaps & rally livery!
    // =========================================================================
    const lower = new T.Shape();
    lower.moveTo(-1.90, 0.34);
    lower.lineTo(1.90, 0.32);
    lower.lineTo(2.04, 0.68);
    lower.lineTo(1.64, 0.92);
    lower.lineTo(-1.88, 0.96);
    lower.closePath();
    ink.paint(extrudeSideProfile(lower, 1.98, 0.09), preset.body, body, 1.28, ink.kind.wax);

    const cab = new T.Shape();
    cab.moveTo(-1.78, 0.92);
    cab.lineTo(0.86, 0.90);
    cab.lineTo(0.32, 1.56);
    cab.lineTo(-1.48, 1.56);
    cab.closePath();
    ink.paint(extrudeSideProfile(cab, 1.62, 0.07), preset.body, body, 1.22, ink.kind.wax);

    const ws = ink.box(body, '5ea8a6/2b5e66', 0, 1.23, 0.58, 1.46, 0.56, 0.12, 0.9, ink.kind.enamel);
    ws.rotation.x = -0.58;
    addGlassSheen(ink, body, 1.23, 0.58, 1.40, -0.58, true);
    const rw = ink.box(body, '5ea8a6/2b5e66', 0, 1.24, -1.66, 1.44, 0.52, 0.12, 0.9, ink.kind.enamel);
    rw.rotation.x = 0.34;
    ink.box(body, '5ea8a6/2b5e66', 0, 1.24, -0.56, 1.68, 0.42, 1.74, 0.85, ink.kind.enamel);
    addInteriorCage(ink, body, 0.94, 1.48, 0.25, -1.25, 0.64, 'f5c847/ba7d1d');

    // Blistered Group-B widebody box fenders with dark brake-cooling side vents + rally diagonal livery!
    for (const sx of [-1, 1]) {
      ink.box(body, preset.body, sx * 1.04, 0.60, wheelBaseFront, 0.38, 0.52, 1.18, 1.02, ink.kind.wax);
      ink.box(body, preset.body, sx * 1.08, 0.64, wheelBaseRear, 0.42, 0.56, 1.26, 1.04, ink.kind.wax);
      ink.box(body, '38303a/1f1920', sx * 1.12, 0.62, -0.66, 0.12, 0.34, 0.22, 0.8, ink.kind.ink);
      // Angled racing stripe + side door number roundel!
      ink.box(body, preset.stripe, sx * 1.06, 0.54, 0.04, 0.08, 0.22, 1.42, 0.7, ink.kind.porcelain);
      ink.box(body, preset.accent, sx * 1.07, 0.38, 0.04, 0.08, 0.12, 1.42, 0.68, ink.kind.wax);
      ink.box(body, preset.accent, sx * 0.96, 1.06, 0.44, 0.26, 0.16, 0.18, 0.85, ink.kind.wax);
      addNumberRoundel(ink, body, sx * 1.08, 0.68, 0.06, sx > 0 ? pi / 2 : -pi / 2, 0, 0.26);
    }

    // Sculpted Roof Cold-Air Scoop + Hood Vent + Bi-Plane Rally Wing!
    ink.box(body, preset.stripe, 0, 1.64, 0.02, 0.62, 0.22, 0.72, 0.88, ink.kind.porcelain);
    ink.box(body, '38303a/1f1920', 0, 1.64, 0.38, 0.50, 0.14, 0.08, 0.75, ink.kind.ink);
    ink.box(body, '38303a/1f1920', 0, 0.94, 1.24, 0.84, 0.08, 0.46, 0.82, ink.kind.ink);
    ink.box(body, preset.stripe, 0, 0.95, 1.22, 0.46, 0.04, 1.24, 0.65, ink.kind.porcelain);

    // Bi-Plane Rally Roof Wing + Rear Deck Gurney Lip
    const topWing = ink.box(body, preset.accent, 0, 1.70, -1.72, 1.98, 0.12, 0.54, 1.1, ink.kind.wax);
    topWing.rotation.x = 0.20;
    const midWing = ink.box(body, preset.body, 0, 1.46, -1.78, 1.88, 0.08, 0.34, 0.95, ink.kind.wax);
    midWing.rotation.x = 0.14;
    for (const sx of [-0.98, 0.98]) {
      ink.box(body, preset.body, sx, 1.58, -1.74, 0.10, 0.44, 0.62, 0.98, ink.kind.wax);
    }
    ink.box(body, preset.accent, 0, 1.02, -1.92, 1.86, 0.10, 0.26, 0.92, ink.kind.wax);

    // Iconic Front Quad Circular Rally Fog-Light Pod + Recessed Square Headlights!
    ink.box(body, '38303a/1f1920', 0, 0.76, 2.04, 1.30, 0.32, 0.22, 0.9, ink.kind.ink);
    for (const fx of [-0.46, -0.15, 0.15, 0.46]) {
      const housing = ink.cyl(body, 'f3e8d2/c3b498', fx, 0.76, 2.13, 0.15, 0.15, 0.14, 10, 0.85, ink.kind.porcelain);
      housing.rotation.x = pi / 2;
      const lens = ink.cyl(body, 'fff08a/d4972a', fx, 0.76, 2.18, 0.12, 0.12, 0.08, 10, 0.8, ink.kind.enamel);
      lens.rotation.x = pi / 2;
    }
    for (const sx of [-0.74, 0.74]) {
      ink.box(body, '38303a/1f1920', sx, 0.58, 2.04, 0.44, 0.24, 0.14, 0.85, ink.kind.ink);
      ink.box(body, 'fff08a/d4972a', sx, 0.58, 2.10, 0.34, 0.17, 0.08, 0.82, ink.kind.enamel);
    }

    rearZ = -2.06;
    frontZ = 2.14;
    helmet = ink.group(body, -0.24, 1.15, -0.04);
  } else if (style === 'roadster') {
    // =========================================================================
    // 3. VINTAGE GRAND PRIX SPEEDSTER — Curvaceous torpedo body, recessed chrome
    //    radiator intake grille, exposed side pipes, twin roll hoops & driver scarf!
    // =========================================================================
    const hull = new T.Shape();
    hull.moveTo(-1.98, 0.34);
    hull.lineTo(1.96, 0.30);
    hull.quadraticCurveTo(2.26, 0.50, 2.08, 0.78);
    hull.quadraticCurveTo(1.48, 1.00, 0.62, 0.98);
    hull.lineTo(-0.82, 0.92);
    hull.quadraticCurveTo(-1.46, 1.08, -2.04, 0.84);
    hull.quadraticCurveTo(-2.14, 0.58, -1.98, 0.34);
    ink.paint(extrudeSideProfile(hull, 1.82, 0.15), preset.body, body, 1.28, ink.kind.wax);

    // Classic Recessed Oval Chrome Radiator Intake Grille with Vertical Slats!
    const grilleRim = ink.oval(body, 'f6eedb/cfc2a8', 0, 0.58, 2.16, 0.58, 0.28, 0.12, 0.95, null, ink.kind.porcelain, 14);
    grilleRim.scale.set(1, 1, 0.8);
    ink.oval(body, '38303a/1f1920', 0, 0.58, 2.20, 0.48, 0.21, 0.08, 0.85, null, ink.kind.ink, 12);
    for (let gx = -0.32; gx <= 0.32; gx += 0.16) {
      ink.box(body, 'f6eedb/cfc2a8', gx, 0.58, 2.23, 0.04, 0.36, 0.05, 0.6, ink.kind.porcelain);
    }

    // Sweeping Teardrop Fenders + Chrome Exposed Side-Exit Exhaust Pipes + Hood Louvers!
    for (const sx of [-1, 1]) {
      ink.oval(body, preset.body, sx * 0.96, 0.60, wheelBaseFront, 0.30, 0.45, 0.82, 1.0, null, ink.kind.wax, 12);
      ink.oval(body, preset.body, sx * 0.98, 0.62, wheelBaseRear, 0.34, 0.50, 0.88, 1.0, null, ink.kind.wax, 12);
      // Exposed gleaming chrome side exhaust pipe + dark collector header tubes!
      const sp = ink.cyl(body, 'ebe4d3/b0a58e', sx * 1.04, 0.34, -0.08, 0.10, 0.10, 1.72, 10, 0.88, ink.kind.porcelain);
      sp.rotation.x = pi / 2;
      ink.cyl(body, '38303a/1f1920', sx * 1.04, 0.34, -0.96, 0.08, 0.08, 0.14, 8, 0.7, ink.kind.ink).rotation.x = pi / 2;
      for (const hz of [0.35, 0.55, 0.75]) {
        ink.box(body, 'ebe4d3/b0a58e', sx * 0.96, 0.48, hz, 0.24, 0.07, 0.07, 0.7, ink.kind.porcelain);
      }
      // Classic round vintage side headlights perched on fenders!
      const hCup = ink.cyl(body, preset.body, sx * 0.74, 0.76, 1.94, 0.22, 0.16, 0.34, 12, 0.92, ink.kind.wax);
      hCup.rotation.x = pi / 2;
      const hBezel = ink.cyl(body, 'f6eedb/cfc2a8', sx * 0.74, 0.76, 2.10, 0.23, 0.23, 0.08, 12, 0.85, ink.kind.porcelain);
      hBezel.rotation.x = pi / 2;
      const hLens = ink.cyl(body, 'fff08a/d4972a', sx * 0.74, 0.76, 2.14, 0.19, 0.19, 0.06, 12, 0.8, ink.kind.enamel);
      hLens.rotation.x = pi / 2;
      addNumberRoundel(ink, body, sx * 0.96, 0.64, 0.0, sx > 0 ? pi / 2 : -pi / 2, 0, 0.27);
    }

    // Stitched Leather Open Cockpit + Twin Bucket Seats + Twin Sculpted Chrome Roll Hoops!
    ink.box(body, '3d323a/221b22', 0, 0.88, -0.28, 1.42, 0.22, 1.28, 0.85, ink.kind.ink);
    for (const sx of [-0.36, 0.36]) {
      ink.box(body, '9e5d3a/61341e', sx, 1.06, -0.74, 0.52, 0.56, 0.18, 0.85, ink.kind.wood);
      const hoop = ink.paint(new T.TorusGeometry(0.28, 0.055, 7, 14, pi), 'f6eedb/cfc2a8', body, 0.9, ink.kind.porcelain);
      hoop.position.set(sx, 1.22, -0.88);
    }
    // Aero driver headrest fairing hump!
    ink.oval(body, preset.body, -0.36, 1.04, -1.32, 0.34, 0.28, 0.62, 0.95, null, ink.kind.wax, 12);

    // Raked Split Aero Windscreen with Chrome Frame + Diagonal Glass Sheen!
    const ws = ink.box(body, '68b5b0/326a70', 0, 1.12, 0.44, 1.46, 0.40, 0.08, 0.9, ink.kind.enamel);
    ws.rotation.x = -0.54;
    addGlassSheen(ink, body, 1.12, 0.44, 1.40, -0.54, true);
    ink.box(body, 'f6eedb/cfc2a8', 0, 1.29, 0.34, 1.54, 0.07, 0.08, 0.82, ink.kind.porcelain);
    ink.box(body, 'f6eedb/cfc2a8', 0, 1.12, 0.44, 0.06, 0.42, 0.09, 0.72, ink.kind.porcelain).rotation.x = -0.54;

    // Bold Grand Prix center stripe + leather hood straps + hood number roundel!
    ink.box(body, preset.stripe, 0, 1.01, 1.28, 0.46, 0.04, 1.46, 0.65, ink.kind.porcelain);
    addNumberRoundel(ink, body, 0, 1.03, 1.24, 0, -pi / 2, 0.36);

    helmet = ink.group(body, -0.36, 1.16, -0.36);
    scarf = ink.box(helmet, preset.accent, 0, -0.06, -0.48, 0.20, 0.08, 0.82, 0.78, ink.kind.petal);

    rearZ = -2.22;
    frontZ = 2.24;
  } else {
    // =========================================================================
    // 4. DAKAR BAJA TROPHY TRUCK — Long-travel desert stance, rugged bullbar,
    //    tubular bed cage, dual angled spare mud tires & 4-pod roof lightbar!
    // =========================================================================
    const lower = new T.Shape();
    lower.moveTo(-1.98, 0.46);
    lower.lineTo(1.98, 0.46);
    lower.lineTo(2.04, 1.06);
    lower.lineTo(1.16, 1.14);
    lower.lineTo(-1.98, 1.10);
    lower.closePath();
    ink.paint(extrudeSideProfile(lower, 2.02, 0.09), preset.body, body, 1.28, ink.kind.wax);

    // Rugged Front Steel Bullbar + Aluminum Skid Plate!
    ink.box(body, 'dbd2be/9e937d', 0, 0.38, 2.12, 1.48, 0.26, 0.42, 0.9, ink.kind.stone).rotation.x = -0.36;
    ink.box(body, '38303a/1f1920', 0, 0.76, 2.24, 1.98, 0.12, 0.12, 0.92, ink.kind.ink);
    ink.box(body, '38303a/1f1920', 0, 1.02, 2.24, 1.24, 0.10, 0.10, 0.88, ink.kind.ink);
    for (const bx of [-0.58, 0.58]) {
      ink.box(body, '38303a/1f1920', bx, 0.78, 2.22, 0.12, 0.56, 0.12, 0.88, ink.kind.ink);
    }

    // Forward Trophy Truck Cab with sculpted glass sheen & interior cage!
    const cab = new T.Shape();
    cab.moveTo(-0.34, 1.06);
    cab.lineTo(1.20, 1.06);
    cab.lineTo(0.82, 1.84);
    cab.lineTo(-0.34, 1.84);
    cab.closePath();
    ink.paint(extrudeSideProfile(cab, 1.78, 0.07), preset.body, body, 1.22, ink.kind.wax);

    const ws = ink.box(body, '5ea8a6/2b5e66', 0, 1.48, 1.04, 1.56, 0.58, 0.12, 0.9, ink.kind.enamel);
    ws.rotation.x = -0.38;
    addGlassSheen(ink, body, 1.48, 1.04, 1.50, -0.38, true);
    ink.box(body, '5ea8a6/2b5e66', 0, 1.48, 0.36, 1.84, 0.50, 0.98, 0.85, ink.kind.enamel);
    ink.box(body, '5ea8a6/2b5e66', 0, 1.48, -0.36, 1.50, 0.46, 0.10, 0.85, ink.kind.enamel);
    addInteriorCage(ink, body, 1.12, 1.74, 0.72, -0.22, 0.68, preset.accent);

    // Roof Rally Lightbar with 4 Glowing Spot Lamps!
    ink.box(body, '38303a/1f1920', 0, 1.94, 0.64, 1.54, 0.10, 0.20, 0.88, ink.kind.ink);
    for (const lx of [-0.54, -0.18, 0.18, 0.54]) {
      const lp = ink.cyl(body, 'fff08a/d4972a', lx, 2.05, 0.68, 0.15, 0.15, 0.14, 10, 0.85, ink.kind.enamel);
      lp.rotation.x = pi / 2;
    }

    // Open Baja Bed + Full Tubular Desert Roll-Cage + DUAL Angled Spare Mud Tires!
    ink.box(body, '38303a/1f1920', 0, 1.04, -1.16, 1.62, 0.18, 1.44, 0.82, ink.kind.ink);
    for (const sx of [-0.78, 0.78]) {
      const mainBar = ink.cyl(body, preset.stripe, sx, 1.48, -1.04, 0.075, 0.075, 1.48, 8, 0.85, ink.kind.porcelain);
      mainBar.rotation.x = 0.78;
      const rearLeg = ink.cyl(body, preset.stripe, sx, 1.24, -1.78, 0.065, 0.065, 0.68, 8, 0.8, ink.kind.porcelain);
      rearLeg.rotation.x = -0.25;
      // Exposed yellow coilover suspension shocks visible inside wheel arches!
      ink.cyl(body, 'f5c847/ba7d1d', sx * 0.86, 0.64, wheelBaseFront, 0.09, 0.09, 0.44, 7, 0.7, ink.kind.enamel);
      ink.cyl(body, 'f5c847/ba7d1d', sx * 0.86, 0.64, wheelBaseRear, 0.09, 0.09, 0.44, 7, 0.7, ink.kind.enamel);
      // Aggressive desert flared fenders & side mirrors!
      ink.box(body, preset.body, sx * 1.08, 0.76, wheelBaseFront, 0.34, 0.50, 1.18, 0.98, ink.kind.wax);
      ink.box(body, preset.body, sx * 1.08, 0.76, wheelBaseRear, 0.34, 0.50, 1.20, 0.98, ink.kind.wax);
      ink.box(body, preset.accent, sx * 1.00, 1.36, 0.94, 0.24, 0.20, 0.16, 0.85, ink.kind.wax);
      addNumberRoundel(ink, body, sx * 1.06, 0.84, 0.22, sx > 0 ? pi / 2 : -pi / 2, 0, 0.27);
    }
    ink.cyl(body, preset.stripe, 0, 1.78, -0.44, 0.075, 0.075, 1.56, 8, 0.85, ink.kind.porcelain).rotation.z = pi / 2;
    ink.cyl(body, preset.stripe, 0, 1.44, -1.68, 0.07, 0.07, 1.56, 8, 0.82, ink.kind.porcelain).rotation.z = pi / 2;

    // Dual Angled Oversized Spare Mud-Terrain Tires!
    for (const spx of [-0.36, 0.36]) {
      const spare = ink.cyl(body, '38303a/1f1920', spx, 1.32, -1.22, 0.44, 0.44, 0.34, 12, 0.95, ink.kind.ink);
      spare.rotation.set(0.58, 0, pi / 2);
      const sRim = ink.cyl(body, 'f5ebd3/cbbba0', spx, 1.32, -1.22, 0.24, 0.24, 0.38, 10, 0.8, ink.kind.porcelain);
      sRim.rotation.set(0.58, 0, pi / 2);
    }

    // Two-tone Baja side livery flash + front recessed LED lights
    ink.box(body, preset.stripe, 0, 0.88, 0.0, 2.08, 0.20, 3.88, 0.68, ink.kind.porcelain);
    ink.box(body, preset.accent, 0, 0.72, 0.0, 2.07, 0.11, 3.86, 0.65, ink.kind.wax);
    for (const sx of [-0.72, 0.72]) {
      ink.box(body, '38303a/1f1920', sx, 0.84, 2.08, 0.44, 0.22, 0.14, 0.85, ink.kind.ink);
      ink.box(body, 'fff08a/d4972a', sx, 0.84, 2.14, 0.34, 0.15, 0.08, 0.8, ink.kind.enamel);
    }

    rearZ = -2.12;
    frontZ = 2.18;
    helmet = ink.group(body, -0.32, 1.34, 0.36);
  }

  // ---- Driver Helmet with Visor / Goggles ----
  ink.oval(helmet, preset.helmet, 0, 0.14, 0, 0.27, 0.28, 0.29, 0.9, null, ink.kind.porcelain, 10);
  ink.box(helmet, '38303a/1f1920', 0, 0.14, 0.20, 0.34, 0.13, 0.14, 0.72, ink.kind.ink);

  // ---- Sculpted Rear Fascia: Finned Aero Diffuser, License Plate, Multi-Lens Taillights, Mudflaps & Exhausts ----
  ink.box(body, '38303a/1f1920', 0, 0.68 + rideLift, rearZ + 0.02, 1.76, 0.28, 0.12, 0.92, ink.kind.ink);
  // Lower aero diffuser with 4 vertical racing diffuser fins!
  ink.box(body, '38303a/1f1920', 0, 0.27 + rideLift * 0.6, rearZ - 0.02, 1.92, 0.20, 0.26, 0.95, ink.kind.ink);
  for (const fx of [-0.56, -0.18, 0.18, 0.56]) {
    ink.box(body, '544b57/2f2933', fx, 0.26 + rideLift * 0.6, rearZ - 0.14, 0.055, 0.22, 0.16, 0.72, ink.kind.ink);
  }
  ink.box(body, 'f6eedb/cfc2a8', 0, 0.52 + rideLift * 0.8, rearZ - 0.05, 0.58, 0.24, 0.08, 0.85, ink.kind.porcelain);

  for (const sx of [-0.94, 0.94]) {
    const flap = ink.box(body, preset.accent, sx, 0.26 + rideLift * 0.5, rearZ + 0.22, 0.46, 0.36, 0.06, 0.88, ink.kind.wax);
    flap.rotation.x = 0.18;
  }

  const brakeGlows = [];
  const boostFlames = [];
  for (const sx of [-0.68, 0.68]) {
    // Crisp ruby outer + amber inner multi-lens taillights
    ink.box(body, 'de3832/8c1822', sx, 0.68 + rideLift, rearZ - 0.05, 0.46, 0.22, 0.10, 0.95, ink.kind.enamel);
    ink.box(body, 'f2a838/b56a1a', sx * 0.60, 0.68 + rideLift, rearZ - 0.06, 0.16, 0.20, 0.10, 0.8, ink.kind.enamel);

    const flare = ink.box(body, 'ff6e54/df362c', sx, 0.68 + rideLift, rearZ - 0.11, 0.56, 0.29, 0.08, 0.65, ink.kind.enamel);
    flare.visible = false;
    brakeGlows.push(flare);
  }

  for (const sx of [-0.46, 0.46]) {
    const ex = ink.cyl(body, 'd9d0be/948a78', sx, 0.28 + rideLift * 0.6, rearZ - 0.14, 0.11, 0.11, 0.36, 10, 0.88, ink.kind.porcelain);
    ex.rotation.x = pi / 2;
    const flame = ink.group(body, sx, 0.28 + rideLift * 0.6, rearZ - 0.34);
    const f1 = ink.cyl(flame, 'fae06b/e88533', 0, 0, -0.42, 0.02, 0.24, 0.88, 7, 0.72, ink.kind.enamel);
    f1.rotation.x = -pi / 2;
    flame.visible = false;
    boostFlames.push(flame);
  }

  // ---- 4 Chunky Deep-Dish 5-Spoke / Beadlock Rally Wheels + Colored Brake Calipers! ----
  const rLocal = isTruck ? 0.48 : 0.44;
  const wheelCoords = [
    { x: -1.10, y: rLocal, z: wheelBaseFront, front: true },
    { x: 1.10, y: rLocal, z: wheelBaseFront, front: true },
    { x: -1.12, y: rLocal, z: wheelBaseRear, front: false },
    { x: 1.12, y: rLocal, z: wheelBaseRear, front: false },
  ];

  const wheels = [];
  for (const wc of wheelCoords) {
    const steerPivot = ink.group(scaled, wc.x, wc.y, wc.z);
    const spinNode = ink.group(steerPivot);
    const tireW = wc.front ? (isTruck ? 0.46 : 0.40) : (isTruck ? 0.52 : 0.48);

    // Non-spinning painted brake caliper tucked cleanly behind the spokes!
    const calX = Math.sign(wc.x) * (tireW * 0.22);
    ink.box(steerPivot, caliperCol, calX, 0.12, wc.front ? -0.18 : 0.18, 0.14, 0.22, 0.16, 0.72, ink.kind.enamel);

    const tire = ink.cyl(spinNode, '38303a/1f1920', 0, 0, 0, rLocal, rLocal, tireW, 16, 1.12, ink.kind.ink);
    tire.rotation.z = pi / 2;
    // Deep-dish outer alloy lip
    const lip = ink.cyl(spinNode, 'f5ebd3/c4b496', Math.sign(wc.x) * 0.03, 0, 0, rLocal * 0.66, rLocal * 0.66, tireW + 0.03, 14, 0.92, ink.kind.porcelain);
    lip.rotation.z = pi / 2;
    const dish = ink.cyl(spinNode, '4f4752/2e2830', Math.sign(wc.x) * 0.04, 0, 0, rLocal * 0.54, rLocal * 0.54, tireW + 0.05, 12, 0.7, ink.kind.ink);
    dish.rotation.z = pi / 2;
    const hub = ink.cyl(spinNode, preset.accent, Math.sign(wc.x) * 0.05, 0, 0, rLocal * 0.22, rLocal * 0.22, tireW + 0.08, 8, 0.78, ink.kind.wax);
    hub.rotation.z = pi / 2;
    for (let sp = 0; sp < 5; sp++) {
      const a = (sp / 5) * pi * 2;
      const spoke = ink.box(
        spinNode,
        'f5ebd3/c4b496',
        Math.sign(wc.x) * 0.05,
        cos(a) * rLocal * 0.30,
        sin(a) * rLocal * 0.30,
        tireW + 0.06,
        rLocal * 0.44,
        0.085,
        0.65,
        ink.kind.porcelain
      );
      spoke.rotation.x = -a;
    }

    wheels.push({ steerPivot, spinNode, front: wc.front });
  }

  function updateVisuals(state, t = 0) {
    root.position.copy(state.pos);
    root.rotation.set(0, state.yaw + (state.spinVisual || 0) + (state.driftVisualSlip || 0), 0, 'YXZ');

    tiltFrame.rotation.x = state.roadPitch;
    tiltFrame.rotation.z = state.roadRoll + (state.airRoll || 0);

    body.position.y = state.heave;
    body.rotation.x = state.pitch;
    body.rotation.z = state.roll;

    helmet.rotation.z = -state.steerVisual * 0.48 - state.roll * 0.65;
    helmet.rotation.y = state.steerVisual * 0.36;

    if (scarf) {
      const flutter = Math.min(1, Math.abs(state.vf) / 26);
      scarf.rotation.y = Math.sin(t * 24 + state.id) * 0.32 * flutter;
      scarf.rotation.x = 0.08 + Math.cos(t * 18) * 0.16 * flutter;
    }

    for (const fg of brakeGlows) fg.visible = state.braking;

    const boosting = state.boostTimer > 0 || (state.shiftPopTimer || 0) > 0;
    for (let i = 0; i < boostFlames.length; i++) {
      const fl = boostFlames[i];
      fl.visible = boosting;
      if (boosting) {
        const pulse = 0.85 + 0.45 * Math.sin(t * 50 + i * 2.4);
        const tierBoost = state.boostTimer > 0 ? 1 + state.boostTier * 0.25 : 0.72;
        fl.scale.set(pulse * 0.9, pulse * 0.9, pulse * tierBoost);
      }
    }

    for (const w of wheels) {
      if (w.front) w.steerPivot.rotation.y = state.steerVisual;
      w.spinNode.rotation.x = state.wheelRot;
    }
  }

  function getRearWheelWorldPositions() {
    root.updateWorldMatrix(true, false);
    const out = [];
    for (const w of wheels) {
      if (!w.front) {
        const p = v(0, -rLocal + 0.05, 0);
        w.steerPivot.localToWorld(p);
        out.push(p);
      }
    }
    return out;
  }

  return {
    root,
    body,
    preset,
    updateVisuals,
    getRearWheelWorldPositions,
  };
}

// Translucent Graphite Pencil Ghost Car rendered in overlayScene for racing your Personal Best Lap!
export function buildGhostCar(ink) {
  const ghostMat = ink.createTranslucentMat({ opacity: 0.36, glow: 0.26, col: 'e8e4f0/5e5970' });
  const accentMat = ink.createTranslucentMat({ opacity: 0.56, glow: 0.48, col: '70e8dc/2e7d82' });
  const root = ink.group(ink.overlayScene);
  const scaled = ink.group(root);
  scaled.scale.setScalar(CAR_SCALE);

  // Sleek translucent fastback silhouette
  ink.box(scaled, 'e8e4f0/5e5970', 0, 0.62, 0, 1.94, 0.56, 3.96, 0.9, ink.kind.enamel, null, ghostMat);
  ink.box(scaled, 'e8e4f0/5e5970', 0, 1.18, -0.22, 1.50, 0.52, 2.04, 0.9, ink.kind.enamel, null, ghostMat);
  ink.box(scaled, '70e8dc/2e7d82', 0, 1.38, -1.84, 2.04, 0.09, 0.36, 0.85, ink.kind.enamel, null, accentMat);
  for (const sx of [-1.05, 1.05]) {
    for (const sz of [1.26, -1.24]) {
      const w = ink.cyl(scaled, 'e8e4f0/5e5970', sx, 0.44, sz, 0.44, 0.44, 0.42, 12, 0.85, ink.kind.enamel, null, ghostMat);
      w.rotation.z = pi / 2;
    }
  }
  root.visible = false;
  return root;
}
