// Crayon Rally — Bellview Town Circuit
// Clean Modular Game Loop & Orchestrator
// Features: 4 Sculpted Hero Car Classes with Distinct Stats, 31m 4-Lane Grand Boulevards,
// Painted Boost Pads, Wooden Jump Ramps, Panoramic Alpine Mountains, Destructible Roadside Props,
// 5 Atmospheres/Weathers, Stationery Combat + Hit-Stop + Comic Stamps, Ghost Car, PB Medals & Wreck Combo!
import { v, sin, cos, clamp } from './math.js';
import { createInkEngine } from './ink.js';
import { buildTrack } from './track.js';
import { buildCity } from './city.js';
import { buildCanyonTrack, buildCanyonScenery } from './canyon.js';
import { buildHolidayTrack, buildHolidayScenery } from './holiday.js';
import { getMapById } from './maps.js';
import { buildCar, CAR_PRESETS, TRAFFIC_PRESETS } from './car.js';
import {
  createCarState,
  createTrafficCar,
  stepCarPhysics,
  stepTrafficCar,
  resolveCarCollisions,
  resolvePlayerTrafficCollisions,
  resolveCarProps,
  resetCarToTrack,
  TOTAL_LAPS,
} from './physics.js';
import { createWeaponSystem, ITEMS } from './weapons.js';
import { createVfxSystem } from './vfx.js';
import { createRibbonPool, createDustPool } from './ribbons.js';
import { createCameraRig } from './camera.js';
import { createUiController } from './ui.js';
import { WEATHER_PRESETS } from './weather.js';
import { loadSettings, qualityToScale } from './settings.js';
import {
  loadRecords,
  saveRecords,
  loadGhostLap,
  saveGhostLap,
  sampleGhostFrame,
  getMedalForRaceTime,
} from './records.js';
import { createAudioEngine } from './audio.js';
import { createHud } from './hud.js';
import { createMultiplayerClient, sanitizeRoomCode } from './net.js';
import { createMultiplayerUi } from './mp_ui.js';
import { createTrailerDirector } from './trailer.js';

