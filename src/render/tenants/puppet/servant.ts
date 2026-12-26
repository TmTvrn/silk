/**
 * One of the staff. On the wall it goes on all eights with its back to you and
 * its face to whatever is ahead; along a ledge it goes on six, upright, as it
 * has seen the guests do, and has its hands free for the house's things.
 */
import * as THREE from "three";
import { clamp, clamp01, lerp } from "../../../shared/math.ts";
import type { Script } from "../../stage/cast.ts";
import type { Bones } from "../../props/puppet/joints.ts";
import { bonesOf, joint } from "../../props/puppet/joints.ts";
import type { Modelled } from "../staff/cargo.ts";
import type { Crawl } from "../staff/crawler.ts";
import { footfall } from "../staff/crawler.ts";
import type { Watch } from "../watch.ts";
import { Reach, UNIT, px } from "./joints.ts";

/** Pixels of the model to one of its lengths: spread out on the wall, and standing up. */
const FLAT = 470;
const TALL = 395;
/** How far the middle of the drawing is above the model's own, flat; and its soles below it, standing. */
const MIDDLE = px(150);
const SOLES = px(1262 - 830);
/** Not quite as far out as it is drawn: its legs are only so long. */
const NEARER = 0.84;
/** Where the wall is, from the middle of it. */
const WALL = px(138);
/** From its wrist to its fingertips. */
const HAND = px(92);
/** How high its hands are when it holds something over its head. */
const OVER = px(560);

