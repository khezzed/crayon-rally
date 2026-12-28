// High-Octane Arcade Motorsport Audio Engine for Crayon Rally:
// - 6-Speed Close-Ratio Racing Powertrain: sub-boxer punch + warmly driven exhaust growl + fifth-harmonic cylinder bark
//   + resonant manifold formant + turbocharger spool whine + upshift crackle / blow-off flutter + downshift rev-match!
// - Real Racing Sensory Layers: dual-layer tire screech (asphalt scrub + rubber squeal), high-speed aero wind rush,
//   tactile apex-curb rumble-strip thrum, drift-charge tier chimes, starting-grid revving & rival pass-by Doppler whooshes!
// - Electrifying 148 BPM Arcade-Rally Procedural Soundtrack (driving 16th bass, punchy drums, brassy power stabs,
//   soaring racing lead & Final-Lap overdrive) + seamless Custom Music Track playback!
import { clamp } from './math.js';

function makeExhaustCurve(amount = 2.8) {
  const n = 256;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    // Slight asymmetric warm tube/exhaust saturation for rich even + odd racing harmonics!
    curve[i] = Math.tanh((x + 0.14 * x * x) * amount);
  }
  return curve;
}

export function createAudioEngine() {
  let ctx = null;
  let comp = null;
  let master = null;
  let recordDest = null;
  let sfxBus = null;
  let musicBus = null;

  // 4-Voice Sport/Rally Powertrain
  let subOsc = null;
  let mainOsc = null;
  let harmOsc = null;
  let turboOsc = null;
  let engineFormant = null;
  let engineFilter = null;
  let engineGain = null;
  let turboGain = null;

  // Road, Tire Screech, Curb Rumble & High-Speed Wind Layers
  let driftFilter = null;
  let driftGain = null;
  let squealFilter = null;
  let squealGain = null;
  let windFilter = null;
  let windGain = null;
  let curbOsc = null;
  let curbGain = null;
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
  let prevDriftTier = 0;
  let gridRev = 0.08;
  let lastPassWhooshAt = 0;
  const passCooldowns = new WeakMap();

  // Custom Music Track playback state
  let customTrackBuf = null;
  let customTrackSrc = null;
  let customTrackName = '';

  // High-Energy 148 BPM Arcade-Rally Soundtrack Scheduler (16th-note pulse!)
  let musicTimer = null;
  let nextStepTime = 0;
  let stepIdx = 0;
  let raceActive = false;
  let finalLapMode = false;

  // Driving D-Minor / F-Major Arcade Racing Progression (64 sixteenth-note steps = 4 high-octane bars!)
  // Bars: Dm -> Bb -> C -> A7/C -> thrilling OutRun / Mario Kart motorsport drive!
  const BASS_16 = [
    // Bar 1: Dm driving octave gallop
    50, 50, 62, 50,  50, 57, 50, 62,  50, 50, 62, 50,  53, 55, 57, 50,
    // Bar 2: Bb soaring lift
    46, 46, 58, 46,  46, 53, 46, 58,  46, 46, 58, 46,  50, 53, 58, 53,
    // Bar 3: C turbo surge
    48, 48, 60, 48,  48, 55, 48, 60,  48, 48, 60, 48,  52, 55, 60, 55,
    // Bar 4: A7 -> C turnaround!
    45, 45, 57, 45,  48, 48, 60, 48,  50, 52, 53, 55,  57, 0,  55, 52,
  ];
  const LEAD_16 = [
    // Bar 1
    74, 0, 77, 0,  81, 0, 79, 77,  74, 0, 72, 74,  77, 0, 74, 0,
    // Bar 2
    70, 0, 74, 0,  77, 0, 81, 79,  77, 0, 74, 0,   72, 74, 77, 0,
    // Bar 3
    79, 0, 76, 0,  72, 0, 76, 79,  84, 0, 81, 79,  76, 0, 79, 0,
    // Bar 4
    81, 0, 79, 77, 76, 0, 74, 72,  74, 0, 77, 81,  86, 0, 81, 0,
  ];
  const CHORD_BARS = [
    [62, 65, 69], // Dm
    [58, 62, 65], // Bb
    [60, 64, 67], // C
    [57, 61, 64], // A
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

    // Punchy broadcast-style master compressor so engine, screech, boosts & music sit tight together!
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 14;
    comp.ratio.value = 4.5;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;

    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.54 * masterVol;
    comp.connect(master);
    master.connect(ctx.destination);
    if (typeof ctx.createMediaStreamDestination === 'function') {
      recordDest = ctx.createMediaStreamDestination();
      master.connect(recordDest);
    }

    sfxBus = ctx.createGain();
    sfxBus.gain.value = 1.05;
    sfxBus.connect(comp);

    musicBus = ctx.createGain();
    musicBus.gain.value = musicEnabled ? 0.44 * musicVol : 0;
    musicBus.connect(comp);

    // ---- 1. 4-Voice Sport/Rally Racing Powertrain ----
    subOsc = ctx.createOscillator();
    mainOsc = ctx.createOscillator();
    harmOsc = ctx.createOscillator();
    turboOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    mainOsc.type = 'sawtooth';
    harmOsc.type = 'triangle';
    turboOsc.type = 'sine';

    const subGain = ctx.createGain();
    subGain.gain.value = 0.62;

    const mainShaper = ctx.createWaveShaper();
    mainShaper.curve = makeExhaustCurve(2.6);
    const mainGain = ctx.createGain();
    mainGain.gain.value = 0.44;

    const harmShaper = ctx.createWaveShaper();
    harmShaper.curve = makeExhaustCurve(1.9);
    const harmGain = ctx.createGain();
    harmGain.gain.value = 0.30;

    // Resonant exhaust-manifold formant (gives throaty motorsport growl!)
    engineFormant = ctx.createBiquadFilter();
    engineFormant.type = 'peaking';
    engineFormant.frequency.value = 540;
    engineFormant.Q.value = 1.6;
    engineFormant.gain.value = 5.5;

    engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 460;
    engineFilter.Q.value = 1.8;

    engineGain = ctx.createGain();
    engineGain.gain.value = 0.0;

    subOsc.connect(subGain);
    mainOsc.connect(mainShaper);
    mainShaper.connect(mainGain);
    harmOsc.connect(harmShaper);
    harmShaper.connect(harmGain);

    subGain.connect(engineFormant);
    mainGain.connect(engineFormant);
    harmGain.connect(engineFormant);
    engineFormant.connect(engineFilter);
    engineFilter.connect(engineGain);
    engineGain.connect(sfxBus);

    // Dedicated Turbocharger / Supercharger Spool Whine Layer!
    const turboFilter = ctx.createBiquadFilter();
    turboFilter.type = 'bandpass';
    turboFilter.frequency.value = 1650;
    turboFilter.Q.value = 1.4;
    turboGain = ctx.createGain();
    turboGain.gain.value = 0;
    turboOsc.connect(turboFilter);
    turboFilter.connect(turboGain);
    turboGain.connect(sfxBus);

    subOsc.start();
    mainOsc.start();
    harmOsc.start();
    turboOsc.start();

    // ---- 2. Shared Noise Buffer for Tire Screech, Wind Rush, Rain & Crunchy Racing SFX ----
    const bufLen = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.14 * white) / 1.14;
      data[i] = clamp(last * 2.4 + white * 0.28, -1, 1);
    }

    // Layer A: Asphalt Scrub & Gravel Skid
    const driftSrc = ctx.createBufferSource();
    driftSrc.buffer = noiseBuf;
    driftSrc.loop = true;
    driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 980;
    driftFilter.Q.value = 1.4;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSrc.connect(driftFilter);
    driftFilter.connect(driftGain);
    driftGain.connect(sfxBus);
    driftSrc.start();

    // Layer B: High-Resonance Rubber Tire Squeal (sings during sharp drifts!)
    const squealSrc = ctx.createBufferSource();
    squealSrc.buffer = noiseBuf;
    squealSrc.loop = true;
    squealFilter = ctx.createBiquadFilter();
    squealFilter.type = 'bandpass';
    squealFilter.frequency.value = 1780;
    squealFilter.Q.value = 6.2;
    squealGain = ctx.createGain();
    squealGain.gain.value = 0;
    squealSrc.connect(squealFilter);
    squealFilter.connect(squealGain);
    squealGain.connect(sfxBus);
    squealSrc.start();

    // Layer C: High-Speed Aero Wind Rush (> 105 km/h & turbo boosts!)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 720;
    windFilter.Q.value = 0.65;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(sfxBus);
    windSrc.start();

    // Layer D: Tactile Apex-Curb Rumble-Strip Thrum!
    curbOsc = ctx.createOscillator();
    curbOsc.type = 'triangle';
    curbOsc.frequency.value = 54;
    const curbFilt = ctx.createBiquadFilter();
    curbFilt.type = 'lowpass';
    curbFilt.frequency.value = 180;
    curbGain = ctx.createGain();
    curbGain.gain.value = 0;
    curbOsc.connect(curbFilt);
    curbFilt.connect(curbGain);
    curbGain.connect(sfxBus);
    curbOsc.start();

    // Layer E: Rain patter loop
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

  // ---- High-Octane 148 BPM Arcade-Rally Procedural Soundtrack ----
  function playSynthNote(freq, startT, dur, type = 'sawtooth', vol = 0.14, lpStart = 2200, lpEnd = 700) {
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startT);
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(lpStart, startT);
    filt.frequency.exponentialRampToValueAtTime(Math.max(120, lpEnd), startT + dur);
    filt.Q.value = 1.4;
    g.gain.setValueAtTime(0.0001, startT);
    g.gain.linearRampToValueAtTime(vol, startT + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, startT + dur);
    osc.connect(filt);
    filt.connect(g);
    g.connect(musicBus);
    osc.start(startT);
    osc.stop(startT + dur + 0.03);
  }

  function playRacingKick(startT, punch = 1.0) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155, startT);
    osc.frequency.exponentialRampToValueAtTime(44, startT + 0.095);
    g.gain.setValueAtTime(0.28 * punch, startT);
    g.gain.exponentialRampToValueAtTime(0.001, startT + 0.13);
    osc.connect(g);
    g.connect(musicBus);
    osc.start(startT);
    osc.stop(startT + 0.15);
  }

  function playRacingSnare(startT, energy = 1.0) {
    if (!noiseBuf) return;
    // Snappy snare crack + body punch!
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 2300;
    filt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18 * energy, startT);
    g.gain.exponentialRampToValueAtTime(0.001, startT + 0.11);
    src.connect(filt);
    filt.connect(g);
    g.connect(musicBus);
    src.start(startT, Math.random() * 1.1, 0.13);

    const body = ctx.createOscillator();
    const bg = ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(210, startT);
    body.frequency.exponentialRampToValueAtTime(115, startT + 0.06);
    bg.gain.setValueAtTime(0.14 * energy, startT);
    bg.gain.exponentialRampToValueAtTime(0.001, startT + 0.075);
    body.connect(bg);
    bg.connect(musicBus);
    body.start(startT);
    body.stop(startT + 0.085);
  }

  function playHiHat(startT, open = false, energy = 1.0) {
    if (!noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = open ? 5200 : 6800;
    const g = ctx.createGain();
    g.gain.setValueAtTime((open ? 0.075 : 0.045) * energy, startT);
    g.gain.exponentialRampToValueAtTime(0.001, startT + (open ? 0.12 : 0.036));
    src.connect(filt);
    filt.connect(g);
    g.connect(musicBus);
    src.start(startT, Math.random() * 1.1, open ? 0.14 : 0.05);
  }

  function startMusicLoop() {
    if (musicTimer) return;
    nextStepTime = ctx.currentTime + 0.1;
    musicTimer = setInterval(() => {
      if (!ctx || ctx.state !== 'running' || !musicEnabled || muted || customTrackSrc) {
        if (ctx) nextStepTime = ctx.currentTime + 0.1;
        return;
      }
      const bpm = finalLapMode ? 158 : 148;
      const stepSec = 60 / bpm / 4; // Crisp 16th-note racing pulse!

      while (nextStepTime < ctx.currentTime + 0.15) {
        const s = stepIdx % 64;
        const bar = (s >> 4) & 3;
        const t0 = nextStepTime;
        const energy = raceActive ? 1.0 : 0.58;

        // 1. Driving 16th-Note Synth-Rock Racing Bassline!
        const bm = BASS_16[s];
        if (bm && (raceActive || s % 2 === 0)) {
          const accent = s % 4 === 0 ? 1.0 : 0.78;
          playSynthNote(midiToHz(bm), t0, stepSec * 1.2, 'sawtooth', 0.18 * energy * accent, 1100, 320);
        }

        // 2. Soaring Arcade-Rally Lead Melody (full-throttle during racing!)
        const lm = LEAD_16[s];
        if (lm && raceActive) {
          const hz = midiToHz(lm + (finalLapMode ? 2 : 0));
          playSynthNote(hz, t0, stepSec * 1.85, 'sawtooth', 0.10, 3400, 1400);
          playSynthNote(hz * 1.004, t0, stepSec * 1.75, 'triangle', 0.075, 2800, 1100);
        }

        // 3. Punchy Syncopated Brass-Synth Power Chord Stabs!
        if (s % 16 === 0 || s % 16 === 6 || s % 16 === 10 || s % 16 === 14) {
          const chord = CHORD_BARS[bar];
          for (const n of chord) {
            playSynthNote(midiToHz(n + (finalLapMode ? 2 : 0)), t0, stepSec * 1.4, 'sawtooth', 0.038 * energy, 2200, 750);
          }
        }

        // 4. Driving Motorsport Drums: 4-on-the-floor Kick + Snappy Snare + 16th Hi-Hats!
        if (s % 4 === 0) playRacingKick(t0, energy);
        if (s % 8 === 4) playRacingSnare(t0, energy);
        if (raceActive) {
          if (s % 4 === 2) playHiHat(t0, s % 16 === 14, energy);
          else if (s % 2 === 1) playHiHat(t0, false, energy * 0.65);
        } else if (s % 4 === 2) {
          playHiHat(t0, false, 0.55);
        }

        nextStepTime += stepSec;
        stepIdx = (stepIdx + 1) % 64;
      }
    }, 35);
  }

  function setMuted(m) {
    muted = m;
    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.54 * masterVol, ctx.currentTime, 0.04);
    }
  }

  function applyAudioSettings(vol, engOn, weatherOn, musOn = musicEnabled, musVol = musicVol) {
    masterVol = clamp(vol, 0, 1);
    engineEnabled = Boolean(engOn);
    weatherAudioEnabled = Boolean(weatherOn);
    musicEnabled = Boolean(musOn);
    musicVol = clamp(musVol, 0, 1);

    if (master && ctx) {
      master.gain.setTargetAtTime(muted ? 0 : 0.54 * masterVol, ctx.currentTime, 0.04);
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

  function playNoiseBurst(dur = 0.14, freq = 900, q = 1.2, vol = 0.24, filterType = 'bandpass', sweepTo = null) {
    if (!unlocked || !ctx || muted || !noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filt = ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(freq, now);
    if (sweepTo) filt.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), now + dur);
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

  // Crisp Rally Upshift Exhaust Crack + Turbo Wastegate Flutter (`pssh-tu-tu`)!
  function playUpshiftPop() {
    if (!unlocked || !ctx || muted || !engineEnabled) return;
    tone(135, 0.055, 'sawtooth', 0.16, 54);
    playNoiseBurst(0.065, 1950, 2.2, 0.14, 'bandpass', 780);
    setTimeout(() => playNoiseBurst(0.05, 1550, 2.6, 0.09, 'bandpass', 640), 48);
  }

  // Sporty Downshift Rev-Match Bark / Deceleration Exhaust Burble!
  function playDownshiftBark() {
    if (!unlocked || !ctx || muted || !engineEnabled) return;
    tone(165, 0.085, 'sawtooth', 0.15, 92);
    playNoiseBurst(0.08, 620, 1.5, 0.12);
    setTimeout(() => {
      tone(102, 0.05, 'triangle', 0.11, 52);
      playNoiseBurst(0.055, 520, 1.6, 0.09);
    }, 55);
  }

  // Rising Motorsport Drift-Charge Ignition Ping (Tier 1 -> Tier 2 -> Tier 3!)
  function playDriftTierChime(tier) {
    if (!unlocked || !ctx || muted) return;
    const notes = [0, 587.33, 739.99, 880.0];
    const f = notes[clamp(tier, 1, 3)];
    tone(f, 0.11, 'triangle', 0.18, f * 1.06);
    if (tier >= 3) {
      setTimeout(() => tone(1174.66, 0.14, 'sine', 0.16), 45);
    }
  }

  // High-Speed Rival / Traffic Doppler Pass-By WHOOSH!
  function playPassByWhoosh(relSpeed = 35) {
    if (!unlocked || !ctx || muted) return;
    const strength = clamp(relSpeed / 65, 0.35, 1.0);
    playNoiseBurst(0.26, 1350, 1.2, 0.22 * strength, 'bandpass', 260);
    tone(290 * (0.85 + strength * 0.3), 0.22, 'sawtooth', 0.09 * strength, 115);
  }

  function update(car, active, throttleInput = 0, extra = {}) {
    const isCountdown = Boolean(extra.isCountdown);
    raceActive = active && !isCountdown;
    finalLapMode = Boolean(extra.isFinalLap);

    if (!unlocked || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!active || !car) {
      engineGain.gain.setTargetAtTime(0, now, 0.08);
      turboGain.gain.setTargetAtTime(0, now, 0.08);
      driftGain.gain.setTargetAtTime(0, now, 0.06);
      squealGain.gain.setTargetAtTime(0, now, 0.06);
      windGain.gain.setTargetAtTime(0, now, 0.08);
      curbGain.gain.setTargetAtTime(0, now, 0.05);
      prevDriftTier = 0;
      return;
    }

    const speed = Math.abs(car.vf);
    const norm = clamp(speed / 84, 0, 1.24);
    const boostActive = (car.boostTimer || 0) > 0 || (car.highlighterTimer || 0) > 0;
    const thr = clamp(throttleInput, 0, 1);

    let gear = 0;
    let rpm = 0.12;

    if (isCountdown) {
      // Starting-grid free revving when holding throttle during 3-2-1!
      const targetRev = thr > 0.1 ? 0.72 + Math.sin(now * 28) * 0.08 : 0.12;
      if (prevThrottle > 0.5 && thr < 0.15 && gridRev > 0.5) playDownshiftBark();
      gridRev += (targetRev - gridRev) * 0.18;
      rpm = gridRev;
      gear = 0;
      prevGear = 0;
    } else {
      // Authentic 6-Speed Close-Ratio Racing Gearbox (gears 0..5!)
      const gearEdges = [0.0, 0.16, 0.32, 0.50, 0.69, 0.88, 1.28];
      for (let g = 0; g < 6; g++) {
        if (norm < gearEdges[g + 1] || g === 5) {
          gear = g;
          const span = Math.max(0.12, gearEdges[g + 1] - gearEdges[g]);
          rpm = clamp(0.24 + ((norm - gearEdges[g]) / span) * 0.86, 0.10, 1.18);
          break;
        }
      }

      if (gear > prevGear && speed > 16) {
        playUpshiftPop();
        car.shiftPopTimer = 0.16;
      } else if (gear < prevGear && speed > 24 && thr < 0.45) {
        playDownshiftBark();
      } else if (prevThrottle > 0.65 && thr < 0.15 && speed > 44) {
        playDownshiftBark();
      }
      prevGear = gear;
    }
    prevThrottle = thr;

    // Sculpted Racing Engine Pitch, Formant Growl & Turbo Spool!
    const baseFreq = 64 + rpm * 138 + gear * 15 + (boostActive ? 34 : 0);
    subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.032);
    mainOsc.frequency.setTargetAtTime(baseFreq, now, 0.032);
    harmOsc.frequency.setTargetAtTime(baseFreq * 1.503, now, 0.032);

    const loadBoost = thr * 520 + (boostActive ? 480 : 0);
    engineFormant.frequency.setTargetAtTime(420 + rpm * 540 + (boostActive ? 180 : 0), now, 0.04);
    engineFilter.frequency.setTargetAtTime(340 + rpm * 1250 + loadBoost, now, 0.038);
    engineGain.gain.setTargetAtTime(engineEnabled ? 0.17 + rpm * 0.09 + thr * 0.055 : 0, now, 0.045);

    // High-Tech Supercharger / Turbo Spool Whine under load & boosts!
    const turboLevel = engineEnabled && (boostActive || (thr > 0.5 && rpm > 0.55))
      ? (boostActive ? 0.085 : (rpm - 0.5) * 0.055)
      : 0;
    turboOsc.frequency.setTargetAtTime(760 + rpm * 1450 + (boostActive ? 480 : 0), now, 0.05);
    turboGain.gain.setTargetAtTime(turboLevel, now, 0.06);

    // Drift-Charge Tier Chimes!
    const curDriftTier = car.drifting ? (car.driftTier || 0) : 0;
    if (curDriftTier > prevDriftTier && !isCountdown) {
      playDriftTierChime(curDriftTier);
    }
    prevDriftTier = curDriftTier;

    // Road Contact: Dual-Layer Tire Screech (Scrub + Rubber Squeal) + Apex Curb Rumble!
    const airborne = (car.airY || 0) > 0.25;
    const slip = Math.abs(car.vl);
    const driftingHard = !airborne && !isCountdown && (car.drifting || slip > 5.5) && speed > 14;
    const slipIntensity = driftingHard ? clamp((slip - 2.0) / 13.0, 0.25, 1.0) : 0;

    const surfaceNoise = !airborne && (car.offRoad || car.onSidewalk) && speed > 8 ? 0.14 : 0;
    driftFilter.frequency.setTargetAtTime(car.offRoad ? 440 : car.onSidewalk ? 560 : 940 + slip * 55, now, 0.04);
    driftGain.gain.setTargetAtTime(Math.max(slipIntensity * 0.22, surfaceNoise), now, 0.045);

    // Resonant Rubber Squeal sings cleanly on asphalt drifts!
    const squealVol = driftingHard && !car.offRoad ? slipIntensity * 0.13 : 0;
    squealFilter.frequency.setTargetAtTime(1520 + slip * 42 + (curDriftTier * 95), now, 0.045);
    squealGain.gain.setTargetAtTime(squealVol, now, 0.045);

    // Tactile Apex-Curb Rumble-Strip Thrum!
    const onCurbFast = !airborne && car.onCurb && speed > 12;
    curbOsc.frequency.setTargetAtTime(42 + norm * 32, now, 0.03);
    curbGain.gain.setTargetAtTime(onCurbFast ? 0.19 : 0, now, 0.03);

    // High-Speed Aero Wind Rush (> 105 km/h & surging on boosts!)
    const windAmt = !isCountdown ? clamp((speed - 28) / 56, 0, 1) * (boostActive ? 0.20 : 0.12) : 0;
    windFilter.frequency.setTargetAtTime(520 + norm * 780 + (boostActive ? 350 : 0), now, 0.06);
    windGain.gain.setTargetAtTime(windAmt, now, 0.07);

    // High-Speed Rival / Traffic Pass-By Doppler Whoosh!
    if (!isCountdown && extra.nearbyCars && speed > 24 && now - lastPassWhooshAt > 0.45) {
      for (const other of extra.nearbyCars) {
        if (!other || other === car) continue;
        const dx = other.pos.x - car.pos.x;
        const dz = other.pos.z - car.pos.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 8.5 * 8.5) {
          const prevAt = passCooldowns.get(other) || 0;
          if (now - prevAt > 2.2) {
            const relV = Math.abs((car.vf || 0) - (other.vf || other.cruiseSpeed || 0)) + (other.dir < 0 ? 25 : 0);
            if (relV > 16) {
              passCooldowns.set(other, now);
              lastPassWhooshAt = now;
              playPassByWhoosh(relV);
              break;
            }
          }
        }
      }
    }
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
      tone(349.23, 0.22, 'sawtooth', 0.14);
      tone(440.0, 0.22, 'triangle', 0.16);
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
      tone(440, 0.14, 'sawtooth', 0.16, 880);
      setTimeout(() => tone(659.25, 0.24, 'triangle', 0.22, 1318.5), 45);
      playNoiseBurst(0.24, 2400, 1.0, 0.20, 'bandpass', 950);
    },
    playRampLaunch() {
      tone(195, 0.22, 'sawtooth', 0.18, 520);
      playNoiseBurst(0.28, 1250, 0.85, 0.22, 'bandpass', 480);
    },
    playLanding() {
      tone(115, 0.15, 'sine', 0.34, 38);
      playNoiseBurst(0.14, 420, 1.0, 0.22);
    },
    playWeapon(kind) {
      if (kind === 'pickup') {
        tone(523, 0.08, 'triangle', 0.22);
        setTimeout(() => tone(698, 0.11, 'triangle', 0.22), 68);
      } else if (kind === 'ready') {
        tone(880, 0.14, 'triangle', 0.22, 1174.66);
      } else if (kind === 'pencil') {
        tone(780, 0.15, 'sawtooth', 0.18, 220);
        playNoiseBurst(0.13, 1950, 1.4, 0.20);
      } else if (kind === 'plane') {
        tone(460, 0.26, 'triangle', 0.20, 960);
        playNoiseBurst(0.24, 2600, 1.8, 0.22, 'bandpass', 900);
      } else if (kind === 'eraser') {
        tone(290, 0.15, 'sine', 0.26, 130);
        setTimeout(() => tone(190, 0.10, 'sine', 0.18, 260), 65);
      } else if (kind === 'highlighter') {
        // Nitrous Turbo Overdrive ignition!
        tone(280, 0.42, 'sawtooth', 0.20, 1120);
        tone(560, 0.38, 'triangle', 0.20, 1480);
        playNoiseBurst(0.38, 1850, 0.75, 0.26, 'bandpass', 620);
      } else if (kind === 'shield') {
        tone(587, 0.14, 'sine', 0.24);
        setTimeout(() => tone(880, 0.22, 'triangle', 0.22), 75);
      } else if (kind === 'block') {
        tone(960, 0.16, 'triangle', 0.22, 540);
        playNoiseBurst(0.14, 2800, 1.5, 0.18);
      } else if (kind === 'hit') {
        tone(175, 0.26, 'sawtooth', 0.26, 44);
        tone(340, 0.14, 'sine', 0.22, 90);
        playNoiseBurst(0.24, 980, 0.9, 0.30);
      }
    },
    playCountdown(go = false) {
      if (go) {
        // Roaring Motorsport Green-Light Chord Blast!
        tone(587.33, 0.42, 'sawtooth', 0.18, 880);
        tone(880.0, 0.42, 'triangle', 0.22, 1174.66);
        playNoiseBurst(0.28, 1600, 0.9, 0.18, 'bandpass', 450);
      } else {
        // Crisp Starting-Grid Warning Horn!
        tone(440.0, 0.18, 'sawtooth', 0.15);
        tone(220.0, 0.18, 'triangle', 0.18);
      }
    },
    playBoost() {
      // Explosive Nitrous Exhaust Crack + Turbine Surge!
      tone(150, 0.10, 'sawtooth', 0.20, 58);
      tone(290, 0.32, 'sawtooth', 0.16, 760);
      tone(580, 0.28, 'sine', 0.16, 1120);
      playNoiseBurst(0.28, 2100, 0.85, 0.22, 'bandpass', 650);
    },
    playBump(strength = 0.7) {
      const s = clamp(strength, 0.3, 1.0);
      tone(135, 0.14, 'sine', 0.34 * s, 42);
      playNoiseBurst(0.15, 720, 0.95, 0.26 * s);
    },
    playLap() {
      tone(587.33, 0.11, 'sawtooth', 0.15);
      setTimeout(() => tone(739.99, 0.13, 'sawtooth', 0.16), 85);
      setTimeout(() => tone(880.0, 0.24, 'triangle', 0.24, 1174.66), 170);
    },
    playFinish() {
      [587.33, 739.99, 880.0, 1174.66].forEach((f, idx) => {
        setTimeout(() => {
          tone(f, 0.28, 'sawtooth', 0.15);
          tone(f * 0.5, 0.28, 'triangle', 0.18);
        }, idx * 95);
      });
    },
    getRecordStream: () => (recordDest ? recordDest.stream : null),
  };
}
