/** The guests and the furniture as real things. Which puppet plays whom is in parts.ts. */
import { G } from "../../../../../assets/weaver-puppet/moves/body.js";
import type { Guest, GuestKind, GuestOf } from "../../../../sim/types.ts";
import type { ShapeBatch } from "../../../engine/shapeBatch.ts";
import type { Cast, Part, Role, Script } from "../../../stage/cast.ts";
import type { Depth, Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import { Crowd } from "../../puppet/crowd.ts";
import { unshadowed } from "../../puppet/joints.ts";
import type { Residents } from "../../residents.ts";
import type { Senses } from "../../senses.ts";
import type { GuestMind } from "../mind.ts";
import type * as THREE from "three";

/** One of them, on the stage. */
export interface GuestPuppet<K extends GuestKind> {
  readonly root: THREE.Object3D;
  /** Puts it where the game has `g`, doing what it does. `m.left` is above 0 when it is on its way out. Positions are in world units. */
  pose: (g: GuestOf<K>, m: GuestMind, now: Senses) => void;
  /** Light on it, over the picture. World places times 1 / `scale` are where things are in the shaft. */
  shine?: (s: ShapeBatch, scale: number) => void;
}

/** Everybody of one kind who is in sight. */
export interface Party {
  readonly kind: GuestKind;
  place: (g: Guest, m: GuestMind, now: Senses) => void;
  settle: () => void;
  shine: (s: ShapeBatch) => void;
  slide: (lag: number) => void;
  dismiss: () => void;
}
export type Booking = (stage: Stage, cast: Cast) => Promise<Party>;

export interface Playing<K extends GuestKind, R extends Role> extends Part {
  kind: K;
  role: R;
  depth?: Depth;
  /** Done once to the model, before any is copied from it: `brighten`, for one. */
  dress?: (model: THREE.Group) => void;
  make: (root: THREE.Group, script: Script<R>) => GuestPuppet<K>;
}

/** Says which puppet plays whom. */
export const played = <K extends GuestKind, R extends Role>({ depth = "shaft", dress, kind, make, role, ...part }: Playing<K, R>): Booking => async (stage, cast) => {
  const player = await cast.hire(role, part);
  // The model itself keeps still, or the next one would be copied in the middle of something.
  const model = player.next();
  unshadowed(model);
  dress?.(model);
  const crowd = new Crowd<GuestPuppet<K>>(stage, depth, () => make(player.next(), player.script));
  return {
    kind,
    place(g, m, now) {
      if (g.kind === kind) crowd.take().pose(g as GuestOf<K>, m, now);
    },
    settle: () => {
      crowd.settle();
    },
    shine(s) {
      for (const p of crowd.here) p.shine?.(s, G);
    },
    slide: (lag) => {
      crowd.slide(lag);
    },
    dismiss: () => {
      crowd.dismiss();
    }
  };
};

export class GuestPuppets implements Company {
  private readonly residents: Residents;
  private readonly parties = new Map<GuestKind, Party>();

  /** One by one, in the order you meet them. Whoever cannot come stays as drawn. */
  static async hire(stage: Stage, cast: Cast, residents: Residents, bookings: readonly Booking[]): Promise<GuestPuppets> {
    const company = new GuestPuppets(residents);
    for (const booking of bookings) {
      try {
        const party = await booking(stage, cast);
        company.parties.set(party.kind, party);
        residents.guests.modelled.add(party.kind);
      } catch (err) {
        console.warn("One of the guests stays as drawn.", err);
      }
    }
    return company;
  }

  private constructor(residents: Residents) {
    this.residents = residents;
    residents.guests.follow = (lag) => {
      for (const p of this.parties.values()) p.slide(lag);
    };
    residents.guests.shine = (s) => {
      for (const p of this.parties.values()) p.shine(s);
    };
  }

  update({ camera, sim }: Now): void {
    const { parties, residents } = this;
    residents.look(camera);
    residents.guests.pose(sim.guests, residents.view, (g, m, now) => parties.get(g.kind)?.place(g, m, now));
    for (const p of parties.values()) p.settle();
  }

  dismiss(): void {
    for (const p of this.parties.values()) p.dismiss();
    this.residents.guests.unmodel();
  }
}