const LEGS = ["A", "B", "C"] as const;
const [to, pole, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

interface Side {
  readonly o: 1 | -1;
  readonly arm: Reach;
  readonly made: THREE.Vector3;
  readonly legs: readonly Reach[];
}

export class Servant {
  readonly root: THREE.Group;
  /** What it holds hangs on this. */
  readonly load: THREE.Object3D;
  private readonly script: Script<"staff">;
  private readonly bones: Bones;
  private readonly belly: THREE.Object3D;
  private readonly chest: THREE.Object3D;
  private readonly head: THREE.Object3D;
  /** Where they were made to be. */
  private readonly bellyY: number;
  private readonly neck: THREE.Vector3;
  private readonly sides: readonly Side[];
  private readonly eyes: readonly THREE.Object3D[];
  private held: Modelled | "none" = "none";

  constructor(root: THREE.Group, script: Script<"staff">) {
    this.root = root;
    this.script = script;
    root.rotation.order = "ZYX";
    const bones = (this.bones = bonesOf(root));
    this.belly = joint(bones, "belly");
    this.chest = joint(bones, "chest");
    this.head = joint(bones, "head");
    this.load = joint(bones, "load");
    this.eyes = [joint(bones, "eyeL"), joint(bones, "eyeR")];
    this.bellyY = this.belly.position.y;
    this.neck = this.head.position.clone();
    this.sides = ([-1, 1] as const).map((o) => {
      const k = o < 0 ? "L" : "R";
      return {
        o, made: new THREE.Vector3(o * 82, -92, 2).normalize(),
        arm: new Reach(bones, `arm${k}`, `fore${k}`, `hand${k}`),
        legs: LEGS.map((n) => new Reach(bones, `thigh${n}${k}`, `shin${n}${k}`, `foot${n}${k}`))
      };
    });
  }

  /** `y` is the world height that it measures from. */
  pose(c: Crawl, w: Watch, y: number, load: Modelled | "none" = "none", late = 0): void {
    if (this.held !== load) this.script.grip(this.root, load);
    this.held = load;
    this.belly.position.y = this.bellyY;
    this.belly.rotation.set(0, 0, 0);
    if (c.ground === undefined) this.flat(c, y);
    else this.tall(c, w, y, c.ground, late);
    const blink = (w.time * 0.29 + c.x * 0.13 + c.size * 7) % 1 < 0.025 ? 0.15 : 1;
    for (const eye of this.eyes) eye.scale.y = blink;
  }

  /** Looks up by `pitch`, turning about the middle of its head and not its neck. */
  private look(pitch: number, yaw: number, roll = 0): void {
    const { head, neck } = this;
    head.rotation.set(pitch, yaw, roll, "YXZ");
    to.set(0, px(123), 0);
    head.position.copy(neck).add(to);
    head.position.sub(to.applyQuaternion(head.quaternion));
  }

  private flat(c: Crawl, y: number): void {
    const { chest, root } = this;
    const k = c.size * (c.seen ?? 1);
    const s = (k * UNIT) / FLAT;
    root.scale.setScalar(s);
    root.rotation.set(0, Math.PI, c.heading);
    const [sin, cos] = [Math.sin(c.heading), Math.cos(c.heading)];
    root.position.set(c.x + sin * MIDDLE * s, y + c.y - cos * MIDDLE * s, 0);
    // Asleep, its face is in its arms; frightened, it looks round at you.
    const asleep = clamp01((c.tuck - 0.6) * 4);
    const wary = clamp01(c.tuck / 0.28) * (1 - asleep);
    const walks = Math.sin(c.walked * 7.5);
    this.look(lerp(-2.05 - 0.4 * wary - 0.25 * c.paws, -0.9, asleep), 0.16 * walks * (1 - wary), 0.25 * wary * Math.sin(c.beat * 0.2 + c.x));
    chest.rotation.set(0.12 * c.paws, 0, -0.07 * walks);
    const unit = px(FLAT);
    const fold = 1 - 0.3 * asleep;
    for (const { arm, legs, made, o } of this.sides) {
      // It has its back to you, so its left is on the right.
      const side = o < 0 ? 1 : -1;
      for (let p = 0; p < 4; p++) {
        const { lift, u, v } = footfall(c, p, side);
        to.set(o * u * NEARER * fold * unit, v * NEARER * fold * unit + MIDDLE, WALL - px(70) * lift);
        const leg = legs[p - 1];
        if (leg) {
          pole.set(o, 0.2, -1.2);
          leg.to(to, pole);
          continue;
        }
        pole.set(o, 0.1, -1);
        to.z = lerp(to.z, -px(60), c.paws);
        way.copy(to).sub(joint(this.bones, o < 0 ? "armL" : "armR").position).normalize();
        to.addScaledVector(way, -HAND);
        arm.to(to, pole);
        arm.point(made, way);
      }
    }
  }

  private tall(c: Crawl, w: Watch, y: number, ground: number, late: number): void {
    const { belly, chest, held, load, root } = this;
    const k = c.size * (c.seen ?? 1);
    const s = (k * UNIT) / TALL;
    const yaw = c.away ? Math.PI - 0.5 * Math.sin(c.heading) : -1.05 * Math.sin(c.heading);
    const near = c.away ? 0 : clamp01(c.tuck / 0.28);
    root.scale.setScalar(s);
    root.rotation.set(0, yaw, 0);
    root.position.set(c.x, y + ground + SOLES * s, 0);
    const beat = c.walked * 7.5;
    const drop = px(46 + 95 * c.tuck);
    belly.position.y = this.bellyY - drop + px(9) * Math.abs(Math.sin(beat));
    const hurry = c.hands === "out" ? 0.3 : 0;
    belly.rotation.set(0.06 + hurry - (c.away ? 0.16 : 0), 0, 0.05 * Math.sin(beat));
    chest.rotation.set(0.04 * Math.sin(w.time * 1.8 + c.x) + 0.1 * near, 0, -0.08 * Math.sin(beat));
    // Straight ahead; at you, when you come by; or up, at the light.
    this.look((c.away ? -0.5 - 0.3 * c.paws : -hurry * 0.6) + 0.05 * Math.sin(beat * 2), c.away ? 0.3 * Math.sin(w.time * 0.5 + c.x * 3) : -yaw * 0.8 * near, 0.12 * near * Math.sin(w.time * 2 + c.x));
    const long = px(TALL);
    for (const { arm, legs, made, o } of this.sides) {
      legs.forEach((leg, i) => {
        const { lift, reach } = footfall(c, i + 1, o);
        to.copy(leg.rest);
        to.z += reach * long;
        // The floor stays where it is, whatever the rest of it does.
        to.y += drop + px(56) * lift;
        pole.set(o * 1.2, 0.15, 0.5 - i * 0.5);
        to.applyAxisAngle(ACROSS, -belly.rotation.x);
        leg.to(to, pole);
      });
      if (held !== "none") continue;
      const wave = Math.sin(c.beat + o * 1.4);
      if (c.hands === "up") {
        to.set(o * px(96), OVER + px(8) * Math.sin(beat + o), px(20));
        way.set(-o * 0.25, 0.9, 0.35).normalize();
        pole.set(o, 0, 0.3);
      } else if (c.hands === "out") {
        // Not in anger. They only want to help him with his coat.
        to.set(o * px(88 + 14 * wave), px(60 + 24 * Math.sin(beat * 0.5 + o * 1.3)), px(205));
        way.set(-o * 0.12, 0.35, 0.9).normalize();
        pole.set(o, -0.6, 0);
      } else {
        const swing = Math.sin(beat * 0.5 + (o > 0 ? Math.PI : 0));
        to.set(o * lerp(px(178), px(120), c.paws), lerp(-px(20), px(190 + 40 * wave), c.paws), lerp(px(50 + 60 * swing), px(150), c.paws));
        way.set(o * 0.25, lerp(-0.9, 0.9, c.paws), 0.35).normalize();
        pole.set(o, -0.5, -0.4);
      }
      arm.to(to, pole);
      arm.point(made, way);
    }
    if (held === "none") return;
    // It is late round every corner, and at every step.
    // What is flat is held up for you to see, or there would be only the edge of it.
    const show = held === "wing" || held === "leaf" ? -yaw * 0.7 : 0;
    load.rotation.set(0.05 * Math.sin(beat * 2 - 0.6), show, clamp(late, -0.5, 0.5) * 0.7 + 0.05 * Math.sin(beat - 0.5));
    this.script.live(root, w.time);
  }
}
const ACROSS = new THREE.Vector3(1, 0, 0);
