// Persistent Player Settings for Crayon Rally (saved cleanly in localStorage)
const STORAGE_KEY = 'crayon_rally_settings_v3';

export const DEFAULT_SETTINGS = {
  steerSensitivity: 1.0,    // 0.45 .. 1.80
  gamepadDeadzone: 0.14,    // 0.04 .. 0.30
  mobileControlMode: null,  // null (ask on mobile) | 'gyro' | 'buttons'
  gyroSensitivity: 1.0,     // 0.50 .. 1.80
  driftStyle: 'standard',   // 'smooth' | 'standard' | 'snappy'
  cameraShake: true,
  paperQuality: 'crisp',    // 'fast' (0.72) | 'crisp' (1.0) | 'ultra' (1.25)
  outlineWeight: 1.0,       // 0.65 .. 1.45
  baseFov: 42,              // 36 .. 50
  rivalMarkers: true,
  ghostEnabled: false,
  masterVolume: 0.8,        // 0.0 .. 1.0
  musicEnabled: true,
  musicVolume: 0.55,        // 0.0 .. 1.0
  engineSound: true,
  weatherAudio: true,
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export function qualityToScale(q) {
  return q === 'fast' ? 0.72 : q === 'ultra' ? 1.25 : 1.0;
}
