/** The rules of the fight, stated as tests. Run with `npm test` (Node 22.18 or newer). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Bot, SKILLS } from "../src/sim/bot.ts";
import { Sim } from "../src/sim/sim.ts";
import { LARVA, LINE, SLIME } from "../src/sim/tuning.ts";
import type { Dir, SimEvent } from "../src/sim/types.ts";

type Of<K extends SimEvent["k"]> = Extract<SimEvent, { k: K }>;

class Fight {
  readonly sim: Sim;
  seen: SimEvent[] = [];
  constructor(seed = 1) {
    this.sim = new Sim(seed);
  }
  step(dir: Dir): void {
    this.sim.step(dir);
    this.seen.push(...this.sim.drain());
  }
  hold(dir: Dir, until: (s: Sim) => boolean, max = 6000): void {
    for (let i = 0; i < max; i++) {
      if (until(this.sim)) return;
      this.step(dir);
    }
    assert.fail(`condition never held (${this.sim.scene}, ${this.sim.weaver.mode}, ${this.sim.larva.state})`);
  }
  all<K extends SimEvent["k"]>(k: K): Of<K>[] {
    return this.seen.filter((e): e is Of<K> => e.k === k);
  }
  /** Charges on the right wall and lets go. */
  fling(tension: number): void {
    this.hold(1, (s) => s.larva.state === "cling" && s.larva.tension >= tension);
    this.hold(0, (s) => s.larva.state !== "cling" && s.larva.state !== "fling");
  }
  /** Skips to a chosen moment of the fight, keeping the larva alive, and starts a clean log. */
  until(dir: Dir, cond: (s: Sim) => boolean): void {
    this.hold(dir, (s) => {
      s.larva.hp = LARVA.HP;
      s.larva.over = 0;
      s.larva.gum = 0;
      s.thorns = [];
      s.lanterns = [];
      return cond(s);
    });
    this.seen = [];
  }
}

const awake = (): Fight => {
  const f = new Fight();
  f.fling(0.9);
  assert.equal(f.sim.scene, "fight");
  f.hold(0, (s) => s.weaver.mode === "prowl");
  f.seen = [];
  return f;
};

test("she sleeps until the first real blow", () => {
  const f = new Fight();
  for (let i = 0; i < 1200; i++) f.step(0);
  assert.equal(f.sim.scene, "sleep");
  f.fling(0.25);
  assert.equal(f.sim.scene, "sleep", "a slack fling does nothing");
  f.fling(0.9);
  assert.equal(f.sim.scene, "fight");
  assert.equal(f.all("wake").length, 1);
});

test("holding the wall fills the line; a tighter line hits harder", () => {
  const damage = (tension: number): number => {
    const f = awake();
    f.sim.weaver.dur = 99;
    f.fling(tension);
    return f.all("hit")[0]?.damage ?? -1;
  };
  assert.equal(damage(LINE.TAUT + 0.02), 1);
  assert.equal(damage(LINE.FULL + 0.02), 2);
});

test("spit is answered by letting go first", () => {
  const f = awake();
  f.until(1, (s) => s.weaver.mode === "spitWind" && s.weaver.t > 0.3 && s.larva.tension >= LINE.TAUT);
  f.hold(0, () => f.all("hit").length > 0);
  assert.equal(f.all("hit")[0]?.counter, true);
  assert.equal(f.sim.weaver.mode, "stagger");
  assert.equal(f.all("spit").length, 0);
});

test("a drop punishes staying and spares leaving", () => {
  const stay = awake();
  stay.until(1, (s) => s.weaver.mode === "dropWind" && s.larva.state === "cling");
  stay.hold(1, (s) => {
    s.larva.over = 0; // not a test of grip
    return stay.all("land").length > 0;
  });
  assert.equal(stay.all("hurt")[0]?.by, "drop");
  assert.ok(stay.sim.larva.y < -12, "even right at the bottom of the wall");

  const go = awake();
  go.until(1, (s) => s.weaver.mode === "dropWind" && s.larva.state === "cling" && s.weaver.t > 0.25);
  go.hold(-1, () => go.all("land").length > 0);
  assert.equal(go.all("hurt").length, 0);
  assert.equal(go.sim.exposed, true, "and leaves her open at the bottom");
});

