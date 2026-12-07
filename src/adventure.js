import {
  gameState,
  saveState,
  flushSave,
  formatAmount,
  formatSeconds,
  playTone,
  emitGameEvent,
  RARE_RESOURCE_META
} from './state.js';
import { GEAR_CATALOG, getPlayerCombatStats } from './armory.js';
import {
  grantRareResource,
  syncMachineUI,
  checkProgressionUnlocks,
  getEffectiveEnergyTime
} from './machine.js';
import { logPreset, isDialogOpen } from './chronicle.js';

const ZONES = [
  {
    id: 'ash-corridors',
    name: 'Ash Corridors',
    energyCost: 1,
    unlockText: 'Open',
    requiredPrevZone: null,
    requiredClears: 0,
    enemyIntervalMs: 2200,
    enemies: [
      {
        name: 'Rusted Sentinel',
        maxHp: 28,
        atk: 5,
        def: 0,
        drops: [
          { type: 'slagShard', min: 1, max: 2 },
          { type: 'materials', min: 1, max: 1 }
        ]
      },
      {
        name: 'Cinder Hound',
        maxHp: 34,
        atk: 6,
        def: 1,
        drops: [
          { type: 'slagShard', min: 1, max: 2 },
          { type: 'materials', min: 1, max: 1 }
        ]
      },
      {
        name: 'Slag Crawler',
        maxHp: 42,
        atk: 7,
        def: 1,
        drops: [
          { type: 'slagShard', min: 2, max: 3 },
          { type: 'materials', min: 1, max: 1 }
        ]
      }
    ]
  },
  {
    id: 'hidden-lab',
    name: 'Hidden Lab',
    energyCost: 3,
    unlockText: 'Requires 3 Ash Corridors clears',
    requiredPrevZone: 'ash-corridors',
    requiredClears: 3,
    enemyIntervalMs: 1950,
    bossThreshold: 6,
    enemies: [
      {
        name: 'Android bug',
        maxHp: 85,
        atk: 12,
        def: 2,
        drops: [{ type: 'materials', min: 3, max: 3 }],
        dropChoices: [
          [{ type: 'emberCore', min: 2, max: 2 }],
          [{ type: 'slagShard', min: 2, max: 2 }],
          [
            { type: 'emberCore', min: 1, max: 1 },
            { type: 'slagShard', min: 1, max: 1 }
          ]
        ]
      },
      {
        name: 'Security sentry',
        maxHp: 105,
        atk: 14,
        def: 3,
        drops: [{ type: 'materials', min: 3, max: 3 }],
        dropChoices: [
          [{ type: 'emberCore', min: 2, max: 2 }],
          [{ type: 'slagShard', min: 2, max: 2 }],
          [
            { type: 'emberCore', min: 1, max: 1 },
            { type: 'slagShard', min: 1, max: 1 }
          ]
        ]
      },
      {
        name: 'Ruthles Roomba',
        maxHp: 125,
        atk: 16,
        def: 4,
        drops: [{ type: 'materials', min: 3, max: 3 }],
        dropChoices: [
          [{ type: 'emberCore', min: 2, max: 2 }],
          [{ type: 'slagShard', min: 2, max: 2 }],
          [
            { type: 'emberCore', min: 1, max: 1 },
            { type: 'slagShard', min: 1, max: 1 }
          ]
        ]
      }
    ],
    boss: {
      name: 'Robot Arm revenge',
      isBoss: true,
      maxHp: 220,
      atk: 20,
      def: 5,
      drops: [
        { type: 'materials', min: 5, max: 5 },
        { type: 'emberCore', min: 3, max: 3 },
        { type: 'slagShard', min: 3, max: 3 }
      ]
    }
  },
  {
    id: 'cooling-shafts',
    name: 'Cooling Shafts',
    energyCost: 2,
    unlockText: 'Requires 3 Ash Corridors clears',
    requiredPrevZone: 'ash-corridors',
    requiredClears: 3,
    enemyIntervalMs: 2000,
    enemies: [
      {
        name: 'Frost Automaton',
        maxHp: 75,
        atk: 11,
        def: 2,
        drops: [
          { type: 'slagShard', min: 1, max: 2 },
          { type: 'emberCore', min: 1, max: 1 },
          { type: 'materials', min: 3, max: 3 }
        ]
      },
      {
        name: 'Valve Stalker',
        maxHp: 90,
        atk: 13,
        def: 3,
        drops: [
          { type: 'emberCore', min: 1, max: 2 },
          { type: 'materials', min: 3, max: 3 }
        ]
      },
      {
        name: 'Turbine Warden',
        maxHp: 115,
        atk: 15,
        def: 4,
        drops: [
          { type: 'emberCore', min: 2, max: 2 },
          { type: 'materials', min: 3, max: 3 }
        ]
      }
    ]
  },
  {
    id: 'shattered-reactor',
    name: 'Shattered Reactor',
    energyCost: 4,
    unlockText: 'Requires 4 Cooling Shafts clears',
    requiredPrevZone: 'cooling-shafts',
    requiredClears: 4,
    enemyIntervalMs: 1850,
    enemies: [
      {
        name: 'Arc Wraith',
        maxHp: 170,
        atk: 21,
        def: 5,
        drops: [
          { type: 'emberCore', min: 2, max: 3 },
          { type: 'voidAlloy', min: 1, max: 1 }
        ]
      },
      {
        name: 'Obsidian Golem',
        maxHp: 210,
        atk: 24,
        def: 7,
        drops: [{ type: 'voidAlloy', min: 1, max: 2 }]
      },
      {
        name: 'Core Leviathan',
        maxHp: 260,
        atk: 28,
        def: 8,
        drops: [{ type: 'voidAlloy', min: 2, max: 3 }]
      }
    ]
  },
  {
    id: 'deep-vault',
    name: 'Deep Vault',
    energyCost: 7,
    unlockText: 'Requires 5 Shattered Reactor clears',
    requiredPrevZone: 'shattered-reactor',
    requiredClears: 5,
    enemyIntervalMs: 1700,
    enemies: [
      {
        name: 'Vault Custodian',
        maxHp: 340,
        atk: 34,
        def: 10,
        drops: [
          { type: 'voidAlloy', min: 2, max: 2 },
          { type: 'aetherCrystal', min: 1, max: 1 }
        ]
      },
      {
        name: 'Chrono Sentinel',
        maxHp: 420,
        atk: 40,
        def: 12,
        drops: [{ type: 'aetherCrystal', min: 1, max: 2 }]
      },
      {
        name: 'Aether Archon',
        maxHp: 520,
        atk: 46,
        def: 14,
        drops: [{ type: 'aetherCrystal', min: 2, max: 3 }]
      }
    ]
  }
];

const combat = {
  sceneOpen: false,
  inBattle: false,
  outcome: null, // 'victory' | 'defeat' | null
  playerHp: 50,
  playerMaxHp: 50,
  playerArmorHp: 0,
  playerMaxArmorHp: 0,
  armorRegenRate: 0,
  armorRegenCooldownMs: 10000,
  armorZeroCooldownUntil: 0,
  lastTickAt: 0,
  surgeCharge: 0,
  enemy: null,
  enemyHp: 0,
  enemyAttackStartedAt: 0,
  nextEnemyAttackAt: 0,
  cooldowns: {},
  retreatExpanded: false,
  statusText: '',
  statusTone: 'normal',
  victoryText: '',
  enemyAttackLog: []
};

