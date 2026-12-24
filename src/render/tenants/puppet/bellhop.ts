/** The lift boy as a model, in the dark of his car, with the painted gate in front of him. */
import * as THREE from "three";
import type { Script } from "../../stage/cast.ts";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf, joint } from "../../props/puppet/joints.ts";
import type { LiftBoy } from "../liftBoy.ts";
import { UNIT, px } from "./joints.ts";

/** What of the painted wall is in front of him, white: the frame, the sill and the bars, cut from the heights of public/hotel/lobby-back. */
const GATE = new URL("../../../../assets/puppets/textures/art/lift-gate.webp", import.meta.url);
/** Where that is, from the ledge and the middle of the shaft: its middle, and its size. */
const [ACROSS, HIGH, MIDDLE] = [8, 10, 5.4];
/** How far it is in front of him: past his elbow, and the knob. */
const IN_FRONT = 1.3;
/** How tall he is, his cap included, in world units and in pixels of the model; and from his middle to the floor. */
const TALL = 4.5;
const PIXELS = 1290;
const SOLES = px(620);

/** Draws nothing, and nothing behind it is drawn either: the wall shows there, which is what is painted there. */
export async function hangGate(): Promise<THREE.Mesh> {
  const map = await new THREE.TextureLoader().loadAsync(GATE.href);
  const gate = new THREE.Mesh(new THREE.PlaneGeometry(ACROSS, HIGH), new THREE.MeshBasicMaterial({ alphaMap: map, alphaTest: 0.5, colorWrite: false }));
  gate.frustumCulled = false;
  return gate;
}

export class Bellhop {
  readonly root = new THREE.Group();
  private readonly boy: THREE.Group;
  private readonly gate: THREE.Mesh;
  private readonly script: Script<"liftboy">;
  private readonly body: THREE.Object3D;
  private readonly head: THREE.Object3D;
  private readonly cap: THREE.Object3D;
  private readonly capY: number;

  constructor(boy: THREE.Group, gate: THREE.Mesh, script: Script<"liftboy">) {
    this.boy = boy;
    this.gate = gate;
    this.script = script;
    // The gate first: what is behind it has to know.
    this.root.add(gate, boy);
    const bones: Bones = bonesOf(boy);
    this.body = joint(bones, "body");
    this.head = joint(bones, "head");
    this.cap = joint(bones, "cap");
    this.capY = this.cap.position.y;
    boy.scale.setScalar((TALL * UNIT) / PIXELS);
    boy.position.y = (SOLES * TALL * UNIT) / PIXELS;
  }

  pose(b: LiftBoy, up: number, z: number): void {
    const { body, boy, cap, gate, head, root, script } = this;
    root.position.set(0, up, z);
    gate.position.set(0, MIDDLE, IN_FRONT);
    boy.position.x = b.x;
    boy.position.y = b.y + (SOLES * TALL * UNIT) / PIXELS;
    // Turned a little to his gate, as they were taught.
    boy.rotation.y = 0.2;
    const shake = b.strain * Math.sin(b.clock * 31) * 0.012;
    const breath = Math.sin(b.clock * (1.1 + b.stiff)) * 0.012;
    body.rotation.set(0.09 * b.nod - 0.05 * b.stiff + breath, 0.12 * b.yaw, 0.1 * b.lever + 0.045 * Math.sin(b.clock * 0.7) * b.nod + shake);
    head.rotation.set(0.5 * b.nod - b.pitch * (1 - b.nod), b.yaw * (1 - b.nod), 0.16 * b.nod * Math.sin(b.clock * 0.35 + 1) - 0.08 * b.lever);
    cap.position.y = this.capY + b.cap;
    cap.rotation.z = -0.05 * b.cap;
    // Pulled in to him is where it says up.
    script.setLever(boy, b.lever + shake * 3);
  }
}
