// Local tangent coordinates, 18 game units per metre at the chosen latitude.
const presets = [
  ["Los Angeles", 34.0522, -118.2437],
  ["Paris", 48.8706, 2.3322],
  ["New York", 40.758, -73.985],
  ["Anneau du Rhin", 47.949901, 7.417268],
];
const widths = {
  motorway: 166,
  trunk: 158,
  primary: 148,
  secondary: 136,
  tertiary: 124,
  minor: 105,
  service: 77,
  track: 70,
  raceway: 130,
};
const floor = Math.floor;
let world,
  template,
  request = 0,
  searchId = 0;
async function get(url) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(14000),
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw Error("HTTP " + r.status);
  return r;
}
async function tileData(key) {
  if (starts[key]) {
    const data = Uint8Array.from(atob(starts[key]), (v) => v.charCodeAt(0));
    return new Response(
      new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
  }
  if (!template)
    template = (
      await (await get("https://tiles.openfreemap.org/planet")).json()
    ).tiles[0];
  const [x, y] = key.split("/");
  try {
    return await (
      await get(template.replace("{z}", 14).replace("{x}", x).replace("{y}", y))
    ).arrayBuffer();
  } catch (e) {
    template = null;
    throw e;
  }
}
function atlas(name, lat, lon) {
  const a = (lat * pi) / 180;
  return {
    name,
    lat,
    lon,
    ox: ((lon + 180) / 360) * 16384,
    oy: (1 - Math.asinh(Math.tan(a)) / pi) * 8192,
    span: (40075016.686 * cos(a) * 18) / 16384,
    tiles: new Map(),
    chunks: new Map(),
    version: 0,
  };
}
function keyAt(m, x, y) {
  return floor(m.ox + x / m.span) + "/" + floor(m.oy + y / m.span);
}
const cell = 1024;
function indexShape(grid, obj, pad) {
  for (
    let x = floor((obj.left - pad) / cell);
    x <= floor((obj.right + pad) / cell);
    x++
  )
    for (
      let y = floor((obj.top - pad) / cell);
      y <= floor((obj.bottom + pad) / cell);
      y++
    ) {
      const k = x + "," + y;
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(obj);
    }
}
// Ease each corner locally. Keep endpoints and cap deviation from the
// surveyed centreline so tight bends don't cut across neighbouring roads.
function smoothRoad(points) {
  if (points.length < 3) return points;
  const result = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1],
      b = points[i],
      c = points[i + 1];
    const before = hypot(a.x - b.x, a.y - b.y),
      after = hypot(c.x - b.x, c.y - b.y);
    if (!before || !after) continue;
    const ux = (a.x - b.x) / before,
      uy = (a.y - b.y) / before;
    const vx = (c.x - b.x) / after,
      vy = (c.y - b.y) / after;
    const bend = hypot(ux + vx, uy + vy);
    if (bend < 0.025 || bend > 1.92) {
      result.push(b);
      continue;
    }
    const cut = min(before * 0.48, after * 0.48, 160, 52 / bend);
    const steps = Math.ceil(Math.sqrt(cut * bend));
    for (let j = 0; j <= steps; j++) {
      const u = j / steps,
        l = cut * (1 - u) ** 2,
        r = cut * u * u;
      result.push({ x: b.x + ux * l + vx * r, y: b.y + uy * l + vy * r });
    }
  }
  result.push(points.at(-1));
  return result;
}
function unpack(m, key, data) {
  const [tx, ty] = key.split("/").map(Number);
  const x = (tx - m.ox) * m.span,
    y = (ty - m.oy) * m.span;
  const layers = decodeTile(new Uint8Array(data)).layers;
  const area = { x, y, grid: new Map(), roads: new Map(), key };
  for (const kind of [
    "landuse",
    "landcover",
    "park",
    "water",
    "waterway",
    "building",
    "transportation_name",
    "transportation",
  ]) {
    const layer = layers[kind];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i),
        props = f.properties,
        cls = props.class,
        r = widths[cls],
        scale = m.span / f.extent;
      if (
        kind === "transportation" &&
        (!r ||
          f.type !== 2 ||
          props.access === "no" ||
          props.brunnel === "tunnel")
      )
        continue;
      if (kind === "transportation_name" && (!r || !props.name)) continue;
      for (const line of f.loadGeometry()) {
        if (line.length < 2) continue;
        const points = [],
          shape = {
            kind,
            cls,
            one: props.oneway,
            points,
            left: Infinity,
            top: Infinity,
            right: -Infinity,
            bottom: -Infinity,
            height: props.render_height,
            name: props.name,
            bridge: props.brunnel === "bridge",
            layer: Number(props.layer) || (props.brunnel === "bridge" ? 1 : 0),
            r,
          };
        for (const v of line) {
          const a = x + scale * v.x,
            b = y + scale * v.y;
          shape.left = min(shape.left, a);
          shape.right = max(shape.right, a);
          shape.top = min(shape.top, b);
          shape.bottom = max(shape.bottom, b);
          points.push({ x: a, y: b });
        }
        if (kind === "transportation") {
          shape.curve = smoothRoad(points);
          // The kerbs, radar and physics all use the same samples.
          for (let j = 1; j < shape.curve.length; j++) {
            const prev = shape.curve[j - 1],
              { x: a, y: b } = shape.curve[j];
            const dx = a - prev.x,
              dy = b - prev.y,
              len = hypot(dx, dy);
            if (len > 1) {
              const s = {
                x: prev.x,
                y: prev.y,
                dx,
                dy,
                len,
                r,
                one: props.oneway || 0,
                layer: shape.layer,
                bridge: shape.bridge,
                left: min(prev.x, a),
                right: max(prev.x, a),
                top: min(prev.y, b),
                bottom: max(prev.y, b),
              };
              indexShape(area.roads, s, 200);
            }
          }
        }
        indexShape(area.grid, shape, 230);
      }
    }
  }
  return area;
}
async function loadArea(m, key) {
  let entry = m.tiles.get(key);
  if (entry?.grid) return entry;
  if (entry?.promise) return entry.promise;
  if (entry?.retry > Date.now()) throw Error("Indisponible");
  const promise = tileData(key)
    .then((data) => {
      const a = unpack(m, key, data);
      m.tiles.set(key, a);
      m.version++;
      m.chunks.clear();
      return a;
    })
    .catch((e) => {
      m.tiles.set(key, { retry: Date.now() + 30000 });
      throw e;
    });
  m.tiles.set(key, { promise });
  return promise;
}
function around(m, x, y, dist, kind = "roads") {
  const result = new Set();
  for (const a of m.tiles.values()) {
    if (
      !a.grid ||
      x + dist < a.x ||
      y + dist < a.y ||
      x - dist > a.x + m.span ||
      y - dist > a.y + m.span
    )
      continue;
    for (let i = floor((x - dist) / cell); i <= floor((x + dist) / cell); i++)
      for (
        let j = floor((y - dist) / cell);
        j <= floor((y + dist) / cell);
        j++
      ) {
        for (const s of a[kind].get(i + "," + j) || [])
          if (
            s.left <= x + dist &&
            s.right >= x - dist &&
            s.top <= y + dist &&
            s.bottom >= y - dist
          )
            result.add(s);
      }
  }
  return result;
}
function projection(s, x, y) {
  const u = clamp(
    ((x - s.x) * s.dx + (y - s.y) * s.dy) / (s.len * s.len),
    0,
    1,
  );
  const dx = x - s.x - u * s.dx,
    dy = y - s.y - u * s.dy;
  return { dx, dy, d: hypot(dx, dy), u };
}
function spawnAt(m, x = 0, y = 0, range = 8500) {
  let best = Infinity,
    spawn;
  for (const s of around(m, x, y, range)) {
    const v = projection(s, x, y),
      cost = v.d + max(0, 120 - s.r) * 6 + max(0, 120 - s.len);
    if (cost >= best) continue;
    const sign = s.one === -1 ? -1 : 1;
    const a = Math.atan2(s.dx * sign, -s.dy * sign);
    best = cost;
    spawn = {
      x: x - v.dx + cos(a) * s.r * 0.38,
      y: y - v.dy + sin(a) * s.r * 0.38,
      a,
      roadLayer: s.layer,
    };
  }
  return spawn;
}
// Prefer the road already being followed at an overpass. Change level only
// when its surface ends, such as at the approach to a bridge.
function updateRoadLayer(q) {
  let best, current;
  for (const s of around(world, q.x, q.y, 350)) {
    const v = projection(s, q.x, q.y);
    if (v.d > s.r + 15) continue;
    const alignment = abs((s.dx * sin(q.a) - s.dy * cos(q.a)) / s.len);
    const score = v.d + (1 - alignment) * 55;
    if (!best || score < best.score) best = { layer: s.layer, score };
    if (s.layer === q.roadLayer && (!current || score < current.score))
      current = { layer: s.layer, score };
  }
  if (current || best) q.roadLayer = (current || best).layer;
}
async function travel(name, lat, lon) {
  const id = ++request;
  searchId++;
  el("status").textContent = "Chargement de " + name + "…";
  el("results").replaceChildren();
  try {
    if (abs(lat) > 85 || abs(lon) > 180)
      throw Error("Coordonnées hors limites.");
    const m = atlas(name, lat, lon);
    await loadArea(m, keyAt(m, 0, 0));
    if (id !== request) return;
    m.spawn = spawnAt(m);
    if (!m.spawn) {
      const keys = new Set();
      for (const dx of [-5000, 0, 5000])
        for (const dy of [-5000, 0, 5000]) keys.add(keyAt(m, dx, dy));
      await Promise.allSettled([...keys].map((k) => loadArea(m, k)));
      m.spawn = spawnAt(m);
    }
    if (id !== request) return;
    if (!m.spawn)
      throw Error("Aucune route à proximité. Choisis un autre point.");
    world = m;
    el("location").textContent = name;
    el("query").blur();
    el("status").textContent = "";
    el("places").close();
    restartGame();
    stream();
  } catch (err) {
    if (id !== request) return;
    el("status").textContent =
      err.message.includes("route") || err.message.includes("limites")
        ? err.message
        : "Carte indisponible. Réessaie ou choisis une ville intégrée.";
    if (!world && !el("places").open) openPlaces();
  }
}
function stream() {
  const m = world;
  const range = max(4100, w / z || 0, h / z || 0);
  const wanted = new Set([keyAt(m, p.x, p.y)]);
  for (let a of [-range, 0, range])
    for (let b of [-range, 0, range]) wanted.add(keyAt(m, p.x + a, p.y + b));
  for (const key of wanted) {
    if (!m.tiles.get(key)?.grid) loadArea(m, key).catch(() => {});
  }
  for (const [key, a] of m.tiles)
    if (
      a.grid &&
      (abs(a.x + m.span / 2 - p.x) > 1.65 * m.span ||
        abs(a.y + m.span / 2 - p.y) > 1.65 * m.span) &&
      key !== keyAt(m, m.spawn.x, m.spawn.y)
    )
      m.tiles.delete(key);
  const waiting = [...wanted]
    .map((k) => m.tiles.get(k))
    .filter((v) => !v?.grid);
  el("loading").textContent = waiting.some((v) => v?.retry)
    ? "Secteur voisin hors ligne"
    : waiting.length
      ? "Extension de la carte…"
      : "";
}
function roadBarrier(x, y, contact = bounce, radius = 21) {
  for (const ring of world.graph.rings) {
    const dx = x - ring.x,
      dy = y - ring.y,
      d = hypot(dx, dy);
    if (d < ring.r + radius && d > 0) {
      contact(dx / d, dy / d, ring.r + radius - d);
      return;
    }
    if (ring.outer && d <= ring.outer - radius) return;
  }
  let depth = Infinity,
    normal;
  for (const area of world.tiles.values()) {
    if (
      !area.grid ||
      x < area.x ||
      x > area.x + world.span ||
      y < area.y ||
      y > area.y + world.span
    )
      continue;
    for (const s of area.roads.get(floor(x / cell) + "," + floor(y / cell)) ||
      []) {
      const v = projection(s, x, y);
      const diff = v.d - s.r + radius;
      if (diff <= 0) return;
      if (diff < depth) {
        depth = diff;
        normal = v;
      }
    }
  }
  if (normal) contact(-normal.dx / normal.d, -normal.dy / normal.d, depth);
}
function openPlaces() {
  paused = true;
  keys = {};
  if (gain) gain.gain.value = 0;
  el("results").replaceChildren();
  el("query").value = "";
  drawPlan();
  el("places").showModal();
}
el("choose").onclick = openPlaces;
el("map").onclick = openPlaces;
el("places").oncancel = (e) => {
  e.preventDefault();
  closePlaces();
};
function closePlaces() {
  request++;
  searchId++;
  if (!world) return;
  el("places").close();
  paused = false;
  keys = {};
  el("status").textContent = "";
}
el("back").onclick = closePlaces;
for (const preset of presets) {
  const b = document.createElement("button");
  b.textContent = preset[0];
  b.onclick = () => travel(...preset);
  el("presets").append(b);
}
el("lookup").onsubmit = async (e) => {
  e.preventDefault();
  const q = el("query").value.trim();
  if (!q) return;
  const coords = q.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/);
  if (coords) return travel(q, +coords[1], +coords[2]);
  const known = presets.find(([n]) => q.toLowerCase() === n.toLowerCase());
  if (known) return travel(...known);
  request++;
  const id = ++searchId;
  el("results").replaceChildren();
  el("status").textContent = "Recherche…";
  try {
    const results = (
      await (
        await get(
          "https://photon.komoot.io/api/?lang=fr&limit=6&q=" +
            encodeURIComponent(q),
        )
      ).json()
    ).features;
    if (id !== searchId) return;
    el("status").textContent = results.length
      ? ""
      : "Aucun lieu trouvé. Essaie des coordonnées GPS.";
    for (const f of results) {
      const b = document.createElement("button"),
        v = f.properties,
        [lon, lat] = f.geometry.coordinates;
      const name = v.name || v.street || v.city || q;
      b.textContent = [
        ...new Set(
          [name, v.city, v.county, v.state, v.country].filter(Boolean),
        ),
      ].join(" · ");
      b.onclick = () => travel(name, lat, lon);
      el("results").append(b);
    }
  } catch {
    if (id === searchId)
      el("status").textContent =
        "Recherche indisponible. Essaie des coordonnées GPS.";
  }
};
function roundStart() {
  const candidates = world.graph.edges.filter(
    (e) =>
      e.b.circle &&
      !e.round &&
      e.len > 90 &&
      world.tiles.get(keyAt(world, e.b.x, e.b.y))?.grid,
  );
  candidates.sort(
    (a, b) => hypot(a.b.x - p.x, a.b.y - p.y) - hypot(b.b.x - p.x, b.b.y - p.y),
  );
  return candidates[0];
}
el("roundStart").onclick = () => {
  const edge = roundStart();
  if (!edge) return;
  const q = onLane(edge, max(edge.len * 0.12, edge.len - 255));
  world.spawn = { ...q, a: edge.angle };
  closePlaces();
  restartGame();
};
for (const [name, lat, lon] of presets)
  sectors.push({ lat, lon, items: controls[name] });
