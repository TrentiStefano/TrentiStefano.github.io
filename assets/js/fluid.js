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
  const ease = (x) => 1 - (1 - clamp(x)) ** 2.4;
  // One ferrofluid spike per unit of x: wide foot, concave flanks, sharp tip.
  const cusp = (x) => (1 - Math.abs(2 * (x - Math.floor(x)) - 1)) ** 2.1;
  const mix = (x, y, p) => x + (y - x) * p;
  // Two equal arcs that leave and arrive vertically: the widest bend that fits.
  function bend(from, to, length, y) {
    const d = Math.abs(to - from);
    if (y <= 0 || d < 0.01) return from;
    if (y >= length) return to;
    const R = (length * length + d * d) / (4 * d);
    const near = Math.min(y, length - y);
    const x = R - Math.sqrt(R * R - near * near);
    return mix(from, to, (y * 2 < length ? x : d - x) / d);
  }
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

  const about = document.querySelector("#About");
  const footer = document.querySelector("footer");
  const grid = document.querySelector(".grid");
  let rise = 0,
    poleX = 0;
  const stream = document.createElement("canvas");
  stream.id = "stream";
  stream.setAttribute("aria-hidden", "true");
  document.body.prepend(stream);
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
    size(stream, width, innerHeight);
    dirty = true;
    resize = false;
  }
  function context(canvas) {
    const c = canvas.getContext("2d");
    // Clear in device pixels: the scale drops below 1 when zoomed out.
    c.save();
    c.resetTransform();
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.restore();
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
        (1 - 0.6 * smooth((d - radius * 1.6) / width))
      : 0;
    for (const axis of ["x", "y"]) {
      const target = (force * (axis === "x" ? x : y)) / Math.max(d, 1);
      const v = "d" + axis;
      magnet[v] += (130 * (target - magnet[axis]) - 18 * magnet[v]) * dt;
      magnet[axis] += magnet[v] * dt;
    }
  }

  // Rosensweig spikes: evenly packed cones whose height follows the field.
  // The field has a strong pole facing the pointer and a weak one opposite.
  const SPIKES = 58;
  function crown(c, t, fall, active) {
    const born = active ? ease(t / 1.1) : 1;
    const grown = active ? ease((t - 0.35) / 1.5) : 1;
    const hold = active ? Math.min(1, Math.hypot(magnet.x, magnet.y)) : 0;
    const idle = -0.85 + 0.75 * sin(t * 0.27) + 0.2 * sin(t * 0.61);
    const mx = (active ? magnet.x : 0) + (1 - hold) * cos(idle);
    const my = (active ? magnet.y : 0) + (1 - hold) * sin(idle);
    const field = (x, y) => {
      const d = x * mx + y * my;
      const e = x * (0.55 * my - 0.83 * mx) - y * (0.55 * mx + 0.83 * my);
      return exp(3.6 * (d - 1)) + 0.55 * exp(5.5 * (e - 1));
    };
    const calm = 1 - 0.85 * fall;
    const skin = (a, f) =>
      1 + (0.055 + 0.1 * f * calm + 0.012 * sin(3 * a + t * 0.6)) * born;
    const height = (y, f) =>
      (0.012 + 0.4 * f) * grown * calm * (1 - exp(9 * (y - 1)));

    // Field lines wrap the envelope of the spikes and open up at the poles.
    c.save();
    c.strokeStyle = pigment;
    c.lineWidth = 0.9;
    for (let j = 1; j <= 4; j++) {
      c.globalAlpha = (1 - fall) * grown * (0.62 - j * 0.1);
      c.beginPath();
      for (let i = 0; i <= 240; i++) {
        const a = (tau * i) / 240,
          x = cos(a),
          y = sin(a),
          f = field(x, y);
        const r =
          radius *
          (skin(a, f) + height(y, f) + grown * j * (0.008 + 0.055 * f));
        c.lineTo(cx + r * x, cy + r * y);
      }
      c.stroke();
    }
    c.restore();

    c.beginPath();
    for (let i = 0; i < 2320; i++) {
      const a = (i * tau) / 2320,
        x = cos(a),
        y = sin(a),
        f = field(x, y);
      const u = (a / tau) * SPIKES + t * 0.16;
      const id = ((Math.floor(u) % SPIKES) + SPIKES) % SPIKES;
      const own = 0.84 + 0.16 * sin(id * 2.4 + t * 1.7);
      const drain = fall * 0.2 * exp((y - 1) * 11);
      const r = radius * (skin(a, f) + height(y, f) * own * cusp(u) + drain);
      c.lineTo(cx + r * x, cy + r * y);
    }
    c.closePath();
    c.fill();

    // A few droplets hover over the strong pole, pulled out and drawn back.
    const pole = Math.atan2(my, mx);
    for (let i = 0; i < 5; i++) {
      const a = pole + (i - 2) * 0.27 + 0.05 * sin(t * 0.5 + i);
      const x = cos(a),
        y = sin(a),
        f = field(x, y);
      const lift = 0.5 + 0.5 * sin(t * (0.7 + 0.07 * i) + i * 2.3);
      const r = radius * (skin(a, f) + height(y, f) * (0.7 + 0.62 * lift));
      drop(
        c,
        cx + x * r,
        cy + y * r,
        radius * (0.01 + 0.012 * ((i * 3) % 4)) * 0.62 * grown * (1 - fall),
        1.35 - 0.35 * lift,
        a + PI / 2,
      );
    }
  }

  const drained = (offset) =>
    smooth((-offset - 5) / Math.max(190, cy * 0.96));
  function pour(offset, active) {
    const c = context(top);
    const phase = active ? drained(offset) : 0;
    crown(c, time, phase, !reduced.matches);
  }

  // Ink floods a card from the point where its arm touches the edge. The
  // photograph follows the same front a moment later, so a band of liquid
  // with live spikes always leads the picture.
  function flood(p, w, h, fromRight, seed, spiked) {
    if (p <= 0) return "inset(50%)";
    if (p >= 1) return "";
    const R = Math.hypot(w, h * 0.75) * 1.1 * p;
    const spike = spiked ? Math.min(30, R * 0.2) * (1 - p * p) : 0;
    const pts = [];
    for (let i = 0; i < 400; i++) {
      const a = (i / 400) * tau;
      const r =
        R *
          (1 +
            (1 - p) *
              (0.075 * sin(3 * a + seed + p * 4) +
                0.04 * sin(5 * a - seed - p * 5))) +
        spike * cusp(i / 10);
      const x = (fromRight ? w : 0) + r * cos(a);
      pts.push(
        x.toFixed(1) + "px " + (h * 0.25 + r * sin(a)).toFixed(1) + "px",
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
  // Reveal the cards and report where each one needs an arm of liquid.
  function stations(now, active, mobile) {
    const H = innerHeight;
    const arms = [];
    const seats = cards.map((card) => card.el.getBoundingClientRect());
    for (const [i, b] of seats.entries()) {
      if (!b.width) continue;
      const card = cards[i];
      const right = !mobile && b.left + b.width * 0.5 < width / 2;
      let grow = 1;
      if (!active || b.top < H * 0.12) {
        if (!card.done) finish(card);
      } else if (b.top > H + 60) {
        card.started = null;
        card.done = false;
        card.el.style.clipPath = "inset(50%)";
        card.image.style.clipPath = "";
      } else if (!card.done) {
        // Scrolling pulls the ink through the card. If the reader stops part
        // way, the same exposure finishes on its own.
        const travel = H * 0.94 - b.top - b.height * 0.12;
        if (travel < 0) {
          card.el.style.clipPath = "inset(50%)";
          continue;
        }
        card.started ??= now;
        const p = clamp(
          Math.max((now - card.started) / 1.5, travel / Math.min(520, H * 0.6)),
        );
        grow = clamp(p / 0.16);
        if (p >= 1) finish(card);
        else {
          const q = (p - 0.12) / 0.88;
          card.el.style.clipPath = flood(
            ease(q * 1.25),
            b.width,
            b.height,
            right,
            i,
            true,
          );
          card.image.style.clipPath = flood(
            ease((q - 0.16) / 0.84),
            b.width,
            b.height,
            right,
            i,
            false,
          );
          card.image.style.transform =
            "scale(" + (1 + 0.1 * (1 - ease(q))) + ")";
        }
      }
      const y = b.top + b.height * 0.25;
      if (y < -60 || y > H + 60) continue;
      arms.push({
        y,
        edge: right ? b.right - 1 : b.left + 1,
        grow: smooth(grow),
        // Higher on the screen the arm thins, snaps and is drawn back.
        part: active ? smooth((H * 0.36 - y) / (H * 0.26)) : 0,
      });
    }
    return arms;
  }

  // The stream runs through the gutter of every row. The gutters alternate
  // sides, so the liquid meanders between the cards on its way down.
  function course(mobile) {
    const bed = mobile ? width * 0.041 : width * 0.5;
    const stops = [];
    if (!mobile) {
      const rows = [...grid.children].filter((el) => !el.hidden);
      const lane = grid.clientWidth * 0.035;
      for (let i = 0; i < rows.length; i += 2) {
        const a = rows[i].getBoundingClientRect();
        const b = (rows[i + 1] || rows[i]).getBoundingClientRect();
        const m = rows[i].querySelector(".media").getBoundingClientRect();
        stops.push({
          top: [a.top, b.top],
          bottom: [a.bottom, b.bottom],
          x: m.right + lane,
        });
      }
    }
    // A bend towards one side only has to clear the card on that side.
    const path = [];
    for (const [i, s] of stops.entries()) {
      const before = stops[i - 1];
      const from = before ? before.x : bed;
      const side = s.x > from ? 1 : 0;
      const end = s.top[1 - side] - 12;
      path.push({
        start: before ? before.bottom[side] + 6 : end - 330,
        end,
        from,
        x: s.x,
      });
      if (i === stops.length - 1)
        path.push({
          start: Math.max(...s.bottom) + 6,
          end: Math.max(...s.bottom) + 300,
          from: s.x,
          x: bed,
        });
    }
    return (y) => {
      let x = bed;
      for (const s of path) {
        // Never turn harder than a pair of quarter circles.
        const length = Math.max(
          s.end - s.start,
          Math.abs(s.x - s.from) * 1.12,
        );
        const top = (s.start + s.end - length) / 2;
        if (y < top) break;
        x = bend(s.from, s.x, length, y - top);
      }
      return x;
    };
  }

  // The centre line of the stream, shared by the thread and the pools it joins.
  function route(offset, start, active, mobile) {
    const mouth = offset + cy + radius;
    const bed = course(mobile);
    const fall = Math.max(1, start.top - mouth);
    const lean = Math.min(radius * (0.2 + 0.07 * sin(time * 0.43)), fall * 0.2);
    // Drop straight into the pool, then cross to the gutter under its surface.
    const dive = surface(start, false, active, cx / width) + 40;
    const cross = Math.max(60, start.top + start.height * 0.85 - dive);
    return (y) => {
      const drift =
        (mobile ? 2.5 : 9) * sin((y + scrollY) * 0.0062 - time * 0.4);
      return (
        mix(cx, bed(y), smooth((y - dive) / cross)) +
        drift * smooth((y - mouth) / 220) -
        lean * sin(clamp((y - mouth) / fall) * PI) ** 2
      );
    };
  }

  function river(c, offset, stop, arms, mobile, active, at) {
    const mouth = offset + cy + radius;
    const origin = mouth - radius * 0.2;
    const born = active ? smooth((time - 0.5) / 1.5) : 1;
    const end = Math.min(innerHeight + 8, stop.bottom);
    const lower = born < 1 ? Math.min(end, mouth + born * innerHeight) : end;
    const unit = mobile ? 2.4 : 4.4;
    if (origin < lower) {
      // The underside of the portrait ring, sagging as it drains.
      const sag = active ? drained(offset) * 0.2 : 0;
      const rim = (u) => {
        const y = Math.sqrt(Math.max(0, 1 - ((u * width - cx) / radius) ** 2));
        return offset + cy + radius * (1.045 + sag * exp((y - 1) * 11)) * y;
      };
      collar(c, at, rim, 1, radius * 0.5, radius * 0.95, born);
      const left = [],
        right = [];
      for (let y = Math.max(-12, origin), step; y < lower + 3; y += step) {
        const x = at(y);
        const slope = (at(y + 1) - at(y - 1)) / 2;
        const long = Math.hypot(1, slope);
        step = 3 / long;
        // Drops travel down the thread: long tail above, round belly below.
        const gap = mobile ? 300 : 410;
        const s = (y + scrollY - time * 78) / gap;
        const d = (s - Math.floor(s) - 0.66) * gap;
        const bead = bell(d / (d < 0 ? 96 : 34));
        let half = unit * (0.62 + 1.55 * bead);
        if (born < 1) half *= Math.sqrt(clamp((lower - y) / 26));
        // Offset along the normal so the thread keeps its width in a bend.
        const nx = half / long,
          ny = (half * slope) / long;
        left.push([x - nx, y + ny]);
        right.push([x + nx, y - ny]);
      }
      c.beginPath();
      for (const [x, y] of left) c.lineTo(x, y);
      for (let i = right.length - 1; i >= 0; i--)
        c.lineTo(right[i][0], right[i][1]);
      c.closePath();
      c.fill();
    }

    // Arms: a neck of liquid with a fillet where it leaves the stream and
    // another where it wets the card.
    for (const arm of arms) {
      const x = at(arm.y);
      const length = arm.edge - x;
      const scale = Math.min(1, Math.abs(length) / 46);
      const neck = unit * 0.85 - (unit * 0.85 + 5) * arm.part;
      const tight = 3.2 + arm.part * 9;
      const upper = [],
        under = [];
      for (let i = 0; i <= 44; i++) {
        const u = (i / 44) * arm.grow;
        let half =
          neck +
          (1 - 0.65 * arm.part) *
            scale *
            (32 * (1 - u) ** tight +
              36 * arm.grow ** 5 * u ** tight * (1 - arm.part));
        if (arm.grow < 1) half *= Math.sqrt(1 - (i / 44) ** 6);
        half = Math.max(0, half);
        const y = arm.y + 7 * scale * sin(PI * u) * (1 - arm.part);
        upper.push([x + length * u, y - half]);
        under.push([x + length * u, y + half]);
      }
      c.beginPath();
      for (const p of upper) c.lineTo(p[0], p[1]);
      for (let i = under.length - 1; i >= 0; i--)
        c.lineTo(under[i][0], under[i][1]);
      c.closePath();
      c.fill();
    }
  }

  // The dark sections are pools. These two edges fill and drain them.
  const deep = () => Math.min(145, width * 0.1 + 35);
  function surface(b, terminal, active, u) {
    const H = innerHeight;
    const depth = deep();
    const entry = active ? smooth((b.top - H * 0.1) / (H * 0.8)) : 0;
    const advance = terminal
      ? smooth((root.scrollHeight - H - scrollY) / Math.min(310, b.height))
      : 1;
    const center = terminal ? (width <= 740 ? 0.041 : 0.5) : cx / width;
    const front = bell((u - center) / 0.17);
    const t = time * 0.52;
    const wave = 0.13 * sin(7 * u + t) + 0.07 * cos(15 * u - t * 0.75);
    return (
      b.top +
      (terminal ? 14 : -depth * 0.48) +
      entry * advance * Math.min(b.height * 0.85, H * 0.55) -
      depth * (wave + front * 0.23) -
      entry * advance * front * H * 0.29
    );
  }
  function base(b, active, u) {
    const H = innerHeight;
    const depth = deep();
    const exit = active ? smooth((H * 0.77 - b.bottom) / (H * 0.85)) : 0;
    const f = bell((u - (width <= 740 ? 0.041 : 0.5)) / 0.13);
    const t = time * 0.52;
    const wave = 0.12 * sin(8 * u - t) + 0.07 * cos(14 * u + t * 0.59);
    return (
      b.bottom +
      depth * 0.39 -
      exit * Math.min(b.height * 0.82, H * 0.55) +
      depth * (wave + 0.28 * f) +
      exit * f * H * 0.31
    );
  }
  // Where the stream meets a pool the liquid climbs it. The collar leaves the
  // surface flat and bends with the thread, so neither end has a corner.
  function collar(c, at, level, dir, wide, tall, born) {
    let x = at(0),
      y = 0;
    for (let i = 0; i < 4; i++) {
      y = level(x / width);
      x = at(y);
    }
    const core = width <= 740 ? 1.2 : 2.4;
    c.beginPath();
    for (let i = -48; i <= 48; i++) {
      const v = Math.abs(i / 48);
      const u = v * v * v;
      const px = Math.sign(i) * (core + wide * u);
      const lift = born * tall * (1 - v) ** 2;
      const py = level((x + px) / width) + dir * lift;
      const bent = at(dir < 0 ? Math.min(py, y) : Math.max(py, y));
      c.lineTo(bent + px, py);
    }
    // Close along the surface itself, just inside the pool.
    for (let i = 24; i >= -24; i--) {
      const px = ((wide + core) * i) / 24;
      c.lineTo(x + px, level((x + px) / width) - dir * 2);
    }
    c.closePath();
    c.fill();
    return (px) => 1 - bell((px - x) / (wide * 0.8));
  }
  function reservoir(c, b, terminal, active, at) {
    if (b.top > innerHeight + 170 || b.bottom < -155) return;
    // The magnet under the surface is the pointer, or a slow patrol without it.
    const near = pointer.active && active;
    const mx = near
      ? pointer.x
      : width * (0.5 + 0.38 * sin(time * 0.21 + (terminal ? 2 : 0)));
    const level = surface(b, terminal, active, mx / width);
    const pull = near ? bell((pointer.y - level) / 260) : 0.55;
    rise += (pull - rise) * 0.07;
    poleX += (mx - poleX) * 0.09;
    const reach = Math.min(230, width * 0.2);
    const pitch = width <= 740 ? 17 : 25;
    const step = pitch / 10;
    const small = width <= 740;
    const flare = [
      small ? 40 : 105,
      small ? 100 : 230,
      active ? smooth((time - 1.4) / 0.9) : 1,
    ];
    const top = (u) => surface(b, terminal, active, u);
    const calm = at ? collar(c, at, top, -1, ...flare) : () => 1;
    if (at && !terminal)
      collar(c, at, (u) => base(b, active, u), 1, ...flare);
    c.beginPath();
    for (let x = 0; x <= width + step; x += step) {
      const h = rise * bell((x - poleX) / reach) * calm(x);
      c.lineTo(
        x,
        surface(b, terminal, active, x / width) -
          h * (16 + (width <= 740 ? 26 : 50) * cusp(x / pitch)),
      );
    }
    if (terminal) {
      c.lineTo(width, b.bottom);
      c.lineTo(0, b.bottom);
    } else
      for (let x = width; x >= -6; x -= 6)
        c.lineTo(x, base(b, active, x / width));
    c.closePath();
    c.fill();
  }

  function tick(now, delta) {
    if (document.hidden) return;
    if (resize) measure();
    const active = !paused && !reduced.matches;
    const position = hero.getBoundingClientRect().top;
    const changed = dirty || scrollY !== lastY || position !== lastTop;
    if (!changed && !active) return;
    const dt = Math.min(0.032, delta / 1000);
    if (active) time += dt;
    const start = about.getBoundingClientRect(),
      stop = footer.getBoundingClientRect();
    const mobile = width <= 740;
    if (position + height > 0 || dirty) {
      if (active) attract(dt, position);
      pour(position, active);
    }
    const c = context(stream);
    // Invert the rendered ink and text together so a moving boundary can
    // bisect any glyph without ever leaving white letters on white paper.
    c.fillStyle = "#fff";
    const arms = stations(now, active && !keyboard, mobile);
    const at = reduced.matches ? null : route(position, start, active, mobile);
    if (at) river(c, position, stop, arms, mobile, active, at);
    reservoir(c, start, false, active, at);
    reservoir(c, stop, true, active, at);
    if (dirty) root.classList.add("flowing");
    root.classList.toggle(
      "ending",
      root.scrollHeight - innerHeight - scrollY < 80,
    );
    dirty = false;
    lastY = scrollY;
    lastTop = position;
  }

  function palette() {
    pigment = getComputedStyle(root).getPropertyValue("--fluid").trim();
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
    dirty = true;
  });
  gsap.ticker.add(tick);
})();
