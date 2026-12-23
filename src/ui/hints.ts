/**
 * The thread's voice: the two or three gold words that say what your hands
 * should be doing. Each thing is spelled out until you have done it, and then
 * not again unless it catches you out.
 */
import type { Taught } from "../app/save.ts";
import { slideSpan } from "../sim/hazards/barriers.ts";
import type { Sim } from "../sim/sim.ts";
import { ARENA, DROP, FLING, LINE, SLIME } from "../sim/tuning.ts";
import type { SimEvent } from "../sim/events.ts";
import type { Attack, Hurt } from "../sim/types.ts";

/** What to do about each attack: [on a wall, in the air]. */
const ANSWER: Record<Exclude<Attack, "drop">, readonly [string, string]> = {
  spit: ["let go", "keep moving"], yank: ["hold on", "grab a wall"],
  weave: ["let go", "find the gap"]
};

/** Seconds before she lets herself fall that you are told which way to go. */
const SOON = 0.9;

export class Hints {
  on = true;
  /** Skills that need no more explaining, ever. Shared with the save. */
  learned: Record<Taught, boolean>;
  onLearn: () => void = () => undefined;
  /** How many more times each thing is worth spelling out. */
  private left = { spit: 2, drop: 2, yank: 2, weave: 2, thorn: 3, lantern: 2, beam: 4, lift: 1, hit: 4, bite: 2, zip: 2, clear: 2 };
  private pulled = false;
  /** Seconds you have been doing nothing in particular. */
  private idle = 0;
  private wasClear = false;
  /** This attack has already caught you, so its end is not a lesson learned. */
  private caught = false;
  /** The way out of this drop, once it has been said. */
  private out = "";
  /** The last attack she began. */
  private wound: Attack = "spit";

  constructor(learned: Record<Taught, boolean>) {
    this.learned = learned;
  }

  begin(): void {
    this.pulled = false;
    this.idle = 0;
  }

  /** Which way out: "leap" away from the wall you are on. */
  private leap(side: number): string {
    return side > 0 ? "←  leap" : "leap  →";
  }

  /** Which way is out from under her: the near side if there is room for you there. */
  private clear(sim: Sim): string {
    const w = sim.weaver;
    // She follows you, so going early is no use; and once told, you are not told otherwise.
    if (w.modeLength - w.modeTime > SOON) {
      this.out = "";
      return "";
    }
    if (this.out) return this.out;
    const aim = w.aimX;
    const near = sim.larva.x >= aim ? 1 : -1;
    const side = ARENA.HALF_WIDTH - near * aim > DROP.HALF_WIDTH + 1.2 ? near : -near;
    this.out = side < 0 ? "←  get clear" : "get clear  →";
    return this.out;
  }

  /** Whether letting go now would carry you into a beam. */
  static blocked(sim: Sim): boolean {
    const l = sim.larva;
    const w = sim.weaver;
    const rise = 12 + Math.max(0, l.tension + l.overfill - LINE.TAUT) * 42;
    return sim.barriers.some((n) => {
      const up = n.y - l.y;
      if (up < 0.6 || up > rise) return false;
      const x = l.x + (w.x - l.x) * (up / Math.max(1, w.y - l.y));
      const [x0, x1] = n.kind === "slide" ? slideSpan(n, up / 50) : [n.x0, n.x1];
      return x > x0 - 0.7 && x < x1 + 0.7;
    });
  }

