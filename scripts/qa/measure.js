/**
 * Holds the page up against docs/DESIGN.md: opens it in many windows, at every moment that has words on it, and measures.
 *   npm run build && npm run preview     (in another terminal)
 *   npm run qa:measure
 * Options: --url, --windows <name,name>, --only <moment,moment>, --shots <folder>
 */
import fs from "node:fs";
import path from "node:path";
import { launch, openGame, opt } from "./browser.js";

const url = opt("url", "http://localhost:4173/");
const shots = opt("shots", "");
const list = (name) => opt(name, "").split(",").filter(Boolean);
const [onlyWindows, onlyMoments] = [list("windows"), list("only")];

/** Width, height, whether it is touched, and what its glass keeps from us: top, right, bottom, left. */
const WINDOWS = {
  small: [320, 568, true],
  phone: [390, 844, true, 47, 0, 34, 0],
  tall: [430, 932, true, 59, 0, 34, 0],
  side: [844, 390, true, 0, 47, 21, 47],
  tablet: [820, 1180, true, 24, 0, 20, 0],
  square: [900, 900, false],
  laptop: [1280, 720, false],
  desk: [1440, 900, false],
  big: [1920, 1080, false],
  ultra: [3440, 1440, false],
  large: [390, 844, true, 47, 0, 34, 0],
  larger: [320, 568, true]
};
/** Those whose visitor has asked their browser for text twice the size. */
const TWICE = new Set(["large", "larger"]);

const page = (name) => `document.getElementById("open").click(); s.wait(0.6); ${name === "main" ? "" : `[...document.querySelectorAll("#menu button")].find((b) => b.textContent.trim().startsWith("${name}"))?.click(); s.wait(0.6);`}`;
/** Each is the body of a function of `s`, the page's `window.silk`. */
const MOMENTS = {
  title: "written(s);",
  again: "s.go(3); s.live(1, 0); s.restart(true); written(s);",
  menu: page("main"),
  floors: page("floors"),
  options: page("options"),
  ways: page("begin"),
  landing: "s.go(5); s.live(1.5, 0);",
  skin: "s.go(2); s.live(2.2, 0);",
  hurried: "s.go(1, 'duel'); s.sim.weaver.legHp[s.sim.targetLeg] = 1; s.play((g) => g.floor === 2, 20000); s.live(5.8, 1);",
  climb: "s.go(2, 'climb'); s.live(2, 0); s.run(40, 1);",
  duel: "s.go(3, 'duel'); s.live(3); s.play((g) => g.larva.state === 'cling', 2000); s.wait(0.4);",
  lost: "s.go(1, 'duel'); s.sim.larva.hp = 1; for (let i = 0; i < 6000 && s.sim.act !== 'lost'; i++) s.run(1, 1); s.wait(1.6);",
  won: "s.go(7, 'duel'); s.sim.weaver.legHp[s.sim.targetLeg] = 1; s.play((g) => g.act === 'won'); s.live(6, 0);",
  kept: "s.go(7, 'duel'); s.sim.weaver.legHp[s.sim.targetLeg] = 1; s.play((g) => g.weaver.mode === 'hang'); s.live(32, 1);"
};

/** The word on the title is only written while it is watched. */
const written = (s) => {
  for (let i = 0; i < 6; i++) {
    s.wait(0.22);
    s.draw();
  }
};

