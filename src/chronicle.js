import { gameState, saveState, playTone } from './state.js';
import chroniclePresets from './chronicle.json';

const backdrop = document.getElementById('story-dialog-backdrop');
const messageEl = document.getElementById('story-dialog-message');
const continueBtn = document.getElementById('story-dialog-continue');
const chronicleListEl = document.getElementById('chronicle-log');
const chronicleTabBtn = document.querySelector('[data-bottom-tab="chronicle-view"]');

const dialogQueue = [];
let dialogOpen = false;

function formatElapsedTime(timestamp) {
  const seconds = Math.max(0, Math.floor((timestamp - gameState.startedAt) / 1000));
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function interpolateTemplate(template, params = {}) {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : `{${key}}`
  );
}

function resolvePreset(id) {
  const importantHit = chroniclePresets.important.find((entry) => entry.id === id);
  if (importantHit) return { type: 'important', text: importantHit.text };

  const normalHit = chroniclePresets.normal.find((entry) => entry.id === id);
  if (normalHit) return { type: 'normal', text: normalHit.text };

  return null;
}

export function updateChronicleTabBadge() {
  if (!chronicleTabBtn) return;
  if (gameState.chronicleUnread > 0 && gameState.activeBottomTab !== 'chronicle-view') {
    chronicleTabBtn.textContent = `Chronicle (${gameState.chronicleUnread})`;
  } else {
    chronicleTabBtn.textContent = 'Chronicle';
  }
}

function flashChronicleTab() {
  if (!chronicleTabBtn || gameState.activeBottomTab === 'chronicle-view') return;
  chronicleTabBtn.classList.remove('flash');
  void chronicleTabBtn.offsetWidth;
  chronicleTabBtn.classList.add('flash');
}

export function markChronicleRead() {
  if (gameState.chronicleUnread !== 0) {
    gameState.chronicleUnread = 0;
    saveState();
  }
  if (chronicleTabBtn) {
    chronicleTabBtn.classList.remove('flash');
  }
  updateChronicleTabBadge();
}

export function renderChronicleLog() {
  if (!chronicleListEl) return;
  chronicleListEl.innerHTML = '';

  const entries = [...gameState.chronicleEntries].reverse();
  if (entries.length === 0) {
    const emptyItem = document.createElement('li');
    emptyItem.className = 'chronicle-entry';
    emptyItem.innerHTML = `
      <span class="chronicle-meta">00:00</span>
      <p class="chronicle-text">Silence hangs over the dormant chamber.</p>
    `;
    chronicleListEl.appendChild(emptyItem);
    return;
  }

  for (const entry of entries) {
    const li = document.createElement('li');
    li.className = `chronicle-entry${entry.type === 'important' ? ' important' : ''}`;

    const meta = document.createElement('span');
    meta.className = 'chronicle-meta';
    meta.textContent = formatElapsedTime(entry.time);

    const text = document.createElement('p');
    text.className = 'chronicle-text';
    text.textContent = entry.text;

    li.append(meta, text);
    chronicleListEl.appendChild(li);
  }
}

export function logChronicle(text, type = 'normal') {
  const duplicate = gameState.chronicleEntries.some((item) => item.text === text);
  if (duplicate) return;

  const messageType = type === 'important' ? 'important' : 'normal';

  gameState.chronicleEntries.push({
    time: Date.now(),
    type: messageType,
    text
  });

  if (gameState.activeBottomTab !== 'chronicle-view') {
    gameState.chronicleUnread += 1;
  }

  saveState();
  renderChronicleLog();
  updateChronicleTabBadge();

  if (messageType === 'important') {
    dialogQueue.push({ text });
    showNextDialog();
  } else {
    flashChronicleTab();
  }
}

export function logPreset(id, params = {}) {
  const preset = resolvePreset(id);
  if (!preset) return;
  logChronicle(interpolateTemplate(preset.text, params), preset.type);
}

function showNextDialog() {
  if (dialogOpen || dialogQueue.length === 0) return;
  const next = dialogQueue.shift();
  dialogOpen = true;
  messageEl.textContent = next.text;
  backdrop.classList.remove('hidden');
  continueBtn.focus();
  playTone(320, 0.09, 0.02);
}

export function dismissDialog() {
  if (!dialogOpen) return;
  dialogOpen = false;
  backdrop.classList.add('hidden');
  playTone(480, 0.04, 0.015);
  showNextDialog();
}

export function isDialogOpen() {
  return dialogOpen;
}

export function initChronicle() {
  continueBtn.addEventListener('click', dismissDialog);

  renderChronicleLog();
  updateChronicleTabBadge();

  if (!gameState.unlocks.introDialogShown) {
    gameState.unlocks.introDialogShown = true;
    saveState();
    logPreset('awake');
  }
}
