/** One of her young in iron and silk. It is told what the drawing is told, and does it with real legs. */
import * as THREE from "three";
import { clamp01, vary } from "../../../../shared/math.ts";
import { bonesOf, joint } from "../../puppet/joints.ts";
import type { Hung } from "../brood.ts";
import type { Bearing } from "../drawSpiderling.ts";
import { Leg } from "./leg.ts";
import type { Mood, Stance } from "./stances.ts";
import { LEGS } from "./stances.ts";

/** World units to one of the model's, and the height on the model that is the middle of the drawing. */
const SIZE = 0.32;
const MIDDLE = -0.14;
/** Its face is what you read, so it is a little large. */
const HEAD = 1.22;
const EYES = 1.18;

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const a = new THREE.Quaternion();
const b = new THREE.Quaternion();
const tail = new THREE.Vector3();

export class Spiderling {
  readonly root: THREE.Group;
  private readonly legs: readonly Leg[];
  private readonly body: THREE.Object3D;
  private readonly head: THREE.Object3D;
  private readonly eyes: readonly THREE.Object3D[];
  private readonly fangs: readonly [THREE.Object3D, THREE.Object3D];
  private readonly lids: THREE.Object3D;
  private readonly cage: THREE.Object3D;
  private readonly cageRest: THREE.Quaternion;
  private readonly thread: THREE.Object3D;

  constructor(root: THREE.Group, stances: Record<Mood, Stance>) {
    this.root = root;
    const bones = bonesOf(root);
    this.body = joint(bones, "body");
    this.head = joint(bones, "head");
    this.eyes = [joint(bones, "eyeL"), joint(bones, "eyeR")];
    this.fangs = [joint(bones, "fangL"), joint(bones, "fangR")];
    this.lids = joint(bones, "lids");
    this.cage = joint(bones, "cage");
    this.cageRest = this.cage.quaternion.clone();
    this.thread = joint(bones, "thread");
    // The model's moods let go of the thread. These hang from it whatever they feel.
    for (let i = 0; i < 5; i++) joint(bones, `finger${i}`).visible = true;
    const built = root.userData.legs as Record<string, readonly THREE.Vector3[]>;
    this.legs = LEGS.map((name, i) => new Leg(i, bones, built[name] as readonly THREE.Vector3[], stances));
    root.rotation.order = "ZYX";
    this.head.scale.setScalar(HEAD);
  }

  /** `tumble` is how far it has turned over on its way down. */
  pose(hung: Hung, m: Bearing, tumble: number): void {
    const { angle, size, squash, x, y } = hung;
    const { body, head, root } = this;
    const k = size * SIZE;
    const tall = k * (1 + squash);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Which way it is looking, seen from in there.
    const gu = m.gazeX * cos + m.gazeY * sin;
    const gv = m.gazeY * cos - m.gazeX * sin;
    root.scale.set(k * (1 - squash * 0.5), tall, k);
    // The whole of it comes round a little to whatever it is looking at.
    root.rotation.set(tumble, gu * 0.22 * (1 - m.tuck) + tumble * 0.7, angle);
    root.position.set(x + sin * MIDDLE * tall, y - cos * MIDDLE * tall, 0);
    body.rotation.z = Math.sin(m.clock * 1.1 + m.id) * 0.03;
    head.rotation.set(0.96 - gv * 0.12 + m.tuck * 0.25, gu * 0.2 * (1 - m.lids), Math.sin(m.clock * 0.8 + m.id) * 0.06 - m.trail * 0.4);
    this.face(m, gu, gv);
    this.spool(m, angle);
    for (const leg of this.legs) step(leg, m, gu, gv);

    // Where that leaves its tail, for the thread to come down to.
    const { cage, thread } = this;
    tail.copy(thread.position).applyQuaternion(cage.quaternion).add(cage.position).applyQuaternion(body.quaternion).add(body.position);
    tail.multiply(root.scale).applyEuler(root.rotation).add(root.position);
    hung.tailX = tail.x;
    hung.tailY = tail.y;
  }

