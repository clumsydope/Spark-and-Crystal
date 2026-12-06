const workerHeatCost = 10;
let workerTrainTime = 60000;
let totalWorker = 0;
let workerCapacity = 10;
let heatLine = 5;
let stationLine = 5;
let fluidLine = 5;
let idleWorker = 0;
let workerTrainingInProgress = false;
let workerTrainingStartedAt = 0;
let heatWorkers = 0;
let tankWorkers = 0;
let fluidWorkers = 0;
let stationEfficiency = 0.6;
let stationEfficiencyLV = 1;
let stationEfficiencyREQ = 10;
let automationEnabled = false;
let tankAutomationEnabled = false;
let fluidAutomationEnabled = false;
const workerLineStationLV = {
    heat: 1,
    tank: 1,
    station: 1,
    fluid: 1
};

function getWorkerLine(production) {
    switch (production) {
        case 'heat': return heatLine;
        case 'tank': return tankLine;
        case 'station': return stationLine;
        case 'fluid': return fluidLine;
        default: throw new Error(`Unknown production group: ${production}`);
    }
}

function increaseWorkerLine(production) {
    switch (production) {
        case 'heat': heatLine++; break;
        case 'tank': tankLine++; break;
        case 'station': stationLine++; break;
        case 'fluid': fluidLine++; break;
        default: throw new Error(`Unknown production group: ${production}`);
    }
}

function getWorkerLineStationCost(production) {
    return 0.5 * Math.pow(workerLineStationLV[production], 1.5);
}

function updateWorkerLineUpgradeStates() {
    document.querySelectorAll('[data-line-upgrade]').forEach(button => {
        const production = button.dataset.lineUpgrade;
        const cost = getWorkerLineStationCost(production);
        button.disabled = stationAmount < cost;
        document.querySelector(`[data-line-label="${production}"]`).innerHTML =
            `Worker cap: ${getWorkerLine(production)}<br>Upgrade needs: ${formatAmount(cost)} Station`;
    });
}

function upgradeWorkerLine(production) {
    const cost = getWorkerLineStationCost(production);
    if (stationAmount < cost) return;

    updateStationAmount(stationAmount - cost);
    increaseWorkerLine(production);
    workerLineStationLV[production]++;

    if (production === 'heat') updateHeatWorkerCount();
    if (production === 'tank') updateTankWorkerCount();
    if (production === 'fluid') updateFluidWorkerCount();
    updateWorkerLineUpgradeStates();
}

const workerButton = document.querySelector('.worker-button');
const workerBar = document.querySelector('.worker-bar');
const workerCount = document.querySelector('.worker-count');
const workerLoadingBar = document.querySelector('.worker-loading-bar');
const workerCostLabel = document.querySelector('.worker-cost-label');
const heatEfficiencyButton = document.querySelector('[data-efficiency-upgrade="heat"]');
const stationEfficiencyButton = document.querySelector('[data-efficiency-upgrade="station"]');

function updateWorkerButtonLabel() {
    workerCostLabel.textContent = `${workerHeatCost} Heat`;
}

function updateWorkerAvailability() {
    if (totalWorker === 0) return;

    let availabilityLabel = document.querySelector('.worker-availability');
    if (!availabilityLabel) {
        availabilityLabel = document.createElement('span');
        availabilityLabel.classList.add('worker-availability');
        const workerIcon = document.createElement('img');
        workerIcon.src = 'worker256.png';
        workerIcon.alt = 'Idle workers';
        const availabilityCount = document.createElement('span');
        availabilityCount.classList.add('worker-availability-count');
        availabilityLabel.append(workerIcon, availabilityCount);
        document.querySelector('.tabs').appendChild(availabilityLabel);
    }

    availabilityLabel.querySelector('.worker-availability-count').textContent =
        `${idleWorker} / ${totalWorker}`;
}

function updateHeatWorkerCount() {
    document.querySelector('[data-worker-count="heat"]').textContent = `${heatWorkers} / ${heatLine}`;
    document.querySelector('[data-worker-action="add"][data-resource="heat"]').disabled = !automationEnabled
        || idleWorker <= 0
        || heatWorkers >= heatLine;
    updateWorkerAvailability();
    updateTankWorkerCount();
    updateFluidWorkerCount();
}

