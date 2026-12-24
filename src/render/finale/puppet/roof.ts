/** The ironwork at the top of the shaft, as it was painted: the broken fan, the beam you catch hold of, and the hatch he comes out of. */
import * as THREE from "three";
import { smooth } from "../../../shared/math.ts";
import { DOOR, TOP as BEAM_TOP } from "../lastGuest.ts";
import { beamAt, roofAt } from "../skylight.ts";
import { picture } from "./picture.ts";

/** Pixels of the painting to a unit: the drawing's fan and the painted one are the same size at this. */
const SCALE = 60;
/** The middle of the fan, on the sheet. */
const MIDDLE = 731;
const SILL = 437;
/** Behind everybody who is up there. */
const BACK = -8;

export class Roof {
  readonly root = new THREE.Group();
  private readonly fan = new THREE.Group();
  private readonly beam = new THREE.Group();

  static async make(): Promise<Roof> {
    return new Roof(...(await Promise.all([
      picture(new URL("../../../../assets/puppets/textures/art/roof-fan.webp", import.meta.url)),
      picture(new URL("../../../../assets/puppets/textures/art/roof-beam.webp", import.meta.url)),
      picture(new URL("../../../../assets/puppets/textures/art/roof-hatch.webp", import.meta.url))
    ])));
  }
  private constructor(fan: THREE.Texture, beam: THREE.Texture, hatch: THREE.Texture) {
    // Where each was cut from its sheet: left, top, right, bottom.
    const piece = (map: THREE.Texture, [l, t, r, b]: readonly [number, number, number, number], y: number): THREE.Mesh => {
      const g = new THREE.PlaneGeometry((r - l) / SCALE, (b - t) / SCALE);
      g.translate(((l + r) / 2 - MIDDLE) / SCALE, (y - (t + b) / 2) / SCALE, 0);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.8, side: THREE.DoubleSide }));
      m.frustumCulled = false;
      return m;
    };
    this.fan.add(piece(fan, [50, 40, 1305, 455], SILL));
    // Half of it is enough for both sides.
    const near = piece(beam, [30, 558, 731, 618], 588);
    const far = near.clone();
    far.scale.x = -1;
    const door = piece(hatch, [1296, 366, 1450, 573], 566);
    door.position.set(DOOR - (1373 - MIDDLE) / SCALE, BEAM_TOP, 0.1);
    this.beam.add(near, far, door);
    this.root.add(this.fan, this.beam);
  }

  show(open: number): void {
    this.root.visible = open >= 0.01;
    this.fan.position.set(0, roofAt(smooth(open)), BACK);
    this.beam.position.set(0, beamAt(open), BACK + 0.2);
  }
}
