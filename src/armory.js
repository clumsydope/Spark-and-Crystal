import {
  gameState,
  saveState,
  formatSeconds,
  playTone,
  emitGameEvent
} from './state.js';
import {
  syncMachineUI,
  updateAutomationTimer
} from './machine.js';
import { logPreset } from './chronicle.js';

const WORKER_HEAT_COST = 10;

export const GEAR_CATALOG = [
  {
    id: 'scrap-shiv',
    name: 'Scrap Shiv',
    slot: 'weapon',
    atk: 5,
    def: 0,
    hp: 0,
    cost: { heat: 8, tank: 1 },
    requiresRare: null
  },
  {
    id: 'thermal-pike',
    name: 'Thermal Pike',
    slot: 'weapon',
    atk: 12,
    def: 0,
    hp: 0,
    cost: { heat: 25, slagShard: 3 },
    requiresRare: 'slagShard'
  },
  {
    id: 'riveted-vest',
    name: 'Riveted Vest',
    slot: 'armor',
    slotLabel: 'Passive',
    atk: 0,
    def: 3,
    hp: 30,
    armorHp: 100,
    armorRegen: 1,
    regenCooldown: 10,
    cost: { tank: 2, slagShard: 2 },
    requiresRare: 'slagShard'
  },
  {
    id: 'ember-lance',
    name: 'Ember Lance',
    slot: 'weapon',
    atk: 24,
    def: 0,
    hp: 0,
    cost: { station: 2, emberCore: 4 },
    requiresRare: 'emberCore'
  },
  {
    id: 'coolant-plate',
    name: 'Coolant Plate',
    slot: 'armor',
    slotLabel: 'Healing',
    atk: 0,
    def: 7,
    hp: 70,
    armorHp: 200,
    armorRegen: 2,
    regenCooldown: 10,
    cost: { fluid: 6, emberCore: 3 },
    requiresRare: 'emberCore'
  },
  {
    id: 'void-edge',
    name: 'Void Edge',
    slot: 'weapon',
    atk: 42,
    def: 0,
    hp: 0,
    cost: { fluid: 10, voidAlloy: 3 },
    requiresRare: 'voidAlloy'
  },
  {
    id: 'void-bulwark',
    name: 'Void Bulwark',
    slot: 'armor',
    atk: 0,
    def: 15,
    hp: 150,
    armorHp: 350,
    armorRegen: 4,
    regenCooldown: 10,
    cost: { station: 4, voidAlloy: 4 },
    requiresRare: 'voidAlloy'
  },
  {
    id: 'aether-cleaver',
    name: 'Aether Cleaver',
    slot: 'weapon',
    atk: 72,
    def: 0,
    hp: 0,
    cost: { fluid: 18, aetherCrystal: 3 },
    requiresRare: 'aetherCrystal'
  },
  {
    id: 'healing',
    name: 'Healing',
    slot: 'utility',
    slotLabel: 'Healing',
    noForge: true,
    atk: 0,
    def: 0,
    hp: 0,
    healHp: 80,
    cooldownSec: 25,
    consumeLabel: '1 Elixir',
    cost: {},
    requiresRare: null,
    requiresUnlock: 'elixir'
  }
];

let workerTraining = { active: false, startedAt: 0, duration: 0 };
let workerRafId = null;

const trainBtn = document.getElementById('train-worker-btn');
const workerCostLabel = document.getElementById('worker-cost-label');
const workerBar = document.getElementById('worker-bar');
const workerCountEl = document.getElementById('worker-count');
const workerLoadEl = document.getElementById('worker-loading-bar');
const workerAvailBox = document.getElementById('worker-availability');
const workerAvailCount = document.getElementById('worker-availability-count');
const armoryRareBox = document.getElementById('armory-rare-upgrades');

