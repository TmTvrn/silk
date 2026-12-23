/** The rules of a duel, stated as tests. Run with `npm test` (Node 22.18 or newer). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { Bot } from "../src/bot/bot.ts";
import { BOT_SKILLS } from "../src/bot/skills.ts";
import { Sim } from "../src/sim/sim.ts";
import { BITE, LINE, SLIME, WEB } from "../src/sim/tuning.ts";
import { spitAngles } from "../src/sim/weaver/attacks.ts";
import type { SimEvent } from "../src/sim/events.ts";
import type { Dir, RunStart } from "../src/sim/types.ts";

type Of<K extends SimEvent["type"]> = Extract<SimEvent, { type: K }>;

class Fight {
  readonly sim: Sim;
  seen: SimEvent[] = [];
  constructor(seed = 1, start: RunStart = {}) {
    this.sim = new Sim(seed, start);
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
    assert.fail(`condition never held (${this.sim.act}, ${this.sim.weaver.mode}, ${this.sim.larva.state})`);
  }
  all<K extends SimEvent["type"]>(k: K): Of<K>[] {
    return this.seen.filter((e): e is Of<K> => e.type === k);
  }
  /** Charges on the right wall and lets go. */
  fling(tension: number): void {
    this.hold(1, (s) => s.larva.state === "cling" && s.larva.tension >= tension);
    this.hold(0, (s) => s.larva.state !== "cling" && s.larva.state !== "fling");
  }
  /** Skips to a chosen moment of the fight, keeping the larva alive, and starts a clean log. */
  until(dir: Dir, cond: (s: Sim) => boolean): void {
    this.hold(dir, (s) => {
      s.larva.hp = s.larva.maxHp;
      s.larva.strainTime = 0;
      s.larva.slime = 0;
      s.thorns = [];
      s.lanterns = [];
      return cond(s);
    });
    this.seen = [];
  }
}

/** A duel on a chosen floor, just as she has settled. */
const awake = (floor = 0): Fight => {
  const f = new Fight(1, { floor, duel: true });
  f.hold(0, (s) => s.weaver.mode === "prowl");
  f.seen = [];
  return f;
};
/** She has only this attack, on this floor. */
const only = (floor: number, attack: "spit" | "drop" | "yank" | "weave"): Fight => {
  const f = awake(floor);
  f.sim.mind.queue = Array.from({ length: 50 }, () => attack);
  return f;
};

test("she sleeps until the first real blow", () => {
  const f = new Fight();
  for (let i = 0; i < 1200; i++) f.step(0);
  assert.equal(f.sim.act, "sleep");
  f.fling(0.25);
  assert.equal(f.sim.act, "sleep", "a slack fling does nothing");
  f.fling(0.9);
  assert.equal(f.sim.act, "fight");
  assert.equal(f.all("wake").length, 1);
});

test("holding the wall fills the line; a tighter line hits harder", () => {
  const damage = (tension: number): number => {
    const f = awake();
    f.sim.weaver.modeLength = 99;
    f.fling(tension);
    return f.all("hit")[0]?.damage ?? -1;
  };
  assert.equal(damage(LINE.TAUT + 0.02), 1);
  assert.equal(damage(LINE.FULL + 0.02), 2);
});

test("spit is answered by letting go first", () => {
  const f = only(0, "spit");
  f.until(1, (s) => s.weaver.mode === "spitWindup" && s.weaver.modeTime > 0.3 && s.larva.tension >= LINE.TAUT);
  f.hold(0, () => f.all("hit").length > 0);
  assert.equal(f.all("hit")[0]?.counter, true);
  assert.equal(f.sim.weaver.mode, "stagger");
  assert.equal(f.all("spit").length, 0);
});

test("a drop punishes staying and spares leaving", () => {
  const stay = only(1, "drop");
  stay.until(1, (s) => s.weaver.mode === "dropWindup" && s.larva.state === "cling");
  stay.hold(1, (s) => {
    s.larva.strainTime = 0; // not a test of grip
    return stay.all("land").length > 0;
  });
  assert.equal(stay.all("hurt")[0]?.by, "drop");
  assert.ok(stay.sim.larva.y < -12, "even right at the bottom of the wall");

  const go = only(1, "drop");
  go.until(1, (s) => s.weaver.mode === "dropWindup" && s.larva.state === "cling" && s.weaver.modeTime > 0.25);
  go.hold(-1, () => go.all("land").length > 0);
  assert.equal(go.all("hurt").length, 0);
  assert.equal(go.sim.exposed, true, "and leaves her open at the bottom");
});

