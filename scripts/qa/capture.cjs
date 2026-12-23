/**
 * Captures the real page at set moments, stepped deterministically through ?qa=1.
 *   npm run build && npm run preview     (in another terminal)
 *   npm run qa:capture                   (portrait and desktop; a few minutes for everything)
 * Options: --url, --out, --only <shot,shot>, --views <desktop,portrait,phone>, --scale <n>
 */
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const url = opt("url", "http://localhost:4173/");
const out = opt("out", "qa-captures/latest");
const only = opt("only", "").split(",").filter(Boolean);
const scale = Number(opt("scale", "1"));
const VIEWS = {
  desktop: { width: 1280, height: 800 },
  portrait: { width: 720, height: 1280 },
  phone: { width: 390, height: 844, touch: true },
  landscape: { width: 844, height: 390, touch: true }
};
const views = opt("views", "desktop,portrait").split(",");

/** Each moment starts from a fresh game. Conditions run in the page. */
const SHOTS = {
  title: (s) => { s.run(90, 0); },
  charge: (s) => { s.run(1, 1); until(s, 1, () => s.sim.larva.tension > 0.93); },
  wake: (s) => { s.play((g) => g.weaver.mode === "wake"); s.run(26, 0); },
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((f) => [`landing${f}`, `(s) => { s.go(${f}); s.run(330, 0); }`])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((f) => [`climb${f}`, `(s) => { find(s, ${f}, "climb", (g) => g.spars.some((n) => n.y > -2 && n.y < 8) && g.larva.state === "cling" && g.larva.tension > 0.7); }`])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7].map((f) => [`duel${f}`, `(s) => { find(s, ${f}, "duel", (g) => g.weaver.mode === "prowl" && g.larva.state === "cling" && g.larva.tension > 0.6); }`])),
  soar: (s) => { find(s, 2, "climb", (g) => g.larva.state === "soar" && g.larva.t > 0.25 && g.larva.power > 0.8); },
  free: (s) => { find(s, 1, "climb", (g) => g.freed.length > 0 && g.larva.state === "air"); s.run(20, 0); },
  slide: (s) => { find(s, 6, "climb", (g) => g.spars.some((n) => n.kind === "slide" && Math.abs(n.y) < 5)); },
  moult: (s) => { s.go(2); s.run(150, 0); },
  spit: (s) => { find(s, 0, "duel", (g) => g.weaver.mode === "spitWind"); until(s, 1, () => s.sim.weaver.t > 0.72); },
  fan: (s) => { find(s, 4, "duel", (g) => g.weaver.mode === "spitWind"); until(s, 1, () => s.sim.bolts.length > 0); s.run(16, 1); },
  drop: (s) => { find(s, 1, "duel", (g) => g.weaver.mode === "dropWind" && g.larva.state === "cling"); until(s, 1, () => s.sim.weaver.t > 0.7); },
  dropped: (s) => { find(s, 1, "duel", (g) => g.weaver.mode === "dropped"); s.run(14, 0); },
  yank: (s) => { find(s, 2, "duel", (g) => g.weaver.mode === "yankWind" && g.larva.state === "cling"); until(s, "side", () => s.sim.weaver.t > 0.62); },
  hit: (s) => { find(s, 1, "duel", (g) => g.larva.state === "fling" && g.larva.power > 0.8); until(s, 0, () => s.sim.freeze > 0); s.run(3, 0); },
  bite: (s) => { find(s, 3, "duel", (g) => g.larva.state === "bite" && g.weaver.t > 0.6); },
  weave: (s) => { find(s, 6, "duel", (g) => g.weaver.mode === "weaveWind" && g.weaver.t > 0.6); },
  web: (s) => { find(s, 6, "duel", (g) => g.spars.some((n) => n.y < 1 && n.y > -5)); },
  thorn: (s) => { find(s, 3, "duel", (g) => g.weaver.mode === "prowl" && g.larva.state === "cling" && g.larva.tension > 0.5 && g.thorns.some((n) => n.side === g.larva.side && n.y < g.larva.y + 7)); s.sim.weaver.dur = 99; until(s, "side", () => s.sim.thorns.some((n) => n.y < s.sim.larva.y + 3.2)); },
  lantern: (s) => { find(s, 2, "climb", (g) => g.larva.on > 0 && g.larva.tension > 0.6); },
  wrapped: (s) => { find(s, 2, "duel", (g) => g.weaver.mode === "prowl" && g.larva.state === "air" && g.larva.t > 0.4); const l = s.sim.larva; s.sim.bolts.push({ id: 9999, x: l.x - 0.5, y: l.y, vx: 5, vy: 0, t: 0 }); until(s, 0, () => s.sim.weaver.mode === "reel" && s.sim.weaver.t > 0.7); },
  glued: (s) => { find(s, 4, "duel", (g) => g.weaver.mode === "prowl" && g.larva.state === "cling" && g.larva.t > 0.2 && g.weaver.t < 0.2); s.sim.weaver.dur = 99; const l = s.sim.larva; s.sim.patches.push({ id: 9998, x: l.side * 10, y: l.y, side: l.side, t: 1 }); until(s, "side", () => l.extra > 0.3); },
  hang: (s) => { last(s); s.play((g) => g.weaver.mode === "hang" && g.weaver.t > 1.7); },
  fall: (s) => { last(s); s.play((g) => g.weaver.mode === "fall"); s.run(70, 0); },
  won: (s) => { last(s); s.play((g) => g.scene === "won"); s.run(420, 0); s.wait(5); },
  kept: (s) => { last(s); s.play((g) => g.weaver.mode === "hang"); until(s, 1, () => s.sim.scene === "won"); s.run(420, 1); s.wait(5); },
  lost: (s) => { s.go(1, "duel"); s.sim.larva.hp = 1; until(s, 1, () => s.sim.scene === "lost"); s.wait(1.4); }
};
/** The last leg, about to go. */
const last = (s) => {
  s.go(7, "duel");
  s.sim.weaver.legs[s.sim.leg] = 1;
  s.sim.freed = Array.from({ length: 24 }, (_, i) => i);
};
/** Watches a floor until it contains the moment. */
const find = (s, floor, phase, cond) => {
  for (let k = 0; k < 10; k++) {
    s.go(floor, phase);
    if (s.play((g) => g.scene !== "fight" || g.floor !== floor || cond(g), 9000) && cond(s.sim)) return;
  }
};
const until = (s, dir, cond) => {
  for (let i = 0; i < 4000 && !cond(); i++) s.run(1, dir === "side" ? s.sim.larva.side : dir);
};