export function getPlayerCombatStats() {
  const weapon = GEAR_CATALOG.find((g) => g.id === gameState.equippedWeapon) || null;
  const armor = GEAR_CATALOG.find((g) => g.id === gameState.equippedArmor) || null;
  const utility = GEAR_CATALOG.find((g) => g.id === gameState.equippedUtility) || null;

  return {
    atk: 6 + (weapon ? weapon.atk : 0),
    def: 1 + (armor ? armor.def : 0),
    maxHp: 50 + (armor ? armor.hp : 0),
    armorHp: armor ? armor.armorHp || 100 : 0,
    armorRegen: armor ? armor.armorRegen || 1 : 0,
    regenCooldown: armor ? armor.regenCooldown || 10 : 0,
    weaponName: weapon ? weapon.name : 'Bare Hands',
    armorName: armor ? armor.name : 'Cloth Wrap',
    utilityName: utility ? utility.name : 'None',
    weapon,
    armor,
    utility
  };
}

function getEffectiveTrainTime() {
  return Math.max(4000, gameState.workerTrainTime / (1 + gameState.rareUpgrades.workerDrillLv * 0.4));
}

function startWorkerTrainingLoop() {
  if (workerRafId !== null) return;
  const tick = () => {
    if (!workerTraining.active) {
      workerLoadEl.classList.add('hidden');
      workerLoadEl.style.width = '0%';
      workerRafId = null;
      return;
    }

    const elapsed = performance.now() - workerTraining.startedAt;
    const ratio = Math.min(1, elapsed / workerTraining.duration);
    workerLoadEl.classList.remove('hidden');
    workerLoadEl.style.width = `${ratio * 100}%`;

    if (elapsed >= workerTraining.duration) {
      workerTraining.active = false;
      workerLoadEl.classList.add('hidden');
      workerLoadEl.style.width = '0%';
      workerRafId = null;

      gameState.totalWorkers += 1;
      gameState.idleWorkers += 1;
      if (!gameState.unlocks.firstWorker) {
        gameState.unlocks.firstWorker = true;
        logPreset('firstWorker');
      }
      playTone(580, 0.08, 0.025);
      saveState();
      syncArmoryUI();
      syncMachineUI();
      return;
    }

    workerRafId = requestAnimationFrame(tick);
  };
  workerRafId = requestAnimationFrame(tick);
}

function trainWorker() {
  if (
    workerTraining.active ||
    gameState.heat < WORKER_HEAT_COST ||
    gameState.totalWorkers >= gameState.workerCapacity
  ) {
    return;
  }

  gameState.heat -= WORKER_HEAT_COST;
  workerTraining = {
    active: true,
    startedAt: performance.now(),
    duration: getEffectiveTrainTime()
  };
  playTone(360, 0.05, 0.02);
  saveState();
  syncMachineUI();
  syncArmoryUI();
  startWorkerTrainingLoop();
}

function toggleAutomation(resource) {
  if (!gameState.unlocks.firstWorker) return;
  gameState.automation[resource] = !gameState.automation[resource];
  if (!gameState.automation[resource]) {
    gameState.idleWorkers += gameState.workers[resource];
    gameState.workers[resource] = 0;
  }
  playTone(440, 0.04, 0.018);
  saveState();
  updateAutomationTimer();
  syncArmoryUI();
  syncMachineUI();
}

function assignWorker(resource, delta) {
  if (!gameState.automation[resource]) return;
  if (delta > 0) {
    if (gameState.idleWorkers <= 0 || gameState.workers[resource] >= gameState.lines[resource]) return;
    gameState.idleWorkers -= 1;
    gameState.workers[resource] += 1;
  } else {
    if (gameState.workers[resource] <= 0) return;
    gameState.workers[resource] -= 1;
    gameState.idleWorkers += 1;
  }
  playTone(500, 0.03, 0.015);
  saveState();
  updateAutomationTimer();
  syncArmoryUI();
  syncMachineUI();
}

