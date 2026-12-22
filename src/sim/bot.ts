/**
 * A scripted player used to balance the fight. It sees the world `delay` seconds
 * late and misreads a tell with probability `slip`, so it can stand in for
 * anyone from a first-timer to an expert.
 */
import { ARENA, DROP, DT, LANTERN, LINE, SLIME, THORN } from "./tuning.ts";
import { Rng } from "./rng.ts";
import type { Sim } from "./sim.ts";
import type { Dir, LarvaState, WeaverMode } from "./types.ts";

export interface Skill {
  delay: number;
  slip: number;
  /** Waits with a full line for a tell to counter, instead of firing at once. */
  patience: number;
  /** Fires as soon as the line is this stretched. */
  greed: number;
  /** Seconds between wriggles. */
  tap: number;
}

export const SKILLS = {
  masher: { delay: 0.38, slip: 0.75, patience: 0, greed: 0.5, tap: 0.24 },
  novice: { delay: 0.33, slip: 0.38, patience: 0, greed: 0.62, tap: 0.2 },
  learning: { delay: 0.28, slip: 0.2, patience: 0.25, greed: 0.84, tap: 0.16 },
  good: { delay: 0.22, slip: 0.08, patience: 0.6, greed: 0.88, tap: 0.13 },
  expert: { delay: 0.17, slip: 0.02, patience: 0.9, greed: 0.88, tap: 0.11 }
} as const satisfies Record<string, Skill>;

interface Seen {
  mode: WeaverMode;
  wx: number;
  aimX: number;
  frac: number;
  exposed: boolean;
  state: LarvaState;
  x: number;
  tension: number;
  side: Dir;
  thorns: { id: number; side: Dir; y: number }[];
  lantern: { x: number; y: number; spike: Dir; shy: number } | null;
}

export class Bot {
  private log: Seen[] = [];
  private rng: Rng;
  private want: Dir = 1;
  private lastMode: WeaverMode = "sleep";
  private misread = false;
  private held = 0;
  /** Which thorns it has noticed, and which it has not. */
  private lastGum = 99;
  private startled = 0;
  private noticed = new Map<number, boolean>();
  private readonly skill: Skill;
  constructor(skill: Skill, seed: number) {
    this.skill = skill;
    this.rng = new Rng(seed ^ 0x9e3779b9);
  }

  decide(sim: Sim): Dir {
    const w = sim.weaver;
    const l = sim.larva;
    this.log.push({
      mode: w.mode, wx: w.x, aimX: w.aimX, frac: w.dur > 0 ? w.t / w.dur : 0, exposed: sim.exposed,
      state: l.state, x: l.x, tension: l.tension, side: l.side,
      thorns: sim.thorns.map((n) => ({ id: n.id, side: n.side, y: n.y })),
      lantern: sim.lanterns[0] ? { ...sim.lanterns[0] } : null
    });
    const lag = Math.round(this.skill.delay / DT);
    if (this.log.length > lag + 1) this.log.shift();
    const s = this.log[0] as Seen;

    // The finale only asks for one thing.
    if (sim.scene === "finale") return w.mode === "hang" && w.t > 1.9 && w.t < 2.4 ? 1 : 0;

    if (s.mode !== this.lastMode) {
      this.lastMode = s.mode;
      this.misread = this.rng.next() < this.skill.slip;
    }
    // Your own body is felt at once; only she is seen late.
    const clinging = l.state === "cling";
    if (l.gum > 0) {
      if (l.gumT < this.lastGum) this.startled = this.rng.next() < this.skill.slip ? 0.5 + this.rng.next() : 0;
      this.lastGum = l.gumT;
      const wait = this.skill.delay + this.startled;
      if (l.gumT < wait) return clinging ? l.side : 0;
      // Stuck to a wall with nothing coming, a patient player lets the line overfill.
      const calm = s.mode === "prowl" || s.mode === "spit" || s.mode === "stagger" || s.mode === "yankWind";
      if (clinging && calm && this.skill.patience >= 0.6 && l.gum <= 2 && l.extra < SLIME.EXTRA * 0.6) return l.side;
      const beat = Math.floor((l.gumT - wait) / this.skill.tap) % 2;
      return ((beat ? 1 : -1) * (l.side || 1)) as Dir;
    }
    /** Distance to the nearest noticed thorn coming down a wall, or a long way. */
    const above = (side: Dir): number => {
      let near = 99;
      for (const n of s.thorns) {
        if (!this.noticed.has(n.id)) this.noticed.set(n.id, this.rng.next() >= this.skill.slip * 0.8);
        if (n.side === side && this.noticed.get(n.id) && n.y - l.y > -THORN.HALF - 1) near = Math.min(near, n.y - l.y);
      }
      return near;
    };
    if (l.gum === 0) this.lastGum = 99;
    this.held = clinging && l.tension >= (sim.scene === "sleep" ? 0.9 : this.skill.greed) ? this.held + DT : 0;
    const mode = this.misread ? "prowl" : s.mode;

    if (clinging) {
      const side = l.side;
      const underDrop = Math.abs(l.x - s.aimX) < DROP.HALF_W + 0.4;
      if (!l.on && above(side) < 3.4 && mode !== "yankWind") {
        const claws = mode === "dropWind" || mode === "drop";
        return l.tension >= LINE.TAUT && !claws ? 0 : ((this.want = -side as Dir), this.want);
      }
      switch (mode) {
        case "yankWind":
          return side;
        case "dropWind":
        case "drop":
          return underDrop ? ((this.want = -side as Dir), this.want) : side;
        case "spitWind":
          if (l.tension >= LINE.TAUT) return 0;
          return s.frac > 0.55 ? ((this.want = -side as Dir), this.want) : side;
        case "dropped":
        case "stagger":
          return l.tension >= LINE.TAUT + 0.03 ? 0 : side;
        default:
          if (l.over > LINE.HOLD * 0.75 || l.extra > 0.15) return 0;
          return this.held > (sim.scene === "sleep" ? 0 : this.skill.patience) ? 0 : side;
      }
    }
    // In the air: pick a wall, preferring the far one for a longer line.
    if (l.t < 0.05 && l.state === "air") {
      this.want = s.wx > 0.8 ? -1 : s.wx < -0.8 ? 1 : this.want;
      if (this.rng.next() < 0.3) this.want = -this.want as Dir;
    }
    if (mode === "dropWind" || mode === "drop") {
      if (Math.abs(this.want * ARENA.W - s.aimX) < DROP.HALF_W + 1) this.want = -this.want as Dir;
    }
    // Take the wall without a thorn on the way down it.
    if (above(this.want) < 6 && above(-this.want as Dir) > 6) this.want = -this.want as Dir;
    // A lantern within reach, soft side facing: worth the detour.
    const b = s.lantern;
    if (b && b.shy <= 0 && !this.misread && mode !== "dropWind" && mode !== "drop" && mode !== "yankWind" && Math.abs(b.y - l.y) < LANTERN.R + (sim.larva.hp < 4 ? 4 : 2)) {
      const to = (b.x > l.x ? 1 : -1) as Dir;
      if (b.spike !== -to) this.want = to;
      else if (Math.abs(b.x - l.x) < 3.5) this.want = -to as Dir;
    }
    return this.want;
  }
}
