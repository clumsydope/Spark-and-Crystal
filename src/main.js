import { gameState, saveState, resetState } from './state.js';
import {
  initChronicle,
  dismissDialog,
  isDialogOpen,
  markChronicleRead,
  renderChronicleLog,
  updateChronicleTabBadge
} from './chronicle.js';
import {
  initMachine,
  syncMachineUI,
  triggerHeatGenerate,
  triggerTankGenerate,
  resetMachineRuntime
} from './machine.js';
import { initArmory, syncArmoryUI, resetArmoryRuntime } from './armory.js';
import { initResearch, syncResearchUI, resetResearchRuntime } from './research.js';
import {
  initAdventure,
  syncAdventureUI,
  resetAdventureRuntime,
  isBattleSceneOpen
} from './adventure.js';

const bottomTabButtons = document.querySelectorAll('[data-bottom-tab]');
const bottomViews = document.querySelectorAll('.bottom-view');
const craftTabButtons = document.querySelectorAll('[data-craft-tab]');
const craftPanels = document.querySelectorAll('.craft-panel');
const adventureTabButtons = document.querySelectorAll('[data-adventure-tab]');
const adventurePanels = document.querySelectorAll('.adventure-panel');

const resetSaveBtn = document.getElementById('reset-save-btn');
const resetConfirmBar = document.getElementById('reset-confirm-bar');
const resetConfirmYes = document.getElementById('reset-confirm-yes');
const resetConfirmNo = document.getElementById('reset-confirm-no');

function setBottomTab(targetId) {
  gameState.activeBottomTab = targetId;
  saveState();

  bottomTabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.bottomTab === targetId);
  });

  bottomViews.forEach((view) => {
    view.classList.toggle('hidden', view.id !== targetId);
  });

  if (targetId === 'chronicle-view') {
    markChronicleRead();
    renderChronicleLog();
  } else if (targetId === 'adventure-view') {
    syncAdventureUI();
  } else if (targetId === 'research-view') {
    syncResearchUI();
  } else if (targetId === 'craft-view') {
    syncMachineUI();
    syncArmoryUI();
  }
}

function setCraftTab(targetId) {
  gameState.activeCraftTab = targetId;
  saveState();

  craftTabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.craftTab === targetId);
  });

  craftPanels.forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== targetId);
  });
}

function setAdventureTab(targetId) {
  gameState.activeAdventureTab = targetId;
  saveState();

  adventureTabButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.adventureTab === targetId);
  });

  adventurePanels.forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== targetId);
  });

  syncAdventureUI();
}

function setupNavigation() {
  bottomTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => setBottomTab(btn.dataset.bottomTab));
  });

  craftTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => setCraftTab(btn.dataset.craftTab));
  });

  adventureTabButtons.forEach((btn) => {
    btn.addEventListener('click', () => setAdventureTab(btn.dataset.adventureTab));
  });

  const initialBottom =
    (gameState.activeBottomTab === 'adventure-view' && !gameState.unlocks.adventure) ||
    (gameState.activeBottomTab === 'research-view' && !gameState.unlocks.research)
      ? 'craft-view'
      : gameState.activeBottomTab;
  const initialCraft =
    gameState.activeCraftTab === 'armory-tab' && !gameState.unlocks.armory
      ? 'machine-tab'
      : gameState.activeCraftTab;
  const initialAdventure =
    gameState.activeAdventureTab === 'adventure-equips-tab' && !gameState.unlocks.equipsTab
      ? 'adventure-stats-tab'
      : gameState.activeAdventureTab || 'adventure-stats-tab';

  setCraftTab(initialCraft);
  setAdventureTab(initialAdventure);
  setBottomTab(initialBottom);
}

function setupResetControls() {
  resetSaveBtn.addEventListener('click', () => {
    resetSaveBtn.classList.add('hidden');
    resetConfirmBar.classList.remove('hidden');
  });

  resetConfirmNo.addEventListener('click', () => {
    resetConfirmBar.classList.add('hidden');
    resetSaveBtn.classList.remove('hidden');
  });

  resetConfirmYes.addEventListener('click', () => {
    resetConfirmBar.classList.add('hidden');
    resetSaveBtn.classList.remove('hidden');
    resetState();
    resetMachineRuntime();
    resetArmoryRuntime();
    resetResearchRuntime();
    resetAdventureRuntime();
    setCraftTab('machine-tab');
    setAdventureTab('adventure-stats-tab');
    setBottomTab('craft-view');
    updateChronicleTabBadge();
    initChronicle();
  });
}

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (event) => {
    if (isDialogOpen()) {
      if (event.code === 'Enter' || event.code === 'Space') {
        event.preventDefault();
        dismissDialog();
      }
      return;
    }

    if (isBattleSceneOpen()) {
      return;
    }

    if (gameState.activeBottomTab !== 'craft-view' || gameState.activeCraftTab !== 'machine-tab') {
      return;
    }

    if (event.code === 'Space') {
      const heatBtn = document.querySelector('[data-resource="heat"] [data-action="generate"]');
      if (heatBtn && !heatBtn.disabled && document.activeElement?.tagName !== 'BUTTON') {
        event.preventDefault();
        triggerHeatGenerate();
      }
    } else if (event.code === 'KeyT') {
      triggerTankGenerate();
    }
  });
}

initChronicle();
initMachine();
initArmory();
initResearch();
initAdventure();
setupNavigation();
setupResetControls();
setupKeyboardShortcuts();
