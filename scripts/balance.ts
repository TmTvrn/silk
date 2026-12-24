/**
 * Plays the whole climb with bots of five skill levels and prints how each floor went.
 *   node scripts/balance.ts [tries per floor and skill] [skill]        (Node 22.18 or newer)
 * Every try starts at the landing, as a player does after losing.
 */
import { Bot } from "../src/bot/bot.ts";
import { BOT_SKILLS } from "../src/bot/skills.ts";
import { FLOORS } from "../src/sim/floors.ts";
import { Sim } from "../src/sim/sim.ts";

const TRIES = Number(process.argv[2] ?? 60);
const ONLY = process.argv[3];
const LIMIT = 120 * 300;

const mid = (xs: number[]): string =>
  xs.length ? ([...xs].sort((a, b) => a - b)[Math.floor(0.5 * (xs.length - 1))] ?? 0).toFixed(0) : "-";

for (const [name, skill] of Object.entries(BOT_SKILLS)) {
  if (ONLY && ONLY !== name) continue;
  console.log(`\n${name}`);
  let deaths = 0;
  let total = 0;
  FLOORS.forEach((floor, f) => {
    const up: number[] = [];
    const duel: number[] = [];
    let won = 0;
    let stuck = 0;
    let lostUp = 0;
    let freed = 0;
    let chews = 0;
    let counters = 0;
    const hurtBy = new Map<string, number>();
    for (let seed = 1; seed <= TRIES; seed++) {
      const sim = new Sim(seed * 31 + f, { floor: f });
      const bot = new Bot(skill, seed * 77 + f);
      let start = 0;
      let turned = 0;
      let i = 0;
      while (sim.floor === f && sim.act !== "lost" && sim.act !== "finale" && i++ < LIMIT) {
        sim.step(bot.decide(sim), bot.up);
        for (const e of sim.drain()) {
          if (e.type === "climb") start = sim.time;
          if (e.type === "duel") {
            turned = sim.time;
            up.push(sim.time - start);
          }
        }
      }
      if (sim.act === "lost") {
        if (!turned) lostUp++;
      } else if (i >= LIMIT) stuck++;
      else {
        won++;
        duel.push(sim.time - turned);
      }
      freed += sim.freed.length;
      chews += sim.stats.chews;
      counters += sim.stats.counters;
      for (const [k, n] of Object.entries(sim.stats.hurtBy)) hurtBy.set(k, (hurtBy.get(k) ?? 0) + n);
    }
    const rate = won / TRIES;
    deaths += rate > 0 ? 1 / rate - 1 : 99;
    total += (Number(mid(up)) || 0) + (Number(mid(duel)) || 0);
    console.log(
      `  ${floor.name.padEnd(14)} through ${(100 * rate).toFixed(0).padStart(3)}%  climb ${mid(up).padStart(3)}s  duel ${mid(duel).padStart(3)}s  ` +
      `lost climbing ${((100 * lostUp) / TRIES).toFixed(0).padStart(2)}%  freed ${(freed / TRIES).toFixed(1)}  chews ${(chews / TRIES).toFixed(1)}  counters ${(counters / TRIES).toFixed(1)}  ` +
      [...hurtBy].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(n / TRIES).toFixed(1)}`).join(" ") +
      (stuck ? `  STUCK ${stuck}` : "")
    );
  });
  console.log(`  whole climb: about ${deaths.toFixed(1)} deaths, ${(total / 60).toFixed(1)} minutes of clean play`);
}
