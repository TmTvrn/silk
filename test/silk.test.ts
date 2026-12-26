/** The few things that are hard to notice by playing: a climb nobody can finish, an ending out of reach, a record lost. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { route } from "../scripts/routes.ts";
import { Progress } from "../src/app/progress.ts";
import { Bot } from "../src/bot/bot.ts";
import { BOT_SKILLS } from "../src/bot/skills.ts";
import { Save } from "../src/save/save.ts";
import { COLUMNS, FLOORS, SIBLINGS, livingOn, plansFor } from "../src/sim/floors.ts";
import { MARKS } from "../src/sim/guests/guests.ts";
import { Sim } from "../src/sim/sim.ts";
import { FINALE } from "../src/sim/tuning.ts";
import type { SimEvent } from "../src/sim/events.ts";
import type { Dir, RunStart } from "../src/sim/types.ts";

const play = (sim: Sim, dir: (s: Sim) => Dir, until: (s: Sim, seen: SimEvent[]) => boolean, seconds = 200): SimEvent[] => {
  const seen: SimEvent[] = [];
  for (let i = 0; i < seconds * 120; i++) {
    sim.step(dir(sim));
    seen.push(...sim.drain());
    if (until(sim, seen)) return seen;
  }
  assert.fail(`never got there: ${sim.act}/${sim.phase}/${sim.weaver.mode}`);
};
/** Leaves her last leg by a thread and lets the best bot finish. */
const finish = (start: RunStart): { sim: Sim; bot: Bot } => {
  const sim = new Sim(3, { ...start, duel: true });
  sim.weaver.legHp[sim.targetLeg] = 1;
  const bot = new Bot(BOT_SKILLS.expert, 3);
  const { floor } = sim;
  play(sim, (s) => {
    s.larva.hp = s.larva.maxHp;
    return bot.decide(s);
  }, (s) => s.floor !== floor || s.act === "finale");
  return { sim, bot };
};

