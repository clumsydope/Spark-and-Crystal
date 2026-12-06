let heatTime = 5000;
let heatSpeed = 1; // Speed level of heat generation
const heatWorkerBaseRate = 0.575;
let heatEfficiency = 0.6;
let heatEfficiencyLV = 1;
let heatEfficiencyREQ = 10;
let heatAmount = 0;
let maxHeat = 10;
let heatGenerationInProgress = false;
let firstTen = false;
let tankLine = 0;
let upSpeedreq = 1; // initial upgrade cost is 1
let capacityreq = 10; // Capacity requirement in tanks

let tankTime = 10000;
let tankSpeed = 1;
let tankUpreq = 5;
let tankAutomationRate = 1000 / tankTime;
let tankAmount = 0;
let maxTanks = 10;
let tankGenerationInProgress = false;
let tankProgress = 0;

let stationAmount = 0;
let maxStations = 5;
let stationTime = 20000;
let stationSpeed = 1;
let stationUpreq = 5;
let stationGenerationInProgress = false;
let stationUnlocked = false;

let fluidUnlocked = false;
let fluidAmount = 0;
const fluidHeatCost = 20;
let fluidSpeed = 1;
let fluidTime = 30000 / Math.log2(fluidSpeed + 1);
let fluidGenerationInProgress = false;

let automationTimer = null;
const automationTickTime = 100;

const dom = {
    heatButton: document.querySelector('[data-resource="heat"] [data-action="generate"]'),
    tankButton: document.querySelector('[data-resource="tank"] [data-action="generate"]'),
    stationButton: document.querySelector('[data-resource="station"] [data-action="generate"]'),
    fluidButton: document.querySelector('[data-resource="fluid"] [data-action="generate"]'),
    jobSpeedButton: document.querySelector('[data-upgrade="speed"][data-resource="heat"]'),
    heatCapacityButton: document.querySelector('[data-upgrade="capacity"][data-resource="heat"]'),
    tankSpeedButton: document.querySelector('[data-upgrade="speed"][data-resource="tank"]'),
    tankCapacityButton: document.querySelector('[data-upgrade="capacity"][data-resource="tank"]'),
    stationSpeedButton: document.querySelector('[data-upgrade="speed"][data-resource="station"]'),
    itemCount: document.querySelector('[data-resource-count="heat"]'),
    itemBar: document.querySelector('[data-resource-bar="heat"]'),
    loadingBar: document.querySelector('[data-loading-bar="heat"]'),
    tankCount: document.querySelector('[data-resource-count="tank"]'),
    tankBar: document.querySelector('[data-resource-bar="tank"]'),
    tankLoadingBar: document.querySelector('[data-loading-bar="tank"]'),
    stationCount: document.querySelector('[data-resource-count="station"]'),
    stationBar: document.querySelector('[data-resource-bar="station"]'),
    stationLoadingBar: document.querySelector('[data-loading-bar="station"]'),
    fluidCount: document.querySelector('[data-resource-count="fluid"]'),
    fluidLoadingBar: document.querySelector('[data-loading-bar="fluid"]'),
    jobSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="heat"]'),
    heatCapacityLabel: document.querySelector('[data-upgrade-label="capacity"][data-resource="heat"]'),
    tankSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="tank"]'),
    tankCapacityLabel: document.querySelector('[data-upgrade-label="capacity"][data-resource="tank"]'),
    stationSpeedLabel: document.querySelector('[data-upgrade-label="speed"][data-resource="station"]'),
    tanksGroup: document.querySelector('.production-group[data-resource="tank"]'),
    tankProductionDetails: document.querySelector('[data-resource-details="tank"]'),
    stationGroup: document.querySelector('.production-group[data-resource="station"]'),
    stationProductionDetails: document.querySelector('[data-resource-details="station"]'),
    fluidGroup: document.querySelector('.production-group[data-resource="fluid"]'),
    fluidProductionDetails: document.querySelector('[data-resource-details="fluid"]'),
    armoryTabButton: document.querySelector('.tab-button[data-tab="armory-tab"]'),
    tabButtons: document.querySelectorAll('.tab-button'),
    tabContents: document.querySelectorAll('.tab-content'),
    loadingBars: document.querySelectorAll('[data-loading-bar], .worker-loading-bar')
};

