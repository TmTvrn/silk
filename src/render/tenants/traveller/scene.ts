import type { Point } from "../../../shared/point.ts";
import type { ShapeBatch } from "../../engine/shapeBatch.ts";
import type { Tenant } from "../tenant.ts";
import type { Watch } from "../watch.ts";
import type { Traveller } from "./traveller.ts";

/** How far below the ledge you are when the scene begins. */
const CURTAIN = -10.5;

export interface Script {
  me: Traveller;
  /** What he does, given how long it has been going on. Says whether he is on the move. */
  act: (t: number, w: Watch, me: Traveller) => boolean;
  /** Who else is in it, behind him. */
  cast?: readonly Tenant[];
  /** What else there is: the first of these behind him, and the other in front. */
  behind?: (s: ShapeBatch, w: Watch, me: Traveller) => void;
  before?: (s: ShapeBatch, w: Watch, me: Traveller) => void;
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
    const { before, behind, cast, me } = this.script;
    behind?.(s, w, me);
    if (cast) for (const one of cast) one.draw(s, w);
    me.draw(s, w);
    before?.(s, w, me);
  }
}
