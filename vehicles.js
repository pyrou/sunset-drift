const fleet = [
  {
    id: "coupe",
    name: "Sirocco S",
    type: "Coupé · Propulsion",
    paint: ["#ff3928", "#af1232", "#ff9957"],
    accel: 440,
    top: 815,
    grip: 8,
    yaw: 2.55,
    desc: "Souple et facile à placer en glisse.",
  },
  {
    id: "rally",
    name: "Alpine 4R",
    type: "Rallye · 4 roues motrices",
    paint: ["#42f2ca", "#137a89", "#baffef"],
    accel: 575,
    top: 980,
    grip: 11,
    yaw: 2.8,
    desc: "Reprend vite de l’adhérence en sortie de virage.",
  },
  {
    id: "gt",
    name: "Vortex GT",
    type: "Supercar · Propulsion",
    paint: ["#ffbc18", "#c76012", "#fff77b"],
    accel: 715,
    top: 1280,
    grip: 7,
    yaw: 2.25,
    desc: "Accélération brutale et glisses longues à haute vitesse.",
  },
  {
    id: "semi",
    name: "Atlas 460",
    type: "Semi-remorque · 4×2",
    paint: ["#62b9ff", "#2042a0", "#b1eeff"],
    accel: 76,
    top: 474,
    truck: true,
    desc: "Cabine avancée, remorque de 13,6 m. Recule doucement et contre-braque pour suivre la remorque.",
  },
];
let vehicle = fleet[0];
// Coordinates are in game units (18 per metre). The tractor position is
// the front axle. The fifth wheel is 4 units ahead of the drive axle.
const wheelbase = 64,
  hitchOffset = 60,
  bogie = 144,
  tail = 225,
  maxFold = (78 * pi) / 180;
function behind(q, d) {
  return { x: q.x - sin(q.a) * d, y: q.y + cos(q.a) * d };
}
function trailer(q) {
  return { ...behind(q, hitchOffset), a: q.trailerAngle };
}
function fold(q) {
  return Math.atan2(sin(q.a - q.trailerAngle), cos(q.a - q.trailerAngle));
}

