import {
  gameState,
  saveState,
  formatAmount,
  formatSeconds,
  playTone,
  emitGameEvent,
  RARE_RESOURCE_META
} from './state.js';
import { logPreset } from './chronicle.js';

const AUTOMATION_TICK_MS = 100;
const WORKER_BASE_RATE = 0.575;

const activeJobs = {
  heat: { active: false, startedAt: 0, duration: 0 },
  tank: { active: false, startedAt: 0, duration: 0 },
  station: { active: false, startedAt: 0, duration: 0 },
  fluid: { active: false, startedAt: 0, duration: 0 },
  energy: { active: false, startedAt: 0, duration: 0 },
  elixir: { active: false, startedAt: 0, duration: 0 }
};

let automationInterval = null;
let jobRafId = null;

// DOM cache
const els = {
  armoryTopTab: document.querySelector('[data-craft-tab="armory-tab"]'),
  researchBottomTab: document.querySelector('[data-bottom-tab="research-view"]'),
  adventureBottomTab: document.querySelector('[data-bottom-tab="adventure-view"]'),
  equipsAdventureTab: document.querySelector('[data-adventure-tab="adventure-equips-tab"]'),
  rareStrip: document.getElementById('rare-resource-strip'),

  heatGroup: document.querySelector('.production-group[data-resource="heat"]'),
  heatDetails: document.querySelector('[data-resource-details="heat"]'),
  heatBtn: document.querySelector('[data-resource="heat"] [data-action="generate"]'),
  heatBar: document.querySelector('[data-resource-bar="heat"]'),
  heatCount: document.querySelector('[data-resource-count="heat"]'),
  heatLoad: document.querySelector('[data-loading-bar="heat"]'),
  heatRate: document.querySelector('[data-resource-rate="heat"]'),

  tankGroup: document.querySelector('.production-group[data-resource="tank"]'),
  tankDetails: document.querySelector('[data-resource-details="tank"]'),
  tankBtn: document.querySelector('[data-resource="tank"] [data-action="generate"]'),
  tankBar: document.querySelector('[data-resource-bar="tank"]'),
  tankCount: document.querySelector('[data-resource-count="tank"]'),
  tankLoad: document.querySelector('[data-loading-bar="tank"]'),
  tankRate: document.querySelector('[data-resource-rate="tank"]'),

  stationGroup: document.querySelector('.production-group[data-resource="station"]'),
  stationDetails: document.querySelector('[data-resource-details="station"]'),
  stationBtn: document.querySelector('[data-resource="station"] [data-action="generate"]'),
  stationBar: document.querySelector('[data-resource-bar="station"]'),
  stationCount: document.querySelector('[data-resource-count="station"]'),
  stationLoad: document.querySelector('[data-loading-bar="station"]'),
  stationRate: document.querySelector('[data-resource-rate="station"]'),

  fluidGroup: document.querySelector('.production-group[data-resource="fluid"]'),
  fluidDetails: document.querySelector('[data-resource-details="fluid"]'),
  fluidBtn: document.querySelector('[data-resource="fluid"] [data-action="generate"]'),
  fluidBar: document.querySelector('[data-resource-bar="fluid"]'),
  fluidCount: document.querySelector('[data-resource-count="fluid"]'),
  fluidLoad: document.querySelector('[data-loading-bar="fluid"]'),
  fluidRate: document.querySelector('[data-resource-rate="fluid"]'),

  energyGroup: document.querySelector('.production-group[data-resource="energy"]'),
  energyDetails: document.querySelector('[data-resource-details="energy"]'),
  energyBtn: document.querySelector('[data-resource="energy"] [data-action="generate"]'),
  energyBar: document.querySelector('[data-resource-bar="energy"]'),
  energyCount: document.querySelector('[data-resource-count="energy"]'),
  energyLoad: document.querySelector('[data-loading-bar="energy"]'),
  energyRate: document.querySelector('[data-resource-rate="energy"]'),

  elixirGroup: document.querySelector('.production-group[data-resource="elixir"]'),
  elixirDetails: document.querySelector('[data-resource-details="elixir"]'),
  elixirBtn: document.querySelector('[data-resource="elixir"] [data-action="generate"]'),
  elixirBar: document.querySelector('[data-resource-bar="elixir"]'),
  elixirCount: document.querySelector('[data-resource-count="elixir"]'),
  elixirLoad: document.querySelector('[data-loading-bar="elixir"]'),
  elixirRate: document.querySelector('[data-resource-rate="elixir"]'),

  heatSpeedBtn: document.querySelector('[data-upgrade="speed"][data-resource="heat"]'),
  heatSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="heat"]'),
  heatCapBtn: document.querySelector('[data-upgrade="capacity"][data-resource="heat"]'),
  heatCapLabel: document.querySelector('[data-upgrade-label="capacity"][data-resource="heat"]'),

  tankSpeedBtn: document.querySelector('[data-upgrade="speed"][data-resource="tank"]'),
  tankSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="tank"]'),
  tankCapBtn: document.querySelector('[data-upgrade="capacity"][data-resource="tank"]'),
  tankCapLabel: document.querySelector('[data-upgrade-label="capacity"][data-resource="tank"]'),

  stationSpeedBtn: document.querySelector('[data-upgrade="speed"][data-resource="station"]'),
  stationSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="station"]'),

  energySpeedBtn: document.querySelector('[data-upgrade="speed"][data-resource="energy"]'),
  energySpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="energy"]'),

  elixirSpeedBtn: document.querySelector('[data-upgrade="speed"][data-resource="elixir"]'),
  elixirSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="elixir"]'),

  heatEffBtn: document.querySelector('[data-efficiency-upgrade="heat"]'),
  heatEffLabel: document.querySelector('[data-efficiency-label="heat"]'),
  tankEffBtn: document.querySelector('[data-efficiency-upgrade="tank"]'),
  tankEffLabel: document.querySelector('[data-efficiency-label="tank"]'),
  stationEffBtn: document.querySelector('[data-efficiency-upgrade="station"]'),
  stationEffLabel: document.querySelector('[data-efficiency-label="station"]')
};

function getGlobalSpeedMultiplier() {
  return 1 + gameState.rareUpgrades.reactorOverdriveLv * 0.25;
}

export function getEffectiveHeatTime() {
  return Math.max(250, gameState.heatTime / getGlobalSpeedMultiplier());
}

export function getEffectiveTankTime() {
  return Math.max(400, gameState.tankTime / getGlobalSpeedMultiplier());
}

