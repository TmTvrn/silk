import { approach, clamp01, vary } from "../../../shared/math.ts";
import { Spring } from "../../../shared/spring.ts";
import type { Deed, Guest, GuestKind } from "../../../sim/types.ts";
import type { Senses } from "../senses.ts";

/** Long enough ago not to matter. */
const NEVER = 99;

/** How one of the guests is taking it. The game says what they do; this is the rest: how long ago it was, and how they feel about you. */
export class GuestMind {
  readonly id: number;
  /** There is a puppet for it, and it is not to be drawn. */
  modelled = false;
  /** Its own time, so that no two breathe together. */
  clock: number;
  /** Seconds since it last did each thing. */
  readonly since: Record<Deed, number> = { stirs: NEVER, warns: NEVER, acts: NEVER, foiled: NEVER, bumped: NEVER, outdone: NEVER, leaves: NEVER };
  /** 0 has not noticed you, 1 has. */
  alert = 0;
  /** Which of the others did for it, if one did. */
  by: GuestKind | null = null;
  /** What it has just done to one of the others and never meant to, 1 to 0. */
  sorry = 0;
  /** Head back, for the big light; and bent double, for the Colonel: 0 to 1. Only one of them ever does either. */
  awe = 0;
  bow = 0;
  /** Knocked, it rocks: a little spring that is given a push by whatever happens near it. */
  readonly rock = new Spring();
  /** How fast it is going, itself and not the wall behind it, and how far it has gone altogether. */
  vx = 0;
  vy = 0;
  gait = 0;
  /** Seconds since it was got the better of. 0 while it is still there. */
  left = 0;
  /** As it was when last seen. */
  last: Guest;
  private readonly from: { x: number; y: number };

  constructor(g: Guest) {
    this.id = g.id;
    this.clock = vary(g.id, 1) * 9;
    this.last = { ...g };
    this.from = { x: g.x, y: g.y };
  }

  did(deed: Deed, by?: GuestKind): void {
    this.since[deed] = 0;
    if (deed === "foiled") this.by = by ?? null;
    if (deed === "bumped") this.rock.speed += 7;
    else if (deed !== "warns") this.rock.speed += 3;
  }

  /** `fall` is how far the shaft has gone past since the last frame. */
  update(g: Guest, now: Senses, fall: number): void {
    const { dt } = now;
    if (dt <= 0) return;
    this.age(dt);
    this.last = { ...g };
    this.vx = (g.x - this.from.x) / dt;
    this.vy = (g.y - this.from.y + fall) / dt;
    this.from.x = g.x;
    this.from.y = g.y;
    this.gait += Math.min(2, Math.hypot(this.vx, this.vy) * dt);
    this.rock.speed += now.jolt * 2;
    const alert = now.youLost ? 0 : clamp01((15 - now.toYou(g.x, g.y)) / 5);
    this.alert = approach(this.alert, alert, dt * (alert > this.alert ? 6 : 1.4));
  }
  /** Time passes for it, here or not. */
  age(dt: number): void {
    this.clock += dt;
    for (const deed of Object.keys(this.since) as Deed[]) this.since[deed] += dt;
    this.sorry = Math.max(0, this.sorry - dt / 1.8);
    this.rock.to(0, dt, 12, 0.35);
  }
}