  private face(m: Bearing, gu: number, gv: number): void {
    for (const eye of this.eyes) {
      eye.rotation.set(-gv * 0.4 - 0.1, gu * 0.45, 0);
      eye.scale.setScalar(EYES * (1 + 0.2 * m.splay));
    }
    // Lids come down over the front of its face, and go back up out of sight.
    this.lids.visible = m.lids > 0.12;
    this.lids.rotation.x = -(1 - clamp01(m.lids * 1.2)) * 0.6;
    const chew = Math.sin(m.clock * 6.5) * 0.14 + m.splay * 0.3;
    this.fangs[0].rotation.z = -chew;
    this.fangs[1].rotation.z = chew;
  }

  /** It breathes, and the silk on it goes round as it pays out. */
  private spool(m: Bearing, angle: number): void {
    const { body, cage, thread } = this;
    const breath = 1 + Math.sin(m.clock * (2.2 + vary(m.id, 8))) * 0.03;
    cage.scale.set(breath, 1 / breath, breath);
    cage.quaternion.setFromAxisAngle(FORWARD, m.trail * 0.5).multiply(this.cageRest).multiply(a.setFromAxisAngle(UP, m.wind * 6.28 + m.id));
    // Its thread goes straight up from wherever its tail is. The wrong way up, it goes through its fingers instead.
    thread.visible = m.grip < 0.5;
    a.copy(body.quaternion).multiply(cage.quaternion).invert();
    thread.quaternion.copy(a).multiply(b.setFromAxisAngle(FORWARD, -angle));
  }
}

/** The same moves as in the drawing, in its measures: each foot does its own version, a little late. */
function step(leg: Leg, m: Bearing, gu: number, gv: number): void {
  const { drawnAs, pair, side: o } = leg;
  const own = vary(m.id, 20 + drawnAs) - 0.5;
  const toward = (ku: number, kv: number, fu: number, fv: number, k: number): void => {
    if (k > 0.01) leg.toward((o * ku) / SIZE, kv / SIZE + MIDDLE, (o * fu) / SIZE, fv / SIZE + MIDDLE, k);
  };
  leg.like("wait", 1);
  leg.like("grip", m.grip);
  leg.like("tuck", m.tuck);
  if (pair === 3) {
    // Feeling the air between you.
    const paw = Math.sin(m.clock * 5 + o * 1.4) * 0.13;
    toward(0.36 + gu * o * 0.2, -0.26 + gv * 0.16 + paw * 0.4, 0.2 + gu * o * 0.8, -0.34 + gv * 0.8 + paw, m.reach * 0.9);
    leg.like("beg", m.beg);
    toward(0.3 + 0.05 * Math.sin(m.clock * 11), -0.62, 0.24 + 0.13 * Math.sin(m.clock * 11 + 0.6), -1.2, m.beg * 0.7);
    leg.like("hide", m.hide);
  }
  leg.like("pose", m.pose);
  // Both arms up and out, the way she does it, and shaking with the effort.
  if (pair === 3) toward(0.6, -0.3, 1, -0.9 + Math.sin(m.clock * 9 + o) * 0.06, m.pose);
  if (pair === 0) {
    // One foot over the other, up the thread.
    const hand = Math.sin(m.clock * 7 + (o > 0 ? Math.PI : 0));
    toward(0.42, 0.9 + hand * 0.08, 0.03, 1.22 + hand * 0.2, m.reel);
  }
  leg.like("splay", clamp01(m.splay * (1.1 + own * 0.4)));

  const idle = Math.sin(m.clock * (1.7 + own) + drawnAs * 2.1) * 0.05 * (1 - m.tuck);
  const lift = m.foot === drawnAs ? m.tap * 0.32 : 0;
  leg.swing(o * (idle + lift + own * 0.12) + m.trail * 0.7, o * (idle * 0.8 - lift * 0.4 + own * 0.1) + m.trail * 0.9);
}
