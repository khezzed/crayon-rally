// Crayon Rally — Real-Time Online Multiplayer & Public/Private Room Manager
// Uses MQTT over WSS (works reliably through mobile CGNAT/firewalls with zero backend setup)
// Supports Public Rooms (live browser discovery + instant ping) & Private Rooms (6-char code + invite link).

const MQTT_ESM_URL = 'https://cdn.jsdelivr.net/npm/mqtt@5.10.1/dist/mqtt.esm.js';
const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];
const NS = 'crayon-rally/v1';
const NAME_STORAGE_KEY = 'crayonRally_playerName_v1';

const DEFAULT_NAMES = [
  'SketchRacer', 'WaxDrifter', 'PastelAce', 'InkChaser',
  'CrayonJet', 'ChalkTurbo', 'DoodleApex', 'PencilBlitz',
];

export function loadPlayerName() {
  try {
    const saved = localStorage.getItem(NAME_STORAGE_KEY);
    if (saved && saved.trim()) return saved.trim().slice(0, 16);
  } catch { /* ignore */ }
  return DEFAULT_NAMES[Math.floor(Math.random() * DEFAULT_NAMES.length)];
}

export function savePlayerName(name) {
  const clean = (name || '').trim().slice(0, 16) || 'SketchRacer';
  try {
    localStorage.setItem(NAME_STORAGE_KEY, clean);
  } catch { /* ignore */ }
  return clean;
}

function makeClientId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'cr_';
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

