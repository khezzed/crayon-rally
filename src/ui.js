// UI, Title Stat Bars, Records/Medals, Settings Modal & Adaptive Keyboard/Controller/Touch Prompts
import { CAR_PRESETS } from './car.js';
import { WEATHER_PRESETS } from './weather.js';
import { MAPS } from './maps.js';
import { DEFAULT_SETTINGS, saveSettings, qualityToScale } from './settings.js';
import { getMedalForRaceTime } from './records.js';
import { formatTime, ordinal } from './hud.js';

export function createUiController({
  ink,
  audio,
  cameraRig,
  settings,
  records,
  getMode,
  setMode,
  getFreeDrive,
  getWeather,
  onSelectCar,
  onSelectMap,
  onSelectWeather,
  onStartSession,
  onTogglePause,
  onReturnTitle,
  onResetCar,
  onSettingsChanged,
  onEnableGyro,
}) {
  const titleOverlay = document.getElementById('title-overlay');
  const pauseOverlay = document.getElementById('pause-overlay');
  const settingsOverlay = document.getElementById('settings-overlay');
  const finishOverlay = document.getElementById('finish-overlay');
  const mobileCtrlOverlay = document.getElementById('mobile-ctrl-overlay');
  const gyroStatusEl = document.getElementById('gyro-status');
  const topToolbar = document.getElementById('top-toolbar');
  const touchControls = document.getElementById('touch-controls');
  const tLeftBtn = document.getElementById('t-left');
  const tRightBtn = document.getElementById('t-right');
  const tGyroDriftBtn = document.getElementById('t-gyro-drift');
  const tGyroBrakeBtn = document.getElementById('t-gyro-brake');
  const tDriftBtn = document.getElementById('t-drift');
  const tBrakeBtn = document.getElementById('t-brake');
  const gyroHudPill = document.getElementById('gyro-hud-pill');
  const controlsLegend = document.getElementById('controls-legend');
  const inputBadge = document.getElementById('input-badge');
  const camBtn = document.getElementById('btn-cam');
  const weatherBtn = document.getElementById('btn-weather');
  const audioBtn = document.getElementById('btn-audio');
  const settingsBtn = document.getElementById('btn-settings');
  const resetBtn = document.getElementById('btn-reset');
  const menuBtn = document.getElementById('btn-menu');

  const urlMobile = new URLSearchParams(window.location.search).get('mobile');
  const isCoarseTouch =
    Boolean(urlMobile) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  let inputMode =
    urlMobile || (isCoarseTouch && ('ontouchstart' in window || navigator.maxTouchPoints > 0)) ? 'touch' : 'keyboard';
  let padType = 'xbox';
  let settingsReturnTo = 'title';
  let pendingMobileStart = null; // null | false (race) | true (freeDrive)

  function syncTouchLayout() {
    const isGyro = settings.mobileControlMode === 'gyro';
    tLeftBtn?.classList.toggle('hidden', isGyro);
    tRightBtn?.classList.toggle('hidden', isGyro);
    tDriftBtn?.classList.toggle('hidden', isGyro);
    tBrakeBtn?.classList.toggle('hidden', isGyro);
    tGyroDriftBtn?.classList.toggle('hidden', !isGyro);
    tGyroBrakeBtn?.classList.toggle('hidden', !isGyro);
    gyroHudPill?.classList.toggle('hidden', !isGyro);
  }

  function showMobilePicker(afterStartFreeDrive = null) {
    pendingMobileStart = afterStartFreeDrive;
    if (gyroStatusEl) gyroStatusEl.textContent = '';
    mobileCtrlOverlay?.classList.remove('hidden');
    refreshInputUI();
  }

  function hideMobilePicker() {
    mobileCtrlOverlay?.classList.add('hidden');
    refreshInputUI();
  }

  function getPrompts() {
    if (inputMode === 'touch') {
      return { weather: '', cam: '', audio: '', reset: '', pause: '', drift: '', fire: '', rear: '' };
    }
    if (inputMode === 'gamepad') {
      if (padType === 'playstation') {
        return { weather: 'D-Pad ↑', cam: '△', audio: '', reset: 'Share', pause: 'Options', drift: 'R1 / ○', fire: 'L1 / □', rear: 'L2+L1' };
      }
      return { weather: 'D-Pad ↑', cam: 'Y', audio: '', reset: 'View', pause: 'Menu', drift: 'RB / B', fire: 'LB / X', rear: 'LT+LB' };
    }
    return { weather: 'T', cam: 'C', audio: 'M', reset: 'R', pause: 'Esc', drift: 'SPACE', fire: 'E / L-CLK', rear: 'F / R-CLK' };
  }

  function refreshInputUI() {
    const p = getPrompts();
    const tag = hint => (hint ? ` (${hint})` : '');
    const curW = getWeather();
    const mode = getMode();

    weatherBtn.textContent = `${curW.name}${tag(p.weather)}`;
    camBtn.textContent = `${cameraRig.modeName}${tag(p.cam)}`;
    audioBtn.textContent = `${audio.muted ? 'Sound: Off' : 'Sound: On'}${tag(p.audio)}`;
    settingsBtn.textContent = 'Settings';
    resetBtn.textContent = `Reset${tag(p.reset)}`;
    menuBtn.textContent = `Pause${tag(p.pause)}`;

    const pickerOpen = mobileCtrlOverlay && !mobileCtrlOverlay.classList.contains('hidden');
    touchControls.classList.toggle(
      'hidden',
      inputMode !== 'touch' || mode === 'title' || mode === 'paused' || mode === 'finished' || !settingsOverlay.classList.contains('hidden') || pickerOpen
    );
    syncTouchLayout();

    if (inputMode === 'touch') {
      controlsLegend.style.display = 'none';
      inputBadge.textContent =
        settings.mobileControlMode === 'gyro'
          ? '📱 Gyroscope Tilt Steering · Tap to switch'
          : settings.mobileControlMode === 'buttons'
          ? '🎮 On-Screen Controls · Tap to switch'
          : '📱 Mobile Touch · Tap to choose steering';
      inputBadge.style.display = 'inline-block';
      inputBadge.style.cursor = 'pointer';
    } else if (inputMode === 'gamepad') {
      controlsLegend.style.display = 'grid';
      inputBadge.textContent = padType === 'playstation' ? 'PlayStation Controller Detected' : 'Controller Detected';
      inputBadge.style.display = 'inline-block';
      const isPS = padType === 'playstation';
      controlsLegend.innerHTML = isPS
        ? `
          <div><kbd>R2</kbd> / <kbd>✕</kbd> Throttle</div>
          <div><kbd>L-Stick</kbd> Steer</div>
          <div><kbd>R1</kbd> / <kbd>○</kbd> 3-Tier Drift</div>
          <div><kbd>L1</kbd> Use · <kbd>L2+L1</kbd> Rear</div>
          <div><kbd>L2</kbd> Brake / Reverse</div>
          <div><kbd>D-Pad ↑</kbd> Sky · <kbd>△</kbd> Cam</div>
        `
        : `
          <div><kbd>RT</kbd> / <kbd>A</kbd> Throttle</div>
          <div><kbd>L-Stick</kbd> Steer</div>
          <div><kbd>RB</kbd> / <kbd>B</kbd> 3-Tier Drift</div>
          <div><kbd>LB</kbd> Use · <kbd>LT+LB</kbd> Rear</div>
          <div><kbd>LT</kbd> Brake / Reverse</div>
          <div><kbd>D-Pad ↑</kbd> Sky · <kbd>Y</kbd> Cam</div>
        `;
    } else {
      controlsLegend.style.display = 'grid';
      inputBadge.style.display = 'none';
      controlsLegend.innerHTML = `
        <div><kbd>W</kbd><kbd>↑</kbd> Throttle</div>
        <div><kbd>A</kbd><kbd>D</kbd> / <kbd>←</kbd><kbd>→</kbd> Steer</div>
        <div><kbd>Space</kbd> / <kbd>Shift</kbd> 3-Tier Drift</div>
        <div><kbd>E</kbd><kbd>L-Clk</kbd> Use · <kbd>F</kbd><kbd>R-Clk</kbd> Rear</div>
        <div><kbd>S</kbd><kbd>↓</kbd> Brake / Reverse</div>
        <div><kbd>T</kbd> Sky · <kbd>C</kbd> Cam · <kbd>R</kbd> Reset</div>
      `;
    }
  }

  function setInputMode(nextMode, gpId = '') {
    let nextPad = padType;
    if (nextMode === 'gamepad' && gpId) {
      nextPad = /dualshock|dualsense|playstation|sony|054c/i.test(gpId) ? 'playstation' : 'xbox';
    }
    if (inputMode !== nextMode || padType !== nextPad) {
      inputMode = nextMode;
      padType = nextPad;
      refreshInputUI();
    }
  }

  function updateCarStatsUI(idx) {
    const preset = CAR_PRESETS[idx] || CAR_PRESETS[0];
    const st = preset.stats;
    document.getElementById('car-tagline').textContent = preset.tagline;
    const setBar = (id, val) => {
      document.getElementById(`stat-${id}-v`).textContent = val.toFixed(1);
      document.getElementById(`stat-${id}-b`).style.width = `${Math.round(val * 10)}%`;
    };
    setBar('speed', st.topSpeed);
    setBar('accel', st.accel);
    setBar('drift', st.driftControl);
    setBar('weight', st.weight);
  }

  function updateRecordsStrip() {
    const strip = document.getElementById('records-strip');
    if (!strip) return;
    const pills = [];
    if (records.bestLap) pills.push(`<span class="rec-pill">Best Lap: ${formatTime(records.bestLap)}</span>`);
    if (records.bestRace) {
      const m = getMedalForRaceTime(records.bestRace);
      const cls = m ? ` medal-${m.tier}` : '';
      pills.push(`<span class="rec-pill${cls}">${m ? m.label + ' · ' : ''}${formatTime(records.bestRace)}</span>`);
    }
    if (records.bestWreckScore > 0) {
      pills.push(`<span class="rec-pill">Wreck PB: ${records.bestWreckScore.toLocaleString()}</span>`);
    }
    strip.innerHTML = pills.join('');
    strip.style.display = pills.length ? 'flex' : 'none';
  }

  function syncSettingsModalUI() {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = String(val); };
    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
    const setChk = (id, chk) => { const el = document.getElementById(id); if (el) el.checked = Boolean(chk); };

    setVal('set-sens', settings.steerSensitivity);
    setTxt('val-sens', `${Number(settings.steerSensitivity).toFixed(2)}×`);
    setVal('set-deadzone', settings.gamepadDeadzone);
    setTxt('val-deadzone', `${Math.round(settings.gamepadDeadzone * 100)}%`);
    setVal('set-mobile-ctrl', settings.mobileControlMode || 'buttons');
    setVal('set-gyro-sens', settings.gyroSensitivity ?? 1.0);
    setTxt('val-gyro-sens', `${Number(settings.gyroSensitivity ?? 1.0).toFixed(2)}×`);
    setVal('set-drift', settings.driftStyle);
    setChk('set-shake', settings.cameraShake);

    setVal('set-quality', settings.paperQuality);
    setVal('set-outline', settings.outlineWeight);
    setTxt('val-outline', `${Math.round(settings.outlineWeight * 100)}%`);
    setVal('set-fov', settings.baseFov);
    setTxt('val-fov', `${Math.round(settings.baseFov)}°`);
    setChk('set-markers', settings.rivalMarkers);
    setChk('set-ghost', settings.ghostEnabled);

    setVal('set-vol', settings.masterVolume);
    setTxt('val-vol', `${Math.round(settings.masterVolume * 100)}%`);
    setChk('set-music', settings.musicEnabled);
    setVal('set-music-vol', settings.musicVolume);
    setTxt('val-music-vol', `${Math.round(settings.musicVolume * 100)}%`);
    setChk('set-engine', settings.engineSound);
    setChk('set-rain-sfx', settings.weatherAudio);
    setTxt('music-track-name', audio.customTrackName || 'Procedural Groove');
  }

  function applyAllSettings() {
    saveSettings(settings);
    ink.setOutlineScale(settings.outlineWeight);
    ink.resize(window.innerWidth, window.innerHeight, qualityToScale(settings.paperQuality));
    audio.applyAudioSettings(
      settings.masterVolume,
      settings.engineSound,
      settings.weatherAudio,
      settings.musicEnabled,
      settings.musicVolume
    );
    syncSettingsModalUI();
    onSettingsChanged();
  }

  function openSettings(from) {
    settingsReturnTo = from;
    if (getMode() === 'racing') setMode('paused');
    titleOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    settingsOverlay.classList.remove('hidden');
    syncSettingsModalUI();
    refreshInputUI();
  }

  function closeSettings() {
    settingsOverlay.classList.add('hidden');
    if (settingsReturnTo === 'title') {
      setMode('title');
      titleOverlay.classList.remove('hidden');
    } else if (settingsReturnTo === 'paused') {
      setMode('paused');
      pauseOverlay.classList.remove('hidden');
    } else {
      setMode('racing');
    }
    refreshInputUI();
  }

  function showTitle() {
    titleOverlay.classList.remove('hidden');
    pauseOverlay.classList.add('hidden');
    finishOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    topToolbar.classList.add('hidden');
    updateRecordsStrip();
    refreshInputUI();
  }

  function showSessionUI() {
    titleOverlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    finishOverlay.classList.add('hidden');
    settingsOverlay.classList.add('hidden');
    topToolbar.classList.remove('hidden');
    refreshInputUI();
  }

  function showPause(paused) {
    pauseOverlay.classList.toggle('hidden', !paused);
    refreshInputUI();
  }

  function showFinish({ rank, finishTime, bestLap, medal, isNewRacePb, isNewLapPb }) {
    document.getElementById('finish-rank').textContent = `${ordinal(rank)} Place!`;
    document.getElementById('finish-time').textContent = formatTime(finishTime);
    document.getElementById('finish-best').textContent = formatTime(bestLap);
    const medalEl = document.getElementById('finish-medal');
    if (medal) {
      medalEl.textContent = `★ ${medal.label} ★`;
      medalEl.style.background = medal.color;
      medalEl.style.display = 'inline-block';
    } else {
      medalEl.style.display = 'none';
    }
    const pbEl = document.getElementById('finish-pb');
    pbEl.textContent = isNewRacePb
      ? 'NEW PERSONAL BEST RACE!'
      : isNewLapPb
      ? 'NEW BEST LAP & GRAPHITE GHOST SAVED!'
      : '';
    finishOverlay.classList.remove('hidden');
    refreshInputUI();
  }

  // ---- Build Car Buttons & Weather Buttons ----
  const swatchRow = document.getElementById('swatch-row');
  CAR_PRESETS.slice(0, 4).forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.className = 'swatch-btn ride-btn' + (idx === 0 ? ' active' : '');
    btn.innerHTML = `<span class="dot" style="background:${preset.swatch}"></span>${preset.shortName}`;
    btn.addEventListener('click', () => {
      btn.blur();
      document.querySelectorAll('.ride-btn').forEach((b, j) => b.classList.toggle('active', j === idx));
      updateCarStatsUI(idx);
      onSelectCar(idx);
    });
    swatchRow.appendChild(btn);
  });

  const mapRow = document.getElementById('map-row');
  MAPS.forEach((mp, idx) => {
    const btn = document.createElement('button');
    btn.className = 'swatch-btn map-btn' + (idx === 0 ? ' active' : '');
    btn.dataset.mapId = mp.id;
    btn.innerHTML = `<span class="dot" style="background:${mp.swatch}"></span>${mp.shortName}`;
    btn.addEventListener('click', () => {
      btn.blur();
      if (typeof onSelectMap === 'function') onSelectMap(mp.id);
    });
    mapRow?.appendChild(btn);
  });

  function syncMapUI(mapId) {
    const mp = MAPS.find(m => m.id === mapId) || MAPS[0];
    document.querySelectorAll('.map-btn').forEach(b => b.classList.toggle('active', b.dataset.mapId === mp.id));
    const badge = document.getElementById('title-map-badge');
    if (badge) badge.textContent = mp.badge;
    const pauseSub = document.getElementById('pause-map-name');
    if (pauseSub) pauseSub.textContent = mp.badge;
  }

  const weatherRow = document.getElementById('weather-row');
  WEATHER_PRESETS.forEach((wp, idx) => {
    const btn = document.createElement('button');
    btn.className = 'swatch-btn weather-btn' + (idx === 0 ? ' active' : '');
    btn.innerHTML = `<span class="dot" style="background:${wp.swatch}"></span>${wp.name}`;
    btn.addEventListener('click', () => {
      btn.blur();
      onSelectWeather(idx);
    });
    weatherRow.appendChild(btn);
  });

  const wireBtn = (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('click', () => {
      el.blur();
      fn();
    });
  };

  const requestStartSession = isFree => {
    if (inputMode === 'touch' && !settings.mobileControlMode) {
      showMobilePicker(isFree);
      return;
    }
    onStartSession(isFree);
  };

  wireBtn('btn-start-race', () => requestStartSession(false));
  wireBtn('btn-free-drive', () => requestStartSession(true));

  wireBtn('btn-pick-gyro', async () => {
    if (gyroStatusEl) gyroStatusEl.textContent = 'Activating gyroscope...';
    const res = onEnableGyro ? await onEnableGyro() : { ok: true };
    if (!res.ok) {
      if (gyroStatusEl) gyroStatusEl.textContent = res.reason || 'Gyroscope unavailable — tap On-Screen Controls instead.';
      return;
    }
    settings.mobileControlMode = 'gyro';
    applyAllSettings();
    hideMobilePicker();
    if (pendingMobileStart !== null) {
      const target = pendingMobileStart;
      pendingMobileStart = null;
      onStartSession(target);
    }
  });

  wireBtn('btn-pick-buttons', () => {
    settings.mobileControlMode = 'buttons';
    applyAllSettings();
    hideMobilePicker();
    if (pendingMobileStart !== null) {
      const target = pendingMobileStart;
      pendingMobileStart = null;
      onStartSession(target);
    }
  });
  wireBtn('btn-title-settings', () => openSettings('title'));
  wireBtn('btn-resume', onTogglePause);
  wireBtn('btn-pause-settings', () => openSettings('paused'));
  wireBtn('btn-pause-restart', () => onStartSession(getFreeDrive()));
  wireBtn('btn-pause-menu', onReturnTitle);
  wireBtn('btn-race-again', () => onStartSession(false));
  wireBtn('btn-finish-menu', onReturnTitle);
  wireBtn('btn-settings-close', closeSettings);
  wireBtn('btn-settings-reset', () => {
    Object.assign(settings, DEFAULT_SETTINGS);
    applyAllSettings();
  });

  // Wire Settings inputs
  const bindRange = (id, key) => {
    document.getElementById(id)?.addEventListener('input', e => {
      settings[key] = parseFloat(e.target.value);
      applyAllSettings();
    });
  };
  const bindSelect = (id, key) => {
    document.getElementById(id)?.addEventListener('change', e => {
      settings[key] = e.target.value;
      applyAllSettings();
    });
  };
  const bindCheck = (id, key) => {
    document.getElementById(id)?.addEventListener('change', e => {
      settings[key] = e.target.checked;
      applyAllSettings();
    });
  };

  bindRange('set-sens', 'steerSensitivity');
  bindRange('set-deadzone', 'gamepadDeadzone');
  bindRange('set-gyro-sens', 'gyroSensitivity');
  document.getElementById('set-mobile-ctrl')?.addEventListener('change', async e => {
    const val = e.target.value;
    if (val === 'gyro' && onEnableGyro) {
      const res = await onEnableGyro();
      if (!res.ok) {
        e.target.value = 'buttons';
        settings.mobileControlMode = 'buttons';
        applyAllSettings();
        return;
      }
    }
    settings.mobileControlMode = val;
    applyAllSettings();
    refreshInputUI();
  });
  bindSelect('set-drift', 'driftStyle');
  bindCheck('set-shake', 'cameraShake');
  bindSelect('set-quality', 'paperQuality');
  bindRange('set-outline', 'outlineWeight');
  bindRange('set-fov', 'baseFov');
  bindCheck('set-markers', 'rivalMarkers');
  bindCheck('set-ghost', 'ghostEnabled');
  bindRange('set-vol', 'masterVolume');
  bindCheck('set-music', 'musicEnabled');
  bindRange('set-music-vol', 'musicVolume');
  bindCheck('set-engine', 'engineSound');
  bindCheck('set-rain-sfx', 'weatherAudio');

  // Optional ACE-Step 1.5 / Custom Audio file loader right inside Settings!
  const fileIn = document.getElementById('input-load-music');
  wireBtn('btn-load-music', () => fileIn?.click());
  fileIn?.addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ok = await audio.loadCustomMusicFile(file);
    if (ok) syncSettingsModalUI();
  });

  wireBtn('btn-cam', () => {
    cameraRig.cycleMode();
    refreshInputUI();
  });
  wireBtn('btn-weather', () => onSelectWeather(null));
  wireBtn('btn-audio', () => {
    audio.init();
    audio.setMuted(!audio.muted);
    refreshInputUI();
  });
  wireBtn('btn-settings', () => openSettings('racing'));
  wireBtn('btn-reset', onResetCar);
  wireBtn('btn-menu', onTogglePause);

  inputBadge?.addEventListener('click', () => {
    if (inputMode === 'touch') showMobilePicker(null);
  });

  updateCarStatsUI(0);
  updateRecordsStrip();

  // Greet mobile/touch browser players whenever they enter the game with the Gyroscope vs. On-Screen Controls chooser!
  // (Also ensures iOS 13+ Safari receives a fresh user tap gesture for DeviceOrientationEvent.requestPermission each session.)
  if (urlMobile === 'picker' || inputMode === 'touch') {
    showMobilePicker(null);
  }

  return {
    getPrompts,
    refreshInputUI,
    setInputMode,
    applyAllSettings,
    openSettings,
    closeSettings,
    showMobilePicker,
    hideMobilePicker,
    isSettingsOpen: () => !settingsOverlay.classList.contains('hidden'),
    showTitle,
    showSessionUI,
    showPause,
    showFinish,
    updateCarStatsUI,
    updateRecordsStrip,
    syncMapUI,
    get inputMode() { return inputMode; },
    get padType() { return padType; },
    isCoarseTouch,
  };
}
