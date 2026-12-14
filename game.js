const canvas = document.querySelector("#city"),
  c = canvas.getContext("2d");
const pi = Math.PI,
  { sin, cos, hypot, abs, min, max } = Math;
const clamp = (v, l, h) => max(l, min(h, v));
let w,
  h,
  z,
  cameraX,
  cameraY,
  keys = {},
  t = 0;
function resize() {
  w = innerWidth;
  h = innerHeight;
  canvas.width = w;
  canvas.height = h;
}
resize();
addEventListener("resize", resize);
const aliases = {
  KeyA: "ArrowLeft",
  KeyQ: "ArrowLeft",
  KeyD: "ArrowRight",
  KeyW: "ArrowUp",
  KeyZ: "ArrowUp",
  KeyS: "ArrowDown",
};
onkeydown = (e) => {
  if (!world || el("places").open) return;
  if (e.code === "KeyG" && !e.repeat) {
    if (el("garage").open) closeGarage();
    else openGarage();
    return;
  }
  if (el("garage").open) return;
  if (!paused && !e.metaKey && !e.ctrlKey && !e.altKey) {
    if (e.key === "+" || e.key === "=") return setZoom(zoomIndex + 1);
    if (e.key === "-") return setZoom(zoomIndex - 1);
    if (e.key === "0") return setZoom(defaultZoom);
  }
  if (e.code === "Space" && !paused) e.preventDefault();
  keys[aliases[e.code] || e.code] = true;
  if (!e.repeat && ["Escape", "KeyP"].includes(e.code)) {
    e.preventDefault();
    pauseGame(!paused);
  }
  if (e.code === "KeyR") restartGame();
};
onkeyup = (e) => (keys[aliases[e.code] || e.code] = false);
onblur = () => {
  keys = {};
  document.querySelectorAll(".down").forEach((b) => b.classList.remove("down"));
};
for (const b of document.querySelectorAll("[data-key]")) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    keys[b.dataset.key] = true;
    b.classList.add("down");
  };
  b.onlostpointercapture = () => {
    keys[b.dataset.key] = false;
    b.classList.remove("down");
  };
}
let p;
function reset() {
  p = {
    ...world.spawn,
    vx: 0,
    vy: 0,
    turn: 0,
    health: 100,
    hit: -1,
    burn: 0,
    fumes: [],
    sparks: [],
    lastPuff: 0,
  };
}
function bounce(dx, dy, depth) {
  p.x += depth * dx;
  p.y += depth * dy;
  let impact = min(0, p.vx * dx + p.vy * dy);
  damage(-impact);
  p.vx -= 1.23 * dx * impact;
  p.vy -= 1.23 * dy * impact;
}
function step(dt) {
  t += dt;
  updateRoadLayer(p);
  updateDamage(dt);
  driveTraffic(dt);
  if (p.burn) {
    p.vx = p.vy = 0;
    skid = false;
    return;
  }
  const gas = +!!keys.ArrowUp - !!keys.ArrowDown,
    steer = +!!keys.ArrowRight - !!keys.ArrowLeft;
  const brake = keys.Space,
    speed = hypot(p.vx, p.vy);
  if (vehicle.truck) {
    driveRig(dt, gas, steer, brake);
    return;
  }
  let f = p.vx * sin(p.a) - p.vy * cos(p.a);
  // A short tap initiates rotation. Holding the brake opens up the turn.
  p.slideTime = brake && steer ? (p.slideTime || 0) + dt : 0;
  const driftRate = 3.25 - 1.82 * clamp((p.slideTime - 0.26) / 0.35, 0, 1);
  p.turn += (steer - p.turn) * (1 - Math.exp(-11 * dt));
  p.a +=
    p.turn *
    min(1, speed / 120) *
    (brake ? driftRate : vehicle.yaw) *
    (f < -15 ? -1 : 1) *
    dt;
  let s = sin(p.a),
    u = cos(p.a);
  f = p.vx * s - p.vy * u;
  let side =
    (p.vx * u + p.vy * s) * Math.exp(-(brake ? 2.35 : vehicle.grip) * dt);
  f +=
    dt *
    (gas * (gas * f < 0 ? 720 : gas < 0 ? 240 : vehicle.accel) -
      f *
        (brake ? (gas ? 0.47 : 1.55) : gas ? vehicle.accel / vehicle.top : 1));
  f = clamp(f, -245, vehicle.top);
  p.vx = s * f + u * side;
  p.vy = -u * f + s * side;
  p.x += dt * p.vx;
  p.y += dt * p.vy;
  drift(dt, speed, side);
  if (!world.tiles.get(keyAt(world, p.x, p.y))?.grid) {
    p.x -= dt * p.vx;
    p.y -= dt * p.vy;
    p.vx = p.vy = 0;
  } else for (let n of [-21, 0, 21]) roadBarrier(p.x + s * n, p.y - u * n);
}
// The selected framing multiplies both the speed and truck camera factors.
const zoomLevels = [65, 75, 85, 100, 115, 130, 150, 175];
const defaultZoom = zoomLevels.indexOf(100);
let zoomIndex = defaultZoom;
try {
  const saved = zoomLevels.indexOf(Number(localStorage.sunsetZoom));
  if (saved >= 0) zoomIndex = saved;
} catch {}
let cameraZoom = zoomLevels[zoomIndex] / 100;
function setZoom(index) {
  zoomIndex = clamp(index, 0, zoomLevels.length - 1);
  const level = zoomLevels[zoomIndex];
  el("zoomReset").textContent = level + " %";
  el("zoomOut").disabled = zoomIndex === 0;
  el("zoomIn").disabled = zoomIndex === zoomLevels.length - 1;
  try {
    localStorage.sunsetZoom = String(level);
  } catch {}
}
let nextStream = 0;
function draw() {
  let v = vehicle.truck ? abs(p.drive) : hypot(p.vx, p.vy);
  z = (cameraZoom * clamp(min(w / 740, h / 960), 0.47, 1.12)) / (1 + v / 2200);
  cameraX = p.x + p.vx * 0.14;
  cameraY = p.y + p.vy * 0.14 - (h * (w > h ? 0.105 : 0.05)) / z;
  if (vehicle.truck) {
    const end = behind(trailer(p), tail);
    z *= 0.88;
    const weight = 0.42 + 0.21 * clamp(-p.drive / 35, 0, 1);
    cameraX = p.x + (end.x - p.x) * weight + p.vx * 0.12;
    cameraY = p.y + (end.y - p.y) * weight + p.vy * 0.12;
  }
  c.setTransform(z, 0, 0, z, w * 0.5 - cameraX * z, h * 0.5 - cameraY * z);
  const shake = max(0, 1 - (t - p.hit) * 5) * 7;
  c.translate(shake * sin(t * 130), shake * cos(t * 91));
  if (t >= nextStream) {
    nextStream = t + 0.65;
    stream();
    requestTraffic();
    populate();
  }
  renderCity();
  drawIslands();
  roadSigns();
  effects();
  if (vehicle.truck) {
    rigGuide();
    renderRig(p);
  } else car(p);
  drawDamage();
  coverUnderBridge();
  hud(v);
}
let last = performance.now();
function frame(now) {
  let d = min(0.08, (now - last) / 1000);
  last = now;
  if (paused || !world) {
    requestAnimationFrame(frame);
    return;
  }
  const target = zoomLevels[zoomIndex] / 100;
  cameraZoom += (target - cameraZoom) * (1 - Math.exp(-15 * d));
  if (abs(target - cameraZoom) < 0.001) cameraZoom = target;
  while (d > 0) {
    step(min(d, 1 / 120));
    d -= 1 / 120;
  }
  draw();
  requestAnimationFrame(frame);
}
addEventListener("DOMContentLoaded", () => requestAnimationFrame(frame));