let battleTickId = null;
let enemyBarRafId = null;

// Adventure header & Stats/Equips DOM
const energyBadgeEl = document.getElementById('adventure-energy-badge');
const rareWalletEl = document.getElementById('adventure-rare-wallet');
const statsContentEl = document.getElementById('adventure-stats-content');
const loadoutSummaryEl = document.getElementById('armory-loadout-summary');
const equipsResourcesBarEl = document.getElementById('equips-resources-bar');
const gearListEl = document.getElementById('armory-gear-list');

// Sector Staging DOM
const zoneListEl = document.getElementById('zone-list');
const stagingZoneTitleEl = document.getElementById('staging-zone-title');
const stagingZoneMetaEl = document.getElementById('staging-zone-meta');
const playerStatsEl = document.getElementById('player-stats-label');
const playerHpBar = document.getElementById('player-hp-bar');
const playerHpText = document.getElementById('player-hp-text');
const playerEquipEl = document.getElementById('player-equip-text');
const enemyNameEl = document.getElementById('enemy-name');
const enemyStatsEl = document.getElementById('enemy-stats-label');
const enemyIntentEl = document.getElementById('enemy-intent-text');
const enemyLootEl = document.getElementById('enemy-loot-text');
const engageBtn = document.getElementById('battle-engage-btn');
const combatFeedEl = document.getElementById('combat-feed');

// Full-Screen Battle Scene DOM
const battleSceneEl = document.getElementById('battle-fullscreen-scene');
const fsZoneNameEl = document.getElementById('fs-zone-name');
const fsEnemyNameEl = document.getElementById('fs-enemy-name');
const fsEnemyMetaEl = document.getElementById('fs-enemy-meta');
const fsPlayerStatsEl = document.getElementById('fs-player-stats');
const fsPlayerHpMeter = document.getElementById('fs-player-hp-meter');
const fsPlayerHpBar = document.getElementById('fs-player-hp-bar');
const fsPlayerHpText = document.getElementById('fs-player-hp-text');
const fsPlayerArmorMeter = document.getElementById('fs-player-armor-meter');
const fsPlayerArmorBar = document.getElementById('fs-player-armor-bar');
const fsPlayerArmorText = document.getElementById('fs-player-armor-text');
const fsPlayerGearEl = document.getElementById('fs-player-gear');
const fsEnemyHpMeter = document.getElementById('fs-enemy-hp-meter');
const fsEnemyHpFill = document.getElementById('fs-enemy-hp-fill');
const fsEnemyHpLabel = document.getElementById('fs-enemy-hp-label');
const fsEnemyAttackBar = document.getElementById('fs-enemy-attack-bar');
const fsCombatStatusEl = document.getElementById('fs-combat-status');
const fsOutcomeActionsEl = document.getElementById('fs-outcome-actions');
const fsAgainBtn = document.getElementById('fs-again-btn');
const fsExitBtn = document.getElementById('fs-exit-btn');
const fsButtonGridEl = document.getElementById('fs-button-grid');
const fsEnemyAttackDockEl = document.getElementById('battle-enemy-attack-dock');
const fsEnemyAttackLogEl = document.getElementById('fs-enemy-attack-log');
const fsVictoryOverlayEl = document.getElementById('fs-victory-overlay');
const fsVictoryMessageEl = document.getElementById('fs-victory-message');

// Collapsible Bottom-Right Retreat Control
const retreatDockEl = document.getElementById('battle-retreat-dock');
const retreatToggleEl = document.getElementById('battle-retreat-toggle');
const retreatBtn = document.getElementById('battle-retreat-btn');

// Uploaded Battle Audio
const punchSound = document.getElementById('punch-sound');
const enemyDeadSound = document.getElementById('enemy-dead-sound');

let lastStatsHtml = '';
let lastGearStructureKey = '';
let lastZoneStructureKey = '';
let gridButtons = new Map();

export function isBattleSceneOpen() {
  return combat.sceneOpen;
}

function playAudioElement(audioEl, fallbackFreq, fallbackDur) {
  if (audioEl instanceof HTMLAudioElement) {
    try {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {
        playTone(fallbackFreq, fallbackDur, 0.025);
      });
      return;
    } catch {
      // Fallback below
    }
  }
  playTone(fallbackFreq, fallbackDur, 0.025);
}

function canAffordGear(cost) {
  for (const [key, amount] of Object.entries(cost)) {
    if (key in gameState.rare) {
      if (gameState.rare[key] < amount) return false;
    } else if ((gameState[key] ?? 0) < amount) {
      return false;
    }
  }
  return true;
}

function formatGearCost(cost) {
  return Object.entries(cost)
    .map(([key, amount]) => {
      if (key in RARE_RESOURCE_META) return `${amount} ${RARE_RESOURCE_META[key].label}`;
      return `${amount} ${key.charAt(0).toUpperCase() + key.slice(1)}`;
    })
    .join(' · ');
}

function craftOrEquipGear(item) {
  const owned = Boolean(item.noForge) || gameState.ownedGear.includes(item.id);
  if (!owned) {
    if (!canAffordGear(item.cost)) return;
    for (const [key, amount] of Object.entries(item.cost)) {
      if (key in gameState.rare) {
        gameState.rare[key] -= amount;
      } else {
        gameState[key] -= amount;
      }
    }
    gameState.ownedGear.push(item.id);
    logPreset('gearForged', { gear: item.name });
  }

  if (item.slot === 'weapon') {
    gameState.equippedWeapon = item.id;
  } else if (item.slot === 'armor') {
    gameState.equippedArmor = item.id;
  } else {
    gameState.equippedUtility = item.id;
  }

  checkProgressionUnlocks();
  playTone(680, 0.07, 0.025);
  flushSave();
  syncMachineUI();
  syncAdventureUI();
  emitGameEvent('combatStatsUpdated');
}

function renderAdventureHeader() {
  const nextEnergyText = `Energy: ${formatAmount(gameState.energy)} / ${formatAmount(gameState.maxEnergy)}`;
  if (energyBadgeEl.textContent !== nextEnergyText) {
    energyBadgeEl.textContent = nextEnergyText;
  }

  const discovered = Object.entries(RARE_RESOURCE_META).filter(
    ([key]) => gameState.discoveredRare[key] || gameState.rare[key] > 0
  );

  if (discovered.length === 0) {
    rareWalletEl.classList.add('hidden');
    if (rareWalletEl.innerHTML !== '') rareWalletEl.innerHTML = '';
  } else {
    rareWalletEl.classList.remove('hidden');
    const walletHtml = discovered
      .map(([key, meta]) => `<span>${meta.short}: ${gameState.rare[key]}</span>`)
      .join('<span class="rare-strip-sep" aria-hidden="true">·</span>');
    if (rareWalletEl.innerHTML !== walletHtml) {
      rareWalletEl.innerHTML = walletHtml;
    }
  }
}