travel(...presets[0]);

const overview = el("overview");
const planScale = 0.018;
function drawPlan() {
  if (!world) return;
  const entry = roundStart();
  el("roundStart").hidden = !entry;
  const g = overview.getContext("2d");
  g.fillStyle = "#302d43";
  g.fillRect(0, 0, 800, 400);
  g.save();
  g.translate(400, 200);
  g.scale(planScale, planScale);
  g.translate(-p.x, -p.y);
  g.lineCap = "round";
  for (const s of around(world, p.x, p.y, 22400)) {
    g.strokeStyle = s.r > 115 ? "#ffcd55" : s.r < 90 ? "#656079" : "#a7a4b8";
    g.lineWidth = s.r * 2;
    g.beginPath();
    g.moveTo(s.x, s.y);
    g.lineTo(s.x + s.dx, s.y + s.dy);
    g.stroke();
  }
  function marker(x, y, r, color) {
    g.beginPath();
    g.arc(x, y, r, 0, pi * 2);
    g.fillStyle = color;
    g.fill();
  }
  for (const n of world.graph.nodes.values())
    if (n.control === "traffic_signals") marker(n.x, n.y, 250, "#ff577d");
  for (const n of world.graph.rings) marker(n.x, n.y, 410, "#50dfbb");
  marker(p.x, p.y, 625, "#20162e");
  marker(p.x, p.y, 405, "white");
  g.restore();
}
overview.onclick = (event) => {
  const rect = overview.getBoundingClientRect();
  const x =
    p.x + (((event.clientX - rect.left) / rect.width - 0.5) * 800) / planScale;
  const y =
    p.y + (((event.clientY - rect.top) / rect.height - 0.5) * 400) / planScale;
  const spawn = spawnAt(world, x, y, 1250);
  if (!spawn || !world.tiles.get(keyAt(world, spawn.x, spawn.y))?.grid) {
    el("status").textContent = "Clique plus près d’une rue du plan.";
    return;
  }
  world.spawn = spawn;
  closePlaces();
  restartGame();
};