async function boot() {
  const glCanvas = document.getElementById('gl-canvas');
  const hudCanvas = document.getElementById('hud-canvas');

  const settings = loadSettings();
  const records = loadRecords();
  let ghostData = loadGhostLap();

  const ink = await createInkEngine(glCanvas);
  let selectedMapId = 'bellview';
  let track = buildTrack(ink);
  let city = buildCity(ink, track);
  const audio = createAudioEngine();
  const hud = createHud(hudCanvas, track);
  const vfx = createVfxSystem(ink);
  const dust = createDustPool(ink);
  const cameraRig = createCameraRig(ink);

  const skidRibbon = createRibbonPool(ink, 420, '3d333c/221b22', 0.27, 7.5, ink.kind.wax);
  const highlightRibbon = createRibbonPool(ink, 260, 'fff04a/f2b824', 0.60, 5.5, ink.kind.enamel);

  let selectedCarIdx = 0;
  let selectedWeatherIdx = 0;
  let currentWeather = WEATHER_PRESETS[0];
  let activeTotalLaps = TOTAL_LAPS;
  let freeDrive = false;
  let mode = 'title'; // 'title' | 'countdown' | 'racing' | 'paused' | 'finished'
  let countdownTimer = 0;
  let lastBeepStep = 4;
  let raceTime = 0;
  let hitStopTimer = 0;

  // Free Drive Wreck Combo & Destruction Score
  let wrecks = 0;
  let wreckScore = 0;
  let comboCount = 0;
  let comboTimer = 0;
  const COMBO_WINDOW = 4.5;

  // Lap Ghost Recorder
  let lapFrames = [];
  let ghostRecordTimer = 0;

  let banner = null;
  let screenFlash = null;
  let cars = [];
  let trafficCars = [];
  let player = null;

  // Online Multiplayer State
  let mpActive = false;
  let mpMatchConfig = null;
  let netSendTimer = 0;
  const remoteCarsById = new Map(); // peerId -> carState

  function showBanner(text, color = '#df533c', duration = 1.2) {
    banner = { text, color, timer: duration, duration };
  }

  function triggerFlash(color = '#f5c847', duration = 0.3) {
    screenFlash = { color, timer: duration, duration };
  }

  function addDestructionPoints(basePts, worldPos, stampLabel = null, stampCol = '#df533c') {
    comboCount++;
    comboTimer = COMBO_WINDOW;
    const pts = basePts * Math.min(8, comboCount);
    wreckScore += pts;
    if (stampLabel && worldPos) {
      hud.spawnComicStamp(worldPos, stampLabel, stampCol);
    }
    if (wreckScore > records.bestWreckScore) {
      records.bestWreckScore = wreckScore;
      records.bestCombo = Math.max(records.bestCombo || 0, comboCount);
      saveRecords(records);
    }
  }

  function handleCombatEvent(ev) {
    if (ev.hitStop && ev.hitStop > 0) {
      hitStopTimer = Math.max(hitStopTimer, ev.hitStop);
    }
    if (ev.pos && ev.label) {
      hud.spawnComicStamp(ev.pos, ev.label, ev.color || '#df533c');
    }
  }

  let weapons = createWeaponSystem(ink, track, audio, dust.spawnBurst, vfx, triggerFlash, handleCombatEvent);

  function loadMap(mapId, force = false) {
    const targetId = (mapId === 'canyon' || mapId === 'frostpine') ? mapId : 'bellview';
    if (!force && selectedMapId === targetId) return;
    selectedMapId = targetId;

    if (weapons?.dispose) weapons.dispose();
    if (city?.dispose) city.dispose();
    if (track?.dispose) track.dispose();

    if (targetId === 'canyon') {
      track = buildCanyonTrack(ink);
      city = buildCanyonScenery(ink, track);
    } else if (targetId === 'frostpine') {
      track = buildHolidayTrack(ink);
      city = buildHolidayScenery(ink, track);
    } else {
      track = buildTrack(ink);
      city = buildCity(ink, track);
    }
    weapons = createWeaponSystem(ink, track, audio, dust.spawnBurst, vfx, triggerFlash, handleCombatEvent);
    hud.setTrack(track);
    ui.syncMapUI(targetId);
    rebuildGrid();
    applyWeather(selectedWeatherIdx);
  }

  function applyWeather(idx) {
    const nextIdx = idx === null ? selectedWeatherIdx + 1 : idx;
    selectedWeatherIdx = ((nextIdx % WEATHER_PRESETS.length) + WEATHER_PRESETS.length) % WEATHER_PRESETS.length;
    currentWeather = WEATHER_PRESETS[selectedWeatherIdx];
    ink.style({
      paper: currentWeather.paper,
      pen: currentWeather.pen,
      zenith: currentWeather.zenith,
      midSky: currentWeather.midSky,
      horizonGlow: currentWeather.horizonGlow,
      sunGlow: currentWeather.sunGlow,
      sunDisc: currentWeather.sunDisc,
      cloudLit: currentWeather.cloudLit,
      cloudShade: currentWeather.cloudShade,
      worldTint: currentWeather.worldTint,
      shadowTint: currentWeather.shadowTint,
      haze: currentWeather.haze,
      nightGlow: currentWeather.nightGlow,
      wetness: currentWeather.wetness,
      celestialMode: currentWeather.celestialMode,
      sunRadius: currentWeather.sunRadius,
      godRayStrength: currentWeather.godRayStrength,
      sun: currentWeather.sun,
    });
    track.setAtmosphere(currentWeather);
    audio.setRain(currentWeather.rainIntensity);
    document.body.style.background = '#' + currentWeather.paper;
    document.querySelectorAll('.weather-btn').forEach((b, j) => b.classList.toggle('active', j === selectedWeatherIdx));
    ui.refreshInputUI();
    if (idx === null && mode === 'racing') showBanner(currentWeather.badge.toUpperCase(), '#ebb543', 1.0);
  }

  function clearTraffic() {
    for (const tc of trafficCars) {
      if (tc.mesh) ink.scene.remove(tc.mesh.root);
    }
    trafficCars = [];
  }

  // Spread 32 everyday civilian cars cleanly across ALL 4 LANES of the 4x-length 31m wide boulevard!
  function spawnCityTraffic() {
    clearTraffic();
    const N = track.samples.length;
    const laneSpec = [
      { dir: 1, lat: 11.2, speed: 22 },   // Outer right lane
      { dir: 1, lat: 4.0, speed: 27 },    // Inner right fast lane
      { dir: -1, lat: -4.0, speed: 27 },  // Inner left oncoming fast lane
      { dir: -1, lat: -11.2, speed: 22 }, // Outer left oncoming lane
    ];
    const count = 32;
    for (let i = 0; i < count; i++) {
      const ls = laneSpec[i % laneSpec.length];
      const sampleIdx = Math.floor(((i + 0.4) / count) * N + 22) % N;
      const preset = TRAFFIC_PRESETS[i % TRAFFIC_PRESETS.length];
      const tc = createTrafficCar({
        id: 100 + i,
        name: preset.name,
        swatch: preset.swatch,
        track,
        sampleIdx,
        dir: ls.dir,
        laneLat: ls.lat,
        cruiseSpeed: ls.speed + (i % 3) * 2.5,
      });
      tc.mesh = buildCar(ink, preset);
      tc.mesh.updateVisuals(tc, 0);
      trafficCars.push(tc);
    }
  }

  function rebuildGrid() {
    for (const c of cars) {
      if (c.mesh) ink.scene.remove(c.mesh.root);
    }
    cars = [];
    remoteCarsById.clear();
    clearTraffic();
    skidRibbon.clear();
    highlightRibbon.clear();
    weapons.resetAll();
    vfx.resetAll();
    city.resetProps();
    hud.clearStamps();
    screenFlash = null;
    wrecks = 0;
    wreckScore = 0;
    comboCount = 0;
    comboTimer = 0;
    lapFrames = [];
    ghostRecordTimer = 0;

    const N = track.samples.length;
    const gridSlots = [
      { idx: (N - 3) % N, lat: -6.4 },
      { idx: (N - 5) % N, lat: 6.4 },
      { idx: (N - 7) % N, lat: -6.4 },
      { idx: (N - 9) % N, lat: 6.4 },
      { idx: (N - 11) % N, lat: -6.4 },
      { idx: (N - 13) % N, lat: 6.4 },
    ];

    if (mpActive && mpMatchConfig && mode !== 'title') {
      const roster = Array.isArray(mpMatchConfig.roster) ? mpMatchConfig.roster : [];
      const meIndex = Math.max(0, roster.findIndex(r => r.id === net.selfId));
      const mySlot = gridSlots[meIndex % gridSlots.length];
      const playerPreset = CAR_PRESETS[selectedCarIdx] || CAR_PRESETS[0];

      const pState = createCarState({
        id: 0,
        name: net.playerName,
        isPlayer: true,
        swatch: playerPreset.swatch,
        tuning: playerPreset.tuning,
        startSample: track.samples[mySlot.idx],
        lateralOffset: mySlot.lat,
        trackIdx: mySlot.idx,
      });
      pState.mesh = buildCar(ink, playerPreset);
      pState.mesh.updateVisuals(pState, 0);
      cars.push(pState);
      player = pState;

      let nextCarId = 1;
      roster.forEach((peer, idx) => {
        if (peer.id === net.selfId) return;
        const slot = gridSlots[idx % gridSlots.length];
        const preset = CAR_PRESETS[peer.carIdx] || CAR_PRESETS[0];
        const st = createCarState({
          id: nextCarId++,
          name: peer.name || 'Racer',
          isPlayer: false,
          swatch: preset.swatch,
          tuning: preset.tuning,
          startSample: track.samples[slot.idx],
          lateralOffset: slot.lat,
          trackIdx: slot.idx,
        });
        st.isRemote = true;
        st.peerId = peer.id;
        st.netTarget = null;
        st.mesh = buildCar(ink, preset);
        st.mesh.updateVisuals(st, 0);
        cars.push(st);
        remoteCarsById.set(peer.id, st);
      });

      if (!freeDrive && mpMatchConfig.fillAI) {
        const aiProfiles = [
          { topSpeed: 70.5, laneOffset: -6.8, lookAhead: 11 },
          { topSpeed: 68.5, laneOffset: 6.4, lookAhead: 11 },
          { topSpeed: 66.8, laneOffset: -3.0, lookAhead: 10 },
          { topSpeed: 65.0, laneOffset: 3.4, lookAhead: 10 },
          { topSpeed: 63.2, laneOffset: 0.0, lookAhead: 9 },
        ];
        const usedSlots = new Set(roster.map((_, i) => i % gridSlots.length));
        const rivalPresets = CAR_PRESETS.filter((_, i) => i !== selectedCarIdx);
        let aiIdx = 0;
        for (let s = 0; s < gridSlots.length && cars.length < 6; s++) {
          if (usedSlots.has(s)) continue;
          const slot = gridSlots[s];
          const preset = rivalPresets[aiIdx % rivalPresets.length];
          const st = createCarState({
            id: nextCarId++,
            name: preset.name,
            isPlayer: false,
            swatch: preset.swatch,
            tuning: preset.tuning,
            startSample: track.samples[slot.idx],
            lateralOffset: slot.lat,
            trackIdx: slot.idx,
            aiProfile: aiProfiles[aiIdx % aiProfiles.length],
          });
          st.mesh = buildCar(ink, preset);
          st.mesh.updateVisuals(st, 0);
          cars.push(st);
          aiIdx++;
        }
      } else if (freeDrive) {
        spawnCityTraffic();
      }

      for (let i = 0; i < 6; i++) {
        ink.setCarContact(i, v(0, -100, 0), 0);
      }
      return;
    }

    const playerPreset = CAR_PRESETS[selectedCarIdx];
    const rivalPresets = CAR_PRESETS.filter((_, i) => i !== selectedCarIdx).slice(0, 5);

    const playerSlot = freeDrive || mode === 'title' ? { idx: (N - 4) % N, lat: 0 } : gridSlots[5];
    const pState = createCarState({
      id: 0,
      name: playerPreset.name,
      isPlayer: true,
      swatch: playerPreset.swatch,
      tuning: playerPreset.tuning,
      startSample: track.samples[playerSlot.idx],
      lateralOffset: playerSlot.lat,
      trackIdx: playerSlot.idx,
    });
    pState.mesh = buildCar(ink, playerPreset);
    pState.mesh.updateVisuals(pState, 0);
    cars.push(pState);
    player = pState;

    if (!freeDrive && mode !== 'title') {
      const aiProfiles = [
        { topSpeed: 70.5, laneOffset: -6.8, lookAhead: 11 },
        { topSpeed: 68.5, laneOffset: 6.4, lookAhead: 11 },
        { topSpeed: 66.8, laneOffset: -3.0, lookAhead: 10 },
        { topSpeed: 65.0, laneOffset: 3.4, lookAhead: 10 },
        { topSpeed: 63.2, laneOffset: 0.0, lookAhead: 9 },
      ];
      for (let i = 0; i < 5; i++) {
        const slot = gridSlots[i];
        const preset = rivalPresets[i];
        const st = createCarState({
          id: i + 1,
          name: preset.name,
          isPlayer: false,
          swatch: preset.swatch,
          tuning: preset.tuning,
          startSample: track.samples[slot.idx],
          lateralOffset: slot.lat,
          trackIdx: slot.idx,
          aiProfile: aiProfiles[i],
        });
        st.mesh = buildCar(ink, preset);
        st.mesh.updateVisuals(st, 0);
        cars.push(st);
      }
    } else if (freeDrive) {
      spawnCityTraffic();
    }

    for (let i = 0; i < 6; i++) {
      ink.setCarContact(i, v(0, -100, 0), 0);
    }
  }

  function firePlayerItem(fireBackward = false) {
    if (mode !== 'racing' || !player) return;
    const itemId = player.heldItem;
    if (mpActive && itemId && player.itemAmmo > 0 && player.rouletteTimer <= 0) {
      net.sendCombatFx({ type: 'fire', itemId, backward: fireBackward });
    }
    weapons.useItem(player, cars, trafficCars, showBanner, fireBackward);
  }

  function startSession(isFreeDrive, fromMultiplayer = false) {
    if (!fromMultiplayer) {
      mpActive = false;
      mpMatchConfig = null;
      activeTotalLaps = TOTAL_LAPS;
    } else {
      activeTotalLaps = clamp(Math.round(mpMatchConfig?.laps || TOTAL_LAPS), 1, 6);
    }
    freeDrive = isFreeDrive;
    mode = isFreeDrive ? 'racing' : 'countdown';
    audio.init();
    rebuildGrid();
    raceTime = 0;
    mpUi?.hideAll();
    ui.showSessionUI();

    const mapInfo = getMapById(selectedMapId);
    if (freeDrive) {
      showBanner(mpActive ? `ONLINE · ${mapInfo.name.toUpperCase()}!` : `${mapInfo.name.toUpperCase()}!`, '#4db3a3', 1.35);
    } else {
      countdownTimer = 3.2;
      lastBeepStep = 4;
    }
    cameraRig.snapToPlayer(player, settings.baseFov);
  }

  function togglePause() {
    if (mode === 'racing') {
      mode = 'paused';
      ui.showPause(true);
    } else if (mode === 'paused') {
      mode = 'racing';
      ui.showPause(false);
    }
  }

  function returnToTitle() {
    if (mpActive && net.inRoom) {
      net.leaveRoom(true);
    }
    mpActive = false;
    mpMatchConfig = null;
    mode = 'title';
    freeDrive = false;
    mpUi?.hideAll();
    rebuildGrid();
    ui.showTitle();
  }

  // ---- Mobile Gyroscope Tilt-to-Steer Controller (Portrait + Landscape + iOS 13+ Permission!) ----
  const gyro = { active: false, rawTilt: 0, centerTilt: 0, steer: 0, listening: false };
  const gyroDotEl = document.getElementById('gyro-dot');

  function handleDeviceOrientation(e) {
    if (e.gamma === null && e.beta === null) return;
    const angle =
      (window.screen && window.screen.orientation && typeof window.screen.orientation.angle === 'number'
        ? window.screen.orientation.angle
        : typeof window.orientation === 'number'
        ? window.orientation
        : 0);
    let tilt = 0;
    if (angle === 90) tilt = e.beta || 0;
    else if (angle === -90 || angle === 270) tilt = -(e.beta || 0);
    else if (angle === 180) tilt = -(e.gamma || 0);
    else tilt = e.gamma || 0;

    gyro.rawTilt = tilt;
    const delta = tilt - gyro.centerTilt;
    const deadzone = 2.4;
    if (Math.abs(delta) < deadzone) {
      gyro.steer = 0;
    } else {
      const sens = clamp(settings.gyroSensitivity ?? 1.0, 0.5, 1.8);
      const maxDeg = 26 / sens;
      const eff = Math.sign(delta) * (Math.abs(delta) - deadzone);
      gyro.steer = clamp(eff / Math.max(8, maxDeg), -1, 1);
    }
    if (gyroDotEl) {
      gyroDotEl.style.left = `${(50 + gyro.steer * 44).toFixed(1)}%`;
    }
  }

  function recenterGyro() {
    gyro.centerTilt = gyro.rawTilt;
    gyro.steer = 0;
    if (gyroDotEl) gyroDotEl.style.left = '50%';
  }

  async function enableGyro() {
    if (typeof window.DeviceOrientationEvent === 'undefined') {
      return { ok: false, reason: 'No gyroscope sensor detected on this device.' };
    }
    if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
      try {
        const perm = await window.DeviceOrientationEvent.requestPermission();
        if (perm !== 'granted') {
          return { ok: false, reason: 'Motion sensor permission was declined.' };
        }
      } catch {
        return { ok: false, reason: 'Could not request gyroscope permission.' };
      }
    }
    if (!gyro.listening) {
      window.addEventListener('deviceorientation', handleDeviceOrientation, true);
      gyro.listening = true;
    }
    gyro.active = true;
    recenterGyro();
    return { ok: true };
  }

  document.getElementById('btn-gyro-center')?.addEventListener('click', e => {
    e.preventDefault();
    recenterGyro();
  });
  if (settings.mobileControlMode === 'gyro' && typeof window.DeviceOrientationEvent !== 'undefined' && typeof window.DeviceOrientationEvent.requestPermission !== 'function') {
    enableGyro();
  }

  const ui = createUiController({
    ink,
    audio,
    cameraRig,
    settings,
    records,
    getMode: () => mode,
    setMode: m => { mode = m; },
    getFreeDrive: () => freeDrive,
    getWeather: () => currentWeather,
    onSelectCar: idx => {
      selectedCarIdx = idx;
      rebuildGrid();
    },
    onSelectMap: mapId => loadMap(mapId),
    onSelectWeather: idx => applyWeather(idx),
    onStartSession: isFree => startSession(isFree, false),
    onTogglePause: togglePause,
    onReturnTitle: returnToTitle,
    onResetCar: () => {
      if (mode === 'racing' && player) resetCarToTrack(player, track);
    },
    onSettingsChanged: () => {},
    onEnableGyro: enableGyro,
  });

  // ---- Online Multiplayer Client & Public/Private Room UI ----
  const net = createMultiplayerClient({
    onStatus: st => mpUi?.setStatus(st),
    onPublicRooms: list => mpUi?.renderPublicRooms(list),
    onRoomUpdate: rm => {
      if (mode === 'title' || mpUi?.isOpen()) {
        mpUi?.renderLobby(rm);
      }
    },
    onStartMatch: payload => {
      mpActive = true;
      mpMatchConfig = payload;
      if (payload.mapId && payload.mapId !== selectedMapId) loadMap(payload.mapId);
      if (typeof payload.weatherIdx === 'number') applyWeather(payload.weatherIdx);
      startSession(payload.mode === 'freedrive', true);
    },
    onReturnLobby: rm => {
      mode = 'title';
      mpUi?.renderLobby(rm);
      document.getElementById('top-toolbar')?.classList.add('hidden');
      document.getElementById('finish-overlay')?.classList.add('hidden');
      document.getElementById('pause-overlay')?.classList.add('hidden');
    },
    onRoomClosed: msg => {
      mpActive = false;
      mpMatchConfig = null;
      returnToTitle();
      showBanner(msg || 'ROOM CLOSED', '#df533c', 1.8);
    },
    onPeerState: pkt => {
      const rc = remoteCarsById.get(pkt.id);
      if (!rc) return;
      rc.netTarget = pkt;
    },
    onPeerFx: pkt => {
      const rc = remoteCarsById.get(pkt.id);
      if (!rc || mode !== 'racing') return;
      if (pkt.type === 'fire' && pkt.itemId) {
        rc.heldItem = pkt.itemId;
        rc.itemAmmo = 1;
        rc.rouletteTimer = 0;
        weapons.useItem(rc, cars, trafficCars, null, Boolean(pkt.backward));
      }
    },
    onPeerLeft: peerId => {
      const rc = remoteCarsById.get(peerId);
      if (!rc) return;
      if (rc.mesh) ink.scene.remove(rc.mesh.root);
      cars = cars.filter(c => c !== rc);
      remoteCarsById.delete(peerId);
      if (mode === 'racing') showBanner(`${rc.name} LEFT`, '#ebb543', 1.2);
    },
  });

  const mpUi = createMultiplayerUi({
    net,
    getSelectedCarIdx: () => selectedCarIdx,
    getSelectedMapId: () => selectedMapId,
    getSelectedWeatherIdx: () => selectedWeatherIdx,
    onSelectCar: idx => {
      selectedCarIdx = idx;
      ui.updateCarStatsUI(idx);
      document.querySelectorAll('.ride-btn').forEach((b, j) => b.classList.toggle('active', j === idx));
      if (mode === 'title') rebuildGrid();
    },
    onSelectMap: mapId => loadMap(mapId),
    onSelectWeather: idx => applyWeather(idx),
    onEnterLobby: () => {
      document.getElementById('title-overlay')?.classList.add('hidden');
    },
    onLeaveLobby: () => {
      mpActive = false;
      mpMatchConfig = null;
      ui.showTitle();
    },
    onCloseHub: () => {
      if (mode === 'title') ui.showTitle();
    },
  });

  document.getElementById('btn-open-mp')?.addEventListener('click', () => {
    document.getElementById('title-overlay')?.classList.add('hidden');
    mpUi.openHub('create');
  });

  // ---- Unified Keyboard + Touch + Native Gamepad Input (with Backward Aiming!) ----
  const keys = { up: false, down: false, left: false, right: false, drift: false };
  const touch = { up: false, down: false, left: false, right: false, drift: false };
  const input = { throttle: 0, brake: 0, steer: 0, drift: false };
  const gpPrev = { cam: false, fire: false, sky: false, reset: false, pause: false, accept: false };

  function setKey(code, down) {
    if (code === 'KeyW' || code === 'ArrowUp') keys.up = down;
    if (code === 'KeyS' || code === 'ArrowDown') keys.down = down;
    if (code === 'KeyA' || code === 'ArrowLeft') keys.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') keys.right = down;
    if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') keys.drift = down;
  }

  window.addEventListener('gamepadconnected', e => ui.setInputMode('gamepad', e.gamepad?.id || ''));
  window.addEventListener('gamepaddisconnected', () => {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
    if (pads.length === 0) ui.setInputMode(ui.isCoarseTouch ? 'touch' : 'keyboard');
  });
  window.addEventListener('touchstart', () => {
    const wasTouch = ui.inputMode === 'touch';
    ui.setInputMode('touch');
    if (!wasTouch && mode === 'title' && !settings.mobileControlMode) {
      ui.showMobilePicker(null);
    }
  }, { passive: true });

  function pollInput() {
    let throttle = keys.up || touch.up ? 1 : 0;
    let brake = keys.down || touch.down ? 1 : 0;
    let steer = ((keys.right || touch.right) ? 1 : 0) - ((keys.left || touch.left) ? 1 : 0);
    let drift = keys.drift || touch.drift;

    if (ui.inputMode === 'touch' && settings.mobileControlMode === 'gyro' && gyro.active) {
      if (Math.abs(gyro.steer) > Math.abs(steer)) steer = gyro.steer;
    }

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let gp = null;
    if (pads) {
      for (let i = 0; i < pads.length; i++) {
        if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
      }
    }

    if (gp) {
      const anyAxis = Math.abs(gp.axes[0] || 0) > 0.22;
      const anyBtn = gp.buttons.some(b => b && (b.pressed || b.value > 0.2));
      if (anyAxis || anyBtn) ui.setInputMode('gamepad', gp.id);

      const dz = clamp(settings.gamepadDeadzone ?? 0.14, 0.04, 0.35);
      const dpadLeft = gp.buttons[14]?.pressed ? -1 : 0;
      const dpadRight = gp.buttons[15]?.pressed ? 1 : 0;
      const rawStick = gp.axes[0] || 0;
      const stickX = Math.abs(rawStick) > dz ? (Math.sign(rawStick) * (Math.abs(rawStick) - dz)) / (1 - dz) : 0;
      const gpSteer = Math.abs(stickX) > 0.01 ? stickX : dpadLeft + dpadRight;

      const gpThrottle = Math.max(gp.buttons[7]?.value || 0, gp.buttons[0]?.pressed ? 1 : 0);
      const gpBrake = gp.buttons[6]?.value || 0;
      const gpDrift = Boolean(gp.buttons[5]?.pressed || gp.buttons[1]?.pressed);
      const gpFire = Boolean(gp.buttons[4]?.pressed || gp.buttons[2]?.pressed);
      const gpCam = Boolean(gp.buttons[3]?.pressed);
      const gpSky = Boolean(gp.buttons[12]?.pressed);
      const gpReset = Boolean(gp.buttons[8]?.pressed);
      const gpPause = Boolean(gp.buttons[9]?.pressed);
      const gpAccept = Boolean(gp.buttons[0]?.pressed);

      if (Math.abs(gpSteer) > Math.abs(steer)) steer = gpSteer;
      throttle = Math.max(throttle, gpThrottle);
      brake = Math.max(brake, gpBrake);
      drift = drift || gpDrift;

      if (gpFire && !gpPrev.fire) firePlayerItem(gpBrake > 0.35 || (gp.axes[1] || 0) > 0.55);
      if (gpCam && !gpPrev.cam && mode !== 'title') {
        const nextCam = cameraRig.cycleMode();
        showBanner(`CAMERA: ${nextCam.toUpperCase()}`, '#4db3a3', 1.15);
        ui.refreshInputUI();
      }
      if (gpSky && !gpPrev.sky) applyWeather(null);
      if (gpReset && !gpPrev.reset && mode === 'racing' && player) resetCarToTrack(player, track);
      if (gpPause && !gpPrev.pause && (mode === 'racing' || mode === 'paused')) togglePause();
      if (gpAccept && !gpPrev.accept && (mode === 'title' || mode === 'finished')) startSession(false);

      gpPrev.fire = gpFire;
      gpPrev.cam = gpCam;
      gpPrev.sky = gpSky;
      gpPrev.reset = gpReset;
      gpPrev.pause = gpPause;
      gpPrev.accept = gpAccept;
    }

    input.throttle = throttle;
    input.brake = brake;
    input.steer = clamp(steer, -1, 1);
    input.drift = drift;
  }

  window.addEventListener('keydown', e => {
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || mpUi.isOpen()) return;
    ui.setInputMode('keyboard');
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    setKey(e.code, true);
    audio.init();

    if ((mode === 'title' || mode === 'finished') && (e.code === 'Enter' || e.code === 'Space')) {
      startSession(false);
      return;
    }
    if (e.code === 'KeyE' && mode === 'racing') firePlayerItem(keys.down);
    if (e.code === 'KeyF' && mode === 'racing') firePlayerItem(true);
    if (e.code === 'KeyC' && mode !== 'title') {
      const nextCam = cameraRig.cycleMode();
      showBanner(`CAMERA: ${nextCam.toUpperCase()}`, '#4db3a3', 1.15);
      ui.refreshInputUI();
    }
    if (e.code === 'KeyT') applyWeather(null);
    if (e.code === 'KeyM') {
      audio.setMuted(!audio.muted);
      ui.refreshInputUI();
    }
    if (e.code === 'KeyR' && mode === 'racing' && player) resetCarToTrack(player, track);
    if (e.code === 'KeyQ') {
      const order = ['fast', 'crisp', 'ultra'];
      settings.paperQuality = order[(order.indexOf(settings.paperQuality) + 1) % order.length];
      ui.applyAllSettings();
      if (mode === 'racing') showBanner(`PAPER: ${settings.paperQuality.toUpperCase()}`, '#4db3a3', 0.9);
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (ui.isSettingsOpen()) ui.closeSettings();
      else if (mode === 'racing' || mode === 'paused') togglePause();
    }
  });

  window.addEventListener('keyup', e => setKey(e.code, false));
  window.addEventListener('blur', () => {
    keys.up = keys.down = keys.left = keys.right = keys.drift = false;
    touch.up = touch.down = touch.left = touch.right = touch.drift = false;
  });

  // Left-click fires forward; Right-click fires backward / lobs Eraser forward!
  glCanvas.addEventListener('contextmenu', e => e.preventDefault());
  glCanvas.addEventListener('mousedown', e => {
    if (mode !== 'racing') return;
    audio.init();
    if (e.button === 0) firePlayerItem(false);
    else if (e.button === 2) firePlayerItem(true);
  });

  function bindTouchHold(elId, key) {
    const el = document.getElementById(elId);
    if (!el) return;
    const on = e => { e.preventDefault(); ui.setInputMode('touch'); audio.init(); touch[key] = true; };
    const off = e => { e.preventDefault(); touch[key] = false; };
    el.addEventListener('touchstart', on, { passive: false });
    el.addEventListener('touchend', off, { passive: false });
    el.addEventListener('touchcancel', off, { passive: false });
  }
  bindTouchHold('t-left', 'left');
  bindTouchHold('t-right', 'right');
  bindTouchHold('t-gas', 'up');
  bindTouchHold('t-brake', 'down');
  bindTouchHold('t-drift', 'drift');
  bindTouchHold('t-gyro-drift', 'drift');
  bindTouchHold('t-gyro-brake', 'down');
  document.getElementById('t-fire')?.addEventListener('touchstart', e => {
    e.preventDefault();
    ui.setInputMode('touch');
    audio.init();
    firePlayerItem(false);
  }, { passive: false });

  const initPads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
  if (initPads.length > 0) ui.setInputMode('gamepad', initPads[0].id);

  ui.applyAllSettings();
  applyWeather(0);
  rebuildGrid();

  window.addEventListener('resize', () => {
    ink.resize(window.innerWidth, window.innerHeight, qualityToScale(settings.paperQuality));
    hud.resize(window.innerWidth, window.innerHeight);
  });

  // ---- Main 60 FPS Loop ----
  let lastTs = performance.now();
  let prevLap = 1;
  let prevBump = 0;
  let incomingWarning = false;
  let lockedTarget = null;
  let lockedActive = false;

  function registerWreck(pos) {
    wrecks++;
    if (freeDrive) addDestructionPoints(250, pos, 'WRECKED!', '#df533c');
    showBanner('CAR WRECKED!', '#df533c', 0.95);
  }

  function handlePropSmash(car, prop) {
    vfx.spawnShards(prop.pos, prop.colorTags, 10, 17, 1.05);
    dust.spawnBurst(prop.pos, 4, true);
    if (car.isPlayer) {
      if (prop.sfx === 'wood') audio.playWoodSmash();
      else audio.playPlasticBonk();
      if (freeDrive) addDestructionPoints(50, prop.pos, 'SMASH!', '#ebb543');
    }
  }

  function stepAndRenderFrame(rawDt, t, runTrailerUpdate = true) {
    pollInput();

    // Brief arcade hit-stop freeze on big combat impacts!
    let simDt = rawDt;
    if (hitStopTimer > 0) {
      hitStopTimer = Math.max(0, hitStopTimer - rawDt);
      simDt = rawDt * 0.08;
    }

    if (mode !== 'paused') {
      track.animate(t);
      city.animate(t);
      city.stepProps(simDt);

      if (comboTimer > 0) {
        comboTimer = Math.max(0, comboTimer - rawDt);
        if (comboTimer === 0) comboCount = 0;
      }

      if (mode === 'countdown') {
        countdownTimer -= rawDt;
        const stepNum = Math.ceil(countdownTimer);
        if (stepNum < lastBeepStep && stepNum >= 1 && stepNum <= 3) {
          lastBeepStep = stepNum;
          audio.playCountdown(false);
          showBanner(String(stepNum), stepNum === 1 ? '#df533c' : '#ebb543', 0.85);
        }
        if (countdownTimer <= 0) {
          mode = 'racing';
          raceTime = 0;
          prevLap = 1;
          lapFrames = [];
          for (const c of cars) c.lapStartTime = 0;
          audio.playCountdown(true);
          if (input.throttle > 0.5 && player) {
            player.boostTimer = 0.85;
            player.boostTier = 1;
            audio.playBoost();
            showBanner('LAUNCH BOOST!', '#ebb543', 1.15);
          } else {
            showBanner('GO!', '#4db3a3', 1.1);
          }
        }
      }

      const racingActive = mode === 'racing' || mode === 'finished';
      if (mode === 'racing') raceTime += simDt;

      const aiContext = {
        pickups: weapons.pickups,
        traps: weapons.traps,
        trafficCars,
        playerProgress: player ? player.raceProgress : 0,
        freeDrive,
        totalLaps: activeTotalLaps,
      };

      const subDt = simDt * 0.5;
      for (let step = 0; step < 2; step++) {
        for (const c of cars) {
          if (c.isRemote) {
            if (c.netTarget) {
              const nt = c.netTarget;
              const k = 1 - Math.exp(-16 * subDt);
              c.pos.x += (nt.x - c.pos.x) * k;
              c.pos.y += (nt.y - c.pos.y) * k;
              c.pos.z += (nt.z - c.pos.z) * k;
              let dyaw = nt.yaw - c.yaw;
              while (dyaw > Math.PI) dyaw -= Math.PI * 2;
              while (dyaw < -Math.PI) dyaw += Math.PI * 2;
              c.yaw += dyaw * k;
              c.vf = nt.vf || 0;
              c.vl = nt.vl || 0;
              c.airY = nt.airY || 0;
              c.roll = nt.roll || 0;
              c.steerVisual = nt.sv || 0;
              c.driftDir = nt.dd || 0;
              c.driftTier = nt.dt || 0;
              c.drifting = Math.abs(c.driftDir) > 0;
              c.boostTimer = nt.bt || 0;
              c.highlighterTimer = nt.ht || 0;
              c.shieldTimer = nt.st || 0;
              c.lap = nt.lap || 1;
              c.raceProgress = nt.rp || 0;
              c.finished = Boolean(nt.fin);
              if (nt.ft) c.finishTime = nt.ft;
              c.wheelSpin += c.vf * subDt * 1.45;
            }
            continue;
          }
          stepCarPhysics(c, input, track, city.colliders, subDt, raceTime, racingActive, freeDrive, currentWeather.wetness, settings, aiContext);
          if (racingActive) resolveCarProps(c, city, handlePropSmash);
        }
        resolveCarCollisions(cars);

        if (freeDrive && trafficCars.length > 0) {
          for (const tc of trafficCars) {
            stepTrafficCar(tc, track, city.colliders, subDt, t);
          }
          if (player && resolvePlayerTrafficCollisions(player, trafficCars)) {
            audio.playHorn();
            audio.playBump(0.95);
            dust.spawnBurst(player.pos, 6, false);
            hitStopTimer = Math.max(hitStopTimer, 0.032);
            registerWreck(player.pos);
          }
        }
      }

      // Broadcast our local car state at 20 Hz when racing/driving in an Online Room!
      if (mpActive && net.inRoom && player && (mode === 'racing' || mode === 'countdown' || mode === 'finished')) {
        netSendTimer -= rawDt;
        if (netSendTimer <= 0) {
          netSendTimer = 0.05;
          net.sendPlayerState({
            x: +player.pos.x.toFixed(2),
            y: +player.pos.y.toFixed(2),
            z: +player.pos.z.toFixed(2),
            yaw: +player.yaw.toFixed(3),
            vf: +player.vf.toFixed(1),
            vl: +player.vl.toFixed(1),
            airY: +(player.airY || 0).toFixed(2),
            roll: +(player.roll || 0).toFixed(3),
            sv: +(player.steerVisual || 0).toFixed(2),
            dd: player.driftDir || 0,
            dt: player.driftTier || 0,
            bt: +(player.boostTimer || 0).toFixed(2),
            ht: +(player.highlighterTimer || 0).toFixed(2),
            st: +(player.shieldTimer || 0).toFixed(2),
            lap: player.lap,
            rp: +player.raceProgress.toFixed(4),
            fin: player.finished ? 1 : 0,
            ft: player.finishTime ? +player.finishTime.toFixed(2) : 0,
          });
        }
      }

      if (racingActive) {
        const wRes = weapons.step(simDt, t, cars, trafficCars, city.colliders, city, player, freeDrive, showBanner, registerWreck);
        incomingWarning = wRes.incomingWarning;
        lockedTarget = wRes.lockedTarget;
        lockedActive = wRes.lockedActive;
      } else {
        incomingWarning = false;
        lockedTarget = null;
        lockedActive = false;
      }

      // Record PB Lap timing in Race mode (phantom ghost car disabled completely!)
      if (mode === 'racing' && !freeDrive && player && !player.finished) {
        const lapElapsed = raceTime - player.lapStartTime;
        ghostRecordTimer -= simDt;
        if (ghostRecordTimer <= 0) {
          ghostRecordTimer = 0.06;
          lapFrames.push({
            t: lapElapsed,
            x: player.pos.x,
            y: player.pos.y,
            z: player.pos.z,
            yaw: player.yaw,
            pitch: player.roadPitch + player.pitch,
            roll: player.roadRoll + player.roll,
          });
        }
      }

      // Update each car's permanently bound mesh, ribbons & tire drift sparks!
      for (let i = 0; i < cars.length; i++) {
        const c = cars[i];
        const cm = c.mesh;
        cm.updateVisuals(c, t);

        const rearPts = cm.getRearWheelWorldPositions();
        const grounded = (c.airY || 0) < 0.25;

        if (racingActive && grounded && c.highlighterTimer > 0) {
          for (let w = 0; w < 2; w++) {
            if (highlightRibbon.prevPts[i][w]) {
              highlightRibbon.push(highlightRibbon.prevPts[i][w], rearPts[w], t);
              if (highlightRibbon.prevPts[i][w].distanceTo(rearPts[w]) >= 0.14) highlightRibbon.prevPts[i][w].copy(rearPts[w]);
            } else {
              highlightRibbon.prevPts[i][w] = rearPts[w].clone();
            }
          }
        } else {
          highlightRibbon.prevPts[i][0] = null;
          highlightRibbon.prevPts[i][1] = null;
        }

        const sliding = grounded && (c.drifting || Math.abs(c.vl) > 4.6) && Math.abs(c.vf) > 10;
        if (racingActive && sliding) {
          for (let w = 0; w < 2; w++) {
            if (skidRibbon.prevPts[i][w]) {
              skidRibbon.push(skidRibbon.prevPts[i][w], rearPts[w], t);
              if (skidRibbon.prevPts[i][w].distanceTo(rearPts[w]) >= 0.14) skidRibbon.prevPts[i][w].copy(rearPts[w]);
            } else {
              skidRibbon.prevPts[i][w] = rearPts[w].clone();
            }
          }
          if (Math.random() < (c.isPlayer ? 0.42 : 0.14)) {
            const rp = rearPts[Math.random() < 0.5 ? 0 : 1];
            dust.spawnDust(rp, -sin(c.yaw) * c.vf, -cos(c.yaw) * c.vf, c.boostTimer > 0);
          }
          // Vivid tire drift sparks scaling with Drift Boost Tier (gold -> fiery orange -> electric violet)!
          if (c.isPlayer && c.driftTier >= 1 && Math.random() < 0.55) {
            const sparkCols = ['', 'ffe855/e08b26', 'ff6e38/b82020', 'b86bff/5e2c9e'];
            const rp = rearPts[Math.random() < 0.5 ? 0 : 1];
            vfx.spawnSpark({
              pos: rp.clone().add(v(0, 0.15, 0)),
              vel: v(-sin(c.yaw) * 14 + (Math.random() - 0.5) * 9, 3.2 + Math.random() * 4.5, -cos(c.yaw) * 14 + (Math.random() - 0.5) * 9),
              col: sparkCols[c.driftTier],
              size: 0.45 + c.driftTier * 0.16,
              life: 0.28,
              gravity: 18,
              glow: 0.85,
            });
          }
        } else {
          skidRibbon.prevPts[i][0] = null;
          skidRibbon.prevPts[i][1] = null;
        }
      }

      for (const tc of trafficCars) {
        tc.mesh.updateVisuals(tc, t);
        if (tc.wreckTimer > 0.2 && Math.random() < 0.35) {
          dust.spawnDust(tc.pos, tc.knockVx * 0.2, tc.knockVz * 0.2, false);
        }
      }

      // Copy [...cars] before sorting so `cars` array order NEVER mutates!
      const allVehicles = freeDrive ? [...cars, ...trafficCars] : [...cars];
      allVehicles.sort((a, b) => a.pos.distanceToSquared(cameraRig.pos) - b.pos.distanceToSquared(cameraRig.pos));
      for (let i = 0; i < 6; i++) {
        if (i < allVehicles.length) ink.setCarContact(i, allVehicles[i].pos, 2.35);
        else ink.setCarContact(i, v(0, -100, 0), 0);
      }

      if (player && (currentWeather.nightGlow > 0.05 || currentWeather.wetness > 0.1)) {
        const beamStrength = currentWeather.id === 'night' ? 1.0 : Math.max(currentWeather.nightGlow * 0.85, currentWeather.wetness * 0.62);
        ink.setHeadlight(player.pos, sin(player.yaw), cos(player.yaw), beamStrength);
      } else {
        ink.setHeadlight(v(0, -100, 0), 0, -1, 0);
      }

      skidRibbon.update(t);
      highlightRibbon.update(t);
      skidRibbon.flush();
      highlightRibbon.flush();

      if (player && mode === 'racing') {
        if (player.padJustHit) {
          audio.playBoostPad();
          vfx.spawnShockwave({ pos: player.pos.clone().add(v(0, 0.3, 0)), col: '4ee0cc/228287', startR: 1.2, endR: 5.5, duration: 0.38, glow: 0.82 });
          hud.spawnComicStamp(player.pos, 'BOOST!', '#4db3a3');
        }
        if (player.justLaunched) {
          audio.playRampLaunch();
          if (player.justCliffLaunched) {
            vfx.spawnShockwave({ pos: player.pos.clone(), col: 'ffe855/e08b26', startR: 1.8, endR: 7.2, duration: 0.45, glow: 0.85 });
            hud.spawnComicStamp(player.pos, 'CLIFF JUMP!', '#f5c847');
            showBanner('CANYON CLIFF JUMP!', '#ebb543', 1.15);
          } else if (player.justBarrelLaunched) {
            vfx.spawnShockwave({ pos: player.pos.clone(), col: '4ee0cc/228287', startR: 1.6, endR: 6.4, duration: 0.44, glow: 0.85 });
            hud.spawnComicStamp(player.pos, 'BARREL ROLL!', '#4db3a3');
            showBanner('360° BARREL ROLL!', '#4db3a3', 1.15);
          } else {
            vfx.spawnShockwave({ pos: player.pos.clone(), col: 'ffe855/e08b26', startR: 1.5, endR: 5.8, duration: 0.42, glow: 0.82 });
            hud.spawnComicStamp(player.pos, 'BIG AIR!', '#ebb543');
          }
        }
        if (player.fellInGap) {
          audio.playBump(1.0);
          dust.spawnBurst(player.pos, 10, false);
          hud.spawnComicStamp(player.pos, 'TOO SLOW!', '#df533c');
          showBanner('FELL IN VALLEY! BUILD SPEED!', '#df533c', 1.35);
        }
        if (player.justLanded) {
          audio.playLanding();
          dust.spawnBurst(player.pos, 9, player.justBarrelLanded || player.justCliffLanded);
          if (player.justCliffLanded) {
            audio.playBoost();
            vfx.spawnShockwave({ pos: player.pos.clone().add(v(0, 0.3, 0)), col: '4ee0cc/228287', startR: 1.5, endR: 6.8, duration: 0.42, glow: 0.85 });
            hud.spawnComicStamp(player.pos, 'VALLEY CLEARED!', '#4db3a3');
            if (freeDrive) addDestructionPoints(500, player.pos, 'VALLEY CLEARED!', '#4db3a3');
          } else if (player.justBarrelLanded) {
            audio.playBoost();
            vfx.spawnShockwave({ pos: player.pos.clone().add(v(0, 0.3, 0)), col: 'ffe855/e08b26', startR: 1.4, endR: 6.5, duration: 0.42, glow: 0.85 });
            if (freeDrive) addDestructionPoints(400, player.pos, 'STUNT BOOST!', '#ebb543');
          }
        }
        if (player.boostJustFired > 0) {
          audio.playBoost();
          const labels = ['', 'WAX BOOST!', 'SUPER WAX BOOST!', 'ULTRA BOOST!!'];
          const cols = ['', '#ebb543', '#df533c', '#7c4c96'];
          showBanner(labels[player.boostJustFired], cols[player.boostJustFired], 0.95);
        }
        if (player.hitBump > 0.45 && prevBump <= 0.45) {
          audio.playBump(player.hitBump);
          dust.spawnBurst(player.pos, 4, false);
        }
        prevBump = player.hitBump;

        // Check completed lap -> save PB Lap & Graphite Ghost Car!
        if (!freeDrive && (player.lap > prevLap || player.finished)) {
          const completedLapTime = player.lapTimes[player.lapTimes.length - 1];
          if (completedLapTime && (!records.bestLap || completedLapTime < records.bestLap)) {
            records.bestLap = completedLapTime;
            saveRecords(records);
            if (lapFrames.length >= 12) {
              saveGhostLap(CAR_PRESETS[selectedCarIdx].style, completedLapTime, lapFrames);
              ghostData = loadGhostLap();
            }
          }
          lapFrames = [];

          if (player.lap > prevLap) {
            prevLap = player.lap;
            audio.playLap();
            showBanner(player.lap === activeTotalLaps ? 'FINAL LAP!' : `LAP ${player.lap}!`, '#df533c', 1.3);
          }
        }

        if (!freeDrive && player.finished) {
          mode = 'finished';
          audio.playFinish();
          showBanner('FINISH!', '#4db3a3', 1.8);

          const sorted = [...cars].sort((a, b) => b.raceProgress - a.raceProgress);
          const finalRank = sorted.indexOf(player) + 1;
          const medal = getMedalForRaceTime(player.finishTime);
          const isNewRacePb = !records.bestRace || player.finishTime < records.bestRace;
          const isNewLapPb = records.bestLap !== null && Math.abs(player.bestLap - records.bestLap) < 0.02;

          if (isNewRacePb) {
            records.bestRace = player.finishTime;
            records.bestMedal = medal?.tier || null;
            saveRecords(records);
          }
          ui.updateRecordsStrip();

          setTimeout(() => {
            if (mode === 'finished') {
              ui.showFinish({
                rank: finalRank,
                finishTime: player.finishTime,
                bestLap: player.bestLap,
                medal,
                isNewRacePb,
                isNewLapPb,
              });
            }
          }, 900);
        }
      }

      if (banner && banner.timer > 0) banner.timer -= rawDt;
      if (screenFlash && screenFlash.timer > 0) screenFlash.timer -= rawDt;
      vfx.step(simDt);
      dust.update(simDt);
      cameraRig.update(rawDt, t, mode, player, settings);
    }

    audio.update(player, mode === 'racing' || mode === 'countdown', input.throttle, {
      isCountdown: mode === 'countdown',
      isFinalLap: !freeDrive && player && player.lap >= activeTotalLaps,
      nearbyCars: freeDrive ? trafficCars : cars,
    });

    const sorted = [...cars].sort((a, b) => b.raceProgress - a.raceProgress);
    const rank = sorted.indexOf(player) + 1;

    ink.render(t);
    hud.render({
      mode,
      dt: rawDt,
      cars,
      traffic: trafficCars,
      player,
      rank,
      raceTime,
      freeDrive,
      banner,
      screenFlash,
      t,
      camera: ink.camera,
      weather: currentWeather,
      prompts: ui.getPrompts(),
      incomingWarning,
      lockedTarget,
      lockedActive,
      wrecks,
      wreckScore,
      comboCount,
      comboTimer,
      pbLap: records.bestLap,
      showRivalMarkers: settings.rivalMarkers,
      totalLaps: activeTotalLaps,
    });

    if (runTrailerUpdate && trailerDirector) trailerDirector.update(rawDt);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    const t = now * 0.001;
    stepAndRenderFrame(rawDt, t, true);
  }

  let trailerDirector = null;

  window.__crayonRally = {
    startRace: () => startSession(false),
    startFreeDrive: () => startSession(true),
    setMap: mapId => loadMap(mapId),
    teleportToCliff: () => {
      if (player && typeof track.cliffApproachIdx === 'number') {
        const idx = Math.min(track.samples.length - 1, track.cliffApproachIdx + 8);
        const s = track.samples[idx];
        player.pos.copy(s.pos);
        player.yaw = Math.atan2(s.tangent.x, s.tangent.z);
        player.vf = 54;
        player.vl = 0;
        player.airY = 0;
        player.airVy = 0;
        player.trackIdx = idx;
        cameraRig.snapToPlayer(player, settings.baseFov);
      }
    },
    setWeather: idx => applyWeather(idx),
    setCar: idx => { selectedCarIdx = idx; ui.updateCarStatsUI(idx); rebuildGrid(); },
    setInputMode: (m, id) => ui.setInputMode(m, id),
    showMobilePicker: () => ui.showMobilePicker(null),
    openMpHub: (tab = 'create') => {
      document.getElementById('title-overlay')?.classList.add('hidden');
      mpUi.openHub(tab);
    },
    get mpRoom() { return net.room; },
    giveItem: itemId => {
      if (player) {
        player.rouletteTimer = 0;
        player.heldItem = itemId;
        player.itemAmmo = ITEMS[itemId]?.uses || 1;
      }
    },
    fireItem: (back = false) => firePlayerItem(back),
    teleportToU: (uVal, lat = 0, speed = 0) => {
      if (!player) return;
      const N = track.samples.length;
      const idx = Math.floor(((uVal % 1) + 1) % 1 * N) % N;
      const s = track.samples[idx];
      player.pos.copy(s.pos).addScaledVector(s.right, lat);
      player.pos.y = s.pos.y + lat * s.right.y;
      player.yaw = Math.atan2(s.tangent.x, s.tangent.z);
      player.vf = speed;
      player.vl = 0;
      player.airY = 0;
      player.airVy = 0;
      player.trackIdx = idx;
      cameraRig.snapToPlayer(player, settings.baseFov);
    },
    get state() {
      return {
        mode,
        mapId: selectedMapId,
        trackLen: Math.round(track.totalLen),
        pickupCount: weapons?.pickups?.length || 0,
        mpActive,
        roomCode: net.room?.code || null,
        roomPublic: net.room?.isPublic ?? null,
        inputMode: ui.inputMode,
        padType: ui.padType,
        weather: currentWeather.id,
        heldItem: player?.heldItem || null,
        itemAmmo: player?.itemAmmo || 0,
        wrecks,
        wreckScore,
        comboCount,
        cars: cars.map(c => ({ id: c.id, name: c.name, swatch: c.swatch, isRemote: Boolean(c.isRemote) })),
      };
    },
  };

  // Auto-join if someone opens a shared ?room=CODE invite link!
  const urlParams = new URLSearchParams(window.location.search);
  const inviteCode = sanitizeRoomCode(urlParams.get('room'));
  if (inviteCode.length >= 4) {
    document.getElementById('title-overlay')?.classList.add('hidden');
    mpUi.openHub('join', inviteCode);
    mpUi.doJoinByCode(inviteCode);
  } else if (urlParams.get('preview') === 'cliff') {
    loadMap('canyon');
    startSession(true);
    window.__crayonRally.teleportToU(0.245, 0, 0);
  } else if (urlParams.get('preview') === 'canyon_town') {
    loadMap('canyon');
    startSession(true);
    window.__crayonRally.teleportToU(0.015, 0, 0);
  } else if (urlParams.get('preview') === 'canyon_saloon') {
    loadMap('canyon');
    startSession(true);
    window.__crayonRally.teleportToU(0.336, 0, 0);
  } else if (urlParams.get('preview') === 'pickups') {
    loadMap('bellview');
    startSession(true);
    window.__crayonRally.teleportToU(0.0415, 0, 0);
  } else if (urlParams.get('preview') === 'frostpine') {
    loadMap('frostpine');
    startSession(true);
    window.__crayonRally.teleportToU(0.1615, 0, 0);
  } else if (urlParams.get('preview') === 'leaktest') {
    loadMap('canyon');
    loadMap('frostpine');
    loadMap('bellview');
    startSession(true);
    window.__crayonRally.teleportToU(0.0415, 0, 0);
  } else if (urlParams.get('preview') === 'racegrid') {
    loadMap('bellview');
    startSession(false);
  } else if (urlParams.get('trailer') === '1') {
    trailerDirector = createTrailerDirector({
      glCanvas,
      hudCanvas,
      audio,
      getTrack: () => track,
      getCars: () => cars,
      getPlayer: () => player,
      loadMap: id => loadMap(id),
      setCar: idx => { selectedCarIdx = idx; ui.updateCarStatsUI(idx); },
      setWeather: idx => applyWeather(idx),
      startRaceImmediate: () => {
        startSession(false, false);
        mode = 'racing';
        countdownTimer = 0;
        document.getElementById('top-toolbar')?.classList.add('hidden');
      },
      startFreeDriveImmediate: () => {
        startSession(true, false);
        document.getElementById('top-toolbar')?.classList.add('hidden');
      },
      placeCarAtU: (car, uVal, lat = 0, speed = 58) => {
        if (!car) return;
        const N = track.samples.length;
        const idx = Math.floor(((uVal % 1) + 1) % 1 * N) % N;
        const s = track.samples[idx];
        car.pos.copy(s.pos).addScaledVector(s.right, lat);
        car.pos.y = s.pos.y + lat * s.right.y;
        car.yaw = Math.atan2(s.tangent.x, s.tangent.z);
        car.vf = speed;
        car.vl = 0;
        car.airY = 0;
        car.airVy = 0;
        car.trackIdx = idx;
        if (car.isPlayer) cameraRig.snapToPlayer(car, settings.baseFov);
      },
      giveItemOnly: itemId => {
        if (player) {
          player.rouletteTimer = 0;
          player.heldItem = itemId;
          player.itemAmmo = ITEMS[itemId]?.uses || 1;
        }
      },
      giveAndFireItem: (itemId, backward = false) => {
        if (player) {
          player.rouletteTimer = 0;
          player.heldItem = itemId;
          player.itemAmmo = ITEMS[itemId]?.uses || 1;
          firePlayerItem(backward);
        }
      },
    });
    if (urlParams.get('offline') === '1') {
      trailerDirector.runOfflineCapture(stepAndRenderFrame, { fps: 60, durationSec: 40.0 });
      return;
    }
    trailerDirector.start();
  }

  requestAnimationFrame(frame);
}

boot().catch(err => {
  const errorBox = document.getElementById('error-box');
  errorBox.classList.remove('hidden');
  errorBox.textContent = `Could not start Crayon Rally:\n${err.stack || err}`;
  console.error(err);
});