function updateTankWorkerCount() {
    document.querySelector('[data-worker-count="tank"]').textContent = `${tankWorkers} / ${tankLine}`;
    document.querySelector('[data-worker-action="add"][data-resource="tank"]').disabled = !tankAutomationEnabled
        || idleWorker <= 0
        || tankWorkers >= tankLine;
    document.querySelector('[data-worker-action="remove"][data-resource="tank"]').disabled = tankWorkers === 0;
}

function updateFluidWorkerCount() {
    document.querySelector('[data-worker-count="fluid"]').textContent = `${fluidWorkers} / ${fluidLine}`;
    document.querySelector('[data-worker-action="add"][data-resource="fluid"]').disabled = !fluidAutomationEnabled
        || idleWorker <= 0
        || fluidWorkers >= fluidLine;
    document.querySelector('[data-worker-action="remove"][data-resource="fluid"]').disabled = fluidWorkers === 0;
}

function updateHeatEfficiencyUpgradeState() {
    document.querySelector('[data-efficiency-label="heat"]').innerHTML =
        `Worker Contribution: ${(heatEfficiency * 100).toFixed(1)}%<br>Upgrade needs: ${heatEfficiencyREQ.toFixed(2)} Fluid`;
    heatEfficiencyButton.disabled = fluidAmount < heatEfficiencyREQ;
}

function upgradeHeatEfficiency() {
    if (fluidAmount < heatEfficiencyREQ) return;

    updateFluidAmount(fluidAmount - heatEfficiencyREQ);
    heatEfficiencyLV++;
    heatEfficiency = 0.6 + 1.5 * Math.log10((heatEfficiencyLV + 56) / 57);
    heatEfficiencyREQ = 10 * Math.log2(heatEfficiencyLV + 1);
    updateHeatEfficiencyUpgradeState();
}

function updateStationEfficiencyUpgradeState() {
    document.querySelector('[data-efficiency-label="station"]').innerHTML =
        `Worker Contribution: ${(stationEfficiency * 100).toFixed(1)}%<br>Upgrade needs: ${stationEfficiencyREQ.toFixed(2)} Fluid`;
    stationEfficiencyButton.disabled = fluidAmount < stationEfficiencyREQ;
}

function upgradeStationEfficiency() {
    if (fluidAmount < stationEfficiencyREQ) return;

    updateFluidAmount(fluidAmount - stationEfficiencyREQ);
    stationEfficiencyLV++;
    stationEfficiency = 0.6 + 1.5 * Math.log10((stationEfficiencyLV + 56) / 57);
    stationEfficiencyREQ = 10 * Math.log2(stationEfficiencyLV + 1);
    updateStationEfficiencyUpgradeState();
}

function resumeWorkerTrainingProgress() {
    if (!workerTrainingInProgress) return;

    const elapsed = Math.min(Date.now() - workerTrainingStartedAt, workerTrainTime);
    const remaining = workerTrainTime - elapsed;
    workerLoadingBar.style.transition = 'none';
    workerLoadingBar.style.width = `${(elapsed / workerTrainTime) * 100}%`;
    void workerLoadingBar.offsetWidth;

    if (remaining > 0) {
        workerLoadingBar.style.transition = `width ${remaining}ms linear`;
        workerLoadingBar.style.width = '100%';
    }
}