const paints = [
  ["#40c9df", "#226294", "#acfff8"],
  ["#fff2dc", "#a399a8", "#ffffff"],
  ["#cb76fc", "#6644a1", "#efb3ff"],
  ["#ffb229", "#bf5424", "#ffeb87"],
  ["#66deaa", "#267578", "#99ffdc"],
];
function hitTraffic(q) {
  if (q.e && q.e.layer !== p.roadLayer) return;
  for (let i of [-20, 0, 20])
    for (let j of [-18, 0, 18]) {
      let dx = p.x + sin(p.a) * i - q.x - sin(q.a) * j,
        dy = p.y - cos(p.a) * i - q.y + cos(q.a) * j;
      let d = hypot(dx, dy);
      if (d >= 42 || !d) continue;
      dx /= d;
      dy /= d;
      p.x += dx * (42 - d);
      p.y += dy * (42 - d);
      const force = min(
        0,
        (p.vx - sin(q.a) * q.speed) * dx + (p.vy + cos(q.a) * q.speed) * dy,
      );
      p.vx -= 1.4 * force * dx;
      p.vy -= 1.4 * force * dy;
      damage(-force);
      q.speed *= 0.65;
    }
}
let combo = 0,
  chain = 0,
  timer = 0,
  total = 0,
  best = 0,
  skid = false,
  notice = "",
  until = 0,
  tracks = [],
  smoke = [],
  lastMark = 0;
