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

document.querySelector('a[href="#masters"]').addEventListener("click", () => {
  if (document.querySelector("#masters").hidden)
    filters.querySelector("button").click();
});
