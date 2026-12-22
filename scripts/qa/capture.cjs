/**
 * Captures the real page at set moments, stepped deterministically through ?qa=1.
 *   npm run build && npm run preview     (in another terminal)
 *   npm run qa:capture                   (portrait, desktop and phone, ~a minute)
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

/** Each moment starts from a fresh fight. Conditions run in the page. */
const SHOTS = {
  title: (s) => { s.run(90, 0); },
  pull: (s) => { s.run(30, 1); },
  charge: (s) => { s.run(1, 1); until(s, 1, () => s.sim.larva.tension > 0.93); },
  wake: (s) => { s.play((g) => g.weaver.mode === "wake"); s.run(26, 0); },
  prowl: (s) => { s.play((g) => g.scene === "fight" && g.weaver.mode === "prowl" && g.larva.state === "cling" && g.larva.tension > 0.6); },
  spit: (s) => { s.play((g) => g.weaver.mode === "spitWind"); until(s, 1, () => s.sim.weaver.t > 0.72); },
  bolt: (s) => { s.play((g) => g.weaver.mode === "spitWind"); until(s, 1, () => s.sim.bolts.length > 0); s.run(16, 1); },
  drop: (s) => { s.play((g) => g.weaver.mode === "dropWind" && g.larva.state === "cling"); until(s, 1, () => s.sim.weaver.t > 0.8); },
  dropped: (s) => { s.play((g) => g.weaver.mode === "dropped"); s.run(14, 0); },
  hit: (s) => { s.play((g) => g.legsLeft === 6 && g.larva.state === "fling" && g.larva.power > 0.8); until(s, 0, () => s.sim.freeze > 0); s.run(3, 0); },
  brood: (s) => { s.play((g) => g.weaver.act === 1 && g.brood.length >= 3 && g.larva.tension > 0.7); },
  yank: (s) => { s.play((g) => g.weaver.mode === "yankWind" && g.larva.state === "cling"); until(s, "side", () => s.sim.weaver.t > 0.62); },
  frenzy: (s) => { s.play((g) => g.weaver.act === 2 && g.weaver.mode === "prowl" && g.larva.tension > 0.7); },
  hang: (s) => { s.play((g) => g.weaver.mode === "hang" && g.weaver.t > 1.7); },
  fall: (s) => { s.play((g) => g.weaver.mode === "fall"); s.run(70, 0); },
  won: (s) => { s.play((g) => g.scene === "won"); s.run(420, 0); s.wait(5); },
  lost: (s) => { s.play((g) => g.scene === "fight"); s.sim.larva.hp = 1; until(s, 1, () => s.sim.scene === "lost"); s.wait(1.4); }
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
    await page.evaluate(`(() => { const until = ${until}; const s = window.silk; s.restart(true); (${fn})(s); s.wait(0.3); })()`);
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
  const errors = (await Promise.all(views.map((v) => capture(browser, v, VIEWS[v])))).flat();
  await browser.close();
  console.log(errors.length ? errors.join("\n") : `captured to ${out}, no page errors`);
  process.exitCode = errors.length ? 1 : 0;
})();
