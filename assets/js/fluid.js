(() => {
  let portrait = document.querySelector("figure"),
    metal = document.querySelector("#metal");
  const flow = document.querySelector("#flow"),
    ctx = flow.getContext("2d");
  const pause = document.querySelector("#pause"),
    reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = false,
    clock = 0,
    keyboard = false,
    dirty = true;
  const clamp = (n) => Math.min(1, Math.max(0, n));

  // A displaced annular height field. Reflect a virtual softbox and a blue
  // horizon across the surface normals instead of downloading a texture.
  function makeSurface() {
    const gl = metal.getContext("webgl2", {
      alpha: true,
      antialias: false,
      premultipliedAlpha: false,
    });
    if (!gl) return;
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, "#version 300 es\n" + source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    attach(
      gl.VERTEX_SHADER,
      `
 out vec2 uv;
 void main(){
   uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
   gl_Position=vec4(uv,0.,1.);
 }`,
    );
    attach(
      gl.FRAGMENT_SHADER,
      `
 precision highp float;
 in vec2 uv;
 out vec4 color;
 uniform vec2 field;
 uniform float t,drain,res;
 float sq(float x){return x*x;}
 void main(){
   float r=length(uv);
   if(r<.64 || r>1.) discard;
   float a=atan(uv.y,uv.x);
   float pull=pow(max(0.,dot(uv/r,field)),8.);
   float down=pow(max(0.,-uv.y/r),14.)*drain;
   float wave=.5+.24*sin(3.*a+t)+.17*cos(5.*a-1.3*t)+.09*sin(9.*a+t);
   float phase=31.*a+2.*sin(4.*a+t)+1.4*cos(7.*a-t*.7)+1.6*t;
   float peaks=pow(.5+.5*cos(phase),3.);
   float rim=.72+.105*wave+.042*sin(2.*a-t)+.014*sin(13.*a+2.*t)
       +min(.125,pull*.115+down*.13)+(.035+.088*wave+.044*pull)*peaks;
   rim=min(.984,rim);
   float width=rim-.635;
   float u=(r-.635)/width;
   float relief=sqrt(max(.00001,u*(1.-u)))*width;
   relief+=.007*sin(phase*2.+u*5.)*sin(u*3.14)+.008*sin(a*12.+u*9.+t);
   vec3 N=normalize(vec3(-dFdx(relief)*res*.5,-dFdy(relief)*res*.5,1.));
   vec3 R=reflect(vec3(0.,0.,-1.),N);
   float sky=R.y+.28*R.x;
   float band=exp(-sq((sky-.55)*6.));
   float edge=pow(1.-N.z,3.);
   vec3 c=vec3(.023,.037,.075)+vec3(.06,.085,.14)*smoothstep(-.4,.65,sky);
   c+=vec3(.71,.81,1.)*band*(.48+.52*abs(R.x));
   c+=vec3(.14,.32,.94)*exp(-sq((sky+.64)*7.));
   c+=vec3(.62,.75,1.)*edge+vec3(.96)*exp(-sq((R.x+.57)*13.))*smoothstep(-.35,.8,R.y);
   c+=vec3(.8,.88,1.)*exp(-sq((sky-.82)*24.));
   float mask=1.-smoothstep(rim-2./res,rim,r);
   color=vec4(c,mask);
 }`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const loc = (name) => gl.getUniformLocation(program, name);
    const time = loc("t"),
      field = loc("field"),
      drain = loc("drain"),
      res = loc("res");
    return (t, x, y, d) => {
      gl.viewport(0, 0, metal.width, metal.height);
      gl.uniform1f(time, t);
      gl.uniform1f(res, metal.width);
      gl.uniform1f(drain, d);
      gl.uniform2f(field, x, -y);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  // Canvas fallback for machines without hardware acceleration.
  function fallback() {
    const c = metal.getContext("2d");
    return (t, x, y, d) => {
      const size = metal.width;
      c.setTransform(size / 2, 0, 0, size / 2, size / 2, size / 2);
      c.clearRect(-1, -1, 2, 2);
      const g = c.createRadialGradient(0, 0, 0.62, 0, 0, 0.99);
      [
        "#040819",
        "#5c85d9",
        "#10192c",
        "#ddeafa",
        "#151d31",
        "#415591",
        "#060b19",
      ].forEach((v, i) => g.addColorStop(i / 6, v));
      c.fillStyle = g;
      c.beginPath();
      for (let i = 0; i <= 720; i++) {
        const a = (i * Math.PI) / 360;
        const r =
          0.758 +
          0.046 * Math.sin(5 * a + t) +
          0.093 *
            Math.pow(0.5 + 0.5 * Math.cos(31 * a + t + Math.sin(7 * a)), 3) +
          0.09 * Math.max(0, x * Math.cos(a) + y * Math.sin(a)) ** 8 +
          0.035 * d * Math.sin(a);
        c.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      c.fill();
    };
  }
  let paint;
  try {
    paint = makeSurface();
  } catch (error) {
    console.warn(error);
  }
  if (!paint) {
    const replacement = metal.cloneNode();
    metal.replaceWith(replacement);
    metal = replacement;
    paint = fallback();
  }

  const cards = [...document.querySelectorAll(".media,.recent img")];
  const pointer = { x: 0, y: 0, active: false };
  let px = 0,
    py = 0,
    vx = 0,
    vy = 0,
    lastY = -1,
    lastPaint = -1,
    ratio;
  function resize() {
    ratio = Math.min(devicePixelRatio, 1.5);
    flow.width = Math.round(innerWidth * ratio);
    flow.height = Math.round(innerHeight * ratio);
    flow.style.width = innerWidth + "px";
    flow.style.height = innerHeight + "px";
    metal.width = metal.height = Math.min(
      860,
      Math.round(portrait.offsetWidth * ratio),
    );
    dirty = true;
  }
  window.addEventListener("resize", resize);
  new ResizeObserver(resize).observe(document.body);
  resize();
  function setKeyboard(value) {
    keyboard = value;
    document.documentElement.classList.toggle("keyboard", value);
    dirty = true;
  }
  document.addEventListener("keydown", () => setKeyboard(true));
  document.addEventListener("pointerdown", () => setKeyboard(false));
  document.addEventListener(
    "wheel",
    () => {
      if (keyboard) setKeyboard(false);
    },
    { passive: true },
  );
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
  });
  document.documentElement.addEventListener(
    "pointerleave",
    () => (pointer.active = false),
  );
  pause.hidden = false;
  pause.addEventListener("click", () => {
    paused = !paused;
    document.documentElement.classList.toggle("paused", paused);
    dirty = true;
    pause.textContent = paused ? "▶" : "Ⅱ";
    pause.title = paused ? "Play animations" : "Pause animations";
    pause.setAttribute("aria-label", pause.title);
  });
  reduce.addEventListener("change", () => (dirty = true));
  document
    .querySelector(".filters")
    .addEventListener("click", () => (dirty = true));

  function ink(x, y, r) {
    const g = ctx.createRadialGradient(x - 0.32 * r, y - 0.38 * r, 0, x, y, r);
    [
      "#fff",
      "#6994ed",
      "#0b1830",
      "#030817",
      "#273d78",
      "#94b9fe",
      "#111b38",
    ].forEach((v, i) =>
      g.addColorStop([0, 0.12, 0.27, 0.54, 0.79, 0.92, 1][i], v),
    );
    return g;
  }
  function bead(x, y, r, stretch = 1) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, stretch);
    ctx.fillStyle = ink(0, 0, r);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Push a curved meniscus from the gutter across each image.
  // The same points define the clipping polygon and the reflective leading edge.
  function spread(el, box, progress, reverse) {
    if (progress >= 1) {
      el.style.clipPath = "";
      return;
    }
    const { left, top, width: w, height: h } = box;
    const edge = [];
    for (let i = 0; i <= 40; i++) {
      const f = i / 40;
      const bulge = 1 - 4 * (f - 0.5) ** 2;
      const ripple =
        0.032 * Math.sin(22 * f + progress * 9) +
        0.018 * Math.cos(45 * f - progress * 12);
      const x = clamp(
        progress +
          Math.sin(progress * Math.PI) * (0.38 * (bulge - 0.58) + ripple),
      );
      edge.push([(reverse ? 1 - x : x) * w, h * f]);
    }
    const start = reverse ? w : 0;
    el.style.clipPath =
      "polygon(" +
      [[start, 0], ...edge, [start, h]]
        .map(([x, y]) => x.toFixed(1) + "px " + y.toFixed(1) + "px")
        .join(",") +
      ")";
    if (progress <= 0) return;
    ctx.save();
    ctx.translate(left, top);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    ["#192846", "#95baff", "#050c17", "#213769", "#e3f2ff", "#132656"].forEach(
      (v, i) => g.addColorStop(i / 5, v),
    );
    ctx.strokeStyle = g;
    ctx.lineWidth = 12 * Math.sin(progress * Math.PI);
    ctx.lineJoin = "round";
    ctx.beginPath();
    edge.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.stroke();
    ctx.restore();
  }

  function flowDown(hero, enabled) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    if (!enabled) {
      for (const card of cards) card.style.clipPath = "";
      return;
    }
    const mobile = innerWidth <= 740;
    const base = mobile ? innerWidth * 0.024 : innerWidth / 2;

    const gate =
      innerHeight * 0.8 +
      Math.min(innerHeight * 0.042, 40) * Math.sin(scrollY * 0.009);
    const release =
      clamp(scrollY / 105) *
      clamp(
        (innerHeight * 0.8 - hero.bottom) / Math.min(310, innerHeight * 0.4),
      );
    const blend = release * release * (3 - 2 * release);
    const startX = hero.left + hero.width * 0.5;

    const drift = mobile ? 1.4 : Math.min(11, innerWidth * 0.008);
    const x =
      startX +
      (base - startX) * blend +
      drift * Math.sin(scrollY * 0.015) * blend;
    const y = (hero.bottom - hero.height * 0.1) * (1 - blend) + gate * blend;
    const radius = mobile
      ? Math.min(6, innerWidth * 0.014)
      : Math.min(15, innerWidth * 0.013);
    const reach = clamp(
      (document.documentElement.scrollHeight - scrollY - innerHeight) / 180,
    );

    const obstacles = [
      ...document.querySelectorAll("#latest h2,.filters,footer"),
    ].map((e) => e.getBoundingClientRect());
    const clearance = mobile
      ? 1
      : Math.min(
          ...obstacles.map((b) =>
            clamp(Math.max(b.top - y, y - b.bottom - 15) / 44),
          ),
        );
    const visible = cards
      .map((el) => [el, el.getBoundingClientRect()])
      .filter(([, b]) => b.width && b.bottom > 0 && b.top < innerHeight);
    for (const [el, b] of visible) {
      const reverse = !mobile && b.right < innerWidth * 0.51;
      const distance = Math.min(
        innerHeight * 0.32,
        Math.max(145, b.height * 0.92),
      );
      const p = clamp(
        (gate - b.top - distance * (reverse ? 0 : 0.065)) / distance,
      );
      spread(el, b, p, reverse);
      if (p > 0 && p < 1 && Math.abs((reverse ? b.right : b.left) - x) < 90) {
        const target = reverse ? b.right : b.left;
        const ty = b.top + b.height * 0.5;
        const strength = Math.sin(p * Math.PI);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x, ty, target + (x - target) * 0.55, ty, target, ty);
        ctx.strokeStyle = "#304f95";
        ctx.lineWidth = radius * 0.58 * strength;
        ctx.stroke();
        bead(target, ty, radius * 0.84 * strength);
      }
    }
    if (release > 0 && reach > 0 && clearance > 0) {
      const r = radius * reach * clearance * Math.min(1, release * 5);
      const tail = 4.8 * r * (0.88 + 0.18 * Math.cos(scrollY * 0.02));
      const curl = drift * Math.sin(scrollY * 0.021);
      const sheen = ctx.createLinearGradient(x - r, y, x + r, y);
      ["#9bbaff", "#15285a", "#03081c", "#345aa4", "#101938"].forEach((v, i) =>
        sheen.addColorStop(i / 4, v),
      );
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.moveTo(x - r * 0.85, y);
      ctx.bezierCurveTo(
        x - r,
        y - r,
        x + curl - r * 0.1,
        y - r * 1.6,
        x + curl,
        y - tail,
      );
      ctx.bezierCurveTo(
        x + curl + r * 0.2,
        y - r * 2,
        x + r,
        y - r * 0.6,
        x + r * 0.85,
        y,
      );
      ctx.fill();

      for (let i = 3; i >= 0; i--) {
        bead(
          x + (curl * i) / 3,
          y - i * tail * 0.42,
          r * [1, 0.42, 0.25, 0.14][i],
          1.45,
        );
      }
    }
  }

  function tick(_, dt) {
    const moving = !paused && !reduce.matches;
    const changed = dirty || lastY !== scrollY;
    if (!moving && !changed) return;
    const hero = portrait.getBoundingClientRect();
    const inView = hero.bottom > 0 && hero.top < innerHeight;
    if (!inView && !changed) return;
    const step = Math.min(0.034, dt / 1000);
    if (moving && inView) clock += step;
    if (inView && (changed || clock - lastPaint > 1 / 65)) {
      const dx = pointer.x - hero.left - hero.width / 2,
        dy = pointer.y - hero.top - hero.height / 2;
      const length = Math.max(hero.width * 0.15, Math.hypot(dx, dy));
      const strength =
        pointer.active && moving ? clamp(1.45 - length / innerWidth) : 0;
      vx += (150 * ((dx / length) * strength - px) - 20 * vx) * step;
      vy += (150 * ((dy / length) * strength - py) - 20 * vy) * step;
      px += vx * step;
      py += vy * step;
      paint(
        clock * 0.76,
        moving ? px : 0,
        moving ? py : 0,
        moving ? clamp(scrollY / 300) : 0,
      );
      lastPaint = clock;
    }
    if (changed) flowDown(hero, moving && !keyboard);
    dirty = false;
    lastY = scrollY;
  }
  gsap.ticker.add(tick);
})();
