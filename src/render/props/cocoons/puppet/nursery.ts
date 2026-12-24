/**
 * Where they are made. There are twenty-four and no two are alike, so only the
 * three of this floor are kept, and the next three are begun before you get to
 * them: a few milliseconds of winding at a time, and never when it could be felt.
 */
import type * as THREE from "three";
import type { Surfaces } from "../../../../../assets/puppets/puppet.js";
import { COCOONS_PER_FLOOR } from "../../../../sim/floors.ts";
import type { Script } from "../../../stage/cast.ts";
import type { Stage } from "../../../stage/stage.ts";
import { weld } from "../../../stage/weld.ts";
import { SleeperPuppet } from "./sleeperPuppet.ts";

/** Enough for something the size of a thumb. */
const DETAIL = 0.1;
/** Milliseconds of a frame it may take: at rest, and while you are busy. */
const AT_REST = 5;
const BUSY = 1;

interface Bed {
  id: number;
  torn: boolean;
  work: Generator<undefined, THREE.Group> | null;
  puppet: SleeperPuppet | null;
}

export class Nursery {
  private readonly script: Script<"sibling">;
  /** The paint they all share. */
  readonly mats: Surfaces;
  private readonly dull: (m: THREE.Material) => THREE.Material;
  private readonly stage: Stage;
  private readonly beds = new Map<number, Bed>();

  constructor(stage: Stage, script: Script<"sibling">, mats: Surfaces, dull: (m: THREE.Material) => THREE.Material) {
    this.stage = stage;
    this.script = script;
    this.mats = mats;
    this.dull = dull;
  }

  /** Whoever is ready, by id. */
  of(id: number, torn: boolean): SleeperPuppet | null {
    const bed = this.beds.get(id);
    return bed && bed.torn === torn ? bed.puppet : null;
  }
  *all(): Generator<SleeperPuppet> {
    for (const { puppet } of this.beds.values()) if (puppet) yield puppet;
  }

  /** Goes on with whoever is wanted first. `wanted` is in order, and `hanging` are not to be let go of yet. */
  tend(wanted: readonly number[], hanging: ReadonlySet<number>, isOut: (id: number) => boolean, atRest: boolean): void {
    for (const [id, bed] of this.beds) if ((!wanted.includes(id) || bed.torn !== isOut(id)) && !hanging.has(id)) this.letGo(bed);
    const until = performance.now() + (atRest ? AT_REST : BUSY);
    for (const id of wanted) {
      let bed = this.beds.get(id);
      if (!bed) {
        const torn = isOut(id);
        bed = { id, torn, work: this.script.making(this.mats, DETAIL, id, torn ? "gone" : "full"), puppet: null };
        this.beds.set(id, bed);
      }
      while (bed.work) {
        const step = bed.work.next();
        if (step.done) {
          bed.work = null;
          void this.finish(bed, step.value);
          return;
        }
        if (performance.now() > until) return;
      }
    }
  }
  clear(): void {
    for (const bed of this.beds.values()) this.letGo(bed);
  }

  private async finish(bed: Bed, model: THREE.Group): Promise<void> {
    this.script.soften(weld(model));
    if (bed.torn) model.traverse((o) => dress(o, this.dull));
    await this.stage.rehearse(model);
    if (this.beds.get(bed.id) !== bed) return throwAway(model);
    bed.puppet = new SleeperPuppet(model, bed.torn);
    this.stage.at("shaft").world.add(model);
  }
  private letGo(bed: Bed): void {
    this.beds.delete(bed.id);
    if (bed.puppet) throwAway(bed.puppet.root);
  }
}

/** The first floor's are 0, 1 and 2, and so on up. */
export const livingOn = (floor: number): number[] => Array.from({ length: COCOONS_PER_FLOOR }, (_, i) => floor * COCOONS_PER_FLOOR + i);

const dress = (o: THREE.Object3D, dull: (m: THREE.Material) => THREE.Material): void => {
  const mesh = o as THREE.SkinnedMesh;
  if (mesh.isSkinnedMesh) mesh.material = dull(mesh.material as THREE.Material);
};
/** The shape and the joints are its own; the paint is everybody's. */
function throwAway(root: THREE.Group): void {
  root.removeFromParent();
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    mesh.geometry.dispose();
    mesh.skeleton.dispose();
  });
}
