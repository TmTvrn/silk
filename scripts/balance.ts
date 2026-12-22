/**
 * Plays the fight with bots of five skill levels and prints how it went.
 *   node scripts/balance.ts [fights per skill]        (Node 22.18 or newer)
 */
import { Bot, SKILLS } from "../src/sim/bot.ts";
import { Sim } from "../src/sim/sim.ts";

const FIGHTS = Number(process.argv[2] ?? 300);
const LIMIT = 120 * 600;

const at = (xs: number[], p: number): string =>
  xs.length ? (xs.toSorted((a, b) => a - b)[Math.floor(p * (xs.length - 1))] ?? 0).toFixed(0) : "-";

for (const [name, skill] of Object.entries(SKILLS)) {
  const wins: number[] = [];
  const losses: number[] = [];
  const legs: number[] = [];
  const hurtBy = new Map<string, number>();
  let stuck = 0;
  let flings = 0;
  let hits = 0;
  let counters = 0;
  let gums = 0;
  let bursts = 0;
  for (let seed = 1; seed <= FIGHTS; seed++) {
    const sim = new Sim(seed);
    const bot = new Bot(skill, seed * 77 + 5);
    let i = 0;
    while (sim.scene !== "won" && sim.scene !== "lost" && i++ < LIMIT) {
      sim.step(bot.decide(sim));
      sim.drain();
    }
    if (sim.scene === "won") wins.push(sim.stats.time);
    else if (sim.scene === "lost") {
      losses.push(sim.stats.time);
      legs.push(8 - sim.legsLeft);
    } else stuck++;
    flings += sim.stats.flings;
    hits += sim.stats.hits;
    counters += sim.stats.counters;
    gums += sim.stats.gums;
    bursts += sim.stats.bursts;
    for (const [k, n] of Object.entries(sim.stats.hurtBy)) hurtBy.set(k, (hurtBy.get(k) ?? 0) + n);
  }
  const hurts = [...hurtBy].map(([k, n]) => `${k} ${(n / FIGHTS).toFixed(1)}`).join("  ");
  console.log(
    `${name.padEnd(9)} wins ${((100 * wins.length) / FIGHTS).toFixed(0).padStart(3)}%  ` +
    `in ${at(wins, 0.1)}/${at(wins, 0.5)}/${at(wins, 0.9)}s  loses at ${at(losses, 0.5)}s with ${at(legs, 0.5)} legs taken  ` +
    `hits ${((100 * hits) / flings).toFixed(0)}% of flings  counters ${(counters / FIGHTS).toFixed(1)}  slimed ${(gums / FIGHTS).toFixed(1)}  lanterns ${(bursts / FIGHTS).toFixed(1)}  hurt by: ${hurts}` +
    (stuck ? `  STUCK ${stuck}` : "")
  );
}