/** Runs in the page. Everything it says is a fault, but for `facts`. */
function look({ inset, touch }) {
  // The margin of the page: docs/DESIGN.md, "The edge".
  const edge = innerWidth < 600 || innerHeight < 480 ? 16 : 24;
  // What is still fading in is as good as here.
  for (const a of document.getAnimations()) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  const faults = [];
  const facts = { sizes: {}, longest: 0, least: 999 };
  const [top, right, bottom, left] = inset;
  const box = (r) => ({ x: r.left, y: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height });
  const seen = (e) => {
    for (let n = e; n && n !== document.documentElement; n = n.parentElement) {
      const c = getComputedStyle(n);
      if (c.visibility === "hidden" || c.display === "none" || Number(c.opacity) < 0.1) return false;
    }
    // A name is hidden from a screen reader letter by letter, and said whole beside it; but it is there to be seen.
    return !e.closest(".unseen, [aria-hidden=true]:not(.letters)");
  };
  const name = (e) => {
    const id = e.closest("[id]")?.id ?? "";
    const own = e.id ? "" : `.${[...e.classList].join(".") || e.localName}`;
    return `#${id}${own} "${(e.textContent ?? "").trim().slice(0, 24)}"`;
  };

  /** Scrolled out of the list it is in. */
  const gone = (e, r) => {
    const frame = e.closest(".list")?.getBoundingClientRect();
    return !!frame && (r.top < frame.top - 1 || r.bottom > frame.bottom + 1);
  };
  const targets = [...document.querySelectorAll("button, a")].filter((e) => seen(e) && e.getBoundingClientRect().width > 0 && !gone(e, e.getBoundingClientRect()));
  const least = 44;
  const near = targets.map((e) => ({ e, ...box(e.getBoundingClientRect()) }));
  for (const t of near) {
    if (t.w < least - 0.5 || t.h < least - 0.5) faults.push(`target ${Math.round(t.w)}x${Math.round(t.h)}: ${name(t.e)}`);
    if (touch && !t.e.closest("#menu") && (t.x < left || t.r > innerWidth - right || t.y < top || t.b > innerHeight - bottom)) faults.push(`target under the glass: ${name(t.e)}`);
  }

  for (const a of near)
    for (const b of near) {
      if (a === b || a.x > b.x) continue;
      const beside = Math.min(a.b, b.b) - Math.max(a.y, b.y) > 4;
      if (beside && b.x - a.r < 7.5 && b.x > a.x) faults.push(`only ${Math.round(b.x - a.r)}px between ${name(a.e)} and ${name(b.e)}`);
    }

  const lines = [];
  for (const e of document.querySelectorAll("#strands .strand, #kin .cocoon, #handle svg, #sign .mark svg, #sign .lamps svg, #card .mark svg")) {
    const q = box(e.getBoundingClientRect());
    if (seen(e.closest("[id]")) && q.w > 0) lines.push({ e, ...q });
  }
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const blocks = new Map();
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement;
    if (!walk.currentNode.data.trim() || !e || e.closest("svg, script, style") || !seen(e)) continue;
    let b = e;
    while (b.parentElement && (getComputedStyle(b).display.startsWith("inline") || b.matches(".letters, .word, .said, .phrase, .words, .words span"))) b = b.parentElement;
    blocks.set(b, [...(blocks.get(b) ?? []), walk.currentNode]);
  }
  for (const [b, words] of blocks) {
    // Only what is to be seen of it: the copy for a screen reader stands somewhere else.
    const rects = words.flatMap((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return [...range.getClientRects()];
    }).filter((r) => r.width > 1 && r.height > 4);
    if (!rects.length) continue;
    const u = rects.reduce((a, r) => ({ x: Math.min(a.x, r.left), y: Math.min(a.y, r.top), r: Math.max(a.r, r.right), b: Math.max(a.b, r.bottom) }), { x: 9e9, y: 9e9, r: -9e9, b: -9e9 });
    if (u.b < 0 || u.y > innerHeight || u.r < 0 || u.x > innerWidth) continue;
    if (gone(b, { top: u.y, bottom: u.b })) continue;
    const size = parseFloat(getComputedStyle(b).fontSize);
    const rows = Math.max(1, new Set(rects.map((r) => Math.round(r.bottom / (size * 0.7)))).size);
    const long = Math.round(words.reduce((n, w) => n + w.data.length, 0) / rows);
    facts.sizes[Math.round(size * 10) / 10] = (facts.sizes[Math.round(size * 10) / 10] ?? 0) + 1;
    facts.longest = Math.max(facts.longest, long);
    facts.least = Math.min(facts.least, size);
    if (size < 14) faults.push(`text at ${size.toFixed(1)}px: ${name(b)}`);
    if (long > 60) faults.push(`line of ${long} letters: ${name(b)}`);
    if (!b.closest(".drift") && (u.x < left + edge - 1 || u.r > innerWidth - right - edge + 1 || u.y < top + edge / 2 || u.b > innerHeight - bottom - edge / 2 + 1)) faults.push(`text at the edge (${Math.round(u.x - left)}, ${Math.round(u.y - top)}, ${Math.round(innerWidth - right - u.r)}, ${Math.round(innerHeight - bottom - u.b)}): ${name(b)}`);
    lines.push({ e: b, ...u });
  }
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const [a, b] = [lines[i], lines[j]];
      if (a.e.localName === "svg" && b.e.localName === "svg") continue;
      if (a.e.contains(b.e) || b.e.contains(a.e) || (a.e.closest(".drift") && b.e.closest(".drift"))) continue;
      const w = Math.min(a.r, b.r) - Math.max(a.x, b.x);
      const h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (w > 3 && h > 3) faults.push(`one over the other by ${Math.round(w)}x${Math.round(h)}: ${name(a.e)} and ${name(b.e)}`);
    }
  return { faults, facts };
}

