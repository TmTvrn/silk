/**
 * Gauntlet capture harness.
 *
 * Drives the game through the deterministic `?qa=1` bridge (window.__silkQA) and
 * writes a numbered screenshot suite plus telemetry.json.
 *
 * Usage:
 *   npm run build && npx vite preview --port 4173 --strictPort &
 *   node scripts/qa/capture.cjs --url http://localhost:4173/ --out qa-captures/round-1
 *
 * Requires Playwright (resolved from the environment; not a project dependency).
 */
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const BASE_URL = arg("url", "http://localhost:4173/");
const OUT = path.resolve(arg("out", "qa-captures/latest"));
const SEED = Number(arg("seed", "1337"));
const PORTRAIT = { width: 720, height: 1280 };
const DESKTOP = { width: 1280, height: 800 };

fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function hudLayoutAudit(page) {
  return page.evaluate(() => {
    const frame = document.querySelector(".viewport-container") || document.body;
    const fr = frame.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const overflow = [];
    const truncated = [];
    const all = frame.querySelectorAll("*");
    for (const el of all) {
      if (el.tagName === "CANVAS") continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      const out =
        r.left < Math.max(0, fr.left) - 2 ||
        r.right > Math.min(vw, fr.right) + 2 ||
        r.top < Math.max(0, fr.top) - 2 ||
        r.bottom > Math.min(vh, fr.bottom) + 2;
      const label = (el.className && typeof el.className === "string" ? el.className.split(" ").slice(0, 3).join(".") : el.tagName) +
        (el.textContent ? ` "${el.textContent.trim().slice(0, 24)}"` : "");
      if (out && el.children.length === 0) {
        overflow.push({ el: label, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] });
      }
      if (
        el.children.length === 0 &&
        el.textContent &&
        el.textContent.trim().length > 0 &&
        (cs.overflow === "hidden" || cs.textOverflow === "ellipsis") &&
        el.scrollWidth > el.clientWidth + 1
      ) {
        truncated.push(label);
      }
    }
    return {
      frame: [Math.round(fr.left), Math.round(fr.top), Math.round(fr.right), Math.round(fr.bottom)],
      viewport: [vw, vh],
      overflowCount: overflow.length,
      overflow: overflow.slice(0, 12),
      truncatedCount: truncated.length,
      truncated: truncated.slice(0, 12),
      brokenImages: Array.from(document.images).filter((img) => img.complete && img.naturalWidth === 0).map((i) => i.src),
      iframes: document.querySelectorAll("iframe").length
    };
  });
}