export function getEffectiveStationTime() {
  return Math.max(600, gameState.stationTime / getGlobalSpeedMultiplier());
}

export function getEffectiveFluidTime() {
  return Math.max(800, gameState.fluidTime / getGlobalSpeedMultiplier());
}

export function getEffectiveEnergyTime() {
  return Math.max(1000, gameState.energyTime / getGlobalSpeedMultiplier());
}

export function getEffectiveElixirTime() {
  return Math.max(1000, gameState.elixirTime / getGlobalSpeedMultiplier());
}

function getHeatYieldMultiplier() {
  return 1 + gameState.rareUpgrades.heatOverclockLv * 0.25;
}

function getTankCapacityUpgradeCost() {
  return Math.ceil(gameState.maxTank * 0.6);
}

function getWorkerLineCost(resource) {
  return 0.5 * Math.pow(gameState.lineLv[resource], 1.5);
}

function getWorkerRateMultiplier(count, efficiency) {
  if (count <= 0) return 0;
  if (efficiency >= 0.999) return count;
  return (1 - Math.pow(efficiency, count)) / (1 - efficiency);
}

function getRareUpgradeCost(key) {
  const r = gameState.rareUpgrades;
  switch (key) {
    case 'heat-overclock':
      return { resource: 'slagShard', amount: 3 + r.heatOverclockLv * 3 };
    case 'tank-compression':
      return { resource: 'voidAlloy', amount: 2 + r.tankCompressionLv * 2 };
    case 'station-capacity':
      return { resource: 'slagShard', amount: 4 + r.stationCapacityLv * 4 };
    case 'reactor-overdrive':
      return { resource: 'aetherCrystal', amount: 2 + r.reactorOverdriveLv * 2 };
    case 'fluid-speed':
      return { resource: 'emberCore', amount: 2 + r.fluidSpeedLv * 2 };
    case 'fluid-capacity':
      return { resource: 'emberCore', amount: 3 + r.fluidCapacityLv * 3 };
    default:
      return null;
  }
}

export function grantRareResource(type, amount) {
  if (!Object.prototype.hasOwnProperty.call(gameState.rare, type)) return;
  gameState.rare[type] += amount;
  const firstDiscovery = !gameState.discoveredRare[type];
  gameState.discoveredRare[type] = true;

  if (firstDiscovery) {
    if (type === 'materials') {
      logPreset('materialsDiscovery');
    } else {
      const label = RARE_RESOURCE_META[type].label;
      logPreset('rareDiscovery', { resource: label });
    }
  }
  saveState();
  syncMachineUI();
  emitGameEvent('rareUpdated');
}

export function checkProgressionUnlocks() {
  // First Heat created -> 30vh Dialog + unlock Heat Details & Research tab
  if (!gameState.unlocks.firstHeatDialogShown && gameState.heat >= 1) {
    gameState.unlocks.firstHeatDialogShown = true;
    gameState.unlocks.heatDetails = true;
    gameState.unlocks.research = true;
    logPreset('machineWarm');
  }

  // 10 Heat -> unlock Tank chamber
  if (!gameState.unlocks.tank && gameState.heat >= 10) {
    gameState.unlocks.tank = true;
    logPreset('tankUnlock');
  }

  // First Energy generated -> unlock Adventure tab
  if (!gameState.unlocks.adventure && gameState.energy >= 1) {
    gameState.unlocks.adventure = true;
    logPreset('adventureUnlock');
  }
}

