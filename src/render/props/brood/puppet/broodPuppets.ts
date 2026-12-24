/** Her young as puppets: those on their threads hang behind her, and those that have lost them fall in front. */
import type { Cast } from "../../../stage/cast.ts";
import type { Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import { Crowd } from "../../puppet/crowd.ts";
import type { Residents } from "../../residents.ts";
import { brighten, unshadowed } from "../../puppet/joints.ts";
import { Spiderling } from "./spiderling.ts";
import { takeDown } from "./stances.ts";

/** There can be ten of them in sight, each no taller than a thumb. */
const DETAIL = 0.07;

export class BroodPuppets implements Company {
  private readonly residents: Residents;
  private readonly hung: Crowd<Spiderling>;
  private readonly falling: Crowd<Spiderling>;

  static async hire(stage: Stage, cast: Cast, residents: Residents): Promise<BroodPuppets> {
    const { next, script } = await cast.hire("spiderling", { detail: DETAIL });
    // The model itself keeps still, or the next one would be copied in the middle of something.
    const model = next();
    unshadowed(model);
    brighten(model, 1.6);
    // Its legs are thin, and black on a dark wall.
    brighten(model, 2.6, "legs", [0.04, 0.052, 0.078]);
    const stances = takeDown(model, script.setState);
    const make = (): Spiderling => new Spiderling(next(), stances);
    return new BroodPuppets(residents, new Crowd(stage, "shaft", make), new Crowd(stage, "front", make));
  }

  private constructor(residents: Residents, hung: Crowd<Spiderling>, falling: Crowd<Spiderling>) {
    this.residents = residents;
    this.hung = hung;
    this.falling = falling;
    residents.brood.modelled = true;
    residents.brood.follow = (lag) => {
      hung.slide(lag);
    };
  }

  update({ sim }: Now): void {
    const { falling, hung, residents } = this;
    residents.brood.pose(sim.brood, residents.view, (at, bearing, f) => {
      if (f) falling.take().pose(at, bearing, f.age * f.spin * 0.6);
      else hung.take().pose(at, bearing, 0);
    });
    hung.settle();
    falling.settle();
  }

  dismiss(): void {
    this.hung.dismiss();
    this.falling.dismiss();
    this.residents.brood.unmodel();
  }
}
