/** The crawlers as puppets: those on the walls stand behind her, and those that have lost the wall roll up in front. */
import * as THREE from "three";
import { G } from "../../../../../assets/weaver-puppet/moves/body.js";
import { ARENA } from "../../../../sim/tuning.ts";
import type { FallingThorns } from "../../../effects/fallingThorns.ts";
import { rolling } from "../../../effects/fallingThorns.ts";
import type { Cast } from "../../../stage/cast.ts";
import type { Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import { Crowd } from "../../puppet/crowd.ts";
import { brighten, unshadowed } from "../../puppet/joints.ts";
import type { Residents } from "../../residents.ts";
import { CrawlerPuppet } from "./crawlerPuppet.ts";

const DETAIL = 0.07;
/** Its plates change their shape to roll up, so those that fall cannot be welded. Those that walk can. */
const bends = (mesh: THREE.Mesh): boolean => mesh.geometry.morphAttributes.position !== undefined;

export class ThornPuppets implements Company {
  private readonly residents: Residents;
  private readonly falling: FallingThorns;
  private readonly walkers: Crowd<CrawlerPuppet>;
  private readonly rollers: Crowd<CrawlerPuppet>;

  static async hire(stage: Stage, cast: Cast, residents: Residents, falling: FallingThorns): Promise<ThornPuppets> {
    const walker = await cast.hire("crawler", { detail: DETAIL });
    const roller = await cast.hire("crawler", { detail: DETAIL, loose: bends });
    // The models themselves keep still, or the next one would be copied in the middle of something.
    for (const model of [walker.next(), roller.next()]) {
      unshadowed(model);
      brighten(model, 1.9, undefined, [0.012, 0.014, 0.02]);
      brighten(model, 1.3, "minions.ember");
    }
    return new ThornPuppets(
      residents, falling,
      new Crowd(stage, "shaft", () => new CrawlerPuppet(walker.next(), walker.script.curl)),
      new Crowd(stage, "front", () => new CrawlerPuppet(roller.next(), roller.script.curl))
    );
  }

  private constructor(residents: Residents, falling: FallingThorns, walkers: Crowd<CrawlerPuppet>, rollers: Crowd<CrawlerPuppet>) {
    this.residents = residents;
    this.falling = falling;
    this.walkers = walkers;
    this.rollers = rollers;
    const { thorns } = residents;
    thorns.modelled = falling.modelled = true;
    thorns.follow = (lag) => {
      walkers.slide(lag);
    };
    thorns.shine = (s) => {
      for (const p of walkers.here) p.shine(s, G);
    };
    thorns.shineFalling = (s) => {
      for (const p of rollers.here) p.shine(s, G);
    };
  }

  update({ sim }: Now): void {
    const { falling, residents, rollers, walkers } = this;
    residents.thorns.pose(sim.thorns, residents.view, (n, y, g) => {
      walkers.take().walk(n.side * ARENA.HALF_WIDTH, y, n.side, g);
    });
    walkers.settle();
    for (const f of falling.items) {
      if (f.modelled && residents.view.shows(f.y, 2)) rollers.take().tumble(f.x, f.y, f.angle, f.side, rolling(f), f.age * f.age * 1.6);
    }
    rollers.settle();
  }

  dismiss(): void {
    this.walkers.dismiss();
    this.rollers.dismiss();
    this.residents.thorns.unmodel();
    this.falling.modelled = false;
    this.falling.clear();
  }
}
