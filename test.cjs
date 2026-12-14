const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const url =
  process.env.URL ||
  require("node:url").pathToFileURL(__dirname + "/Sunset-Drift.html").href;
(async () => {
  const b = await chromium.launch();
  try {
    for (const [width, height, hasTouch] of [
      [1280, 800, false],
      [390, 844, true],
      [844, 390, true],
    ]) {
      const page = await b.newPage({
        viewport: { width, height },
        hasTouch,
        isMobile: hasTouch,
      });
      const errors = [];
      if (process.env.LIVE) {
        page.on("console", (m) => console.log(m.text().slice(0, 200)));
        page.on("response", (r) =>
          console.log(r.status(), r.url().slice(0, 78)),
        );
      }
      page.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e);
      });
      if (!process.env.LIVE) await page.route("https://**", (r) => r.abort());
      await page.goto(url);
      await page.waitForFunction(() => world?.graph && t > 0.2);
      assert.equal(await page.evaluate(() => world.name), "Los Angeles");
      if (!hasTouch) {
        const rings = await page.evaluate(() => {
          const ring = Array.from({ length: 8 }, (_, i) => ({
            x: 180 * Math.cos((i * 2 * Math.PI) / 8),
            y: 180 * Math.sin((i * 2 * Math.PI) / 8),
            round: true, lanes: 1, r: 105,
          }));
          ring.forEach((edge, i) => { edge.next = [ring[(i + 1) % ring.length]]; });
          const single = roundIslands(ring);
          ring.forEach((edge) => { edge.lanes = 2; });
          const multi = roundIslands(ring);
          return single.length === 1 && single[0].clear > 0 &&
            multi.length === 1 && multi[0].clear === 0;
        });
        assert(rings);
      }
      await page.screenshot({ path: "/tmp/drift" + width + ".png" });
      const zoomTap = (selector) =>
        hasTouch ? page.tap(selector) : page.click(selector);
      const base = await page.evaluate(() => z);
      await zoomTap("#zoomIn");
      await page.waitForFunction(() => cameraZoom === 1.15);
      assert(Math.abs((await page.evaluate(() => z)) / base - 1.15) < 0.001);
      await page.reload();
      await page.waitForFunction(() => world?.graph && t > 0.15);
      assert.equal(await page.evaluate(() => cameraZoom), 1.15);
      await zoomTap("#zoomOut");
      await zoomTap("#zoomOut");
      await page.waitForFunction(() => cameraZoom === 0.85);
      await zoomTap("#zoomReset");
      await page.waitForFunction(() => cameraZoom === 1);
      if (!hasTouch) {
        await page.keyboard.press("+");
        await page.waitForFunction(() => cameraZoom === 1.15);
        await page.keyboard.down("ArrowUp");
        await page.waitForFunction(
          () => z < 1.1 * clamp(min(w / 740, h / 960), 0.47, 1.12),
        );
        await page.keyboard.up("ArrowUp");
        await page.keyboard.press("0");
        assert.equal(await page.evaluate(() => zoomLevels[zoomIndex]), 100);
      }
      await page.click("#pause");
      await page.click("#restart");
      if (hasTouch) {
        const session = await page.context().newCDPSession(page);
        async function press(...selectors) {
          const touchPoints = await Promise.all(
            selectors.map(async (sel, id) => {
              let b = await page.locator(sel).boundingBox();
              return { x: b.x + b.width / 2, y: b.y + b.height / 2, id };
            }),
          );
          await session.send("Input.dispatchTouchEvent", {
            type: touchPoints.length ? "touchStart" : "touchEnd",
            touchPoints,
          });
        }
        await press("#gas");
        await page.waitForFunction(() => hypot(p.vx, p.vy) > 280);
        await press("#gas", "[data-key=ArrowLeft]", "#slide");
        await page.waitForFunction(() => combo > 0, null, { timeout: 2500 });
        await press();
        await page.waitForTimeout(120);
        assert(await page.evaluate(() => !Object.values(keys).some(Boolean)));
      } else {
        await page.keyboard.down("ArrowUp");
        await page.waitForFunction(() => hypot(p.vx, p.vy) > 50);
        await page.keyboard.up("ArrowUp");
        const report = await page.evaluate(() => {
          restartGame();
          const g = world.graph;
          const signals = [...g.nodes.values()].filter(
            (n) => n.control === "traffic_signals",
          );
          const ringEdges = g.edges.filter((e) => e.round);
          const e = g.edges.find(
            (e) => e.b.control === "traffic_signals" && e.len > 200,
          );
          traffic.length = 0;
          const q = {
            e,
            d: e.len - e.stopAt - 42,
            a: e.angle,
            ...onLane(e, e.len - e.stopAt - 42),
            speed: 125,
            paint: paints[0],
          };
          traffic.push(q);
          p.x = q.x + 1300;
          p.y = q.y + 1300;
          t = abs(e.ux) > abs(e.uy) ? 0 : 6;
          for (let i = 0; i < 180; i++) driveTraffic(1 / 120);
          const stopped = q.speed < 12 && q.d <= e.len - e.stopAt;
          t += 6;
          for (let i = 0; i < 90; i++) driveTraffic(1 / 120);
          const moved = q.e !== e || q.d > e.len - e.stopAt;
          const forward = ringEdges.every(
            (v) => v.one && !v.next.some((n) => n.b === v.a),
          );
          restartGame();
          traffic.length = 0;
          const advance = (n) => {
            for (let i = 0; i < n; i++) step(1 / 120);
          };
          p.a = Math.PI;
          p.vy = 720;
          p.health = 60;
          advance(65);
          const smoke = p.fumes.length;
          const health = p.health;
          damage(950);
          const fire = p.burn > 0;
          advance(510);
          const repaired = p.health === 100 && p.burn === 0;
          restartGame();
          return {
            stopped,
            moved,
            forward,
            smoke,
            health,
            fire,
            repaired,
            rings: g.rings.length,
            signals: signals.length,
          };
        });
        console.log(report);
        assert(
          report.stopped &&
            report.moved &&
            report.forward &&
            report.smoke > 0 &&
            report.fire &&
            report.repaired &&
            report.signals > 0,
        );
      }
      // Choose every vehicle through the same controls as the player.
      for (const id of ["rally", "gt", "semi"]) {
        await page.click("#garageBtn");
        await page.click("[data-model=" + id + "]");
        assert.equal(await page.evaluate(() => vehicle.id), id);
      }
      const physics = await page.evaluate(() => {
        restartGame();
        traffic.length = 0;
        const base = { x: 0, y: 0, a: 0, trailerAngle: 0 };
        let q = base,
          maxSideSlip = 0;
        for (let i = 0; i < 80; i++) {
          const before = behind(trailer(q), bogie),
            angle = q.trailerAngle;
          q = advanceRig(q, -1, 0.38);
          const after = behind(trailer(q), bogie),
            mid = (q.trailerAngle + angle) / 2;
          maxSideSlip = max(
            maxSideSlip,
            abs(
              (after.x - before.x) * cos(mid) + (after.y - before.y) * sin(mid),
            ),
          );
        }
        const reverse = {
          cab: q.a,
          trailer: q.trailerAngle,
          angle: abs(fold(q)),
        };
        for (let i = 0; i < 60; i++) q = advanceRig(q, -1, 0);
        const increased = abs(fold(q)) > reverse.angle;
        for (let i = 0; i < 680; i++) q = advanceRig(q, 1, 0);
        const aligned = abs(fold(q)) < 0.01;
        const straight = advanceRig(base, -12, 0);
        const stationary = advanceRig(base, 0, 0.4);
        const behindTrailer = {
          ...behind(trailer(p), tail + 44),
          a: p.a,
          speed: 0,
        };
        traffic.push(behindTrailer);
        for (let i = 0; i < 170; i++) driveRig(1 / 120, -1, 0, false);
        const stopped =
          p.drive === 0 &&
          truckContact(p.dots, behindTrailer) === 0 &&
          hypot(p.x - behindTrailer.x, p.y - behindTrailer.y) > 300;
        traffic.length = 0;
        restartGame();
        traffic.length = 0;
        for (let i = 0; i < 120; i++) driveRig(1 / 120, 1, 0, false);
        const acceleration = p.drive;
        restartGame();
        return {
          reverse,
          increased,
          aligned,
          maxSideSlip,
          straight,
          stationary,
          stopped,
          acceleration,
        };
      });
      console.log(width, physics);
      assert(
        physics.reverse.cab < 0 &&
          physics.reverse.trailer > 0 &&
          physics.increased &&
          physics.aligned,
      );
      assert(
        physics.maxSideSlip < 0.0001 &&
          physics.straight.y === 12 &&
          physics.stationary.a === 0,
      );
      assert(physics.stopped && Math.abs(physics.acceleration - 76) < 0.01);
      await page.keyboard.press("g");
      await page.click("[data-model=coupe]");
      await page.click("#pause");
      await page.click("#restart");
      await page.click("#choose");
      await page.screenshot({ path: "/tmp/plan" + width + ".png" });
      await page.click("#overview");
      assert(!(await page.isVisible("#places")));
      for (const name of ["Paris", "New York"]) {
        await page.click("#map");
        await page.getByRole("button", { name, exact: true }).click();
        await page.waitForFunction((n) => world.name === n && t > 0.2, name);
        const detail = await page.evaluate(() => ({
          name: world.name,
          street: el("street").textContent,
          traffic: traffic.length,
          one: world.graph.edges.filter((e) => e.one).length,
          signals: [...world.graph.nodes.values()].filter(
            (n) => n.control === "traffic_signals",
          ).length,
        }));
        assert(detail.traffic && detail.one && detail.signals);
        console.log(width, detail);
      }
      if (!hasTouch && process.env.LIVE) {
        await page.click("#choose");
        await page.fill("#query", "Lyon");
        await page.click("#lookup button");
        await page.locator("#results button").first().click();
        await page.waitForFunction(
          () =>
            world.name === "Lyon" &&
            (world.graph.raw || world.nextFetch > Date.now()),
          null,
          { timeout: 42000 },
        );
        assert(
          await page.evaluate(
            () =>
              world.graph.edges.length > 0 &&
              traffic.length > 0 &&
              el("street").textContent !== "Conduite libre",
          ),
        );
        console.log(
          await page.evaluate(() => [
            world.name,
            el("street").textContent,
            world.graph.edges.length,
            world.graph.raw ? "OSM" : "Fallback",
          ]),
        );
      }
      assert.deepEqual(errors, []);
      await page.close();
    }
  } finally {
    await b.close();
  }
})();
