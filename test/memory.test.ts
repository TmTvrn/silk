/** What outlasts a climb: what is written down, what you are still told, and how sharp the picture settles. */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { Progress } from "../src/app/progress.ts";
import { Resolution } from "../src/app/resolution.ts";
import { Save } from "../src/save/save.ts";
import type { SimEvent } from "../src/sim/events.ts";
import { Sim } from "../src/sim/sim.ts";
import type { Hurt } from "../src/sim/types.ts";
import { Lessons } from "../src/ui/hints/lessons.ts";

/** A window that is only as much of one as these need. Everything put down in one is heard in the others. */
const shelf = new Map<string, string>();
let ears: ((e: { key: string; newValue: string }) => void)[] = [];
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => shelf.get(k) ?? null,
    setItem: (k: string, v: string) => void shelf.set(k, v)
  },
  addEventListener: (type: string, f: (e: { key: string; newValue: string }) => void) => {
    if (type === "storage") ears.push(f);
  }
});
beforeEach(() => {
  shelf.clear();
  ears = [];
});
const tell = (): void => {
  for (const [key, newValue] of shelf) for (const f of ears) f({ key, newValue });
};
const open = (): Save => {
  const s = new Save(false);
  s.listen(() => undefined);
  return s;
};

test("how you chose to climb outlasts a closed window, begun or not", () => {
  for (const ease of ["gentle", "bare"] as const) {
    const save = new Save(false);
    new Progress(save, 0).startOver(ease);
    assert.equal(new Progress(new Save(false), 0).climb.ease, ease);
  }
});

test("a window left open never puts an old record over a newer one", () => {
  const old = open();
  const other = open();
  const there = new Progress(other, 0);
  there.startOver("gentle");
  Object.assign(other.data, { reached: 6, freed: [1, 2, 3] });
  there.keep(new Sim(1));
  tell();
  old.write();
  const kept = new Save(false).data;
  assert.equal(kept.reached, 6);
  assert.deepEqual(kept.freed, [1, 2, 3]);
  assert.equal(kept.climb?.ease, "gentle", "nor the climb in it");
  old.follow();
  assert.equal(old.data.climb?.ease, "gentle", "and can go on from there");
});

test("what hurts you is explained again, even if you knew it once", () => {
  const save = new Save(false);
  const lessons = new Lessons(save);
  const sim = new Sim(1);
  const on = (e: object): void => lessons.on(e as SimEvent, sim);
  const hurt = (by: Hurt): void => on({ type: "hurt", by, x: 0, y: 0 });
  const bite = (): void => {
    on({ type: "chew" });
    on({ type: "cling" });
  };
  bite();
  on({ type: "chew" });
  on({ type: "chew" });
  assert.ok(!lessons.knows("bite"), "two moments of one bite are not two bites");
  on({ type: "cling" });
  assert.ok(lessons.knows("bite"));
  hurt("bite");
  assert.ok(!lessons.knows("bite") && lessons.needs("bite"));

  const web = (): void => {
    on({ type: "weave" });
    on({ type: "windup", attack: "spit" });
  };
  web();
  on({ type: "weave" });
  assert.ok(lessons.needs("weave"), "stringing it is her doing, not yours");
  on({ type: "windup", attack: "spit" });
  assert.ok(!lessons.needs("weave"));
  hurt("web");
  assert.ok(lessons.needs("weave"));
});

test("a slow machine is given fewer pixels, however dense its screen", () => {
  for (const [w, h, dense] of [[1280, 720, 1], [1440, 900, 2], [1920, 1080, 2], [2560, 1440, 1.5], [390, 844, 3]] as const) {
    Object.assign(globalThis, { innerWidth: w, innerHeight: h, devicePixelRatio: dense });
    const settle = (cost: (pixels: number) => number): [number, number] => {
      const canvas = { width: 0, height: 0 } as HTMLCanvasElement;
      const r = new Resolution(canvas, () => undefined);
      const from = canvas.width * canvas.height;
      for (let i = 0; i < 1500; i++) r.measure(cost((canvas.width * canvas.height) / from));
      return [from, canvas.width * canvas.height];
    };
    const [from, to] = settle((k) => 0.04 * k);
    assert.ok(to < from * 0.62, `${w}x${h}@${dense}: ${from} to ${to}`);
    const [sharp, still] = settle(() => 1 / 30);
    assert.equal(still, sharp, "capped at thirty is not slow");
  }
});
