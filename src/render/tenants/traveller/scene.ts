import type { Point } from "../../../shared/point.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Crew } from "../puppet/crew.ts";
import type { Thing } from "../puppet/gentleman.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Traveller } from "./traveller.ts";
import { drawCase } from "./traveller.ts";

/** How far below the ledge you are when the scene begins. */
const CURTAIN = -10.5;

export interface Script {
  me: Traveller;
  /** What he does, given how long it has been going on. Says whether he is on the move. */
  act: (t: number, w: Watch, me: Traveller) => boolean;
  /** Who else is in it, behind him. */
  cast?: readonly Tenant[];
  /** What else there is behind him. */
  behind?: (s: ShapeBatch, w: Watch, me: Traveller) => void;
  /** And in front: what he has in his hand. */
  before?: (s: ShapeBatch, w: Watch) => void;
  /** Where his case is, if he has not got it; and whether it goes by in front of him. */
  luggage?: (w: Watch, me: Traveller) => Thing;
  nearer?: boolean;
}

/** One thing that happens to him, on one ledge. It waits for you to be there to see it. */
export class Scene implements Tenant {
  private readonly script: Script;
  private t = 0;

  constructor(script: Script) {
    this.script = script;
  }

  update(w: Watch): void {
    const { act, cast, me } = this.script;
    if (this.t === 0 && w.youY < CURTAIN) return;
    this.t += w.dt;
    if (cast) for (const one of cast) one.update(w);
    me.settle(w.dt, act(this.t, w, me));
  }

  greeting(): Point | null {
    const { me } = this.script;
    return me.hat > 0.35 ? { x: me.x, y: me.y + 1.3 * me.size } : null;
  }

  draw(s: ShapeBatch, w: Watch): void {
    const { behind, cast, me, nearer } = this.script;
    behind?.(s, w, me);
    if (!nearer) this.drawLuggage(s, w);
    if (cast) for (const one of cast) one.draw(s, w);
    me.draw(s, w);
    if (nearer) this.drawLuggage(s, w);
    this.drawOver(s, w);
  }
  private drawLuggage(s: ShapeBatch, w: Watch): void {
    const at = this.script.luggage?.(w, this.script.me);
    if (at) drawCase(s, w, at.x, at.y, at.size, at.angle);
  }

  drawUnder(s: ShapeBatch, w: Watch): void {
    const { behind, cast, me } = this.script;
    behind?.(s, w, me);
    if (cast) for (const one of cast) (one.pose ? one.drawUnder : one.draw)?.call(one, s, w);
    s.shade(me.x, me.y + 0.75 * me.size, 1.05 * me.size, 0.32);
  }
  drawOver(s: ShapeBatch, w: Watch): void {
    this.script.before?.(s, w);
  }
  pose(crew: Crew, w: Watch): void {
    const { cast, luggage, me } = this.script;
    if (cast) for (const one of cast) one.pose?.(crew, w);
    crew.gentleman(me, w, { luggage: luggage?.(w, me) ?? null });
  }
}
