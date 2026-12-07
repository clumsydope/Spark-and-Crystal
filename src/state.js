const SAVE_KEY = 'ember_alloy_save_v1';
const THEME_KEY = 'ember_alloy_theme';

export const RARE_RESOURCE_META = {
  materials: { label: 'Materials', short: 'Materials' },
  slagShard: { label: 'Slag Shard', short: 'Slag' },
  emberCore: { label: 'Ember Core', short: 'Ember' },
  voidAlloy: { label: 'Void Alloy', short: 'Void' },
  aetherCrystal: { label: 'Aether Crystal', short: 'Aether' }
};

export function createInitialState() {
  return {
    startedAt: Date.now(),
    playtimeMs: 0,
    theme: 'dark',
    activeBottomTab: 'craft-view',
    activeCraftTab: 'machine-tab',
    activeAdventureTab: 'adventure-stats-tab',

    // Normal Resources
    heat: 0,
    maxHeat: 10,
    heatSpeedLv: 1,
    heatCapacityLv: 1,
    heatTime: 5000,
    heatSpeedCost: 1,
    heatCapacityCost: 10,
    heatEfficiency: 0.6,
    heatEfficiencyLv: 1,
    heatEfficiencyCost: 10,

    tank: 0,
    maxTank: 10,
    tankSpeedLv: 1,
    tankCapacityLv: 1,
    tankTime: 10000,
    tankSpeedCost: 5,
    tankEfficiency: 0.6,
    tankEfficiencyLv: 1,
    tankEfficiencyCost: 10,
    tankProgress: 0,
    tankAutoActive: false,

    station: 0,
    maxStation: 5,
    stationSpeedLv: 1,
    stationTime: 20000,
    stationSpeedCost: 5,
    stationEfficiency: 0.6,
    stationEfficiencyLv: 1,
    stationEfficiencyCost: 10,
    stationProgress: 0,
    stationAutoActive: false,

    fluid: 0,
    maxFluid: 25,
    fluidSpeedLv: 1,
    fluidTime: 30000,

    energy: 0,
    maxEnergy: 20,
    energySpeedLv: 1,
    energyTime: 60000,
    energySpeedCost: 1000,
    energyProgress: 0,
    energyAutoActive: false,

    elixir: 0,
    maxElixir: 20,
    elixirSpeedLv: 1,
    elixirTime: 60000,
    elixirSpeedCost: 1000,
    elixirProgress: 0,
    elixirAutoActive: false,

    // Rare Resources (Battle only)
    rare: {
      materials: 0,
      slagShard: 0,
      emberCore: 0,
      voidAlloy: 0,
      aetherCrystal: 0
    },
    discoveredRare: {
      materials: false,
      slagShard: false,
      emberCore: false,
      voidAlloy: false,
      aetherCrystal: false
    },

    // Rare Structure Upgrade Levels (cannot be bought with normal resources)
    rareUpgrades: {
      heatOverclockLv: 0,
      tankCompressionLv: 0,
      stationCapacityLv: 0,
      reactorOverdriveLv: 0,
      fluidSpeedLv: 0,
      fluidCapacityLv: 0,
      workerCapacityLv: 0,
      workerMaterialCapLv: 0,
      workerDrillLv: 0
    },

    // Workforce
    totalWorkers: 0,
    idleWorkers: 0,
    workerCapacity: 10,
    workerTrainTime: 25000,
    workers: {
      heat: 0,
      tank: 0,
      station: 0,
      fluid: 0,
      energy: 0,
      elixir: 0
    },
    lines: {
      heat: 5,
      tank: 5,
      station: 5,
      fluid: 5,
      energy: 1,
      elixir: 1
    },
    lineLv: {
      heat: 1,
      tank: 1,
      station: 1,
      fluid: 1,
      energy: 1,
      elixir: 1
    },
    automation: {
      heat: false,
      tank: false,
      station: false,
      fluid: false,
      energy: false,
      elixir: false
    },

    // Armory Equipment
    ownedGear: [],
    equippedWeapon: null,
    equippedArmor: null,
    equippedUtility: null,

    // Progression Unlocks
    unlocks: {
      introDialogShown: false,
      firstHeatDialogShown: false,
      heatDetails: false,
      research: false,
      tank: false,
      armory: false,
      energy: false,
      elixir: false,
      adventure: false,
      equipsTab: false,
      station: false,
      fluid: false,
      firstWorker: false
    },

    // Battle Progression
    selectedZoneId: 'ash-corridors',
    clearedZones: {
      'ash-corridors': 0,
      'hidden-lab': 0,
      'cooling-shafts': 0,
      'shattered-reactor': 0,
      'deep-vault': 0
    },
    zoneNormalEncounters: {
      'hidden-lab': 0
    },

    // Story Chronicle
    chronicleEntries: [],
    chronicleUnread: 0
  };
}