const speedUpgrades = {
    heat: {
        canAfford: () => heatAmount >= upSpeedreq,
        getCost: () => upSpeedreq,
        button: dom.jobSpeedButton,
        label: dom.jobSpeedLabel,
        apply() {
            heatSpeed += 1;
            upSpeedreq = Math.round(Math.pow(1.05, heatSpeed) * 100) / 100;
            heatTime = 5000 / Math.log2(heatSpeed + 1);
            console.log(`Job speed upgraded! New heat time: ${heatTime}ms`);
            return { time: heatTime, cost: upSpeedreq, title: 'Heat Generation', costTitle: 'Upgrade Needs' };
        }
    },
    tank: {
        canAfford: () => heatAmount >= tankUpreq,
        getCost: () => tankUpreq,
        button: dom.tankSpeedButton,
        label: dom.tankSpeedLabel,
        apply() {
            tankSpeed += 1;
            tankUpreq = Math.round(5 * Math.pow(1.3, tankSpeed - 1) * 100) / 100;
            tankTime = 10000 / Math.log2(tankSpeed + 1);
            tankAutomationRate = 1000 / tankTime;
            return { time: tankTime, cost: tankUpreq, title: 'Tank generation', costTitle: 'Upgrade needs' };
        }
    },
    station: {
        canAfford: () => heatAmount >= stationUpreq,
        getCost: () => stationUpreq,
        button: dom.stationSpeedButton,
        label: dom.stationSpeedLabel,
        apply() {
            stationSpeed += 1;
            stationUpreq = Math.round(5 * Math.pow(1.3, stationSpeed - 1) * 100) / 100;
            stationTime = 20000 / Math.log2(stationSpeed + 1);
            return { time: stationTime, cost: stationUpreq, title: 'Station generation', costTitle: 'Upgrade needs' };
        }
    }
};

dom.heatButton.addEventListener('click', heatGenerate);
dom.tankButton.addEventListener('click', tankGenerate);
dom.stationButton.addEventListener('click', stationGenerate);
dom.fluidButton.addEventListener('click', fluidGenerate);
dom.jobSpeedButton.addEventListener('click', jobSpeedUP);
dom.heatCapacityButton.addEventListener('click', increaseHeatcap);
dom.tankSpeedButton.addEventListener('click', tankSpeedUP);
dom.tankCapacityButton.addEventListener('click', increaseTankCapacity);
dom.stationSpeedButton.addEventListener('click', stationSpeedUP);

// Hotkeys: Spacebar for Heat, 'T' for Tank
document.addEventListener('keydown', (event) => {
    if (event.code === 'Space' && !dom.heatButton.disabled) {
        heatGenerate();
    } else if (event.code === 'KeyT' && !dom.tankButton.disabled) {
        tankGenerate();
    }
});

dom.tabButtons.forEach(button => {
    button.addEventListener('click', () => {
        dom.tabButtons.forEach(btn => btn.classList.remove('active'));
        dom.tabContents.forEach(tab => tab.classList.add('hidden'));

        button.classList.add('active');
        document.getElementById(button.dataset.tab).classList.remove('hidden');
        document.dispatchEvent(new CustomEvent('gameTabChanged', {
            detail: { tabId: button.dataset.tab }
        }));

        // Ensure loading bars retain their state
        dom.loadingBars.forEach(bar => {
            if (bar.style.width !== '0%') {
                bar.classList.remove('hidden');
            }
        });
    });
});

// Unlock Armory at 10 heat
function showArmoryTab() {
    dom.armoryTabButton.classList.remove('hidden');
}

