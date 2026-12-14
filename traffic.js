const traffic = [];
// Keep the last neighbourhoods in this tab without persisting search history.
const sectors = [];
function reuseSector() {
  const m = world;
  for (const s of sectors) {
    const x = (((s.lon + 180) / 360) * 16384 - m.ox) * m.span;
    const y =
      ((1 - Math.asinh(Math.tan((s.lat * pi) / 180)) / pi) * 8192 - m.oy) *
      m.span;
    if (hypot(p.x - x, p.y - y) > 7300) continue;
    pickGraph(s.items);
    m.graph.x = x;
    m.graph.y = y;
    return true;
  }
  return false;
}
function streetName() {
  let name = "",
    dist = 155;
  for (const s of around(world, p.x, p.y, 175, "grid")) {
    if (s.kind !== "transportation_name") continue;
    for (let i = 1; i < s.points.length; i++) {
      const a = s.points[i - 1],
        b = s.points[i],
        dx = b.x - a.x,
        dy = b.y - a.y;
      const v = projection(
        { x: a.x, y: a.y, dx, dy, len: hypot(dx, dy) || 1 },
        p.x,
        p.y,
      );
      if (v.d < dist) {
        dist = v.d;
        name = s.name;
      }
    }
  }
  return name;
}
const roadQuery =
  '[out:json][timeout:20];way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street|service|road|raceway)(_link)?$"]';
