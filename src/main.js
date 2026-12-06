import { gameState, saveState } from './state.js';
import {
  initChronicle,
  dismissDialog,
  isDialogOpen,
  markChronicleRead,
  renderChronicleLog,
  logChronicle
} from './chronicle.js';
import {
  initMachine,
  syncMachineUI,
  triggerHeatGenerate,
  triggerTankGenerate
} from './machine.js';
import { initArmory, syncArmoryUI } from './armory.js';
import { initResearch, syncResearchUI } from './research.js';
import {
  initAdventure,
  syncAdventureUI,
  isBattleSceneOpen
} from './adventure.js';

const bottomTabButtons = document.querySelectorAll('[data-bottom-tab]');
const bottomViews = document.querySelectorAll('.bottom-view');
const craftTabButtons = document.querySelectorAll('[data-craft-tab]');
const craftPanels = document.querySelectorAll('.craft-panel');
const adventureTabButtons = document.querySelectorAll('[data-adventure-tab]');
const adventurePanels = document.querySelectorAll('.adventure-panel');

const restartJourneyBtn = document.getElementById('restart-journey-btn');
const saveIndicator = document.getElementById('save-indicator');
let saveIndicatorTimer = null;

document.addEventListener('gameSaved', () => {
  saveIndicator.textContent = 'Saved';
  saveIndicator.classList.add('visible');
  if (saveIndicatorTimer !== null) clearTimeout(saveIndicatorTimer);
  saveIndicatorTimer = setTimeout(() => {
    saveIndicator.classList.remove('visible');
    saveIndicatorTimer = null;
  }, 2000);
});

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

function setupRestartControl() {
  restartJourneyBtn.addEventListener('click', () => {
    logChronicle('Restart not available finish the game first', 'important');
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
setupRestartControl();
setupKeyboardShortcuts();
