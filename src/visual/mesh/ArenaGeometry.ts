import * as BABYLON from "@babylonjs/core";
import { paintArenaTextures } from "../scene/ArenaPaintedTextures";
import { ArenaAtmosphere } from "./ArenaAtmosphere";

/**
 * Builds the elevator shaft: deep side walls with stone courses and ledges,
 * dim teal wall inlays, and the layered atmospheric backdrop (see
 * ArenaAtmosphere). All textures are painted procedurally and deterministically
 * at boot: no network, no external assets.
 */
export class ArenaGeometry {
  constructor(private scene: BABYLON.Scene) {}

  public async generateElevatorShaft(): Promise<ArenaAtmosphere> {
    // Painting is synchronous canvas work; yield once so the boot screen can
    // repaint its progress message before we block for it.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    const textures = paintArenaTextures(this.scene);
    return new ArenaAtmosphere(this.scene, textures);
  }
}
