/** One of them in the round: the same mind as the drawing's (Sleeper), in a body of yarn and felt. */
import type { Group, Object3D } from "three";
import type { Bones } from "../../../../../assets/puppets/puppet.js";
import { clamp01, damp, ease, lerp } from "../../../../shared/math.ts";
import type { Sleeper } from "../sleeper.ts";
import { CORD, HOOK, RAISED, SIZE } from "./sizes.ts";

const SIDES = [-1, 1] as const;
const letter = (o: number): "L" | "R" => (o < 0 ? "L" : "R");
/** How far up the body it can push from inside, as the model has it. */
const SHOVES = [-0.15, -0.4, -0.7] as const;
/** How far out it can get an elbow. */
const SHOVED = 0.34;
/** What comes with the model but is not always out. */
const HIDDEN = ["wobble", "tearL", "tearR", "screwL", "screwR"] as const;

export class SleeperPuppet {
  readonly root: Group;
  readonly torn: boolean;
  /** Where its own cord ends, in the world, for the thread to go on from. */
  readonly end = { x: 0, y: 0 };
  private readonly bones: Bones;
  private readonly rest = new Map<Object3D, readonly [number, number, number]>();
  private readonly shoved = SHOVES.map(() => [0, 0]);
  private readonly hand: "L" | "R";

  constructor(root: Group, torn: boolean) {
    this.root = root;
    this.torn = torn;
    this.bones = root.userData.bones as Bones;
    this.hand = root.userData.hand as "L" | "R";
    for (const b of Object.values(this.bones)) this.rest.set(b, [b.position.x, b.position.y, b.position.z]);
    root.scale.setScalar(SIZE);
    root.visible = false;
    if (torn) return;
    this.at("asleep").visible = this.at("awake").visible = true;
    for (const name of HIDDEN) this.at(name).visible = false;
  }

  /** `top` is as high as anybody can see. */
  hang(m: Sleeper, x: number, y: number, top: number): void {
    const { end, root } = this;
    const a = m.swing.at;
    const [c, n] = [Math.cos(a), Math.sin(a)];
    root.position.set(x + n * 0.35 - n * RAISED, y + c * RAISED, 0);
    root.rotation.z = a;
    // The cord goes straight up, however the rest of it swings.
    const cord = this.at("cord");
    const knot = (HOOK + cord.position.y) * SIZE;
    const [kx, ky] = [root.position.x - n * knot, root.position.y + c * knot];
    const lean = Math.atan2(x - kx, top - ky);
    cord.rotation.z = -a - lean;
    const long = CORD - cord.position.y * SIZE;
    end.x = kx + Math.sin(lean) * long;
    end.y = ky + Math.cos(lean) * long;
  }

  pose(m: Sleeper, dt: number): void {
    // Round toward you as you go by, and a slow turn on the thread by itself.
    this.root.rotation.y = Math.sin(m.clock * 0.43 + m.id * 1.9) * 0.16 * (1 - m.hope) + m.gazeX * 0.2 * m.wake - m.swing.speed * 0.08;
    if (this.torn) this.flap(m);
    else {
      this.breathe(m, dt);
      this.look(m);
      this.wave(m);
    }
    this.dangle(m);
  }

  /** Someone who got out on another climb: two halves that knock together. */
  private flap(m: Sleeper): void {
    const stir = Math.sin(m.clock * 1.3 + m.id) * 0.02;
    for (const o of SIDES) this.at(`half${letter(o)}`).rotation.set(0, o * stir, o * (0.012 + stir * 0.6) + m.swing.speed * 0.02);
    for (let i = 0; i < 3; i++) this.at(`loose${i}`).rotation.z = Math.sin(m.clock * (1.7 + i * 0.35) + i) * 0.13 - m.swing.speed * 0.3;
  }

  private breathe(m: Sleeper, dt: number): void {
    const breath = Math.sin(m.clock * (1.5 + 0.9 * m.wake) + m.id) * 0.034;
    const b = m.bow.at / SIZE;
    const belly = this.at("belly");
    belly.position.x = b * 0.9;
    belly.scale.set(1 + breath, 1, 1 + breath);
    const tail = this.at("tail");
    tail.position.x = b * -0.55;
    tail.position.y = Math.abs(b) * 0.12;
    // An elbow, or whatever they have. One place lets go as the next is pushed.
    const p = m.push.at;
    const near = SHOVES.reduce((best, v, i) => (Math.abs(v - m.pushAt) < Math.abs((SHOVES[best] as number) - m.pushAt) ? i : best), 0);
    this.shoved.forEach((now, i) => {
      SIDES.forEach((o, k) => {
        const to = i === near ? Math.max(0, p * o) : 0;
        const at = (now[k] = (now[k] as number) + (to - (now[k] as number)) * damp(30, dt));
        this.at(`shove${i}${letter(o)}`).position.set(((SHOVED * at) / SIZE) * o + b * 0.6, 0, (at * 0.12) / SIZE);
      });
    });
  }

