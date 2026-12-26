/** Which attack comes next, how each one begins, and what it leaves in the shaft. */
import { clamp } from "../../shared/math.ts";
import type { Sim } from "../sim.ts";
import { ARENA, DROP, EMBRACE, SLACK, SPIT, WALTZ, WEB } from "../tuning.ts";
import type { Attack } from "../types.ts";
import { setWeaverMode } from "./state.ts";

export function chooseAttack(sim: Sim): Attack {
  const { larva: l, mind, plan, rng } = sim;
  // Her own web is enough to ask of anyone: nothing that takes away the gap until it has gone by.
  if (sim.barriers.some((n) => n.y > l.y - 2)) return "spit";
  const queued = mind.queue.shift();
  const thorny = thornComing(sim);
  if (queued) return queued === "yank" && thorny ? "spit" : queued;
  const moves = mind.enraged ? plan.angryMoves : plan.openingMoves;
  const has = (a: Attack): boolean => moves.includes(a);
  const options: Attack[] = l.slime > 0 && has("drop") ? ["drop"] : ["spit", "spit"];
  if (has("drop")) options.push("drop", "drop");
  if (has("yank") && !thorny && l.slime === 0) options.push("yank", "yank");
  if (has("weave") && l.slime === 0) options.push("weave", "weave");
  for (const own of ["slack", "waltz", "embrace"] as const) if (has(own) && l.slime === 0) options.push(own, own);
  // She prefers what you are inviting: a drop when you dangle under her.
  if (has("drop") && l.state === "air" && Math.abs(l.x - sim.weaver.x) < 4) options.push("drop");
  const fresh = options.filter((o) => o !== mind.lastAttack);
  return rng.pick(fresh.length > 0 && rng.next() < 0.75 ? fresh : options);
}

/** "Hold on" must never be the wrong answer: no yank with a thorn about to reach you. */
function thornComing({ larva: l, plan, patience, thorns }: Sim): boolean {
  const reach = plan.yankWindup * patience * (plan.climbSpeed + plan.thornCrawl) + 3;
  return thorns.some((n) => n.side === l.side && n.y > l.y - 2 && n.y < l.y + reach);
}

/** Shows you what is coming. `again` when it is the next of several, which come quicker. */
export function windUp(sim: Sim, attack: Attack, again = false): void {
  const { weaver, larva, mind, plan } = sim;
  const k = sim.patience * (again ? 0.74 : 1);
  mind.lastAttack = attack;
  if (!again) mind.chain = chainOf(sim, attack);
  sim.emit({ type: "windup", attack });
  switch (attack) {
    case "spit":
      setWeaverMode(sim, "spitWindup", plan.spitWindup * k);
      break;
    case "drop":
      setWeaverMode(sim, "dropWindup", plan.dropWindup * k);
      break;
    case "yank":
      setWeaverMode(sim, "yankWindup", plan.yankWindup * k);
      break;
    case "weave":
      mind.weaveFrom = weaver.x > 0 ? 1 : -1;
      setWeaverMode(sim, "weaveWindup", WEB.WINDUP * k);
      break;
    case "slack":
      setWeaverMode(sim, "slackWindup", SLACK.WINDUP * k);
      break;
    case "waltz":
      // She will not be hurried, and it would not be a waltz if she were.
      mind.weaveFrom = weaver.x > 0 ? -1 : 1;
      setWeaverMode(sim, "waltz", WALTZ.BEAT * 3 * WALTZ.BARS);
      break;
    case "embrace":
      mind.ringTo = sim.rng.next() < 0.5 ? 0 : Math.PI / 2;
      mind.ringSpin = sim.rng.next() < 0.5 ? -1 : 1;
      setWeaverMode(sim, "embraceWindup", EMBRACE.WINDUP * k);
  }
  weaver.aimX = attack === "drop" ? clamp(larva.x, -DROP.X_LIMIT, DROP.X_LIMIT) : larva.x;
  weaver.aimY = larva.y;
}

/** How many more of the same come straight after this one. */
function chainOf({ phase, mind, plan }: Sim, attack: Attack): number {
  if (attack === "spit" && phase === "duel") return plan.spitChain - 1;
  if (attack === "drop" && mind.enraged) return plan.dropChain - 1;
  return 0;
}

/** Which way each shot of the next volley goes, from where she is aiming now. */
export function spitAngles({ weaver: w, mouth: m, phase, plan }: Sim): number[] {
  const base = Math.atan2(w.aimY - m.y, w.aimX - m.x);
  const shots = phase === "climb" ? 1 : plan.spitShots;
  return Array.from({ length: shots }, (_, i) => base + (i - (shots - 1) / 2) * plan.spitSpread);
}

export function spitVolley(sim: Sim): void {
  const { mouth: m } = sim;
  for (const a of spitAngles(sim)) {
    sim.bolts.push({ id: sim.newId(), x: m.x, y: m.y, vx: Math.cos(a) * SPIT.SPEED, vy: Math.sin(a) * SPIT.SPEED, age: 0 });
  }
  sim.emit({ type: "spit", x: m.x, y: m.y });
}

/** Barbed thread from wall to wall, with one way through that is not where you are. */
export function stringWebs(sim: Sim): void {
  const { larva: l, weaver: w, barriers } = sim;
  const wall = ARENA.HALF_WIDTH;
  let last = l.x < -3 ? -1 : l.x > 3 ? 1 : 0;
  for (let i = 0; i < sim.plan.webs; i++) {
    last = sim.rng.pick([-1, 0, 1].filter((g) => g !== last));
    const gap = last * (wall - WEB.GAP / 2);
    const y = w.y - 1.2 + i * WEB.SPACING;
    const x0 = gap - WEB.GAP / 2;
    const x1 = gap + WEB.GAP / 2;
    if (x0 > -wall + 0.5) barriers.push({ id: sim.newId(), kind: "web", age: 0, x0: -wall, x1: x0, y });
    if (x1 < wall - 0.5) barriers.push({ id: sim.newId(), kind: "web", age: 0, x0: x1, x1: wall, y });
    sim.emit({ type: "weave", y, gap });
  }
}

/** She has caught you: now she only has to wind you in. */
export function startReel(sim: Sim): void {
  sim.emit({ type: "reel" });
  setWeaverMode(sim, "reel");
}
