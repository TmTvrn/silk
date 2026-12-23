/** The hotel: its maps, its landings, what is kept and how it ends. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { route } from "../scripts/routes.ts";
import { Bot } from "../src/bot/bot.ts";
import { BOT_SKILLS } from "../src/bot/skills.ts";
import { COLUMNS, FLOORS, MOULT_FLOORS, COCOONS_PER_FLOOR, STRANDS_BY_INSTAR } from "../src/sim/floors.ts";
import { Sim } from "../src/sim/sim.ts";
import { FINALE } from "../src/sim/tuning.ts";
import type { SimEvent } from "../src/sim/events.ts";
import type { Dir, RunStart } from "../src/sim/types.ts";
import { FLOOR_STORY, FREED, MOULT } from "../src/story/story.ts";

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
  for (const f of FLOORS) {
    for (const row of [...f.climbMap, ...f.duelMap]) assert.match(row, /^[.#=<>o*@()[\]]{10}$/, f.name);
    assert.equal(f.climbMap.join("").split("@").length - 1, COCOONS_PER_FLOOR, `${f.name}: three to free`);
    assert.doesNotMatch(f.duelMap.join(""), /[#=@]/, `${f.name}: she needs the room`);
    for (const row of f.climbMap) {
      if (!/[#=]/.test(row)) continue;
      const gaps = row.split(/[#=]+/).map((g) => g.length);
      if (row.includes("=")) assert.ok(COLUMNS - row.split("=").length + 1 >= 3, `${f.name}: ${row}`);
      else assert.ok(Math.max(...gaps) >= 3, `${f.name}: no way through ${row}`);
    }
  }
});

test("there is a way up every climb without a scratch, taking everyone with you", () => {
  FLOORS.forEach((f, floor) => {
    const r = route(floor, 7, 60, true);
    assert.ok(r.clean, `${f.name}: only ${(100 * r.reached).toFixed(0)}% of the way`);
    assert.equal(r.freed, COCOONS_PER_FLOOR, f.name);
  });
});

test("the story fits the hotel", () => {
  assert.equal(FLOOR_STORY.length, FLOORS.length);
  assert.equal(FREED.length, FLOORS.length * COCOONS_PER_FLOOR);
  assert.equal(MOULT.length, MOULT_FLOORS.length + 1);
  assert.equal(STRANDS_BY_INSTAR.length, MOULT_FLOORS.length + 1);
});

test("a blow wakes her, and she runs for the first landing; taking hold of a wall starts the climb", () => {
  const sim = new Sim(1);
  play(sim, (s) => (s.larva.tension > 0.9 ? 0 : s.larva.state === "fling" ? 0 : 1), (_, e) => e.some((n) => n.type === "wake"), 30);
  play(sim, () => 0, (_, e) => e.some((n) => n.type === "floor" && n.floor === 0), 30);
  for (let i = 0; i < 1200; i++) sim.step(0);
  assert.equal(sim.phase, "rest", "she waits as long as you like");
  play(sim, () => 1, (_, e) => e.some((n) => n.type === "climb"), 5);
});

test("a leg a floor: she flees, you mend, and some landings change you", () => {
  FLOORS.slice(0, -1).forEach((_, floor) => {
    const { sim, bot } = finish({ floor });
    assert.equal(sim.legsLeft, 7 - floor);
    const was = sim.larva.instar;
    const seen = play(sim, (s) => bot.decide(s), (_s, e) => e.some((n) => n.type === "floor"), 20);
    const grew = (MOULT_FLOORS as readonly number[]).includes(floor + 1);
    assert.equal(seen.some((e) => e.type === "moult"), grew);
    assert.equal(sim.larva.instar, was + (grew ? 1 : 0));
    assert.equal(sim.larva.hp, sim.larva.maxHp);
  });
});

test("letting go on a climb carries you up your line; beams stop you", () => {
  const sim = new Sim(1, { floor: 0 });
  sim.begin("climb");
  play(sim, () => 1, (s) => s.larva.tension > 0.85, 20);
  sim.barriers = [];
  const from = sim.landing;
  const seen = play(sim, () => 0, (s, e) => e.some((n) => n.type === "soar") && s.larva.state === "air", 5);
  assert.ok(from - sim.landing > 12, `rose only ${(from - sim.landing).toFixed(1)}`);
  assert.ok(seen.every((e) => e.type !== "hurt"));

  play(sim, () => 1, (s) => s.larva.tension > 0.85, 20);
  sim.barriers = [{ id: 900, kind: "beam", age: 0, x0: -10, x1: 10, y: sim.larva.y + 5 }];
  const hit = play(sim, () => 0, (_, e) => e.some((n) => n.type === "hurt"), 5);
  assert.ok(hit.some((e) => e.type === "hurt" && e.by === "barrier"));

  play(sim, () => 1, (s) => s.larva.state === "cling" && s.larva.invulnerable <= 0, 20);
  sim.larva.tension = 0.3;
  assert.equal(sim.act, "fight");
  sim.barriers = [{ id: 901, kind: "web", age: 9, x0: -10, x1: 10, y: sim.larva.y + 2 }];
  const caught = play(sim, () => 0, (_, e) => e.some((n) => n.type === "hurt"), 5);
  assert.ok(caught.some((e) => e.type === "hurt" && e.by === "web"), "and her webs are told apart from them");
});

test("on some climbs you cannot just hang there", () => {
  const hang = (floor: number): SimEvent[] => {
    const sim = new Sim(1, { floor });
    sim.begin("climb");
    return play(sim, (s) => {
      s.barriers = [];
      s.brood = [];
      s.lanterns = [];
      return 0;
    }, (s) => s.phase === "duel" || s.larva.state === "dead", 60);
  };
  assert.ok(hang(2).some((e) => e.type === "hurt" && e.by === "lift"));
  assert.ok(hang(1).every((e) => e.type !== "hurt"));
});

test("whoever you free stays free, and gives you their thread", () => {
  const sim = new Sim(1, { floor: 2, freed: [6] });
  sim.begin("climb");
  play(sim, () => 0, (s) => s.cocoons.length > 0, 60);
  const one = sim.cocoons[0];
  assert.ok(one);
  assert.equal(one.id, 6);
  assert.equal(one.open, true, "gone since last time");
  one.open = false;
  sim.larva.hp = 1;
  one.x = sim.larva.x;
  one.y = sim.larva.y;
  const seen = play(sim, () => 0, (_, e) => e.some((n) => n.type === "freed"), 1);
  assert.ok(seen.some((e) => e.type === "mend"));
  assert.deepEqual(sim.freed, [6]);
});

test("ways to climb: gentler, or by a single strand", () => {
  assert.equal(new Sim(1, { floor: 4, difficulty: "gentle" }).larva.maxHp, 6);
  assert.equal(new Sim(1, { floor: 4, difficulty: "true" }).larva.maxHp, 4);
  assert.equal(new Sim(1, { floor: 4, difficulty: "bare" }).larva.maxHp, 1);
});

test("two endings: let go, or do not", () => {
  const hang = (): Sim => {
    const { sim } = finish({ floor: 7 });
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

test("the same seed and inputs give the same climb", () => {
  const run = (): string => {
    const sim = new Sim(42, { floor: 5 });
    const bot = new Bot(BOT_SKILLS.good, 9);
    for (let i = 0; i < 7000; i++) {
      sim.step(bot.decide(sim));
      sim.drain();
    }
    return JSON.stringify([sim.larva, sim.weaver, sim.stats]);
  };
  assert.equal(run(), run());
});

test("nobody gets stuck, and practice pays", () => {
  const falls = (name: keyof typeof BOT_SKILLS): number => {
    let lost = 0;
    FLOORS.forEach((f, floor) => {
      for (let seed = 1; seed <= 8; seed++) {
        const sim = new Sim(seed * 31, { floor });
        const bot = new Bot(BOT_SKILLS[name], seed);
        let i = 0;
        for (; i < 120 * 240 && sim.floor === floor && sim.act !== "lost" && sim.act !== "finale"; i++) {
          sim.step(bot.decide(sim));
          sim.drain();
        }
        assert.ok(i < 120 * 240, `${name} is stuck on ${f.name}, seed ${seed}: ${sim.phase}/${sim.weaver.mode}/${sim.larva.state}`);
        if (sim.act === "lost") lost++;
      }
    });
    return lost / (8 * FLOORS.length);
  };
  const masher = falls("masher");
  const novice = falls("novice");
  const expert = falls("expert");
  assert.ok(expert < 0.15, `an expert falls ${expert}`);
  assert.ok(novice > expert && novice < 0.6, `a first-timer falls ${novice}`);
  assert.ok(masher > novice, `mashing falls ${masher}`);
});