  want(sim: Sim, dt: number, touch: boolean): string {
    const l = sim.larva;
    this.idle = l.state === "air" ? this.idle + dt : 0;
    const either = touch ? "hold either side" : "hold  ←  or  →";
    if (sim.act === "sleep") {
      if (l.state === "cling") {
        this.pulled = true;
        return l.tension >= LINE.FULL ? "let go" : "keep holding";
      }
      if (l.state === "fling" || l.state === "tumble") return "";
      if (l.side === 0 && Math.abs(l.vx) > 5) return "";
      return this.pulled ? "hold until it sings" : either;
    }
    // The two voices disagree here, and that is the story: no option turns it off.
    if (sim.act === "finale" && sim.weaver.mode === "hang" && sim.weaver.modeTime > 2.2) return "let go";
    if (!this.on || sim.act !== "fight" || l.state === "dead" || l.moult > 0) return "";

    // Slime comes first: nothing else you know how to do works until it is off.
    if (l.slime > 0) return touch ? "wriggle:  left, right" : "wriggle  ←  →";
    if (l.state === "bite") return this.left.bite > 0 && !this.learned.bite ? (sim.clawing ? "let go" : "keep holding") : "";
    const w = sim.windingUp;
    if (w && this.left[w] > 0 && l.state !== "fling" && (sim.phase === "duel" || l.state === "cling")) {
      return w === "drop" ? this.clear(sim) : ANSWER[w][l.state === "cling" ? 0 : 1];
    }
    if (l.state === "air") {
      const slow = sim.floor === 0 ? (sim.phase === "duel" ? 1.6 : 1.1) : 2.5;
      if (this.idle > slow && sim.weaver.mode !== "shift" && sim.weaver.mode !== "wake") return either;
      if (l.instar >= 2 && !this.learned.zip && sim.phase === "climb" && this.idle > 0.35) return l.x > 0 ? "tap twice  →" : "←  tap twice";
      return "";
    }
    if (l.state !== "cling") return "";
    // Not a moment to be told to let go.
    if (w === "yank" || w === "drop") return "";
    const full = l.tension >= LINE.FULL;
    if (l.lanternId) return this.left.lantern > 0 ? (full ? "let go" : "it sinks: hold on") : "";
    if (sim.lift && this.left.lift > 0 && sim.lift.y > l.y - 14 && l.tension >= LINE.TAUT && !Hints.blocked(sim)) return "let go";
    const thorn = sim.thorns.some((n) => n.side === l.side && n.y > l.y - 1 && n.y < l.y + 7);
    if (thorn && this.left.thorn > 0) return this.leap(l.side);
    if (sim.phase === "climb") {
      if (this.left.beam <= 0) return "";
      if (Hints.blocked(sim)) return l.strainTime > LINE.GRIP_TIME * 0.45 ? this.leap(l.side) : l.tension > LINE.TAUT * 0.7 ? "wait" : "keep holding";
      return full ? "let go" : "keep holding";
    }
    if (sim.phase !== "duel" || sim.weaver.mode === "enter") return "";
    if (l.instar >= 3 && !this.learned.clear && full) return l.tension + l.overfill >= SLIME.OVERFULL ? "let go" : "it goes on filling";
    if (this.left.hit > 0) return full ? "let go" : "keep holding";
    if (l.instar >= 1 && !this.learned.bite && full) return "let go, then hold";
    return "";
  }

  met(e: SimEvent, sim: Sim): void {
    const less = (k: keyof Hints["left"]): void => {
      this.left[k] = Math.max(0, this.left[k] - 1);
    };
    const learn = (k: Taught): void => {
      if (this.learned[k]) return;
      less(k);
      if (this.left[k] > 0) return;
      this.learned[k] = true;
      this.onLearn();
    };
    switch (e.type) {
      case "wind":
        this.wound = e.attack;
        this.caught = false;
        break;
      case "splat": less("spit"); break;
      case "slimed":
        // Caught by one: it was not understood after all.
        if (!e.wall) this.left.spit = Math.max(1, this.left.spit);
        break;
      case "slip": {
        // Held until the wall gave you up: the sound of a full line has not sunk in yet.
        const k = sim.phase === "duel" ? "hit" : "beam";
        this.left[k] = Math.max(2, this.left[k]);
        break;
      }
      case "land":
        if (!this.caught) less("drop");
        break;
      case "yank":
        if (e.held) less("yank");
        break;
      case "weave": less("weave"); break;
      case "hit":
        if (e.counter) less(this.wound);
        if (e.damage > 0 && sim.phase === "duel") less("hit");
        if (e.power >= SLIME.OVERFULL && sim.larva.instar >= 3) learn("clear");
        break;
      case "burst":
        if (e.fed) less("lantern");
        break;
      case "leap":
        if (sim.thorns.some((n) => n.side === e.side && Math.abs(n.y - e.y) < 9)) less("thorn");
        break;
      case "zip": learn("zip"); break;
      case "chew": learn("bite"); break;
      case "soar":
        this.wasClear = e.power > FLING.MIN_POWER + 0.3;
        break;
      case "cling":
        // Up, and on to a wall again without a scratch: that is the whole of climbing.
        if (this.wasClear) less("beam");
        this.wasClear = false;
        break;
      case "lift":
        if (!e.on) less("lift");
        break;
      case "hurt":
        this.wasClear = false;
        this.again(e.by);
        break;
      default: break;
    }
  }

  private again(by: Hurt): void {
    const k = by === "yank" ? "yank" : by === "thorn" ? "thorn" : by === "barrier" ? "beam" : by === "lift" ? "lift" : by === "drop" || by === "claws" ? "drop" : null;
    this.caught = true;
    if (k) this.left[k] = Math.max(2, this.left[k]);
  }
}
