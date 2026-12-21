const root = document.documentElement;
const theme = document.querySelector("#theme");
const system = matchMedia("(prefers-color-scheme: dark)");
let preferred = root.dataset.theme;
function setTheme() {
  root.dataset.theme = preferred || (system.matches ? "dark" : "light");
  theme.setAttribute("aria-pressed", root.dataset.theme === "dark");
}
setTheme();
theme.hidden = false;
system.addEventListener("change", setTheme);
theme.addEventListener("click", () => {
  preferred = root.dataset.theme === "dark" ? "light" : "dark";
  setTheme();
  try {
    localStorage.setItem("theme", preferred);
  } catch {}
});

const filters = document.querySelector(".filters");
filters.hidden = false;
filters.addEventListener("click", (event) => {
  const selected = event.target.closest("button");
  if (!selected) return;
  for (const button of filters.children)
    button.setAttribute("aria-pressed", button === selected);
  for (const card of document.querySelectorAll("[data-category]")) {
    card.hidden =
      selected.textContent !== "All" &&
      selected.textContent !== card.dataset.category;
  }
});

// Plot the tip of a two-link arm around the portrait.
const points = [];
for (let i = 0; i <= 4096; i++) {
  const t = (i * Math.PI) / 2048;
  const x = 130 * Math.cos(17 * t) + 21 * Math.cos(-24 * t);
  const y = 130 * Math.sin(17 * t) + 21 * Math.sin(-24 * t);
  points.push(x.toFixed(2) + "," + y.toFixed(2));
}
document
  .querySelector("#trace")
  .setAttribute("d", "M" + points.join("L") + "Z");

const portrait = document.querySelector("figure");
const pause = document.querySelector("#pause");
pause.hidden = false;
pause.addEventListener("click", () => {
  const paused = portrait.classList.toggle("paused");
  pause.textContent = paused ? "▶" : "Ⅱ";
  pause.title = paused ? "Play portrait animation" : "Pause portrait animation";
  pause.setAttribute("aria-label", pause.title);
  portrait.style.transform = "";
});
const tracker = document.querySelector("#tracker");
const motion = matchMedia("(prefers-reduced-motion: no-preference)");
document.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" || !motion.matches) {
    tracker.style.opacity = 0;
    return;
  }
  const over = Boolean(event.target.closest("a,button"));
  tracker.style.transform =
    "translate(" +
    event.clientX +
    "px," +
    event.clientY +
    "px) scale(" +
    (over ? 1.5 : 1) +
    ")";

  tracker.classList.toggle("over", over);
  if (!portrait.classList.contains("paused")) {
    const x = event.clientX / innerWidth - 0.5;
    const y = event.clientY / innerHeight - 0.5;
    portrait.style.transform =
      "perspective(1000px) rotateY(" +
      x * 17 +
      "deg) rotateX(" +
      -y * 14 +
      "deg)";
  }
  tracker.style.opacity = 1;
});
root.addEventListener("pointerleave", () => (tracker.style.opacity = 0));
