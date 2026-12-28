// Crayon Rally — Autonomous AI-Bot Gameplay Trailer Director & Live Canvas Recorder
// Triggered via `?trailer=1`: AI bots control ALL racers (including the player's car) from the
// player's chase-cam perspective across all 3 grand 4x maps, both modes, sharp drifting,
// opaque cartoony 3-in-a-row 3D stationery power-ups & weapons combat!
import { clamp } from './math.js';

const FONT_DISPLAY = '"Fredoka", "Marker Felt", "Trebuchet MS", sans-serif';
const FONT_HAND = '"Patrick Hand", "Bradley Hand", "Trebuchet MS", sans-serif';

export function createTrailerDirector({
  glCanvas,
  hudCanvas,
  audio,
  getTrack,
  getCars,
  getPlayer,
  loadMap,
  setCar,
  setWeather,
  startRaceImmediate,
  startFreeDriveImmediate,
  placeCarAtU,
  giveAndFireItem,
  giveItemOnly,
}) {
  // Crisp 1280x720 HD composite recording canvas (GL + HUD + sketchbook trailer callouts!)
  const recCanvas = document.createElement('canvas');
  recCanvas.width = 1280;
  recCanvas.height = 720;
  const rctx = recCanvas.getContext('2d');

  let elapsed = 0;
  let running = false;
  let finished = false;
  let recorder = null;
  let chunks = [];
  let caption = null;
  let titleCard = null;
  let fadeAlpha = 0;

  // Hide browser chrome overlays so the trailer frame is 100% pure gameplay!
  document.getElementById('top-toolbar')?.classList.add('hidden');
  document.getElementById('title-overlay')?.classList.add('hidden');
  document.getElementById('touch-controls')?.classList.add('hidden');
  document.getElementById('mobile-ctrl-overlay')?.classList.add('hidden');

  function enableHeroAi(topSpeed = 74.5) {
    const p = getPlayer();
    if (!p) return;
    p.aiControlled = true;
    // Scaled lookAhead=10 for 4x-length N=1400 tracks!
    p.ai = { topSpeed, laneOffset: 0, lookAhead: 10 };
  }

  function packRivalsAroundHero(uHero, speed = 60) {
    const cars = getCars();
    // Tight 4x-scale offsets (~16m..64m ahead) so all 5 AI rivals battle wheel-to-wheel right in frame!
    const offsets = [0.0038, 0.0068, 0.0096, -0.0020, 0.0054];
    const lats = [-6.2, 5.5, -1.8, 6.8, -7.2];
    let rIdx = 0;
    for (const c of cars) {
      if (c.isPlayer) {
        placeCarAtU(c, uHero, 0, speed);
      } else {
        const uR = (uHero + offsets[rIdx % offsets.length] + 1) % 1;
        placeCarAtU(c, uR, lats[rIdx % lats.length], speed * 0.93);
        rIdx++;
      }
    }
  }

  // Pause MediaRecorder cleanly across synchronous 4x map builds so there are ZERO freeze-frames!
  function switchMapClean(mapId) {
    if (recorder && recorder.state === 'recording') {
      try { recorder.pause(); } catch {}
    }
    loadMap(mapId);
    if (recorder && recorder.state === 'paused') {
      try { recorder.resume(); } catch {}
    }
  }

  // 40-second high-energy cinematic beat choreography (100% live AI-bot gameplay across all 3 4x maps & both modes!)
  const cues = [
    // BEAT 1 (0.0s): Bellview Town · 3-Lap Race · Opening Title Card + 6-Car Starting Grid Launch!
    {
      at: 0.0,
      fn: () => {
        setCar(0); // Apex GT Fastback
        switchMapClean('bellview');
        setWeather(0); // Golden Afternoon
        startRaceImmediate();
        enableHeroAi(75);
        titleCard = {
          heading: 'CRAYON RALLY',
          sub: 'Hand-Colored 3D Combat Arcade Racing',
          footer: '',
          t0: 0.0,
          t1: 2.9,
        };
        caption = null;
      },
    },
    // BEAT 2 (3.4s): Sharp Arcade Drifting & Wax Boosts through Bellview Market Square S-Chicane!
    {
      at: 3.4,
      fn: () => {
        fadeAlpha = 0.72;
        packRivalsAroundHero(0.503, 66);
        enableHeroAi(76);
        caption = { title: 'SHARP ARCADE DRIFTING', sub: '3-Tier Wax Boosts · 31m 4-Lane Boulevards', t0: 3.4, t1: 8.6 };
      },
    },
    // BEAT 3 (9.0s): Alpenglow Sunrise · Opaque Cartoony 3-in-a-Row Stationery Power-Ups & Weapons Combat!
    {
      at: 9.0,
      fn: () => {
        fadeAlpha = 0.82;
        setWeather(1); // Alpenglow Sunrise
        packRivalsAroundHero(0.036, 56);
        enableHeroAi(74);
        caption = { title: '3D STATIONERY POWER-UPS & WEAPONS', sub: 'Pencil Darts · Homing Paper Airplanes · Pink Eraser · Turbo', t0: 9.0, t1: 15.0 };
      },
    },
    { at: 11.1, fn: () => giveItemOnly('plane') },
    { at: 12.2, fn: () => giveAndFireItem('plane', false) },
    { at: 13.3, fn: () => giveAndFireItem('pencil', false) },
    { at: 14.1, fn: () => giveAndFireItem('highlighter', false) },
    // BEAT 4 (15.4s): Redrock Canyon · Crimson Sunset · Route-66 Chrome Diner, Old West Saloon & Natural Sandstone Archway!
    {
      at: 15.4,
      fn: () => {
        fadeAlpha = 0.90;
        setCar(1); // Group-B Rally Legend
        switchMapClean('canyon');
        setWeather(2); // Crimson Sunset!
        startRaceImmediate();
        packRivalsAroundHero(0.015, 62);
        enableHeroAi(75);
        caption = { title: 'REDROCK CANYON', sub: 'Route-66 Diner · Old West Saloon · Giant Sandstone Arches', t0: 15.4, t1: 20.2 };
      },
    },
    // BEAT 5 (20.6s): Redrock Canyon · Full-Width 31m Cliff-to-Cliff Valley Gap Jump!
    {
      at: 20.6,
      fn: () => {
        fadeAlpha = 0.85;
        packRivalsAroundHero(0.233, 68);
        enableHeroAi(79);
        caption = { title: 'CLIFF-TO-CLIFF VALLEY JUMPS', sub: 'Hit the Boost Pad & Soar Across the Deep Canyon Chasm', t0: 20.6, t1: 25.2 };
      },
    },
    // BEAT 6 (25.6s): Free Drive Mode · Starlit Night · Dakar Baja Truck Traffic Destruction!
    {
      at: 25.6,
      fn: () => {
        fadeAlpha = 0.90;
        setCar(3); // Dakar Baja Trophy Truck
        switchMapClean('bellview');
        setWeather(3); // Starlit Night!
        startFreeDriveImmediate();
        placeCarAtU(getPlayer(), 0.031, 4.0, 58);
        enableHeroAi(75);
        giveAndFireItem('shield', false);
        caption = { title: 'FREE DRIVE MODE', sub: '4-Lane City Traffic · Destructible Props · Wreck Combos', t0: 25.6, t1: 30.4 };
      },
    },
    { at: 27.6, fn: () => giveAndFireItem('highlighter', false) },
    { at: 29.0, fn: () => giveAndFireItem('pencil', false) },
    // BEAT 7 (30.8s): Frostpine Village · Exclusive Falling Snow & Dense Bavarian Christmas Village!
    {
      at: 30.8,
      fn: () => {
        fadeAlpha = 0.90;
        setCar(2); // Vintage GP Speedster
        switchMapClean('frostpine');
        setWeather(0); // Crisp Snowy Afternoon
        startRaceImmediate();
        packRivalsAroundHero(0.146, 58);
        enableHeroAi(74);
        caption = { title: 'FROSTPINE VILLAGE', sub: 'Exclusive Snow · Cozy Alpine Chalets · Holiday Lights', t0: 30.8, t1: 36.0 };
      },
    },
    {
      at: 33.4,
      fn: () => {
        fadeAlpha = 0.55;
        setWeather(3); // Starlit Christmas Night!
        giveAndFireItem('plane', false);
      },
    },
    // BEAT 8 (36.4s): Outro Title & CTA Card!
    {
      at: 36.4,
      fn: () => {
        caption = null;
        titleCard = {
          heading: 'CRAYON RALLY',
          sub: '3 Grand 4× Maps · 2 Modes · 4 Cars · Online Public & Private Rooms',
          footer: 'Play Free at crayon-rally.vercel.app',
          t0: 36.4,
          t1: 39.8,
        };
      },
    },
    // STOP & UPLOAD RECORDING (39.6s)
    {
      at: 39.6,
      fn: () => {
        finishRecording();
      },
    },
  ];
  let nextCue = 0;
  let frameCount = 0;
  let lastLogWall = performance.now();

  function drawSketchOverlay() {
    const W = recCanvas.width, H = recCanvas.height;
    rctx.clearRect(0, 0, W, H);
    rctx.drawImage(glCanvas, 0, 0, W, H);
    rctx.drawImage(hudCanvas, 0, 0, W, H);

    // Smooth cinematic beat transition dip
    if (fadeAlpha > 0.005) {
      rctx.save();
      rctx.fillStyle = `rgba(38, 28, 32, ${clamp(fadeAlpha, 0, 0.92).toFixed(3)})`;
      rctx.fillRect(0, 0, W, H);
      rctx.restore();
    }

    // Crisp bottom-center feature callout pill (cleanly centered between minimap & speedo — ZERO overlap with HUD item box!)
    if (caption && elapsed >= caption.t0 && elapsed <= caption.t1) {
      const fadeIn = clamp((elapsed - caption.t0) / 0.35, 0, 1);
      const fadeOut = clamp((caption.t1 - elapsed) / 0.35, 0, 1);
      const a = Math.min(fadeIn, fadeOut);
      rctx.save();
      rctx.globalAlpha = a;
      const bw = 540, bh = 62;
      const bx = (W - bw) * 0.5, by = H - bh - 18;
      rctx.fillStyle = 'rgba(248, 240, 222, 0.94)';
      rctx.strokeStyle = '#3d2c30';
      rctx.lineWidth = 3.2;
      rctx.beginPath();
      rctx.roundRect(bx, by, bw, bh, 14);
      rctx.fill();
      rctx.stroke();

      rctx.font = `700 21px ${FONT_DISPLAY}`;
      rctx.fillStyle = '#df533c';
      rctx.textAlign = 'center';
      rctx.textBaseline = 'middle';
      rctx.fillText(caption.title, W * 0.5, by + 22);

      rctx.font = `600 15px ${FONT_HAND}`;
      rctx.fillStyle = '#4a383c';
      rctx.fillText(caption.sub, W * 0.5, by + 45);
      rctx.restore();
    }

    // Opening & Outro Sketchbook Title Cards
    if (titleCard && elapsed >= titleCard.t0 && elapsed <= titleCard.t1) {
      const fadeIn = clamp((elapsed - titleCard.t0) / 0.45, 0, 1);
      const fadeOut = clamp((titleCard.t1 - elapsed) / 0.45, 0, 1);
      const a = Math.min(fadeIn, fadeOut);
      rctx.save();
      rctx.globalAlpha = a;

      rctx.fillStyle = 'rgba(34, 24, 28, 0.36)';
      rctx.fillRect(0, 0, W, H);

      const cw = 700, ch = titleCard.footer ? 196 : 154;
      const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
      rctx.fillStyle = 'rgba(248, 240, 222, 0.96)';
      rctx.strokeStyle = '#3d2c30';
      rctx.lineWidth = 4.5;
      rctx.beginPath();
      rctx.roundRect(cx, cy, cw, ch, 22);
      rctx.fill();
      rctx.stroke();

      rctx.font = `700 62px ${FONT_DISPLAY}`;
      rctx.textAlign = 'center';
      rctx.textBaseline = 'middle';
      rctx.lineWidth = 6;
      rctx.strokeStyle = '#3d2c30';
      rctx.strokeText(titleCard.heading, W * 0.5, cy + 64);
      rctx.fillStyle = '#df533c';
      rctx.fillText(titleCard.heading, W * 0.5, cy + 64);

      rctx.font = `700 20.5px ${FONT_HAND}`;
      rctx.fillStyle = '#4a383c';
      rctx.fillText(titleCard.sub, W * 0.5, cy + 122);

      if (titleCard.footer) {
        rctx.font = `700 20px ${FONT_DISPLAY}`;
        rctx.fillStyle = '#2d8278';
        rctx.fillText(titleCard.footer, W * 0.5, cy + 162);
      }
      rctx.restore();
    }
  }

  function logRemote(msg) {
    try {
      fetch('/trailer-log', { method: 'POST', body: String(msg) }).catch(() => {});
    } catch { /* ignore */ }
  }

  function start() {
    if (running) return;
    running = true;
    window.addEventListener('error', e => logRemote(`WINDOW ERROR: ${e.message} @ ${e.filename}:${e.lineno}`));
    window.addEventListener('unhandledrejection', e => logRemote(`UNHANDLED: ${e.reason}`));
    logRemote('TrailerDirector started (1280x720 30fps MediaRecorder)');

    const videoStream = recCanvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

    recorder = new MediaRecorder(videoStream, { mimeType: mime, videoBitsPerSecond: 7_000_000 });
    recorder.ondataavailable = e => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onerror = e => {
      logRemote('MediaRecorder error: ' + (e.error?.message || e.type));
    };
    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type: mime });
      logRemote(`Uploading WebM blob (${blob.size} bytes)...`);
      try {
        await fetch('/save-trailer', { method: 'POST', body: blob });
        window.__trailerDone = true;
      } catch (err) {
        logRemote('Upload error: ' + String(err));
        window.__trailerError = String(err);
      }
    };
    recorder.start(500);
  }

  function finishRecording() {
    if (finished) return;
    finished = true;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }

  function update(dt) {
    if (!running || finished) return;
    elapsed += dt;
    frameCount++;
    fadeAlpha = Math.max(0, fadeAlpha - dt * 1.9);

    const nowW = performance.now();
    if (nowW - lastLogWall > 3500) {
      const fps = (frameCount / ((nowW - lastLogWall) / 1000)).toFixed(1);
      logRemote(`Progress t=${elapsed.toFixed(1)}s (${fps} fps)`);
      frameCount = 0;
      lastLogWall = nowW;
    }

    while (nextCue < cues.length && elapsed >= cues[nextCue].at) {
      const idx = nextCue;
      const cue = cues[nextCue++];
      logRemote(`Cue #${idx} @ t=${elapsed.toFixed(1)}s`);
      try {
        cue.fn();
      } catch (err) {
        logRemote(`CUE #${idx} ERROR: ${err.stack || err}`);
      }
    }
    drawSketchOverlay();
  }

  return { start, update, get running() { return running; } };
}