export function sanitizeRoomCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function createMultiplayerClient(callbacks = {}) {
  let mqttLib = null;
  let client = null;
  let connectingPromise = null;
  let connected = false;
  let brokerIdx = 0;

  const selfId = makeClientId();
  let playerName = loadPlayerName();
  let selfCarIdx = 0;

  // Public Room Discovery Map: code -> { ...meta, lastSeen }
  const publicRooms = new Map();
  let browsingPublic = false;
  let publicPruneTimer = null;

  // Active Room State
  let room = null; // { code, name, isPublic, isHost, hostId, mode, weatherIdx, maxPlayers, fillAI, status, roster: [] }
  let hostHeartbeatTimer = null;
  let peerStateTimer = null;
  let pendingJoinResolve = null;
  let pendingJoinTimeout = null;
  const peerLastSeen = new Map(); // peerId -> timestamp

  function emit(name, payload) {
    if (typeof callbacks[name] === 'function') callbacks[name](payload);
  }

  function safeParse(buf) {
    try {
      const str = typeof buf === 'string' ? buf : new TextDecoder().decode(buf);
      if (!str) return null;
      return JSON.parse(str);
    } catch {
      return null;
    }
  }

  function publishJson(topic, obj, opts = { qos: 0 }) {
    if (!client || !connected) return;
    try {
      client.publish(topic, JSON.stringify(obj), opts);
    } catch { /* ignore */ }
  }

  function getPublicList() {
    const now = Date.now();
    const list = [];
    for (const [code, info] of publicRooms.entries()) {
      if (now - info.lastSeen > 8500) {
        publicRooms.delete(code);
      } else {
        list.push(info);
      }
    }
    list.sort((a, b) => (b.players || 1) - (a.players || 1) || (b.createdAt || 0) - (a.createdAt || 0));
    return list;
  }

  function publishPublicAd(closed = false) {
    if (!room || !room.isHost || !room.isPublic || !connected) return;
    const topic = `${NS}/public/${room.code}`;
    if (closed) {
      publishJson(topic, { code: room.code, closed: true });
      return;
    }
    publishJson(topic, {
      code: room.code,
      name: room.name,
      hostId: selfId,
      hostName: playerName,
      mode: room.mode,
      laps: room.laps,
      mapId: room.mapId,
      weatherIdx: room.weatherIdx,
      players: room.roster.length,
      maxPlayers: room.maxPlayers,
      fillAI: room.fillAI,
      status: room.status,
      createdAt: room.createdAt || Date.now(),
    });
  }

  function publishRoomMeta() {
    if (!room || !room.isHost) return;
    if (connected) {
      publishJson(`${NS}/room/${room.code}/meta`, {
        code: room.code,
        name: room.name,
        isPublic: room.isPublic,
        hostId: selfId,
        hostName: playerName,
        mode: room.mode,
        laps: room.laps,
        mapId: room.mapId,
        weatherIdx: room.weatherIdx,
        maxPlayers: room.maxPlayers,
        fillAI: room.fillAI,
        status: room.status,
        roster: room.roster,
      });
      if (room.isPublic) publishPublicAd(false);
    }
    emit('onRoomUpdate', { ...room, roster: [...room.roster] });
  }

  function handleMessage(topic, payloadBuf) {
    // 1. Public rooms directory updates
    if (topic.startsWith(`${NS}/public/`)) {
      const data = safeParse(payloadBuf);
      if (!data || !data.code) return;
      if (data.closed) {
        publicRooms.delete(data.code);
      } else {
        publicRooms.set(data.code, { ...data, lastSeen: Date.now() });
      }
      if (browsingPublic) emit('onPublicRooms', getPublicList());
      return;
    }

    // 2. Public directory ping -> if we host a public room, advertise immediately!
    if (topic === `${NS}/public-ping`) {
      if (room && room.isHost && room.isPublic) {
        publishPublicAd(false);
      }
      return;
    }

    if (!room) return;
    const prefix = `${NS}/room/${room.code}/`;
    if (!topic.startsWith(prefix)) return;
    const sub = topic.slice(prefix.length);
    const data = safeParse(payloadBuf);
    if (!data) return;

    // 3. Room metadata from host
    if (sub === 'meta') {
      if (!room.isHost) {
        room.name = data.name || room.name;
        room.isPublic = Boolean(data.isPublic);
        room.hostId = data.hostId;
        room.hostName = data.hostName;
        room.mode = data.mode || 'race';
        room.laps = Math.max(1, Math.min(6, Number(data.laps) || 3));
        room.mapId = data.mapId || 'bellview';
        room.weatherIdx = typeof data.weatherIdx === 'number' ? data.weatherIdx : 0;
        room.maxPlayers = data.maxPlayers || 6;
        room.fillAI = data.fillAI !== false;
        room.status = data.status || 'lobby';
        room.roster = Array.isArray(data.roster) ? data.roster : [];

        if (pendingJoinResolve) {
          clearTimeout(pendingJoinTimeout);
          const res = pendingJoinResolve;
          pendingJoinResolve = null;
          res({ ok: true, room: { ...room, roster: [...room.roster] } });
        }
        emit('onRoomUpdate', { ...room, roster: [...room.roster] });
      }
      return;
    }

    // 4. Client requests handled by Host
    if (sub === 'req' && room.isHost) {
      if (!data.id || data.id === selfId) return;
      peerLastSeen.set(data.id, Date.now());

      if (data.type === 'join') {
        const existing = room.roster.find(p => p.id === data.id);
        if (existing) {
          existing.name = (data.name || existing.name).slice(0, 16);
          existing.carIdx = typeof data.carIdx === 'number' ? data.carIdx : existing.carIdx;
        } else if (room.roster.length < room.maxPlayers) {
          room.roster.push({
            id: data.id,
            name: (data.name || 'Racer').slice(0, 16),
            carIdx: typeof data.carIdx === 'number' ? data.carIdx : 0,
            isHost: false,
            ready: true,
          });
        } else {
          publishJson(`${NS}/room/${room.code}/reject`, { targetId: data.id, reason: 'Room is full.' });
          return;
        }
        publishRoomMeta();
      } else if (data.type === 'update') {
        const p = room.roster.find(r => r.id === data.id);
        if (p) {
          if (typeof data.carIdx === 'number') p.carIdx = data.carIdx;
          if (typeof data.name === 'string') p.name = data.name.slice(0, 16);
          if (typeof data.ready === 'boolean') p.ready = data.ready;
          publishRoomMeta();
        }
      } else if (data.type === 'leave') {
        const before = room.roster.length;
        room.roster = room.roster.filter(r => r.id !== data.id);
        peerLastSeen.delete(data.id);
        if (room.roster.length !== before) {
          publishRoomMeta();
          emit('onPeerLeft', data.id);
        }
      } else if (data.type === 'ping') {
        // Keep-alive from client
        peerLastSeen.set(data.id, Date.now());
      }
      return;
    }

    // 5. Reject notice (e.g. room full)
    if (sub === 'reject' && data.targetId === selfId) {
      if (pendingJoinResolve) {
        clearTimeout(pendingJoinTimeout);
        const res = pendingJoinResolve;
        pendingJoinResolve = null;
        leaveRoom();
        res({ ok: false, reason: data.reason || 'Could not join room.' });
      }
      return;
    }

    // 6. Synchronized Race Start from Host
    if (sub === 'start') {
      room.status = 'racing';
      room.mode = data.mode || room.mode;
      room.laps = Math.max(1, Math.min(6, Number(data.laps) || room.laps || 3));
      room.mapId = data.mapId || room.mapId || 'bellview';
      room.weatherIdx = typeof data.weatherIdx === 'number' ? data.weatherIdx : room.weatherIdx;
      room.fillAI = data.fillAI !== false;
      if (Array.isArray(data.roster)) room.roster = data.roster;
      emit('onStartMatch', data);
      return;
    }

    // 7. Return to Lobby from Host
    if (sub === 'return-lobby') {
      room.status = 'lobby';
      emit('onReturnLobby', { ...room, roster: [...room.roster] });
      return;
    }

    // 8. Host Closed Room
    if (sub === 'closed') {
      if (!room.isHost) {
        const closedName = room.name;
        leaveRoom(false);
        emit('onRoomClosed', `Host closed "${closedName}".`);
      }
      return;
    }

    // 9. Real-time peer kinematic state (20 Hz)
    if (sub.startsWith('state/')) {
      const peerId = sub.slice(6);
      if (peerId === selfId) return;
      peerLastSeen.set(peerId, Date.now());
      emit('onPeerState', { id: peerId, ...data });
      return;
    }

    // 10. Real-time weapon / combat FX
    if (sub.startsWith('fx/')) {
      const peerId = sub.slice(3);
      if (peerId === selfId) return;
      emit('onPeerFx', { id: peerId, ...data });
    }
  }

  async function ensureConnected() {
    if (connected && client) return { ok: true };
    if (connectingPromise) return connectingPromise;

    connectingPromise = (async () => {
      emit('onStatus', 'Connecting to online lobby...');
      try {
        if (!mqttLib) {
          const mod = await import(MQTT_ESM_URL);
          mqttLib = mod.default || mod;
        }
      } catch (err) {
        connectingPromise = null;
        return { ok: false, reason: 'Could not load multiplayer module. Check your internet connection.' };
      }

      for (let attempt = 0; attempt < BROKERS.length; attempt++) {
        const url = BROKERS[(brokerIdx + attempt) % BROKERS.length];
        const ok = await new Promise(resolve => {
          let settled = false;
          const done = val => {
            if (settled) return;
            settled = true;
            resolve(val);
          };

          const c = mqttLib.connect(url, {
            clientId: `${selfId}_${Math.floor(Math.random() * 999)}`,
            clean: true,
            connectTimeout: 4500,
            reconnectPeriod: 2500,
            keepalive: 25,
          });

          const timer = setTimeout(() => {
            if (!settled) {
              try { c.end(true); } catch { /* ignore */ }
              done(false);
            }
          }, 4800);

          c.on('connect', () => {
            clearTimeout(timer);
            client = c;
            connected = true;
            brokerIdx = (brokerIdx + attempt) % BROKERS.length;
            emit('onStatus', 'Online');
            done(true);
          });

          c.on('message', (topic, buf) => handleMessage(topic, buf));
          c.on('error', () => {
            if (!settled) {
              clearTimeout(timer);
              try { c.end(true); } catch { /* ignore */ }
              done(false);
            }
          });
          c.on('close', () => {
            if (client === c) {
              connected = false;
              emit('onStatus', 'Reconnecting...');
            }
          });
        });

        if (ok) {
          connectingPromise = null;
          return { ok: true };
        }
      }

      connectingPromise = null;
      emit('onStatus', 'Offline');
      return { ok: false, reason: 'Could not reach multiplayer relay. Please try again in a moment.' };
    })();

    return connectingPromise;
  }

  async function startBrowsingPublic() {
    const conn = await ensureConnected();
    if (!conn.ok) return conn;
    browsingPublic = true;
    client.subscribe(`${NS}/public/+`);
    publishJson(`${NS}/public-ping`, { from: selfId, t: Date.now() });
    if (!publicPruneTimer) {
      publicPruneTimer = setInterval(() => {
        if (browsingPublic) emit('onPublicRooms', getPublicList());
      }, 2200);
    }
    emit('onPublicRooms', getPublicList());
    return { ok: true };
  }

  function refreshPublicRooms() {
    if (!connected || !client) return;
    publishJson(`${NS}/public-ping`, { from: selfId, t: Date.now() });
    emit('onPublicRooms', getPublicList());
  }

  function stopBrowsingPublic() {
    browsingPublic = false;
    if (client && connected) {
      try { client.unsubscribe(`${NS}/public/+`); } catch { /* ignore */ }
    }
    if (publicPruneTimer) {
      clearInterval(publicPruneTimer);
      publicPruneTimer = null;
    }
  }

  async function createRoom({ name, isPublic = true, mode = 'race', laps = 3, mapId = 'bellview', weatherIdx = 0, maxPlayers = 6, fillAI = true, carIdx = 0 }) {
    const conn = await ensureConnected();
    if (!conn.ok) return conn;
    leaveRoom(false);

    selfCarIdx = carIdx;
    const code = generateRoomCode();
    room = {
      code,
      name: (name || `${playerName}'s Room`).trim().slice(0, 26) || 'Bellview Room',
      isPublic: Boolean(isPublic),
      isHost: true,
      hostId: selfId,
      hostName: playerName,
      mode: mode === 'freedrive' ? 'freedrive' : 'race',
      laps: Math.max(1, Math.min(6, Number(laps) || 3)),
      mapId: (mapId === 'canyon' || mapId === 'frostpine') ? mapId : 'bellview',
      weatherIdx: Number(weatherIdx) || 0,
      maxPlayers: Math.max(2, Math.min(6, Number(maxPlayers) || 6)),
      fillAI: Boolean(fillAI),
      status: 'lobby',
      createdAt: Date.now(),
      roster: [{
        id: selfId,
        name: playerName,
        carIdx: selfCarIdx,
        isHost: true,
        ready: true,
      }],
    };

    client.subscribe(`${NS}/room/${code}/#`);
    if (room.isPublic) {
      client.subscribe(`${NS}/public-ping`);
    }

    publishRoomMeta();

    // Host heartbeat: keep public ad fresh & prune timed-out peers (>12s silent)
    hostHeartbeatTimer = setInterval(() => {
      if (!room || !room.isHost || !connected) return;
      const now = Date.now();
      let changed = false;
      room.roster = room.roster.filter(p => {
        if (p.id === selfId) return true;
        const last = peerLastSeen.get(p.id) || now;
        if (now - last > 14000) {
          peerLastSeen.delete(p.id);
          emit('onPeerLeft', p.id);
          changed = true;
          return false;
        }
        return true;
      });
      if (changed) publishRoomMeta();
      else if (room.isPublic) publishPublicAd(false);
    }, 2400);

    return { ok: true, room: { ...room, roster: [...room.roster] } };
  }

  async function joinRoom(rawCode, carIdx = 0) {
    const code = sanitizeRoomCode(rawCode);
    if (code.length < 4) {
      return { ok: false, reason: 'Enter a valid 6-character room code.' };
    }
    const conn = await ensureConnected();
    if (!conn.ok) return conn;
    leaveRoom(false);

    selfCarIdx = carIdx;
    room = {
      code,
      name: `Room ${code}`,
      isPublic: false,
      isHost: false,
      hostId: null,
      hostName: '',
      mode: 'race',
      laps: 3,
      mapId: 'bellview',
      weatherIdx: 0,
      maxPlayers: 6,
      fillAI: true,
      status: 'lobby',
      roster: [],
    };

    client.subscribe(`${NS}/room/${code}/#`);

    // Client keep-alive ping every 3.5s
    hostHeartbeatTimer = setInterval(() => {
      if (room && !room.isHost && connected) {
        publishJson(`${NS}/room/${room.code}/req`, { type: 'ping', id: selfId });
      }
    }, 3500);

    const result = await new Promise(resolve => {
      pendingJoinResolve = resolve;
      pendingJoinTimeout = setTimeout(() => {
        if (pendingJoinResolve) {
          pendingJoinResolve = null;
          leaveRoom(false);
          resolve({ ok: false, reason: `Room "${code}" not found or host is offline.` });
        }
      }, 4200);

      // Send join request right away (and retry once at 1.2s in case of brief subscribe race)
      const sendReq = () => {
        if (room && room.code === code) {
          publishJson(`${NS}/room/${code}/req`, {
            type: 'join',
            id: selfId,
            name: playerName,
            carIdx: selfCarIdx,
          });
        }
      };
      sendReq();
      setTimeout(() => {
        if (pendingJoinResolve) sendReq();
      }, 1200);
    });

    return result;
  }

  function updateSelfCar(carIdx) {
    selfCarIdx = carIdx;
    if (!room) return;
    if (room.isHost) {
      const me = room.roster.find(p => p.id === selfId);
      if (me) me.carIdx = carIdx;
      publishRoomMeta();
    } else {
      publishJson(`${NS}/room/${room.code}/req`, { type: 'update', id: selfId, carIdx });
    }
  }

  function updateHostSettings({ mode, laps, mapId, weatherIdx, fillAI, isPublic }) {
    if (!room || !room.isHost) return;
    const wasPublic = room.isPublic;
    if (mode) room.mode = mode === 'freedrive' ? 'freedrive' : 'race';
    if (typeof laps === 'number') room.laps = Math.max(1, Math.min(6, Math.round(laps)));
    if (typeof mapId === 'string') room.mapId = (mapId === 'canyon' || mapId === 'frostpine') ? mapId : 'bellview';
    if (typeof weatherIdx === 'number') room.weatherIdx = weatherIdx;
    if (typeof fillAI === 'boolean') room.fillAI = fillAI;
    if (typeof isPublic === 'boolean') {
      room.isPublic = isPublic;
      if (wasPublic && !isPublic) {
        publishJson(`${NS}/public/${room.code}`, { code: room.code, closed: true });
        try { client?.unsubscribe(`${NS}/public-ping`); } catch { /* ignore */ }
      } else if (!wasPublic && isPublic) {
        client?.subscribe(`${NS}/public-ping`);
      }
    }
    publishRoomMeta();
  }

  function hostStartMatch() {
    if (!room || !room.isHost || !connected) return;
    room.status = 'racing';
    const payload = {
      code: room.code,
      mode: room.mode,
      laps: room.laps,
      mapId: room.mapId,
      weatherIdx: room.weatherIdx,
      fillAI: room.fillAI,
      roster: room.roster.map((p, idx) => ({ ...p, slot: idx })),
      startAt: Date.now() + 250,
    };
    publishRoomMeta();
    publishJson(`${NS}/room/${room.code}/start`, payload);
  }

  function hostReturnToLobby() {
    if (!room || !room.isHost || !connected) return;
    room.status = 'lobby';
    publishRoomMeta();
    publishJson(`${NS}/room/${room.code}/return-lobby`, { t: Date.now() });
  }

  function sendPlayerState(state) {
    if (!room || !connected) return;
    publishJson(`${NS}/room/${room.code}/state/${selfId}`, state);
  }

  function sendCombatFx(fx) {
    if (!room || !connected) return;
    publishJson(`${NS}/room/${room.code}/fx/${selfId}`, fx);
  }

  function leaveRoom(notify = true) {
    if (pendingJoinTimeout) {
      clearTimeout(pendingJoinTimeout);
      pendingJoinTimeout = null;
    }
    pendingJoinResolve = null;

    if (hostHeartbeatTimer) {
      clearInterval(hostHeartbeatTimer);
      hostHeartbeatTimer = null;
    }
    if (peerStateTimer) {
      clearInterval(peerStateTimer);
      peerStateTimer = null;
    }

    if (room && client && connected) {
      const code = room.code;
      if (notify) {
        if (room.isHost) {
          if (room.isPublic) publishPublicAd(true);
          publishJson(`${NS}/room/${code}/closed`, { by: selfId });
        } else {
          publishJson(`${NS}/room/${code}/req`, { type: 'leave', id: selfId });
        }
      }
      try {
        client.unsubscribe(`${NS}/room/${code}/#`);
        client.unsubscribe(`${NS}/public-ping`);
      } catch { /* ignore */ }
    }

    room = null;
    peerLastSeen.clear();
  }

  window.addEventListener('beforeunload', () => {
    if (room) leaveRoom(true);
  });

  return {
    get selfId() { return selfId; },
    get playerName() { return playerName; },
    setPlayerName(name) {
      playerName = savePlayerName(name);
      if (room && room.isHost) {
        const me = room.roster.find(p => p.id === selfId);
        if (me) me.name = playerName;
        room.hostName = playerName;
        publishRoomMeta();
      } else if (room) {
        publishJson(`${NS}/room/${room.code}/req`, { type: 'update', id: selfId, name: playerName });
      }
      return playerName;
    },
    get connected() { return connected; },
    get room() { return room; },
    get inRoom() { return Boolean(room); },
    get isHost() { return Boolean(room && room.isHost); },
    ensureConnected,
    startBrowsingPublic,
    refreshPublicRooms,
    stopBrowsingPublic,
    createRoom,
    joinRoom,
    updateSelfCar,
    updateHostSettings,
    hostStartMatch,
    hostReturnToLobby,
    sendPlayerState,
    sendCombatFx,
    leaveRoom,
  };
}
