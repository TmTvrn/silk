/**
 * Writes out the game's own painted relief of a layer, as pictures, for make-layer.py to measure a real picture against.
 * Needs the game being served (QA_NO_HMR=1 npx vite --port 5202) and Playwright.
 *   node assets/hotel/own.js --floors 0,1 --layers back,landing,near --port 5202 --out <scratch folder>
 */
import fs from "node:fs";
import { launch, opt } from "../../scripts/qa/browser.js";

/** Where each is painted, and how many texels to a world unit. */
const LAYERS = {
  back: ["backWall.ts", "paintBackWall", 1536 / 28],
  landing: ["landing.ts", "paintLanding", 1536 / 28],
  near: ["nearWall.ts", "paintNearWall", 1536 / 28],
  rails: ["rails.ts", "paintRails", 1536 / 28],
  // The same with nothing in it but her silk.
  silk: ["rails.ts", "paintRails", 1536 / 28, true],
  // The same on every floor, and so counted as an eighth.
  door: ["door.ts", "paintDoor", 1536 / 28]
};
const out = opt("out", "own");
fs.mkdirSync(out, { recursive: true });
const browser = await launch();
const page = await browser.newPage();
const root = `http://localhost:${opt("port", "5202")}/`;
// An empty page on the game's own address, so that only what is asked for runs.
await page.route("**/blank.html", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
await page.goto(`${root}blank.html`);
for (const floor of opt("floors", "0").split(",").map(Number)) {
  for (const layer of opt("layers", "back").split(",")) {
    const pictures = await page.evaluate(
      async ({ root, floor, file, name, px, more }) => {
        const { runJob } = await import(`${root}src/shared/job.ts`);
        const paint = (await import(`${root}src/render/hotel/shaft/${file}`))[name];
        const r = runJob(paint.length > 1 ? paint(floor, px, more) : paint(px));
        // Right way up, and three channels to a picture, because a fourth would spoil the others.
        const picture = (data, w, h, from) => {
          const c = Object.assign(document.createElement("canvas"), { width: w, height: h });
          const x = c.getContext("2d");
          const im = x.createImageData(w, h);
          for (let y = 0; y < h; y++) {
            for (let i = 0; i < w; i++) {
              const a = ((h - 1 - y) * w + i) * 4;
              const b = (y * w + i) * 4;
              for (let k = 0; k < 3; k++) im.data[b + k] = data[a + (from === null ? k : from)];
              im.data[b + 3] = 255;
            }
          }
          x.putImageData(im, 0, 0);
          return c.toDataURL("image/png").split(",")[1];
        };
        return {
          form: picture(r.data, r.cols, r.rows, null),
          cover: picture(r.data, r.cols, r.rows, 3),
          stuff: picture(r.tone, r.toneCols, r.toneRows, null),
          firm: picture(r.tone, r.toneCols, r.toneRows, 3)
        };
      },
      { root, floor, file: LAYERS[layer][0], name: LAYERS[layer][1], px: LAYERS[layer][2], more: LAYERS[layer][3] }
    );
    for (const [what, png] of Object.entries(pictures)) fs.writeFileSync(`${out}/${floor}-${layer}-${what}.png`, Buffer.from(png, "base64"));
    console.log(floor, layer);
  }
}
await browser.close();
