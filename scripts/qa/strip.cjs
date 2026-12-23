/**
 * A strip of consecutive moments from the real page, for judging motion.
 *   node scripts/qa/strip.cjs --floor 3 --phase climb --out strip.png
 * Options: --floor 0..7  --phase rest|climb|duel  --skip <steps before the first frame>
 *   --every <120 Hz steps between frames, 24>  --frames <16>  --until "<condition on g, the sim>"
 *   --keys "<expression of g giving -1, 0 or 1>" (instead of the bot)  --size 420x560  --seed 3  --port 4173  --eval "<code run once on s, the api>"
 */
const fs = require("node:fs");
const { chromium } = require("playwright");

const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const [width, height] = opt("size", "420x560").split("x").map(Number);

(async () => {
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"]
  });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`http://localhost:${opt("port", "4173")}/?qa=1&seed=${opt("seed", "3")}`);
  await page.waitForFunction(() => window.silk, null, { timeout: 60000 });
  const [url, ...state] = await page.evaluate(
    ({ floor, phase, skip, every, frames, until, keys, code }) => {
      const s = window.silk;
      const c = document.querySelector("canvas");
      const pilot = keys ? new Function("g", `return ${keys}`) : null;
      const go = (n) => {
        if (pilot) for (let i = 0; i < n; i++) s.run(1, pilot(s.sim));
        else {
          let k = 0;
          s.play(() => k++ >= n, n + 2);
        }
      };
      if (floor >= 0) s.go(floor, phase);
      if (code) new Function("s", code)(s);
      if (until) {
        const f = new Function("g", `return ${until}`);
        for (let i = 0; i < 12000 && !f(s.sim); i++) go(1);
      }
      go(skip);
      const cols = Math.min(8, frames);
      const W = Math.floor(1960 / cols);
      const H = Math.floor((W * c.height) / c.width);
      const sheet = document.createElement("canvas");
      sheet.width = cols * W;
      sheet.height = Math.ceil(frames / cols) * H;
      const x = sheet.getContext("2d");
      for (let i = 0; i < frames; i++) {
        s.wait(every / 120);
        s.draw();
        x.drawImage(c, 0, 0, c.width, c.height, (i % cols) * W, Math.floor(i / cols) * H, W - 2, H - 2);
        go(every);
      }
      return [sheet.toDataURL("image/png"), s.sim.phase, s.sim.weaver.mode, `hp ${s.sim.larva.hp}`];
    },
    {
      floor: Number(opt("floor", "1")), phase: opt("phase", "duel"), skip: Number(opt("skip", "0")), every: Number(opt("every", "24")),
      frames: Number(opt("frames", "16")), until: opt("until", ""), keys: opt("keys", ""), code: opt("eval", "")
    }
  );
  fs.writeFileSync(opt("out", "strip.png"), Buffer.from(url.split(",")[1], "base64"));
  console.log(state.join("  "), errors.length ? `\n${errors.join("\n")}` : "no page errors");
  await browser.close();
  if (errors.length) process.exitCode = 1;
})();