  /** It comes up to the glass, so to speak; and one eye opens first. */
  private look(m: Sleeper): void {
    const { blink, clock, dread, forlorn, gazeX, gazeY, guest, hope, id, wake } = m;
    const head = this.at("sleeper");
    this.move(head, (gazeX * 0.04 * wake) / SIZE, (gazeY * 0.03 * wake + hope * 0.02) / SIZE, (hope * 0.05 + wake * 0.02) / SIZE);
    head.rotation.set(-gazeY * 0.2 * wake, gazeX * 0.3 * wake, Math.sin(clock * 0.9 + id) * 0.03 + m.wave * 0.12 * m.hand.at);
    const scared = dread > 0.5;
    const sad = scared || forlorn > 0.5;
    this.at("wobble").visible = sad;
    this.at("mouth0").visible = !sad && wake <= 0.6;
    this.at("mouth1").visible = !sad && wake > 0.6;
    const yawn = 1 + Math.sin(clock * 1.5) * 0.06 + hope * 0.12;
    for (const mouth of ["mouth0", "mouth1"]) if (guest.asleep === "open" || guest.awake === "open") this.at(mouth).scale.setScalar(yawn);
    for (const o of SIDES) {
      const k = letter(o);
      const mine = clamp01(wake * 1.7 - (o > 0 ? 0.7 : 0.15));
      const open = scared ? 0 : mine * (1 - Math.sin(blink * Math.PI)) * (1 - dread);
      const eye = this.at(`eye${k}`);
      eye.visible = open >= 0.3;
      const size = 1.06 * (1 + 0.24 * hope + 0.16 * forlorn);
      eye.scale.set(size * lerp(0.8, 1, open), size * open, size);
      this.move(eye, (gazeX * 0.03 * wake) / SIZE, (gazeY * 0.026 * wake) / SIZE, 0);
      this.at(`screw${k}`).visible = scared;
      const lid = this.at(`lid${k}`);
      lid.visible = !scared && open < 0.3;
      // Lashes down; under them it is dreaming.
      const dream = Math.sin(clock * 8 + id) > 0.4 && Math.sin(clock * 0.8 + id) > 0.3 ? 0.012 : 0;
      this.move(lid, 0, dream / SIZE, 0);
      const brow = this.at(`brow${k}`);
      brow.visible = open >= 0.3;
      brow.rotation.z = o * -0.4 * forlorn;
      this.move(brow, 0, (hope * 0.03 + forlorn * 0.012) / SIZE, 0);
      // What wells up in them as you go on.
      const tear = this.at(`tear${k}`);
      tear.visible = forlorn > 0.2 && open >= 0.3;
      tear.scale.setScalar(0.4 + 0.7 * forlorn);
    }
  }

  private wave(m: Sleeper): void {
    const out = m.hand.at;
    const k = this.hand;
    const o = k === "L" ? -1 : 1;
    const [arm, palm, sleeve] = [this.at(`arm${k}`), this.at(`palm${k}`), this.at(`sleeve${k}`)];
    arm.visible = sleeve.visible = out > 0.05;
    if (!arm.visible) return;
    const b = (m.bow.at / SIZE) * 0.7;
    this.move(arm, b, 0, 0);
    this.move(sleeve, b, 0, 0);
    arm.scale.setScalar(Math.max(0.05, out));
    sleeve.scale.setScalar(lerp(0.3, 1, ease(out * 1.6)));
    arm.rotation.set(0, o * -0.25, o * (0.75 + m.wave));
    palm.rotation.z = o * m.wave * 0.8;
  }

  /** What was not taken from it, a little behind the rest. */
  private dangle(m: Sleeper): void {
    const { clock, id, swing } = m;
    const keep = this.at("keep");
    keep.rotation.z = -swing.at * 0.8 - swing.speed * 0.12 + Math.sin(clock * 2.6 + id) * 0.05;
    keep.rotation.y = Math.sin(clock * 1.1 + id) * 0.12;
    this.move(keep, (m.bow.at / SIZE) * 0.7, 0, 0);
    if (m.guest.keep !== "feet") return;
    keep.rotation.set(0, 0, 0);
    SIDES.forEach((o) => (this.at(`keep${letter(o)}`).rotation.z = Math.sin(clock * 2.4 + (o > 0 ? 1.4 : 0)) * 0.05));
  }

  private at(name: string): Object3D {
    const bone = this.bones[name];
    if (!bone) throw new Error(`A sibling has no ${name}.`);
    return bone;
  }
  private move(bone: Object3D, dx: number, dy: number, dz: number): void {
    const [x, y, z] = this.rest.get(bone) as readonly [number, number, number];
    bone.position.set(x + dx, y + dy, z + dz);
  }
}