function formatAmount(value) {
    const rounded = Math.round(value * 1000) / 1000;
    if (Number.isInteger(rounded)) {
        return String(rounded);
    }
    return rounded.toFixed(3);
}

function setResourceBar(bar, ratio, isHeat = false) {
    const clampedRatio = Math.min(Math.max(ratio, 0), 1);
    const colorValue = Math.floor(255 * (1 - clampedRatio));
    const color = isHeat
        ? `rgb(255, ${colorValue}, ${colorValue})`
        : `rgb(${colorValue}, 255, ${colorValue})`;
    bar.style.setProperty('--bar-color', color);
    bar.style.width = `${clampedRatio * 100}%`;
}

function startTimedBar(loadingBar, durationMs, onComplete, hideOnComplete = false) {
    loadingBar.style.transition = `width ${durationMs}ms linear`;
    loadingBar.style.width = '100%';
    loadingBar.classList.remove('hidden');

    setTimeout(() => {
        loadingBar.style.width = '0%';
        loadingBar.style.transition = 'none';
        if (hideOnComplete) {
            loadingBar.classList.add('hidden');
        }
        onComplete();
    }, durationMs);
}

function updateSpeedButtonStates() {
    dom.jobSpeedButton.disabled = heatAmount < upSpeedreq;
    dom.tankSpeedButton.disabled = heatAmount < tankUpreq;
    dom.stationSpeedButton.disabled = heatAmount < stationUpreq;
}

function getTankCapacityUpgradeCost() {
    return Math.ceil(maxTanks * 0.6);
}

function updateTankCapacityButtonState() {
    const upgradeCost = getTankCapacityUpgradeCost();
    dom.tankCapacityButton.disabled = tankAmount < upgradeCost;
    dom.tankCapacityLabel.innerHTML =
        `Maximum Tank Capacity: ${maxTanks}<br>Upgrade needs: ${upgradeCost} Tank`;
}

function updateTankBar() {
    setResourceBar(dom.tankBar, (tankAmount + tankProgress) / maxTanks);
}

function updateTankCount() {
    const displayedTankAmount = Math.min(tankAmount + tankProgress, maxTanks);
    dom.tankCount.textContent = formatAmount(displayedTankAmount);
}

function updateTankButtonState() {
    const tankUnavailable = heatAmount < 10 || tankAmount >= maxTanks || tankGenerationInProgress;
    dom.tankButton.disabled = tankUnavailable;
    dom.tankButton.classList.toggle('heat-disabled', tankUnavailable);
}

function updateHeatAmount(newHeatAmount) {
    heatAmount = newHeatAmount;
    dom.itemCount.textContent = formatAmount(heatAmount);

    if (!stationUnlocked && tankAmount >= 10) {
        unlockStation();
    }
    if (!fluidUnlocked && heatAmount >= 1000) {
        unlockFluid();
    }

    setResourceBar(dom.itemBar, heatAmount / maxHeat, true);
    dom.heatButton.disabled = heatAmount >= maxHeat || heatGenerationInProgress;

    updateTankButtonState();
    updateSpeedButtonStates();
    updateStationButtonState();
    updateFluidButtonState();

    document.dispatchEvent(new Event('heatAmountUpdated'));
}

function updateFluidAmount(newFluidAmount) {
    fluidAmount = newFluidAmount;
    dom.fluidCount.textContent = formatAmount(fluidAmount);
    document.dispatchEvent(new Event('fluidAmountUpdated'));
}

function updateFluidButtonState() {
    const fluidUnavailable = !fluidUnlocked
        || heatAmount < fluidHeatCost
        || fluidGenerationInProgress;
    dom.fluidButton.disabled = fluidUnavailable;
    dom.fluidButton.classList.toggle('heat-disabled', fluidUnavailable);
}