function buyArmoryRareUpgrade(key) {
  if (key === 'worker-materials-capacity') {
    const cost = (gameState.rareUpgrades.workerMaterialCapLv + 1) * 10;
    if (gameState.rare.materials < cost) return;
    gameState.rare.materials -= cost;
    gameState.rareUpgrades.workerMaterialCapLv += 1;
    gameState.workerCapacity += 5;
  } else if (key === 'worker-capacity') {
    const cost = 2 + gameState.rareUpgrades.workerCapacityLv * 2;
    if (gameState.rare.voidAlloy < cost) return;
    gameState.rare.voidAlloy -= cost;
    gameState.rareUpgrades.workerCapacityLv += 1;
    gameState.workerCapacity += 5;
    logPreset('workerCapacity');
  } else if (key === 'worker-drill') {
    const cost = 2 + gameState.rareUpgrades.workerDrillLv * 2;
    if (gameState.rare.emberCore < cost) return;
    gameState.rare.emberCore -= cost;
    gameState.rareUpgrades.workerDrillLv += 1;
    logPreset('workerDrill');
  }

  playTone(700, 0.07, 0.02);
  saveState();
  syncArmoryUI();
  syncMachineUI();
  emitGameEvent('rareUpdated');
}

export function syncArmoryUI() {
  const trainSeconds = formatSeconds(getEffectiveTrainTime());
  workerCostLabel.textContent = `${WORKER_HEAT_COST} Heat · ${trainSeconds}`;
  trainBtn.disabled =
    workerTraining.active ||
    gameState.heat < WORKER_HEAT_COST ||
    gameState.totalWorkers >= gameState.workerCapacity;

  workerBar.style.width = `${Math.min(100, (gameState.totalWorkers / gameState.workerCapacity) * 100)}%`;
  workerCountEl.textContent = `${gameState.totalWorkers} / ${gameState.workerCapacity}`;

  if (gameState.totalWorkers > 0) {
    workerAvailBox.classList.remove('hidden');
    workerAvailCount.textContent = `${gameState.idleWorkers} / ${gameState.totalWorkers}`;
  } else {
    workerAvailBox.classList.add('hidden');
  }

  // Automation controls on Machine, Energy & Elixir lines (unlocked once first worker trained)
  for (const res of ['heat', 'tank', 'station', 'fluid', 'energy', 'elixir']) {
    const slot = document.querySelector(`[data-automation-slot="${res}"]`);
    const toggleBtn = document.querySelector(`[data-automation-toggle="${res}"]`);
    const controls = document.querySelector(`[data-worker-controls="${res}"]`);
    const genBtn = document.querySelector(`[data-resource="${res}"] [data-action="generate"]`);
    const countLabel = document.querySelector(`[data-worker-count="${res}"]`);
    const addBtn = document.querySelector(`[data-worker-action="add"][data-resource="${res}"]`);
    const remBtn = document.querySelector(`[data-worker-action="remove"][data-resource="${res}"]`);

    if (slot) slot.classList.toggle('hidden', !gameState.unlocks.firstWorker);
    if (toggleBtn) {
      toggleBtn.textContent = gameState.automation[res] ? 'Disable Automation' : 'Enable Automation';
      toggleBtn.classList.toggle('active', gameState.automation[res]);
    }
    if (controls) controls.classList.toggle('hidden', !gameState.automation[res]);
    if (genBtn) genBtn.classList.toggle('hidden', gameState.automation[res]);
    if (countLabel) countLabel.textContent = `${gameState.workers[res]} / ${gameState.lines[res]}`;
    if (addBtn) {
      addBtn.disabled =
        !gameState.automation[res] ||
        gameState.idleWorkers <= 0 ||
        gameState.workers[res] >= gameState.lines[res];
    }
    if (remBtn) {
      remBtn.disabled = gameState.workers[res] <= 0;
    }
  }

  // Armory Upgrades (Materials & Rare)
  const showMaterialsCap =
    gameState.unlocks.adventure ||
    gameState.discoveredRare.materials ||
    gameState.rare.materials > 0 ||
    gameState.rareUpgrades.workerMaterialCapLv > 0;
  const showVoidBunks = gameState.discoveredRare.voidAlloy;
  const showEmberDrill = gameState.discoveredRare.emberCore;
  armoryRareBox.classList.toggle('hidden', !(showMaterialsCap || showVoidBunks || showEmberDrill));
  document.querySelector('[data-upgrade-row="armory-materials-cap"]').classList.toggle('hidden', !showMaterialsCap);
  document.querySelector('[data-upgrade-row="armory-bunks"]').classList.toggle('hidden', !showVoidBunks);
  document.querySelector('[data-upgrade-row="armory-drill"]').classList.toggle('hidden', !showEmberDrill);

  const matCapCost = (gameState.rareUpgrades.workerMaterialCapLv + 1) * 10;
  const matCapBtn = document.querySelector('[data-rare-upgrade="worker-materials-capacity"]');
  const matCapLabel = document.querySelector('[data-rare-label="worker-materials-capacity"]');
  if (matCapBtn && matCapLabel) {
    matCapBtn.disabled = gameState.rare.materials < matCapCost;
    matCapLabel.textContent = `Total Worker Cap: ${gameState.workerCapacity} (+5) · Upgrade needs: ${matCapCost} Materials`;
  }

  const bunksCost = 2 + gameState.rareUpgrades.workerCapacityLv * 2;
  const bunksBtn = document.querySelector('[data-rare-upgrade="worker-capacity"]');
  const bunksLabel = document.querySelector('[data-rare-label="worker-capacity"]');
  if (bunksBtn && bunksLabel) {
    bunksBtn.disabled = gameState.rare.voidAlloy < bunksCost;
    bunksLabel.textContent = `Worker Capacity: ${gameState.workerCapacity} · Rare upgrade needs: ${bunksCost} Void Alloy`;
  }

  const drillCost = 2 + gameState.rareUpgrades.workerDrillLv * 2;
  const drillBtn = document.querySelector('[data-rare-upgrade="worker-drill"]');
  const drillLabel = document.querySelector('[data-rare-label="worker-drill"]');
  if (drillBtn && drillLabel) {
    drillBtn.disabled = gameState.rare.emberCore < drillCost;
    drillLabel.textContent = `Training Time: ${trainSeconds} · Rare upgrade needs: ${drillCost} Ember Core`;
  }
}

