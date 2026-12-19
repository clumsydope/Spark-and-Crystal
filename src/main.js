import { gameState, saveState, flushSave, resetState } from './state.js';
import {
  initChronicle,
  dismissDialog,
  isDialogOpen,
  markChronicleRead,
  clearChronicleHighlights,
  renderChronicleLog,
  resetChronicleRuntime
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
  isBattleSceneOpen,
  resetAdventureRuntime
} from './adventure.js';

const bottomTabButtons = document.querySelectorAll('[data-bottom-tab]');
const bottomViews = document.querySelectorAll('.bottom-view');
const craftTabButtons = document.querySelectorAll('[data-craft-tab]');
const craftPanels = document.querySelectorAll('.craft-panel');
const adventureTabButtons = document.querySelectorAll('[data-adventure-tab]');
const adventurePanels = document.querySelectorAll('.adventure-panel');

const restartJourneyBtn = document.getElementById('restart-journey-btn');
const resetConfirmBackdrop = document.getElementById('reset-confirm-backdrop');
const resetCancelBtn = document.getElementById('reset-cancel-btn');
const resetConfirmBtn = document.getElementById('reset-confirm-btn');
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const saveIndicator = document.getElementById('save-indicator');
const saveAndExitBtn = document.getElementById('save-and-exit-btn');
const saveExitConfirmBackdrop = document.getElementById('save-exit-confirm-backdrop');
const saveExitCancelBtn = document.getElementById('save-exit-cancel-btn');
const saveExitConfirmBtn = document.getElementById('save-exit-confirm-btn');
let saveIndicatorTimer = null;

function applyTheme() {
  const isLight = gameState.theme === 'light';
  document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
  if (themeToggleBtn) {
    themeToggleBtn.setAttribute('aria-pressed', String(isLight));
    themeToggleBtn.setAttribute(
      'aria-label',
      isLight ? 'Switch to Dark Mode' : 'Switch to Light Mode'
    );
    const labelEl = themeToggleBtn.querySelector('.theme-toggle-label');
    if (labelEl) {
      labelEl.textContent = isLight ? 'Dark Mode' : 'Light Mode';
    }
  }
}

function setupThemeToggle() {
  applyTheme();
  if (!themeToggleBtn) return;
  themeToggleBtn.addEventListener('click', () => {
    const nextTheme = gameState.theme === 'light' ? 'dark' : 'light';
    gameState.theme = nextTheme;
    try {
      localStorage.setItem('ember_alloy_theme', nextTheme);
    } catch {
      // Ignore storage errors
    }
    applyTheme();
  });
}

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
  if (gameState.activeBottomTab === 'chronicle-view' && targetId !== 'chronicle-view') {
    clearChronicleHighlights();
  }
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

function isResetDialogOpen() {
  return Boolean(resetConfirmBackdrop && !resetConfirmBackdrop.classList.contains('hidden'));
}

function isSaveExitDialogOpen() {
  return Boolean(saveExitConfirmBackdrop && !saveExitConfirmBackdrop.classList.contains('hidden'));
}

function openSaveExitDialog() {
  if (!saveExitConfirmBackdrop) return;
  saveExitConfirmBackdrop.classList.remove('hidden');
  if (saveExitCancelBtn) saveExitCancelBtn.focus();
}

function closeSaveExitDialog() {
  if (!saveExitConfirmBackdrop) return;
  saveExitConfirmBackdrop.classList.add('hidden');
}

function openResetDialog() {
  if (!resetConfirmBackdrop) return;
  resetConfirmBackdrop.classList.remove('hidden');
  if (resetCancelBtn) resetCancelBtn.focus();
}

function closeResetDialog() {
  if (!resetConfirmBackdrop) return;
  resetConfirmBackdrop.classList.add('hidden');
}

function performFullReset() {
  closeResetDialog();
  resetState();
  applyTheme();
  resetAdventureRuntime();
  resetMachineRuntime();
  resetArmoryRuntime();
  resetResearchRuntime();
  resetChronicleRuntime();
  setCraftTab('machine-tab');
  setAdventureTab('adventure-stats-tab');
  setBottomTab('craft-view');
}

function setupRestartControl() {
  if (restartJourneyBtn) {
    restartJourneyBtn.addEventListener('click', openResetDialog);
  }
  if (resetCancelBtn) {
    resetCancelBtn.addEventListener('click', closeResetDialog);
  }
  if (resetConfirmBtn) {
    resetConfirmBtn.addEventListener('click', performFullReset);
  }
  if (resetConfirmBackdrop) {
    resetConfirmBackdrop.addEventListener('click', (event) => {
      if (event.target === resetConfirmBackdrop) {
        closeResetDialog();
      }
    });
  }
}

function saveAndExitToHome() {
  flushSave();
  window.close();

  // window.close() is ignored for tabs not opened by script in many browsers.
  window.setTimeout(() => {
    window.location.replace('about:blank');
  }, 100);
}

function setupSaveAndExitControl() {
  if (saveAndExitBtn) {
    saveAndExitBtn.addEventListener('click', openSaveExitDialog);
  }
  if (saveExitCancelBtn) {
    saveExitCancelBtn.addEventListener('click', closeSaveExitDialog);
  }
  if (saveExitConfirmBtn) {
    saveExitConfirmBtn.addEventListener('click', () => {
      closeSaveExitDialog();
      saveAndExitToHome();
    });
  }
  if (saveExitConfirmBackdrop) {
    saveExitConfirmBackdrop.addEventListener('click', (event) => {
      if (event.target === saveExitConfirmBackdrop) {
        closeSaveExitDialog();
      }
    });
  }
}

function setupKeyboardShortcuts() {
  document.addEventListener('keydown', (event) => {
    if (isSaveExitDialogOpen()) {
      if (event.code === 'Escape') {
        event.preventDefault();
        closeSaveExitDialog();
      }
      return;
    }

    if (isResetDialogOpen()) {
      if (event.code === 'Escape') {
        event.preventDefault();
        closeResetDialog();
      }
      return;
    }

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

setupThemeToggle();
initChronicle();
initMachine();
initArmory();
initResearch();
initAdventure();
setupNavigation();
setupRestartControl();
setupSaveAndExitControl();
setupKeyboardShortcuts();