test("flinging into bared claws hurts you, not her", () => {
  const f = awake();
  f.until(1, (s) => s.weaver.mode === "dropWind" && s.weaver.t > 0.3 && s.larva.tension > 0.3);
  f.hold(0, () => f.all("hurt").length > 0);
  assert.equal(f.all("hurt")[0]?.by, "claws");
});

test("a yank is answered by holding on", () => {
  const yank = (): Fight => {
    const f = awake();
    f.until(1, (s) => {
      if (s.weaver.mode === "prowl" && s.weaver.act === 0) s.weaver.act = 1;
      return s.weaver.mode === "yankWind" && s.larva.state === "cling" && s.weaver.t > 0.2;
    });
    return f;
  };
  const held = yank();
  held.hold(1, () => held.all("yank").length > 0);
  assert.equal(held.sim.weaver.mode, "stagger");
  assert.equal(held.all("hurt").length, 0);

  const loose = yank();
  loose.hold(0, () => loose.all("hurt").length > 0);
  assert.equal(loose.all("hurt")[0]?.by, "yank");
});

test("overholding costs your grip, never your life", () => {
  const f = awake();
  f.sim.weaver.dur = 99;
  f.hold(1, () => f.all("slip").length > 0);
  assert.equal(f.sim.larva.hp, LARVA.HP);
});

/** A quiet fight on the right wall, for trying one thing at a time. */
const quiet = (): Fight => {
  const f = awake();
  f.sim.weaver.dur = 99;
  f.until(1, (s) => s.larva.state === "cling" && s.larva.t > 0.2);
  return f;
};
const wriggle = (f: Fight, until: (s: Sim) => boolean): void => {
  for (let i = 0; !until(f.sim) && i < 600; i++) f.step(Math.floor(i / 12) % 2 ? 1 : -1);
  assert.ok(until(f.sim), "wriggling never got there");
};

test("a thorn owns its wall: leave it, or lose a strand", () => {
  const meet = (dir: Dir): Fight => {
    const f = quiet();
    f.sim.thorns.push({ id: 900, side: 1, y: f.sim.larva.y + 4, t: 0 });
    for (let i = 0; i < 200; i++) f.step(dir);
    return f;
  };
  assert.equal(meet(1).all("hurt")[0]?.by, "thorn");
  assert.equal(meet(-1).all("hurt").length, 0, "leaping clears it");
  assert.equal(meet(0).all("hurt").length, 0, "so does letting go");
});

test("slime costs nothing by itself, but you must wriggle out before her jaws", () => {
  const wrapped = (): Fight => {
    const f = quiet();
    const l = f.sim.larva;
    f.sim.bolts.push({ id: 900, x: l.x - 1, y: l.y, vx: 20, vy: 0, t: 0 });
    f.hold(1, () => f.all("gummed").length > 0);
    assert.equal(l.hp, LARVA.HP);
    assert.equal(l.state, "air", "the shot takes you off the wall");
    f.sim.weaver.dur = 0.01;
    f.hold(0, () => f.all("reel").length > 0);
    return f;
  };
  const still = wrapped();
  still.hold(0, () => still.all("hurt").length > 0);
  assert.equal(still.all("hurt")[0]?.by, "reel");
  const free = wrapped();
  wriggle(free, (s) => s.larva.gum === 0);
  assert.equal(free.all("hurt").length, 0);
  assert.equal(free.all("tore")[0]?.by, "wriggle");
});

test("glued to a wall the line stretches past full, and tearing loose hits hardest", () => {
  const f = quiet();
  f.sim.patches.push({ id: 900, x: 10, y: f.sim.larva.y, side: 1, t: 1 });
  f.hold(1, (s) => s.larva.gum > 0);
  for (let i = 0; i < 30; i++) f.step(0);
  assert.equal(f.sim.larva.state, "cling", "letting go does nothing");
  f.hold(1, (s) => s.larva.extra >= SLIME.OVERFULL - 1 + 0.1);
  assert.equal(f.all("slip").length, 0, "and your grip cannot slip");
  wriggle(f, (s) => s.larva.gum === 0);
  f.hold(0, () => f.all("hit").length > 0);
  assert.equal(f.all("hit")[0]?.damage, 3);
});

