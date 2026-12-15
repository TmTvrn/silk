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

  // ── Shared helpers ─────────────────────────────────────────────────────
  const struggle = ["up", "down", "left", "right"];

  // Real input only, played like a careful human: commit to one wall, hold into it,
  // struggle free if webbed, avoid walls with a hazard crawling nearby, and let go
  // (drop off) when a hazard on our wall closes in.
  const WALL_X = 10.5;
  const hazardNear = (s, side, range) =>
    (s.entities.hazards || []).some(
      (h) => h.x !== null && h.y !== null && Math.sign(h.x) === side && Math.abs(h.x) > WALL_X && Math.abs(h.y - (s.player.y || 0)) < range
    );
  async function chargeAttempt(maxSeconds) {
    let s = await qa("snapshot");
    // Cling to the wall on the Weaver's side (reachable on a short rope); as the Weaver
    // patrols away the rope stretches and tension builds. Skip a wall with a hazard nearby.
    let dir = (s.weaver.x || 0) > 0 ? "right" : "left";
    if (hazardNear(s, dir === "right" ? 1 : -1, 7) && !hazardNear(s, dir === "right" ? -1 : 1, 7)) {
      dir = dir === "right" ? "left" : "right";
    }
    const res = { dir, best: 0, reached: false, escapes: 0, flips: 0, bails: 0 };
    const iters = Math.round(maxSeconds / 0.2);
    let airborneIters = 0;
    for (let i = 0; i < iters; i++) {
      s = await qa("snapshot");
      if (s.match.state !== "PLAYING" || s.match.cinematic !== "NONE") break;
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
      if (s.player.state === "WALL_STICKING" && hazardNear(s, Math.sign(s.player.x || 0), 4.5)) {
        // Hazard closing in on our wall: let go and swing for the other side.
        await qa("setKeys", {});
        await qa("stepSim", 0.3);
        dir = (s.player.x || 0) > 0 ? "left" : "right";
        res.bails++;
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

  // One real attack cycle: charge on a wall, release, wait for the hit. The only
  // per-cycle fixture: tension primed if the real charge fell short of stage 3.
  // Every use is logged per cycle in telemetry (meta.fight).
  const fight = [];
  // Cursors into the match-wide logs so every damage event / launch lands in exactly one
  // cycle (including hits that land late, between cycles).
  let damageCursor = 0;
  let launchCursor = 0;
  async function flingCycle(label) {
    const charge = await chargeAttempt(7);
    // Skilled timing: keep holding the charge and release while the Weaver is planted
    // (winding up an attack or momentarily still), the window its telegraphs advertise.
    const holdKey = charge.dir;
    let waited = 0;
    for (; waited < 20; waited++) {
      const w = await qa("snapshot");
      if (w.player.state !== "WALL_STICKING" || w.player.isWebTrapped) break;
      if (w.weaver.telegraphKind !== "NONE" || Math.abs(w.weaver.vx || 0) < 1.5) break;
      if ((w.player.tension || 0) >= 0.97) break; // don't hold overload into a tether strike
      await qa("setKeys", { [holdKey]: true });
      await qa("stepSim", 0.15);
    }
    const pre = await qa("snapshot");
    const onWall = pre.player.state === "WALL_STICKING" && !pre.player.isWebTrapped;
    const tensionBeforeRelease = pre.player.tension || 0;
    let primed = false;
    if (onWall && tensionBeforeRelease < 0.8) {
      await qa("primeTension", 0.95);
      primed = true;
    }
    await qa("setKeys", {});
    await qa("stepUntil", "WEAVER_DAMAGED", 1.8, 2 / 60);
    const post = await qa("snapshot");
    const newDamage = (post.weaverDamageLog || []).slice(damageCursor);
    const launches = (post.launchLog || []).slice(launchCursor);
    damageCursor = (post.weaverDamageLog || []).length;
    launchCursor = (post.launchLog || []).length;
    const flingHits = newDamage.filter((d) => d.source === "PLAYER_FLING");
    const entry = {
      label,
      released: onWall,
      stage3: onWall ? (primed ? "primed-fixture" : tensionBeforeRelease >= 0.8 ? "real" : "none") : "not-on-wall",
      tensionBeforeRelease: +tensionBeforeRelease.toFixed(3),
      tensionAtRelease: onWall ? (primed ? 0.95 : +tensionBeforeRelease.toFixed(3)) : null,
      waitedForOpening: +(waited * 0.15).toFixed(2),
      weaverAtRelease: { state: pre.weaver.state, vx: pre.weaver.vx, telegraph: pre.weaver.telegraphKind },
      hit: flingHits.length > 0,
      launchesThisCycle: launches,
      weaverDamageThisCycle: newDamage,
      weaverHpBefore: pre.weaver.hp,
      weaverHpAfter: post.weaver.hp,
      playerHpAfter: post.player.hp
    };
    fight.push(entry);
    return entry;
  }
  const alive = async () => {
    const s = await qa("snapshot");
    return s.match.state === "PLAYING" && (s.player.hp ?? 0) > 0;
  };

  // ── 02: Wall stick + charged tension ───────────────────────────────────
  // Fixture for the continuous fight (02-07): the scripted player can't dodge, so its HP
  // is floored at 2 (damage still lands and pips drop; it just can't die). Hazards,
  // volleys and all Weaver damage remain real. Reported as match.qaPlayerHpFloorFixture;
  // the defeat path (08-10) runs without it.
  await qa("setPlayerHpFloor", 2);
  const charge = await chargeAttempt(9);
  {
    const s2 = await qa("snapshot");
    const t = s2.player.tension || 0;
    const stage = t >= 0.8 ? "stage 3 (overload)" : t >= 0.427 ? "stage 2 (taut)" : "stage 1 (slack)";
    await shot("02", "wall_charge", `Player clinging to the wall charging the tether; live tension ${t.toFixed(2)} = ${stage}.`, { meta: { charge } });
  }

  // ── 03: First fling impact ─────────────────────────────────────────────
  {
    const pre = await qa("snapshot");
    const real = pre.player.state === "WALL_STICKING" && (pre.player.tension || 0) >= 0.8;
    if (!real) await qa("primeTension", 0.95);
    await qa("setKeys", {});
    let hit = await qa("stepUntil", "WEAVER_DAMAGED", 1.8, 2 / 60);
    const post = await qa("snapshot");
    damageCursor = (post.weaverDamageLog || []).length;
    launchCursor = (post.launchLog || []).length;
    fight.push({
      label: "first",
      launchesThisCycle: post.launchLog || [],
      released: pre.player.state === "WALL_STICKING",
      stage3: real ? "real" : "primed-fixture",
      tensionBeforeRelease: +(pre.player.tension || 0).toFixed(3),
      tensionAtRelease: real ? +(pre.player.tension || 0).toFixed(3) : 0.95,
      hit: (post.weaverDamageLog || []).some((d) => d.source === "PLAYER_FLING"),
      weaverDamageThisCycle: post.weaverDamageLog || [],
      weaverHpBefore: pre.weaver.hp,
      weaverHpAfter: post.weaver.hp,
      playerHpAfter: post.player.hp
    });
    for (let i = 0; i < 3 && !hit.fired; i++) {
      const c = await flingCycle("first-retry");
      if (c.hit) hit = { fired: true };
    }
    await shot("03", "fling_impact", "First stage-3 fling impact against the Weaver, same match (2 frames after the damage event).", { meta: { fight: [...fight] } });
  }

  // ── 04: Strike wind-up (same continuous match) ─────────────────────────
  // After being hit the Weaver winds up a STRIKE; capture it mid-wind-up.
  async function stepUntilTelegraph(kind, minProgress, maxSeconds) {
    for (let t = 0; t < maxSeconds; t += 0.05) {
      const s = await qa("snapshot");
      if (s.weaver.telegraphKind === kind && (s.weaver.telegraphProgress || 0) >= minProgress) return s;
      await qa("stepSim", 0.05);
    }
    return null;
  }
  {
    const strike = await stepUntilTelegraph("STRIKE", 0.6, 4.0);
    const s = strike || (await qa("snapshot"));
    const desc = strike
      ? `Same match, right after the first hit: Weaver STRIKE wind-up at ${(s.weaver.telegraphProgress * 100).toFixed(0)}% (telegraphKind=STRIKE).`
      : `Same match after the first hit: no STRIKE wind-up occurred within 4s; Weaver state ${s.weaver.state}, telegraph ${s.weaver.telegraphKind}.`;
    await shot("04", "strike_windup", desc, { meta: { strikeFound: !!strike } });
  }

  // ── 05: Berserk reached through real flings ────────────────────────────
  let fellBack = false;
  {
    for (let i = 0; i < 20; i++) {
      const s = await qa("snapshot");
      if (s.weaver.hp < s.weaver.maxHp * 0.5) break;
      if (!(await alive())) break;
      await flingCycle("to-berserk");
      await qa("stepSim", 0.5);
    }
    let s = await qa("snapshot");
    if (!(await alive())) {
      // Disclosed fallback: the harness player died before reaching berserk.
      fellBack = true;
      await qa("restoreState", SEED + 7);
      await qa("damageWeaver", 105, "QA_FALLBACK_TO_BERSERK");
      await qa("stepSim", 1.0);
      s = await qa("snapshot");
    }
    await qa("stepSim", 0.6);
    let vol = null;
    for (let tries = 0; tries < 4 && !vol; tries++) {
      const cand = await stepUntilTelegraph("VOLLEY", 0.7, 6.0);
      if (cand && cand.weaver.state === "PATROLLING") vol = cand;
      else if (cand) await qa("stepSim", 0.6);
    }
    const s5 = vol || (await qa("snapshot"));
    const hits = fight.filter((f) => f.hit).length;
    const what = vol
      ? `berserk patrol fan-volley wind-up at ${(s5.weaver.telegraphProgress * 100).toFixed(0)}% (state ${s5.weaver.state}, telegraphKind VOLLEY)`
      : `no volley wind-up within 8s (Weaver ${s5.weaver.state})`;
    await shot("05", "berserk_escalation", `Weaver at ${s5.weaver.hp}/${s5.weaver.maxHp} HP (berserk below 50%) after ${hits} landed fling hits in this match${fellBack ? " (FALLBACK: harness player died; HP injected)" : ""}: ${what}.`, { meta: { berserkVolleyFound: !!vol, fellBack, fight: [...fight] } });
  }

  // ── 06: Killing blow → death shatter ───────────────────────────────────
  {
    let died = false;
    for (let i = 0; i < 20; i++) {
      const s = await qa("snapshot");
      if (s.weaver.hp <= 0) {
        died = true;
        break;
      }
      if (!(await alive())) break;
      await flingCycle("to-kill");
      const after = await qa("snapshot");
      if (after.weaver.hp <= 0) {
        died = true;
        break;
      }
      await qa("stepSim", 0.5);
    }
    let finisher = false;
    if (!died) {
      finisher = true;
      if (!(await alive())) {
        await qa("restoreState", SEED + 8);
        await qa("damageWeaver", 165, "QA_FALLBACK");
        await qa("stepSim", 0.5);
      }
      const s = await qa("snapshot");
      await qa("damageWeaver", s.weaver.hp, "QA_FINISHER_FALLBACK");
    }
    // Shoot exactly 0.3s of sim after the death, however the killing blow landed.
    let snap6 = await qa("snapshot");
    const dlog = snap6.weaverDamageLog || [];
    const killing = dlog.filter((d) => d.hpAfter === 0)[0] || dlog[dlog.length - 1];
    const sinceDeath = killing && killing.t !== null ? snap6.simSeconds - killing.t : 0;
    if (sinceDeath < 0.3) await qa("stepSim", Math.max(1 / 60, 0.3 - sinceDeath));
    snap6 = await qa("snapshot");
    const killedByFling = !!(killing && killing.source === "PLAYER_FLING");
    const how = finisher
      ? "FALLBACK: killing blow injected by QA"
      : killedByFling
        ? "killing blow was a real stage-3 fling"
        : `killing blow was real in-match damage from ${killing ? killing.source : "unknown"} (see weaverDamageLog)`;
    const tDeath = killing && killing.t !== null ? (snap6.simSeconds - killing.t).toFixed(2) : "?";
    await shot("06", "climax_weaver_shatter", `Weaver death shatter ${tDeath}s of sim after the killing blow (${how}).`, { meta: { finisher, killedByFling, killingBlow: killing || null, fight: [...fight] } });
  }

  // ── 07: Victory end screen ─────────────────────────────────────────────
  {
    const win = await qa("stepUntil", "GAME_WIN", 4.0, 1 / 60);
    await shot("07", "victory_screen", "Victory overlay after the death cinematic.", { settleMs: 3200, meta: { gameWin: win } });
  }

  // ── 08-10: Defeat path (second match) ──────────────────────────────────
  {
    await qa("restoreState", SEED + 1);
    await qa("stepSim", 0.8);
    await qa("damagePlayer", 4, "QA_CHIP");
    await qa("stepSim", 0.7);
    await shot("08", "low_hp_danger", "New match: player knocked to 1 HP (QA chip damage): low-HP danger state.");
    await qa("stepSim", 1.6); // let invulnerability frames expire
    await qa("damagePlayer", 5, "QA_LETHAL");
    await qa("stepSim", 0.25);
    await shot("09", "player_death_moment", "Lethal hit: player death cinematic moment (0.25s sim after the hit).");
    const over = await qa("stepUntil", "GAME_OVER", 4.0, 1 / 60);
    await shot("10", "defeat_screen", "Defeat overlay.", { settleMs: 3200, meta: { gameOver: over } });
  }

  // ── 11: Desktop landscape responsiveness ───────────────────────────────
  {
    await qa("restoreState", SEED + 2);
    await page.setViewportSize(DESKTOP);
    await sleep(500);
    await qa("setKeys", { right: true });
    await qa("stepSim", 1.3);
    await qa("setKeys", {});
    await qa("stepSim", 0.6);
    await shot("11", "desktop_landscape_gameplay", "Same build at 1280x800 desktop viewport: cabinet framing + HUD layout.");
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
    fight,
    // Every Weaver damage event of the continuous fight (from shot 06's snapshot), so hits
    // that land after a cycle's observation window are still accounted for.
    weaverDamageLog: ((shots.find((x) => x.id === "06") || {}).snapshot || {}).weaverDamageLog || [],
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
