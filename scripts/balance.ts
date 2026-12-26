/**
 * Plays the whole way up with bots of five skill levels and prints how each climb and each duel went.
 *   node scripts/balance.ts [tries per floor and skill] [skill]        (Node 22.18 or newer)
 * Every climb is tried from its own landing, and every duel from the top of the last one, as after losing.
 */
import { Bot } from "../src/bot/bot.ts";
import { BOT_SKILLS } from "../src/bot/skills.ts";
import { FLOORS } from "../src/sim/floors.ts";
import { Sim } from "../src/sim/sim.ts";
import type { RunStart } from "../src/sim/types.ts";

const TRIES = Number(process.argv[2] ?? 60);
const ONLY = process.argv[3];
const LIMIT = 120 * 300;

const mid = (xs: number[]): string =>
  xs.length ? ([...xs].sort((a, b) => a - b)[Math.floor(0.5 * (xs.length - 1))] ?? 0).toFixed(0) : "-";

interface Tally {
  won: number;
  stuck: number;
  freed: number;
  chews: number;
  counters: number;
  slips: number;
  seconds: number[];
  hurtBy: Map<string, number>;
}

/** Plays one part of the way up, again and again. */
function tries(name: keyof typeof BOT_SKILLS, f: number, start: RunStart, over: (sim: Sim) => boolean): Tally {
  const t: Tally = { won: 0, stuck: 0, freed: 0, chews: 0, counters: 0, slips: 0, seconds: [], hurtBy: new Map() };
  for (let seed = 1; seed <= TRIES; seed++) {
    const sim = new Sim(seed * 31 + f, { floor: f, awake: true, ...start });
    const bot = new Bot(BOT_SKILLS[name], seed * 77 + f);
    let from = 0;
    let i = 0;
    while (!over(sim) && sim.act !== "lost" && i++ < LIMIT) {
      sim.step(bot.decide(sim), bot.up);
      if (sim.phase === "rest" && !over(sim)) from = sim.time;
      sim.drain();
    }
    if (over(sim)) {
      t.won++;
      t.seconds.push(sim.time - from);
    } else if (i >= LIMIT) t.stuck++;
    t.freed += sim.freed.length;
    t.chews += sim.stats.chews;
    t.counters += sim.stats.counters;
    t.slips += sim.stats.slips;
    for (const [k, n] of Object.entries(sim.stats.hurtBy)) t.hurtBy.set(k, (t.hurtBy.get(k) ?? 0) + n);
  }
  return t;
}

const each = (n: number): string => (n / TRIES).toFixed(1);

for (const name of Object.keys(BOT_SKILLS) as (keyof typeof BOT_SKILLS)[]) {
  if (ONLY && ONLY !== name) continue;
  console.log(`\n${name}`);
  let deaths = 0;
  let total = 0;
  const say = (what: string, t: Tally, more: string): void => {
    deaths += t.won > 0 ? TRIES / t.won - 1 : 99;
    total += Number(mid(t.seconds)) || 0;
    console.log(
      `  ${what.padEnd(20)} ${((100 * t.won) / TRIES).toFixed(0).padStart(3)}%  ${mid(t.seconds).padStart(3)}s  ${more}  ` +
      [...t.hurtBy].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${each(n)}`).join(" ") +
      (t.stuck ? `  STUCK ${t.stuck}` : "")
    );
  };
  FLOORS.forEach((floor, f) => {
    floor.ascents.forEach((_, ascent) => {
      const t = tries(name, f, { ascent }, (sim) => sim.phase === "duel" || sim.ascent !== ascent);
      say(`${floor.name} ${ascent + 1}`, t, `freed ${each(t.freed)}`);
    });
    const t = tries(name, f, { ascent: floor.ascents.length - 1, duel: true }, (sim) => sim.floor !== f || sim.act === "finale");
    say(`${floor.name} duel`, t, `chews ${each(t.chews)} counters ${each(t.counters)}`);
  });
  console.log(`  the whole way: about ${deaths.toFixed(1)} deaths, ${(total / 60).toFixed(1)} minutes of clean play`);
}
