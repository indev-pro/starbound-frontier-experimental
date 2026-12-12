const GAME_SETTINGS_KEY = 'starbound_game_settings_v1';

export interface GameSettings {
  autoOpenSpaceport: boolean;
  showToasts: boolean;
}

const DEFAULT_GAME_SETTINGS: GameSettings = {
  autoOpenSpaceport: true,
  showToasts: true,
};

function loadGameSettings(): GameSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_GAME_SETTINGS };
  try {
    const raw = window.localStorage.getItem(GAME_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      autoOpenSpaceport:
        typeof parsed.autoOpenSpaceport === 'boolean'
          ? parsed.autoOpenSpaceport
          : DEFAULT_GAME_SETTINGS.autoOpenSpaceport,
      showToasts:
        typeof parsed.showToasts === 'boolean'
          ? parsed.showToasts
          : DEFAULT_GAME_SETTINGS.showToasts,
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

let cachedSettings: GameSettings = loadGameSettings();
const listeners = new Set<() => void>();

function saveAndEmit() {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GAME_SETTINGS_KEY, JSON.stringify(cachedSettings));
    } catch {
      // Ignore storage errors
    }
  }
  listeners.forEach((fn) => fn());
}

export function getGameSettings(): GameSettings {
  return { ...cachedSettings };
}

export function updateGameSettings(patch: Partial<GameSettings>): GameSettings {
  cachedSettings = { ...cachedSettings, ...patch };
  saveAndEmit();
  return { ...cachedSettings };
}

export function resetGameSettings(): GameSettings {
  cachedSettings = { ...DEFAULT_GAME_SETTINGS };
  saveAndEmit();
  return { ...cachedSettings };
}

export function subscribeGameSettings(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