function fluidGenerate() {
    if (!fluidUnlocked || heatAmount < fluidHeatCost || fluidGenerationInProgress) return;

    fluidGenerationInProgress = true;
    updateHeatAmount(heatAmount - fluidHeatCost);

    startTimedBar(dom.fluidLoadingBar, fluidTime, () => {
        fluidGenerationInProgress = false;
        updateFluidAmount(fluidAmount + 1);
        updateFluidButtonState();
    }, true);
}

function updateTankAmount(newTankAmount) {
    tankAmount = newTankAmount;
    updateTankCount();
    updateTankBar();

    dom.heatCapacityButton.disabled = tankAmount < capacityreq;
    updateTankCapacityButtonState();
    updateTankButtonState();

    if (!stationUnlocked && heatAmount >= 25) {
        unlockStation();
    }

    updateStationButtonState();
}

function unlockStation() {
    if (stationUnlocked) return;

    stationUnlocked = true;
    dom.stationGroup.classList.remove('hidden');
    dom.stationProductionDetails.classList.remove('hidden');
    updateStationButtonState();
}

function unlockFluid() {
    if (fluidUnlocked) return;

    fluidUnlocked = true;
    dom.fluidGroup.classList.remove('hidden');
    dom.fluidProductionDetails.classList.remove('hidden');
}

function stationButtonIsUnavailable() {
    return !stationUnlocked
        || heatAmount < 25
        || stationAmount >= maxStations
        || stationGenerationInProgress;
}

function updateStationButtonState() {
    dom.stationButton.disabled = stationButtonIsUnavailable();
}

function updateStationAmount(newStationAmount) {
    stationAmount = newStationAmount;
    dom.stationCount.textContent = formatAmount(stationAmount);
    document.dispatchEvent(new Event('stationAmountUpdated'));

    setResourceBar(dom.stationBar, stationAmount / maxStations);
    updateStationButtonState();
}

function stationGenerate() {
    if (stationButtonIsUnavailable()) return;

    stationGenerationInProgress = true;
    updateHeatAmount(heatAmount - 25);

    startTimedBar(dom.stationLoadingBar, stationTime, () => {
        stationGenerationInProgress = false;
        updateStationAmount(stationAmount + 1);
    }, true);
}

function heatGenerate() {
    if (heatAmount >= maxHeat || heatGenerationInProgress) return;

    heatGenerationInProgress = true;
    dom.heatButton.disabled = true;
    document.documentElement.style.setProperty('--heat-time', `${heatTime}ms`);

    startTimedBar(dom.loadingBar, heatTime, () => {
        heatGenerationInProgress = false;
        updateHeatAmount(Math.min(heatAmount + 1, maxHeat));

        // Unlock Tanks and Armory when heatAmount reaches 10 for the first time
        if (!firstTen && heatAmount >= 10) {
            console.log('Heat amount reached 10 for the first time.');
            firstTen = true;
            tankLine = 5;
            updateTankWorkerCount();
            dom.tanksGroup.classList.remove('hidden');
            dom.tankProductionDetails.classList.remove('hidden');
            showArmoryTab();
        }
    });
}

// Tank group logic
function tankGenerate() {
    if (heatAmount < 10 || tankAmount >= maxTanks || tankGenerationInProgress) {
        console.log('Tank generation is unavailable.');
        return;
    }

    tankGenerationInProgress = true;
    updateHeatAmount(heatAmount - 10);
    document.documentElement.style.setProperty('--tank-time', `${tankTime}ms`);

    startTimedBar(dom.tankLoadingBar, tankTime, () => {
        tankGenerationInProgress = false;
        updateTankAmount(tankAmount + 1);
        console.log(`Tank Amount: ${tankAmount}, Capacity Requirement: ${capacityreq}`);
    });
}

function upgradeSpeed(type) {
    const upgrade = speedUpgrades[type];
    if (!upgrade.canAfford()) return;

    updateHeatAmount(heatAmount - upgrade.getCost());
    const { time, cost, title, costTitle } = upgrade.apply();
    upgrade.label.innerHTML = `${title}: ${(time / 1000).toFixed(2)}s<br>${costTitle}: ${cost}`;
    upgrade.button.disabled = !upgrade.canAfford();
}