async function windowful(browser, name) {
  const [width, height, touch, ...inset] = WINDOWS[name];
  const four = inset.length ? inset : [0, 0, 0, 0];
  const { page, errors } = await openGame(browser, url, 7, { viewport: { width, height }, hasTouch: touch, deviceScaleFactor: 1 });
  const glass = await page.context().newCDPSession(page);
  const [top, right, bottom, left] = four;
  await glass.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, right, bottom, left } });
  if (TWICE.has(name)) await glass.send("Page.setFontSizes", { fontSizes: { standard: 32, fixed: 26 } });
  await page.addStyleTag({ content: "*,::before,::after{animation:none!important;transition:none!important}" });
  await page.evaluate(() => dispatchEvent(new Event("resize")));
  const said = [];
  const sizes = {};
  for (const [moment, body] of Object.entries(MOMENTS)) {
    if (onlyMoments.length && !onlyMoments.includes(moment)) continue;
    await page.evaluate(`(() => { const s = window.silk; for (let i = 0; i < 4 && document.querySelector("#menu.on"); i++) for (const k of ["keydown", "keyup"]) dispatchEvent(new KeyboardEvent(k, { key: "Escape", code: "Escape" })); const written = ${shots ? written : "(s) => s.wait(1.4)"}; s.restart(true); s.draw(); ${body} s.wait(0.2); ${shots ? "s.draw();" : ""} })()`);
    const { faults, facts } = await page.evaluate(look, { inset: four, touch });
    for (const [k, n] of Object.entries(facts.sizes)) sizes[k] = (sizes[k] ?? 0) + n;
    said.push(...faults.map((f) => `  ${moment}: ${f}`));
    if (shots) await page.screenshot({ path: path.join(shots, `${name}-${moment}.png`) });
  }
  await page.close();
  return { text: [`${name} ${width}x${height}: ${said.length} to look at, letters at ${Object.keys(sizes).length} sizes`, ...said, ...errors.map((e) => `  page error: ${e}`)].join("\n"), count: said.length + errors.length };
}

/** Spaces and sizes in the stylesheets that are not from the scale in base.css. */
function offScale() {
  const folder = new URL("../../src/ui/styles/", import.meta.url);
  const said = [];
  for (const file of fs.readdirSync(folder).sort()) {
    const css = fs.readFileSync(new URL(file, folder), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const raw = [];
    for (const [, prop, value] of css.matchAll(/(?<![\w-])((?:padding|margin|gap|row-gap|column-gap)[\w-]*|font-size)\s*:\s*([^;}]+)/g))
      for (const [px, n] of value.matchAll(/(?<![\w.-])(\d*\.?\d+)(?:px|vh|vw)\b/g)) if (Number(n) > 1) raw.push(`${prop} ${px}`);
    if (raw.length) said.push(`  ${file}: ${raw.length} (${raw.slice(0, 6).join(", ")}${raw.length > 6 ? ", ..." : ""})`);
  }
  return said;
}

if (shots) fs.mkdirSync(shots, { recursive: true });
const browser = await launch();
const names = Object.keys(WINDOWS).filter((n) => !onlyWindows.length || onlyWindows.includes(n));
let total = 0;
for (let i = 0; i < names.length; i += 2) {
  for (const { text, count } of await Promise.all(names.slice(i, i + 2).map((n) => windowful(browser, n)))) {
    console.log(text);
    total += count;
  }
}
await browser.close();
console.log(`\n${total} to look at in all`);
if (process.argv.includes("--scale")) console.log(["Spaces and sizes written by hand, not taken from the scale:", ...offScale()].join("\n"));