function createAutomationButton() {
    const heatGroup = document.querySelector('.production-group[data-resource="heat"]');
    const tankRightSection = document.querySelector('.production-group[data-resource="tank"] .resource-main');
    const fluidRightSection = document.querySelector('.production-group[data-resource="fluid"] .resource-main');

    const heatAutomationSection = document.createElement('div');
    heatAutomationSection.classList.add('automation-section', 'right-section');

    const heatAutomationButton = document.createElement('button');
    heatAutomationButton.type = 'button';
    heatAutomationButton.classList.add('automation-button', 'heat-automation-button');
    heatAutomationButton.innerHTML = 'Enable<br>Automation';
    heatAutomationSection.appendChild(heatAutomationButton);
    heatGroup.appendChild(heatAutomationSection);
    heatAutomationButton.addEventListener('click', toggleAutomation);

    const tankAutomationSection = document.createElement('div');
    tankAutomationSection.classList.add('automation-section', 'right-section');

    const tankAutomationButton = document.createElement('button');
    tankAutomationButton.type = 'button';
    tankAutomationButton.classList.add('automation-button', 'tank-automation-button');
    tankAutomationButton.innerHTML = 'Enable<br>Automation';
    tankAutomationSection.appendChild(tankAutomationButton);
    tankRightSection.appendChild(tankAutomationSection);
    tankAutomationButton.addEventListener('click', toggleTankAutomation);

    const fluidAutomationSection = document.createElement('div');
    fluidAutomationSection.classList.add('automation-section', 'right-section');

    const fluidAutomationButton = document.createElement('button');
    fluidAutomationButton.type = 'button';
    fluidAutomationButton.classList.add('automation-button', 'fluid-automation-button');
    fluidAutomationButton.innerHTML = 'Enable<br>Automation';
    fluidAutomationSection.appendChild(fluidAutomationButton);
    fluidRightSection.appendChild(fluidAutomationSection);
    fluidAutomationButton.addEventListener('click', toggleFluidAutomation);
}

function trainWorker() {
    if (workerTrainingInProgress) return;
    if (heatAmount < workerHeatCost) {
        console.log('Not enough heat to train a worker.');
        return;
    }
    if (totalWorker >= workerCapacity) {
        console.log('Maximum worker limit reached.');
        return;
    }

    workerTrainingInProgress = true;
    workerTrainingStartedAt = Date.now();
    updateHeatAmount(heatAmount - workerHeatCost);
    if (heatAmount < maxHeat) {
        document.querySelector('[data-resource="heat"] [data-action="generate"]').disabled = false;
    }

    workerButton.disabled = true;
    workerLoadingBar.classList.remove('hidden');
    workerLoadingBar.style.transition = 'none';
    workerLoadingBar.style.width = '0%';
    void workerLoadingBar.offsetWidth;
    workerLoadingBar.style.transition = `width ${workerTrainTime}ms linear`;
    workerLoadingBar.style.width = '100%';

    setTimeout(() => {
        totalWorker++;
        idleWorker++;
        workerTrainingInProgress = false;
        workerTrainingStartedAt = 0;
        workerCount.textContent = `${totalWorker}`;
        workerBar.style.width = `${(totalWorker / workerCapacity) * 100}%`;

        const workerRatio = totalWorker / workerCapacity;
        const colorValue = Math.floor(255 * (1 - workerRatio));
        workerBar.style.backgroundColor = `rgb(${colorValue}, ${255 - colorValue}, 50)`;

        workerLoadingBar.style.transition = 'none';
        workerLoadingBar.style.width = '0%';
        workerLoadingBar.classList.add('hidden');
        workerButton.disabled = heatAmount < workerHeatCost || totalWorker >= workerCapacity;

        if (totalWorker === 1) {
            createAutomationButton();
        }

        updateHeatWorkerCount();
        updateHeatAmount(heatAmount);
    }, workerTrainTime);
}

function toggleAutomation() {
    automationEnabled = !automationEnabled;

    if (!automationEnabled) {
        idleWorker += heatWorkers;
        heatWorkers = 0;
    }

    updateHeatWorkerCount();
    document.querySelector('.heat-automation-button').innerHTML = automationEnabled
        ? 'Disable<br>Automation'
        : 'Enable<br>Automation';
    document.querySelector('[data-resource="heat"] [data-action="generate"]').classList.toggle('hidden', automationEnabled);
    document.querySelector('[data-worker-controls="heat"]').classList.toggle('hidden', !automationEnabled);
    updateAutomationTimer();
}

function assignHeatWorker() {
    if (!automationEnabled || idleWorker === 0 || heatWorkers >= heatLine) return;

    idleWorker--;
    heatWorkers++;
    updateHeatWorkerCount();
    updateAutomationTimer();
}

function unassignHeatWorker() {
    if (heatWorkers === 0) return;

    heatWorkers--;
    idleWorker++;
    updateHeatWorkerCount();
    updateAutomationTimer();
}

