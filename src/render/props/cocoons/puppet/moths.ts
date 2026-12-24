/**
 * What comes out of a cocoon, in the round, as many as there are: three meshes
 * for all of them, in which every moth beats its own wings. They go round a hinge
 * on the back, away from you and toward you, the hind pair a little after the
 * fore and the tips a little after both.
 */
import * as THREE from "three";
import type { Flier } from "../../../../../assets/puppets/moth.js";
import { lerp } from "../../../../shared/math.ts";
import type { Rgb } from "../../../engine/colour.ts";
import type { Cast } from "../../../stage/cast.ts";

/** Everybody you can free, one little one, and a few to spare. */
const MOST = 30;
/** The model beside the drawing's, which has a wing three units long. */
const SIZE = 0.76;

/** One moth, as the drawing has it, and which way round it is. */
export interface Pose {
  x: number;
  y: number;
  z: number;
  size: number;
  /** 0 is a wet crumple on the back, and 1 fully open. */
  spread: number;
  /** Two pi to a beat. */
  beat: number;
  /** How far over it is, how far round toward where it is going, and how far back. */
  lean: number;
  yaw: number;
  pitch: number;
  /** What light it is seen in. */
  tint: Rgb;
}

/** Down fast, up slow. */
export const strokeOf = (beat: number): number => beat + 0.35 * Math.sin(beat);
/** How far a left wing is swung about its hinge at some point of the stroke, how far its tip is lifted, and how far the end of it lags. */
export function wingAt(stroke: number, spread: number): { swing: number; lift: number; flex: number } {
  return {
    swing: lerp(-0.06, 0.3 - 1.35 * (0.5 - 0.5 * Math.cos(stroke)), spread),
    lift: -(0.05 + 0.2 * Math.sin(stroke)) * spread,
    flex: (0.08 + 0.55 * Math.sin(stroke - 0.35)) * spread
  };
}
/** The hind pair follows the fore. */
export const HIND_LAG = 0.5;

const [body, wing, place, turn, one] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)];
const beaten = new THREE.Quaternion();
const euler = new THREE.Euler();
const colour = new THREE.Color();
const mirror = new THREE.Matrix4().makeScale(-1, 1, 1);
const still = new THREE.Quaternion();

export class Moths {
  private readonly flier: Flier;
  private readonly meshes: Record<"body" | "fore" | "hind", THREE.InstancedMesh>;
  private readonly root = new THREE.Group();
  private count = 0;

  static async hire(cast: Cast, world: THREE.Group): Promise<Moths> {
    const { next, script } = await cast.hire("moth", { detail: 0, who: "far" });
    const flier = next().userData.flier as Flier;
    return new Moths(flier, script.fliers(flier, MOST), world);
  }
  private constructor(flier: Flier, meshes: Moths["meshes"], world: THREE.Group) {
    this.flier = flier;
    this.meshes = meshes;
    this.root.add(meshes.hind, meshes.fore, meshes.body);
    this.root.visible = false;
    world.add(this.root);
  }
  /** For the card to get ready for. */
  get model(): THREE.Object3D {
    return this.root;
  }

  begin(): void {
    this.count = 0;
  }
  add({ beat, lean, pitch, size, spread, tint, x, y, yaw, z }: Pose): void {
    if (this.count >= MOST) return;
    const i = this.count++;
    const { fore, hind } = this.flier;
    const stroke = strokeOf(beat);
    const k = size * SIZE;
    // It falls a little on every upstroke, and is thrown up on the down.
    place.set(x, y - Math.sin(stroke) * 0.16 * size * spread, z);
    turn.setFromEuler(euler.set(pitch - Math.sin(stroke) * 0.09 * spread, yaw, lean, "ZYX"));
    body.compose(place, turn, one.setScalar(k));
    const { meshes } = this;
    meshes.body.setMatrixAt(i, body);
    colour.setRGB(...tint);
    meshes.body.setColorAt(i, colour);
    pose(meshes.body, i, 0, 0, -lean * 0.9 + Math.sin(beat - 0.6) * 0.22 * spread, Math.sin(beat * 2) * 0.4 * spread);
    for (const [mesh, { hinge, Q }, lag] of [[meshes.fore, fore, 0], [meshes.hind, hind, HIND_LAG]] as const) {
      const { flex, lift, swing } = wingAt(stroke - lag, spread);
      turn.copy(still).slerp(Q, 1 - spread).multiply(beaten.setFromEuler(euler.set(0, swing, lift, "YXZ")));
      wing.compose(hinge, turn, one.setScalar(1));
      for (const o of [0, 1]) {
        const at = i * 2 + o;
        mesh.setMatrixAt(at, o ? wing.premultiply(mirror).premultiply(body) : placed.multiplyMatrices(body, wing));
        mesh.setColorAt(at, colour);
        pose(mesh, at, 1 - spread, flex, 0, 0);
      }
    }
  }
  end(): void {
    const { count, meshes, root } = this;
    root.visible = count > 0;
    for (const mesh of [meshes.body, meshes.fore, meshes.hind]) {
      mesh.count = mesh === meshes.body ? count : count * 2;
      if (!count) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      (mesh.geometry.getAttribute("pose") as THREE.InstancedBufferAttribute).needsUpdate = true;
    }
  }
}
const placed = new THREE.Matrix4();
const pose = (mesh: THREE.InstancedMesh, i: number, folded: number, tips: number, tail: number, feelers: number): void => {
  (mesh.geometry.getAttribute("pose") as THREE.InstancedBufferAttribute).setXYZW(i, folded, tips, tail, feelers);
};
