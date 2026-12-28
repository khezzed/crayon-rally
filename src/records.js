// Persistent Personal Best Lap/Race Times, Medals, Wreck Score & Graphite Ghost Lap Recorder
import { clamp, lerp, wrapAngle } from './math.js';

const RECORDS_KEY = 'crayon_rally_records_v1';
const GHOST_KEY = 'crayon_rally_ghost_v1';

// Medal thresholds for 3-Lap Race on 4x-length Grand Circuits (~90s/lap -> ~4:30-6:00 total)
export const MEDAL_THRESHOLDS = {
  gold: 295,    // <= 4:55.00
  silver: 345,  // <= 5:45.00
  bronze: 410,  // <= 6:50.00
};

export function getMedalForRaceTime(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return null;
  if (sec <= MEDAL_THRESHOLDS.gold) return { tier: 'gold', label: 'GOLD MEDAL', color: '#f0b832' };
  if (sec <= MEDAL_THRESHOLDS.silver) return { tier: 'silver', label: 'SILVER MEDAL', color: '#a8b4c4' };
  if (sec <= MEDAL_THRESHOLDS.bronze) return { tier: 'bronze', label: 'BRONZE MEDAL', color: '#cf7d4a' };
  return { tier: 'finisher', label: 'FINISHER', color: '#4db3a3' };
}

export function loadRecords() {
  const defaults = {
    bestLap: null,
    bestRace: null,
    bestMedal: null,
    bestWreckScore: 0,
    bestCombo: 0,
  };
  try {
    const raw = localStorage.getItem(RECORDS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveRecords(rec) {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage issues
  }
}

export function loadGhostLap() {
  try {
    const raw = localStorage.getItem(GHOST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.frames) || parsed.frames.length < 10) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveGhostLap(carStyle, lapTime, frames) {
  try {
    // Round floats to keep localStorage compact (~15KB per lap)
    const packed = frames.map(f => [
      Math.round(f.t * 100) / 100,
      Math.round(f.x * 100) / 100,
      Math.round(f.y * 100) / 100,
      Math.round(f.z * 100) / 100,
      Math.round(f.yaw * 1000) / 1000,
      Math.round(f.pitch * 1000) / 1000,
      Math.round(f.roll * 1000) / 1000,
    ]);
    localStorage.setItem(GHOST_KEY, JSON.stringify({ carStyle, lapTime, frames: packed }));
  } catch {
    // Ignore quota issues
  }
}

// Smoothly sample a packed ghost lap recording at `lapElapsed` seconds
export function sampleGhostFrame(ghostData, lapElapsed) {
  if (!ghostData || !ghostData.frames || ghostData.frames.length < 2) return null;
  const frames = ghostData.frames;
  const dur = frames[frames.length - 1][0] || 1;
  const t = ((lapElapsed % dur) + dur) % dur;

  // Binary search for frame bracket
  let lo = 0;
  let hi = frames.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (frames[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const a = frames[lo];
  const b = frames[hi];
  const span = Math.max(0.001, b[0] - a[0]);
  const frac = clamp((t - a[0]) / span, 0, 1);

  const yawDiff = wrapAngle(b[4] - a[4]);
  return {
    x: lerp(a[1], b[1], frac),
    y: lerp(a[2], b[2], frac),
    z: lerp(a[3], b[3], frac),
    yaw: wrapAngle(a[4] + yawDiff * frac),
    pitch: lerp(a[5], b[5], frac),
    roll: lerp(a[6], b[6], frac),
  };
}
