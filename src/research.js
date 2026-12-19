import {
  gameState,
  flushSave,
  formatAmount,
  playTone,
  emitGameEvent,
  RARE_RESOURCE_META
} from './state.js';
import { syncMachineUI } from './machine.js';
import { syncArmoryUI } from './armory.js';
import { logPreset } from './chronicle.js';

const RESEARCH_PROJECTS = [
  {
    id: 'worker-training',
    title: 'Worker Training',
    desc: 'Open the Armory barracks to train workers and automate production',
    unlockKey: 'armory',
    actionLabel: 'Unlock Armory',
    cost: { heat: 10 },
    isVisible: () => gameState.unlocks.research,
    presetId: 'workerTrainingUnlock'
  },
  {
    id: 'station-assembly',
    title: 'Assembly Station',
    desc: 'Construct assembly line, expand worker capacity.',
    unlockKey: 'station',
    actionLabel: 'Unlock Station',
    cost: { heat: 25 },
    isVisible: () => gameState.unlocks.tank,
    presetId: 'stationUnlock'
  },
  {
    id: 'energy-cell',
    title: 'Mobilization',
    desc: 'Explore immediate area surrounding the machine',
    unlockKey: 'energy',
    actionLabel: 'Unlock Adventure',
    cost: { heat: 100 },
    isVisible: () => gameState.unlocks.armory && gameState.unlocks.tank,
    presetId: 'energyUnlock'
  },
  {
    id: 'catalyst-fluid',
    title: 'Catalyst Fluid',
    desc: 'Reactivate coolant conduits for higher worker productivity',
    unlockKey: 'fluid',
    actionLabel: 'Increase Worker Efficiency',
    cost: { heat: 500, tank: 50, station: 5 },
    isVisible: () => gameState.unlocks.station,
    presetId: 'fluidUnlock'
  },
  {
    id: 'equips-forge',
    title: 'Equips Forge',
    desc: 'Decode Slag schematics, Equip Item for fight.',
    unlockKey: 'equipsTab',
    actionLabel: 'Unlock Equips',
    cost: { slagShard: 1 },
    isVisible: () => gameState.discoveredRare.slagShard || gameState.rare.slagShard > 0,
    presetId: 'equipsUnlock'
  },
  {
    id: 'elixir-production',
    title: 'Elixir Production',
    desc: 'Unlock Elixir distillation below Energy Cell production in the Armory.',
    unlockKey: 'elixir',
    actionLabel: 'Unlock Elixir',
    cost: { emberCore: 3, materials: 5, slagShard: 1, tank: 50, station: 5 },
    isVisible: () => (gameState.clearedZones['ash-corridors'] || 0) >= 3,
    presetId: 'elixirUnlock'
  }
];

const resourcesBarEl = document.getElementById('research-resources-bar');
const activeListEl = document.getElementById('research-active-list');
const completedSectionEl = document.getElementById('research-completed-section');
const completedListEl = document.getElementById('research-completed-list');

let lastStructureKey = '';
let pendingCompletionId = null;
let completionAnimationTimer = null;
let pendingUnlockId = null;
let unlockLoadingTimer = null;

const RESEARCH_COMPLETION_ANIMATION_MS = 700;
const RESEARCH_UNLOCK_LOADING_MS = 2500;

function finishResearchCompletion(projectId) {
  if (pendingCompletionId !== projectId) return;

  pendingCompletionId = null;
  if (completionAnimationTimer !== null) {
    clearTimeout(completionAnimationTimer);
    completionAnimationTimer = null;
  }
  syncResearchUI();
}

function canAffordResearch(cost) {
  for (const [key, amount] of Object.entries(cost)) {
    if (key in gameState.rare) {
      if ((gameState.rare[key] || 0) < amount) return false;
    } else if ((gameState[key] || 0) < amount) {
      return false;
    }
  }
  return true;
}