test("slime is armour: spikes take it instead of a strand", () => {
  const f = quiet();
  f.sim.patches.push({ id: 900, x: 10, y: f.sim.larva.y, side: 1, t: 1 });
  f.hold(1, (s) => s.larva.gum > 0);
  f.sim.thorns.push({ id: 901, side: 1, y: f.sim.larva.y + 3, t: 0 });
  f.hold(1, () => f.all("tore").length > 0);
  assert.equal(f.all("tore")[0]?.by, "spikes");
  assert.equal(f.all("shed").length, 1, "and the thorn goes with it");
  assert.equal(f.sim.larva.hp, LARVA.HP);
});

test("a lantern: hold the soft side, mind the other, kick off hard to be mended", () => {
  const swingInto = (spike: Dir): Fight => {
    const f = quiet();
    f.sim.weaver.x = f.sim.weaver.vx = 0;
    f.hold(-1, (s) => s.larva.state === "air");
    const l = f.sim.larva;
    f.sim.lanterns.push({ id: 900, x: l.x - 4, y: l.y + 0.5, vy: 0, hover: l.y + 0.5, spike, t: 0, sway: 0, shy: 0, roost: false });
    f.hold(-1, (s) => s.larva.on === 900 || f.all("hurt").length > 0);
    return f;
  };
  assert.equal(swingInto(1).all("hurt")[0]?.by, "thorn", "spikes toward you");
  const f = swingInto(-1);
  assert.equal(f.all("latch").length, 1, "spikes the far side");
  f.sim.larva.hp = 2;
  const from = f.sim.larva.t;
  f.hold(-1, (s) => s.larva.tension >= LINE.FULL);
  assert.ok(f.sim.larva.t - from < 1.6, "it sinks, so the line fills fast");
  f.hold(0, () => f.all("burst").length > 0);
  assert.equal(f.sim.larva.hp, 3);
});

test("she never says hold on when a thorn says leave", () => {
  for (let seed = 1; seed <= 25; seed++) {
    const sim = new Sim(seed);
    const bot = new Bot(SKILLS.learning, seed);
    for (let i = 0; i < 120 * 120 && sim.scene !== "won" && sim.scene !== "lost"; i++) {
      sim.step(bot.decide(sim));
      const l = sim.larva;
      const yanked = sim.drain().some((e) => e.k === "wind" && e.attack === "yank");
      if (!yanked || l.state !== "cling" || l.on) continue;
      const near = sim.thorns.filter((n) => n.side === l.side && n.y > l.y - 1.5 && n.y < l.y + 8);
      assert.equal(near.length, 0, `seed ${seed} at ${sim.t.toFixed(1)}s`);
    }
  }
});

test("the same seed and inputs give the same fight", () => {
  const run = (): string => {
    const sim = new Sim(42);
    const bot = new Bot(SKILLS.good, 9);
    for (let i = 0; i < 6000; i++) {
      sim.step(bot.decide(sim));
      sim.drain();
    }
    return JSON.stringify([sim.larva, sim.weaver, sim.stats]);
  };
  assert.equal(run(), run());
});

test("every fight ends, and practice pays", () => {
  const wins = Object.entries(SKILLS).map(([name, skill]) => {
    let won = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const sim = new Sim(seed);
      const bot = new Bot(skill, seed);
      for (let i = 0; i < 120 * 400 && sim.scene !== "won" && sim.scene !== "lost"; i++) {
        sim.step(bot.decide(sim));
        sim.drain();
      }
      assert.ok(sim.scene === "won" || sim.scene === "lost", `${name}, seed ${seed}: stuck in ${sim.scene}/${sim.weaver.mode}`);
      if (sim.scene === "won") won++;
    }
    return won / 60;
  });
  const [masher, novice, learning, good, expert] = wins as [number, number, number, number, number];
  assert.ok(masher < 0.4, `mashing should not win (${masher})`);
  assert.ok(novice > 0.45 && novice < 0.9, `a first-timer should have a chance (${novice})`);
  assert.ok(Math.min(learning, good, expert) > 0.9, `practice should pay (${learning}, ${good}, ${expert})`);
});
