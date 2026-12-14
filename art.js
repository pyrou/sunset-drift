// Static scenery is painted once per block, then reused as the camera moves.
let pen,
  seed = 8;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
function tile(a, b) {
  const el = document.createElement("canvas");
  el.width = a;
  el.height = b;
  return el;
}
function box(x, y, a, b, color) {
  pen.fillStyle = color;
  pen.fillRect(x, y, a, b);
}
function path(col, ...pts) {
  pen.fillStyle = col;
  pen.beginPath();
  for (let i = 0; i < pts.length; i += 2) pen.lineTo(pts[i], pts[i + 1]);
  pen.closePath();
  pen.fill();
}
function disk(x, y, r, col) {
  pen.fillStyle = col;
  pen.beginPath();
  pen.arc(x, y, r, 0, 2 * pi);
  pen.fill();
}
function at(x, y, a, fn) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(a);
  fn();
  pen.restore();
}
const ink = "#201c37",
  shadow = "#21194266",
  ivory = "#ffedbe";
function unit(x, y) {
  box(x + 11, y + 12, 58, 50, shadow);
  box(x, y, 56, 52, "#534861");
  box(x, y, 56, 44, "#e1b8a1");
  box(x + 3, y + 3, 50, 38, "#b68e87");
  disk(x + 22, y + 22, 16, "#ffe2ba");
  disk(x + 22, y + 22, 14, "#413850");
  for (let j = 0; j < 6; j++)
    at(x + 22, y + 22, (j * pi) / 3, () =>
      path("#837085", 0, 0, 3, -12, 10, -7),
    );
  for (let i = 0; i < 7; i++) box(x + 41, y + 7 + i * 5, 9, 2, "#644c60");
}
function lamp(x, y, phase) {
  box(x + 6, y + 9, 27, 65, shadow);
  box(x - 2, y - 2, 26, 64, "#988289");
  box(x, y, 22, 60, "#17182a");
  for (let j = 0; j < 3; j++) {
    let active = j === phase;
    pen.shadowBlur = active ? 16 : 0;
    pen.shadowColor = ["#ff2738", "#ffac10", "#24ffae"][j];
    disk(x + 11, y + 11 + j * 19, 7, active ? pen.shadowColor : "#40354a");
    if (active)
      disk(x + 10, y + 10 + j * 19, 4, ["#ff8272", ivory, "#a1ffcb"][j]);
  }
  pen.shadowBlur = 0;
}
function car(q, model = q === p ? vehicle : null, preview = false) {
  const hero = !!model;
  let [paint, shade, glint] = hero ? model.paint : q.paint;
  at(q.x, q.y, q.a, () => {
    if (!hero) pen.scale(0.91, 0.93);
    if (model?.id === "rally") pen.scale(1.02, 0.92);
    if (model?.id === "gt") pen.scale(1.06, 1.04);
    box(-17, -36, 46, 87, "#19132988");
    for (let x of [-23, 16])
      for (let y of [-30, 18]) box(x, y, 7, 18, "#0f1023");
    path(
      "#12132a",
      -23,
      38,
      -23,
      -34,
      -17,
      -44,
      17,
      -44,
      23,
      -34,
      23,
      38,
      18,
      44,
      -18,
      44,
    );
    box(-20, -37, 40, 77, shade);
    box(-16, -42, 32, 82, paint);
    box(-20, -35, 39, 68, paint);
    box(-20, -34, 3, 64, glint);
    box(-16, -39, 31, 2, glint);
    if (model?.id === "coupe")
      for (let x of [-8, 2]) box(x, -41, 6, 78, "#fff6d8");
    for (let x of [-19, 9]) {
      box(x, -39, 10, 5, ink);
      box(x + 1, -39, 9, 3, "#fff8c4");
      box(x, 35, 10, 6, "#681034");
      box(x, 36, 9, 3, keys.ArrowDown && hero ? "#fff39d" : "#ff2542");
    }
    for (let n of [-1, 1]) {
      box(n * 23 - 4, -12, 8, 6, ink);
      box(n * 23 - 4, -12, 7, 3, paint);
      box(n * 16 - 2, -7, 4, 25, ink);
      box(n * 16 - 2, -6, 3, 9, "#496085");
    }
    path(ink, -18, -17, -12, -21, 12, -21, 18, -17, 13, -2, -13, -2);
    path("#324062", -16, -16, -11, -19, 11, -19, 16, -16, 12, -6, -12, -6);
    path("#7299b3", -16, -16, -11, -19, 3, -19, -10, -6, -12, -6);
    path(ink, -12, 14, 12, 14, 17, 29, -17, 29);
    for (let j = 0; j < 3; j++)
      box(-12 - j, 17 + 4 * j, 24 + j * 2, 2, "#455372");
    box(-13, -3, 26, 2, glint);
    box(-7, 39, 14, 4, ink);
    box(-5, 39, 10, 3, ivory);
    if (hero) {
      box(-24, 29, 48, 6, ink);
      box(-23, 29, 46, 2, "#606079");
      for (let x of [-17, 11]) box(x, 42, 6, 4, "#aaa5af");
      if (model.id === "rally") {
        box(-15, 12, 30, 17, paint);
        box(-13, 15, 26, 10, ink);
        box(-10, -32, 20, 6, shade);
        box(-8, -30, 16, 3, ink);
        for (let x of [-10, -3, 4, 11]) disk(x, -41, 3, ivory);
        disk(0, 5, 8, ivory);
        pen.fillStyle = ink;
        pen.textAlign = "center";
        pen.font = "bold 13px Arial";
        pen.fillText("4", 0, 10);
      }
      if (model.id === "gt") {
        path(ink, -12, -15, 12, -15, 15, 24, -15, 24);
        box(-11, -9, 22, 18, "#394562");
        for (let x of [-16, 11]) box(x, -32, 5, 8, ink);
        for (let y = 13; y < 26; y += 4) box(-10, y, 20, 2, "#8c8a9b");
        box(-26, 30, 52, 5, ink);
        box(-22, 30, 44, 2, paint);
      }
      if (!preview) pointer(-60);
    }
  });
}