export let gameState = loadState();

function computeFibHeatCost(level) {
  if (level <= 1) return 1000;
  let fibA = 1;
  let fibB = 2;
  for (let i = 2; i < level; i += 1) {
    const next = fibA + fibB;
    fibA = fibB;
    fibB = next;
  }
  return fibB * 1000;
}

function readStoredTheme() {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export function loadState() {
  const storedTheme = readStoredTheme();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      const fresh = createInitialState();
      if (storedTheme) fresh.theme = storedTheme;
      return fresh;
    }
    const parsed = JSON.parse(raw);
    const fresh = createInitialState();
    const migratedBottomTab =
      parsed.activeBottomTab === 'battle-view' ? 'adventure-view' : parsed.activeBottomTab;
    const migratedUnlocks = { ...fresh.unlocks, ...(parsed.unlocks || {}) };
    if (
      parsed.unlocks &&
      parsed.unlocks.equipsTab === undefined &&
      ((Array.isArray(parsed.ownedGear) && parsed.ownedGear.length > 0) ||
        parsed.equippedWeapon ||
        parsed.equippedArmor)
    ) {
      migratedUnlocks.equipsTab = true;
    }
    if (
      parsed.unlocks &&
      parsed.unlocks.research === undefined &&
      (parsed.heat >= 1 || parsed.unlocks.heatDetails || parsed.unlocks.tank)
    ) {
      migratedUnlocks.research = true;
    }

    const mergedWorkers = { ...fresh.workers, ...(parsed.workers || {}) };
    let migratedIdleWorkers = parsed.idleWorkers ?? fresh.idleWorkers;
    if (mergedWorkers.energy > 1) {
      migratedIdleWorkers += mergedWorkers.energy - 1;
      mergedWorkers.energy = 1;
    }
    if (mergedWorkers.elixir > 1) {
      migratedIdleWorkers += mergedWorkers.elixir - 1;
      mergedWorkers.elixir = 1;
    }

    const energyLv = Math.max(1, parsed.energySpeedLv ?? fresh.energySpeedLv);
    const migratedEnergyTime = Math.max(1000, 60000 - (energyLv - 1) * 250);
    const migratedEnergyCost = computeFibHeatCost(energyLv);

    const elixirLv = Math.max(1, parsed.elixirSpeedLv ?? fresh.elixirSpeedLv);
    const migratedElixirTime = Math.max(1000, 60000 - (elixirLv - 1) * 250);
    const migratedElixirCost = computeFibHeatCost(elixirLv);

    const inferredHeatCapLv =
      typeof parsed.heatCapacityLv === 'number' && parsed.heatCapacityLv >= 1
        ? parsed.heatCapacityLv
        : (parsed.maxHeat || 10) > 10
          ? 1 + Math.max(0, Math.round(Math.log((parsed.maxHeat || 10) / 10) / Math.log(1.35)))
          : 1;

    const tankCompLv = parsed.rareUpgrades?.tankCompressionLv || 0;
    const baseMaxTank = (parsed.maxTank || 10) / Math.pow(1.4, tankCompLv);
    const inferredTankCapLv =
      typeof parsed.tankCapacityLv === 'number' && parsed.tankCapacityLv >= 1
        ? parsed.tankCapacityLv
        : baseMaxTank > 10.5
          ? 1 + Math.max(0, Math.round(Math.log(baseMaxTank / 10) / Math.log(1.85)))
          : 1;

    return {
      ...fresh,
      ...parsed,
      heatCapacityLv: inferredHeatCapLv,
      tankCapacityLv: inferredTankCapLv,
      playtimeMs:
        typeof parsed.playtimeMs === 'number' && parsed.playtimeMs >= 0
          ? parsed.playtimeMs
          : fresh.playtimeMs,
      theme: storedTheme || (parsed.theme === 'light' ? 'light' : 'dark'),
      activeBottomTab: migratedBottomTab || fresh.activeBottomTab,
      idleWorkers: migratedIdleWorkers,
      energySpeedLv: energyLv,
      energyTime: migratedEnergyTime,
      energySpeedCost: migratedEnergyCost,
      elixirSpeedLv: elixirLv,
      elixirTime: migratedElixirTime,
      elixirSpeedCost: migratedElixirCost,
      rare: { ...fresh.rare, ...(parsed.rare || {}) },
      discoveredRare: { ...fresh.discoveredRare, ...(parsed.discoveredRare || {}) },
      rareUpgrades: { ...fresh.rareUpgrades, ...(parsed.rareUpgrades || {}) },
      workers: mergedWorkers,
      lines: { ...fresh.lines, ...(parsed.lines || {}), energy: 1, elixir: 1 },
      lineLv: { ...fresh.lineLv, ...(parsed.lineLv || {}), energy: 1, elixir: 1 },
      automation: { ...fresh.automation, ...(parsed.automation || {}) },
      unlocks: migratedUnlocks,
      clearedZones: { ...fresh.clearedZones, ...(parsed.clearedZones || {}) },
      zoneNormalEncounters: { ...fresh.zoneNormalEncounters, ...(parsed.zoneNormalEncounters || {}) },
      ownedGear: Array.isArray(parsed.ownedGear) ? parsed.ownedGear : [],
      equippedUtility: parsed.equippedUtility || null,
      chronicleEntries: Array.isArray(parsed.chronicleEntries) ? parsed.chronicleEntries : []
    };
  } catch {
    const fresh = createInitialState();
    if (storedTheme) fresh.theme = storedTheme;
    return fresh;
  }
}