async function main() {
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"]
  });
  const context = await browser.newContext({ viewport: PORTRAIT, deviceScaleFactor: 1 });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const externalRequests = new Set();
  page.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 400));
  });
  page.on("pageerror", (e) => pageErrors.push(String(e.message).slice(0, 400)));
  page.on("requestfailed", (r) => failedRequests.push(`${r.url()} :: ${r.failure() && r.failure().errorText}`));
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!["localhost", "127.0.0.1"].includes(u.hostname) && !u.protocol.startsWith("data") && !u.protocol.startsWith("blob")) {
      externalRequests.add(u.origin);
    }
  });

  const shots = [];
  const t0 = Date.now();

  const qa = (fn, ...args) => page.evaluate(([f, a]) => window.__silkQA[f](...a), [fn, args]);

  async function shot(id, name, description, extra = {}) {
    await sleep(extra.settleMs ?? 650);
    const file = `${id}_${name}.png`;
    await page.screenshot({ path: path.join(OUT, file) });
    const snapshot = await page.evaluate(() => (window.__silkQA ? window.__silkQA.snapshot() : null));
    const layout = await hudLayoutAudit(page);
    shots.push({ id, file, description, viewport: page.viewportSize(), snapshot, layout, ...extra.meta });
    console.log(`captured ${file}`);
  }

  // ── 00: Boot / title gate ──────────────────────────────────────────────
  await page.goto(`${BASE_URL}?qa=1&seed=${SEED}`, { waitUntil: "domcontentloaded" });
  const bootStart = Date.now();
  const proceed = page.getByText(/PROCEED TO SHAFT/i);
  await proceed.waitFor({ state: "visible", timeout: 90000 });
  const bootMs = Date.now() - bootStart;
  await page.waitForFunction(() => !!window.__silkQA, null, { timeout: 30000 });
  await shot("00", "boot_title_gate", "Boot complete; title/gesture gate awaiting player input.", { meta: { bootMs } });

  // Start the match through the real UI button.
  await proceed.click();
  await page.waitForFunction(() => window.__silkQA.isStarted(), null, { timeout: 15000 });
  await qa("restoreState", SEED);

  // ── 01: Opening moment ─────────────────────────────────────────────────
  await qa("stepSim", 1.4);
  await shot("01", "opening", "Match start: player hanging from the Weaver's tether; calibration prompt.");

  // ── 02: Wall stick + charged tension ───────────────────────────────────
  // Labelled fixture for 02-03 only: Weaver volleys are held so the charge/fling can be
  // demonstrated deterministically. Recorded as match.qaHoldFireFixture in telemetry.
  await qa("setHoldFire", true);
  const struggle = ["up", "down", "left", "right"];

  // Real input only. Commit to one wall per attempt, hold into it, struggle free if webbed.
  async function chargeAttempt(maxSeconds) {
    let s = await qa("snapshot");
    // Cling to the wall on the Weaver's side (reachable on a short rope); as the Weaver
    // patrols away the rope stretches and tension builds.
    let dir = (s.weaver.x || 0) > 0 ? "right" : "left";
    const res = { dir, best: 0, reached: false, escapes: 0, flips: 0 };
    const iters = Math.round(maxSeconds / 0.2);
    let airborneIters = 0;
    for (let i = 0; i < iters; i++) {
      s = await qa("snapshot");
      // A real player who can't reach one wall swings for the other one.
      airborneIters = s.player.state === "WALL_STICKING" ? 0 : airborneIters + 1;
      if (airborneIters >= 15) {
        dir = dir === "left" ? "right" : "left";
        res.flips++;
        airborneIters = 0;
      }
      if (s.player.isWebTrapped) {
        await qa("setKeys", { [struggle[res.escapes % 4]]: true });
        await qa("stepSim", 0.1);
        await qa("setKeys", {});
        await qa("stepSim", 0.1);
        res.escapes++;
        continue;
      }
      await qa("setKeys", { [dir]: true });
      await qa("stepSim", 0.2);
      s = await qa("snapshot");
      if (s.player.state === "WALL_STICKING") res.best = Math.max(res.best, s.player.tension || 0);
      if (s.player.state === "WALL_STICKING" && !s.player.isWebTrapped && s.player.tension >= 0.82) {
        res.reached = true;
        break;
      }
    }
    return res;
  }

  const charge = await chargeAttempt(9);
  {
    const s2 = await qa("snapshot");
    const t = s2.player.tension || 0;
    const stage = t >= 0.8 ? "stage 3 (overload)" : t >= 0.427 ? "stage 2 (taut)" : "stage 1 (slack)";
    await shot("02", "wall_charge", `Player clinging to the wall charging the tether; live tension ${t.toFixed(2)} = ${stage}.`, { meta: { charge } });
  }

  // ── 03: Fling impact peak ──────────────────────────────────────────────
  // Fixture: stored tension primed to 0.95 (stage 3) right before the real release,
  // so the launch → flight → collision → damage pipeline runs at full overload.
  let fling = null;
  const attempts = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    let s = await qa("snapshot");
    // If hazards wore the player down while charging, restart this act from a clean,
    // re-seeded state rather than letting a death cascade into the impact frame.
    if (s.match.state !== "PLAYING" || (s.player.hp ?? 0) <= 1) {
      await qa("restoreState", SEED + 20 + attempt);
      await qa("setHoldFire", true);
      await qa("stepSim", 1.0);
      attempts.push("restored");
      s = await qa("snapshot");
    }
    if (s.player.state !== "WALL_STICKING") attempts.push(await chargeAttempt(6));
    // Only prime if the real charge fell short of stage 3 (disclosed in telemetry).
    const pre = await qa("snapshot");
    if ((pre.player.tension || 0) < 0.8) await qa("primeTension", 0.95);
    await qa("setKeys", {});
    fling = await qa("stepUntil", "WEAVER_DAMAGED", 1.6, 2 / 60);
    attempts.push(fling.fired);
    if (fling.fired) break;
  }
  await shot("03", "fling_impact", "Stage-3 fling impact against the Weaver (2 frames after the damage event). Fixture (only if the real charge fell short): tension primed to 0.95 at release; see match.qaPrimedTensionFixture.", { meta: { flingHit: fling, attempts } });

  // ── 04: Mid-fight hazards + projectile telegraphs ──────────────────────
  // Each act starts from a clean, re-seeded state so earlier outcomes can't cascade.
  await qa("restoreState", SEED + 3);
  await qa("setAltitude", 420);
  await qa("setKeys", { right: true });
  await qa("stepSim", 1.6);
  await qa("setKeys", {});
  await qa("stepSim", 1.2);
  const shotEvent = await qa("stepUntil", "WEAVER_SHOOT", 4.0, 0.22);
  await shot("04", "midfight_hazards", "Mid-fight at altitude 420: Weaver web volley in flight, wall hazards scrolling.", { meta: { weaverShoot: shotEvent } });

  // ── 05: Berserk phase escalation ───────────────────────────────────────
  {
    await qa("restoreState", SEED + 4);
    await qa("setAltitude", 650);
    await qa("stepSim", 1.0);
    const s = await qa("snapshot");
    const target = Math.floor(s.weaver.maxHp * 0.3);
    const dmg = Math.max(1, s.weaver.hp - target);
    await qa("damageWeaver", dmg, "QA_PHASE");
    await qa("stepSim", 0.9);
    await qa("setKeys", { left: true });
    await qa("stepSim", 1.0);
    await qa("setKeys", {});
    const ev = await qa("stepUntil", "WEAVER_SHOOT", 6.0, 0.22);
    await shot("05", "berserk_escalation", "Weaver below 50% HP: berserk escalation phase under pressure.", { meta: { berserkShoot: ev } });
  }

  // ── 06: Climax: Weaver death shatter peak ──────────────────────────────
  {
    const s = await qa("snapshot");
    await qa("damageWeaver", s.weaver.hp, "QA_FINISHER");
    const died = await qa("stepUntil", "WEAVER_DIED", 1.0, 0.3);
    await shot("06", "climax_weaver_shatter", "Killing blow: Weaver death cinematic at shatter peak (slow-motion).", { meta: { weaverDied: died } });
  }

  // ── 07: Victory end screen ─────────────────────────────────────────────
  {
    const win = await qa("stepUntil", "GAME_WIN", 4.0, 1 / 60);
    await shot("07", "victory_screen", "Victory overlay after the death cinematic.", { settleMs: 3200, meta: { gameWin: win } });
  }

  // ── 08: Defeat end screen ──────────────────────────────────────────────
  {
    await qa("restoreState", SEED + 1);
    await qa("stepSim", 0.8);
    await qa("damagePlayer", 99, "QA_LETHAL");
    await qa("stepSim", 0.25);
    await shot("08", "player_death_moment", "Lethal hit: player death cinematic moment (0.25s sim after the hit).");
    const over = await qa("stepUntil", "GAME_OVER", 4.0, 1 / 60);
    await shot("09", "defeat_screen", "Defeat overlay.", { settleMs: 3200, meta: { gameOver: over } });
  }

  // ── 10: Desktop landscape responsiveness ───────────────────────────────
  {
    await qa("restoreState", SEED + 2);
    await page.setViewportSize(DESKTOP);
    await sleep(400);
    await qa("setKeys", { right: true });
    await qa("stepSim", 1.3);
    await qa("setKeys", {});
    await qa("stepSim", 0.6);
    await shot("10", "desktop_landscape_gameplay", "Same build at 1280x800 desktop viewport: cabinet framing + HUD layout.");
  }

  const telemetry = {
    generatedAt: new Date().toISOString(),
    url: BASE_URL,
    seed: SEED,
    wallClockMs: Date.now() - t0,
    bootMs,
    browser: {
      consoleErrors,
      pageErrors,
      failedRequests,
      externalOrigins: Array.from(externalRequests)
    },
    totals: {
      consoleErrors: consoleErrors.length,
      pageErrors: pageErrors.length,
      failedRequests: failedRequests.length,
      hudOverflowShots: shots.filter((s) => s.layout.overflowCount > 0).map((s) => s.id),
      brokenImages: shots.reduce((n, s) => n + s.layout.brokenImages.length, 0)
    },
    shots
  };
  fs.writeFileSync(path.join(OUT, "telemetry.json"), JSON.stringify(telemetry, null, 2));
  console.log(`telemetry: ${consoleErrors.length} console errors, ${pageErrors.length} page errors, ${failedRequests.length} failed requests`);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
