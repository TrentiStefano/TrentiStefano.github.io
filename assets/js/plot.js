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

// The header steps aside while reading and returns on the way back up.
const header = document.querySelector("header");
let previous = scrollY;
addEventListener(
  "scroll",
  () => {
    const y = Math.max(0, scrollY);
    header.classList.toggle("stuck", y > 100);
    if (Math.abs(y - previous) < 6) return;
    header.classList.toggle("away", y > previous && y > 160);
    previous = y;
  },
  { passive: true },
);

const links = [...document.querySelectorAll("nav a")];
const spy = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      const link = links.find((a) => a.hash === "#" + target.id);
      if (isIntersecting) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  },
  { rootMargin: "-50% 0px -50% 0px" },
);
for (const link of links) spy.observe(document.querySelector(link.hash));
