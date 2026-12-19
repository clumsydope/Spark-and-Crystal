import { gameState, saveState, playTone, getPlaytimeMs } from './state.js';
import chroniclePresets from './chronicle.json';

const backdrop = document.getElementById('story-dialog-backdrop');
const messageEl = document.getElementById('story-dialog-message');
const continueBtn = document.getElementById('story-dialog-continue');
const chronicleListEl = document.getElementById('chronicle-log');
const chronicleTabBtn = document.querySelector('[data-bottom-tab="chronicle-view"]');

const dialogQueue = [];
let dialogOpen = false;

function formatPlaytimeDuration(entry) {
  const durationMs =
    typeof entry.playtimeMs === 'number' && entry.playtimeMs >= 0
      ? entry.playtimeMs
      : Math.max(0, (entry.time ?? gameState.startedAt) - gameState.startedAt);
  const totalMinutes = Math.max(0, Math.floor(durationMs / 60000));
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mins = String(totalMinutes % 60).padStart(2, '0');
  return `${hours}:${mins}`;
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

export function clearChronicleHighlights() {
  let changed = false;
  for (const entry of gameState.chronicleEntries) {
    if (entry.highlighted) {
      entry.highlighted = false;
      changed = true;
    }
  }
  if (!changed) return;

  saveState();
  renderChronicleLog();
}

export function getCurrentChapterName() {
  if ((gameState.clearedZones?.['shattered-reactor'] || 0) >= 1) return 'The Core';
  if ((gameState.clearedZones?.['ash-corridors'] || 0) >= 3 || gameState.unlocks.elixir) return 'Deep Ruins';
  if (gameState.unlocks.adventure || gameState.unlocks.equipsTab) return 'Expedition';
  if (gameState.unlocks.armory || gameState.unlocks.firstWorker) return 'Workforce';
  if (gameState.unlocks.heatDetails || gameState.unlocks.tank) return 'First Spark';
  return 'Awakening';
}

function getEntryDay(timestamp) {
  return Math.max(0, Math.floor((timestamp - gameState.startedAt) / 86400000));
}

export function renderChronicleLog() {
  if (!chronicleListEl) return;
  chronicleListEl.innerHTML = '';

  const entries = gameState.chronicleEntries;
  if (entries.length === 0) {
    const dayHeader = document.createElement('li');
    dayHeader.className = 'chronicle-day-header';
    dayHeader.textContent = 'Day 0';
    chronicleListEl.appendChild(dayHeader);

    const emptyItem = document.createElement('li');
    emptyItem.className = 'chronicle-entry';
    emptyItem.innerHTML = `
      <span class="chronicle-chapter">Awakening,</span>
      <span class="chronicle-meta tabular-nums">00:00 :</span>
      <p class="chronicle-text">Silence hangs over the dormant chamber.</p>
    `;
    chronicleListEl.appendChild(emptyItem);
    return;
  }

  let prevDay = null;
  let prevChapter = null;

  for (const entry of entries) {
    const day = getEntryDay(entry.time);
    const chapter = entry.chapter || 'Awakening';
    const isNewDay = prevDay === null || day !== prevDay;
    const isSameChapter = !isNewDay && chapter === prevChapter;

    if (isNewDay) {
      const dayHeader = document.createElement('li');
      dayHeader.className = `chronicle-day-header${prevDay !== null ? ' has-divider' : ''}`;
      dayHeader.textContent = `Day ${day}`;
      chronicleListEl.appendChild(dayHeader);
    }

    const li = document.createElement('li');
    li.className = `chronicle-entry${
      isSameChapter ? ' same-chapter' : isNewDay ? ' chapter-start' : ' new-chapter'
    }${entry.type === 'important' ? ' important' : ''}${entry.highlighted ? ' highlighted' : ''}`;

    const chapterEl = document.createElement('span');
    chapterEl.className = 'chronicle-chapter';
    chapterEl.textContent = isSameChapter ? '' : `${chapter},`;

    const meta = document.createElement('span');
    meta.className = 'chronicle-meta tabular-nums';
    meta.textContent = `${formatPlaytimeDuration(entry)} :`;

    const text = document.createElement('p');
    text.className = 'chronicle-text';
    text.textContent = entry.text;

    li.append(chapterEl, meta, text);
    chronicleListEl.appendChild(li);

    prevDay = day;
    prevChapter = chapter;
  }
}

export function logChronicle(text, type = 'normal') {
  const duplicate = gameState.chronicleEntries.some((item) => item.text === text);
  if (duplicate) return;

  const messageType = type === 'important' ? 'important' : 'normal';

  gameState.chronicleEntries.push({
    time: Date.now(),
    playtimeMs: getPlaytimeMs(),
    chapter: getCurrentChapterName(),
    type: messageType,
    highlighted: true,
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

export function resetChronicleRuntime() {
  dialogQueue.length = 0;
  dialogOpen = false;
  backdrop.classList.add('hidden');
  renderChronicleLog();
  updateChronicleTabBadge();
  if (!gameState.unlocks.introDialogShown) {
    gameState.unlocks.introDialogShown = true;
    saveState();
    logPreset('awake');
  }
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