function toggleTankAutomation() {
    tankAutomationEnabled = !tankAutomationEnabled;

    if (!tankAutomationEnabled) {
        idleWorker += tankWorkers;
        tankWorkers = 0;
    }

    updateHeatWorkerCount();
    document.querySelector('.tank-automation-button').innerHTML = tankAutomationEnabled
        ? 'Disable<br>Automation'
        : 'Enable<br>Automation';
    document.querySelector('[data-resource="tank"] [data-action="generate"]').classList.toggle('hidden', tankAutomationEnabled);
    document.querySelector('[data-worker-controls="tank"]').classList.toggle('hidden', !tankAutomationEnabled);
    updateAutomationTimer();
}

function toggleFluidAutomation() {
    fluidAutomationEnabled = !fluidAutomationEnabled;

    if (!fluidAutomationEnabled) {
        idleWorker += fluidWorkers;
        fluidWorkers = 0;
    }

    updateHeatWorkerCount();
    document.querySelector('.fluid-automation-button').innerHTML = fluidAutomationEnabled
        ? 'Disable<br>Automation'
        : 'Enable<br>Automation';
    document.querySelector('[data-resource="fluid"] [data-action="generate"]').classList.toggle('hidden', fluidAutomationEnabled);
    document.querySelector('[data-worker-controls="fluid"]').classList.toggle('hidden', !fluidAutomationEnabled);
    updateAutomationTimer();
}

function assignFluidWorker() {
    if (!fluidAutomationEnabled || idleWorker <= 0 || fluidWorkers >= fluidLine) return;

    idleWorker--;
    fluidWorkers++;
    updateHeatWorkerCount();
    updateAutomationTimer();
}

function unassignFluidWorker() {
    if (fluidWorkers === 0) return;

    fluidWorkers--;
    idleWorker++;
    updateHeatWorkerCount();
    updateAutomationTimer();
}

function assignTankWorker() {
    if (!tankAutomationEnabled || idleWorker <= 0 || tankWorkers >= tankLine) return;

    idleWorker--;
    tankWorkers++;
    updateHeatWorkerCount();
    updateAutomationTimer();
}

function unassignTankWorker() {
    if (tankWorkers === 0) return;

    tankWorkers--;
    idleWorker++;
    updateHeatWorkerCount();
    updateAutomationTimer();
}

document.addEventListener('heatAmountUpdated', () => {
    workerButton.disabled = heatAmount < workerHeatCost
        || totalWorker >= workerCapacity
        || workerTrainingInProgress;
});

document.addEventListener('fluidAmountUpdated', updateHeatEfficiencyUpgradeState);
document.addEventListener('fluidAmountUpdated', updateStationEfficiencyUpgradeState);
document.addEventListener('gameTabChanged', event => {
    if (event.detail.tabId === 'armory-tab') {
        resumeWorkerTrainingProgress();
    }
});

updateWorkerButtonLabel();
updateHeatWorkerCount();
updateHeatEfficiencyUpgradeState();
updateStationEfficiencyUpgradeState();
updateWorkerLineUpgradeStates();
workerButton.addEventListener('click', trainWorker);
heatEfficiencyButton.addEventListener('click', upgradeHeatEfficiency);
stationEfficiencyButton.addEventListener('click', upgradeStationEfficiency);
document.querySelectorAll('[data-line-upgrade]').forEach(button => {
    button.addEventListener('click', () => upgradeWorkerLine(button.dataset.lineUpgrade));
});
document.addEventListener('stationAmountUpdated', updateWorkerLineUpgradeStates);
document.querySelector('[data-worker-action="add"][data-resource="heat"]').addEventListener('click', assignHeatWorker);
document.querySelector('[data-worker-action="remove"][data-resource="heat"]').addEventListener('click', unassignHeatWorker);
document.querySelector('[data-worker-action="add"][data-resource="tank"]').addEventListener('click', assignTankWorker);
document.querySelector('[data-worker-action="remove"][data-resource="tank"]').addEventListener('click', unassignTankWorker);
document.querySelector('[data-worker-action="add"][data-resource="fluid"]').addEventListener('click', assignFluidWorker);
document.querySelector('[data-worker-action="remove"][data-resource="fluid"]').addEventListener('click', unassignFluidWorker);
