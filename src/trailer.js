// Crayon Rally — Autonomous AI-Bot Gameplay Trailer Director & Live Canvas+Audio Recorder
// Triggered via `?trailer=1`: AI bots control ALL racers (including the player's car) from the
// player's chase-cam perspective across all 3 maps, both modes, drifting, 3D stationery pickups & weapons!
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
  // Composite 1280x720 recording canvas (GL + HUD + crisp sketchbook trailer overlays!)
  const recCanvas = document.createElement('canvas');
  recCanvas.width = 1280;
  recCanvas.height = 720;
  const rctx = recCanvas.getContext('2d');

  let elapsed = 0;
  let running = false;
  let finished = false;
  let recorder = null;
  let chunks = [];
  let caption = null; // { title, sub, t0, t1 }
  let titleCard = null; // { heading, sub, footer, t0, t1 }
  let fadeAlpha = 0;
  let fadeDir = 0;

  // Hide normal browser chrome overlays so the trailer frame is 100% pure gameplay!
  document.getElementById('top-toolbar')?.classList.add('hidden');
  document.getElementById('title-overlay')?.classList.add('hidden');
  document.getElementById('touch-controls')?.classList.add('hidden');
  document.getElementById('mobile-ctrl-overlay')?.classList.add('hidden');

  function enableHeroAi(topSpeed = 73.5) {
    const p = getPlayer();
    if (!p) return;
    p.aiControlled = true;
    p.ai = { topSpeed, laneOffset: 0, lookAhead: 19 };
  }

  function packRivalsAroundHero(uHero, speed = 56) {
    const track = getTrack();
    const cars = getCars();
    const N = track.samples.length;
    const offsets = [0.014, 0.024, 0.032, -0.008, 0.019];
    const lats = [-6.2, 5.5, -1.5, 6.8, -7.2];
    let rIdx = 0;
    for (const c of cars) {
      if (c.isPlayer) {
        placeCarAtU(c, uHero, 0, speed);
      } else {
        const uR = (uHero + offsets[rIdx % offsets.length] + 1) % 1;
        placeCarAtU(c, uR, lats[rIdx % lats.length], speed * 0.94);
        rIdx++;
      }
    }
  }

  // Punchy ~36-second high-energy cinematic beat choreography (100% live AI-bot gameplay!)
  const cues = [
    // BEAT 1 (0.0s): Bellview Town · 3-Lap Race · Opening Title Card + Pack Launch!
    {
      at: 0.0,
      fn: () => {
        setCar(0); // Apex GT Fastback
        loadMap('bellview');
        setWeather(0); // Golden Afternoon
        startRaceImmediate();
        enableHeroAi(75);
        titleCard = {
          heading: 'CRAYON RALLY',
          sub: 'Hand-Colored 3D Combat Arcade Racing',
          footer: '',
          t0: 0.0,
          t1: 2.8,
        };
        caption = null;
      },
    },
    // BEAT 2 (3.2s): High-Speed Pack Drifting around Station Curve & Old Town!
    {
      at: 3.2,
      fn: () => {
        fadeAlpha = 0.7;
        packRivalsAroundHero(0.115, 65);
        enableHeroAi(76);
        caption = { title: 'SHARP ARCADE DRIFTING', sub: '3-Tier Wax Boosts · 31m 4-Lane Boulevards', t0: 3.2, t1: 8.2 };
      },
    },
    // BEAT 3 (8.6s): Alpenglow Sunrise · 3-in-a-Row 3D Stationery Power-Ups & Weapons Combat!
    {
      at: 8.6,
      fn: () => {
        fadeAlpha = 0.8;
        setWeather(1); // Alpenglow Sunrise
        packRivalsAroundHero(0.038, 60);
        enableHeroAi(74);
        caption = { title: '3D STATIONERY POWER-UPS & WEAPONS', sub: 'Pencil Darts · Homing Paper Airplanes · Paperclip Shield', t0: 8.6, t1: 14.6 };
      },
    },
    { at: 10.6, fn: () => giveItemOnly('plane') },
    { at: 11.7, fn: () => giveAndFireItem('plane', false) },
    { at: 12.9, fn: () => giveAndFireItem('pencil', false) },
    { at: 13.7, fn: () => giveAndFireItem('highlighter', false) },
    // BEAT 4 (15.0s): Redrock Canyon · Crimson Sunset · Giant Natural Sandstone Archway!
    {
      at: 15.0,
      fn: () => {
        fadeAlpha = 0.9;
        setCar(1); // Group-B Rally Legend
        loadMap('canyon');
        setWeather(2); // Crimson Sunset!
        startRaceImmediate();
        packRivalsAroundHero(0.022, 62);
        enableHeroAi(75);
        caption = { title: 'REDROCK CANYON', sub: 'Natural Sandstone Arches · Route-66 Diner · Desert Mesas', t0: 15.0, t1: 19.6 };
      },
    },
    // BEAT 5 (20.0s): Redrock Canyon · Full-Width 31m Cliff-to-Cliff Valley Gap Jump!
    {
      at: 20.0,
      fn: () => {
        fadeAlpha = 0.85;
        packRivalsAroundHero(0.205, 66);
        enableHeroAi(78);
        caption = { title: 'CLIFF-TO-CLIFF VALLEY JUMPS', sub: 'Build Momentum & Soar Across the Canyon Chasm', t0: 20.0, t1: 24.4 };
      },
    },
    // BEAT 6 (24.8s): Free City Drive Mode · Starlit Night · Dakar Baja Truck Traffic Destruction!
    {
      at: 24.8,
      fn: () => {
        fadeAlpha = 0.9;
        setCar(3); // Dakar Baja Trophy Truck
        loadMap('bellview');
        setWeather(3); // Starlit Night!
        startFreeDriveImmediate();
        placeCarAtU(getPlayer(), 0.04, 4.0, 56);
        enableHeroAi(74);
        giveAndFireItem('shield', false);
        caption = { title: 'FREE CITY DRIVE MODE', sub: 'Two-Way City Traffic · Smashable Props · Wreck Combos', t0: 24.8, t1: 29.4 };
      },
    },
    { at: 27.0, fn: () => giveAndFireItem('highlighter', false) },
    // BEAT 7 (29.8s): Frostpine Village · Exclusive Snow Holiday Map (Afternoon -> Christmas Night)!
    {
      at: 29.8,
      fn: () => {
        fadeAlpha = 0.9;
        setCar(2); // Vintage GP Speedster
        loadMap('frostpine');
        setWeather(0); // Crisp Snowy Afternoon
        startRaceImmediate();
        packRivalsAroundHero(0.015, 58);
        enableHeroAi(74);
        caption = { title: 'FROSTPINE VILLAGE', sub: 'Exclusive Snow · Gingerbread Chalets · Holiday Lights', t0: 29.8, t1: 34.4 };
      },
    },
    {
      at: 32.2,
      fn: () => {
        fadeAlpha = 0.55;
        setWeather(3); // Starlit Christmas Night!
      },
    },
    // BEAT 8 (34.6s): Outro Title & CTA Card!
    {
      at: 34.6,
      fn: () => {
        caption = null;
        titleCard = {
          heading: 'CRAYON RALLY',
          sub: '3 Maps · 2 Modes · 4 Cars · Public & Private Online Rooms',
          footer: 'Play Free at crayon-rally.vercel.app',
          t0: 34.6,
          t1: 37.8,
        };
      },
    },
    // STOP & UPLOAD RECORDING (37.6s)
    {
      at: 37.6,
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

    // Crisp bottom-center feature callout pill (never blocks car or speedometer!)
    if (caption && elapsed >= caption.t0 && elapsed <= caption.t1) {
      const fadeIn = clamp((elapsed - caption.t0) / 0.35, 0, 1);
      const fadeOut = clamp((caption.t1 - elapsed) / 0.35, 0, 1);
      const a = Math.min(fadeIn, fadeOut);
      rctx.save();
      rctx.globalAlpha = a;
      const bw = 540, bh = 66;
      const bx = (W - bw) * 0.5, by = 22;
      rctx.fillStyle = 'rgba(248, 240, 222, 0.94)';
      rctx.strokeStyle = '#3d2c30';
      rctx.lineWidth = 3.2;
      rctx.beginPath();
      rctx.roundRect(bx, by, bw, bh, 14);
      rctx.fill();
      rctx.stroke();

      rctx.font = `700 22px ${FONT_DISPLAY}`;
      rctx.fillStyle = '#df533c';
      rctx.textAlign = 'center';
      rctx.textBaseline = 'middle';
      rctx.fillText(caption.title, W * 0.5, by + 24);

      rctx.font = `600 15.5px ${FONT_HAND}`;
      rctx.fillStyle = '#4a383c';
      rctx.fillText(caption.sub, W * 0.5, by + 48);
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

      const cw = 660, ch = titleCard.footer ? 196 : 154;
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

      rctx.font = `700 21px ${FONT_HAND}`;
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
    logRemote('TrailerDirector started (video-only MediaRecorder 30fps)');

    const videoStream = recCanvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
      ? 'video/webm;codecs=vp8'
      : 'video/webm';

    recorder = new MediaRecorder(videoStream, { mimeType: mime, videoBitsPerSecond: 6_500_000 });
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
