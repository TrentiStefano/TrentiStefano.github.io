(() => {
  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const figure = hero.querySelector("figure");
  const pause = document.querySelector("#pause");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = Math.PI * 2;
  const { sin, cos, exp, PI } = Math;
  const clamp = (x) => Math.max(0, Math.min(x, 1));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const bell = (x) => exp(-x * x);
  const ease = (x) => 1 - (1 - clamp(x)) ** 3;
  const mix = (x, y, p) => x + (y - x) * p;
  let time = 0,
    paused = false,
    keyboard = false,
    resize = true,
    dirty = true;
  let width,
    height,
    radius,
    cx,
    cy,
    pigment,
    lastY = -1,
    lastTop;
  const pointer = { x: 0, y: 0, active: false };
  const magnet = { x: 0, y: 0, dx: 0, dy: 0 };
  const top = document.querySelector("#ink");
  const bottom = document.querySelector("#tide");
  const end = document.querySelector("#end");
  const work = document.querySelector("#Projects");
  const stream = document.createElement("canvas");
  stream.id = "stream";
  stream.setAttribute("aria-hidden", "true");
  work.prepend(stream);
  const cards = [...document.querySelectorAll(".media,.app-image")].map(
    (el) => ({
      el,
      image: el.firstElementChild,
      started: null,
      done: false,
    }),
  );

  function size(canvas, w, h) {
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4500000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    canvas.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function measure() {
    width = root.clientWidth;
    const rect = hero.getBoundingClientRect();
    const box = figure.getBoundingClientRect();
    height = rect.height;
    radius = box.width * 0.31;
    cx = box.left + box.width / 2;
    cy = box.top - rect.top + box.height / 2;
    size(top, width, height + 1);
    const depth = Math.min(172, Math.max(104, width * 0.112));
    size(bottom, width, depth);
    size(end, width, depth);
    size(stream, width, innerHeight);
    dirty = true;
    resize = false;
  }
  function context(canvas) {
    const c = canvas.getContext("2d");
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = pigment;
    return c;
  }
  function drop(c, x, y, r, stretch = 1, angle = 0) {
    c.beginPath();
    c.ellipse(x, y, r, r * stretch, angle, 0, tau);
    c.fill();
  }
  // Integrate the magnetic pull separately from the free waves. The field
  // keeps its velocity when the visitor changes direction.
  function attract(dt, offset) {
    const x = pointer.x - cx,
      y = pointer.y - offset - cy;
    const d = Math.hypot(x, y);
    const force = pointer.active
      ? smooth(d / (radius * 0.8)) *
        (1 - 0.76 * smooth((d - radius * 1.6) / width))
      : 0;
    for (const axis of ["x", "y"]) {
      const target = (force * (axis === "x" ? x : y)) / Math.max(d, 1);
      const v = "d" + axis;
      magnet[v] += (130 * (target - magnet[axis]) - 18 * magnet[v]) * dt;
      magnet[axis] += magnet[v] * dt;
    }
  }

  // Localised peaks grow along three migrating poles. A broad shoulder and
  // a narrow tip give a cluster a different silhouette at each orientation.
  function crown(c, t, fall, active) {
    const mx = active ? magnet.x : 0,
      my = active ? magnet.y : 0;
    const left = -2.38 + 0.34 * sin(t * 0.71);
    const right = -0.39 + 0.29 * cos(t * 0.81);
    const low = 2.04 + 0.4 * sin(t * 0.56);
    const shift = 0.15 * sin(t * 0.51);
    function surface(a) {
      const x = cos(a),
        y = sin(a);
      const pull = Math.pow(Math.max(0, x * mx + y * my), 9);
      const ridge =
        exp(10 * (cos(a - left) - 1)) +
        0.83 * exp(8 * (cos(a - right) - 1)) +
        0.7 * exp(15 * (cos(a - low) - 1));
      const slow =
        0.07 * sin(3 * a + t * 0.83) +
        0.044 * cos(5 * a - t * 0.68) +
        0.033 * sin(7 * a + 0.9 * t);
      const phase =
        45 * a +
        4.4 * sin(3 * a + t * 0.66) +
        1.2 * cos(6 * a - t * 0.59) -
        t * 1.35;
      const apex = Math.pow(0.5 + 0.5 * cos(phase), 2.6);
      const swell = 0.63 + 0.37 * sin(8 * a + 0.78 * t);
      const body = 1.139 + slow + ridge * 0.155 + pull * 0.28;
      const teeth = (0.008 + ridge * 0.255 + pull * 0.145) * swell * apex;
      const drain = fall * 0.32 * exp((y - 1) * 11);
      return (
        radius * (1.025 + (body + teeth - 1.025) * (1 - 0.68 * fall) + drain)
      );
    }

    // Field lines fan out near the poles and sink into the fluid elsewhere.
    c.save();
    c.strokeStyle = pigment;
    c.lineWidth = 0.85;
    for (let j = 1; j <= 7; j++) {
      c.globalAlpha = (1 - fall) * (0.9 - j * 0.087);
      c.beginPath();
      for (let i = 0; i <= 320; i++) {
        const a = (tau * i) / 320;
        const x = cos(a),
          y = sin(a);
        const focus =
          exp(4.5 * (cos(a - left) - 1)) +
          0.91 * exp(4 * (cos(a - low) - 1)) +
          0.85 * exp(5 * (cos(a - right) - 1));
        const pull = Math.pow(Math.max(0, x * mx + y * my), 6);
        const spread = 0.024 * j + 0.003 * j * j;
        const r =
          radius *
          (0.997 +
            0.066 * sin(3 * a + t * 0.83) +
            0.044 * cos(5 * a - t * 0.68) +
            (0.3 + spread) * focus +
            0.31 * pull);
        c.lineTo(cx + r * x, cy + r * y);
      }
      c.stroke();
    }
    c.restore();
    c.beginPath();
    for (let i = 0; i < 1440; i++) {
      const a = (i * tau) / 1440,
        r = surface(a);
      c.lineTo(cx + r * cos(a), cy + r * sin(a));
    }
    c.closePath();
    c.fill();
    // Pinch off droplets at the shoulder of a moving pole.
    for (let i = 0; i < 14; i++) {
      const a =
        [left, right, low][i % 3] + 0.64 * sin(i * 7.7 + t * 0.37) + shift;
      const cycle = 0.5 + 0.5 * sin(t * (0.68 + 0.03 * i) + i * 4.4);
      const r = surface(a) + radius * (cycle * 0.3 - 0.045);
      const s =
        radius *
        (0.011 + 0.04 * (0.5 + 0.5 * sin(i * 17.53)) ** 2) *
        (1 - 0.66 * fall);
      drop(
        c,
        cx + cos(a) * r,
        cy + sin(a) * r,
        s,
        1 + 0.65 * (1 - cycle),
        a + PI / 2,
      );
    }
  }

  function pour(offset, active) {
    const c = context(top);
    const t = time;
    const floor = height + 1;
    const gap = floor - cy - radius;
    const phase = reduced.matches
      ? 0
      : smooth((-offset - 5) / Math.max(190, cy * 0.96));
    const open = smooth(phase * 1.7);
    const pinch = smooth((phase - 0.48) / 0.39);
    const sweep = radius * 0.29 * sin(t * 0.5 + 0.7);
    const x = cx + sweep;
    // The reservoir rises to meet the neck. Its top edge extends across the
    // entire page and shares an exact fill with the inverted About section.
    c.beginPath();
    c.moveTo(0, floor);
    for (let i = 0; i <= 320; i++) {
      const u = i / 320;
      const wave =
        0.5 +
        0.23 * sin(8 * u + 0.44 * t) +
        0.18 * sin(15 * u - 0.36 * t) +
        0.085 * cos(29 * u + t * 0.63);
      const peak = bell((u * width - x) / (radius * (0.65 + phase)));
      const level =
        gap * (0.08 + wave * 0.22 + peak * (0.12 + 0.27 * open - 0.21 * pinch));
      c.lineTo(width * u, floor - level);
    }
    c.lineTo(width, floor);
    c.fill();
    const from = cy + radius * 0.79;
    const dist = floor - from;
    const neck = radius * (0.035 + 0.16 * open) * (1 - pinch);
    const head = from + dist * (0.24 + 0.54 * open - 0.48 * pinch);
    const mid = from + (head - from) * 0.55;
    const tip = mix(cx, x, open * (1 - pinch));
    const foot = radius * (0.056 + 0.12 * open) * (1 - pinch);
    c.beginPath();
    c.moveTo(cx - radius * 0.56, from);
    c.bezierCurveTo(
      cx - radius * 0.21,
      from + radius * 0.17,
      tip - neck,
      mid - radius * 0.045,
      tip - neck,
      mid,
    );
    c.bezierCurveTo(
      tip - neck,
      head - foot * 0.28,
      tip - foot,
      head - foot * 0.4,
      tip - foot,
      head,
    );
    c.bezierCurveTo(
      tip - foot,
      head + foot,
      tip + foot,
      head + foot,
      tip + foot,
      head,
    );
    c.bezierCurveTo(
      tip + foot,
      head - foot * 0.4,
      tip + neck,
      head - foot * 0.28,
      tip + neck,
      mid,
    );
    c.bezierCurveTo(
      tip + neck,
      mid - radius * 0.045,
      cx + radius * 0.28,
      from + radius * 0.17,
      cx + radius * 0.55,
      from,
    );
    c.fill();
    // A lip climbs from the pool to the descending drop and recedes
    // independently, leaving the liquid thread between them to snap.
    const merge =
      smooth((open - 0.27) / 0.54) * (1 - smooth((phase - 0.72) / 0.28));
    if (merge > 0) {
      const base = floor - gap * 0.17,
        crest = base - gap * 0.58 * merge;
      c.beginPath();
      c.moveTo(x - radius * 0.78, base);
      c.bezierCurveTo(
        x - radius * 0.24,
        base,
        x - radius * 0.13 * merge,
        crest,
        x,
        crest,
      );
      c.bezierCurveTo(
        x + radius * 0.13 * merge,
        crest,
        x + radius * 0.25,
        base,
        x + radius * 0.78,
        base,
      );
      c.lineTo(x + radius * 0.78, floor);
      c.lineTo(x - radius * 0.78, floor);
      c.fill();
    }
    crown(c, t, phase, !reduced.matches);
    for (let i = 0; i < 4; i++) {
      const v = (i * 0.27 + t * 0.21 + phase * 0.6) % 1;
      drop(
        c,
        cx + radius * (0.5 + i * 0.1) * sin(i * 4.8 + 0.6) + v * sweep,
        from + dist * v,
        radius * (0.02 + 0.037 * (i % 2)) * Math.sin(v * PI),
        1.3,
      );
    }
  }

  // Reuse the reservoir upside down as it releases the software projects.
  function shore(canvas, flip, offset) {
    const c = context(canvas),
      h = canvas.clientHeight;
    const t = time * 0.52;
    c.save();
    if (flip) {
      c.translate(0, h);
      c.scale(1, -1);
    }
    const at = 0.49 + 0.083 * sin(t);
    const depth = reduced.matches
      ? 0
      : smooth((innerHeight - offset) / innerHeight);
    c.beginPath();
    c.moveTo(0, 0);
    for (let i = 0; i <= 320; i++) {
      const u = i / 320;
      const swell =
        0.28 + 0.09 * sin(u * 8 + t) + 0.06 * cos(19 * u - t * 0.75);
      const bridge =
        bell((u - at) / 0.072) * 0.19 +
        bell((u - at) / 0.022) * (0.11 + depth * 0.14);
      c.lineTo(width * u, h * (swell + bridge));
    }
    c.lineTo(width, 0);
    c.fill();
    for (let i = 0; i < 5; i++) {
      const v = (time * 0.24 + i * 0.33 + depth * 0.76) % 1;
      drop(
        c,
        at * width + sin(5 * i + v) * h * 0.23,
        h * (0.42 + 0.54 * v),
        h * (i % 2 ? 0.037 : 0.068) * sin(PI * v),
        1.16,
      );
    }
    c.restore();
  }
  // Project a corrugated liquid front towards the four sides of a card.
  // The ink and the photograph travel through the same contour at different
  // times, so the first wave leaves a solid lip along the second.
  function mask(p, fromRight, seed) {
    if (p >= 1) return "";
    if (p <= 0) return "inset(50%)";
    const pts = [];
    const reach = smooth(p);
    const centerX = 0.06 + 0.44 * reach;
    const centerY = 0.25 + 0.25 * reach;
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * tau;
      const x = cos(a),
        y = sin(a);
      const square = 0.5 / Math.max(Math.abs(x), Math.abs(y));
      const ripple =
        sin(PI * p) *
        (0.051 * sin(4 * a + seed + p * 6) +
          0.019 * sin(8 * a - p * 8) +
          0.007 * cos(18 * a + seed + p * 9));
      const length =
        mix(0.044, mix(0.51, square, smooth((p - 0.5) * 2)), reach) + ripple;
      const xx = centerX + x * length;
      const yy = centerY + y * length;
      pts.push(
        ((fromRight ? 1 - xx : xx) * 100).toFixed(2) +
          "% " +
          (yy * 100).toFixed(2) +
          "%",
      );
    }
    return "polygon(" + pts.join(",") + ")";
  }
  function finish(card) {
    card.el.style.clipPath = "";
    card.image.style.clipPath = "";
    card.image.style.transform = "";
    card.done = true;
  }
  function gallery(now, active, projectBox) {
    const c = context(stream);
    const mobile = width <= 740;
    const r = mobile ? Math.min(width * 0.016, 8) : Math.min(18, width * 0.015);
    const gate = innerHeight * 0.91;
    const x = mobile ? width * 0.024 : width / 2;
    const y =
      gate - 48 + Math.min(46, innerHeight * 0.05) * sin(scrollY * 0.01);
    const areas = cards.map((card) => card.el.getBoundingClientRect());
    let inMotion = false;
    const show =
      active &&
      areas[2] &&
      projectBox.top < gate - 230 &&
      projectBox.bottom > gate;
    if (show) {
      const size =
        r *
        smooth((gate - projectBox.top - 230) / 125) *
        smooth((projectBox.bottom - gate) / 190);
      const bend = sin(scrollY * 0.018) * size * 0.74;
      c.beginPath();
      c.moveTo(x, y - size * 5);
      c.bezierCurveTo(
        x + bend * 1.6,
        y - size * 2,
        x + size * 1.22,
        y - size,
        x + size,
        y,
      );
      c.bezierCurveTo(
        x + size * 0.7,
        y + size * 1.38,
        x - size * 1.2,
        y + size * 1.35,
        x - size,
        y,
      );
      c.bezierCurveTo(
        x - size * 0.83,
        y - size * 1.2,
        x + bend * 1.5,
        y - size * 2,
        x,
        y - size * 5,
      );
      c.fill();
      drop(c, x - bend, y - size * 5.9, size * 0.26, 1.3);
      drop(c, x + bend * 0.75, y - size * 7, size * 0.14);
    }
    cards.forEach((card, i) => {
      const b = areas[i];
      if (!b.width) return;
      if (!active || b.top < innerHeight * 0.26) {
        if (!card.done) finish(card);
        return;
      }
      if (b.top > innerHeight + 65) {
        if (card.done || card.started !== null) {
          card.started = null;
          card.done = false;
          card.el.style.clipPath = "";
        }
        return;
      }
      if (card.done) return;
      const right = !mobile && b.left + b.width * 0.5 < x;
      if (card.started === null) {
        if (b.top > gate) {
          card.el.style.clipPath = b.top < innerHeight ? "inset(50%)" : "";
          return;
        }
        card.started = now + (right ? 0 : 0.05);
      }
      const elapsed = now - card.started;
      const p = clamp(
        Math.max(elapsed / 0.84, (gate - b.top) / (innerHeight * 0.46)),
      );
      if (p >= 1) {
        finish(card);
        return;
      }
      inMotion = true;
      card.el.style.clipPath = mask(clamp(p * 1.33), right, i);
      card.image.style.clipPath = mask(clamp((p - 0.095) / 0.905), right, i);
      card.image.style.transform = "scale(" + (1 + 0.14 * (1 - ease(p))) + ")";
      if (show && i >= 2 && p < 0.65) {
        const target = right ? b.right : b.left;
        const ty = b.top + b.height * 0.25;
        const w = r * sin((PI * p) / 0.65);
        if (Math.abs(target - x) > 100) return;
        c.beginPath();
        c.moveTo(x, y - w * 0.78);
        c.bezierCurveTo(x, ty, target, ty - w, target, ty - w * 2.35);
        c.lineTo(target, ty + w * 2.35);
        c.bezierCurveTo(target, ty + w, x, ty + w, x, y + w * 0.75);
        c.fill();
      }
    });
    return inMotion;
  }

  let rendering = false;
  function tick(now, delta) {
    if (document.hidden) return;
    if (resize) measure();
    const active = !paused && !reduced.matches;
    const position = hero.getBoundingClientRect().top;
    const changed = dirty || scrollY !== lastY || position !== lastTop;
    const dt = Math.min(0.032, delta / 1000);
    if (active) time += dt;
    const visible = position + height > 0;
    if (visible && (changed || active)) {
      if (active) attract(dt, position);
      pour(position, active);
    }
    for (const canvas of [bottom, end]) {
      const rect = canvas.getBoundingClientRect();
      if (
        dirty ||
        ((changed || active) && rect.bottom > 0 && rect.top < innerHeight)
      )
        shore(canvas, canvas === end, rect.top);
    }
    if (changed || rendering)
      rendering = gallery(
        now,
        active && !keyboard,
        work.getBoundingClientRect(),
      );
    dirty = false;
    lastY = scrollY;
    lastTop = position;
  }
  function palette() {
    pigment = getComputedStyle(root).getPropertyValue("--ink").trim();
    dirty = true;
  }
  palette();
  new MutationObserver(palette).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  new ResizeObserver(() => (resize = true)).observe(document.body);
  window.addEventListener("resize", () => (resize = true));
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }
  });
  root.addEventListener("pointerleave", () => (pointer.active = false));
  function input(isKey) {
    if (keyboard === isKey) return;
    keyboard = isKey;
    root.classList.toggle("keyboard", isKey);
    dirty = true;
  }
  document.addEventListener("keydown", () => input(true));
  document.addEventListener("pointerdown", () => input(false));
  document.addEventListener("wheel", () => input(false), { passive: true });
  reduced.addEventListener("change", () => (dirty = true));
  document.querySelector(".filters").addEventListener("click", () => {
    for (const card of cards) {
      card.done = false;
      card.started = null;
    }
    dirty = true;
  });
  pause.hidden = false;
  pause.addEventListener("click", () => {
    paused = !paused;
    root.classList.toggle("paused", paused);
    pause.title = paused ? "Play animations" : "Pause animations";
    pause.setAttribute("aria-label", pause.title);
    pause.textContent = paused ? "▶" : "Ⅱ";
    dirty = true;
  });
  gsap.ticker.add(tick);
})();