// Bicycle model at the drive axle. Signed travel reverses the steering
// response. The trailer bogie cannot slide sideways, so the component of
// hitch travel normal to the trailer determines its change in heading.
function advanceRig(q, travel, steering) {
  const rear = behind(q, wheelbase),
    oldPin = trailer(q);
  const yaw = (travel * Math.tan(steering)) / wheelbase;
  const mid = q.a + yaw * 0.5;
  const a = q.a + yaw;
  const next = {
    x: rear.x + travel * sin(mid) + wheelbase * sin(a),
    y: rear.y - travel * cos(mid) - wheelbase * cos(a),
    a,
  };
  const pin = behind(next, hitchOffset);
  const dx = pin.x - oldPin.x,
    dy = pin.y - oldPin.y;
  const rotation = (angle) => (dx * cos(angle) + dy * sin(angle)) / bogie;
  next.trailerAngle = oldPin.a + rotation(oldPin.a + 0.5 * rotation(oldPin.a));
  return next;
}
function rigBody(q) {
  const pin = trailer(q);
  const dots = [
    behind(q, -3),
    behind(q, 16),
    behind(q, 35),
    behind(q, 55),
    behind(q, 74),
  ];
  for (let d = 0; d <= 204; d += 17) dots.push(behind(pin, d));
  return dots;
}
function rigClearance(q) {
  let depth = 0;
  const contact = (_x, _y, d) => {
    depth = max(depth, d);
  };
  for (const pt of rigBody(q)) {
    if (!world.tiles.get(keyAt(world, pt.x, pt.y))?.grid) return Infinity;
    roadBarrier(pt.x, pt.y, contact, 24);
  }
  return depth;
}
function placeRig(origin) {
  const tryPose = (pose) => {
    const q = { x: pose.x, y: pose.y, a: pose.a, trailerAngle: pose.a };
    return rigClearance(q) === 0 ? q : null;
  };
  let q = tryPose(origin);
  if (q) return q;
  const options = [];
  for (const s of around(world, origin.x, origin.y, 2200)) {
    const proj = projection(s, origin.x, origin.y);
    for (const direction of s.one ? [Math.sign(s.one)] : [1, -1]) {
      const a = Math.atan2(s.dx * direction, -s.dy * direction);
      for (const shift of [0, 135, 260]) {
        const x = origin.x - proj.dx + shift * sin(a),
          y = origin.y - proj.dy - shift * cos(a);
        options.push({
          x,
          y,
          a,
          cost:
            hypot(x - origin.x, y - origin.y) + 80 * (1 - cos(a - origin.a)),
        });
      }
    }
  }
  options.sort((a, b) => a.cost - b.cost);
  for (const { x, y, a } of options) {
    q = tryPose({ x, y, a });
    if (q) return q;
  }
  return null;
}
function truckContact(dots, q) {
  if (hypot(q.x - dots[0].x, q.y - dots[0].y) > 360) return 0;
  let depth = 0;
  for (const d of dots) {
    const dx = d.x - q.x,
      dy = d.y - q.y;
    const along = clamp(dx * sin(q.a) - dy * cos(q.a), -19, 19);
    depth = max(
      depth,
      43 - hypot(dx - along * sin(q.a), dy + along * cos(q.a)),
    );
  }
  return depth;
}
function driveRig(dt, gas, steer, brake) {
  const speed = p.drive;
  const lock = 0.65 / (1 + (speed / 236) ** 2);
  p.turn += clamp(steer * lock - p.turn, -1.35 * dt, 1.35 * dt);
  let nextSpeed;
  if (brake || !gas || gas * speed < 0) {
    const decel = brake ? 375 : gas ? 250 : 32 + abs(speed) * 0.17;
    nextSpeed = Math.sign(speed) * max(0, abs(speed) - decel * dt);
  } else
    nextSpeed = clamp(
      speed + gas * (gas > 0 ? vehicle.accel : 44) * dt,
      -74,
      vehicle.top,
    );
  if (nextSpeed === 0) {
    p.vx = p.vy = p.drive = 0;
    return;
  }
  const next = advanceRig(p, nextSpeed * dt, p.turn);
  const dots = rigBody(next);
  const folded = abs(fold(next)) > maxFold && abs(fold(next)) > abs(fold(p));
  const intrusion = rigClearance(next),
    blocked = intrusion > 0 && intrusion > rigClearance(p);
  const other = traffic.find((q) => {
    if (q.e && q.e.layer !== p.roadLayer) return false;
    const contact = truckContact(dots, q);
    return contact > 0 && contact > truckContact(p.dots, q);
  });
  if (folded || blocked || other) {
    if (other) other.speed = 0;
    if (!folded) damage(abs(nextSpeed));
    if (folded) message("Articulation maximale");
    p.drive = p.vx = p.vy = 0;
    return;
  }
  p.vx = (next.x - p.x) / dt;
  p.vy = (next.y - p.y) / dt;
  Object.assign(p, next, { drive: nextSpeed, dots });
}
function rigGuide() {
  if (p.burn || p.drive > 0 || (p.drive === 0 && !keys.ArrowDown)) return;
  let q = p;
  pen.save();
  pen.strokeStyle = "#ffec83";
  pen.lineWidth = 3;
  pen.setLineDash([12, 9]);
  for (const side of [-1, 1]) {
    q = p;
    pen.beginPath();
    for (let n = 0; n < 65; n++) {
      const pin = trailer(q),
        end = behind(pin, tail);
      pen.lineTo(
        end.x + side * 23 * cos(pin.a),
        end.y + side * 23 * sin(pin.a),
      );
      q = advanceRig(q, -3, p.turn);
      if (abs(fold(q)) > maxFold) break;
    }
    pen.stroke();
  }
  pen.restore();
}
function renderRig(q, preview = false) {
  const pin = trailer(q);
  at(q.x, q.y, q.a, () => {
    box(-15, -18, 46, 112, "#14112866");
    box(-16, 15, 32, 69, ink);
    for (const side of [-1, 1]) {
      box(side * 17 - 6, 29, 12, 24, "#798391");
      box(side * 17 - 6, 53, 12, 23, "#131128");
      box(side * 17 - 5, 56, 10, 16, "#3f4052");
      at(side * 19, 0, q.turn, () => box(-6, -9, 12, 18, ink));
    }
    disk(0, hitchOffset, 13, "#505363");
    disk(0, hitchOffset, 8, ink);
  });
  at(pin.x, pin.y, pin.a, () => {
    box(-17, -12, 49, tail + 22, "#17142766");
    for (let y of [120, 144, 168])
      for (let x of [-25, 17]) box(x, y - 10, 8, 20, ink);
    box(-24, -20, 48, tail + 21, ink);
    box(-22, -18, 44, tail + 14, "#738590");
    box(-20, -17, 38, tail + 9, "#e1e6e5");
    box(-21, -17, 3, tail + 10, "#fffaf0");
    for (let y = -10; y < tail - 9; y += 12) {
      box(-17, y, 34, 2, "#bac8cf");
      box(-17, y + 2, 34, 1, "#ffffff");
    }
    for (let y = 0; y < tail; y += 38)
      for (let x of [-23, 20]) box(x, y, 3, 7, "#ffb541");
    path("#26488a", -20, 30, 18, 6, 18, 24, -20, 48);
    path("#ff9130", -20, 54, 18, 30, 18, 40, -20, 64);
    at(-1, 133, -pi / 2, () => {
      pen.textAlign = "center";
      pen.fillStyle = "#213958";
      pen.font = "26px Race, Arial";
      pen.fillText("ATLAS", 0, 8);
    });
    box(-19, tail - 9, 38, 4, "#586378");
    for (let x of [-21, 10]) {
      box(x, tail - 4, 11, 4, "#ff3547");
      if (q.drive < 0) box(x + 3, tail - 4, 5, 4, "white");
    }
  });
  at(q.x, q.y, q.a, () => {
    box(-24, -23, 48, 51, ink);
    box(-22, -21, 44, 46, "#2762cb");
    box(-19, -20, 38, 44, "#55b4fc");
    box(-20, -15, 40, 12, ink);
    box(-17, -14, 34, 8, "#385479");
    path("#8ad8e9", -17, -14, -2, -14, -10, -6, -17, -6);
    for (let s of [-1, 1]) {
      box(s * 27 - 4, -12, 8, 10, ink);
      box(s * 27 - 3, -11, 6, 5, "#58aaf1");
      box(s * 15 - 5, -22, 10, 4, "#fffab7");
      box(s * 19 - 2, 0, 4, 19, "#193d89");
    }
    box(-13, 2, 26, 13, "#2c67b4");
    box(-11, 3, 22, 10, "#24416a");
    box(-17, 20, 34, 3, "#c8f6ff");
    if (!preview) pointer(-42);
  });
}
function pointer(y) {
  path(ink, -17, y, 0, y - 14, 17, y, 17, y + 8, 0, y, -17, y + 8);
  path("#ffda37", -15, y, 0, y - 12, 15, y, 15, y + 5, 0, y - 3, -15, y + 5);
}
function configureRig(pose) {
  Object.assign(p, pose, { drive: 0, turn: 0, vx: 0, vy: 0 });
  p.dots = rigBody(p);
  for (let i = traffic.length - 1; i >= 0; i--)
    if ((!traffic[i].e || traffic[i].e.layer === p.roadLayer) && truckContact(p.dots, traffic[i])) traffic.splice(i, 1);
}
function updateVehicleUI() {
  el("model").textContent = vehicle.name;
  el("slide").textContent = vehicle.truck ? "FREIN" : "DRIFT";
  el("action").textContent = vehicle.truck ? "Frein" : "Drift";
  el("instrument").hidden = !vehicle.truck;
  el("tips").textContent = vehicle.truck
    ? "Maintiens ↓ pour reculer. Les pointillés indiquent la trajectoire prévue à braquage constant. Avance pour réduire l’angle si la remorque se replie."
    : "Accélère et tourne avec Drift ou Espace. Évite les chocs pour valider tes points.";
}
function openGarage() {
  if (!world || paused) return;
  paused = true;
  onblur();
  if (gain) gain.gain.value = 0;
  el("garageNote").textContent =
    "Changer de véhicule conserve le score et les dégâts.";
  el("garage").showModal();
  for (const b of el("fleet").children)
    b.setAttribute("aria-pressed", String(b.dataset.model === vehicle.id));
}
function closeGarage() {
  el("garage").close();
  paused = false;
  keys = {};
  el("garageBtn").blur();
}
function selectVehicle(model) {
  if (model === vehicle) {
    closeGarage();
    return;
  }
  if (p.burn) {
    el("garageNote").textContent = "Attends le dépannage avant de changer.";
    return;
  }
  const pose = model.truck ? placeRig(p) : null;
  if (model.truck && !pose) {
    el("garageNote").textContent =
      "Place insuffisante. Rejoins une rue plus large.";
    return;
  }
  vehicle = model;
  p.vx = p.vy = p.turn = p.drive = p.slideTime = 0;
  if (pose) configureRig(pose);
  else {
    p.dots = null;
    for (let i = 0; i < 3; i++)
      for (let d of [-21, 0, 21]) {
        const pt = behind(p, d);
        roadBarrier(pt.x, pt.y);
      }
  }
  combo = chain = timer = 0;
  skid = false;
  smoke = [];
  tracks = [];
  updateVehicleUI();
  closeGarage();
  message(model.name);
}
function setupGarage() {
  el("garageBtn").onclick = openGarage;
  el("dismiss").onclick = closeGarage;
  el("garage").oncancel = (e) => {
    e.preventDefault();
    closeGarage();
  };
  for (const model of fleet) {
    const button = document.createElement("button");
    button.dataset.model = model.id;
    button.innerHTML =
      '<canvas width="360" height="100"></canvas><strong>' +
      model.name +
      "</strong><span>" +
      model.type +
      "</span><b>" +
      Math.round(model.top * 0.19) +
      " km/h</b><span>" +
      model.desc +
      "</span>";
    button.onclick = () => selectVehicle(model);
    el("fleet").append(button);
    const saved = pen;
    pen = button.querySelector("canvas").getContext("2d");
    if (model.truck)
      renderRig(
        { x: 305, y: 50, a: pi / 2, trailerAngle: pi / 2, turn: 0 },
        true,
      );
    else {
      pen.scale(1.75, 1.75);
      car({ x: 180 / 1.75, y: 50 / 1.75, a: pi / 2 }, model, true);
    }
    pen = saved;
  }
  updateVehicleUI();
}
setupGarage();