function roadGraph(m, items) {
  const nodes = new Map(),
    edges = [],
    grid = new Map();
  function node(id, x, y, control) {
    if (!nodes.has(id))
      nodes.set(id, { id, x, y, control, out: [], incoming: [] });
    return nodes.get(id);
  }
  function edge(a, b, props, one, round) {
    const dx = b.x - a.x,
      dy = b.y - a.y,
      len = hypot(dx, dy);
    if (len < 2) return;
    const r = widths[props.highway?.replace("_link", "")] || 105;
    const e = {
      a,
      b,
      x: a.x,
      y: a.y,
      dx,
      dy,
      len,
      ux: dx / len,
      uy: dy / len,
      angle: Math.atan2(dx, -dy),
      r,
      one,
      round,
      layer: Number(props.layer) || (props.bridge && props.bridge !== "no" ? 1 : 0),
      lanes: parseInt(props.lanes) || 0,
      name: props.name,
      limit: parseInt(props.maxspeed) || 0,
      left: min(a.x, b.x),
      right: max(a.x, b.x),
      top: min(a.y, b.y),
      bottom: max(a.y, b.y),
    };
    a.out.push(e);
    b.incoming.push(e);
    edges.push(e);
    indexShape(grid, e, 350);
    if (round) a.circle = b.circle = true;
  }
  if (items) {
    for (const f of items)
      if (f.type === "node") {
        const x = (((f.lon + 180) / 360) * 16384 - m.ox) * m.span,
          y =
            ((1 - Math.asinh(Math.tan((f.lat * pi) / 180)) / pi) * 8192 -
              m.oy) *
            m.span;
        node(f.id, x, y, f.tags?.highway);
      }
    for (const v of items)
      if (v.type === "way") {
        const props = v.tags || {};
        if (
          (["no", "private"].includes(props.access) &&
            props.highway !== "raceway") ||
          props.tunnel === "yes" ||
          props.motor_vehicle === "no" ||
          props.area === "yes"
        )
          continue;
        const round =
          props.junction === "roundabout" || props.junction === "circular";
        const dir =
          props.oneway === "-1"
            ? -1
            : ["yes", "true", "1"].includes(props.oneway) ||
                ((round || props.highway === "motorway") &&
                  props.oneway !== "no")
              ? 1
              : 0;
        for (let i = 1; i < v.nodes.length; i++) {
          const a = nodes.get(v.nodes[i - 1]),
            b = nodes.get(v.nodes[i]);
          if (
            !a ||
            !b ||
            min(hypot(a.x - p.x, a.y - p.y), hypot(b.x - p.x, b.y - p.y)) >
              20500
          )
            continue;
          if (dir >= 0) edge(a, b, props, !!dir, round);
          if (dir <= 0) edge(b, a, props, !!dir, round);
        }
      }
  } else {
    for (const s of around(m, p.x, p.y, 5000)) {
      const getNode = (x, y) =>
        node(Math.round(x / 10) + "," + Math.round(y / 10), x, y);
      const a = getNode(s.x, s.y),
        b = getNode(s.x + s.dx, s.y + s.dy);
      if (s.one >= 0) edge(a, b, {}, !!s.one, false);
      if (s.one <= 0) edge(b, a, {}, !!s.one, false);
    }
  }
  for (const n of nodes.values()) {
    n.junction =
      new Set([...n.out.map((e) => e.b), ...n.incoming.map((e) => e.a)]).size >
      2;
    for (const e of n.incoming) {
      let choices = n.out.filter((v) => v.b !== e.a);
      e.next = choices.length ? choices : n.out;
      e.stopAt = min(e.len * 0.75, n.junction ? min(165, e.r + 50) : 55);
    }
  }
  return {
    nodes,
    edges,
    grid,
    rings: roundIslands(edges),
    raw: !!items,
    x: p.x,
    y: p.y,
    version: m.version,
  };
}
function pickGraph(items) {
  world.graph = roadGraph(world, items);
  world.chunks.clear();
  traffic.length = 0;
  populate();
}
async function requestTraffic() {
  const m = world;
  if (
    (!m.graph.raw && m.graph.version !== m.version) ||
    hypot(p.x - m.graph.x, p.y - m.graph.y) > (m.graph.raw ? 11000 : 3500)
  )
    pickGraph(null);
  if (m.fetching || m.nextFetch > Date.now()) return;
  if (m.graph?.raw && hypot(p.x - m.graph.x, p.y - m.graph.y) < 7700) return;

  if (reuseSector()) return;
  const lat =
      (Math.atan(Math.sinh(pi * (1 - (m.oy + p.y / m.span) / 8192))) * 180) /
      pi,
    lon = ((m.ox + p.x / m.span) / 16384) * 360 - 180;
  m.fetching = true;
  const x = p.x,
    y = p.y;
  try {
    const dy = 750 / 111320,
      dx = dy / cos((lat * pi) / 180);
    const bbox = [lat - dy, lon - dx, lat + dy, lon + dx]
      .map((v) => v.toFixed(6))
      .join(",");
    const query = roadQuery + "(" + bbox + ");(._;>;);out body;";
    const response = await fetch(
      "https://maps.vk.com/osm/tools/overpass/api/interpreter?data=" +
        encodeURIComponent(query),
      { signal: AbortSignal.timeout(32000), referrerPolicy: "no-referrer" },
    );
    if (!response.ok) throw Error("HTTP " + response.status);
    const raw = await response.json();
    if (!raw.elements?.length) throw Error("Empty");
    sectors.unshift({ lat, lon, items: raw.elements });
    if (sectors.length > 12) sectors.pop();
    if (m === world && hypot(x - p.x, y - p.y) < 10500) {
      m.lastGraph = { x, y, items: raw.elements };
      pickGraph(raw.elements);
      m.graph.x = x;
      m.graph.y = y;
    }
  } catch (error) {
    console.warn("Signalisation OSM indisponible", error.message);
    m.nextFetch = Date.now() + 90000;
  } finally {
    m.fetching = false;
  }
}
function nearbyEdges() {
  return (
    world.graph.grid.get(floor(p.x / cell) + "," + floor(p.y / cell)) || []
  );
}
function phase(e) {
  const phase = (t + (abs(e.ux) > abs(e.uy) ? 6 : 0)) % 12;
  return phase < 4.6 ? 2 : phase < 5.55 ? 1 : 0;
}
function lane(e) {
  return e.one ? 0 : min(53, e.r * 0.43);
}
function onLane(e, d) {
  const side = lane(e);
  return { x: e.x + e.ux * d - e.uy * side, y: e.y + e.uy * d + e.ux * side };
}
function populate() {
  const edges = world.graph.edges;
  if (!edges.length) return;
  const first = !traffic.length;
  const choices = edges.filter(
    (e) =>
      e.len > 105 &&
      e.next.length &&
      abs(e.x - p.x) < 3500 &&
      abs(e.y - p.y) < 3500,
  );
  for (let i = 0; i < 80 && choices.length && traffic.length < 13; i++) {
    const e = choices[floor(Math.random() * choices.length)],
      d = e.len * (0.2 + 0.6 * Math.random());
    const q = onLane(e, d),
      dist = hypot(q.x - p.x, q.y - p.y);
    if (
      dist < (first ? (vehicle.truck ? 390 : 260) : 1050) ||
      dist > 3200 ||
      traffic.some((a) => hypot(a.x - q.x, a.y - q.y) < 340)
    )
      continue;
    traffic.push({
      ...q,
      a: e.angle,
      e,
      d,
      speed: 122,
      paint: paints[traffic.length % paints.length],
    });
  }
}
function nextEdge(e) {
  if (!e.next.length) return;
  const straight = e.next.find((v) => v.ux * e.ux + v.uy * e.uy > 0.9);
  return straight && Math.random() < 0.54
    ? straight
    : e.next[floor(Math.random() * e.next.length)];
}
function driveTraffic(dt) {
  for (let i = traffic.length - 1; i >= 0; i--) {
    const q = traffic[i],
      e = q.e,
      dist = e.len - q.d;
    if (hypot(q.x - p.x, q.y - p.y) > 4220) {
      traffic.splice(i, 1);
      continue;
    }
    let speed = e.round ? 132 : e.limit ? clamp(e.limit * 4.2, 90, 235) : 177;
    const remaining = dist - e.stopAt;
    const red =
      e.b.control === "traffic_signals" && phase(e) !== 2 && remaining >= -5;
    if (red) speed = min(speed, max(0, remaining * 3));
    if (e.b.control === "stop" && !q.stopped && remaining < 15) {
      q.wait = (q.wait || 0) + dt;
      speed = 0;
      q.stopped = q.wait > 1.05;
    }
    if (vehicle.truck && p.dots && e.layer === p.roadLayer && hypot(q.x - p.x, q.y - p.y) < 640) {
      for (const pt of p.dots) {
        const dx = pt.x - q.x,
          dy = pt.y - q.y;
        const gap = e.ux * dx + e.uy * dy;
        if (gap > 0 && abs(e.uy * dx - e.ux * dy) < 53)
          speed = min(speed, max(0, (gap - 90) * 4));
      }
    }
    for (const a of [p, ...traffic]) {
      if (a === q) continue;
      if ((a === p ? p.roadLayer : a.e?.layer) !== e.layer) continue;
      const dx = a.x - q.x,
        dy = a.y - q.y,
        ahead = e.ux * dx + e.uy * dy;
      if (ahead > 0 && abs(e.uy * dx - e.ux * dy) < 44)
        speed = min(speed, max(0, (ahead - 107) * 3));
      if (
        ((e.b.circle && !e.round && (a.e?.round || a === p)) ||
          (e.b.control === "give_way" && a.e?.b !== e.b)) &&
        hypot(a.x - e.b.x, a.y - e.b.y) < 220
      )
        speed = min(speed, max(0, (dist - 105) * 2));
    }
    const lastD = q.d,
      lastE = q.e,
      lastX = q.x,
      lastY = q.y,
      lastA = q.a;
    q.speed += clamp(speed - q.speed, -800 * dt, 240 * dt);
    q.d += red ? min(max(0, remaining), dt * q.speed) : dt * q.speed;
    if (q.d >= e.len) {
      const next = nextEdge(e);
      if (!next) {
        traffic.splice(i, 1);
        continue;
      }
      q.e = next;
      q.d -= e.len;
      q.wait = 0;
      q.stopped = false;
    }
    const goal = onLane(q.e, q.d);
    q.x += (goal.x - q.x) * min(1, dt * 15);
    q.y += (goal.y - q.y) * min(1, dt * 15);
    q.a +=
      Math.atan2(sin(q.e.angle - q.a), cos(q.e.angle - q.a)) * min(1, dt * 10);
    if (vehicle.truck) {
      if (p.dots && truckContact(p.dots, q) > 0) {
        if (!p.burn) damage(q.speed * 0.65);
        Object.assign(q, {
          x: lastX,
          y: lastY,
          d: lastD,
          e: lastE,
          a: lastA,
          speed: 0,
        });
      }
    } else if (!p.burn && hypot(q.x - p.x, q.y - p.y) < 95) hitTraffic(q);
  }
}
function roadSigns() {
  let closest = Infinity,
    current;
  const visible = new Set();
  for (
    let i = floor((cameraX - w / z / 2) / cell);
    i <= floor((cameraX + w / z / 2) / cell);
    i++
  )
    for (
      let j = floor((cameraY - h / z / 2) / cell);
      j <= floor((cameraY + h / z / 2) / cell);
      j++
    )
      for (const e of world.graph.grid.get(i + "," + j) || []) visible.add(e);
  for (const e of visible) {
    const v = projection(e, p.x, p.y);
    if (v.d < closest) {
      closest = v.d;
      current = e;
    }
    if (
      abs(e.b.x - cameraX) > w / z / 2 + 200 ||
      abs(e.b.y - cameraY) > h / z / 2 + 200
    )
      continue;
    const control = e.b.control;
    if (
      !["traffic_signals", "stop", "give_way", "mini_roundabout"].includes(
        control,
      ) &&
      !(e.b.circle && !e.round)
    )
      continue;
    const d = e.len - e.stopAt + 35;
    at(e.x + e.ux * d, e.y + e.uy * d, e.angle, () => {
      box(5, 0, e.r - 12, 5, ivory);
      if (control === "traffic_signals") {
        if (e.b.junction && e.len > 170)
          for (let k = -e.r + 12; k < e.r - 5; k += 20)
            box(k, -40, 10, 30, "#ffefd3aa");
        lamp(e.r - 12, -48, phase(e));
        return;
      }
      if (control === "stop") {
        disk(e.r, 0, 24, ivory);
        disk(e.r, 0, 21, "#cc3849");
        pen.font = "bold 13px Arial";
        pen.fillStyle = "white";
        pen.textAlign = "center";
        pen.fillText("STOP", e.r, 4);
      } else {
        path("#df3344", e.r - 23, -16, e.r + 23, -16, e.r, 24);
        path(ivory, e.r - 14, -11, e.r + 14, -11, e.r, 13);
      }
    });
  }
  let wrong =
    current?.one &&
    closest < current.r &&
    current.ux * p.vx + current.uy * p.vy < -75;
  el("street").textContent = wrong
    ? "⚠ CONTRESENS"
    : current?.round
      ? "↻ Giratoire"
      : current?.name || streetName() || "Conduite libre";
  el("street").style.color = wrong ? "#ff7766" : "#fff";
  el("source").textContent = world.graph.raw
    ? "Signalisation OSM"
    : world.fetching
      ? "Signalisation en cours…"
      : "Trafic simplifié";
}

