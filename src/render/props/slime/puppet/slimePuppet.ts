/** Everything she has spat, made of the slime in the picture: what is on the walls, and what is on its way there. */
import * as THREE from "three";
import { picture } from "../../../finale/puppet/picture.ts";
import type { Stage } from "../../../stage/stage.ts";
import type { Company, Now } from "../../../stage/troupe.ts";
import type { Residents } from "../../residents.ts";
import { drawSpit, spat } from "../spitting.ts";
import { Goo } from "./goo.ts";

const PAINTED = new URL("../../../../../assets/puppets/textures/art/slime.webp", import.meta.url);

export class SlimePuppet implements Company {
  private readonly residents: Residents;
  private readonly painted: THREE.Texture;
  private readonly walls: Goo;
  private readonly air: Goo;
  private time = 0;

  static async hire(stage: Stage, residents: Residents): Promise<SlimePuppet> {
    const painted = await picture(PAINTED);
    const puppet = new SlimePuppet(residents, painted);
    await stage.rehearse(puppet.walls.mesh);
    puppet.enter(stage);
    return puppet;
  }

  private constructor(residents: Residents, painted: THREE.Texture) {
    this.residents = residents;
    this.painted = painted;
    this.walls = new Goo(painted);
    this.air = new Goo(painted);
  }
  private enter(stage: Stage): void {
    const { air, residents, walls } = this;
    // Behind whoever walks on it.
    walls.mesh.position.z = -2.5;
    stage.at("shaft").world.add(walls.mesh);
    stage.at("front").world.add(air.mesh);
    residents.slime.modelled = true;
    residents.slime.follow = (lag) => {
      walls.mesh.position.y = lag;
    };
  }

  update({ camera, sim, simDt }: Now): void {
    const { air, residents, walls } = this;
    // What shows is what will show this time, even if everything has just been moved.
    residents.look(camera);
    this.time += simDt;
    residents.slime.pose(sim.patches, residents.view, walls);
    walls.settle();
    // What is already in the air stays as it is.
    if (!sim.bolts.length) spat.modelled = true;
    if (spat.modelled) for (const b of sim.bolts) drawSpit(air, b, this.time);
    air.settle();
  }

  dismiss(): void {
    this.residents.slime.unmodel();
    spat.modelled = false;
    this.walls.dispose();
    this.air.dispose();
    this.painted.dispose();
  }
}
