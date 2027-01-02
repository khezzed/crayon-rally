// Hand-Drawn 2D Sketchbook Margin HUD for Crayon Rally (Bellview Town)
// Features: Authentic hand-lettered display fonts (ZERO Comic Sans), hidden empty item box,
// visual Ammo Charge Pips, Paper Airplane Lock-On Reticle, Floating Comic Impact Stamps (POW!/BONK!/ERASED!),
// Free Drive Wreck Combo & Score card, and crisp rainy-day pencil rain + splash ripples!
import { pi, tau, sin, cos, v, clamp } from './math.js';
import { TOTAL_LAPS } from './physics.js';
import { ITEMS } from './weapons.js';

const FONT_DISPLAY = '"Fredoka", "Marker Felt", "Trebuchet MS", sans-serif';
const FONT_HAND = '"Patrick Hand", "Bradley Hand", "Trebuchet MS", sans-serif';

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.--';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  const whole = Math.floor(rem);
  const hund = Math.floor((rem - whole) * 100);
  return `${mins}:${String(whole).padStart(2, '0')}.${String(hund).padStart(2, '0')}`;
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function createHud(canvas, initialTrack) {
  const ctx = canvas.getContext('2d');
  let track = initialTrack;
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const comicStamps = [];

  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, span = 1;
  function setTrack(nextTrack) {
    track = nextTrack;
    minX = Infinity; maxX = -Infinity; minZ = Infinity; maxZ = -Infinity;
    for (const p of track.minimapPoints) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.z < minZ) minZ = p.z;
      if (p.z > maxZ) maxZ = p.z;
    }
    span = Math.max(maxX - minX, maxZ - minZ) || 1;
  }
  setTrack(initialTrack);

  function resize(w, h) {
    W = w;
    H = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnComicStamp(worldPos, text = 'POW!', color = '#df533c') {
    comicStamps.push({
      worldPos: worldPos.clone().add(v(0, 2.2, 0)),
      text,
      color,
      life: 0.92,
      maxLife: 0.92,
      tilt: (Math.random() - 0.5) * 0.24,
    });
    if (comicStamps.length > 10) comicStamps.shift();
  }

  function clearStamps() {
    comicStamps.length = 0;
  }

  function drawSketchBox(x, y, w, h, seed = 1, fill = 'rgba(246, 237, 217, 0.92)') {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();

    ctx.strokeStyle = '#423134';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = pass === 0 ? 2.1 : 1.15;
      ctx.globalAlpha = pass === 0 ? 0.92 : 0.45;
      ctx.beginPath();
      const j = k => Math.sin(seed * 17.3 + k * 9.7 + pass * 5.1) * (pass === 0 ? 1.1 : 2.0);
      ctx.moveTo(x + 8 + j(1), y + j(2));
      ctx.lineTo(x + w - 8 + j(3), y + j(4));
      ctx.quadraticCurveTo(x + w + j(5), y + j(6), x + w + j(7), y + 8 + j(8));
      ctx.lineTo(x + w + j(9), y + h - 8 + j(10));
      ctx.quadraticCurveTo(x + w + j(11), y + h + j(12), x + w - 8 + j(13), y + h + j(14));
      ctx.lineTo(x + 8 + j(15), y + h + j(16));
      ctx.quadraticCurveTo(x + j(17), y + h + j(18), x + j(19), y + h - 8 + j(20));
      ctx.lineTo(x + j(21), y + 8 + j(22));
      ctx.quadraticCurveTo(x + j(23), y + j(24), x + 8 + j(1), y + j(2));
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSpeedLines(intensity, t, turboActive = false) {
    if (intensity <= 0.02) return;
    ctx.save();
    const cx = W * 0.5;
    const cy = H * 0.52;
    const maxR = Math.hypot(cx, cy);
    const count = turboActive ? 46 : 30;
    ctx.lineCap = 'round';

    for (let i = 0; i < count; i++) {
      const a = (i / count) * tau + Math.sin(i * 11.7) * 0.08;
      const pulse = (t * (turboActive ? 10.5 : 7.2) + i * 0.37) % 1;
      const r0 = maxR * ((turboActive ? 0.48 : 0.58) + 0.16 * (1 - pulse));
      const r1 = maxR * (0.99 + 0.08 * pulse);
      ctx.strokeStyle = turboActive
        ? i % 3 === 0 ? '#ff8b2b' : i % 2 === 0 ? '#ffe83b' : '#423134'
        : '#423134';
      ctx.globalAlpha = intensity * (turboActive ? 0.52 : 0.26) * (0.5 + 0.5 * Math.sin(i * 5.3 + t * 14));
      ctx.lineWidth = (turboActive ? 2.4 : 1.2) + (i % 3) * (turboActive ? 1.1 : 0.65);
      ctx.beginPath();
      ctx.moveTo(cx + cos(a) * r0, cy + sin(a) * r0);
      ctx.lineTo(cx + cos(a) * r1, cy + sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawScreenFlash(flash, player, t) {
    ctx.save();
    if (player && player.highlighterTimer > 0) {
      const pulse = 0.22 + 0.08 * Math.sin(t * 16);
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.58);
      grad.addColorStop(0, 'rgba(255, 232, 64, 0)');
      grad.addColorStop(1, `rgba(255, 214, 46, ${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else if (player && player.shieldTimer > 0) {
      const pulse = 0.14 + 0.05 * Math.sin(t * 8);
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.38, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.58);
      grad.addColorStop(0, 'rgba(105, 228, 242, 0)');
      grad.addColorStop(1, `rgba(105, 228, 242, ${pulse.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (flash && flash.timer > 0) {
      const a = clamp(flash.timer / Math.max(0.05, flash.duration), 0, 1) * 0.42;
      ctx.globalAlpha = a;
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.26, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.56);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, flash.color || '#f5c847');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  // Richer, more readable multi-depth slanted graphite & silver-blue pencil rain streaks + wet asphalt ripples!
  function drawRainOverlay(intensity, t) {
    if (intensity <= 0.02) return;
    ctx.save();
    const dropCount = 135;
    ctx.lineCap = 'round';

    for (let i = 0; i < dropCount; i++) {
      const seed = i * 37.17;
      const near = i % 3 === 0;
      const speed = (near ? 1.85 : 1.35) + (i % 5) * 0.24;
      const prog = (t * speed + (seed % 1)) % 1;
      const x = ((Math.sin(seed * 1.9) * 0.5 + 0.5) * (W + 180) - prog * 125 + W) % (W + 180) - 50;
      const y = prog * (H + 110) - 55;
      const len = near ? 30 + (i % 4) * 10 : 18 + (i % 4) * 8;
      ctx.strokeStyle = near ? 'rgba(232, 242, 250, 0.72)' : 'rgba(54, 72, 92, 0.58)';
      ctx.lineWidth = near ? 2.1 : 1.35;
      ctx.globalAlpha = intensity * (near ? 0.58 : 0.46);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.26, y + len);
      ctx.stroke();
    }

    // Crisp splash ripples on the lower half of the stormy road!
    ctx.strokeStyle = 'rgba(238, 246, 252, 0.72)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 24; i++) {
      const phase = (t * 3.1 + i * 0.27) % 1;
      const sx = (Math.sin(i * 91.3 + Math.floor(t * 3.1 + i * 0.27) * 17.1) * 0.5 + 0.5) * W;
      const sy = H * (0.54 + (Math.cos(i * 43.7) * 0.5 + 0.5) * 0.42);
      const r = 3.5 + phase * 13;
      ctx.globalAlpha = intensity * (1 - phase) * 0.62;
      ctx.beginPath();
      ctx.ellipse(sx, sy, r, r * 0.34, 0, 0, tau);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Exclusive Gentle Falling Snowflakes Overlay (renders ONLY on Frostpine Holiday Snow Map!)
  function drawSnowOverlay(t, blizzard = false) {
    ctx.save();
    const count = blizzard ? 165 : 105;
    for (let i = 0; i < count; i++) {
      const seed = i * 53.71;
      const near = i % 4 === 0;
      const fallSpeed = (near ? 0.24 : 0.14) * (blizzard ? 1.55 : 1.0) + (i % 5) * 0.025;
      const prog = (t * fallSpeed + (seed % 1)) % 1;
      const sway = Math.sin(t * (1.2 + (i % 4) * 0.35) + seed) * (near ? 28 : 16);
      const windDrift = blizzard ? -prog * 145 : -prog * 42;
      const x = ((Math.sin(seed * 2.13) * 0.5 + 0.5) * (W + 180) + sway + windDrift + W) % (W + 180) - 60;
      const y = prog * (H + 60) - 30;
      const r = near ? 3.2 + (i % 3) * 0.9 : 1.7 + (i % 3) * 0.6;

      ctx.globalAlpha = near ? 0.88 : 0.68;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = 'rgba(72, 96, 130, 0.35)';
      ctx.lineWidth = 1.0;

      if (near && i % 8 === 0) {
        // Delicate 6-spoke hand-drawn crayon snowflake crystal!
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.7 + seed);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
        ctx.lineWidth = 1.6;
        for (let a = 0; a < 3; a++) {
          const ang = (a / 3) * pi;
          ctx.beginPath();
          ctx.moveTo(-Math.cos(ang) * (r + 1.5), -Math.sin(ang) * (r + 1.5));
          ctx.lineTo(Math.cos(ang) * (r + 1.5), Math.sin(ang) * (r + 1.5));
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, tau);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawMinimap(cars, player, traffic = []) {
    const size = Math.min(174, Math.max(126, W * 0.14));
    const pad = 16;
    const x0 = pad;
    const y0 = H - size - pad;

    drawSketchBox(x0, y0, size, size, 3.1);

    const inner = size - 28;
    const ox = x0 + 14 + (inner - ((maxX - minX) / span) * inner) * 0.5;
    const oz = y0 + 14 + (inner - ((maxZ - minZ) / span) * inner) * 0.5;
    const mapPt = (wx, wz) => [
      ox + ((wx - minX) / span) * inner,
      oz + ((wz - minZ) / span) * inner,
    ];

    ctx.save();
    ctx.beginPath();
    track.minimapPoints.forEach((p, idx) => {
      const [mx, my] = mapPt(p.x, p.z);
      if (idx === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#423134';
    ctx.lineWidth = 8.5;
    ctx.stroke();
    ctx.strokeStyle = '#cfc5b2';
    ctx.lineWidth = 5.0;
    ctx.stroke();

    const [sx, sy] = mapPt(track.minimapPoints[0].x, track.minimapPoints[0].z);
    ctx.fillStyle = '#df533c';
    ctx.fillRect(sx - 5, sy - 2, 10, 4);

    for (const tc of traffic) {
      const [cx, cy] = mapPt(tc.pos.x, tc.pos.z);
      ctx.fillStyle = tc.wreckTimer > 0 ? '#df533c' : tc.swatch;
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 3.0, 0, tau);
      ctx.fill();
      ctx.stroke();
    }

    for (const c of cars) {
      if (c === player) continue;
      const [cx, cy] = mapPt(c.pos.x, c.pos.z);
      ctx.fillStyle = c.swatch;
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 4.0, 0, tau);
      ctx.fill();
      ctx.stroke();
    }

    const [px, py] = mapPt(player.pos.x, player.pos.z);
    ctx.translate(px, py);
    const ang = Math.atan2(cos(player.yaw), sin(player.yaw));
    ctx.rotate(ang);
    ctx.fillStyle = player.swatch;
    ctx.strokeStyle = '#423134';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5.5, -5);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-5.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawSpeedometer(player, prompts) {
    const pad = 16;
    const w = 206;
    const h = 132;
    const x0 = W - w - pad;
    const y0 = H - h - pad;

    drawSketchBox(x0, y0, w, h, 7.4);

    const kmh = Math.round(Math.abs(player.vf) * 3.6);
    const maxKmh = 355;
    const frac = clamp(kmh / maxKmh, 0, 1);

    ctx.save();
    const cx = x0 + 58;
    const cy = y0 + 55;
    const r = 35;
    const a0 = pi * 0.84;
    const a1 = pi * 2.16;

    ctx.strokeStyle = 'rgba(66,49,52,0.22)';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a1);
    ctx.stroke();

    const arcCol = player.boostTimer > 0
      ? player.boostTier >= 3 ? '#7c4c96' : '#df533c'
      : '#4db3a3';
    ctx.strokeStyle = arcCol;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * frac);
    ctx.stroke();

    ctx.strokeStyle = '#423134';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 8; i++) {
      const a = a0 + (a1 - a0) * (i / 8);
      ctx.beginPath();
      ctx.moveTo(cx + cos(a) * (r - 4), cy + sin(a) * (r - 4));
      ctx.lineTo(cx + cos(a) * (r + 3.5), cy + sin(a) * (r + 3.5));
      ctx.stroke();
    }

    const na = a0 + (a1 - a0) * frac;
    ctx.strokeStyle = '#df533c';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + cos(na) * (r - 5), cy + sin(na) * (r - 5));
    ctx.stroke();
    ctx.fillStyle = '#423134';
    ctx.beginPath();
    ctx.arc(cx, cy, 4, 0, tau);
    ctx.fill();

    ctx.fillStyle = '#382a2d';
    ctx.font = `700 30px ${FONT_DISPLAY}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(kmh), x0 + w - 16, y0 + 54);
    ctx.font = `700 10.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#735b5f';
    ctx.fillText('KM/H', x0 + w - 16, y0 + 70);

    const bx = x0 + 16;
    const by = y0 + h - 22;
    const bw = w - 32;
    const bh = 11;
    ctx.fillStyle = 'rgba(66,49,52,0.12)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 5);
    ctx.fill();

    const fillAmt = player.boostTimer > 0 ? clamp(player.boostTimer / 1.65, 0, 1) : player.driftCharge;
    if (fillAmt > 0.01) {
      const tierColors = ['#74b4b0', '#ebb543', '#df533c', '#7c4c96'];
      const activeTier = player.boostTimer > 0 ? Math.max(1, player.boostTier) : player.driftTier;
      ctx.fillStyle = tierColors[clamp(activeTier, 0, 3)];
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * fillAmt, bh, 5);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(66,49,52,0.45)';
    ctx.lineWidth = 1.2;
    for (const mark of [0.28, 0.62]) {
      ctx.beginPath();
      ctx.moveTo(bx + bw * mark, by);
      ctx.lineTo(bx + bw * mark, by + bh);
      ctx.stroke();
    }
    ctx.strokeStyle = '#423134';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 5);
    ctx.stroke();

    ctx.font = `700 10px ${FONT_DISPLAY}`;
    ctx.textAlign = 'left';
    const driftHint = prompts.drift ? ` (${prompts.drift})` : '';
    const boostLabel =
      player.highlighterTimer > 0
        ? 'HIGHLIGHTER TURBO!!'
        : player.boostTimer > 0
        ? player.boostTier >= 3
          ? 'ULTRA WAX BOOST!!'
          : player.boostTier === 2
          ? 'SUPER WAX BOOST!'
          : 'WAX BOOST!'
        : player.driftTier >= 3
        ? 'ULTRA READY! RELEASE'
        : player.driftTier === 2
        ? 'SUPER READY! RELEASE'
        : player.driftTier === 1
        ? 'BOOST READY! RELEASE'
        : `DRIFT BOOST${driftHint}`;
    ctx.fillStyle = player.boostTimer > 0 || player.driftTier >= 2 ? '#b62b2b' : '#6b5559';
    ctx.fillText(boostLabel, bx, by - 6);
    ctx.restore();
  }

  function drawItemIcon(itemId, cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = '#423134';
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (itemId === 'pencil') {
      ctx.rotate(-0.68);
      ctx.fillStyle = '#f5c847';
      ctx.fillRect(-16, -6, 26, 12);
      ctx.strokeRect(-16, -6, 26, 12);
      ctx.fillStyle = '#eb8299';
      ctx.fillRect(-23, -6, 7, 12);
      ctx.strokeRect(-23, -6, 7, 12);
      ctx.fillStyle = '#f0d8a8';
      ctx.beginPath();
      ctx.moveTo(10, -6);
      ctx.lineTo(24, 0);
      ctx.lineTo(10, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3a323b';
      ctx.beginPath();
      ctx.moveTo(19, -2.5);
      ctx.lineTo(24, 0);
      ctx.lineTo(19, 2.5);
      ctx.closePath();
      ctx.fill();
    } else if (itemId === 'plane') {
      ctx.rotate(-0.35);
      ctx.fillStyle = '#faf3e1';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-18, -14);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-18, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#df533c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(18, 0);
      ctx.stroke();
    } else if (itemId === 'eraser') {
      ctx.rotate(-0.3);
      ctx.fillStyle = '#eb8299';
      ctx.fillRect(-18, -10, 22, 20);
      ctx.strokeRect(-18, -10, 22, 20);
      ctx.fillStyle = '#5f8ec4';
      ctx.fillRect(4, -10, 14, 20);
      ctx.strokeRect(4, -10, 14, 20);
      ctx.fillStyle = '#f6eedb';
      ctx.fillRect(-2, -11, 7, 22);
      ctx.strokeRect(-2, -11, 7, 22);
    } else if (itemId === 'highlighter') {
      ctx.rotate(-0.55);
      ctx.fillStyle = '#f5d242';
      ctx.fillRect(-18, -8, 28, 16);
      ctx.strokeRect(-18, -8, 28, 16);
      ctx.fillStyle = '#3f3740';
      ctx.fillRect(10, -6, 6, 12);
      ctx.fillStyle = '#ffeb55';
      ctx.beginPath();
      ctx.moveTo(16, -5);
      ctx.lineTo(24, -2);
      ctx.lineTo(24, 5);
      ctx.lineTo(16, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (itemId === 'shield') {
      ctx.strokeStyle = '#5c9eb5';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.roundRect(-12, -18, 24, 36, 12);
      ctx.stroke();
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -18, 24, 36, 12);
      ctx.stroke();
      ctx.strokeStyle = '#5c9eb5';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.roundRect(-6, -10, 12, 22, 6);
      ctx.stroke();
    } else if (itemId === 'rubber_band') {
      ctx.strokeStyle = '#ff7043';
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.ellipse(-2, 1, 15, 10, -0.38, 0, tau);
      ctx.stroke();
      ctx.strokeStyle = '#ffd57a';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.ellipse(3, -1, 11, 8, 0.55, 0, tau);
      ctx.stroke();
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(-2, 1, 15, 10, -0.38, 0, tau);
      ctx.stroke();
    }
    ctx.restore();
  }

  const ITEM_LIST = ['pencil', 'plane', 'eraser', 'highlighter', 'shield', 'rubber_band'];

  // Clean Top-Center Item Box: HIDDEN when empty, crisp Ammo Charge Pips & zero text overlap when active!
  function drawItemBox(player, prompts, t) {
    const spinning = player.rouletteTimer > 0;
    const activeId = spinning ? ITEM_LIST[Math.floor(t * 15) % ITEM_LIST.length] : player.heldItem;
    if (!activeId) return false; // Hide empty `?` box completely for a cleaner sketchbook sky!

    const size = 74;
    const x0 = Math.round(W * 0.5 - size * 0.5);
    const y0 = 14;
    drawSketchBox(x0, y0, size, size, 4.7, 'rgba(252, 246, 232, 0.96)');

    ctx.save();
    drawItemIcon(activeId, x0 + size * 0.5, y0 + size * 0.48);

    const info = ITEMS[activeId];
    const maxUses = info?.uses || 1;
    let nextY = y0 + size + 16;

    // Clear visual Ammo Charge Pips underneath the Item Box for multi-use weapons!
    if (!spinning && maxUses > 1) {
      const pipR = 5.2;
      const gap = 16;
      const startX = W * 0.5 - ((maxUses - 1) * gap) * 0.5;
      const pipY = y0 + size + 11;
      for (let i = 0; i < maxUses; i++) {
        const px = startX + i * gap;
        const filled = i < (player.itemAmmo || 0);
        ctx.fillStyle = filled ? '#df533c' : 'rgba(246, 237, 217, 0.85)';
        ctx.strokeStyle = '#423134';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(px, pipY, pipR, 0, tau);
        ctx.fill();
        ctx.stroke();
      }
      nextY = pipY + 20;
    }

    // Crisp Item Name pill with generous vertical clearance
    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#f6eedb';
    const label = spinning ? 'ROLLING...' : info.name.toUpperCase();
    ctx.strokeText(label, W * 0.5, nextY);
    ctx.fillStyle = '#3a2b2e';
    ctx.fillText(label, W * 0.5, nextY);

    if (!spinning && prompts.fire) {
      const rearHint = (activeId === 'pencil' || activeId === 'eraser') && prompts.rear ? ` · REAR: ${prompts.rear}` : '';
      ctx.font = `700 10px ${FONT_DISPLAY}`;
      ctx.lineWidth = 3.6;
      const promptStr = `USE: ${prompts.fire}${rearHint}`;
      ctx.strokeText(promptStr, W * 0.5, nextY + 15);
      ctx.fillStyle = '#df533c';
      ctx.fillText(promptStr, W * 0.5, nextY + 15);
    }
    ctx.restore();
    return true;
  }

  function drawActivePowerupMeter(player, t, itemBoxVisible) {
    const turbo = player.highlighterTimer > 0;
    const shield = player.shieldTimer > 0;
    if (!turbo && !shield) return;
    const w = 172;
    const h = 24;
    const x0 = Math.round(W * 0.5 - w * 0.5);
    const y0 = itemBoxVisible ? 154 : 18;
    const frac = turbo ? clamp(player.highlighterTimer / 2.8, 0, 1) : clamp(player.shieldTimer / 9.5, 0, 1);
    const col = turbo ? '#f5c831' : '#58c7db';
    const label = turbo ? 'HIGHLIGHTER TURBO' : 'PAPERCLIP SHIELD';

    drawSketchBox(x0, y0, w, h, 8.3, 'rgba(250, 243, 228, 0.94)');
    ctx.save();
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.88 + 0.12 * Math.sin(t * 16);
    ctx.beginPath();
    ctx.roundRect(x0 + 4, y0 + 4, (w - 8) * frac, h - 8, 6);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.font = `700 10.5px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#fbf5e7';
    ctx.strokeText(label, x0 + w * 0.5, y0 + h * 0.5 + 0.5);
    ctx.fillStyle = '#382a2d';
    ctx.fillText(label, x0 + w * 0.5, y0 + h * 0.5 + 0.5);
    ctx.restore();
  }

  function drawIncomingWarning(t) {
    ctx.save();
    ctx.translate(W * 0.5, H - 56);
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(t * 18);
    ctx.font = `700 22px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f6eedb';
    ctx.strokeText('⚠ PAPER PLANE INCOMING!', 0, 0);
    ctx.fillStyle = '#df533c';
    ctx.fillText('⚠ PAPER PLANE INCOMING!', 0, 0);
    ctx.restore();
  }

  function drawRaceStats(player, rank, totalCars, raceTime, freeDrive, weatherBadge, wrecks = 0, pbLap = null, totalLaps = TOTAL_LAPS) {
    const pad = 16;
    const w = freeDrive ? 246 : 256;
    const h = 102;
    drawSketchBox(pad, pad, w, h, 1.9);

    ctx.save();
    if (!freeDrive) {
      ctx.font = `700 26px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#df533c';
      ctx.fillText(ordinal(rank), pad + 16, pad + 34);
      ctx.font = `700 13px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#735b5f';
      ctx.fillText(`/ ${totalCars}`, pad + 66, pad + 33);

      ctx.font = `700 18px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#382a2d';
      ctx.textAlign = 'right';
      ctx.fillText(`LAP ${Math.min(player.lap, totalLaps)}/${totalLaps}`, pad + w - 16, pad + 33);
      ctx.textAlign = 'left';
    } else {
      ctx.font = `700 18px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#4db3a3';
      ctx.fillText('FREE DRIVE', pad + 16, pad + 31);
      ctx.font = `700 13px ${FONT_DISPLAY}`;
      ctx.fillStyle = '#df533c';
      ctx.textAlign = 'right';
      ctx.fillText(`WRECKS: ${wrecks}`, pad + w - 16, pad + 31);
      ctx.textAlign = 'left';
    }

    const district = track.getDistrictName(player.u);
    ctx.font = `700 10.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#8a5a3a';
    ctx.fillText(`● ${district.toUpperCase()} · ${weatherBadge.toUpperCase()}`, pad + 16, pad + 52);

    ctx.font = `700 13.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#423134';
    ctx.fillText(`TIME  ${formatTime(raceTime)}`, pad + 16, pad + 73);
    ctx.font = `600 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#7a6266';
    const bestVal = Number.isFinite(player.bestLap) ? player.bestLap : pbLap;
    const bestStr = Number.isFinite(bestVal) ? formatTime(bestVal) : '--:--.--';
    ctx.fillText(`BEST  ${bestStr}`, pad + 16, pad + 91);
    ctx.restore();
  }

  // Free Drive Wreck Combo & Destruction Score Card!
  function drawWreckCombo(freeDrive, wreckScore, comboCount, comboTimer, comboMax = 4.5) {
    if (!freeDrive || (wreckScore <= 0 && comboCount <= 0)) return;
    const x0 = 16;
    const y0 = 126;
    const w = 198;
    const h = comboCount > 1 ? 58 : 40;
    drawSketchBox(x0, y0, w, h, 5.2, 'rgba(250, 241, 222, 0.92)');

    ctx.save();
    ctx.font = `700 14px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#382a2d';
    ctx.fillText(`SCORE  ${wreckScore.toLocaleString()}`, x0 + 13, y0 + 25);

    if (comboCount > 1 && comboTimer > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#df533c';
      ctx.font = `700 15px ${FONT_DISPLAY}`;
      ctx.fillText(`×${comboCount} COMBO!`, x0 + w - 12, y0 + 25);

      const bx = x0 + 13, by = y0 + 36, bw = w - 26, bh = 10;
      ctx.fillStyle = 'rgba(66,49,52,0.14)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 5);
      ctx.fill();
      ctx.fillStyle = comboCount >= 5 ? '#df533c' : '#ebb543';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw * clamp(comboTimer / comboMax, 0, 1), bh, 5);
      ctx.fill();
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBanner(banner) {
    if (!banner || banner.timer <= 0) return;
    ctx.save();
    const alpha = clamp(banner.timer * 2.2, 0, 1);
    const pop = 1 + Math.max(0, banner.timer - (banner.duration - 0.16)) * 1.1;
    ctx.translate(W * 0.5, Math.max(210, H * 0.31));
    ctx.scale(pop, pop);
    ctx.rotate(-0.02);
    ctx.globalAlpha = alpha;

    ctx.font = `700 46px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8.5;
    ctx.strokeStyle = '#f6eedb';
    ctx.strokeText(banner.text, 0, 0);
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#423134';
    ctx.strokeText(banner.text, 0, 0);
    ctx.fillStyle = banner.color || '#df533c';
    ctx.fillText(banner.text, 0, 0);
    ctx.restore();
  }

  function drawWrongWay(t) {
    ctx.save();
    ctx.translate(W * 0.5, Math.max(190, H * 0.26));
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(t * 12);
    ctx.font = `700 32px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#f6eedb';
    ctx.strokeText('↺ WRONG WAY!', 0, 0);
    ctx.fillStyle = '#df533c';
    ctx.fillText('↺ WRONG WAY!', 0, 0);
    ctx.restore();
  }

  const _proj = v();

  // Hand-drawn 2D Paper Airplane Target Lock-On Reticle!
  function drawLockReticle(target, lockedActive, camera, t) {
    if (!target || !camera) return;
    _proj.set(target.pos.x, target.pos.y + 1.5, target.pos.z);
    _proj.project(camera);
    if (_proj.z < -1 || _proj.z > 1) return;

    const sx = (_proj.x * 0.5 + 0.5) * W;
    const sy = (-_proj.y * 0.5 + 0.5) * H;
    if (sx < 24 || sx > W - 24 || sy < 24 || sy > H - 24) return;

    const col = lockedActive ? '#df533c' : '#3cb8a6';
    const r = (lockedActive ? 26 : 31) + Math.sin(t * (lockedActive ? 18 : 10)) * 3.5;

    ctx.save();
    ctx.translate(sx, sy);

    // Rotating hand-drawn diamond crosshair ring
    ctx.save();
    ctx.rotate(t * (lockedActive ? 3.2 : 1.5));
    ctx.strokeStyle = '#f6eedb';
    ctx.lineWidth = 5.2;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(pi / 2);
      ctx.beginPath();
      ctx.moveTo(r - 9, -r);
      ctx.lineTo(r, -r);
      ctx.lineTo(r, -r + 9);
      ctx.stroke();
    }
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(pi / 2);
      ctx.beginPath();
      ctx.moveTo(r - 9, -r);
      ctx.lineTo(r, -r);
      ctx.lineTo(r, -r + 9);
      ctx.stroke();
    }
    ctx.restore();

    ctx.font = `700 11px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = '#f6eedb';
    const txt = lockedActive ? 'LOCKED!' : 'TARGET';
    ctx.strokeText(txt, 0, -r - 8);
    ctx.fillStyle = col;
    ctx.fillText(txt, 0, -r - 8);
    ctx.restore();
  }

  // Stylized Floating Comic Impact Stamps (POW!, BONK!, ERASED!, WRECKED!, AIRTIME!)
  function drawComicStamps(dt, camera) {
    if (!camera || comicStamps.length === 0) return;
    for (let i = comicStamps.length - 1; i >= 0; i--) {
      const st = comicStamps[i];
      st.life -= dt;
      if (st.life <= 0) {
        comicStamps.splice(i, 1);
        continue;
      }
      st.worldPos.y += dt * 3.8;
      _proj.copy(st.worldPos);
      _proj.project(camera);
      if (_proj.z < -1 || _proj.z > 1) continue;

      const sx = clamp((_proj.x * 0.5 + 0.5) * W, 80, W - 80);
      const sy = clamp((-_proj.y * 0.5 + 0.5) * H, 70, H - 90);
      const f = 1 - st.life / st.maxLife;
      const pop = f < 0.16 ? 0.55 + (f / 0.16) * 0.65 : 1.2 - (f - 0.16) * 0.25;
      const alpha = clamp(st.life / 0.28, 0, 1);

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(st.tilt);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;

      // Spiky hand-drawn 12-point comic starburst bubble behind the text!
      const pts = 12;
      ctx.beginPath();
      for (let k = 0; k < pts * 2; k++) {
        const a = (k / (pts * 2)) * tau;
        const radX = k % 2 === 0 ? 52 : 34;
        const radY = k % 2 === 0 ? 27 : 17;
        const px = cos(a) * radX;
        const py = sin(a) * radY;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = '#fbf4df';
      ctx.fill();
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.font = `700 22px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = '#423134';
      ctx.strokeText(st.text, 0, 1);
      ctx.fillStyle = st.color;
      ctx.fillText(st.text, 0, 1);
      ctx.restore();
    }
  }

  function drawRivalMarkers(cars, player, camera) {
    if (!camera) return;
    ctx.save();
    for (const c of cars) {
      if (c === player) continue;
      const dist = player.pos.distanceTo(c.pos);
      const minD = c.isRemote ? 3 : 32;
      const maxD = c.isRemote ? 260 : 220;
      if (dist < minD || dist > maxD) continue;

      _proj.set(c.pos.x, c.pos.y + (c.isRemote ? 3.8 : 3.4), c.pos.z);
      _proj.project(camera);
      if (_proj.z < -1 || _proj.z > 1) continue;

      const sx = (_proj.x * 0.5 + 0.5) * W;
      const sy = (-_proj.y * 0.5 + 0.5) * H;
      if (sx < 36 || sx > W - 36 || sy < 44 || sy > H - 44) continue;

      const fadeIn = c.isRemote ? 1 : clamp((dist - 32) / 22, 0, 1);
      const fadeOut = 1 - clamp((dist - (maxD - 55)) / 55, 0, 1);
      ctx.globalAlpha = (c.isRemote ? 0.96 : 0.88) * fadeIn * fadeOut;

      ctx.fillStyle = c.swatch;
      ctx.strokeStyle = '#423134';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 7, sy - 11);
      ctx.lineTo(sx + 7, sy - 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = `700 ${c.isRemote ? 12 : 10.5}px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.6;
      ctx.strokeStyle = '#f6eedb';
      const label = c.isRemote
        ? (dist > 45 ? `${c.name} · ${Math.round(dist)}m` : c.name)
        : `${Math.round(dist)}m`;
      ctx.strokeText(label, sx, sy - 15);
      ctx.fillStyle = c.isRemote ? '#2d2340' : '#3a2b2e';
      ctx.fillText(label, sx, sy - 15);
    }
    ctx.restore();
  }

  function render({
    mode,
    dt = 0.016,
    cars,
    traffic = [],
    player,
    rank,
    raceTime,
    freeDrive,
    banner,
    screenFlash,
    t,
    camera,
    weather,
    prompts,
    incomingWarning,
    lockedTarget,
    lockedActive,
    wrecks = 0,
    wreckScore = 0,
    comboCount = 0,
    comboTimer = 0,
    pbLap = null,
    showRivalMarkers = true,
    totalLaps = TOTAL_LAPS,
  }) {
    ctx.clearRect(0, 0, W, H);
    if (track && track.hasSnow) {
      drawSnowOverlay(t, Boolean(weather && weather.rainIntensity > 0.2));
    } else if (weather && weather.rainIntensity > 0) {
      drawRainOverlay(weather.rainIntensity, t);
    }
    if (mode === 'title') return;

    drawScreenFlash(screenFlash, player, t);
    if (showRivalMarkers) drawRivalMarkers(cars, player, camera);
    drawLockReticle(lockedTarget, lockedActive, camera, t);
    drawComicStamps(dt, camera);

    const speedFactor = clamp((Math.abs(player.vf) - 38) / 36, 0, 0.85);
    const turboActive = player.highlighterTimer > 0;
    const boostFactor = turboActive ? 1.15 : player.boostTimer > 0 ? 1.0 : 0;
    drawSpeedLines(Math.max(speedFactor, boostFactor), t, turboActive);

    drawRaceStats(player, rank, cars.length, raceTime, freeDrive, weather ? weather.name : 'Afternoon', wrecks, pbLap, totalLaps);
    drawWreckCombo(freeDrive, wreckScore, comboCount, comboTimer);
    const itemVisible = drawItemBox(player, prompts || {}, t);
    drawActivePowerupMeter(player, t, itemVisible);
    drawMinimap(cars, player, traffic);
    drawSpeedometer(player, prompts || {});
    if (incomingWarning) drawIncomingWarning(t);
    if (player.wrongWay && !freeDrive) drawWrongWay(t);
    drawBanner(banner);
  }

  resize(window.innerWidth, window.innerHeight);
  return { resize, setTrack, render, spawnComicStamp, clearStamps, formatTime, ordinal };
}
