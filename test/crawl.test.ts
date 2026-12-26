import assert from "node:assert/strict";
import { test } from "node:test";
import { Camera } from "../src/render/camera.ts";
import { SHUTTLE_Y } from "../src/sim/hazards/shuttles.ts";
import { Sim } from "../src/sim/sim.ts";
import { ARENA, DT, LINE } from "../src/sim/tuning.ts";
import type { Dir } from "../src/sim/types.ts";

/** Everything out of the way, so that only you and the line are being tried. */
const alone = (sim: Sim): void => {
  sim.barriers = [];
  sim.thorns = [];
  sim.lanterns = [];
  sim.brood = [];
  sim.bolts = [];
  sim.lift = null;
  if (sim.phase !== "duel") return;
  sim.weaver.mode = "prowl";
  sim.weaver.modeTime = 0;
  sim.weaver.modeLength = 99;
};
const hold = (sim: Sim, dir: Dir, until: (sim: Sim) => boolean, up = false): void => {
  for (let i = 0; i < 900 && !until(sim); i++) {
    alone(sim);
    sim.step(dir, up);
  }
  assert.ok(until(sim), `${sim.larva.state} at ${sim.larva.y}, ${sim.larva.tension}`);
};
const clinging = (sim: Sim): boolean => sim.larva.state === "cling";
/** Hanging quietly, on a climb or in a duel. */
const ready = (phase: "climb" | "duel", floor = 0): Sim => {
  const sim = new Sim(1, { floor });
  sim.begin(phase);
  for (let i = 0; i < 240; i++) {
    alone(sim);
    sim.shuttles = [];
    sim.shaft.loaded = [];
    sim.step(0);
  }
  return sim;
};

test("either wall takes you down it at once, and fills the line", () => {
  for (const side of [-1, 1] as const) {
    const sim = ready("duel");
    hold(sim, side, clinging);
    const { y } = sim.larva;
    for (let i = 0; i < 60; i++) sim.step(side);
    assert.ok(sim.larva.y < y - 1.5);
    assert.ok(sim.larva.tension > 0.3);
  }
});

test("no grip goes far: the line fills and you both stay in sight, and a leap does not drop you", () => {
  for (const [phase, floor] of [["climb", 0], ["climb", 8], ["duel", 0], ["duel", 4]] as const) {
    const sim = ready(phase, floor);
    hold(sim, 1, clinging);
    assert.ok(sim.larva.y > -8);
    hold(sim, 1, (s) => s.larva.tension > 0.97);
    assert.ok(sim.larva.y > LINE.DEEPEST);
    const { y } = sim.larva;
    hold(sim, -1, (s) => s.larva.state === "air");
    hold(sim, -1, clinging);
    assert.ok(sim.larva.y > y - 1);
  }
});

test("letting go always throws you: to her in a duel, and up the shaft on a climb", () => {
  for (const side of [-1, 1] as const) {
    const duel = ready("duel");
    hold(duel, side, clinging);
    const { hp } = duel.larva;
    const leg = duel.weaver.legHp[duel.targetLeg];
    const seen: string[] = [];
    for (let i = 0; i < 120 && !seen.includes("hit"); i++) {
      alone(duel);
      duel.step(0);
      seen.push(...duel.drain().map((e) => e.type));
    }
    assert.ok(seen.includes("hit"), "it reaches her");
    assert.equal(duel.weaver.legHp[duel.targetLeg], leg, "and does no harm");
    assert.equal(duel.larva.hp, hp);
    assert.equal(duel.larva.state, "air");

    const climb = ready("climb");
    hold(climb, side, clinging);
    const from = climb.larva.y - climb.landing;
    hold(climb, 0, (s) => s.larva.state === "soar");
    hold(climb, 0, (s) => s.larva.state === "air");
    assert.ok(climb.larva.y - climb.landing > from + 2, "a hop, and the rest is up to the line");
  }
});

test("a loose throw pops a lantern in its way, but not through its armour", () => {
  for (const armour of [0, 1, -1] as const) {
    const sim = ready("climb");
    hold(sim, 1, clinging);
    sim.stats.bursts = 0;
    for (let i = 0; i < 6; i++) sim.step(0);
    assert.equal(sim.larva.state, "soar");
    const { x, y } = sim.larva;
    sim.lanterns = [{ id: 9, x: x - 1, y: y + 1, vy: 0, hover: -4, armour, age: 0, sway: 0, shyTime: 0, roosting: true }];
    const { hp } = sim.larva;
    for (let i = 0; i < 20; i++) sim.step(0);
    assert.equal(sim.stats.bursts, armour === 1 ? 0 : 1);
    assert.equal(sim.larva.hp, hp);
  }
});

test("a deep pull keeps both ends in view and the camera comes home after the hit", () => {
  for (const [width, height] of [[960, 600], [390, 844]] as const) {
    const sim = new Sim(1, { duel: true });
    const camera = new Camera();
    camera.resize(width, height);
    const advance = (dir: Dir, frames: number): void => {
      for (let i = 0; i < frames; i++) {
        sim.step(dir);
        sim.step(dir);
        camera.update(sim, 0, DT * 2);
        camera.frame(sim.time);
        assert.ok(camera.project(sim.larva.x, sim.larva.y).y < 0.94);
        assert.ok(camera.project(sim.weaver.x, sim.weaver.y).y > 0);
      }
    };
    advance(1, 155);
    assert.ok(sim.larva.tension >= LINE.FULL);
    advance(0, 60);
    assert.ok(sim.stats.hits > 0);
    assert.ok(Math.abs(camera.y) < 2);
  }
});