// A roundabout can consist of several consecutive OSM ways.
function roundIslands(edges) {
  const seen = new Set(),
    rings = [];
  for (const start of edges) {
    if (!start.round || seen.has(start)) continue;
    let e = start,
      ring = [];
    while (e && !seen.has(e)) {
      seen.add(e);
      ring.push(e);
      e = e.next.find((v) => v.round);
    }
    if (e !== start || ring.length < 5) continue;
    const x = (min(...ring.map((n) => n.x)) + max(...ring.map((n) => n.x))) / 2;
    const y = (min(...ring.map((n) => n.y)) + max(...ring.map((n) => n.y))) / 2;
    const r = min(...ring.map((n) => hypot(n.x - x, n.y - y))) - 58;
    if (r <= 14) continue;
    const radii = ring.map((n) => hypot(n.x - x, n.y - y));
    const radius = max(...radii);
    const lanes = max(...ring.map((n) => n.lanes));
    // Where OSM omits lanes, assume a single lane up to 15 m radius.
    const single = lanes === 1 || (!lanes && radius <= 270);
    const width = max(...ring.map((n) => n.r));
    const outer =
      radius - min(...radii) < radius * 0.18 ? radius + width + 6 : 0;
    rings.push({ x, y, r, outer, clear: single ? radius + width + 34 : 0 });
  }
  return rings;
}
function drawIslands() {
  for (const { x, y, r } of world.graph.rings) {
    if (abs(cameraX - x) > w / z / 2 + r || abs(cameraY - y) > h / z / 2 + r)
      continue;
    disk(x, y, r, "#ffe1b7");
    disk(x, y, r - 7, "#6c9c58");
    if (r > 48) tree(x, y, 36);
  }
}
