/**
 * Looks for a way up each climb without a scratch, by trying many players at once
 * and keeping the most promising. If it cannot find one, neither can anyone.
 *   node scripts/routes.ts [floor] [players kept, 60]        (Node 22.18 or newer)
 */
import { FLOORS } from "../src/sim/floors.ts";
import { Rng } from "../src/sim/rng.ts";
import { Sim } from "../src/sim/sim.ts";
import type { Dir } from "../src/sim/types.ts";

/** Steps between decisions: 18 is nimble, 40 is a third of a second, a slow hand. */
const CHOICE = Number(process.env["CHOICE"] ?? 18);

/** What hands can ask for: either wall, neither, or up; and up the wall you are on. */
const HANDS: readonly (readonly [Dir, boolean])[] = [[-1, false], [0, false], [1, false], [0, true]];

const clone = (s: Sim): Sim => {
  s.events = [];
  const n = Object.setPrototypeOf(structuredClone(s), Sim.prototype) as Sim;
  Object.setPrototypeOf(n.rng, Rng.prototype);
  return n;
};

export interface Route {
  clean: boolean;
  seconds: number;
  freed: number;
  /** How far the best player got, 0 to 1. */
  reached: number;
}

/** `greedy` players go out of their way for the wrapped. */
export function route(floor: number, ascent: number, seed: number, keep: number, greedy: boolean): Route {
  const first = new Sim(seed, { floor, ascent });
  first.begin("climb");
  let crowd = [first];
  let reached = 0;
  for (let turn = 0; turn < 900; turn++) {
    const next: { s: Sim; score: number; key: string }[] = [];
    for (const s of crowd) {
      for (const [dir, up] of HANDS) {
        const n = clone(s);
        for (let i = 0; i < CHOICE; i++) n.step(dir, up);
        if (n.stats.hurts > 0 || n.larva.state === "dead") continue;
        if (n.phase !== "climb") return { clean: true, seconds: n.time, freed: n.freed.length, reached: 1 };
        const l = n.larva;
        reached = Math.max(reached, n.climbed);
        const missed = n.landing;
        const passed = n.cocoons.filter((c) => c.y < l.y - 6).length;
        next.push({
          s: n,
          score: -missed + l.tension * 9 - l.slime * 4 - l.strainTime * 4 + (greedy ? n.freed.length * 40 - passed * 30 : 0),
          key: `${Math.round(l.x / 2)}|${Math.round(l.y / 2)}|${l.state}|${Math.round(l.tension * 4)}|${Math.round(-missed / 4)}|${n.freed.length}`
        });
      }
    }
    if (next.length === 0) return { clean: false, seconds: turn * CHOICE / 120, freed: 0, reached };
    next.sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    crowd = [];
    for (const n of next) {
      if (seen.has(n.key)) continue;
      seen.add(n.key);
      crowd.push(n.s);
      if (crowd.length >= keep) break;
    }
  }
  return { clean: false, seconds: 999, freed: 0, reached };
}

if (import.meta.main ?? process.argv[1]?.endsWith("routes.ts")) {
  const only = process.argv[2] === undefined ? -1 : Number(process.argv[2]);
  const keep = Number(process.argv[3] ?? 60);
  FLOORS.forEach((floor, f) => {
    if (only >= 0 && only !== f) return;
    floor.ascents.forEach((way, a) => {
      const fast = route(f, a, 5, keep, false);
      const kind = route(f, a, 5, keep * 2, true);
      const say = (r: Route): string => (r.clean ? `clean in ${r.seconds.toFixed(0)}s` : `NO WAY FOUND past ${(100 * r.reached).toFixed(0)}%`);
      console.log(`${`${floor.name} ${a + 1}`.padEnd(16)} ${say(fast)}; taking everyone: ${say(kind)}, ${kind.freed} of ${way.who.length}`);
    });
  });
}