test("up winds you up a wall without losing your grip, and uses up what is in the line", () => {
  const sim = ready("duel");
  const l = sim.larva;
  hold(sim, 1, (s) => s.larva.tension >= LINE.FULL);
  const { y } = l;
  sim.drain();
  hold(sim, 1, (s) => s.larva.tension < 0.1, true);
  assert.equal(l.state, "cling");
  assert.ok(l.y > y + 2);
  assert.ok(l.wound > 0.4);
  assert.ok(sim.drain().filter((e) => e.type === "wind").length >= 1);
  const high = l.y;
  hold(sim, 1, (s) => s.larva.tension > LINE.TAUT);
  assert.ok(l.y < high - 1, "and lets you down again");
});

test("nobody can sit at full by tapping up", () => {
  const sim = ready("duel");
  hold(sim, 1, (s) => s.larva.tension >= LINE.FULL);
  let full = 0;
  for (let i = 0; i < 480 && !sim.rescue; i++) {
    alone(sim);
    sim.step(1, i % 40 < 8);
    if (sim.larva.tension >= LINE.FULL) full++;
  }
  assert.ok(sim.rescue !== null || full < 240, `${full}`);
});

test("up in the air lifts you at once, and lets you down at a pace you can use", () => {
  const sim = ready("climb");
  const l = sim.larva;
  const { y } = l;
  for (let i = 0; i < 12; i++) sim.step(0, true);
  assert.ok(l.vy > 6);
  for (let i = 0; i < 60; i++) sim.step(0, true);
  assert.ok(l.y > y + 3);
  assert.equal(l.state, "air");
  let steps = 0;
  while (l.y > y + 0.5 && steps++ < 400) sim.step(0);
  assert.ok(steps > 50 && steps < 180, `${steps}`);
});

test("a shuttle hits whoever just hangs there, and goes under you or over you if you see to it", () => {
  const meet = (play: (sim: Sim) => [Dir, boolean]): number => {
    const sim = ready("climb");
    sim.shaft.loaded = [{ y: SHUTTLE_Y + 8, dir: 1 }];
    for (let i = 0; i < 480; i++) {
      alone(sim);
      sim.step(...play(sim));
    }
    assert.equal(sim.shuttles.length, 0);
    return sim.stats.hurtBy.shuttle ?? 0;
  };
  assert.equal(meet(() => [0, false]), 1);
  assert.equal(meet((s) => [0, s.shuttles.some((n) => n.wait < 0.3)]), 0, "over it");
  assert.equal(meet((s) => [s.shuttles.some((n) => n.wait < 0.9) ? 1 : 0, false]), 0, "under it");
});

test("overstretch costs one strand at the catch, then returns control on the same floor", () => {
  for (const phase of ["climb", "duel"] as const) {
    const sim = new Sim(1);
    sim.begin(phase);
    const l = sim.larva;
    const hp = l.hp;
    for (let i = 0; i < 600 && !sim.rescue; i++) sim.step(1);
    assert.ok(sim.rescue);
    const low = l.y;
    const scroll = sim.scroll;
    assert.equal(l.hp, hp);
    for (let i = 0; i < 50; i++) sim.step(0, true);
    assert.ok(l.y < low && l.hp === hp);
    for (let i = 0; i < 210 && sim.rescue; i++) sim.step(-1, true);
    assert.equal(sim.rescue, null);
    assert.equal(sim.stats.hurtBy.snap, 1);
    assert.equal(l.hp, hp - 1);
    assert.equal(sim.phase, phase);
    assert.equal(sim.scroll, scroll);
    assert.equal(l.state, "air");
    assert.equal(l.tension + l.overfill, 0);
    assert.ok(l.y > ARENA.FLOOR);
  }
});

test("clear skin buys more time and a stronger release", () => {
  const sim = new Sim(1, { duel: true });
  sim.larva.instar = 3;
  hold(sim, 1, (s) => s.larva.strainTime > LINE.GRIP_TIME * 0.93);
  assert.equal(sim.rescue, null);
  assert.ok(sim.larva.overfill > LINE.EXTRA_POWER);
  for (let i = 0; i < 6; i++) sim.step(0);
  assert.equal(sim.larva.state, "fling");
  assert.ok(sim.larva.power > 1 + LINE.EXTRA_POWER);
});

test("the last strand ends the run instead of retying a dead grub", () => {
  const sim = new Sim(1, { duel: true, difficulty: "bare" });
  for (let i = 0; i < 1100 && sim.act !== "lost"; i++) sim.step(1);
  assert.equal(sim.stats.hurtBy.snap, 1);
  assert.equal(sim.larva.hp, 0);
  assert.equal(sim.rescue, null);
  assert.equal(sim.act, "lost");
});
