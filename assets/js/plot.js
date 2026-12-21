// Absolute rotations of the two links per cycle. Coprime counts close each plot.
const rotations = [
  [23, -18],
  [17, 15],
  [21, -10],
  [13, 16],
];
const figure = document.querySelector("figure");
const trace = document.querySelector("#trace");
let current = 0;

function draw() {
  const [a, b] = rotations[current];
  const points = [];
  for (let i = 0; i <= 4096; i++) {
    const t = (i * Math.PI) / 2048;
    const x = 93 * Math.cos(a * t) + 55 * Math.cos(b * t);
    const y = 93 * Math.sin(a * t) + 55 * Math.sin(b * t);
    points.push(x.toFixed(2) + "," + y.toFixed(2));
  }
  trace.setAttribute("d", "M" + points.join("L") + "Z");
  trace.parentNode.setAttribute(
    "aria-label",
    "Two-link arm path with " + a + " and " + b + " rotations",
  );
}
draw();
figure.querySelector("button").hidden = false;
figure.querySelector("button").addEventListener("click", () => {
  current = (current + 1) % rotations.length;
  draw();
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    trace.animate([{ strokeDasharray: "0 1" }, { strokeDasharray: "1 1" }], {
      duration: 700,
      easing: "ease-out",
    });
  }
});
