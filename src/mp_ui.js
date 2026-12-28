// Crayon Rally — Sketchbook Multiplayer Hub & Public/Private Room Lobby Controller
import { CAR_PRESETS } from './car.js';
import { WEATHER_PRESETS } from './weather.js';
import { MAPS, getMapById } from './maps.js';
import { sanitizeRoomCode } from './net.js';

export function createMultiplayerUi({
  net,
  getSelectedCarIdx,
  getSelectedMapId,
  getSelectedWeatherIdx,
  onSelectCar,
  onSelectMap,
  onSelectWeather,
  onEnterLobby,
  onLeaveLobby,
  onCloseHub,
}) {
  const hubOverlay = document.getElementById('mp-hub-overlay');
  const lobbyOverlay = document.getElementById('mp-lobby-overlay');

  const statusPill = document.getElementById('mp-status-pill');
  const errorLine = document.getElementById('mp-hub-error');
  const nameInput = document.getElementById('mp-player-name');

  const tabCreate = document.getElementById('mp-tab-create');
  const tabJoin = document.getElementById('mp-tab-join');
  const panelCreate = document.getElementById('mp-panel-create');
  const panelJoin = document.getElementById('mp-panel-join');

  const btnVisPublic = document.getElementById('mp-vis-public');
  const btnVisPrivate = document.getElementById('mp-vis-private');
  const roomNameInput = document.getElementById('mp-room-name');
  const mapSelect = document.getElementById('mp-create-map');
  const modeSelect = document.getElementById('mp-create-mode');
  const createLapsRow = document.getElementById('mp-create-laps-row');
  const lapsSelect = document.getElementById('mp-create-laps');
  const weatherSelect = document.getElementById('mp-create-weather');
  const maxPlayersSelect = document.getElementById('mp-create-max');
  const fillAiCheck = document.getElementById('mp-create-ai');
  const btnCreateGo = document.getElementById('mp-btn-create');

  const joinCodeInput = document.getElementById('mp-join-code');
  const btnJoinCode = document.getElementById('mp-btn-join-code');
  const btnRefreshPublic = document.getElementById('mp-btn-refresh');
  const publicListEl = document.getElementById('mp-public-list');
  const btnHubClose = document.getElementById('mp-hub-close');

  // Lobby elements
  const lobbyTitle = document.getElementById('mp-lobby-title');
  const lobbyVisBadge = document.getElementById('mp-lobby-vis-badge');
  const lobbyCodeEl = document.getElementById('mp-lobby-code');
  const btnCopyCode = document.getElementById('mp-btn-copy-code');
  const btnCopyLink = document.getElementById('mp-btn-copy-link');
  const lobbyRosterEl = document.getElementById('mp-lobby-roster');
  const lobbyCarRow = document.getElementById('mp-lobby-cars');
  const lobbyHostPanel = document.getElementById('mp-lobby-host-panel');
  const lobbyGuestNote = document.getElementById('mp-lobby-guest-note');
  const lobbyMapSel = document.getElementById('mp-lobby-map');
  const lobbyModeSel = document.getElementById('mp-lobby-mode');
  const lobbyLapsRow = document.getElementById('mp-lobby-laps-row');
  const lobbyLapsSel = document.getElementById('mp-lobby-laps');
  const lobbyWeatherSel = document.getElementById('mp-lobby-weather');
  const lobbyVisToggle = document.getElementById('mp-lobby-vis-toggle');
  const btnLobbyStart = document.getElementById('mp-lobby-start');
  const btnLobbyLeave = document.getElementById('mp-lobby-leave');

  let createIsPublic = true;
  let activeTab = 'create';

  // Populate map dropdowns
  MAPS.forEach(mp => {
    const o1 = document.createElement('option');
    o1.value = mp.id;
    o1.textContent = mp.name;
    mapSelect?.appendChild(o1);

    const o2 = document.createElement('option');
    o2.value = mp.id;
    o2.textContent = mp.name;
    lobbyMapSel?.appendChild(o2);
  });

  // Populate weather dropdowns
  WEATHER_PRESETS.forEach((wp, idx) => {
    const o1 = document.createElement('option');
    o1.value = String(idx);
    o1.textContent = wp.name;
    weatherSelect?.appendChild(o1);

    const o2 = document.createElement('option');
    o2.value = String(idx);
    o2.textContent = wp.name;
    lobbyWeatherSel?.appendChild(o2);
  });

  // Populate car quick-selector buttons inside the room lobby
  CAR_PRESETS.slice(0, 4).forEach((preset, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-btn mp-car-btn' + (idx === 0 ? ' active' : '');
    btn.innerHTML = `<span class="dot" style="background:${preset.swatch}"></span>${preset.shortName}`;
    btn.addEventListener('click', () => {
      onSelectCar(idx);
      net.updateSelfCar(idx);
      syncLobbyCarActive(idx);
    });
    lobbyCarRow?.appendChild(btn);
  });

  function syncLobbyCarActive(idx) {
    document.querySelectorAll('.mp-car-btn').forEach((b, j) => b.classList.toggle('active', j === idx));
  }

  function setError(msg = '') {
    if (errorLine) errorLine.textContent = msg;
  }

  function setStatus(text) {
    if (statusPill) statusPill.textContent = text;
  }

  function syncCreateVisibilityUI() {
    btnVisPublic?.classList.toggle('active', createIsPublic);
    btnVisPrivate?.classList.toggle('active', !createIsPublic);
    if (btnCreateGo) {
      btnCreateGo.textContent = createIsPublic ? 'Create Public Room' : 'Create Private Room';
    }
  }

  function switchTab(tab) {
    activeTab = tab;
    tabCreate?.classList.toggle('active', tab === 'create');
    tabJoin?.classList.toggle('active', tab === 'join');
    panelCreate?.classList.toggle('hidden', tab !== 'create');
    panelJoin?.classList.toggle('hidden', tab !== 'join');
    setError('');
    if (tab === 'join') {
      net.startBrowsingPublic().then(res => {
        if (!res.ok) setError(res.reason || 'Could not browse public rooms.');
      });
    } else {
      net.stopBrowsingPublic();
    }
  }

  async function openHub(initialTab = 'create', prefillCode = '') {
    if (nameInput) nameInput.value = net.playerName;
    if (mapSelect && getSelectedMapId) mapSelect.value = getSelectedMapId();
    if (weatherSelect) weatherSelect.value = String(getSelectedWeatherIdx());
    if (createLapsRow) createLapsRow.classList.toggle('hidden', modeSelect?.value === 'freedrive');
    if (prefillCode && joinCodeInput) joinCodeInput.value = sanitizeRoomCode(prefillCode);
    setError('');
    syncCreateVisibilityUI();
    hubOverlay?.classList.remove('hidden');
    lobbyOverlay?.classList.add('hidden');
    switchTab(initialTab);
    net.ensureConnected();
  }

  function closeHub() {
    net.stopBrowsingPublic();
    hubOverlay?.classList.add('hidden');
    if (typeof onCloseHub === 'function') onCloseHub();
  }

  function hideAll() {
    net.stopBrowsingPublic();
    hubOverlay?.classList.add('hidden');
    lobbyOverlay?.classList.add('hidden');
  }

  function renderPublicRooms(list) {
    if (!publicListEl) return;
    if (!list || list.length === 0) {
      publicListEl.innerHTML =
        '<div class="mp-empty">No public rooms open right now — create one in the Create Room tab!</div>';
      return;
    }
    publicListEl.innerHTML = '';
    for (const r of list) {
      const wp = WEATHER_PRESETS[r.weatherIdx] || WEATHER_PRESETS[0];
      const mp = getMapById(r.mapId);
      const laps = Math.max(1, Math.min(6, Number(r.laps) || 3));
      const modeLbl = r.mode === 'freedrive' ? 'Free Drive' : `${laps}-Lap Race`;
      const row = document.createElement('div');
      row.className = 'mp-room-row';
      const isFull = (r.players || 1) >= (r.maxPlayers || 6);
      const isRacing = r.status === 'racing';
      row.innerHTML = `
        <div class="mp-room-info">
          <div class="mp-room-name">${escapeHtml(r.name || `Room ${r.code}`)}</div>
          <div class="mp-room-meta">
            ${escapeHtml(mp.shortName)} · ${modeLbl} · ${escapeHtml(wp.name)} · ${r.players || 1}/${r.maxPlayers || 6}
          </div>
        </div>
        <button class="secondary-btn mp-join-row-btn" ${isFull ? 'disabled' : ''}>
          ${isFull ? 'Full' : isRacing ? 'Join Live' : 'Join'}
        </button>
      `;
      row.querySelector('.mp-join-row-btn')?.addEventListener('click', () => doJoinByCode(r.code));
      publicListEl.appendChild(row);
    }
  }

  function renderLobby(room) {
    if (!room) return;
    hubOverlay?.classList.add('hidden');
    lobbyOverlay?.classList.remove('hidden');

    if (lobbyTitle) lobbyTitle.textContent = room.name || `Room ${room.code}`;
    if (lobbyVisBadge) {
      lobbyVisBadge.textContent = room.isPublic ? 'PUBLIC ROOM' : 'PRIVATE ROOM';
      lobbyVisBadge.classList.toggle('is-private', !room.isPublic);
    }
    if (lobbyCodeEl) lobbyCodeEl.textContent = room.code;

    syncLobbyCarActive(getSelectedCarIdx());

    if (lobbyRosterEl) {
      lobbyRosterEl.innerHTML = '';
      room.roster.forEach(p => {
        const preset = CAR_PRESETS[p.carIdx] || CAR_PRESETS[0];
        const isMe = p.id === net.selfId;
        const el = document.createElement('div');
        el.className = 'mp-roster-row' + (isMe ? ' is-me' : '');
        el.innerHTML = `
          <span class="mp-roster-name">
            ${p.isHost ? '★ ' : ''}${escapeHtml(p.name)}${isMe ? ' (You)' : ''}
          </span>
          <span class="mp-roster-car">
            <span class="dot" style="background:${preset.swatch}"></span>${escapeHtml(preset.shortName)}
          </span>
        `;
        lobbyRosterEl.appendChild(el);
      });
    }

    const isHost = room.isHost;
    const laps = Math.max(1, Math.min(6, Number(room.laps) || 3));
    const mp = getMapById(room.mapId);
    const modeLbl = room.mode === 'freedrive' ? 'Free Drive' : `${laps}-Lap Race`;

    lobbyHostPanel?.classList.toggle('hidden', !isHost);
    lobbyGuestNote?.classList.toggle('hidden', isHost);

    if (isHost) {
      if (lobbyMapSel) lobbyMapSel.value = mp.id;
      if (lobbyModeSel) lobbyModeSel.value = room.mode;
      if (lobbyLapsSel) lobbyLapsSel.value = String(laps);
      if (lobbyLapsRow) lobbyLapsRow.classList.toggle('hidden', room.mode === 'freedrive');
      if (lobbyWeatherSel) lobbyWeatherSel.value = String(room.weatherIdx);
      if (lobbyVisToggle) {
        lobbyVisToggle.textContent = room.isPublic ? 'Switch to Private' : 'Switch to Public';
      }
      if (btnLobbyStart) {
        btnLobbyStart.textContent = room.mode === 'freedrive' ? 'Start Free Drive' : `Start ${laps}-Lap Race`;
      }
    } else if (lobbyGuestNote) {
      const wp = WEATHER_PRESETS[room.weatherIdx] || WEATHER_PRESETS[0];
      lobbyGuestNote.textContent =
        room.status === 'racing'
          ? 'Match in progress — syncing onto the track...'
          : `Waiting for ${room.hostName || 'host'} to start (${mp.shortName} · ${modeLbl} · ${wp.name})...`;
    }

    if (typeof onSelectMap === 'function' && getSelectedMapId && getSelectedMapId() !== mp.id) {
      onSelectMap(mp.id);
    }
    onSelectWeather(room.weatherIdx);
  }

  async function doCreateRoom() {
    const cleanName = net.setPlayerName(nameInput?.value || net.playerName);
    if (nameInput) nameInput.value = cleanName;
    setError('');
    if (btnCreateGo) btnCreateGo.disabled = true;

    const res = await net.createRoom({
      name: roomNameInput?.value || `${cleanName}'s Room`,
      isPublic: createIsPublic,
      mapId: mapSelect?.value || 'bellview',
      mode: modeSelect?.value || 'race',
      laps: parseInt(lapsSelect?.value || '3', 10),
      weatherIdx: parseInt(weatherSelect?.value || '0', 10),
      maxPlayers: parseInt(maxPlayersSelect?.value || '6', 10),
      fillAI: fillAiCheck ? fillAiCheck.checked : true,
      carIdx: getSelectedCarIdx(),
    });

    if (btnCreateGo) btnCreateGo.disabled = false;
    if (!res.ok) {
      setError(res.reason || 'Could not create room.');
      return;
    }
    net.stopBrowsingPublic();
    renderLobby(res.room);
    if (typeof onEnterLobby === 'function') onEnterLobby(res.room);
  }

  async function doJoinByCode(rawCode) {
    const cleanName = net.setPlayerName(nameInput?.value || net.playerName);
    if (nameInput) nameInput.value = cleanName;
    const code = sanitizeRoomCode(rawCode);
    if (code.length < 4) {
      setError('Enter a valid 6-character room code.');
      return;
    }
    setError('Joining room ' + code + '...');
    if (btnJoinCode) btnJoinCode.disabled = true;

    const res = await net.joinRoom(code, getSelectedCarIdx());
    if (btnJoinCode) btnJoinCode.disabled = false;
    if (!res.ok) {
      setError(res.reason || 'Could not join room.');
      return;
    }
    setError('');
    net.stopBrowsingPublic();
    renderLobby(res.room);
    if (typeof onEnterLobby === 'function') onEnterLobby(res.room);
  }

  // Wire events
  tabCreate?.addEventListener('click', () => switchTab('create'));
  tabJoin?.addEventListener('click', () => switchTab('join'));
  btnVisPublic?.addEventListener('click', () => {
    createIsPublic = true;
    syncCreateVisibilityUI();
  });
  btnVisPrivate?.addEventListener('click', () => {
    createIsPublic = false;
    syncCreateVisibilityUI();
  });

  nameInput?.addEventListener('change', () => {
    nameInput.value = net.setPlayerName(nameInput.value);
  });

  btnCreateGo?.addEventListener('click', doCreateRoom);
  btnJoinCode?.addEventListener('click', () => doJoinByCode(joinCodeInput?.value || ''));
  joinCodeInput?.addEventListener('keydown', e => {
    if (e.key === 'Enter') doJoinByCode(joinCodeInput.value);
  });
  btnRefreshPublic?.addEventListener('click', () => net.refreshPublicRooms());
  btnHubClose?.addEventListener('click', closeHub);

  // Lobby buttons
  btnCopyCode?.addEventListener('click', async () => {
    const code = net.room?.code || '';
    if (!code) return;
    try { await navigator.clipboard.writeText(code); } catch { /* ignore */ }
    btnCopyCode.textContent = 'Copied!';
    setTimeout(() => { btnCopyCode.textContent = 'Copy Code'; }, 1400);
  });

  btnCopyLink?.addEventListener('click', async () => {
    const code = net.room?.code || '';
    if (!code) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    try { await navigator.clipboard.writeText(url); } catch { /* ignore */ }
    btnCopyLink.textContent = 'Link Copied!';
    setTimeout(() => { btnCopyLink.textContent = 'Copy Invite Link'; }, 1600);
  });

  modeSelect?.addEventListener('change', () => {
    if (createLapsRow) createLapsRow.classList.toggle('hidden', modeSelect.value === 'freedrive');
  });

  lobbyMapSel?.addEventListener('change', () => {
    net.updateHostSettings({ mapId: lobbyMapSel.value });
  });
  lobbyModeSel?.addEventListener('change', () => {
    net.updateHostSettings({ mode: lobbyModeSel.value });
  });
  lobbyLapsSel?.addEventListener('change', () => {
    net.updateHostSettings({ laps: parseInt(lobbyLapsSel.value, 10) });
  });
  lobbyWeatherSel?.addEventListener('change', () => {
    net.updateHostSettings({ weatherIdx: parseInt(lobbyWeatherSel.value, 10) });
  });
  lobbyVisToggle?.addEventListener('click', () => {
    if (net.room && net.isHost) {
      net.updateHostSettings({ isPublic: !net.room.isPublic });
    }
  });
  btnLobbyStart?.addEventListener('click', () => {
    net.hostStartMatch();
  });
  btnLobbyLeave?.addEventListener('click', () => {
    net.leaveRoom(true);
    lobbyOverlay?.classList.add('hidden');
    if (typeof onLeaveLobby === 'function') onLeaveLobby();
  });

  return {
    openHub,
    closeHub,
    hideAll,
    setStatus,
    setError,
    renderPublicRooms,
    renderLobby,
    doJoinByCode,
    isOpen: () =>
      (hubOverlay && !hubOverlay.classList.contains('hidden')) ||
      (lobbyOverlay && !lobbyOverlay.classList.contains('hidden')),
  };
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