// Heat production Job Speed button logic
function jobSpeedUP() {
    upgradeSpeed('heat');
}

function tankSpeedUP() {
    upgradeSpeed('tank');
}

function stationSpeedUP() {
    upgradeSpeed('station');
}

function increaseTankCapacity() {
    const upgradeCost = getTankCapacityUpgradeCost();
    if (tankAmount < upgradeCost) {
        console.log('Not enough tanks to upgrade tank capacity.');
        return;
    }

    maxTanks = Math.round(maxTanks * 1.85);
    updateTankAmount(tankAmount - upgradeCost);
}

// Capacity button logic
function increaseHeatcap() {
    if (tankAmount < capacityreq) {
        console.log('Not enough tanks to increase heat capacity.');
        return;
    }

    tankAmount -= capacityreq;
    capacityreq = Math.floor(capacityreq * 1.325);
    maxHeat = Math.round(maxHeat * 1.35);
    console.log('New max heat capacity =', maxHeat);

    dom.heatCapacityLabel.innerHTML = `Maximum Heat Capacity: ${maxHeat}<br>Upgrade needs: ${capacityreq} Tank`;

    updateHeatAmount(heatAmount);
    updateTankAmount(tankAmount);
}

function updateAutomationTimer() {
    if (automationTimer === null && (heatWorkers > 0 || tankWorkers > 0 || fluidWorkers > 0)) {
        automationTimer = setInterval(runAutomationTick, automationTickTime);
    } else if (automationTimer !== null && heatWorkers === 0 && tankWorkers === 0 && fluidWorkers === 0) {
        clearInterval(automationTimer);
        automationTimer = null;
    }
}

function runAutomationTick() {
    if (heatWorkers > 0 && heatAmount < maxHeat) {
        const workerRateMultiplier = getWorkerRateMultiplier(heatWorkers);
        const heatPerTick = workerRateMultiplier * heatWorkerBaseRate * (5000 / heatTime) * automationTickTime / 500;
        updateHeatAmount(Math.min(heatAmount + heatPerTick, maxHeat));
    }

    if (fluidUnlocked && fluidAutomationEnabled && fluidWorkers > 0) {
        const workerRateMultiplier = getWorkerRateMultiplier(fluidWorkers);
        const fluidPerTick = workerRateMultiplier * heatWorkerBaseRate * (30000 / fluidTime) * automationTickTime / 500;
        updateFluidAmount(fluidAmount + fluidPerTick);
    }

    if (tankAutomationEnabled && tankWorkers > 0 && !tankGenerationInProgress) {
        let tanksProduced = 0;
        if (tankAmount >= maxTanks) {
            tankProgress = 0;
        } else if (heatAmount >= 10) {
            tankProgress += tankWorkers * tankAutomationRate * automationTickTime / 1000;

            while (tankProgress >= 1 && tankAmount < maxTanks && heatAmount >= 10) {
                tankProgress--;
                heatAmount -= 10;
                tankAmount++;
                tanksProduced++;
            }
            if (tankProgress < 1e-9) tankProgress = 0;

            if (tanksProduced > 0) {
                updateHeatAmount(heatAmount);
                if (tankAmount >= maxTanks) tankProgress = 0;
                updateTankAmount(tankAmount);
            }
        }

        if (tanksProduced === 0) {
            updateTankCount();
            updateTankBar();
            dom.tankBar.style.transition = `width ${automationTickTime}ms linear`;
        }
    }
}

function getWorkerRateMultiplier(workerCount) {
    if (workerCount <= 0) return 0;
    if (heatEfficiency === 1) return workerCount;
    return (1 - Math.pow(heatEfficiency, workerCount)) / (1 - heatEfficiency);
}
