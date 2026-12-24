/** The lantern grubs as puppets, bare and armoured, and those that have got out. They are all in front of her. */
import { G } from "../../../../../assets/weaver-puppet/moves/body.js";
import type { Cast } from "../../../stage/cast.ts";
import type { Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import { Crowd } from "../../puppet/crowd.ts";
import { unshadowed } from "../../puppet/joints.ts";
import type { Residents } from "../../residents.ts";
import { GrubPuppet } from "./grubPuppet.ts";

const DETAIL = 0.07;

export class LanternPuppets implements Company {
  private readonly residents: Residents;
  private readonly bare: Crowd<GrubPuppet>;
  private readonly armoured: Crowd<GrubPuppet>;
  /** The one in your hands, or that has got away, goes with you and not with the shaft. */
  private readonly free: Crowd<GrubPuppet>;
  private readonly freeArmoured: Crowd<GrubPuppet>;

  static async hire(stage: Stage, cast: Cast, residents: Residents): Promise<LanternPuppets> {
    const bare = await cast.hire("grub", { detail: DETAIL });
    const armoured = await cast.hire("armoured", { detail: DETAIL });
    // The models themselves keep still, or the next one would be copied in the middle of something.
    for (const model of [bare.next(), armoured.next()]) unshadowed(model);
    const crowd = ({ next, script }: typeof bare | typeof armoured): Crowd<GrubPuppet> => new Crowd(stage, "front", () => {
      const root = next();
      return new GrubPuppet(root, script.kindle(root));
    });
    return new LanternPuppets(residents, [crowd(bare), crowd(armoured), crowd(bare), crowd(armoured)]);
  }

  private constructor(residents: Residents, [bare, armoured, free, freeArmoured]: readonly [Crowd<GrubPuppet>, Crowd<GrubPuppet>, Crowd<GrubPuppet>, Crowd<GrubPuppet>]) {
    this.residents = residents;
    this.bare = bare;
    this.armoured = armoured;
    this.free = free;
    this.freeArmoured = freeArmoured;
    const { lanterns } = residents;
    lanterns.modelled = true;
    lanterns.follow = (lag) => {
      bare.slide(lag);
      armoured.slide(lag);
    };
    lanterns.shine = (s) => {
      for (const crowd of [armoured, freeArmoured]) for (const p of crowd.here) p.shine(s, G);
    };
  }

  update({ sim }: Now): void {
    const { armoured, bare, free, freeArmoured, residents } = this;
    residents.lanterns.pose(sim, residents.view, (b, m, load, held) => {
      const crowd = b.armour === 0 ? (held ? free : bare) : held ? freeArmoured : armoured;
      crowd.take().hang(m, b.x, b.y, b.armour, load);
    });
    for (const f of residents.lanterns.loose) if (f.modelled && residents.view.shows(f.y, 2)) free.take().loop(f);
    for (const crowd of [bare, armoured, free, freeArmoured]) crowd.settle();
  }

  dismiss(): void {
    for (const crowd of [this.bare, this.armoured, this.free, this.freeArmoured]) crowd.dismiss();
    this.residents.lanterns.unmodel();
  }
}