export function renderStatsUI() {
  if (!statsContentEl) return;
  const stats = getPlayerCombatStats();
  const totalClears = Object.values(gameState.clearedZones).reduce((sum, n) => sum + n, 0);

  const sectorRows = ZONES.map((zone) => {
    const clears = gameState.clearedZones[zone.id] || 0;
    const unlocked = isZoneUnlocked(zone);
    return `
      <li class="stats-record-row">
        <span>${zone.name}</span>
        <span class="tabular-nums">${
          unlocked ? `${clears} clears · ${zone.energyCost} Energy / entry` : zone.unlockText
        }</span>
      </li>
    `;
  }).join('');

  const html = `
    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-label">Vitality</span>
        <span class="stat-value">${stats.maxHp} HP</span>
        <span class="stat-sub">Base 50 + Armor ${stats.armor ? stats.armor.hp : 0}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Attack Power</span>
        <span class="stat-value">${stats.atk} ATK</span>
        <span class="stat-sub">Surge deals ${Math.round(stats.atk * 2.4)} piercing</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Armor Protection</span>
        <span class="stat-value">${stats.armorHp} HP · ${stats.def} DEF</span>
        <span class="stat-sub">${stats.armor ? `Regen ${stats.armorRegen}/s · ${stats.regenCooldown}s break CD` : 'No passive armor equipped'}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Energy Reserve</span>
        <span class="stat-value">${formatAmount(gameState.energy)} / ${gameState.maxEnergy}</span>
        <span class="stat-sub">Manual cycle: ${formatSeconds(getEffectiveEnergyTime())}</span>
      </div>
    </div>

    <div class="stats-section">
      <h2>Active Loadout &amp; Expedition Record</h2>
      <ul class="stats-record-list">
        <li class="stats-record-row">
          <span>Weapon</span>
          <span class="tabular-nums">${stats.weaponName} (+${stats.weapon ? stats.weapon.atk : 0} ATK)</span>
        </li>
        <li class="stats-record-row">
          <span>Armor (Passive)</span>
          <span class="tabular-nums">${
            stats.armor
              ? `${stats.armorName} (${stats.armorHp} Armor HP · ${stats.armorRegen}/s Regen · ${stats.regenCooldown}s CD · +${stats.def - 1} DEF, +${stats.armor.hp} HP)`
              : `${stats.armorName} (No Armor HP)`
          }</span>
        </li>
        <li class="stats-record-row">
          <span>Healing</span>
          <span class="tabular-nums">${
            stats.utility
              ? `${stats.utilityName} (Consume ${stats.utility.consumeLabel} · Heal +${stats.utility.healHp} HP · ${stats.utility.cooldownSec}s CD)`
              : 'None'
          }</span>
        </li>
        <li class="stats-record-row">
          <span>Total Sector Victories</span>
          <span class="tabular-nums">${totalClears}</span>
        </li>
        ${sectorRows}
      </ul>
    </div>
  `;

  if (html !== lastStatsHtml) {
    lastStatsHtml = html;
    statsContentEl.innerHTML = html;
  }
}

export function renderEquipsUI() {
  if (!gearListEl || !loadoutSummaryEl) return;
  const stats = getPlayerCombatStats();

  const loadoutParts = [
    `<span>Weapon: ${stats.weaponName} (+${stats.weapon ? stats.weapon.atk : 0} ATK)</span>`,
    `<span aria-hidden="true">·</span>`,
    `<span>Armor (Passive): ${stats.armorName} (${stats.armorHp} Armor HP, ${stats.armorRegen}/s, ${stats.regenCooldown}s CD)</span>`
  ];
  if (gameState.unlocks.elixir || stats.utility) {
    loadoutParts.push(
      `<span aria-hidden="true">·</span>`,
      `<span>Healing: ${stats.utilityName}</span>`
    );
  }
  const loadoutHtml = loadoutParts.join('\n    ');
  if (loadoutSummaryEl.innerHTML !== loadoutHtml) {
    loadoutSummaryEl.innerHTML = loadoutHtml;
  }

  if (equipsResourcesBarEl) {
    const resourceParts = [
      `Heat: ${formatAmount(gameState.heat)}`,
      `Tank: ${formatAmount(gameState.tank)}`
    ];
    if (gameState.unlocks.station) resourceParts.push(`Station: ${formatAmount(gameState.station)}`);
    if (gameState.unlocks.fluid) resourceParts.push(`Fluid: ${formatAmount(gameState.fluid)}`);
    if (gameState.unlocks.elixir) resourceParts.push(`Elixir: ${formatAmount(gameState.elixir)}`);
    for (const [key, meta] of Object.entries(RARE_RESOURCE_META)) {
      if (gameState.discoveredRare[key] || gameState.rare[key] > 0) {
        resourceParts.push(`${meta.label}: ${gameState.rare[key]}`);
      }
    }
    const barHtml = resourceParts
      .map((part) => `<span>${part}</span>`)
      .join('<span aria-hidden="true">·</span>');
    if (equipsResourcesBarEl.innerHTML !== barHtml) {
      equipsResourcesBarEl.innerHTML = barHtml;
    }
  }

  const visibleItems = GEAR_CATALOG.filter((item) => {
    const owned = gameState.ownedGear.includes(item.id);
    if (item.requiresUnlock) {
      return Boolean(gameState.unlocks[item.requiresUnlock]) || owned;
    }
    if (owned) return true;
    if (
      item.requiresRare &&
      !gameState.discoveredRare[item.requiresRare] &&
      gameState.rare[item.requiresRare] <= 0
    ) {
      return false;
    }
    return true;
  });

  const structureKey = visibleItems
    .map((item) => {
      const owned = Boolean(item.noForge) || gameState.ownedGear.includes(item.id) ? '1' : '0';
      const equipped =
        (item.slot === 'weapon' && gameState.equippedWeapon === item.id) ||
        (item.slot === 'armor' && gameState.equippedArmor === item.id) ||
        (item.slot === 'utility' && gameState.equippedUtility === item.id)
          ? '1'
          : '0';
      return `${item.id}:${owned}:${equipped}`;
    })
    .join('|');

  if (structureKey !== lastGearStructureKey) {
    lastGearStructureKey = structureKey;
    gearListEl.innerHTML = '';

    for (const item of visibleItems) {
      const owned = Boolean(item.noForge) || gameState.ownedGear.includes(item.id);
      const equipped =
        (item.slot === 'weapon' && gameState.equippedWeapon === item.id) ||
        (item.slot === 'armor' && gameState.equippedArmor === item.id) ||
        (item.slot === 'utility' && gameState.equippedUtility === item.id);

      const card = document.createElement('div');
      card.className = `gear-card${equipped ? ' equipped' : ''}`;

      const statParts = [];
      if (item.atk) statParts.push(`+${item.atk} ATK`);
      if (item.armorHp) statParts.push(`${item.armorHp} Armor HP`);
      if (item.armorRegen) statParts.push(`${item.armorRegen}/s Regen`);
      if (item.regenCooldown) statParts.push(`${item.regenCooldown}s CD`);
      if (item.def) statParts.push(`+${item.def} DEF`);
      if (item.hp) statParts.push(`+${item.hp} HP`);
      if (item.consumeLabel) statParts.push(`Consume ${item.consumeLabel}`);
      if (item.healHp) statParts.push(`Heal +${item.healHp} HP`);
      if (item.cooldownSec) statParts.push(`${item.cooldownSec}s CD`);

      const slotLabel =
        item.slotLabel ||
        (item.slot === 'weapon' ? 'Weapon' : item.slot === 'armor' ? 'Armor' : 'Healing');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.gearBtn = item.id;
      btn.className = equipped ? 'btn-secondary' : 'btn-primary';
      if (equipped) {
        btn.textContent = 'Equipped';
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = 'Equip';
        btn.addEventListener('click', () => craftOrEquipGear(item));
      } else {
        btn.textContent = 'Forge';
        btn.disabled = !canAffordGear(item.cost);
        btn.addEventListener('click', () => craftOrEquipGear(item));
      }

      const costText = item.noForge
        ? 'Unlocked with Elixir'
        : owned
          ? 'Forged'
          : `Cost: ${formatGearCost(item.cost)}`;

      const header = document.createElement('div');
      header.innerHTML = `
        <div class="gear-title-row">
          <span class="gear-name">${item.name}</span>
          <span class="gear-slot">${slotLabel}</span>
        </div>
        <div class="gear-stats tabular-nums">${statParts.join(' · ')}</div>
        <div class="gear-cost tabular-nums">${costText}</div>
      `;

      card.append(header, btn);
      gearListEl.appendChild(card);
    }
  } else {
    for (const item of visibleItems) {
      const owned = Boolean(item.noForge) || gameState.ownedGear.includes(item.id);
      const equipped =
        (item.slot === 'weapon' && gameState.equippedWeapon === item.id) ||
        (item.slot === 'armor' && gameState.equippedArmor === item.id) ||
        (item.slot === 'utility' && gameState.equippedUtility === item.id);
      if (!owned && !equipped) {
        const btn = gearListEl.querySelector(`[data-gear-btn="${item.id}"]`);
        if (btn) {
          btn.disabled = !canAffordGear(item.cost);
        }
      }
    }
  }
}

