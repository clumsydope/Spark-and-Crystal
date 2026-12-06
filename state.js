// ================================
// SAVE SYSTEM (throttled)
// ================================
const SAVE_THROTTLE = 180000;

let saveTimerId = null;
let saveDirty = false;

function writeSave(forced) {
  saveTimerId = null;
  if (!saveDirty) return;
  saveDirty = false;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(gameState));
    if (forced) {
      document.dispatchEvent(new CustomEvent('gameSaved'));
    }
  } catch {
    // Ignore storage quota errors
    saveDirty = true; // keep dirty so the next attempt retries
  }
}

// Throttled: marks state dirty and schedules at most one write per interval
export function saveState() {
  saveDirty = true;
  if (saveTimerId === null) {
    saveTimerId = setTimeout(() => writeSave(false), SAVE_THROTTLE);
  }
}

// Immediate write, for milestones and page exit
export function flushSave() {
  if (saveTimerId !== null) {
    clearTimeout(saveTimerId);
    saveTimerId = null;
  }
  saveDirty = true;
  writeSave(true);
}

export function resetState() {
  if (saveTimerId !== null) {
    clearTimeout(saveTimerId);
    saveTimerId = null;
  }
  saveDirty = false;
  gameState = createInitialState();
  flushSave();
}

// Flush when the tab is hidden, backgrounded (mobile), or closed
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushSave();
});
window.addEventListener('pagehide', flushSave);