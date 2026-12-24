/** The twenty-four, in the round. They take over from the drawing one at a time, each before you have seen it. */
import type * as THREE from "three";
import type { Surfaces } from "../../../../../assets/puppets/puppet.js";
import { FLOORS } from "../../../../sim/floors.ts";
import type { Cast } from "../../../stage/cast.ts";
import type { Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import type { CocoonLife } from "../cocoons.ts";
import { HuskPuppets } from "./huskPuppets.ts";
import { Nursery, livingOn } from "./nursery.ts";

export class Siblings implements Company {
  private readonly life: CocoonLife;
  private readonly nursery: Nursery;
  private readonly husks: HuskPuppets;

  /** The empty one comes first, and brings the paint for all of them. */
  static async hire(stage: Stage, cast: Cast, life: CocoonLife): Promise<Siblings> {
    const { next, script } = await cast.hire("sibling", { detail: 0.1, who: "husk" });
    const model = script.soften(next());
    let first = true;
    const another = (): THREE.Group => {
      if (!first) return next();
      first = false;
      return model;
    };
    const { mats } = model.userData as { mats: Surfaces };
    const dull = faded();
    return new Siblings(life, new Nursery(stage, script, mats, dull), new HuskPuppets(another, stage.at("shaft").world, dull));
  }

  private constructor(life: CocoonLife, nursery: Nursery, husks: HuskPuppets) {
    this.life = life;
    this.nursery = nursery;
    this.husks = husks;
    life.modelled = { nursery, husks };
  }

  update({ sim, simDt }: Now): void {
    const { floor, phase, act } = sim;
    const here = livingOn(floor);
    // Nobody hangs in a duel, so that is when the next three are begun.
    const wanted = phase === "duel" && floor + 1 < FLOORS.length ? livingOn(floor + 1) : act === "finale" || act === "won" ? [] : here;
    this.nursery.tend(wanted, this.life.hanging, (id) => sim.alreadyFreed.has(id) || sim.freed.includes(id), act === "sleep" || phase === "rest");
    this.life.pose(simDt);
  }

  dismiss(): void {
    this.life.modelled = null;
    this.husks.clear();
    this.nursery.clear();
  }
}

/** Yarn that has hung there empty for a long time: the same, with the light gone out of it. Kept, since they all share it. */
function faded(): (m: THREE.Material) => THREE.Material {
  const had = new Map<THREE.Material, THREE.Material>();
  return (m) => {
    let old = had.get(m);
    if (!old) {
      old = m.clone();
      old.onBeforeCompile = m.onBeforeCompile;
      old.customProgramCacheKey = m.customProgramCacheKey;
      (old as THREE.MeshStandardMaterial).color.multiplyScalar(0.42);
      had.set(m, old);
    }
    return old;
  };
}
