// One sampled centreline drives the scenery, the radar and the guardrails.
const exits = [-3, 0, 3];
const radius = 196;
const routes = [],
  segments = [],
  trees = [];
function road(points) {
  const line = new Path2D();
  let prev,
    spacing = 60;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i - 1] || points[i],
      b = points[i],
      d = points[i + 1],
      e = points[i + 2] || d;
    for (let n = i ? 1 : 0; n <= 32; n++) {
      const u = n / 32;
      const [x, y] = [0, 1].map(
        (k) =>
          b[k] +
          0.5 *
            u *
            (d[k] -
              a[k] +
              u *
                (2 * a[k] -
                  5 * b[k] +
                  4 * d[k] -
                  e[k] +
                  u * (3 * b[k] - a[k] - 3 * d[k] + e[k]))),
      );
      line.lineTo(x, y);
      if (prev) {
        const dx = x - prev.x,
          dy = y - prev.y,
          len = hypot(dx, dy);
        segments.push({ ...prev, dx, dy, len });
        spacing -= len;
        if (spacing <= 0) {
          spacing = 115 + rand() * 150;
          const offset = (rand() > 0.5 ? 1 : -1) * (268 + rand() * 68);
          trees.push({
            x: x + (offset * dy) / len,
            y: y - (offset * dx) / len,
            size: 0.75 + rand() * 0.65,
          });
        }
      }
      prev = { x, y };
    }
  }
  routes.push(line);
}
road([
  [-3240, -110],
  [-3240, -600],
  [-3670, -1310],
  [-4460, -1940],
  [-4490, -2670],
  [-3830, -3130],
  [-2670, -2700],
  [-2010, -3180],
  [-2360, -4000],
  [-1990, -4680],
  [-1120, -4820],
  [0, -4070],
  [1030, -4800],
  [1990, -4710],
  [2520, -3940],
  [3430, -3760],
  [4340, -4140],
  [5000, -3620],
  [4910, -2780],
  [4230, -2400],
  [3130, -2690],
  [2570, -2210],
  [2700, -1560],
  [3240, -900],
  [3240, -110],
]);
road([
  [0, -110],
  [0, -580],
  [445, -1120],
  [680, -1650],
  [320, -2110],
  [-580, -2470],
  [-935, -3030],
  [-710, -3570],
  [0, -4070],
]);
road([
  [-3670, -1310],
  [-2880, -1760],
  [-1930, -1300],
  [-1320, -1550],
  [-580, -2470],
]);
road([
  [680, -1650],
  [1260, -2100],
  [1570, -3020],
  [2100, -3300],
  [3130, -2690],
]);

function nearestRoad(x, y) {
  let best = Infinity,
    dx = 0,
    dy = 0;
  for (const s of segments) {
    const a = x - s.x,
      b = y - s.y;
    if (abs(a) > 480 || abs(b) > 480) continue;
    const u = clamp((a * s.dx + b * s.dy) / (s.len * s.len), 0, 1);
    const rx = a - s.dx * u,
      ry = b - s.dy * u;
    if (rx * rx + ry * ry < best) {
      best = rx * rx + ry * ry;
      dx = rx;
      dy = ry;
    }
  }
  return { dx, dy, d: Math.sqrt(best) };
}
function guardrail(x, y) {
  if (y >= -R + 22) return;
  const { dx, dy, d } = nearestRoad(x, y);
  const depth = d - radius + 22;
  if (depth <= 0) return;
  // Use the nearest safe surface at the city entrances.
  if (y >= -R - 30 && y + R + depth > 22) {
    bounce(0, 1, -R + 22 - y);
  } else if (Number.isFinite(d)) bounce(-dx / d, -dy / d, depth);
}
function ribbon(width, color, dash = []) {
  pen.lineCap = dash.length ? "butt" : "round";
  pen.lineJoin = "round";
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.setLineDash(dash);
  for (const route of routes) pen.stroke(route);
  pen.setLineDash([]);
}
let water, leaf;
function sea() {
  if (!water) {
    const saved = pen;
    const sheet = tile(512, 512);
    pen = sheet.getContext("2d");
    box(0, 0, 512, 512, "#158daa");
    for (let i = 0; i < 690; i++) {
      const x = rand() * 512,
        y = rand() * 512;
      box(
        x,
        y,
        rand() * 41,
        rand() * 5,
        rand() > 0.6 ? "#5ce7d954" : "#17659445",
      );
      if (i % 11 === 0) box(x + 7, y + 6, 11, 2, "#acfff999");
    }
    water = c.createPattern(sheet, "repeat");
    leaf = tile(284, 284);
    pen = leaf.getContext("2d");
    palm(86, 86, 1);
    pen = saved;
  }
  return water;
}
const groves = trees.filter((q) => q.y < -265 && nearestRoad(q.x, q.y).d > 253);
const boats = [
  [-443, -758, 0.63],
  [488, -449, -0.31],
];
for (let n = 0; n < 150; n++) {
  const x = rand() * 10000 - 5000,
    y = -500 - rand() * 4550;
  if (
    nearestRoad(x, y).d > 505 &&
    boats.every((b) => hypot(b[0] - x, b[1] - y) > 650)
  )
    boats.push([x, y, rand() * 6]);
}
function sailboat() {
  path("#0e739088", 12, -51, 34, -8, 27, 54, -7, 54, -10, -14);
  path("#1d415a", 0, -64, 21, -14, 16, 49, -16, 49, -21, -14);
  path("#fff8da", 0, -58, 18, -12, 13, 44, -13, 44, -18, -12);
  box(-10, -8, 20, 46, "#c16f54");
  box(-7, 9, 14, 17, "#33415e");
  path("#f44b50", 0, -52, -31, 17, 0, 4);
  path("#ffc348", 0, -40, -20, -7, 0, -13);
  path("#fff8dc", 2, -49, 23, -2, 2, 4);
  box(-1, -51, 3, 64, "#594553");
}
function coast() {
  pen.save();
  pen.beginPath();
  pen.rect(-6300, -6200, 12600, 6200 - R);
  pen.clip();
  for (const [x, y, a] of boats) {
    if (
      abs(cameraX - x) < w / z / 2 + 100 &&
      abs(cameraY - y) < h / z / 2 + 100
    )
      at(x, y, a + 0.045 * sin(t + x), sailboat);
  }
  ribbon(795, "#20b8bb");
  ribbon(739, "#54dac9");
  ribbon(692, "#b1f5da");
  ribbon(680, "#ffe2a2");
  ribbon(618, "#f1bc7f");
  ribbon(513, "#db9470");
  ribbon(441, "#643952");
  ribbon(430, "#fff0c1");
  ribbon(430, "#f5554f", [45, 45]);
  ribbon(radius * 2, asphalt);
  ribbon(361, "#f8e6c6");
  ribbon(353, asphalt);
  ribbon(13, "#ffcb51");
  ribbon(5, asphalt);
  for (const q of groves) {
    if (
      abs(cameraX - q.x) > w / z / 2 + 300 ||
      abs(cameraY - q.y) > h / z / 2 + 300
    )
      continue;
    pen.drawImage(
      leaf,
      q.x - 86 * q.size,
      q.y - 86 * q.size,
      284 * q.size,
      284 * q.size,
    );
  }
  pen.restore();
}