try {
  best = Number(localStorage.sunsetBest) || 0;
} catch {}
function message(str) {
  notice = str;
  until = t + 1.3;
}
function crash() {
  if (combo) message("Combo perdu");
  combo = timer = chain = 0;
}
function drift(dt, speed, side) {
  skid = speed > 155 && abs(side) > speed * 0.27;
  if (skid) {
    timer = 2.15;
    chain += dt;
    combo += dt * abs(side) * min(5, 1 + Math.floor(chain / 0.65));
    if (t - lastMark > 0.022) {
      lastMark = t;
      for (let i of [-16, 16]) {
        let x = p.x - sin(p.a) * 28 + i * cos(p.a),
          y = p.y + cos(p.a) * 28 + i * sin(p.a);
        tracks.push({ x, y, a: Math.atan2(p.vx, -p.vy), t });
        smoke.push({ x, y, t, dx: Math.random() * 65 - 32 });
      }
    }
  } else if (combo && (timer -= dt) <= 0) {
    total += Math.round(combo);
    if (total > best) {
      best = total;
      try {
        localStorage.sunsetBest = best;
      } catch {}
    }
    message("+" + Math.round(combo) + " PTS");
    combo = chain = 0;
  }
  while (tracks.length && t - tracks[0].t > 8) tracks.shift();
  while (smoke.length && t - smoke[0].t > 0.62) smoke.shift();
}
function effects() {
  for (let m of tracks) {
    c.globalAlpha = 0.42 * (1 - (t - m.t) / 8);
    at(m.x, m.y, m.a, () => box(-3, -10, 6, 20, "#141121"));
  }
  for (let q of traffic)
    if (
      abs(q.x - cameraX) < w / z / 2 + 60 &&
      abs(q.y - cameraY) < h / z / 2 + 60
    ) {
      c.globalAlpha = 1;
      car(q);
    }
  for (let m of smoke) {
    let age = t - m.t;
    c.globalAlpha = 0.23 * (1 - age / 0.62);
    disk(m.x + age * m.dx, m.y - 13 * age, 6 + age * 38, "#fff5ef");
  }
  c.globalAlpha = 1;
}
const el = (id) => document.getElementById(id);
el("zoomIn").onclick = () => setZoom(zoomIndex + 1);
el("zoomOut").onclick = () => setZoom(zoomIndex - 1);
el("zoomReset").onclick = () => setZoom(defaultZoom);
setZoom(zoomIndex);
let paused = false,
  audio,
  motor,
  gain;
