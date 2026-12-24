/** What the scripts that watch the real page have in common. They need Playwright: npm i --no-save playwright */
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");

/** `--name value` from the command line. */
export const opt = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};

export const launch = () =>
  chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });

/** Opens the game with its clock stopped and `window.silk` ready. Whatever goes wrong on the page is added to `errors`. */
export async function openGame(browser, url, seed, options) {
  const page = await browser.newPage(options);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${url}?qa=1&seed=${seed}`);
  await page.waitForFunction(() => window.silk, null, { timeout: 60000 });
  await page.evaluate(async () => {
    let waiting = true;
    window.silk.dressed.then(() => (waiting = false));
    while (waiting) {
      window.silk.wait(0.02);
      await new Promise((r) => setTimeout(r, 30));
    }
  });
  return { page, errors };
}
