/**
 * A strip of consecutive moments from the real page, for judging motion.
 *   node scripts/qa/strip.js --floor 3 --phase climb --out strip.png
 * Options: --floor 0..8  --phase rest|climb|duel  --skip <steps before the first frame>
 *   --every <120 Hz steps between frames, 24>  --frames <16>  --until "<condition on g, the sim>"
 *   --look her|you|"<expression of g giving {x, y}>" (follows it)  --zoom <3>  --scale <pixels per point, 1>  --gray yes (values only)
 *   --keys "<expression of g giving -1, 0 or 1>" (instead of the bot)  --size 420x560  --seed 3  --port 4173  --eval "<code run once on s, the api>"
 */
import fs from "node:fs";
import { launch, openGame, opt } from "./browser.js";

const [width, height] = opt("size", "420x560").split("x").map(Number);
const browser = await launch();
const { page, errors } = await openGame(browser, `http://localhost:${opt("port", "4173")}/`, opt("seed", "3"), { viewport: { width, height }, deviceScaleFactor: Number(opt("scale", "1")) });
const [url, ...state] = await page.evaluate(
  ({ floor, phase, skip, every, frames, until, keys, code, look, zoom, gray }) => {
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
    if (gray) x.filter = "grayscale(1)";
    const aim = look ? new Function("g", `return ${{ her: "g.weaver", you: "g.larva" }[look] ?? look}`) : null;
    const [w, h] = aim ? [c.width / zoom, c.height / zoom] : [c.width, c.height];
    for (let i = 0; i < frames; i++) {
      s.wait(every / 120);
      s.draw();
      const at = aim ? s.where(aim(s.sim).x, aim(s.sim).y) : { x: 0, y: 0 };
      const [left, top] = aim ? [at.x * c.width - w / 2, at.y * c.height - h / 2] : [0, 0];
      x.drawImage(c, left, top, w, h, (i % cols) * W, Math.floor(i / cols) * H, W - 2, H - 2);
      go(every);
    }
    return [sheet.toDataURL("image/png"), s.sim.phase, s.sim.weaver.mode, `hp ${s.sim.larva.hp}`];
  },
  {
    floor: Number(opt("floor", "1")), phase: opt("phase", "duel"), skip: Number(opt("skip", "0")), every: Number(opt("every", "24")),
    frames: Number(opt("frames", "16")), until: opt("until", ""), keys: opt("keys", ""), code: opt("eval", ""),
    look: opt("look", ""), zoom: Number(opt("zoom", "3")), gray: opt("gray", "") !== ""
  }
);
fs.writeFileSync(opt("out", "strip.png"), Buffer.from(url.split(",")[1], "base64"));
console.log(state.join("  "), errors.length ? `\n${errors.join("\n")}` : "no page errors");
await browser.close();
if (errors.length) process.exitCode = 1;
