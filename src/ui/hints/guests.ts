/** The two or three words about whoever you have just met. Each is said until you have got past two of them, and again if one catches you out. */
import type { Sim } from "../../sim/sim.ts";
import { GUESTS, LINE } from "../../sim/tuning.ts";
import type { Guest, GuestKind, GuestOf, Hurt } from "../../sim/types.ts";

/** How many of each it takes. */
const TIMES = 2;
/** How far above you they are your business, and how far below you are done with them. */
const NEAR = 13;
const PAST = 3;

/** On a wall, with the line in your hands. Nothing said is nothing to do. */
type Words<K extends GuestKind> = (g: GuestOf<K>, sim: Sim) => string;

const taut = (sim: Sim): boolean => sim.larva.tension >= LINE.TAUT;
const full = (sim: Sim): boolean => sim.larva.tension >= LINE.FULL;
const throwIt = (sim: Sim): string => (taut(sim) ? "let go" : "keep holding");

/** Steam, or something he would sooner eat, or somebody with scissors. */
const seenTo = (sim: Sim): boolean => sim.guests.some((n) => !n.gone && ((n.kind === "kettle" && n.mood === "whistles") || ((n.kind === "sheet" || n.kind === "shears") && n.y > sim.larva.y + 1 && n.y < sim.larva.y + 13)));
/** The boy is on his way to it, and will be there before it blows. */
const answered = (g: GuestOf<"kettle">, sim: Sim): boolean =>
  sim.guests.some((n) => n.kind === "bellhop" && !n.gone && n.mood === "comes" && Math.hypot(n.x - g.x, n.y - g.y) / GUESTS.BELLHOP.SPEED < GUESTS.KETTLE.WHISTLE - g.clock);
/** Somebody he has to be polite to. */
const colonel = (g: GuestOf<"maitre">, sim: Sim): GuestOf<"snail"> | undefined => sim.guests.find((n): n is GuestOf<"snail"> => n.kind === "snail" && !n.gone && n.y > sim.larva.y - 2 && Math.abs(n.y - g.y) < 12);

const WORDS: { readonly [K in GuestKind]?: Words<K> } = {
  // It says that it opens if you pull. In the Cellar it opens if they do.
  gate: (g, sim) => (g.open > 0.9 && full(sim) ? "let go" : sim.way.slack ? "let them pull" : "pull: it opens"),
  sheet: (g) => (g.cut > 0 ? "keep cutting" : "a tight line cuts"),
  cloth: (g) => (g.cut > 0 ? "keep cutting" : "a tight line cuts"),
  // On the line he is yours to shake off, unless there is somebody about who will see to it for you.
  silverfish: (g, sim) => (!g.on || !taut(sim) ? "" : seenTo(sim) ? "keep holding" : "let go: shake it off"),
  // With a sheet in reach of her she is on your side, whatever she thinks.
  shears: (g, sim) => (sim.guests.some((n) => n.kind === "silverfish" && n.on && !n.gone) ? "hold: she wants him" : sim.guests.some((n) => n.kind === "sheet" && !n.gone && Math.abs(n.y - g.y) < 5) ? "hold: she'll cut it" : g.blades > 0 ? "let go, or go slack" : throwIt(sim)),
  bellhop: (g, sim) => (g.mood === "rings" ? (taut(sim) ? "throw him" : "pull tight") : ""),
  kettle: (g, sim) => (g.mood !== "whistles" ? "" : answered(g, sim) ? "hold: he'll get it" : "let go"),
  lodger: (g, { larva: l }) => (g.swings > 0 ? "after them" : g.awake && g.bite > 0 && g.side === l.side ? "let go" : ""),
  maitre: (g, sim) => (g.mood === "folds" || colonel(g, sim)?.fuss ? throwIt(sim) : colonel(g, sim) ? "start the Colonel" : "move, then stop"),
  chandelier: (g, sim) => (g.beat === 2 && taut(sim) ? "go" : g.beat === 1 ? "two" : "one"),
  cradles: () => "softly: let go early",
  sleeper: (g) => (g.awake ? "let go" : "softly past"),
  longGuest: (g) => (g.awake ? "wait for the last slipper" : ""),
  letter: (g, { larva: l }) => (g.side === l.side && g.light !== "dark" ? "let go" : "")
};
const CAUGHT: { readonly [H in Hurt]?: GuestKind } = {
  bellhop: "bellhop", shears: "shears", lodger: "lodger", maitre: "maitre", slippers: "longGuest", woken: "sleeper", steam: "kettle", chandelier: "chandelier", sign: "letter", shut: "gate"
};

export class Acquaintance {
  private readonly left = new Map<GuestKind, number>();
  /** Those you have been near and are not yet past. */
  private readonly near = new Map<number, GuestKind>();

  /** One of them got you: it was not understood after all. */
  caught(by: Hurt): void {
    const kind = CAUGHT[by];
    if (kind) this.left.set(kind, TIMES);
  }

  /** Whatever there is to say about the nearest of those you do not know yet. */
  about(sim: Sim): string {
    const { larva: l } = sim;
    let next: Guest | null = null;
    for (const g of sim.guests) {
      const up = g.y - l.y;
      if (up > NEAR || g.gone) continue;
      if (up < -PAST) {
        if (this.near.delete(g.id)) this.left.set(g.kind, this.needs(g.kind) - 1);
        continue;
      }
      this.near.set(g.id, g.kind);
      if (up > -1.5 && this.needs(g.kind) > 0 && WORDS[g.kind] && (!next || g.y < next.y)) next = g;
    }
    return next ? say(next, sim) : "";
  }

  private needs(kind: GuestKind): number {
    return this.left.get(kind) ?? TIMES;
  }
}

function say<K extends GuestKind>(g: GuestOf<K>, sim: Sim): string {
  return (WORDS[g.kind as K] as Words<K> | undefined)?.(g, sim) ?? "";
}

/** Whether something across the shaft would stop you if you let go now, so that nobody tells you to. */
export const shutAbove = ({ guests, larva: l }: Sim): boolean =>
  guests.some((g) => {
    const up = g.y - l.y;
    if (g.gone || up < 0 || up > 14) return false;
    if (g.kind === "gate") return g.open < 0.9;
    if (g.kind === "sheet" || (g.kind === "cloth" && g.started)) return true;
    if (g.kind === "chandelier") return g.beat !== 2;
    return g.kind === "longGuest" && g.awake && g.clock > GUESTS.LONG.WARN * 0.5;
  });