function outline(points) {
  pen.beginPath();
  for (const q of points) pen.lineTo(q.x, q.y);
}
function stroke(color, width, dashes = []) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.setLineDash(dashes);
  pen.stroke();
  pen.setLineDash([]);
}
function roof(b) {
  const { left, top, right, bottom, points } = b;
  const size = min(bottom - top, right - left);
  const palette =
    world.name === "New York"
      ? ["#8695a3", "#96a1a0", "#bc9082", "#777f96"]
      : world.name === "Paris"
        ? ["#8e9baf", "#9b9fb2", "#6e8498", "#d0b699"]
        : ["#e18760", "#d47155", "#c66b53", "#769797", "#d99568", "#ba6052"];
  seed = (left * 427 + top * 31) | 0;
  const color = palette[floor(rand() * palette.length)];
  outline(points);
  pen.fillStyle = color;
  pen.fill();
  pen.save();
  pen.clip();
  const steep = world.name !== "New York";
  if (steep) {
    path(
      "#4c264236",
      left,
      top,
      (left + right) / 2,
      (top + bottom) / 2,
      right,
      top,
      right,
      bottom,
      left,
      bottom,
    );
    for (let y = top; y < bottom; y += 9)
      box(left, y, right - left, 2, "#43284823");
  }
  outline(points);
  stroke("#522e4855", 28);
  stroke("#ffd797", 14);
  stroke("#713f54", 5);
  if (size > 85) {
    for (let x = left + 22; x < right - 22; x += 66) {
      box(x, top + 18, 24, 27, "#563c50");
      box(x, top + 16, 20, 22, "#95c9cd");
      box(x, top + 15, 20, 5, ivory);
    }
    if (!steep || size > 225)
      unit(left + (right - left) * 0.44, top + (bottom - top) * 0.43);
    else {
      box(left + 30, bottom - 41, 25, 26, shadow);
      box(left + 25, bottom - 46, 23, 23, ivory);
      box(left + 29, bottom - 42, 14, 14, "#713e46");
    }
  }
  pen.restore();
}
function tree(x, y, r) {
  disk(x + 13, y + 20, r * 1.05, shadow);
  disk(x, y, r, "#315f50");
  for (let j = 0; j < 7; j++) {
    let a = j * 2.39;
    disk(
      x + sin(a) * r * 0.47,
      y - 6 + cos(a) * r * 0.47,
      r * 0.52,
      ["#477e4f", "#568e4d", "#81aa52"][j % 3],
    );
  }
  disk(x - r * 0.22, y - r * 0.36, r * 0.47, "#99bc59");
}
const greens = new Set([
  "park",
  "grass",
  "wood",
  "forest",
  "garden",
  "recreation_ground",
  "meadow",
  "cemetery",
  "farmland",
]);
// Join a circular kerb to each approach with a tangent arc. The arc's
// centre is fixed for all paint layers, keeping the pavement parallel.
function roundKerb(ring, roads, color, ext) {
  const { x, y, outer } = ring;
  if (!outer) return;
  disk(x, y, outer + ext, color);
  const bend = 54;
  for (const road of roads) {
    const pts = road.curve;
    for (let i = 1; i < pts.length; i++) {
      let a = pts[i - 1],
        b = pts[i];
      if (hypot(a.x - x, a.y - y) > outer) [a, b] = [b, a];
      if (hypot(a.x - x, a.y - y) > outer || hypot(b.x - x, b.y - y) <= outer)
        continue;
      const len = hypot(b.x - a.x, b.y - a.y);
      const ux = (b.x - a.x) / len,
        uy = (b.y - a.y) / len;
      const offset = (a.y - y) * ux - (a.x - x) * uy;
      if (abs(offset) > outer * 0.65) continue;
      for (const side of [-1, 1]) {
        const normal = offset + side * (road.r + bend);
        if (abs(normal) >= outer + bend) continue;
        const along = Math.sqrt((outer + bend) ** 2 - normal ** 2);
        const cx = x + along * ux - normal * uy,
          cy = y + along * uy + normal * ux;
        const start = Math.atan2(y - cy, x - cx),
          end = Math.atan2(-side * ux, side * uy);
        const angle = Math.atan2(sin(end - start), cos(end - start));
        pen.beginPath();
        pen.moveTo(x, y);
        pen.arc(cx, cy, bend - ext, start, start + angle, angle < 0);
        pen.lineTo(x + along * ux - offset * uy, y + along * uy + offset * ux);
        pen.lineTo(a.x, a.y);
        pen.fillStyle = color;
        pen.fill();
      }
    }
  }
}
function drawShapes(area, x, y) {
  const features = [...(area.grid.get(x + "," + y) || [])];
  pen.save();
  pen.beginPath();
  pen.rect(area.x, area.y, world.span, world.span);
  pen.clip();
  pen.lineJoin = pen.lineCap = "round";
  box(x * cell, y * cell, cell, cell, "#c7af86");
  const homes = [],
    roads = [];
  for (let b of features) {
    if (b.kind === "building") {
      homes.push(b);
      continue;
    }
    if (b.kind === "transportation") {
      roads.push(b);
      continue;
    }
    if (b.kind === "transportation_name") continue;
    outline(b.points);
    if (b.kind === "waterway") {
      stroke("#3db7bd", 61);
      continue;
    }
    const green = greens.has(b.cls) || b.kind === "park";
    pen.fillStyle =
      b.kind === "water"
        ? "#38b5bf"
        : green
          ? "#82a966"
          : b.cls === "industrial"
            ? "#a69895"
            : "#d5af8c";
    pen.fill();
    if (green) {
      pen.save();
      pen.clip();
      seed = (b.left + b.top) | 0;
      for (
        let i = 0;
        i < min(180, ((b.right - b.left) * (b.bottom - b.top)) / 10000);
        i++
      )
        tree(
          b.left + rand() * (b.right - b.left),
          b.top + rand() * (b.bottom - b.top),
          22 + rand() * 27,
        );
      pen.restore();
    }
  }
  for (const b of homes) {
    pen.save();
    pen.translate(24, 30);
    outline(b.points);
    pen.fillStyle = "#37233e55";
    pen.fill();
    pen.restore();
  }
  for (const b of homes) roof(b);
  const rings = world.graph.rings.filter(
    (r) =>
      abs(r.x - (x + 0.5) * cell) < cell / 2 + max(r.outer, r.clear) + 100 &&
      abs(r.y - (y + 0.5) * cell) < cell / 2 + max(r.outer, r.clear) + 100,
  );
  // Finish each elevation before drawing the next one so an overpass covers
  // the surface and markings of the road below it.
  for (const level of [...new Set(roads.map((b) => b.layer))].sort((a, b) => a - b)) {
  const levelRoads = roads.filter((b) => b.layer === level);
  const levelRings = level === 0 ? rings : [];
  for (const b of levelRoads) {
    if (!b.bridge) continue;
    pen.save();
    pen.lineCap = "butt";
    outline(b.curve);
    stroke("#211c2b88", 2 * (b.r + 28));
    pen.restore();
  }
  for (const [color, ext] of [
    ["#7c5e62", 20],
    ["#ecb994", 17],
    ["#ffdda6", 6],
    ["#444055", 0],
  ]) {
    for (const b of levelRoads) {
      // Bridge ways end where the approach starts; round caps create a
      // semicircular kerb across the continuing road at that boundary.
      pen.lineCap = b.bridge ? "butt" : "round";
      outline(b.curve);
      stroke(color, 2 * (b.r + ext));
    }
    pen.lineCap = "round";
    for (const ring of levelRings) roundKerb(ring, levelRoads, color, ext);
  }
  pen.save();
  // Clip markings only. Yield signs and the stop bars are drawn separately.
  for (const ring of levelRings)
    if (ring.clear) {
      pen.beginPath();
      pen.rect(x * cell, y * cell, cell, cell);
      pen.moveTo(ring.x + ring.clear, ring.y);
      pen.arc(ring.x, ring.y, ring.clear, 0, 2 * pi);
      pen.clip("evenodd");
    }
  pen.lineCap = "butt";
  for (const b of levelRoads) {
    const one = b.one;
    outline(b.curve);
    if (!one && b.r >= 120) {
      stroke("#f3c762", 10);
      stroke("#454056", 4);
    } else if (!one && b.r >= 95) stroke("#fff3ceaa", 4, [32, 38]);
  }
  pen.restore();
  for (const b of levelRoads) {
    const one = b.one;
    let gap = 0;
    for (let j = 1; j < b.points.length; j++) {
      const u = b.points[j - 1],
        v = b.points[j],
        dx = v.x - u.x,
        dy = v.y - u.y,
        len = hypot(dx, dy);
      if (len < 5) continue;
      for (let off = gap + 90; off < len; off += 310) {
        const angle = Math.atan2(dy, dx);
        at(u.x + (dx * off) / len, u.y + (dy * off) / len, angle, () => {
          if (
            one &&
            !rings.some(
              (r) =>
                r.clear &&
                hypot(
                  u.x + (dx * off) / len - r.x,
                  u.y + (dy * off) / len - r.y,
                ) <
                  r.clear + 30,
            )
          )
            at(0, 0, one < 0 ? pi : 0, () =>
              path(
                "#fff0c888",
                -28,
                -5,
                2,
                -5,
                2,
                -14,
                27,
                0,
                2,
                14,
                2,
                5,
                -28,
                5,
              ),
            );
          for (const side of [-1, 1]) {
            const sy = side * (b.r + 22);
            const wx = u.x + (dx * off) / len - (dy / len) * sy,
              wy = u.y + (dy * off) / len + (dx / len) * sy;
            if (
              rings.some(
                (r) => r.outer && hypot(wx - r.x, wy - r.y) < r.outer + 30,
              )
            )
              continue;
            if (
              roads.some(
                (other) =>
                  other !== b &&
                  other.points.some((a, i) => {
                    if (!i) return false;
                    const l = other.points[i - 1],
                      dx = a.x - l.x,
                      dy = a.y - l.y;
                    return (
                      projection(
                        { ...l, dx, dy, len: hypot(dx, dy) || 1 },
                        wx,
                        wy,
                      ).d <
                      other.r + 18
                    );
                  }),
              )
            )
              continue;
            if (!b.bridge && (j + side + floor(off / 310)) % 3 !== 0) tree(0, sy, 33);
          }
        });
      }
      gap = (gap - (len % 310) + 310) % 310;
    }
  }
  }
  pen.restore();
}
function coverUnderBridge() {
  const bridges = [...around(world, p.x, p.y, 550)].filter(
    (s) => s.bridge && s.layer > (p.roadLayer ?? 0),
  );
  if (!bridges.length) return;
  c.save();
  c.beginPath();
  c.arc(p.x, p.y, 500, 0, 2 * pi);
  c.clip();
  c.beginPath();
  for (const s of bridges) {
    const nx = (-s.dy / s.len) * (s.r + 20),
      ny = (s.dx / s.len) * (s.r + 20);
    c.moveTo(s.x + nx, s.y + ny);
    c.lineTo(s.x + s.dx + nx, s.y + s.dy + ny);
    c.lineTo(s.x + s.dx - nx, s.y + s.dy - ny);
    c.lineTo(s.x - nx, s.y - ny);
    c.closePath();
  }
  c.clip();
  for (const [key, surface] of world.chunks) {
    const [x, y] = key.split(",").map(Number);
    c.drawImage(surface, x * cell, y * cell, cell + 0.6, cell + 0.6);
  }
  // Vehicles on the upper road must remain visible over its restored surface.
  for (const q of traffic)
    if (q.e?.layer > (p.roadLayer ?? 0)) car(q);
  c.restore();
}
function renderCity() {
  const cache = world.chunks;
  const l = floor((cameraX - w / z / 2 - 20) / cell),
    r = floor((cameraX + w / z / 2 + 20) / cell),
    top = floor((cameraY - h / z / 2 - 20) / cell),
    bot = floor((cameraY + h / z / 2 + 20) / cell);
  for (let x = l; x <= r; x++)
    for (let y = top; y <= bot; y++) {
      const k = x + "," + y;
      if (!cache.has(k)) {
        const surface = tile(cell, cell);
        pen = surface.getContext("2d");
        pen.translate(-x * cell, -y * cell);
        box(x * cell, y * cell, cell, cell, "#646074");
        for (const a of world.tiles.values())
          if (
            a.grid &&
            a.x < (x + 1) * cell &&
            a.y < (y + 1) * cell &&
            a.x + world.span > x * cell &&
            a.y + world.span > y * cell
          )
            drawShapes(a, x, y);
        seed = x * 1759 + y * 365;
        for (let i = 0; i < 22000; i++)
          box(
            x * cell + rand() * cell,
            y * cell + rand() * cell,
            1 + rand() * 4,
            2,
            rand() > 0.5 ? "#16122b20" : "#ffceaf16",
          );
        cache.set(k, surface);
      }
      c.drawImage(cache.get(k), x * cell, y * cell, cell + 0.6, cell + 0.6);
    }
  for (const k of cache.keys())
    if (cache.size > max(12, (r - l + 1) * (bot - top + 1) + 4)) {
      const [x, y] = k.split(",").map(Number);
      if (x < l || x > r || y < top || y > bot) cache.delete(k);
    }
  pen = c;
}