function pushCombatFeed(text, type = 'normal') {
  combat.statusText = text;
  combat.statusTone = type;
  const li = document.createElement('li');
  li.className = type;
  li.textContent = text;
  combatFeedEl.appendChild(li);
  while (combatFeedEl.children.length > 2) {
    combatFeedEl.removeChild(combatFeedEl.lastChild);
  }
}

function setCombatStatus(text, type = 'normal') {
  combat.statusText = text;
  combat.statusTone = type;
}

function clearEncounterFeed() {
  combatFeedEl.replaceChildren();
}

function isZoneUnlocked(zone) {
  if (!zone.requiredPrevZone) return true;
  return (gameState.clearedZones[zone.requiredPrevZone] || 0) >= zone.requiredClears;
}

function getSelectedZone() {
  return ZONES.find((z) => z.id === gameState.selectedZoneId) || ZONES[0];
}

function getZoneDropLabels(zone) {
  const units = [...zone.enemies, ...(zone.boss ? [zone.boss] : [])];
  const dropTypes = new Set();
  for (const enemy of units) {
    for (const d of enemy.drops || []) {
      dropTypes.add(RARE_RESOURCE_META[d.type].short);
    }
    for (const choice of enemy.dropChoices || []) {
      for (const d of choice) {
        dropTypes.add(RARE_RESOURCE_META[d.type].short);
      }
    }
  }
  return [...dropTypes];
}

function getActionSlots(stats) {
  return [
    {
      id: 'bash',
      kind: 'action',
      label: 'Bash',
      sub: `${stats.atk} ATK · +1 Surge`,
      shortcut: 'Numpad4',
      cooldownMs: 1600,
      ariaLabel: 'Bash, Numpad 4'
    },
    stats.weapon
      ? {
          id: 'weapon',
          kind: 'action',
          label: stats.weapon.name,
          sub: `${Math.round(stats.atk * 1.6)} DMG · +1 Surge`,
          shortcut: 'Numpad5',
          cooldownMs: 2600,
          ariaLabel: `${stats.weapon.name}, Numpad 5`
        }
      : {
          id: 'weapon-empty',
          kind: 'tile',
          label: 'No Weapon',
          sub: 'Equip in Equips'
        },
    {
      id: 'slot-empty-top',
      kind: 'tile',
      label: '',
      sub: ''
    },
    {
      id: 'surge',
      kind: 'action',
      label: 'Surge',
      sub: `${Math.round(stats.atk * 2.4)} Pierce (3/3)`,
      shortcut: 'Numpad1',
      cooldownMs: 2000,
      ariaLabel: 'Thermal Surge, Numpad 1'
    },
    gameState.unlocks.fluid
      ? {
          id: 'repair',
          kind: 'action',
          label: 'Repair',
          sub: '1 Fluid · +45% HP',
          shortcut: 'Numpad2',
          cooldownMs: 3000,
          ariaLabel: 'Field Repair, Numpad 2'
        }
      : {
          id: 'repair-locked',
          kind: 'tile',
          label: 'Locked',
          sub: 'Unlock Fluid'
        },
    stats.utility
      ? {
          id: 'healing',
          kind: 'action',
          label: stats.utility.name,
          sub: `${stats.utility.consumeLabel} · +${stats.utility.healHp} HP`,
          shortcut: 'Numpad3',
          cooldownMs: (stats.utility.cooldownSec || 25) * 1000,
          ariaLabel: `${stats.utility.name}, Numpad 3`
        }
      : {
          id: 'slot-empty-bottom',
          kind: 'tile',
          label: '',
          sub: ''
        }
  ];
}

