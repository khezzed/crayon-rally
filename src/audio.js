// Overhauled Web Audio Engine for Crayon Rally:
// - Smooth warm filtered rally engine (sub-sine + warm triangle + soft-clipped harmonic + gear-shift exhaust burbles!)
// - Layered crunchy SFX: wooden crate smash, paper rip, rubber boing, boost-pad shimmer, ramp launch, suspension thud, car crunch
// - Toggleable upbeat 128 BPM procedural sketchbook groove (walking bass + sunny marimba/keys + brushed percussion)
// - Seamless automatic loader for ACE-Step 1.5 music tracks (`./assets/music/theme.mp3|.wav|.ogg` or Settings file loader!)
import { clamp } from './math.js';

function makeSoftClipCurve(amount = 2.4) {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * amount);
  }
  return curve;
}

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let recordDest = null;
  let sfxBus = null;
  let musicBus = null;

  // Smooth filtered rally engine nodes
  let subOsc = null;
  let mainOsc = null;
  let harmOsc = null;
  let engineFilter = null;
  let engineGain = null;

  let driftFilter = null;
  let driftGain = null;
  let rainGain = null;
  let noiseBuf = null;

  // State & settings
  let muted = false;
  let unlocked = false;
  let targetRain = 0;
  let masterVol = 0.8;
  let musicEnabled = true;
  let musicVol = 0.55;
  let engineEnabled = true;
  let weatherAudioEnabled = true;

  let prevGear = 0;
  let prevThrottle = 0;

  // External ACE-Step 1.5 studio track playback state
  let customTrackBuf = null;
  let customTrackSrc = null;
  let customTrackName = '';
  let customProbeDone = false;

  // Upbeat 128 BPM Procedural Sketchbook Rally Groove scheduler
  const STEP_SEC = 60 / 128 / 2; // 8th-note groove (~0.234s)
  let musicTimer = null;
  let nextStepTime = 0;
  let stepIdx = 0;
  let raceActive = false;

  // Catchy sunlit C-major / A-minor jazz-rally 32-step (4-bar) progression
  const BASS_MIDI = [
    48, 0, 52, 55,  57, 0, 55, 52,
    53, 0, 57, 60,  55, 59, 55, 50,
    48, 0, 55, 52,  57, 0, 60, 57,
    53, 57, 60, 57, 55, 0, 50, 55,
  ];
  const LEAD_MIDI = [
    72, 0, 76, 0,   79, 76, 74, 72,
    69, 0, 72, 74,  76, 0, 0,  74,
    72, 74, 76, 0,  79, 81, 79, 76,
    74, 0, 72, 69,  71, 74, 79, 0,
  ];
  const CHORD_BARS = [
    [60, 64, 67, 71], // Cmaj7
    [57, 60, 64, 67], // Am7
    [53, 57, 60, 64], // Fmaj7
    [55, 59, 62, 65], // G7
  ];

  const midiToHz = m => 440 * Math.pow(2, (m - 69) / 12);

  function init() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx();
    unlocked = true;

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.48 * masterVol;
    master.connect(ctx.destination);
    if (typeof ctx.createMediaStreamDestination === 'function') {
      recordDest = ctx.createMediaStreamDestination();
      master.connect(recordDest);
    }

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 1.0;
    sfxBus.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = musicEnabled ? 0.42 * musicVol : 0;
    musicBus.connect(master);

    // ---- 1. Smooth Warm Multi-Layer Rally Engine (ZERO harsh raw sawtooth drone!) ----
    subOsc = ctx.createOscillator();
    mainOsc = ctx.createOscillator();
    harmOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    mainOsc.type = 'triangle';
    harmOsc.type = 'triangle';

    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;
    const mainGain = ctx.createGain();
    mainGain.gain.value = 0.48;
    const harmShaper = ctx.createWaveShaper();
    harmShaper.curve = makeSoftClipCurve(2.2);
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.22;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 280;
    engineFilter.Q.value = 1.4;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    subOsc.connect(subGain);
    mainOsc.connect(mainGain);
    harmOsc.connect(harmShaper);
    harmShaper.connect(harmGain);

    subGain.connect(engineFilter);
    mainGain.connect(engineFilter);
    harmGain.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(sfxBus);

    subOsc.start();
    mainOsc.start();
    harmOsc.start();

    // ---- 2. Shared Filtered Brown/Pink Noise Buffer for Scrub, Rain, Wood, Paper & Crashes ----
    const bufLen = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.09 * white) / 1.09;
      data[i] = last * 2.8;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 920;
    driftFilter.Q.value = 1.5;

    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    noiseSrc.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(sfxBus);
    noiseSrc.start();

    // Rain patter loop
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1950;
    rainFilter.Q.value = 0.7;
    rainGain = ctx.createGain();
    rainGain.gain.value = weatherAudioEnabled ? targetRain * 0.22 : 0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(sfxBus);
    rainSrc.start();

    // Start upbeat procedural sketchbook music groove (and support instant loading of ACE-Step 1.5 tracks via Settings!)
    startMusicLoop();
  }

  async function loadMusicUrl(url, label = 'Custom Track') {
    init();
    if (!ctx) return false;
    try {
      const res = await fetch(url);
      if (!res.ok) return false;
      const arr = await res.arrayBuffer();
      customTrackBuf = await ctx.decodeAudioData(arr);
      customTrackName = label;
      if (musicEnabled) startCustomTrack();
      return true;
    } catch {
      return false;
    }
  }

  function startCustomTrack() {
    if (!ctx || !customTrackBuf) return;
    stopCustomTrack();
    customTrackSrc = ctx.createBufferSource();
    customTrackSrc.buffer = customTrackBuf;
    customTrackSrc.loop = true;
    customTrackSrc.connect(musicBus);
    customTrackSrc.start(ctx.currentTime + 0.05);
  }

  function stopCustomTrack() {
    if (customTrackSrc) {
      try { customTrackSrc.stop(); } catch {}
      try { customTrackSrc.disconnect(); } catch {}
      customTrackSrc = null;
    }
  }

  async function loadCustomMusicFile(file) {
    init();
    if (!ctx || !file) return false;
    try {
      const arr = await file.arrayBuffer();
      customTrackBuf = await ctx.decodeAudioData(arr);
      customTrackName = file.name;
      if (musicEnabled) startCustomTrack();
      return true;
    } catch {
      return false;
    }
  }

  // ---- Procedural Sketchbook Music Groove Scheduler (runs only when no ACE-Step file is playing) ----
  function playMusicNote(freq, startT, dur, type = 'triangle', vol = 0.14, lpFreq = 1600) {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startT);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(lpFreq, startT);
    g.gain.setValueAtTime(0.0001, startT);
    g.gain.linearRampToValueAtTime(vol, startT + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, startT + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(musicBus);
    osc.start(startT);
    osc.stop(startT + dur + 0.03);
  }

  function playBrushHit(startT, accent = false) {
    if (!noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = accent ? 2400 : 4200;
    const g = ctx.createGain();
    const v = accent ? 0.13 : 0.055;
    g.gain.setValueAtTime(v, startT);
    g.gain.exponentialRampToValueAtTime(0.001, startT + (accent ? 0.11 : 0.05));
    src.connect(filt);
    filt.connect(g);
    g.connect(musicBus);
    src.start(startT, Math.random() * 1.2, 0.14);
  }

  function playSoftKick(startT) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, startT);
    osc.frequency.exponentialRampToValueAtTime(46, startT + 0.11);
    g.gain.setValueAtTime(0.22, startT);
    g.gain.exponentialRampToValueAtTime(0.001, startT + 0.14);
    osc.connect(g);
    g.connect(musicBus);
    osc.start(startT);
    osc.stop(startT + 0.16);
  }

  function startMusicLoop() {
    if (musicTimer) return;
    nextStepTime = ctx.currentTime + 0.1;
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || !musicEnabled || muted || customTrackSrc) {
        if (ctx) nextStepTime = ctx.currentTime + 0.1;
        return;
      }
      while (nextStepTime < ctx.currentTime + 0.16) {
        const s = stepIdx % 32;
        const bar = (s >> 3) & 3;
        const t0 = nextStepTime;
        const energy = raceActive ? 1.0 : 0.62;

        // Warm walking upright bass
        const bm = BASS_MIDI[s];
        if (bm) playMusicNote(midiToHz(bm), t0, STEP_SEC * 1.45, 'triangle', 0.22 * energy, 620);

        // Sunny wooden marimba / keys lead melody during active racing
        const lm = LEAD_MIDI[s];
        if (lm && raceActive) {
          playMusicNote(midiToHz(lm), t0, STEP_SEC * 0.85, 'sine', 0.13, 2400);
          playMusicNote(midiToHz(lm + 12), t0, STEP_SEC * 0.35, 'triangle', 0.04, 3200);
        }

        // Warm off-beat sketchbook chord stabs
        if (s % 8 === 0 || s % 8 === 3 || s % 8 === 6) {
          const chord = CHORD_BARS[bar];
          for (const n of chord) {
            playMusicNote(midiToHz(n), t0, STEP_SEC * 0.9, 'triangle', 0.042 * energy, 1300);
          }
        }

        // Bouncy kick + jazz brush snare & shaker
        if (s % 4 === 0) playSoftKick(t0);
        if (s % 4 === 2) playBrushHit(t0, true);
        else playBrushHit(t0, false);

        nextStepTime += STEP_SEC;
        stepIdx = (stepIdx + 1) % 32;
      }
    }, 50);
  }

  function setMuted(m) {
    muted = m;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.48 * masterVol, ctx.currentTime, 0.04);
    }
  }

  function applyAudioSettings(vol, engOn, weatherOn, musOn = musicEnabled, musVol = musicVol) {
    masterVol = clamp(vol, 0, 1);
    engineEnabled = Boolean(engOn);
    weatherAudioEnabled = Boolean(weatherOn);
    musicEnabled = Boolean(musOn);
    musicVol = clamp(musVol, 0, 1);

    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.48 * masterVol, ctx.currentTime, 0.04);
    }
    if (musicBus && ctx) {
      musicBus.gain.setTargetAtTime(musicEnabled ? 0.44 * musicVol : 0, ctx.currentTime, 0.08);
      if (musicEnabled && customTrackBuf && !customTrackSrc) startCustomTrack();
      if (!musicEnabled && customTrackSrc) stopCustomTrack();
    }
    if (rainGain && ctx) {
      rainGain.gain.setTargetAtTime(weatherAudioEnabled ? targetRain * 0.22 : 0, ctx.currentTime, 0.12);
    }
  }

  function playNoiseBurst(dur = 0.14, freq = 900, q = 1.2, vol = 0.24, filterType = 'bandpass') {
    if (!unlocked || !ctx || muted || !noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, now);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(sfxBus);
    src.start(now, Math.random() * 1.1, dur + 0.04);
  }

  function tone(freq, dur = 0.14, type = 'triangle', vol = 0.25, slideTo = null) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  // Crisp rally exhaust gear-shift burble / crackle pop!
  function playExhaustBurble() {
    if (!unlocked || !ctx || muted || !engineEnabled) return;
    tone(110, 0.055, 'triangle', 0.14, 52);
    playNoiseBurst(0.06, 480, 1.8, 0.12);
    setTimeout(() => {
      tone(92, 0.045, 'triangle', 0.10, 48);
      playNoiseBurst(0.05, 620, 1.4, 0.09);
    }, 52);
  }

  function update(car, active, throttleInput = 0) {
    raceActive = active;
    if (!unlocked || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!active || !car) {
      engineGain.gain.setTargetAtTime(0, now, 0.08);
      driftGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }

    const speed = Math.abs(car.vf);
    const norm = clamp(speed / 78, 0, 1.18);
    const gear = Math.min(4, Math.floor(norm * 4.5));
    const gearMin = gear / 4.6;
    const gearSpan = 1 / 4.1;
    const rpm = clamp((norm - gearMin) / gearSpan, 0.08, 1.16);

    // Trigger exhaust pop on upshift or abrupt high-speed throttle lift!
    if (gear > prevGear && speed > 22) {
      playExhaustBurble();
      car.shiftPopTimer = 0.14;
    } else if (prevThrottle > 0.65 && throttleInput < 0.15 && speed > 44) {
      playExhaustBurble();
    }
    prevGear = gear;
    prevThrottle = throttleInput;

    const baseFreq = 58 + rpm * 108 + gear * 13 + (car.boostTimer > 0 ? 28 : 0);
    subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.045);
    mainOsc.frequency.setTargetAtTime(baseFreq, now, 0.045);
    harmOsc.frequency.setTargetAtTime(baseFreq * 2.004, now, 0.045);
    engineFilter.frequency.setTargetAtTime(210 + rpm * 460 + (car.boostTimer > 0 ? 280 : 0), now, 0.05);
    engineGain.gain.setTargetAtTime(engineEnabled ? 0.15 + rpm * 0.075 : 0, now, 0.06);

    // Silence tire scrub when airborne off a wooden jump ramp!
    const airborne = (car.airY || 0) > 0.25;
    const slip = Math.abs(car.vl);
    const driftLoud = !airborne && (car.drifting || slip > 5.0) ? clamp((slip - 2.5) / 12.0, 0, 1) * 0.22 : 0;
    const curbLoud = !airborne && (car.onCurb || car.onSidewalk || car.offRoad) && speed > 8 ? 0.12 : 0;
    driftFilter.frequency.setTargetAtTime(car.onCurb ? 340 : car.offRoad ? 440 : car.onSidewalk ? 520 : 880 + slip * 48, now, 0.05);
    driftGain.gain.setTargetAtTime(Math.max(driftLoud, curbLoud), now, 0.05);
  }

  function setRain(level) {
    targetRain = clamp(level, 0, 1);
    if (rainGain && ctx) {
      rainGain.gain.setTargetAtTime(weatherAudioEnabled ? targetRain * 0.22 : 0, ctx.currentTime, 0.2);
    }
  }

  return {
    init,
    update,
    setMuted,
    applyAudioSettings,
    setRain,
    loadCustomMusicFile,
    loadMusicUrl,
    get muted() {
      return muted;
    },
    get customTrackName() {
      return customTrackName;
    },
    playHorn() {
      tone(349.23, 0.20, 'triangle', 0.18);
      tone(440.0, 0.20, 'triangle', 0.15);
    },
    playWoodSmash() {
      tone(195, 0.09, 'triangle', 0.28, 72);
      playNoiseBurst(0.16, 1150, 1.3, 0.28);
      setTimeout(() => playNoiseBurst(0.10, 1750, 1.6, 0.16), 35);
    },
    playPlasticBonk() {
      tone(310, 0.09, 'sine', 0.24, 145);
      playNoiseBurst(0.08, 1600, 1.8, 0.14);
    },
    playBoostPad() {
      tone(523.25, 0.14, 'triangle', 0.22, 784);
      setTimeout(() => tone(783.99, 0.22, 'triangle', 0.22, 1175), 55);
      playNoiseBurst(0.20, 2200, 1.1, 0.14);
    },
    playRampLaunch() {
      tone(185, 0.16, 'triangle', 0.24, 420);
      playNoiseBurst(0.24, 850, 0.9, 0.18);
    },
    playLanding() {
      tone(105, 0.14, 'sine', 0.30, 42);
      playNoiseBurst(0.12, 420, 1.0, 0.18);
    },
    playWeapon(kind) {
      if (kind === 'pickup') {
        tone(523, 0.08, 'triangle', 0.22);
        setTimeout(() => tone(698, 0.11, 'triangle', 0.22), 68);
      } else if (kind === 'ready') {
        tone(880, 0.16, 'triangle', 0.24, 1046);
      } else if (kind === 'pencil') {
        tone(760, 0.16, 'triangle', 0.24, 210);
        playNoiseBurst(0.12, 1800, 1.4, 0.18);
      } else if (kind === 'plane') {
        // Crisp folded-paper air-slice swoosh!
        tone(440, 0.26, 'triangle', 0.20, 890);
        playNoiseBurst(0.22, 2400, 1.8, 0.22);
      } else if (kind === 'eraser') {
        // Springy rubber boing-thud!
        tone(290, 0.15, 'sine', 0.26, 130);
        setTimeout(() => tone(190, 0.10, 'sine', 0.18, 260), 65);
      } else if (kind === 'highlighter') {
        tone(320, 0.38, 'triangle', 0.22, 980);
        tone(640, 0.34, 'sine', 0.20, 1280);
        playNoiseBurst(0.32, 1400, 0.8, 0.18);
      } else if (kind === 'shield') {
        tone(587, 0.14, 'sine', 0.24);
        setTimeout(() => tone(880, 0.22, 'triangle', 0.22), 75);
      } else if (kind === 'block') {
        tone(960, 0.16, 'triangle', 0.22, 540);
        playNoiseBurst(0.14, 2800, 1.5, 0.18);
      } else if (kind === 'hit') {
        tone(165, 0.24, 'triangle', 0.32, 46);
        tone(340, 0.14, 'sine', 0.22, 90);
        playNoiseBurst(0.22, 920, 0.9, 0.28);
      }
    },
    playCountdown(go = false) {
      tone(go ? 660 : 440, go ? 0.34 : 0.16, 'triangle', 0.26, go ? 880 : null);
    },
    playBoost() {
      tone(240, 0.30, 'triangle', 0.20, 620);
      tone(480, 0.26, 'sine', 0.18, 920);
      playNoiseBurst(0.22, 1500, 1.0, 0.14);
    },
    playBump(strength = 0.7) {
      const s = clamp(strength, 0.3, 1.0);
      tone(125, 0.12, 'sine', 0.30 * s, 46);
      playNoiseBurst(0.13, 680, 1.0, 0.22 * s);
    },
    playLap() {
      tone(523.25, 0.12, 'triangle', 0.22);
      setTimeout(() => tone(659.25, 0.14, 'triangle', 0.22), 95);
      setTimeout(() => tone(783.99, 0.22, 'triangle', 0.24), 190);
    },
    playFinish() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        setTimeout(() => tone(f, 0.26, 'triangle', 0.25), idx * 105);
      });
    },
    getRecordStream: () => (recordDest ? recordDest.stream : null),
  };
}