test("flinging into bared claws hurts you, not her", () => {
  const f = only(1, "drop");
  f.until(1, (s) => s.weaver.mode === "dropWindup" && s.weaver.modeTime > 0.3 && s.larva.tension > 0.3);
  f.hold(0, () => f.all("hurt").length > 0);
  assert.equal(f.all("hurt")[0]?.by, "claws");
});

test("a yank is answered by holding on", () => {
  const yank = (): Fight => {
    const f = only(2, "yank");
    f.until(1, (s) => s.weaver.mode === "yankWindup" && s.larva.state === "cling" && s.weaver.modeTime > 0.2);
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
  f.sim.weaver.modeLength = 99;
  f.hold(1, () => f.all("slip").length > 0);
  assert.equal(f.sim.larva.hp, f.sim.larva.maxHp);
});

/** A quiet fight on the right wall, for trying one thing at a time. */
const quiet = (floor = 0): Fight => {
  const f = awake(floor);
  f.sim.weaver.modeLength = 99;
  f.until(1, (s) => s.larva.state === "cling" && s.larva.stateTime > 0.2);
  return f;
};
const wriggle = (f: Fight, until: (s: Sim) => boolean): void => {
  for (let i = 0; !until(f.sim) && i < 600; i++) f.step(Math.floor(i / 12) % 2 ? 1 : -1);
  assert.ok(until(f.sim), "wriggling never got there");
};

test("a thorn owns its wall: leave it, or lose a strand", () => {
  const meet = (dir: Dir): Fight => {
    const f = quiet();
    f.sim.thorns.push({ id: 900, side: 1, y: f.sim.larva.y + 4, age: 0 });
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
    f.sim.bolts.push({ id: 900, x: l.x - 1, y: l.y, vx: 20, vy: 0, age: 0 });
    f.hold(1, () => f.all("slimed").length > 0);
    assert.equal(l.hp, l.maxHp);
    assert.equal(l.state, "air", "the shot takes you off the wall");
    f.sim.weaver.modeLength = 0.01;
    f.hold(0, () => f.all("reel").length > 0);
    return f;
  };
  const still = wrapped();
  still.hold(0, () => still.all("hurt").length > 0);
  assert.equal(still.all("hurt")[0]?.by, "reel");
  const free = wrapped();
  wriggle(free, (s) => s.larva.slime === 0);
  assert.equal(free.all("hurt").length, 0);
  assert.equal(free.all("tore")[0]?.by, "wriggle");
});

test("glued to a wall the line stretches past full, and tearing loose hits hardest", () => {
  const f = quiet();
  f.sim.patches.push({ id: 900, x: 10, y: f.sim.larva.y, side: 1, age: 1 });
  f.hold(1, (s) => s.larva.slime > 0);
  for (let i = 0; i < 30; i++) f.step(0);
  assert.equal(f.sim.larva.state, "cling", "letting go does nothing");
  f.hold(1, (s) => s.larva.overfill >= SLIME.OVERFULL - 1 + 0.1);
  assert.equal(f.all("slip").length, 0, "and your grip cannot slip");
  wriggle(f, (s) => s.larva.slime === 0);
  f.hold(0, () => f.all("hit").length > 0);
  assert.equal(f.all("hit")[0]?.damage, 3);
});

test("slime is armour: spikes take it instead of a strand", () => {
  const f = quiet();
  f.sim.patches.push({ id: 900, x: 10, y: f.sim.larva.y, side: 1, age: 1 });
  f.hold(1, (s) => s.larva.slime > 0);
  f.sim.thorns.push({ id: 901, side: 1, y: f.sim.larva.y + 3, age: 0 });
  f.hold(1, () => f.all("tore").length > 0);
  assert.equal(f.all("tore")[0]?.by, "spikes");
  assert.equal(f.all("shed").length, 1, "and the thorn goes with it");
  assert.equal(f.sim.larva.hp, f.sim.larva.maxHp);
});

test("a lantern: hold the soft side, mind the other, kick off hard to be mended", () => {
  const swingInto = (spike: Dir): Fight => {
    const f = quiet();
    f.sim.weaver.x = f.sim.weaver.vx = 0;
    f.hold(-1, (s) => s.larva.state === "air");
    const l = f.sim.larva;
    f.sim.lanterns.push({ id: 900, x: l.x - 4, y: l.y + 0.5, vy: 0, hover: l.y + 0.5, armour: spike, age: 0, sway: 0, shyTime: 0, roosting: false });
    f.hold(-1, (s) => s.larva.lanternId === 900 || f.all("hurt").length > 0);
    return f;
  };
  assert.equal(swingInto(1).all("hurt")[0]?.by, "spines", "spikes toward you");
  const f = swingInto(-1);
  assert.equal(f.all("latch").length, 1, "spikes the far side");
  f.sim.larva.hp = 2;
  const from = f.sim.larva.stateTime;
  f.hold(-1, (s) => s.larva.tension >= LINE.FULL);
  assert.ok(f.sim.larva.stateTime - from < 1.6, "it sinks, so the line fills fast");
  f.hold(0, () => f.all("burst").length > 0);
  assert.equal(f.sim.larva.hp, 3);
});

test("teeth: hold on as you hit her, and let go before her claws", () => {
  const bite = (letGoAt: number, out: Dir = 0): Fight => {
    const f = quiet(2);
    f.hold(1, (s) => s.larva.tension >= LINE.FULL);
    f.hold(0, (s) => s.larva.state === "fling");
    f.hold(-1, (s) => s.larva.state === "bite");
    f.hold(-1, (s) => s.weaver.mode !== "bitten" || s.weaver.modeTime > s.weaver.modeLength - letGoAt);
    f.hold(out, (s) => s.larva.state !== "bite");
    return f;
  };
  const wise = bite(BITE.CLAW_TELL / 2);
  assert.ok(wise.all("chew").length >= 3, "each moment longer does more");
  assert.equal(wise.all("hurt").length, 0);
  assert.equal(wise.all("claws").length, 1, "they are heard once, before they close");
  assert.equal(bite(-1).all("hurt")[0]?.by, "bite", "greed is raked off");
  assert.equal(bite(BITE.CLAW_TELL / 2, 1).all("hurt").length, 0, "pressing the other way is letting go");

  const small = quiet(1);
  small.hold(1, (s) => s.larva.tension >= LINE.FULL);
  small.hold(0, (s) => s.larva.state === "fling");
  small.hold(-1, () => small.all("hit").length > 0);
  assert.equal(small.sim.larva.state, "air", "no teeth before the first moult");
});

test("a thread of your own crosses the shaft at once, once a leap", () => {
  const tapTwice = (floor: number): Fight => {
    const f = quiet(floor);
    f.hold(0, (s) => s.larva.state === "air");
    f.sim.larva.x = 6;
    f.seen = [];
    for (const d of [-1, 0, -1] as Dir[]) for (let i = 0; i < 8; i++) f.step(d);
    return f;
  };
  assert.equal(tapTwice(2).all("zip").length, 0);
  const f = tapTwice(4);
  assert.equal(f.all("zip").length, 1);
  f.hold(-1, (s) => s.larva.state === "cling");
  assert.equal(f.sim.larva.side, -1);
});

test("clear skin: a full line held goes on filling, until it slips", () => {
  const f = quiet(6);
  f.hold(1, (s) => s.larva.overfill >= SLIME.OVERFULL - 1 + 0.05);
  assert.equal(f.all("slip").length, 0);
  f.hold(0, () => f.all("hit").length > 0);
  assert.equal(f.all("hit")[0]?.damage, 3);
  const greedy = quiet(6);
  greedy.hold(1, () => greedy.all("slip").length > 0);
});

test("her web leaves a way through, and a hard fling tears it at a price", () => {
  const f = only(6, "weave");
  f.until(1, () => f.all("weave").length > 0);
  const web = f.sim.barriers.filter((n) => n.kind === "web");
  assert.ok(web.length > 0);
  const open = 20 - web.reduce((n, b) => n + b.x1 - b.x0, 0);
  assert.ok(Math.abs(open - WEB.GAP) < 0.01);

  const caught = only(6, "weave");
  caught.until(1, (s) => s.weaver.mode === "weaveWindup" && s.weaver.modeTime > 0.4 && s.larva.tension >= LINE.TAUT);
  caught.hold(0, () => caught.all("hit").length > 0);
  assert.equal(caught.all("hit")[0]?.counter, true, "she is open while she strings it");

  const through = quiet(6);
  through.hold(1, (s) => s.larva.tension >= LINE.FULL);
  through.sim.barriers.push({ id: 900, kind: "web", age: 1, x0: -10, x1: 10, y: through.sim.larva.y + 7 });
  through.hold(0, () => through.all("hit").length > 0);
  assert.equal(through.all("tear").length, 1);
  assert.equal(through.all("hurt").length, 0);
  assert.equal(through.all("hit")[0]?.damage, 1, "a full hit has become a slight one");
});

test("nothing of hers takes the gap in her web away from you", () => {
  for (const floor of [6, 7]) {
    for (let seed = 1; seed <= 10; seed++) {
      const sim = new Sim(seed, { floor, duel: true });
      const bot = new Bot(BOT_SKILLS.good, seed);
      for (let i = 0; i < 120 * 50 && sim.floor === floor && sim.act === "fight"; i++) {
        sim.step(bot.decide(sim));
        const near = sim.barriers.some((n) => n.y > sim.larva.y);
        for (const e of sim.drain()) if (near && e.type === "windup") assert.equal(e.attack, "spit", `floor ${floor}, seed ${seed}`);
      }
    }
  }
});

test("half a leg gone, she changes her mind", () => {
  const f = awake(1);
  const leg = f.sim.targetLeg;
  f.sim.weaver.modeLength = 99;
  f.sim.weaver.legHp[leg] = f.sim.plan.legHp / 2 + 1;
  f.fling(LINE.TAUT + 0.02);
  assert.equal(f.all("half").length, 1);
  assert.equal(f.sim.mind.enraged, true);
});

test("she never says hold on when a thorn says leave", () => {
  for (const floor of [3, 4, 6, 7]) {
    for (let seed = 1; seed <= 12; seed++) {
      const sim = new Sim(seed, { floor, duel: true });
      const bot = new Bot(BOT_SKILLS.learning, seed);
      for (let i = 0; i < 120 * 60 && sim.floor === floor && sim.act === "fight"; i++) {
        sim.step(bot.decide(sim));
        const l = sim.larva;
        const yanked = sim.drain().some((e) => e.type === "windup" && e.attack === "yank");
        if (!yanked || l.state !== "cling" || l.lanternId) continue;
        const near = sim.thorns.filter((n) => n.side === l.side && n.y > l.y - 1.5 && n.y < l.y + 8);
        assert.equal(near.length, 0, `floor ${floor}, seed ${seed} at ${sim.time.toFixed(1)}s`);
      }
    }
  }
});

test("changing walls: a quick one is a leap, and under her drop so is a slow one", () => {
  const swap = (gap: number, dropping: boolean): Fight => {
    const f = dropping ? only(0, "drop") : quiet(0);
    f.until(1, (s) => s.larva.state === "cling" && s.larva.tension > LINE.TAUT && (!dropping || s.weaver.mode === "dropWindup"));
    for (let i = 0; i < gap; i++) f.step(0);
    for (let i = 0; i < 6; i++) f.step(-1);
    return f;
  };
  assert.equal(swap(4, false).all("leap").length, 1);
  assert.equal(swap(9, false).all("leap").length, 0, "in the open a fling is a fling");
  assert.equal(swap(9, true).all("leap").length, 1);
  assert.equal(swap(16, true).all("leap").length, 0);
});

test("gently, her claws take longer to close too", () => {
  assert.ok(new Sim(1, { difficulty: "gentle" }).clawTell > new Sim(1).clawTell * 1.2);
});

test("where a volley is shown to go is where it goes", () => {
  const f = only(5, "spit");
  f.until(1, (s) => s.weaver.mode === "spitWindup" && s.weaver.aimLocked);
  let shown: number[] = [];
  f.hold(0, (s) => {
    if (s.weaver.mode === "spitWindup") shown = spitAngles(s);
    return s.bolts.length > 0;
  });
  assert.equal(shown.length, 3);
  f.sim.bolts.forEach((b, i) => assert.ok(Math.abs(Math.atan2(b.vy, b.vx) - (shown[i] as number)) < 0.06));
});