async function capture(browser, name, view) {
  const { touch, ...viewport } = view;
  const page = await browser.newPage({ viewport, hasTouch: !!touch, deviceScaleFactor: scale });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${url}?qa=1&seed=7`);
  await page.waitForFunction(() => window.silk, null, { timeout: 60000 });
  await page.addStyleTag({ content: "*{animation:none!important;transition:none!important}" });
  for (const [shot, fn] of Object.entries(SHOTS)) {
    if (only.length && !only.includes(shot)) continue;
    await page.evaluate(`(() => { const until = ${until}; const find = ${find}; const last = ${last}; const s = window.silk; s.restart(true); (${fn})(s); s.wait(0.3); })()`);
    // The canvas is only guaranteed intact in the frame that drew it, so grab both layers together.
    await page.evaluate(() => {
      window.silk.draw();
      const c = document.querySelector("canvas");
      let i = document.getElementById("qa-frame");
      if (!i) {
        i = Object.assign(document.createElement("img"), { id: "qa-frame" });
        i.style.cssText = "position:fixed;inset:0;width:100%;height:100%";
        c.after(i);
      }
      i.src = c.toDataURL("image/png");
      return i.decode();
    });
    await page.screenshot({ path: path.join(out, `${name}-${shot}.png`) });
  }
  await page.close();
  return errors.map((e) => `${name}: ${e}`);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
  });
  const errors = [];
  for (const v of views) errors.push(...(await capture(browser, v, VIEWS[v])));
  await browser.close();
  console.log(errors.length ? errors.join("\n") : `captured to ${out}, no page errors`);
  process.exitCode = errors.length ? 1 : 0;
})();