test("the maps are drawn right", () => {
  for (const f of [...FLOORS, ...plansFor("late")]) {
    for (const row of f.duelMap) assert.match(row, /^[.<>o*()[\]B]{10}$/, `${f.name}: she needs the room`);
    for (const { map, who } of f.ascents) {
      for (const row of map) {
        assert.ok(row.length === COLUMNS && [...row].every((c) => ".#=<>o*@()[]{}".includes(c) || c in MARKS), `${f.name}: ${row}`);
        if (!/[#=]/.test(row)) continue;
        const gaps = row.split(/[#=]+/).map((g) => g.length);
        if (row.includes("=")) assert.ok(COLUMNS - row.split("=").length + 1 >= 3, `${f.name}: ${row}`);
        else assert.ok(Math.max(...gaps) >= 3, `${f.name}: no way through ${row}`);
      }
      assert.equal(map.join("").split("@").length - 1, who.length, `${f.name}: everyone has a number`);
    }
  }
  // Everybody is still on their own floor after hours, wherever they have got to on it.
  plansFor("late").forEach((f, i) => assert.deepEqual([...f.ascents.flatMap((a) => a.who), ...f.also].sort((a, b) => a - b), [...livingOn(i)].sort((a, b) => a - b), f.name));
  const all = FLOORS.flatMap((_, f) => livingOn(f));
  assert.deepEqual([...all].sort((a, b) => a - b), Array.from({ length: SIBLINGS }, (_, i) => i), "and nobody shares one");
});

test("there is a way up every climb without a scratch, taking everyone with you", () => {
  FLOORS.forEach((f, floor) => f.ascents.forEach((way, ascent) => {
    const r = route(floor, ascent, 7, 110, true);
    assert.ok(r.clean, `${f.name} ${ascent + 1}: only ${(100 * r.reached).toFixed(0)}% of the way`);
    assert.equal(r.freed, way.who.length, `${f.name} ${ascent + 1}`);
  }));
});

test("she carries nobody up who never pulls", () => {
  const sim = new Sim(5, { floor: 2, ascent: 0, awake: true });
  play(sim, () => 1, (s) => s.phase === "climb", 10);
  // Straight off the wall again, and then nothing at all.
  play(sim, (s) => (s.larva.state === "cling" ? -1 : 0), () => sim.shaft.idle > 8, 20);
  const at = sim.scroll;
  play(sim, () => 0, (s) => s.shaft.idle > 12);
  assert.ok(sim.scroll - at < 0.5, "she went on without you");
  play(sim, () => 1, (s) => s.larva.state === "cling" && s.larva.tension > 0.6);
  play(sim, (s) => (s.larva.state === "cling" ? -1 : 0), (s) => s.shaft.idle > 2);
  assert.ok(sim.scroll - at > 3, "she did not go on when you pulled");
});

test("two endings: let go, or do not", () => {
  const hang = (): Sim => {
    const { sim } = finish({ floor: FLOORS.length - 1 });
    play(sim, () => 1, (s) => s.weaver.mode === "hang" && s.weaver.modeTime > 0.5, 30);
    return sim;
  };
  const held = hang();
  for (let i = 0; i < 1200; i++) held.step(0);
  assert.equal(held.act, "finale", "nothing happens until you have hold of her");
  held.step(1);
  for (let i = 0; i < 240; i++) held.step(0);
  assert.equal(held.weaver.mode, "hang", "a brush of the thumb is not an answer");
  const since = held.weaver.modeTime;
  play(held, () => 1, (s) => s.weaver.modeTime > since + FINALE.MEANT_TIME + 0.1, 20);
  const go = play(held, () => 0, (s) => s.act === "won", 60);
  assert.ok(go.some((e) => e.type === "won" && !e.kept));
  const stay = play(hang(), () => 1, (s) => s.act === "won", FINALE.KEEP_TIME + 40);
  assert.ok(stay.some((e) => e.type === "won" && e.kept));
});

test("nobody gets stuck, and practice pays", () => {
  /** How often it is hurt and how often it falls, over every climb and every duel. */
  const falls = (name: keyof typeof BOT_SKILLS): { hurts: number; lost: number } => {
    const all = { hurts: 0, lost: 0 };
    const go = (start: RunStart & { floor: number }, seed: number): void => {
      const sim = new Sim(seed * 31, { ...start, awake: true });
      const bot = new Bot(BOT_SKILLS[name], seed);
      const { floor, ascent } = sim;
      let i = 0;
      for (; i < 120 * 200 && sim.floor === floor && sim.ascent === ascent && (start.duel || sim.phase !== "duel") && sim.act !== "lost" && sim.act !== "finale"; i++) {
        sim.step(bot.decide(sim), bot.up);
        sim.drain();
      }
      assert.ok(i < 120 * 200, `${name} is stuck on ${sim.plan.name}, seed ${seed}: ${sim.phase}/${sim.weaver.mode}/${sim.larva.state}`);
      if (sim.act === "lost") all.lost++;
      all.hurts += sim.stats.hurts;
    };
    FLOORS.forEach((f, floor) => {
      f.ascents.forEach((_, ascent) => go({ floor, ascent }, 1));
      if (f.leg !== null) for (let seed = 1; seed <= 4; seed++) go({ floor, ascent: f.ascents.length - 1, duel: true }, seed);
    });
    return all;
  };
  const novice = falls("novice");
  const expert = falls("expert");
  assert.ok(expert.lost <= 4, `an expert falls ${expert.lost} times`);
  assert.ok(novice.lost > expert.lost && novice.hurts > expert.hurts * 1.5, `a first-timer falls ${novice.lost} times, hurt ${novice.hurts} to ${expert.hurts}`);
});

/** A window that is only as much of one as these need. Everything put down in one is heard in the others. */
const shelf = new Map<string, string>();
const ears: ((e: { key: string; newValue: string }) => void)[] = [];
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => shelf.get(k) ?? null,
    setItem: (k: string, v: string) => void shelf.set(k, v)
  },
  addEventListener: (type: string, f: (e: { key: string; newValue: string }) => void) => {
    if (type === "storage") ears.push(f);
  }
});
const tell = (): void => {
  for (const [key, newValue] of shelf) for (const f of ears) f({ key, newValue });
};
const open = (): Save => {
  const s = new Save(false);
  s.listen(() => undefined);
  return s;
};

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