function formatResearchCost(cost) {
  return Object.entries(cost)
    .map(([key, amount]) => {
      if (key in RARE_RESOURCE_META) return `${amount} ${RARE_RESOURCE_META[key].label}`;
      return `${amount} ${key.charAt(0).toUpperCase() + key.slice(1)}`;
    })
    .join(' · ');
}

function purchaseResearch(project) {
  if (pendingCompletionId || pendingUnlockId) return;
  if (gameState.unlocks[project.unlockKey]) return;
  if (!canAffordResearch(project.cost)) return;

  pendingUnlockId = project.id;
  syncResearchUI();
  unlockLoadingTimer = window.setTimeout(() => {
    pendingUnlockId = null;
    unlockLoadingTimer = null;
    completeResearchPurchase(project);
  }, RESEARCH_UNLOCK_LOADING_MS);
}

function completeResearchPurchase(project) {
  if (gameState.unlocks[project.unlockKey] || !canAffordResearch(project.cost)) {
    syncResearchUI();
    return;
  }

  const card = activeListEl
    ?.querySelector(`[data-research-btn="${project.id}"]`)
    ?.closest('.research-card');
  if (card && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    pendingCompletionId = project.id;
  }

  for (const [key, amount] of Object.entries(project.cost)) {
    if (key in gameState.rare) {
      gameState.rare[key] -= amount;
    } else {
      gameState[key] -= amount;
    }
  }

  gameState.unlocks[project.unlockKey] = true;
  if (project.presetId) {
    logPreset(project.presetId);
  }

  playTone(720, 0.08, 0.028);
  flushSave();
  syncMachineUI();
  syncArmoryUI();
  syncResearchUI();
  emitGameEvent('resourcesUpdated');
  emitGameEvent('rareUpdated');
}