function pauseGame(value) {
  paused = value;
  keys = {};
  if (value) {
    el("repair").disabled = p.health === 100 || !!p.burn;
    el("record").textContent = "Score " + total + "  ·  Record " + best;
    el("menu").showModal();
    if (gain) gain.gain.value = 0;
  } else el("menu").close();
}
function restartGame() {
  reset();
  total = chain = combo = timer = until = t = lastMark = 0;
  tracks = [];
  smoke = [];
  nextStream = 0;
  const local = world.lastGraph;
  if (local && hypot(p.x - local.x, p.y - local.y) < 7700) {
    pickGraph(local.items);
    world.graph.x = local.x;
    world.graph.y = local.y;
  } else if (
    presets.some(
      ([n, lat, lon]) =>
        n === world.name && lat === world.lat && lon === world.lon,
    ) &&
    hypot(p.x, p.y) < 13200
  ) {
    pickGraph(controls[world.name]);
    world.graph.x = world.graph.y = 0;
  } else pickGraph(null);
  if (world.graph.raw) {
    let best = Infinity,
      street;
    for (const e of nearbyEdges()) {
      let v = projection(e, p.x, p.y);
      if (v.d < best) {
        best = v.d;
        street = e;
      }
    }
    if (street?.one && best < 90) {
      p.a = street.angle;
    }
  }
  if (vehicle.truck) {
    const pose = placeRig(p);
    if (pose) configureRig(pose);
    else {
      vehicle = fleet[0];
      updateVehicleUI();
      message("Rue trop étroite pour le camion");
    }
  }
  pauseGame(false);
}

el("pause").onclick = () => pauseGame(true);
el("menu").oncancel = (e) => {
  e.preventDefault();
  pauseGame(false);
};
el("resume").onclick = () => pauseGame(false);
el("restart").onclick = restartGame;
el("repair").onclick = () => {
  repair();
  pauseGame(false);
};
document.onvisibilitychange = () => {
  if (world && document.hidden && !paused) pauseGame(true);
};
el("sound").onclick = () => {
  if (!audio) {
    audio = new AudioContext();
    motor = audio.createOscillator();
    gain = audio.createGain();
    motor.type = "triangle";
    gain.gain.value = 0;
    motor.connect(gain);
    gain.connect(audio.destination);
    motor.start();
  }
  audio.resume();
  const on = el("sound").classList.toggle("on");
  el("sound").setAttribute(
    "aria-label",
    on ? "Couper le son" : "Activer le son",
  );
};
function hud(v) {
  if (audio) {
    motor.frequency.setTargetAtTime(
      vehicle.truck ? 31 + v * 0.083 : 45 + v * 0.17 + (skid ? 65 : 0),
      audio.currentTime,
      0.07,
    );
    gain.gain.value =
      el("sound").classList.contains("on") && !p.burn ? 0.055 + v * 0.00009 : 0;
  }
  if (vehicle.truck) {
    const degrees = Math.round((abs(fold(p)) * 180) / pi);
    el("instrument").textContent =
      (p.drive < 0 ? "R" : p.drive > 0 ? "D" : "N") +
      "  ·  Angle " +
      degrees +
      "°";
    el("instrument").style.color = degrees >= 60 ? "#ff7856" : "#ffda35";
  }
  el("velocity").textContent = String(Math.round(v * 0.19)).padStart(3, "0");
  el("bar").style.setProperty(
    "--v",
    min(100, 6 + (v * 94) / vehicle.top) + "%",
  );
  el("points").textContent = String(total).padStart(6, "0");
  el("pop").textContent = combo
    ? "DRIFT  +" +
      Math.round(combo) +
      "  ×" +
      min(5, 1 + Math.floor(chain / 0.65))
    : t < until
      ? notice
      : "";
  el("help").style.opacity = v > 40 || p.burn ? 0 : 1;
  el("bodywork").textContent = p.burn
    ? "INCENDIE"
    : "ÉTAT  " + Math.ceil(p.health) + " %";
  el("bodywork").style.color =
    p.health > 65 ? "#69f6c2" : p.health > 30 ? "#ffbd46" : "#ff605a";
  if (p.burn)
    el("pop").textContent = "Dépannage dans " + Math.ceil(p.burn) + " s";
  pen = el("map").getContext("2d");
  box(0, 0, 300, 300, "#302c45");
  pen.save();
  pen.translate(150, 150);
  pen.scale(0.034, 0.034);
  pen.translate(-p.x, -p.y);
  pen.lineCap = pen.lineJoin = "round";
  for (const s of around(world, p.x, p.y, 4550)) {
    outline([
      { x: s.x, y: s.y },
      { x: s.x + s.dx, y: s.y + s.dy },
    ]);
    stroke(s.r > 115 ? "#ffcd55" : "#aaa7b7", s.r * 2.35);
  }
  for (const q of traffic) disk(q.x, q.y, 96, "#fff");
  pen.restore();
  at(150, 150, p.a, () => {
    path(ink, 0, -28, 23, 20, 0, 13, -23, 20);
    path("#ffdd30", 0, -20, 16, 14, 0, 7, -16, 14);
  });
  pen.font = "bold 23px Arial";
  pen.fillStyle = "white";
  pen.textAlign = "center";
  pen.fillText("N", 150, 31);
  pen = c;
}

