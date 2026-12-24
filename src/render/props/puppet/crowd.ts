/** As many copies of one puppet as are in sight at once, standing at one depth of the stage. */
import * as THREE from "three";
import type { Depth, Stage } from "../../stage/stage.ts";

export class Crowd<P extends { readonly root: THREE.Object3D }> {
  private readonly ground = new THREE.Group();
  private readonly all: P[] = [];
  private readonly make: () => P;
  private used = 0;

  constructor(stage: Stage, depth: Depth, make: () => P) {
    this.make = make;
    stage.at(depth).world.add(this.ground);
    this.ground.visible = false;
  }

  /** The next one that is free, in sight. There is always one more. */
  take(): P {
    let p = this.all[this.used];
    if (!p) {
      p = this.make();
      this.all.push(p);
      this.ground.add(p.root);
    }
    this.used++;
    p.root.visible = this.ground.visible = true;
    return p;
  }
  /** Call when everybody has been placed: whoever was not wanted is put away, and it starts again. */
  settle(): void {
    for (let i = this.used; i < this.all.length; i++) (this.all[i] as P).root.visible = false;
    this.ground.visible = this.used > 0;
    this.used = 0;
  }
  /** Everybody in sight. */
  get here(): readonly P[] {
    return this.all.filter((p) => p.root.visible);
  }
  /** How far the shaft is from where the game has it. */
  slide(lag: number): void {
    this.ground.position.y = lag;
  }
  dismiss(): void {
    this.ground.removeFromParent();
  }
}
