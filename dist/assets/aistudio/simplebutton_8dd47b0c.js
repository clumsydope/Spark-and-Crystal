const buttons = [...document.querySelectorAll(".action")];
const punchSound = document.querySelector("#punch-sound");
const enemyDeadSound = document.querySelector("#enemy-dead-sound");
const hpMeter = document.querySelector(".top-rectangle");
const hpFill = hpMeter?.querySelector(".hp-fill");
const hpLabel = hpMeter?.querySelector(".hp-label");

if (buttons.length !== 6 ||
    !(punchSound instanceof HTMLAudioElement) ||
    !(enemyDeadSound instanceof HTMLAudioElement) ||
    !(hpMeter instanceof HTMLElement) ||
    !(hpFill instanceof HTMLElement) ||
    !(hpLabel instanceof HTMLElement)) {
  throw new Error("The buttons, punch audio, or HP meter elements are missing.");
}

const maxHp = 600;
let currentHp = maxHp;

for (const button of buttons) {
  const water = button.querySelector(".water");

  if (!(button instanceof HTMLButtonElement) || !(water instanceof HTMLElement)) {
    throw new Error("A button or its water animation is missing.");
  }

  button.addEventListener("click", () => {
    if (button.disabled) {
      return;
    }

    const wasAlive = currentHp > 0;
    currentHp = Math.max(0, currentHp - 80);
    hpFill.style.width = `${(currentHp / maxHp) * 100}%`;
    hpLabel.textContent = `${currentHp} HP`;
    hpMeter.setAttribute("aria-valuenow", String(currentHp));
    hpMeter.setAttribute("aria-valuetext", `${currentHp} HP`);

    if (wasAlive && currentHp === 0) {
      enemyDeadSound.currentTime = 0;
      enemyDeadSound.play().catch((error) => {
        console.error("Could not play enemydead.mp3:", error);
      });
    }

    button.disabled = true;
    button.classList.add("is-loading");

    punchSound.currentTime = 0;
    punchSound.play().catch((error) => {
      console.error("Could not play punch.mp3:", error);
    });
  });

  water.addEventListener("animationend", (event) => {
    if (event.animationName !== "drain-water") {
      return;
    }

    button.classList.remove("is-loading");
    button.disabled = false;
  });
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
    return;
  }

  const button = buttons.find((candidate) => candidate.dataset.shortcut === event.code);
  if (!button) {
    return;
  }

  event.preventDefault();
  button.click();
});