// A single strike may touch several collision circles in the same frame.
function damage(force) {
  if (force < 105 || p.burn || t - p.hit < 0.34) return;
  crash();
  p.hit = t;
  const loss = min(
    p.health,
    Math.round(4 + Math.pow((force - 105) / 51, 1.65)),
  );
  p.health = max(0, p.health - loss);
  for (let i = 0; i < min(32, force / 17); i++) {
    const angle = Math.random() * 2 * pi;
    p.sparks.push({
      x: p.x + sin(p.a) * 33,
      y: p.y - cos(p.a) * 33,
      dx: cos(angle) * (60 + Math.random() * 245),
      dy: sin(angle) * (60 + Math.random() * 245),
      t,
    });
  }
  message("CHOC  −" + min(100, loss) + " %");
  if (!p.health) {
    p.burn = 4;
    p.drive = 0;
    p.vx = p.vy = 0;
  }
}
function repair() {
  p.health = 100;
  p.burn = 0;
  p.fumes = [];
  p.sparks = [];
  p.hit = -1;
  message("Véhicule réparé");
}
function updateDamage(dt) {
  if (p.burn && (p.burn -= dt) <= 0) {
    repair();
    keys = {};
  }
  if (p.health <= 65 && t - p.lastPuff > (p.health > 30 ? 0.095 : 0.043)) {
    p.lastPuff = t;
    p.fumes.push({
      x: p.x + 31 * sin(p.a),
      y: p.y - 31 * cos(p.a),
      dx: Math.random() * 68 - 34,
      dy: -58 - Math.random() * 48,
      t,
    });
  }
  while (p.fumes.length && t - p.fumes[0].t > 1.3) p.fumes.shift();
  while (p.sparks.length && t - p.sparks[0].t > 0.4) p.sparks.shift();
}
function drawDamage() {
  if (p.health < 85)
    at(p.x, p.y, p.a, () => {
      path(
        "#241930ca",
        -15,
        -40,
        -10,
        -27,
        -6,
        -34,
        3,
        -23,
        10,
        -33,
        17,
        -28,
        13,
        -41,
      );
      if (p.health <= 30) box(-17, -34, 34, 52, "#271b30a8");
    });
  for (const q of p.fumes) {
    const age = t - q.t;
    pen.globalAlpha = 0.78 * (1 - age / 1.3);
    disk(
      q.x + age * q.dx,
      q.y + age * q.dy,
      8 + age * 29,
      p.health > 30 ? "#ccd2da" : age < 0.5 ? "#262134" : "#514459",
    );
  }
  for (const q of p.sparks) {
    const age = t - q.t;
    pen.globalAlpha = 1 - age / 0.4;
    at(q.x + q.dx * age, q.y + q.dy * age, Math.atan2(q.dy, q.dx), () =>
      box(-6, -1, 13, 3, age < 0.17 ? "#fff5b0" : "#ff9220"),
    );
  }
  pen.globalAlpha = 1;
  if (p.burn) {
    const x = p.x + 22 * sin(p.a),
      y = p.y - 22 * cos(p.a);
    pen.save();
    pen.shadowColor = "#ff4612";
    pen.shadowBlur = 22;
    for (let j = 0; j < 12; j++) {
      const u = (t * 2.3 + j * 0.39) % 1,
        px = x + sin(j * 7.7) * 21 + 8 * sin(j + t * 13) * u,
        py = y - u * 72;
      disk(px, py, 21 * (1 - u), u > 0.5 ? "#ff3b0a" : "#ff9416");
      disk(px, py, 11 * (1 - u), "#ffed68");
    }
    pen.restore();
  }
}