export function syncResearchUI() {
  if (!activeListEl || !resourcesBarEl) return;

  const resourceParts = [`Heat: ${formatAmount(gameState.heat)}`];
  if (gameState.unlocks.tank) resourceParts.push(`Tank: ${formatAmount(gameState.tank)}`);
  if (gameState.unlocks.station) resourceParts.push(`Station: ${formatAmount(gameState.station)}`);
  if (gameState.unlocks.fluid) resourceParts.push(`Fluid: ${formatAmount(gameState.fluid)}`);
  if (gameState.unlocks.elixir) resourceParts.push(`Elixir: ${formatAmount(gameState.elixir)}`);
  for (const [key, meta] of Object.entries(RARE_RESOURCE_META)) {
    if (gameState.discoveredRare[key] || gameState.rare[key] > 0) {
      resourceParts.push(`${meta.label}: ${gameState.rare[key]}`);
    }
  }

  const barHtml = resourceParts.map((part) => `<span>${part}</span>`).join('<span aria-hidden="true">·</span>');
  if (resourcesBarEl.innerHTML !== barHtml) {
    resourcesBarEl.innerHTML = barHtml;
  }

  const available = RESEARCH_PROJECTS.filter((p) => !gameState.unlocks[p.unlockKey] && p.isVisible());
  const completed = RESEARCH_PROJECTS.filter((p) => gameState.unlocks[p.unlockKey]);

  const structureKey = `${available.map((p) => p.id).join(',')}|${completed.map((p) => p.id).join(',')}`;

  if (pendingUnlockId) {
    const button = activeListEl.querySelector(`[data-research-btn="${pendingUnlockId}"]`);
    if (button) {
      activeListEl.querySelectorAll('button[data-research-btn]').forEach((item) => {
        item.disabled = true;
      });
      const project = RESEARCH_PROJECTS.find((item) => item.id === pendingUnlockId);
      button.classList.add('research-button--loading');
      button.textContent = 'Unlocking...';
      button.setAttribute('aria-label', `Unlocking ${project?.title || 'research'}`);
      button.setAttribute('aria-busy', 'true');
      return;
    }

    pendingUnlockId = null;
    if (unlockLoadingTimer !== null) {
      clearTimeout(unlockLoadingTimer);
      unlockLoadingTimer = null;
    }
  }

  if (pendingCompletionId) {
    const completingId = pendingCompletionId;
    const card = activeListEl
      .querySelector(`[data-research-btn="${completingId}"]`)
      ?.closest('.research-card');
    if (card) {
      if (!card.classList.contains('research-card--completing')) {
        activeListEl.querySelectorAll('button[data-research-btn]').forEach((button) => {
          button.disabled = true;
        });
        card.style.setProperty('--research-card-height', `${card.getBoundingClientRect().height}px`);
        card.addEventListener(
          'animationend',
          (event) => {
            if (event.target === card && event.animationName === 'research-card-complete') {
              finishResearchCompletion(completingId);
            }
          },
          { once: true }
        );
        card.classList.add('research-card--completing');
        completionAnimationTimer = window.setTimeout(
          () => finishResearchCompletion(completingId),
          RESEARCH_COMPLETION_ANIMATION_MS + 250
        );
      }
      return;
    }

    pendingCompletionId = null;
  }

  if (structureKey !== lastStructureKey) {
    lastStructureKey = structureKey;
    activeListEl.innerHTML = '';

    if (available.length === 0) {
      const emptyMsg = document.createElement('p');
      emptyMsg.className = 'research-empty';
      emptyMsg.textContent = 'No new schematics available. Continue producing and exploring deeper sectors.';
      activeListEl.appendChild(emptyMsg);
    } else {
      for (const project of available) {
        const card = document.createElement('article');
        card.className = 'research-card';

        const body = document.createElement('div');
        body.className = 'research-card-body';
        body.innerHTML = `
          <div class="research-title-row">
            <span class="research-name">${project.title}</span>
            <span class="research-action">${project.actionLabel}</span>
          </div>
          <p class="research-desc">${project.desc}</p>
        `;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-primary';
        btn.dataset.researchBtn = project.id;
        btn.textContent = formatResearchCost(project.cost);
        btn.setAttribute('aria-label', `${project.actionLabel}: ${formatResearchCost(project.cost)}`);
        btn.disabled = !canAffordResearch(project.cost);
        btn.addEventListener('click', () => purchaseResearch(project));

        card.append(body, btn);
        activeListEl.appendChild(card);
      }
    }

    if (completedSectionEl && completedListEl) {
      completedSectionEl.classList.toggle('hidden', completed.length === 0);
      completedListEl.innerHTML = '';
      for (const project of completed) {
        const li = document.createElement('li');
        li.className = 'research-completed-item';
        li.innerHTML = `
          <span>${project.title}</span>
          <span class="tabular-nums">Unlocked · ${formatResearchCost(project.cost)}</span>
        `;
        completedListEl.appendChild(li);
      }
    }
  } else {
    for (const project of available) {
      const btn = activeListEl.querySelector(`[data-research-btn="${project.id}"]`);
      if (btn) {
        if (btn.classList.contains('research-button--loading')) {
          btn.classList.remove('research-button--loading');
          btn.removeAttribute('aria-busy');
          btn.textContent = formatResearchCost(project.cost);
          btn.setAttribute('aria-label', `${project.actionLabel}: ${formatResearchCost(project.cost)}`);
        }
        btn.disabled = !canAffordResearch(project.cost);
      }
    }
  }
}

export function resetResearchRuntime() {
  pendingUnlockId = null;
  if (unlockLoadingTimer !== null) {
    clearTimeout(unlockLoadingTimer);
    unlockLoadingTimer = null;
  }
  pendingCompletionId = null;
  if (completionAnimationTimer !== null) {
    clearTimeout(completionAnimationTimer);
    completionAnimationTimer = null;
  }
  lastStructureKey = '';
  syncResearchUI();
}

export function initResearch() {
  document.addEventListener('resourcesUpdated', syncResearchUI);
  document.addEventListener('rareUpdated', syncResearchUI);
  syncResearchUI();
}