function buildBattleGrid() {
  const stats = getPlayerCombatStats();
  const slots = getActionSlots(stats);
  fsButtonGridEl.innerHTML = '';
  gridButtons = new Map();

  for (const slot of slots) {
    if (slot.kind === 'tile') {
      const tile = document.createElement('div');
      tile.className = 'grid-tile';
      if (slot.label) {
        const label = document.createElement('span');
        label.className = 'grid-tile-label';
        label.textContent = slot.label;
        tile.appendChild(label);
      }
      if (slot.sub) {
        const sub = document.createElement('span');
        sub.className = 'button-sub tabular-nums';
        sub.textContent = slot.sub;
        tile.appendChild(sub);
      }
      fsButtonGridEl.appendChild(tile);
      continue;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'action';
    btn.dataset.actionId = slot.id;
    btn.dataset.shortcut = slot.shortcut;
    btn.setAttribute('aria-label', slot.ariaLabel);
    btn.style.setProperty('--cooldown-ms', `${slot.cooldownMs}ms`);

    const water = document.createElement('span');
    water.className = 'water';
    water.setAttribute('aria-hidden', 'true');

    const labelEl = document.createElement('span');
    labelEl.className = 'button-label';
    labelEl.textContent = slot.label;

    const subEl = document.createElement('span');
    subEl.className = 'button-sub tabular-nums';
    subEl.textContent = slot.sub;

    btn.append(water, labelEl, subEl);

    btn.addEventListener('click', () => {
      if (btn.disabled || !combat.inBattle || !combat.enemy) return;
      executeActionSlot(slot, btn);
    });

    water.addEventListener('animationend', (event) => {
      if (event.animationName !== 'drain-water') return;
      btn.classList.remove('is-loading');
      delete combat.cooldowns[slot.id];
      syncFullscreenBattleUI();
    });

    gridButtons.set(slot.id, { btn, subEl, slot });
    fsButtonGridEl.appendChild(btn);
  }
}

function startSlotCooldown(slotId, cooldownMs, btn) {
  combat.cooldowns[slotId] = performance.now() + cooldownMs;
  btn.disabled = true;
  btn.classList.remove('is-loading');
  // Force reflow so rapid re-triggers restart cleanly
  void btn.offsetWidth;
  btn.classList.add('is-loading');
}

function executeActionSlot(slot, btn) {
  if (!combat.inBattle || !combat.enemy) return;
  const now = performance.now();
  if ((combat.cooldowns[slot.id] || 0) > now) return;

  const stats = getPlayerCombatStats();

  if (slot.id === 'bash') {
    const dmg = Math.max(1, stats.atk - combat.enemy.def);
    combat.enemyHp = Math.max(0, combat.enemyHp - dmg);
    combat.surgeCharge = Math.min(3, combat.surgeCharge + 1);
    playAudioElement(punchSound, 420, 0.05);
    setCombatStatus(`Bash hits ${combat.enemy.name} for ${dmg} damage.`);
  } else if (slot.id === 'weapon') {
    const dmg = Math.max(2, Math.round(stats.atk * 1.6) - combat.enemy.def);
    combat.enemyHp = Math.max(0, combat.enemyHp - dmg);
    combat.surgeCharge = Math.min(3, combat.surgeCharge + 1);
    playAudioElement(punchSound, 480, 0.06);
    setCombatStatus(`${stats.weaponName} strikes ${combat.enemy.name} for ${dmg} damage.`);
  } else if (slot.id === 'surge') {
    if (combat.surgeCharge < 3) return;
    const dmg = Math.max(3, Math.round(stats.atk * 2.4));
    combat.surgeCharge = 0;
    combat.enemyHp = Math.max(0, combat.enemyHp - dmg);
    playAudioElement(punchSound, 640, 0.08);
    setCombatStatus(`Thermal Surge blasts ${combat.enemy.name} for ${dmg} piercing damage!`, 'loot');
  } else if (slot.id === 'repair') {
    if (gameState.fluid < 1 || combat.playerHp >= combat.playerMaxHp) return;
    gameState.fluid = Math.max(0, gameState.fluid - 1);
    const heal = Math.round(combat.playerMaxHp * 0.45);
    combat.playerHp = Math.min(combat.playerMaxHp, combat.playerHp + heal);
    playTone(520, 0.06, 0.02);
    setCombatStatus(`Field Repair restores ${heal} HP.`, 'loot');
    saveState();
    syncMachineUI();
  } else if (slot.id === 'healing') {
    if (gameState.elixir < 1 || combat.playerHp >= combat.playerMaxHp) return;
    gameState.elixir = Math.max(0, gameState.elixir - 1);
    const healAmt = stats.utility ? stats.utility.healHp : 80;
    combat.playerHp = Math.min(combat.playerMaxHp, combat.playerHp + healAmt);
    playTone(580, 0.07, 0.025);
    setCombatStatus(`Healing restores ${healAmt} HP.`, 'loot');
    saveState();
    syncMachineUI();
  }

  startSlotCooldown(slot.id, slot.cooldownMs, btn);

  if (combat.enemyHp <= 0) {
    endCombat(true);
    return;
  }

  syncBattleUI();
}

function setRetreatExpanded(expanded) {
  combat.retreatExpanded = expanded;
  retreatDockEl.classList.toggle('expanded', expanded);
  retreatToggleEl.setAttribute('aria-expanded', String(expanded));
  retreatToggleEl.textContent = expanded ? '▶' : '◀';
  retreatBtn.setAttribute('aria-hidden', String(!expanded));
  retreatBtn.tabIndex = expanded ? 0 : -1;
}

function clearEnemyAttackLog() {
  combat.enemyAttackLog = [];
  if (fsEnemyAttackLogEl) {
    fsEnemyAttackLogEl.innerHTML = '';
  }
}

function pushEnemyAttackLog(text) {
  combat.enemyAttackLog.push(text);
  while (combat.enemyAttackLog.length > 3) {
    combat.enemyAttackLog.shift();
  }
  if (!fsEnemyAttackLogEl) return;

  const li = document.createElement('li');
  li.textContent = text;
  fsEnemyAttackLogEl.appendChild(li);

  const activeItems = Array.from(fsEnemyAttackLogEl.children).filter(
    (el) => !el.classList.contains('is-fading-out')
  );
  while (activeItems.length > 3) {
    const oldest = activeItems.shift();
    if (!oldest) break;
    oldest.classList.add('is-fading-out');
    oldest.addEventListener('animationend', () => oldest.remove(), { once: true });
    setTimeout(() => {
      if (oldest.isConnected) oldest.remove();
    }, 520);
  }
}

function closeBattleScene() {
  stopBattleLoop();
  combat.sceneOpen = false;
  combat.inBattle = false;
  combat.outcome = null;
  combat.enemy = null;
  combat.cooldowns = {};
  combat.victoryText = '';
  clearEnemyAttackLog();
  setRetreatExpanded(false);
  if (fsEnemyAttackBar) fsEnemyAttackBar.style.width = '0%';
  if (fsVictoryOverlayEl) fsVictoryOverlayEl.classList.add('hidden');
  battleSceneEl.classList.add('hidden');
  syncAdventureUI();
}

function spawnEnemy() {
  if (combat.inBattle) return;
  const zone = getSelectedZone();
  if (!isZoneUnlocked(zone)) return;

  if (gameState.energy < zone.energyCost) {
    setCombatStatus(`Need ${zone.energyCost} Energy to enter ${zone.name}.`, 'warn');
    syncAdventureUI();
    return;
  }

  clearEncounterFeed();
  gameState.energy = Math.max(0, gameState.energy - zone.energyCost);

  const clears = gameState.clearedZones[zone.id] || 0;
  let template;
  if (zone.boss && zone.bossThreshold) {
    if (!gameState.zoneNormalEncounters) gameState.zoneNormalEncounters = {};
    const normalCount = gameState.zoneNormalEncounters[zone.id] || 0;
    if (normalCount >= zone.bossThreshold) {
      template = zone.boss;
    } else {
      const poolIndex = Math.min(zone.enemies.length - 1, Math.floor(clears / 2));
      const roll = Math.floor(Math.random() * (poolIndex + 1));
      template = zone.enemies[roll];
      gameState.zoneNormalEncounters[zone.id] = normalCount + 1;
    }
  } else {
    const poolIndex = Math.min(zone.enemies.length - 1, Math.floor(clears / 2));
    const roll = Math.floor(Math.random() * (poolIndex + 1));
    template = zone.enemies[roll];
  }

  saveState();
  syncMachineUI();

  const stats = getPlayerCombatStats();
  const now = performance.now();
  combat.playerMaxHp = stats.maxHp;
  combat.playerHp = stats.maxHp;
  combat.playerMaxArmorHp = stats.armorHp;
  combat.playerArmorHp = stats.armorHp;
  combat.armorRegenRate = stats.armorRegen;
  combat.armorRegenCooldownMs = stats.regenCooldown * 1000;
  combat.armorZeroCooldownUntil = 0;
  combat.lastTickAt = now;
  combat.surgeCharge = 0;
  combat.cooldowns = {};
  combat.outcome = null;
  combat.victoryText = '';
  combat.statusText = '';
  combat.statusTone = 'normal';

  combat.sceneOpen = true;
  combat.inBattle = true;
  combat.enemy = { ...template, zoneIntervalMs: zone.enemyIntervalMs };
  combat.enemyHp = template.maxHp;
  combat.enemyAttackStartedAt = now;
  combat.nextEnemyAttackAt = now + zone.enemyIntervalMs;

  if (fsEnemyAttackBar) fsEnemyAttackBar.style.width = '0%';
  clearEnemyAttackLog();
  if (fsVictoryOverlayEl) fsVictoryOverlayEl.classList.add('hidden');
  setRetreatExpanded(false);
  buildBattleGrid();
  battleSceneEl.classList.remove('hidden');

  startBattleLoop();
  syncAdventureUI();
}

function endCombat(victory) {
  if (!combat.inBattle) return;
  stopBattleLoop();
  combat.inBattle = false;

  if (victory && combat.enemy) {
    const zone = getSelectedZone();
    gameState.clearedZones[zone.id] = (gameState.clearedZones[zone.id] || 0) + 1;
    if (combat.enemy.isBoss && zone.bossThreshold) {
      if (!gameState.zoneNormalEncounters) gameState.zoneNormalEncounters = {};
      gameState.zoneNormalEncounters[zone.id] = 0;
    }

    const lootSummary = [];
    const activeDrops = [...(combat.enemy.drops || [])];
    if (Array.isArray(combat.enemy.dropChoices) && combat.enemy.dropChoices.length > 0) {
      const choiceIdx = Math.floor(Math.random() * combat.enemy.dropChoices.length);
      activeDrops.push(...combat.enemy.dropChoices[choiceIdx]);
    }

    for (const drop of activeDrops) {
      const qty = drop.min + Math.floor(Math.random() * (drop.max - drop.min + 1));
      grantRareResource(drop.type, qty);
      lootSummary.push(`${qty} ${RARE_RESOURCE_META[drop.type].label}`);
    }

    const itemsText = lootSummary.join(', ');
    combat.outcome = 'victory';
    combat.victoryText = `${combat.enemy.name} defeated, you got ${itemsText}`;
    playAudioElement(enemyDeadSound, 760, 0.12);
    pushCombatFeed(`${combat.enemy.name} defeated, you got ${itemsText}`, 'loot');

    if (gameState.clearedZones[zone.id] === 1) {
      logPreset(zone.id === 'deep-vault' ? 'deepVaultClear' : 'zoneFirstClear', {
        zone: zone.name,
        loot: lootSummary.join(' and ')
      });
    }

    flushSave();
  } else {
    combat.outcome = 'defeat';
    if (combat.enemy) {
      pushCombatFeed(`Fight with ${combat.enemy.name}Lost!`, 'warn');
    }
    playTone(180, 0.14, 0.025);
  }

  syncAdventureUI();
}

function retreatCombat() {
  if (!combat.sceneOpen) return;
  if (combat.inBattle) {
    setCombatStatus(`Retreated from ${combat.enemy?.name || 'the fight'}.`, 'warn');
    pushCombatFeed(`Fight with ${combat.enemy.name}`, 'warn');
  }
  closeBattleScene();
}

function startEnemyAttackBarLoop() {
  if (enemyBarRafId !== null) return;
  const tickBar = () => {
    if (!combat.inBattle || !combat.enemy || !fsEnemyAttackBar) {
      enemyBarRafId = null;
      return;
    }
    const now = performance.now();
    const duration = Math.max(1, combat.enemy.zoneIntervalMs);
    const ratio = Math.max(0, Math.min(1, (now - combat.enemyAttackStartedAt) / duration));
    fsEnemyAttackBar.style.width = `${ratio * 100}%`;

    enemyBarRafId = requestAnimationFrame(tickBar);
  };
  enemyBarRafId = requestAnimationFrame(tickBar);
}

function startBattleLoop() {
  if (battleTickId === null) {
    combat.lastTickAt = performance.now();
    battleTickId = setInterval(() => {
      if (!combat.inBattle || !combat.enemy) {
        stopBattleLoop();
        return;
      }

      const now = performance.now();
      const dt = Math.max(0, (now - combat.lastTickAt) / 1000);
      combat.lastTickAt = now;
      const stats = getPlayerCombatStats();

      // Passive Armor regeneration (1/s when Armor HP > 0, or once 10s cooldown after 0 expires)
      if (combat.playerMaxArmorHp > 0 && combat.playerArmorHp < combat.playerMaxArmorHp) {
        if (combat.playerArmorHp > 0 || now >= combat.armorZeroCooldownUntil) {
          combat.playerArmorHp = Math.min(
            combat.playerMaxArmorHp,
            combat.playerArmorHp + combat.armorRegenRate * dt
          );
        }
      }

      if (now >= combat.nextEnemyAttackAt) {
        const enemyDmg = Math.max(1, combat.enemy.atk - stats.def);
        let absorbed = 0;
        let hpDmg = enemyDmg;

        if (combat.playerArmorHp > 0) {
          absorbed = Math.min(combat.playerArmorHp, enemyDmg);
          combat.playerArmorHp = Math.max(0, combat.playerArmorHp - absorbed);
          hpDmg = Math.round(enemyDmg - absorbed);
          if (combat.playerArmorHp <= 0) {
            combat.playerArmorHp = 0;
            combat.armorZeroCooldownUntil = now + combat.armorRegenCooldownMs;
          }
        }

        if (hpDmg > 0) {
          combat.playerHp = Math.max(0, combat.playerHp - hpDmg);
        }

        combat.enemyAttackStartedAt = now;
        combat.nextEnemyAttackAt = now + combat.enemy.zoneIntervalMs;

        if (absorbed > 0 && hpDmg === 0) {
          pushEnemyAttackLog(
            combat.playerArmorHp <= 0
              ? `${combat.enemy.name} hits armor for ${Math.round(absorbed)} dmg (broken! ${(combat.armorRegenCooldownMs / 1000).toFixed(0)}s CD)`
              : `${combat.enemy.name} hits armor for ${Math.round(absorbed)} dmg`
          );
        } else if (absorbed > 0 && hpDmg > 0) {
          pushEnemyAttackLog(`${combat.enemy.name} hits: ${Math.round(absorbed)} armor, ${hpDmg} HP dmg`);
        } else {
          pushEnemyAttackLog(`${combat.enemy.name} hits for ${hpDmg} damage`);
        }

        if (combat.playerHp <= 0) {
          setCombatStatus('Your suit buckles! Forced to retreat.', 'warn');
          logPreset('battleRetreat', { zone: getSelectedZone().name });
          endCombat(false);
          return;
        }
      }

      syncFullscreenBattleUI();
    }, 100);
  }
  startEnemyAttackBarLoop();
}

function stopBattleLoop() {
  if (battleTickId !== null) {
    clearInterval(battleTickId);
    battleTickId = null;
  }
  if (enemyBarRafId !== null) {
    cancelAnimationFrame(enemyBarRafId);
    enemyBarRafId = null;
  }
}

export function renderZones() {
  const zoneKey = ZONES.map((z) => {
    const unlocked = isZoneUnlocked(z) ? '1' : '0';
    const clears = gameState.clearedZones[z.id] || 0;
    const normalCount = (gameState.zoneNormalEncounters && gameState.zoneNormalEncounters[z.id]) || 0;
    return `${z.id}:${unlocked}:${clears}:${normalCount}`;
  }).join('|');

  if (zoneKey !== lastZoneStructureKey) {
    lastZoneStructureKey = zoneKey;
    zoneListEl.innerHTML = '';
    for (const zone of ZONES) {
      const unlocked = isZoneUnlocked(zone);
      const clears = gameState.clearedZones[zone.id] || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.zoneId = zone.id;
      btn.className = `zone-card${gameState.selectedZoneId === zone.id ? ' active' : ''}`;
      btn.disabled = !unlocked || combat.inBattle;

      const dropLabels = getZoneDropLabels(zone);
      let bossTag = '';
      if (unlocked && zone.boss && zone.bossThreshold) {
        const normalCount = (gameState.zoneNormalEncounters && gameState.zoneNormalEncounters[zone.id]) || 0;
        const remaining = Math.max(0, zone.bossThreshold - normalCount);
        bossTag = remaining === 0 ? ' · Boss Ready' : ` · Boss in ${remaining}`;
      }
      btn.innerHTML = `
        <span class="zone-name">${zone.name}</span>
        <span class="zone-meta tabular-nums">${
          unlocked
            ? `${zone.energyCost} Energy · Clears: ${clears} · Drops: ${dropLabels.join(', ')}${bossTag}`
            : zone.unlockText
        }</span>
      `;

      btn.addEventListener('click', () => {
        if (!isZoneUnlocked(zone) || combat.inBattle) return;
        gameState.selectedZoneId = zone.id;
        saveState();
        syncBattleUI();
      });

      zoneListEl.appendChild(btn);
    }
  } else {
    for (const zone of ZONES) {
      const btn = zoneListEl.querySelector(`[data-zone-id="${zone.id}"]`);
      if (!btn) continue;
      const unlocked = isZoneUnlocked(zone);
      btn.classList.toggle('active', gameState.selectedZoneId === zone.id);
      btn.disabled = !unlocked || combat.inBattle;
    }
  }
}

function syncFullscreenBattleUI() {
  if (!combat.sceneOpen) return;

  const stats = getPlayerCombatStats();
  const zone = getSelectedZone();
  const now = performance.now();

  fsZoneNameEl.textContent = zone.name;
  fsPlayerStatsEl.textContent = `ATK ${stats.atk} · DEF ${stats.def} · Surge ${combat.surgeCharge}/3`;
  fsPlayerHpBar.style.width = `${Math.max(0, Math.min(100, (combat.playerHp / combat.playerMaxHp) * 100))}%`;
  fsPlayerHpText.textContent = `${combat.playerHp} / ${combat.playerMaxHp} HP`;
  if (fsPlayerHpMeter) {
    fsPlayerHpMeter.setAttribute('aria-valuemax', String(combat.playerMaxHp));
    fsPlayerHpMeter.setAttribute('aria-valuenow', String(combat.playerHp));
    fsPlayerHpMeter.setAttribute('aria-valuetext', `${combat.playerHp} / ${combat.playerMaxHp} HP`);
  }

  if (fsPlayerArmorMeter && fsPlayerArmorBar && fsPlayerArmorText) {
    if (combat.playerMaxArmorHp <= 0) {
      fsPlayerArmorBar.style.width = '0%';
      fsPlayerArmorText.textContent = '0 / 0 Armor · No Armor';
      fsPlayerArmorMeter.classList.add('is-empty');
      fsPlayerArmorMeter.classList.remove('is-cooldown');
      fsPlayerArmorMeter.setAttribute('aria-valuemax', '0');
      fsPlayerArmorMeter.setAttribute('aria-valuenow', '0');
    } else {
      const armorPct = Math.max(0, Math.min(100, (combat.playerArmorHp / combat.playerMaxArmorHp) * 100));
      const displayArmor = Math.floor(combat.playerArmorHp);
      const inCooldown = combat.playerArmorHp <= 0 && now < combat.armorZeroCooldownUntil;
      fsPlayerArmorBar.style.width = `${armorPct}%`;
      fsPlayerArmorMeter.classList.remove('is-empty');
      fsPlayerArmorMeter.classList.toggle('is-cooldown', inCooldown);

      if (inCooldown) {
        const secsLeft = Math.max(0.1, (combat.armorZeroCooldownUntil - now) / 1000).toFixed(1);
        fsPlayerArmorText.textContent = `0 / ${combat.playerMaxArmorHp} Armor · Cooldown ${secsLeft}s`;
      } else if (combat.playerArmorHp < combat.playerMaxArmorHp) {
        fsPlayerArmorText.textContent = `${displayArmor} / ${combat.playerMaxArmorHp} Armor (+${combat.armorRegenRate}/s)`;
      } else {
        fsPlayerArmorText.textContent = `${combat.playerMaxArmorHp} / ${combat.playerMaxArmorHp} Armor`;
      }

      fsPlayerArmorMeter.setAttribute('aria-valuemax', String(combat.playerMaxArmorHp));
      fsPlayerArmorMeter.setAttribute('aria-valuenow', String(displayArmor));
      fsPlayerArmorMeter.setAttribute('aria-valuetext', fsPlayerArmorText.textContent);
    }
  }

  const baseGearText = stats.armor
    ? `Armor: ${stats.armorName} (${stats.armorHp} HP, ${stats.armorRegen}/s, ${stats.regenCooldown}s CD) · Weapon: ${stats.weaponName}`
    : `Armor: None · Weapon: ${stats.weaponName}`;
  fsPlayerGearEl.textContent = stats.utility
    ? `${baseGearText} · Healing: ${stats.utilityName}`
    : baseGearText;

  if (combat.enemy) {
    fsEnemyNameEl.textContent = combat.enemy.isBoss
      ? `BOSS · ${combat.enemy.name}`
      : combat.enemy.name;
    const estDmg = Math.max(1, combat.enemy.atk - stats.def);
    if (combat.inBattle) {
      const secsLeft = Math.max(0, (combat.nextEnemyAttackAt - now) / 1000).toFixed(1);
      fsEnemyMetaEl.textContent = `ATK ${combat.enemy.atk} · DEF ${combat.enemy.def} · Attacks in ${secsLeft}s (~${estDmg} dmg)`;
    } else {
      fsEnemyMetaEl.textContent = `ATK ${combat.enemy.atk} · DEF ${combat.enemy.def}`;
      if (fsEnemyAttackBar) fsEnemyAttackBar.style.width = '0%';
    }

    const hpPct = Math.max(0, Math.min(100, (combat.enemyHp / combat.enemy.maxHp) * 100));
    fsEnemyHpFill.style.width = `${hpPct}%`;
    fsEnemyHpLabel.textContent = `${combat.enemyHp} / ${combat.enemy.maxHp} HP`;
    fsEnemyHpMeter.setAttribute('aria-valuemax', String(combat.enemy.maxHp));
    fsEnemyHpMeter.setAttribute('aria-valuenow', String(combat.enemyHp));
    fsEnemyHpMeter.setAttribute('aria-valuetext', `${combat.enemyHp} HP`);
  }

  fsCombatStatusEl.textContent = combat.statusText;
  fsCombatStatusEl.className = `battle-scene-status tabular-nums${
    combat.statusTone !== 'normal' ? ` ${combat.statusTone}` : ''
  }`;

  const isVictory = combat.outcome === 'victory';
  const isDefeat = combat.outcome === 'defeat';

  if (fsVictoryOverlayEl && fsVictoryMessageEl) {
    fsVictoryOverlayEl.classList.toggle('hidden', !isVictory);
    if (isVictory) {
      fsVictoryMessageEl.textContent = combat.victoryText;
    }
  }

  if (fsEnemyAttackDockEl) {
    fsEnemyAttackDockEl.classList.toggle('hidden', !combat.sceneOpen || isVictory);
  }
  fsOutcomeActionsEl.classList.toggle('hidden', !isDefeat);
  retreatDockEl.classList.toggle('hidden', !combat.inBattle);
  fsAgainBtn.textContent = `Fight Again (${zone.energyCost} Energy)`;
  fsAgainBtn.disabled = gameState.energy < zone.energyCost;

  for (const [id, entry] of gridButtons.entries()) {
    const { btn, subEl } = entry;
    const cooldownEnd = combat.cooldowns[id] || 0;
    const coolingDown = cooldownEnd > now;

    if (!coolingDown && btn.classList.contains('is-loading')) {
      btn.classList.remove('is-loading');
      delete combat.cooldowns[id];
    }

    if (id === 'surge') {
      subEl.textContent =
        combat.surgeCharge >= 3
          ? `Ready · ${Math.round(stats.atk * 2.4)} Pierce`
          : `Charge ${combat.surgeCharge} / 3`;
    } else if (id === 'repair') {
      subEl.textContent = `1 Fluid (${formatAmount(gameState.fluid)})`;
    } else if (id === 'healing') {
      const healAmt = stats.utility ? stats.utility.healHp : 80;
      subEl.textContent = `1 Elixir (${formatAmount(gameState.elixir)}) · +${healAmt} HP`;
    }

    let conditionDisabled = !combat.inBattle || coolingDown;
    if (id === 'surge' && combat.surgeCharge < 3) {
      conditionDisabled = true;
    } else if (id === 'repair' && (gameState.fluid < 1 || combat.playerHp >= combat.playerMaxHp)) {
      conditionDisabled = true;
    } else if (id === 'healing' && (gameState.elixir < 1 || combat.playerHp >= combat.playerMaxHp)) {
      conditionDisabled = true;
    }

    btn.disabled = conditionDisabled;
  }
}

export function syncBattleUI() {
  const stats = getPlayerCombatStats();
  const zone = getSelectedZone();
  combat.playerMaxHp = stats.maxHp;
  if (!combat.inBattle && combat.outcome !== 'defeat') {
    combat.playerHp = stats.maxHp;
    combat.playerMaxArmorHp = stats.armorHp;
    combat.playerArmorHp = stats.armorHp;
  }

  const dropLabels = getZoneDropLabels(zone);

  stagingZoneTitleEl.textContent = zone.name;
  stagingZoneMetaEl.textContent = `Costs ${zone.energyCost} Energy per entry · Drops: ${dropLabels.join(', ')}`;

  playerStatsEl.textContent =
    stats.armorHp > 0
      ? `ATK ${stats.atk} · DEF ${stats.def} · Armor ${stats.armorHp} HP`
      : `ATK ${stats.atk} · DEF ${stats.def}`;
  playerHpBar.style.width = `${Math.max(0, Math.min(100, (combat.playerHp / combat.playerMaxHp) * 100))}%`;
  playerHpText.textContent = `HP: ${combat.playerHp} / ${combat.playerMaxHp}`;
  playerEquipEl.textContent = stats.utility
    ? `${stats.weaponName} · ${stats.armorName} · ${stats.utilityName}`
    : `${stats.weaponName} · ${stats.armorName}`;

  if (zone.boss && zone.bossThreshold) {
    const normalCount = (gameState.zoneNormalEncounters && gameState.zoneNormalEncounters[zone.id]) || 0;
    const remaining = Math.max(0, zone.bossThreshold - normalCount);
    enemyNameEl.textContent =
      remaining === 0 ? `Boss Ready: ${zone.boss.name}` : `${zone.enemies.length} Hostiles + Boss`;
    enemyIntentEl.textContent =
      remaining === 0
        ? `Entering deploys ${zone.boss.name} immediately.`
        : `Defeat/face ${remaining} more normal enemies to encounter ${zone.boss.name}.`;
  } else {
    enemyNameEl.textContent = `${zone.enemies.length} Hostiles`;
    enemyIntentEl.textContent = `Entering opens full-screen combat with ${stats.weaponName} and ${stats.armorName}.`;
  }
  enemyStatsEl.textContent = `Entry: ${zone.energyCost} Energy`;
  enemyLootEl.textContent = `Drops: ${dropLabels.join(', ')}`;

  engageBtn.textContent = `Enter Sector (${zone.energyCost} Energy)`;
  engageBtn.disabled = combat.inBattle || gameState.energy < zone.energyCost;

  renderZones();
  renderAdventureHeader();
  syncFullscreenBattleUI();
}

export function syncAdventureUI() {
  renderAdventureHeader();
  renderStatsUI();
  renderEquipsUI();
  syncBattleUI();
}

export function resetAdventureRuntime() {
  closeBattleScene();
  lastStatsHtml = '';
  lastGearStructureKey = '';
  lastZoneStructureKey = '';
  combatFeedEl.innerHTML = '';
  syncAdventureUI();
}

export function initAdventure() {
  engageBtn.addEventListener('click', spawnEnemy);
  fsAgainBtn.addEventListener('click', spawnEnemy);
  fsExitBtn.addEventListener('click', closeBattleScene);

  if (fsVictoryOverlayEl) {
    fsVictoryOverlayEl.addEventListener('click', () => {
      if (isDialogOpen() || combat.outcome !== 'victory') return;
      closeBattleScene();
    });
  }

  retreatToggleEl.addEventListener('click', () => {
    setRetreatExpanded(!combat.retreatExpanded);
  });
  retreatBtn.addEventListener('click', retreatCombat);

  document.addEventListener('keydown', (event) => {
    if (!combat.sceneOpen || isDialogOpen()) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    if (combat.outcome === 'victory') {
      if (event.code === 'Enter' || event.code === 'Space' || event.code === 'Escape') {
        event.preventDefault();
        closeBattleScene();
      }
      return;
    }

    if (event.code === 'Escape') {
      event.preventDefault();
      if (combat.inBattle) {
        setRetreatExpanded(!combat.retreatExpanded);
      } else {
        closeBattleScene();
      }
      return;
    }

    if (!combat.inBattle) return;

    for (const entry of gridButtons.values()) {
      if (entry.slot.shortcut === event.code) {
        event.preventDefault();
        if (!entry.btn.disabled) {
          entry.btn.click();
        }
        return;
      }
    }
  });

  document.addEventListener('combatStatsUpdated', syncAdventureUI);
  document.addEventListener('rareUpdated', syncAdventureUI);
  document.addEventListener('resourcesUpdated', syncAdventureUI);

  syncAdventureUI();
}