const SAVE_THROTTLE = 180000;

let saveTimerId = null;
let saveDirty = false;
let sessionActiveSince =
  typeof document !== 'undefined' && document.visibilityState === 'hidden' ? null : Date.now();

export function commitPlaytime() {
  if (sessionActiveSince !== null) {
    const now = Date.now();
    const delta = Math.max(0, now - sessionActiveSince);
    gameState.playtimeMs = (gameState.playtimeMs || 0) + delta;
    sessionActiveSince =
      typeof document !== 'undefined' && document.visibilityState === 'hidden' ? null : now;
  }
}

export function getPlaytimeMs() {
  const base = gameState.playtimeMs || 0;
  if (sessionActiveSince === null) return base;
  return base + Math.max(0, Date.now() - sessionActiveSince);
}

function writeSave() {
  saveTimerId = null;
  if (!saveDirty) return;
  saveDirty = false;
  commitPlaytime();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(gameState));
    document.dispatchEvent(new CustomEvent('gameSaved'));
  } catch {
    // Ignore storage quota errors
    saveDirty = true;
  }
}

export function saveState() {
  saveDirty = true;
  if (saveTimerId === null) {
    saveTimerId = setTimeout(writeSave, SAVE_THROTTLE);
  }
}

export function flushSave() {
  if (saveTimerId !== null) {
    clearTimeout(saveTimerId);
    saveTimerId = null;
  }
  saveDirty = true;
  writeSave();
}

export function resetState() {
  if (saveTimerId !== null) {
    clearTimeout(saveTimerId);
    saveTimerId = null;
  }
  saveDirty = false;
  const preservedTheme = readStoredTheme() || gameState.theme || 'dark';
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
  gameState = createInitialState();
  gameState.theme = preservedTheme;
  sessionActiveSince =
    typeof document !== 'undefined' && document.visibilityState === 'hidden' ? null : Date.now();
  flushSave();
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    commitPlaytime();
    flushSave();
  } else {
    sessionActiveSince = Date.now();
  }
});
window.addEventListener('pagehide', () => {
  commitPlaytime();
  flushSave();
});

export function formatAmount(value) {
  const rounded = Math.round(value * 100) / 100;
  if (Math.abs(rounded - Math.round(rounded)) < 0.001) {
    return String(Math.round(rounded));
  }
  return rounded.toFixed(2);
}

export function formatSeconds(ms) {
  return `${(ms / 1000).toFixed(2)}s`;
}

let audioCtx = null;

export function playTone(freq = 440, duration = 0.05, gainLevel = 0.025) {
  try {
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainLevel, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore audio errors
  }
}

export function emitGameEvent(name, detail = {}) {
  document.dispatchEvent(new CustomEvent(name, { detail }));
}