export function addHeat(delta) {
  gameState.heat = Math.max(0, Math.min(gameState.heat + delta, gameState.maxHeat));
  checkProgressionUnlocks();
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

export function spendHeat(amount) {
  if (gameState.heat < amount) return false;
  gameState.heat = Math.max(0, gameState.heat - amount);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  return true;
}

export function addTank(delta) {
  gameState.tank = Math.max(0, Math.min(gameState.tank + delta, gameState.maxTank));
  checkProgressionUnlocks();
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

export function spendTank(amount) {
  if (gameState.tank < amount) return false;
  gameState.tank = Math.max(0, gameState.tank - amount);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  return true;
}

export function addStation(delta) {
  gameState.station = Math.max(0, Math.min(gameState.station + delta, gameState.maxStation));
  checkProgressionUnlocks();
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

export function spendStation(amount) {
  if (gameState.station < amount) return false;
  gameState.station = Math.max(0, gameState.station - amount);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  return true;
}

export function addFluid(delta) {
  gameState.fluid = Math.max(0, Math.min(gameState.fluid + delta, gameState.maxFluid));
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

export function spendFluid(amount) {
  if (gameState.fluid < amount) return false;
  gameState.fluid = Math.max(0, gameState.fluid - amount);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  return true;
}

export function addEnergy(delta) {
  gameState.energy = Math.max(0, Math.min(gameState.energy + delta, gameState.maxEnergy));
  checkProgressionUnlocks();
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

export function spendEnergy(amount) {
  if (gameState.energy < amount) return false;
  gameState.energy = Math.max(0, gameState.energy - amount);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  return true;
}

export function addElixir(delta) {
  gameState.elixir = Math.max(0, Math.min(gameState.elixir + delta, gameState.maxElixir));
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

export function spendElixir(amount) {
  if (gameState.elixir < amount) return false;
  gameState.elixir = Math.max(0, gameState.elixir - amount);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  return true;
}

function startJobLoop() {
  if (jobRafId !== null) return;
  const tick = () => {
    const now = performance.now();
    let anyActive = false;

    for (const [resource, job] of Object.entries(activeJobs)) {
      const barEl = els[`${resource}Load`];
      if (!job.active) {
        if (barEl && barEl.style.width !== '0%') {
          barEl.style.width = '0%';
        }
        continue;
      }

      anyActive = true;
      const elapsed = now - job.startedAt;
      const ratio = Math.min(1, elapsed / job.duration);
      if (barEl) {
        barEl.style.width = `${ratio * 100}%`;
      }

      if (elapsed >= job.duration) {
        job.active = false;
        if (barEl) barEl.style.width = '0%';
        completeJob(resource);
      }
    }

    if (anyActive) {
      jobRafId = requestAnimationFrame(tick);
    } else {
      jobRafId = null;
    }
  };
  jobRafId = requestAnimationFrame(tick);
}

function completeJob(resource) {
  playTone(540, 0.05, 0.02);
  if (resource === 'heat') {
    addHeat(1 * getHeatYieldMultiplier());
  } else if (resource === 'tank') {
    addTank(1);
  } else if (resource === 'station') {
    addStation(1);
  } else if (resource === 'fluid') {
    addFluid(1);
  } else if (resource === 'energy') {
    addEnergy(1);
  } else if (resource === 'elixir') {
    addElixir(1);
  }
}

export function triggerHeatGenerate() {
  if (activeJobs.heat.active || gameState.heat >= gameState.maxHeat) return;
  activeJobs.heat = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveHeatTime()
  };
  playTone(260, 0.04, 0.02);
  syncMachineUI();
  startJobLoop();
}

export function triggerTankGenerate() {
  if (
    !gameState.unlocks.tank ||
    activeJobs.tank.active ||
    gameState.heat < 10 ||
    gameState.tank >= gameState.maxTank
  ) {
    return;
  }
  spendHeat(10);
  activeJobs.tank = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveTankTime()
  };
  playTone(300, 0.04, 0.02);
  syncMachineUI();
  startJobLoop();
}

function triggerStationGenerate() {
  if (
    !gameState.unlocks.station ||
    activeJobs.station.active ||
    gameState.heat < 25 ||
    gameState.station >= gameState.maxStation
  ) {
    return;
  }
  spendHeat(25);
  activeJobs.station = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveStationTime()
  };
  playTone(340, 0.05, 0.02);
  syncMachineUI();
  startJobLoop();
}

function triggerFluidGenerate() {
  if (
    !gameState.unlocks.fluid ||
    activeJobs.fluid.active ||
    gameState.heat < 20 ||
    gameState.fluid >= gameState.maxFluid
  ) {
    return;
  }
  spendHeat(20);
  activeJobs.fluid = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveFluidTime()
  };
  playTone(390, 0.05, 0.02);
  syncMachineUI();
  startJobLoop();
}

function triggerEnergyGenerate() {
  if (
    !gameState.unlocks.energy ||
    activeJobs.energy.active ||
    gameState.heat < 10 ||
    gameState.tank < 1 ||
    gameState.energy >= gameState.maxEnergy
  ) {
    return;
  }
  gameState.heat -= 10;
  gameState.tank -= 1;
  activeJobs.energy = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveEnergyTime()
  };
  playTone(430, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  startJobLoop();
}

function triggerElixirGenerate() {
  if (
    !gameState.unlocks.elixir ||
    activeJobs.elixir.active ||
    gameState.energy < 1 ||
    gameState.heat < 5 ||
    gameState.tank < 1 ||
    gameState.elixir >= gameState.maxElixir
  ) {
    return;
  }
  gameState.energy -= 1;
  gameState.heat -= 5;
  gameState.tank -= 1;
  activeJobs.elixir = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveElixirTime()
  };
  playTone(460, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
  startJobLoop();
}

function buyHeatSpeed() {
  if (gameState.heat < gameState.heatSpeedCost) return;
  gameState.heat -= gameState.heatSpeedCost;
  gameState.heatSpeedLv += 1;
  gameState.heatSpeedCost = Math.round(Math.pow(1.12, gameState.heatSpeedLv) * 100) / 100;
  gameState.heatTime = 5000 / Math.log2(gameState.heatSpeedLv + 1);
  playTone(620, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyHeatCapacity() {
  if (gameState.tank < gameState.heatCapacityCost) return;
  gameState.tank -= gameState.heatCapacityCost;
  gameState.heatCapacityLv += 1;
  gameState.heatCapacityCost = Math.floor(gameState.heatCapacityCost * 1.325);
  gameState.maxHeat = Math.round(gameState.maxHeat * 1.35);
  checkProgressionUnlocks();
  playTone(620, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyTankSpeed() {
  if (gameState.heat < gameState.tankSpeedCost) return;
  gameState.heat -= gameState.tankSpeedCost;
  gameState.tankSpeedLv += 1;
  gameState.tankSpeedCost = Math.round(5 * Math.pow(1.3, gameState.tankSpeedLv - 1) * 100) / 100;
  gameState.tankTime = 10000 / Math.log2(gameState.tankSpeedLv + 1);
  playTone(620, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyTankCapacity() {
  const cost = getTankCapacityUpgradeCost();
  if (gameState.tank < cost) return;
  gameState.tank -= cost;
  gameState.tankCapacityLv += 1;
  gameState.maxTank = Math.round(gameState.maxTank * 1.85);
  playTone(620, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyStationSpeed() {
  if (gameState.heat < gameState.stationSpeedCost) return;
  gameState.heat -= gameState.stationSpeedCost;
  gameState.stationSpeedLv += 1;
  gameState.stationSpeedCost = Math.round(5 * Math.pow(1.3, gameState.stationSpeedLv - 1) * 100) / 100;
  gameState.stationTime = 20000 / Math.log2(gameState.stationSpeedLv + 1);
  playTone(620, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function getEnergySpeedCost(level) {
  if (level <= 1) return 1000;
  let a = 1;
  let b = 2;
  for (let i = 2; i < level; i += 1) {
    const next = a + b;
    a = b;
    b = next;
  }
  return b * 1000;
}

function buyEnergySpeed() {
  if (gameState.heat < gameState.energySpeedCost || gameState.energyTime <= 1000) return;
  gameState.heat -= gameState.energySpeedCost;
  gameState.energySpeedLv += 1;
  gameState.energySpeedCost = getEnergySpeedCost(gameState.energySpeedLv);
  gameState.energyTime = Math.max(1000, 60000 - (gameState.energySpeedLv - 1) * 250);
  playTone(640, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyElixirSpeed() {
  if (gameState.heat < gameState.elixirSpeedCost || gameState.elixirTime <= 1000) return;
  gameState.heat -= gameState.elixirSpeedCost;
  gameState.elixirSpeedLv += 1;
  gameState.elixirSpeedCost = getEnergySpeedCost(gameState.elixirSpeedLv);
  gameState.elixirTime = Math.max(1000, 60000 - (gameState.elixirSpeedLv - 1) * 250);
  playTone(640, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyWorkerLine(resource) {
  if (resource === 'energy' || resource === 'elixir') return;
  const cost = getWorkerLineCost(resource);
  if (gameState.station < cost) return;
  gameState.station -= cost;
  gameState.lines[resource] += 1;
  gameState.lineLv[resource] += 1;
  playTone(640, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyEfficiency(resource) {
  if (resource === 'heat') {
    if (gameState.fluid < gameState.heatEfficiencyCost) return;
    gameState.fluid -= gameState.heatEfficiencyCost;
    gameState.heatEfficiencyLv += 1;
    gameState.heatEfficiency = 0.6 + 1.5 * Math.log10((gameState.heatEfficiencyLv + 56) / 57);
    gameState.heatEfficiencyCost = Math.round(10 * Math.log2(gameState.heatEfficiencyLv + 1) * 100) / 100;
  } else if (resource === 'tank') {
    if (gameState.fluid < gameState.tankEfficiencyCost) return;
    gameState.fluid -= gameState.tankEfficiencyCost;
    gameState.tankEfficiencyLv += 1;
    gameState.tankEfficiency = 0.6 + 1.5 * Math.log10((gameState.tankEfficiencyLv + 56) / 57);
    gameState.tankEfficiencyCost = Math.round(10 * Math.log2(gameState.tankEfficiencyLv + 1) * 100) / 100;
  } else if (resource === 'station') {
    if (gameState.fluid < gameState.stationEfficiencyCost) return;
    gameState.fluid -= gameState.stationEfficiencyCost;
    gameState.stationEfficiencyLv += 1;
    gameState.stationEfficiency = 0.6 + 1.5 * Math.log10((gameState.stationEfficiencyLv + 56) / 57);
    gameState.stationEfficiencyCost = Math.round(10 * Math.log2(gameState.stationEfficiencyLv + 1) * 100) / 100;
  }
  playTone(660, 0.06, 0.02);
  saveState();
  syncMachineUI();
  emitGameEvent('resourcesUpdated');
}

function buyRareUpgrade(key) {
  const cost = getRareUpgradeCost(key);
  if (!cost || gameState.rare[cost.resource] < cost.amount) return;

  gameState.rare[cost.resource] -= cost.amount;
  const r = gameState.rareUpgrades;

  if (key === 'heat-overclock') {
    r.heatOverclockLv += 1;
    logPreset('heatOverclock');
  } else if (key === 'tank-compression') {
    r.tankCompressionLv += 1;
    gameState.maxTank = Math.round(gameState.maxTank * 1.4);
    logPreset('tankCompression');
  } else if (key === 'station-capacity') {
    r.stationCapacityLv += 1;
    gameState.maxStation += 3;
    logPreset('stationCapacity');
  } else if (key === 'reactor-overdrive') {
    r.reactorOverdriveLv += 1;
    logPreset('reactorOverdrive');
  } else if (key === 'fluid-speed') {
    r.fluidSpeedLv += 1;
    gameState.fluidTime = 30000 / Math.log2(r.fluidSpeedLv + 2);
    logPreset('fluidSpeed');
  } else if (key === 'fluid-capacity') {
    r.fluidCapacityLv += 1;
    gameState.maxFluid += 15;
    logPreset('fluidCapacity');
  }

  playTone(720, 0.08, 0.025);
  saveState();
  syncMachineUI();
  emitGameEvent('rareUpdated');
  emitGameEvent('resourcesUpdated');
}

export function updateAutomationTimer() {
  const shouldRun =
    gameState.workers.heat > 0 ||
    gameState.workers.tank > 0 ||
    gameState.workers.station > 0 ||
    gameState.workers.fluid > 0 ||
    gameState.workers.energy > 0 ||
    gameState.workers.elixir > 0 ||
    gameState.tankAutoActive ||
    gameState.stationAutoActive ||
    gameState.energyAutoActive ||
    gameState.elixirAutoActive;

  if (automationInterval === null && shouldRun) {
    automationInterval = setInterval(runAutomationTick, AUTOMATION_TICK_MS);
  } else if (automationInterval !== null && !shouldRun) {
    clearInterval(automationInterval);
    automationInterval = null;
  }
}

function runAutomationTick() {
  let changed = false;

  // Heat automation
  if (gameState.automation.heat && gameState.workers.heat > 0 && gameState.heat < gameState.maxHeat) {
    const mult = getWorkerRateMultiplier(gameState.workers.heat, gameState.heatEfficiency);
    const perTick =
      mult *
      WORKER_BASE_RATE *
      getHeatYieldMultiplier() *
      (5000 / getEffectiveHeatTime()) *
      (AUTOMATION_TICK_MS / 500);
    gameState.heat = Math.min(gameState.heat + perTick, gameState.maxHeat);
    changed = true;
  }

  // Tank automation (geometric decay efficiency; deducts 10 Heat upfront; finishes ongoing tank if turned off)
  const canStartTankAuto =
    gameState.automation.tank &&
    gameState.workers.tank > 0 &&
    !activeJobs.tank.active &&
    gameState.tank < gameState.maxTank;

  if (gameState.tank >= gameState.maxTank) {
    if (gameState.tankAutoActive || gameState.tankProgress !== 0) {
      gameState.tankAutoActive = false;
      gameState.tankProgress = 0;
      changed = true;
      updateAutomationTimer();
    }
  } else {
    if (!gameState.tankAutoActive && canStartTankAuto && gameState.heat >= 10) {
      gameState.heat -= 10;
      gameState.tankAutoActive = true;
      gameState.tankProgress = 0;
      changed = true;
    }

    if (gameState.tankAutoActive) {
      const rate = 1000 / getEffectiveTankTime();
      const compressionBonus = 1 + gameState.rareUpgrades.tankCompressionLv * 0.2;
      const workerMult =
        gameState.workers.tank > 0
          ? getWorkerRateMultiplier(gameState.workers.tank, gameState.tankEfficiency)
          : 1;
      gameState.tankProgress += workerMult * rate * compressionBonus * (AUTOMATION_TICK_MS / 1000);

      while (gameState.tankProgress >= 1 && gameState.tankAutoActive) {
        gameState.tankProgress -= 1;
        gameState.tank = Math.min(gameState.maxTank, gameState.tank + 1);
        gameState.tankAutoActive = false;

        const canContinueAuto =
          gameState.automation.tank &&
          gameState.workers.tank > 0 &&
          !activeJobs.tank.active &&
          gameState.tank < gameState.maxTank &&
          gameState.heat >= 10;

        if (canContinueAuto) {
          gameState.heat -= 10;
          gameState.tankAutoActive = true;
        } else {
          gameState.tankProgress = 0;
          updateAutomationTimer();
        }
      }
      changed = true;
    }
  }

  // Station automation (geometric decay efficiency; deducts 25 Heat upfront; finishes ongoing station if turned off)
  const canStartStationAuto =
    gameState.unlocks.station &&
    gameState.automation.station &&
    gameState.workers.station > 0 &&
    !activeJobs.station.active &&
    gameState.station < gameState.maxStation;

  if (gameState.station >= gameState.maxStation) {
    if (gameState.stationAutoActive || gameState.stationProgress !== 0) {
      gameState.stationAutoActive = false;
      gameState.stationProgress = 0;
      changed = true;
      updateAutomationTimer();
    }
  } else {
    if (!gameState.stationAutoActive && canStartStationAuto && gameState.heat >= 25) {
      gameState.heat -= 25;
      gameState.stationAutoActive = true;
      gameState.stationProgress = 0;
      changed = true;
    }

    if (gameState.stationAutoActive) {
      const rate = 1000 / getEffectiveStationTime();
      const workerMult =
        gameState.workers.station > 0
          ? getWorkerRateMultiplier(gameState.workers.station, gameState.stationEfficiency)
          : 1;
      gameState.stationProgress += workerMult * rate * (AUTOMATION_TICK_MS / 1000);

      while (gameState.stationProgress >= 1 && gameState.stationAutoActive) {
        gameState.stationProgress -= 1;
        gameState.station = Math.min(gameState.maxStation, gameState.station + 1);
        gameState.stationAutoActive = false;

        const canContinueStation =
          gameState.unlocks.station &&
          gameState.automation.station &&
          gameState.workers.station > 0 &&
          !activeJobs.station.active &&
          gameState.station < gameState.maxStation &&
          gameState.heat >= 25;

        if (canContinueStation) {
          gameState.heat -= 25;
          gameState.stationAutoActive = true;
        } else {
          gameState.stationProgress = 0;
          updateAutomationTimer();
        }
      }
      changed = true;
    }
  }

  // Fluid automation (consumes 20 Heat per fluid unit proportionally)
  if (
    gameState.unlocks.fluid &&
    gameState.automation.fluid &&
    gameState.workers.fluid > 0 &&
    gameState.fluid < gameState.maxFluid
  ) {
    const mult = getWorkerRateMultiplier(gameState.workers.fluid, gameState.stationEfficiency);
    const perTick = mult * WORKER_BASE_RATE * (30000 / getEffectiveFluidTime()) * (AUTOMATION_TICK_MS / 500);
    const heatRequired = perTick * 2;
    if (gameState.heat >= heatRequired) {
      gameState.heat -= heatRequired;
      gameState.fluid = Math.min(gameState.fluid + perTick, gameState.maxFluid);
      changed = true;
    }
  }

  // Energy automation (10x slower than manual generation; deducts 10 Heat + 1 Tank upfront)
  const canStartEnergyAuto =
    gameState.unlocks.energy &&
    gameState.automation.energy &&
    gameState.workers.energy > 0 &&
    !activeJobs.energy.active &&
    gameState.energy < gameState.maxEnergy;

  if (gameState.energy >= gameState.maxEnergy) {
    if (gameState.energyAutoActive || gameState.energyProgress !== 0) {
      gameState.energyAutoActive = false;
      gameState.energyProgress = 0;
      changed = true;
      updateAutomationTimer();
    }
  } else {
    if (!gameState.energyAutoActive && canStartEnergyAuto && gameState.heat >= 10 && gameState.tank >= 1) {
      gameState.heat -= 10;
      gameState.tank -= 1;
      gameState.energyAutoActive = true;
      gameState.energyProgress = 0;
      changed = true;
    }

    if (gameState.energyAutoActive) {
      const manualRate = 1000 / getEffectiveEnergyTime();
      const slowAutoRate = manualRate / 10;
      const activeWorkers = Math.max(1, gameState.workers.energy);
      gameState.energyProgress += activeWorkers * slowAutoRate * (AUTOMATION_TICK_MS / 1000);

      while (gameState.energyProgress >= 1 && gameState.energyAutoActive) {
        gameState.energyProgress -= 1;
        gameState.energy = Math.min(gameState.maxEnergy, gameState.energy + 1);
        gameState.energyAutoActive = false;

        const canContinueEnergy =
          gameState.unlocks.energy &&
          gameState.automation.energy &&
          gameState.workers.energy > 0 &&
          !activeJobs.energy.active &&
          gameState.energy < gameState.maxEnergy &&
          gameState.heat >= 10 &&
          gameState.tank >= 1;

        if (canContinueEnergy) {
          gameState.heat -= 10;
          gameState.tank -= 1;
          gameState.energyAutoActive = true;
        } else {
          gameState.energyProgress = 0;
          updateAutomationTimer();
        }
      }
      changed = true;
    }
  }

  // Elixir automation (1 worker max, base worker speed 1/120s = 2x slower than 60s manual)
  const canStartElixirAuto =
    gameState.unlocks.elixir &&
    gameState.automation.elixir &&
    gameState.workers.elixir > 0 &&
    !activeJobs.elixir.active &&
    gameState.elixir < gameState.maxElixir;

  if (gameState.elixir >= gameState.maxElixir) {
    if (gameState.elixirAutoActive || gameState.elixirProgress !== 0) {
      gameState.elixirAutoActive = false;
      gameState.elixirProgress = 0;
      changed = true;
      updateAutomationTimer();
    }
  } else {
    if (
      !gameState.elixirAutoActive &&
      canStartElixirAuto &&
      gameState.energy >= 1 &&
      gameState.heat >= 5 &&
      gameState.tank >= 1
    ) {
      gameState.energy -= 1;
      gameState.heat -= 5;
      gameState.tank -= 1;
      gameState.elixirAutoActive = true;
      gameState.elixirProgress = 0;
      changed = true;
    }

    if (gameState.elixirAutoActive) {
      const manualRate = 1000 / getEffectiveElixirTime();
      const slowAutoRate = manualRate / 2;
      const activeWorkers = Math.max(1, gameState.workers.elixir);
      gameState.elixirProgress += activeWorkers * slowAutoRate * (AUTOMATION_TICK_MS / 1000);

      while (gameState.elixirProgress >= 1 && gameState.elixirAutoActive) {
        gameState.elixirProgress -= 1;
        gameState.elixir = Math.min(gameState.maxElixir, gameState.elixir + 1);
        gameState.elixirAutoActive = false;

        const canContinueElixir =
          gameState.unlocks.elixir &&
          gameState.automation.elixir &&
          gameState.workers.elixir > 0 &&
          !activeJobs.elixir.active &&
          gameState.elixir < gameState.maxElixir &&
          gameState.energy >= 1 &&
          gameState.heat >= 5 &&
          gameState.tank >= 1;

        if (canContinueElixir) {
          gameState.energy -= 1;
          gameState.heat -= 5;
          gameState.tank -= 1;
          gameState.elixirAutoActive = true;
        } else {
          gameState.elixirProgress = 0;
          updateAutomationTimer();
        }
      }
      changed = true;
    }
  }

  if (changed) {
    checkProgressionUnlocks();
    syncMachineUI();
    emitGameEvent('resourcesUpdated');
  }
}

export function renderRareStrip() {
  const discoveredEntries = Object.entries(RARE_RESOURCE_META).filter(
    ([key]) => gameState.discoveredRare[key] || gameState.rare[key] > 0
  );

  if (discoveredEntries.length === 0) {
    els.rareStrip.classList.add('hidden');
    els.rareStrip.innerHTML = '';
    return;
  }

  els.rareStrip.classList.remove('hidden');
  els.rareStrip.innerHTML = discoveredEntries
    .map(([key, meta]) => `<span>${meta.short}: ${gameState.rare[key]}</span>`)
    .join('<span class="rare-strip-sep" aria-hidden="true">·</span>');
}

export function syncMachineUI() {
  // Visibility by unlocks
  els.heatDetails.classList.toggle('hidden', !gameState.unlocks.heatDetails);
  els.researchBottomTab.classList.toggle('hidden', !gameState.unlocks.research);
  els.tankGroup.classList.toggle('hidden', !gameState.unlocks.tank);
  els.tankDetails.classList.toggle('hidden', !gameState.unlocks.tank);
  els.armoryTopTab.classList.toggle('hidden', !gameState.unlocks.armory);
  els.energyGroup.classList.toggle('hidden', !gameState.unlocks.energy);
  if (els.elixirGroup) els.elixirGroup.classList.toggle('hidden', !gameState.unlocks.elixir);
  els.adventureBottomTab.classList.toggle('hidden', !gameState.unlocks.adventure);
  els.equipsAdventureTab.classList.toggle('hidden', !gameState.unlocks.equipsTab);
  els.stationGroup.classList.toggle('hidden', !gameState.unlocks.station);
  els.stationDetails.classList.toggle('hidden', !gameState.unlocks.station);
  els.fluidGroup.classList.toggle('hidden', !gameState.unlocks.fluid);
  els.fluidDetails.classList.toggle('hidden', !gameState.unlocks.fluid);

  // Detail row unlocks (only appear when relevant resource is unlocked/discovered)
  document.querySelector('[data-upgrade-row="heat-capacity"]').classList.toggle('hidden', !gameState.unlocks.tank);
  document.querySelector('[data-upgrade-row="heat-line"]').classList.toggle('hidden', !gameState.unlocks.station);
  document.querySelector('[data-upgrade-row="tank-line"]').classList.toggle('hidden', !gameState.unlocks.station);
  document.querySelector('[data-upgrade-row="station-line"]').classList.toggle('hidden', !gameState.unlocks.station);
  document.querySelector('[data-upgrade-row="fluid-line"]').classList.toggle('hidden', !gameState.unlocks.station);
  document.querySelector('[data-upgrade-row="heat-efficiency"]').classList.toggle('hidden', !gameState.unlocks.fluid);
  document.querySelector('[data-upgrade-row="tank-efficiency"]').classList.toggle('hidden', !gameState.unlocks.fluid);
  document.querySelector('[data-upgrade-row="station-efficiency"]').classList.toggle('hidden', !gameState.unlocks.fluid);

  document.querySelector('[data-upgrade-row="heat-rare"]').classList.toggle('hidden', !gameState.discoveredRare.slagShard);
  document.querySelector('[data-upgrade-row="tank-rare"]').classList.toggle('hidden', !gameState.discoveredRare.voidAlloy);
  document
    .querySelector('[data-upgrade-row="station-rare-overdrive"]')
    .classList.toggle('hidden', !gameState.discoveredRare.aetherCrystal);

  // Resource Bars & Counts
  els.heatBar.style.width = `${Math.min(100, (gameState.heat / gameState.maxHeat) * 100)}%`;
  els.heatCount.textContent = `${formatAmount(gameState.heat)} / ${formatAmount(gameState.maxHeat)}`;
  els.heatBtn.disabled = activeJobs.heat.active || gameState.heat >= gameState.maxHeat;
  els.heatRate.textContent =
    gameState.workers.heat > 0
      ? `Auto (${gameState.workers.heat}w) · ${formatSeconds(getEffectiveHeatTime())}`
      : `Manual · ${formatSeconds(getEffectiveHeatTime())}`;

  const displayedTank = Math.min(gameState.maxTank, gameState.tank + gameState.tankProgress);
  els.tankBar.style.width = `${Math.min(100, (displayedTank / gameState.maxTank) * 100)}%`;
  els.tankCount.textContent = `${formatAmount(displayedTank)} / ${formatAmount(gameState.maxTank)}`;
  if (!activeJobs.tank.active && els.tankLoad) {
    els.tankLoad.style.width = '0%';
  }
  els.tankBtn.disabled =
    !gameState.unlocks.tank ||
    activeJobs.tank.active ||
    gameState.heat < 10 ||
    gameState.tank >= gameState.maxTank;
  els.tankRate.textContent =
    gameState.workers.tank > 0
      ? `10 Heat · Auto (${gameState.workers.tank}w)`
      : `10 Heat · ${formatSeconds(getEffectiveTankTime())}`;

  const displayedStation = Math.min(gameState.maxStation, gameState.station + gameState.stationProgress);
  els.stationBar.style.width = `${Math.min(100, (displayedStation / gameState.maxStation) * 100)}%`;
  els.stationCount.textContent = `${formatAmount(displayedStation)} / ${formatAmount(gameState.maxStation)}`;
  if (!activeJobs.station.active && els.stationLoad) {
    els.stationLoad.style.width = '0%';
  }
  els.stationBtn.disabled =
    !gameState.unlocks.station ||
    activeJobs.station.active ||
    gameState.heat < 25 ||
    gameState.station >= gameState.maxStation;
  els.stationRate.textContent =
    gameState.workers.station > 0
      ? `25 Heat · Auto (${gameState.workers.station}w)`
      : `25 Heat · ${formatSeconds(getEffectiveStationTime())}`;

  els.fluidBar.style.width = `${Math.min(100, (gameState.fluid / gameState.maxFluid) * 100)}%`;
  els.fluidCount.textContent = `${formatAmount(gameState.fluid)} / ${formatAmount(gameState.maxFluid)}`;
  els.fluidBtn.disabled =
    !gameState.unlocks.fluid ||
    activeJobs.fluid.active ||
    gameState.heat < 20 ||
    gameState.fluid >= gameState.maxFluid;
  els.fluidRate.textContent =
    gameState.workers.fluid > 0
      ? `20 Heat · Auto (${gameState.workers.fluid}w)`
      : `20 Heat · ${formatSeconds(getEffectiveFluidTime())}`;

  const displayedEnergy = Math.min(gameState.maxEnergy, gameState.energy + gameState.energyProgress);
  els.energyBar.style.width = `${Math.min(100, (displayedEnergy / gameState.maxEnergy) * 100)}%`;
  els.energyCount.textContent = `${formatAmount(displayedEnergy)} / ${formatAmount(gameState.maxEnergy)}`;
  if (!activeJobs.energy.active && els.energyLoad) {
    els.energyLoad.style.width = '0%';
  }
  els.energyBtn.disabled =
    !gameState.unlocks.energy ||
    activeJobs.energy.active ||
    gameState.heat < 10 ||
    gameState.tank < 1 ||
    gameState.energy >= gameState.maxEnergy;
  els.energyRate.textContent =
    gameState.workers.energy > 0
      ? `10 Heat + 1 Tank · Auto (${gameState.workers.energy}w, 10x slower)`
      : `10 Heat + 1 Tank · ${formatSeconds(getEffectiveEnergyTime())}`;

  if (els.elixirBar && els.elixirCount && els.elixirBtn && els.elixirRate) {
    const displayedElixir = Math.min(gameState.maxElixir, gameState.elixir + gameState.elixirProgress);
    els.elixirBar.style.width = `${Math.min(100, (displayedElixir / gameState.maxElixir) * 100)}%`;
    els.elixirCount.textContent = `${formatAmount(displayedElixir)} / ${formatAmount(gameState.maxElixir)}`;
    if (!activeJobs.elixir.active && els.elixirLoad) {
      els.elixirLoad.style.width = '0%';
    }
    els.elixirBtn.disabled =
      !gameState.unlocks.elixir ||
      activeJobs.elixir.active ||
      gameState.energy < 1 ||
      gameState.heat < 5 ||
      gameState.tank < 1 ||
      gameState.elixir >= gameState.maxElixir;
    els.elixirRate.textContent =
      gameState.workers.elixir > 0
        ? `1 Energy + 5 Heat + 1 Tank · Auto (${gameState.workers.elixir}w · ${formatSeconds(getEffectiveElixirTime() * 2)})`
        : `1 Energy + 5 Heat + 1 Tank · ${formatSeconds(getEffectiveElixirTime())}`;
  }

function setLeveledUpgradeButton(btn, label, level) {
  if (!btn) return;
  const levelStr = String(level);
  if (
    btn.dataset.renderedLabel === label &&
    btn.dataset.renderedLevel === levelStr
  ) {
    return;
  }
  btn.dataset.renderedLabel = label;
  btn.dataset.renderedLevel = levelStr;
  btn.classList.add('upgrade-btn-leveled');

  let levelEl = btn.querySelector('.upgrade-level-tag');
  let textEl = btn.querySelector('.upgrade-btn-text');
  if (!levelEl || !textEl) {
    btn.textContent = '';
    levelEl = document.createElement('span');
    levelEl.className = 'upgrade-level-tag';
    textEl = document.createElement('span');
    textEl.className = 'upgrade-btn-text';
    btn.append(levelEl, textEl);
  }
  levelEl.textContent = levelStr;
  textEl.textContent = label;
  btn.setAttribute('aria-label', `${label} Level ${levelStr}`);
}

  // Upgrade Labels & States
  setLeveledUpgradeButton(els.heatSpeedBtn, 'Job Speed', gameState.heatSpeedLv);
  els.heatSpeedBtn.disabled = gameState.heat < gameState.heatSpeedCost;
  els.heatSpeedLabel.textContent = `Heat Generation: ${formatSeconds(getEffectiveHeatTime())} · Upgrade needs: ${formatAmount(gameState.heatSpeedCost)} Heat`;

  setLeveledUpgradeButton(els.heatCapBtn, 'Capacity', gameState.heatCapacityLv);
  els.heatCapBtn.disabled = gameState.tank < gameState.heatCapacityCost;
  els.heatCapLabel.textContent = `Maximum Heat Capacity: ${gameState.maxHeat} · Upgrade needs: ${gameState.heatCapacityCost} Tank`;

  setLeveledUpgradeButton(els.tankSpeedBtn, 'Upgrade Speed', gameState.tankSpeedLv);
  els.tankSpeedBtn.disabled = gameState.heat < gameState.tankSpeedCost;
  els.tankSpeedLabel.textContent = `Tank Generation: ${formatSeconds(getEffectiveTankTime())} · Upgrade needs: ${formatAmount(gameState.tankSpeedCost)} Heat`;

  const tankCapCost = getTankCapacityUpgradeCost();
  setLeveledUpgradeButton(els.tankCapBtn, 'Capacity', gameState.tankCapacityLv);
  els.tankCapBtn.disabled = gameState.tank < tankCapCost;
  els.tankCapLabel.textContent = `Maximum Tank Capacity: ${gameState.maxTank} · Upgrade needs: ${tankCapCost} Tank`;

  setLeveledUpgradeButton(els.stationSpeedBtn, 'Upgrade Speed', gameState.stationSpeedLv);
  els.stationSpeedBtn.disabled = gameState.heat < gameState.stationSpeedCost;
  els.stationSpeedLabel.textContent = `Station Generation: ${formatSeconds(getEffectiveStationTime())} · Upgrade needs: ${formatAmount(gameState.stationSpeedCost)} Heat`;

  const energyAtMin = gameState.energyTime <= 1000;
  setLeveledUpgradeButton(els.energySpeedBtn, 'Upgrade Speed', gameState.energySpeedLv);
  els.energySpeedBtn.disabled = energyAtMin || gameState.heat < gameState.energySpeedCost;
  els.energySpeedLabel.textContent = energyAtMin
    ? `Energy Generation: ${formatSeconds(getEffectiveEnergyTime())} · Max Speed`
    : `Energy Generation: ${formatSeconds(getEffectiveEnergyTime())} · Upgrade needs: ${formatAmount(gameState.energySpeedCost)} Heat`;

  if (els.elixirSpeedBtn && els.elixirSpeedLabel) {
    const elixirAtMin = gameState.elixirTime <= 1000;
    setLeveledUpgradeButton(els.elixirSpeedBtn, 'Upgrade Speed', gameState.elixirSpeedLv);
    els.elixirSpeedBtn.disabled = elixirAtMin || gameState.heat < gameState.elixirSpeedCost;
    els.elixirSpeedLabel.textContent = elixirAtMin
      ? `Elixir Generation: ${formatSeconds(getEffectiveElixirTime())} · Max Speed`
      : `Elixir Generation: ${formatSeconds(getEffectiveElixirTime())} · Upgrade needs: ${formatAmount(gameState.elixirSpeedCost)} Heat`;
  }

  document.querySelectorAll('[data-line-upgrade]').forEach((btn) => {
    const res = btn.dataset.lineUpgrade;
    const cost = getWorkerLineCost(res);
    setLeveledUpgradeButton(btn, 'More Line', gameState.lineLv[res]);
    btn.disabled = gameState.station < cost;
    document.querySelector(`[data-line-label="${res}"]`).textContent =
      `Worker cap: ${gameState.lines[res]} · Upgrade needs: ${formatAmount(cost)} Station`;
  });

  setLeveledUpgradeButton(els.heatEffBtn, 'Worker Efficiency', gameState.heatEfficiencyLv);
  els.heatEffBtn.disabled = gameState.fluid < gameState.heatEfficiencyCost;
  els.heatEffLabel.textContent = `Worker Contribution: ${(gameState.heatEfficiency * 100).toFixed(1)}% · Upgrade needs: ${formatAmount(gameState.heatEfficiencyCost)} Fluid`;

  setLeveledUpgradeButton(els.tankEffBtn, 'Worker Efficiency', gameState.tankEfficiencyLv);
  els.tankEffBtn.disabled = gameState.fluid < gameState.tankEfficiencyCost;
  els.tankEffLabel.textContent = `Worker Contribution: ${(gameState.tankEfficiency * 100).toFixed(1)}% · Upgrade needs: ${formatAmount(gameState.tankEfficiencyCost)} Fluid`;

  setLeveledUpgradeButton(els.stationEffBtn, 'Worker Efficiency', gameState.stationEfficiencyLv);
  els.stationEffBtn.disabled = gameState.fluid < gameState.stationEfficiencyCost;
  els.stationEffLabel.textContent = `Worker Contribution: ${(gameState.stationEfficiency * 100).toFixed(1)}% · Upgrade needs: ${formatAmount(gameState.stationEfficiencyCost)} Fluid`;

  // Rare Upgrades
  const rareKeys = [
    'heat-overclock',
    'tank-compression',
    'station-capacity',
    'reactor-overdrive',
    'fluid-speed',
    'fluid-capacity'
  ];

  for (const key of rareKeys) {
    const btn = document.querySelector(`[data-rare-upgrade="${key}"]`);
    const label = document.querySelector(`[data-rare-label="${key}"]`);
    const cost = getRareUpgradeCost(key);
    if (!btn || !label || !cost) continue;

    btn.disabled = gameState.rare[cost.resource] < cost.amount;
    const rareName = RARE_RESOURCE_META[cost.resource].label;

    if (key === 'heat-overclock') {
      label.textContent = `Heat Output: ${getHeatYieldMultiplier().toFixed(2)}x · Rare upgrade needs: ${cost.amount} ${rareName}`;
    } else if (key === 'tank-compression') {
      label.textContent = `Tank Compression: +${gameState.rareUpgrades.tankCompressionLv * 20}% · Rare upgrade needs: ${cost.amount} ${rareName}`;
    } else if (key === 'station-capacity') {
      label.textContent = `Maximum Stations: ${gameState.maxStation} · Rare upgrade needs: ${cost.amount} ${rareName}`;
    } else if (key === 'reactor-overdrive') {
      label.textContent = `Global Machine Speed: ${getGlobalSpeedMultiplier().toFixed(2)}x · Rare upgrade needs: ${cost.amount} ${rareName}`;
    } else if (key === 'fluid-speed') {
      label.textContent = `Fluid Generation: ${formatSeconds(getEffectiveFluidTime())} · Rare upgrade needs: ${cost.amount} ${rareName}`;
    } else if (key === 'fluid-capacity') {
      label.textContent = `Maximum Fluid Capacity: ${gameState.maxFluid} · Rare upgrade needs: ${cost.amount} ${rareName}`;
    }
  }

  renderRareStrip();
}

export function resetMachineRuntime() {
  for (const key of Object.keys(activeJobs)) {
    activeJobs[key] = { active: false, startedAt: 0, duration: 0 };
    const barEl = els[`${key}Load`];
    if (barEl) barEl.style.width = '0%';
  }
  if (jobRafId !== null) {
    cancelAnimationFrame(jobRafId);
    jobRafId = null;
  }
  updateAutomationTimer();
  syncMachineUI();
}

export function initMachine() {
  els.heatBtn.addEventListener('click', triggerHeatGenerate);
  els.tankBtn.addEventListener('click', triggerTankGenerate);
  els.stationBtn.addEventListener('click', triggerStationGenerate);
  els.fluidBtn.addEventListener('click', triggerFluidGenerate);
  els.energyBtn.addEventListener('click', triggerEnergyGenerate);
  if (els.elixirBtn) els.elixirBtn.addEventListener('click', triggerElixirGenerate);

  els.heatSpeedBtn.addEventListener('click', buyHeatSpeed);
  els.heatCapBtn.addEventListener('click', buyHeatCapacity);
  els.tankSpeedBtn.addEventListener('click', buyTankSpeed);
  els.tankCapBtn.addEventListener('click', buyTankCapacity);
  els.stationSpeedBtn.addEventListener('click', buyStationSpeed);
  els.energySpeedBtn.addEventListener('click', buyEnergySpeed);
  if (els.elixirSpeedBtn) els.elixirSpeedBtn.addEventListener('click', buyElixirSpeed);

  els.heatEffBtn.addEventListener('click', () => buyEfficiency('heat'));
  els.tankEffBtn.addEventListener('click', () => buyEfficiency('tank'));
  els.stationEffBtn.addEventListener('click', () => buyEfficiency('station'));

  document.querySelectorAll('[data-line-upgrade]').forEach((btn) => {
    btn.addEventListener('click', () => buyWorkerLine(btn.dataset.lineUpgrade));
  });

  document.querySelectorAll('.craft-panel [data-rare-upgrade]').forEach((btn) => {
    const key = btn.dataset.rareUpgrade;
    if (key !== 'worker-capacity' && key !== 'worker-drill') {
      btn.addEventListener('click', () => buyRareUpgrade(key));
    }
  });

  checkProgressionUnlocks();
  syncMachineUI();
  updateAutomationTimer();
}