export function resetArmoryRuntime() {
  workerTraining = { active: false, startedAt: 0, duration: 0 };
  if (workerRafId !== null) {
    cancelAnimationFrame(workerRafId);
    workerRafId = null;
  }
  workerLoadEl.classList.add('hidden');
  workerLoadEl.style.width = '0%';
  syncArmoryUI();
}

export function initArmory() {
  trainBtn.addEventListener('click', trainWorker);

  document.querySelectorAll('[data-automation-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => toggleAutomation(btn.dataset.automationToggle));
  });

  document.querySelectorAll('[data-worker-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const delta = btn.dataset.workerAction === 'add' ? 1 : -1;
      assignWorker(btn.dataset.resource, delta);
    });
  });

  document
    .querySelector('[data-rare-upgrade="worker-materials-capacity"]')
    .addEventListener('click', () => buyArmoryRareUpgrade('worker-materials-capacity'));
  document
    .querySelector('[data-rare-upgrade="worker-capacity"]')
    .addEventListener('click', () => buyArmoryRareUpgrade('worker-capacity'));
  document
    .querySelector('[data-rare-upgrade="worker-drill"]')
    .addEventListener('click', () => buyArmoryRareUpgrade('worker-drill'));

  document.addEventListener('resourcesUpdated', syncArmoryUI);
  document.addEventListener('rareUpdated', syncArmoryUI);

  syncArmoryUI();
}
