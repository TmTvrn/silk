/**
 * Takes the photographs in the guest book: each guest as they are in the game, alone, in public/ui/guests/.
 *   node scripts/qa/portraits.js [--only snail,gate] [--port 4173]
 */
import fs from "node:fs";
import { launch, openGame, opt } from "./browser.js";

/** Floor, what they are doing, how much of the world is in the frame, and where its middle is from theirs. */
const SITTERS = {
  gate: [0, { x0: -10, x1: 10, open: 0, hang: 0, x: -4 }, 5.4, 0, 0],
  silverfish: [1, { on: false, run: 0, bites: 0 }, 3.6, 0, 0],
  sheet: [1, { x0: -10, x1: 10, cut: 0, x: -4 }, 7, 0, -1.6],
  shears: [1, { home: -5, blades: 0 }, 5, 0, 0],
  bellhop: [2, { mood: "waits", clock: 0, speed: 0 }, 3.4, 0, 0],
  kettle: [2, { mood: "cold", clock: 0 }, 5, 0, 0],
  chandelier: [3, { x0: -10, x1: 10, beat: 0, x: 0 }, 17, 0, 1],
  maitre: [3, { mood: "still", clock: 0, watches: 0, x: -9.4 }, 3, 0.4, 1.5],
  snail: [4, { push: 0, x: -6 }, 8, 0, 0.6],
  draught: [6, { x: -9.4 }, 6.4, 1.2, 0],
  lodger: [2, { awake: true, jump: 0, bite: 0, x: -9.4 }, 4, 0.8, 0.4],
  grabber: [5, { home: -5, on: false, clock: 0 }, 3.4, 0, 0],
  sleeper: [6, { awake: false, clock: 0 }, 4, 0, 0],
  cradles: [6, { x0: -10, x1: 10, aside: 0, at: 0, x: -4 }, 5.4, 0, -0.4],
  longGuest: [7, { x0: -10, x1: 4, awake: true, clock: 1.94, x: 0, y: 5, side: -1 }, 5, 3.2, 0.4],
  cloth: [7, { x0: -10, x1: 3, started: true, woven: 0.65, cut: 0, x: -4 }, 7, 4, 0],
  riser: [8, { outside: 0 }, 5, 0, 0.6],
  letter: [8, { light: "lit", x: 9.6, side: 1 }, 7, 0.4, 0],
  sky: [8, { x: 9.6, side: 1 }, 9, -1.2, 0]
};
const only = opt("only", "").split(",").filter(Boolean);
const browser = await launch();
fs.mkdirSync("public/ui/guests", { recursive: true });
for (const [kind, [floor, as, wide, dx, dy]] of Object.entries(SITTERS)) {
  if (only.length && !only.includes(kind)) continue;
  // A fresh page for each: nobody is left over from the last.
  const { page, errors } = await openGame(browser, `http://localhost:${opt("port", "4173")}/`, 3, { viewport: { width: 760, height: 900 }, deviceScaleFactor: 1.5 });
  const url = await page.evaluate(({ kind, floor, as, wide, dx, dy }) => {
    const s = window.silk;
    s.go(floor, "climb", kind === "letter" || kind === "sky" ? 1 : 0);
    s.run(150, 0);
    const g = s.sim;
    for (const k of ["guests", "barriers", "cocoons", "brood", "thorns", "lanterns", "shuttles"]) g[k].length = 0;
    const one = { id: 9001, kind, x: -5, y: 5, side: -1, age: 1, shy: 0, gone: false, ...as };
    g.guests.push(one);
    s.wait(1.6);
    s.draw();
    const c = document.querySelector("canvas");
    const mid = s.where(one.x + dx, one.y + dy);
    const side = Math.abs(s.where(wide, 0).x - s.where(0, 0).x) * c.width;
    const out = document.createElement("canvas");
    out.width = out.height = 176;
    const x = out.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(c, mid.x * c.width - side / 2, mid.y * c.height - side / 2, side, side, 0, 0, 176, 176);
    return out.toDataURL("image/webp", 0.9);
  }, { kind, floor, as, wide, dx, dy });
  fs.writeFileSync(`public/ui/guests/${kind}.webp`, Buffer.from(url.split(",")[1], "base64"));
  console.log(kind, errors.length ? errors.slice(0, 3).join("\n") : "");
  await page.close();
}
// The gentleman only sits for it on the roof, at the very end, with his hat off.
if (!only.length || only.includes("gentleman")) {
  const { page } = await openGame(browser, `http://localhost:${opt("port", "4173")}/`, 3, { viewport: { width: 760, height: 900 }, deviceScaleFactor: 1.5 });
  const url = await page.evaluate(() => {
    const s = window.silk;
    s.go(8, "duel");
    s.play((g) => g.act === "finale");
    s.live(7, 0);
    s.draw();
    const c = document.querySelector("canvas");
    const mid = s.where(7.2, 12.65);
    const side = Math.abs(s.where(4.5, 0).x - s.where(0, 0).x) * c.width;
    const out = document.createElement("canvas");
    out.width = out.height = 176;
    const x = out.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(c, mid.x * c.width - side / 2, mid.y * c.height - side / 2, side, side, 0, 0, 176, 176);
    return out.toDataURL("image/webp", 0.9);
  });
  fs.writeFileSync("public/ui/guests/gentleman.webp", Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
