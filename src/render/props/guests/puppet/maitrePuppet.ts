/** The Maitre d'. Nothing about him moves but his eyes, and then everything does at once, and has to be put away again. */
import * as THREE from "three";
import { clamp, clamp01, lerp, smooth } from "../../../../shared/math.ts";
import type { Maitre } from "../../../../sim/types.ts";
import type { Senses } from "../../senses.ts";
import { mannersOf } from "../draw/maitre.ts";
import type { GuestMind } from "../mind.ts";
import { blink, Doll } from "./doll.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const SIDES = ["L", "R"] as const;
/** Which way each part of an arm lies as it was made, and so how far each has to turn for all three to be one line. */
const FOLDS = { arm: -0.953, fore: 1.716, claw: -1.222 } as const;
const TOWARD = 0.62;
/** How long his arm is as far as the wrist, from there to the middle of his glove, and what the drawing takes the whole of it to be. */
const WRIST = 1.6;
const GLOVE = 0.35;
const WHOLE = 1.95;

const along = new THREE.Matrix4();
const back = new THREE.Matrix4();
/** Draws a part out to `k` times its length along the way it lies, and no wider. */
function drawOut(part: THREE.Object3D, lies: number, k: number): void {
  part.matrixAutoUpdate = k === 1;
  if (k === 1) return;
  part.updateMatrix();
  part.matrix.multiply(along.makeRotationZ(lies)).multiply(back.makeScale(k, 1, 1)).multiply(back.makeRotationZ(-lies));
  part.matrixWorldNeedsUpdate = true;
}

export class MaitrePuppet implements GuestPuppet<"maitre"> {
  readonly root: THREE.Group;
  private readonly doll: Doll;

  constructor(root: THREE.Group) {
    this.root = root;
    this.doll = new Doll(root);
    root.rotation.order = "ZYX";
  }

  pose(g: Maitre, m: GuestMind, now: Senses): void {
    const { doll, root } = this;
    const { aim, far, folded, out, winds } = mannersOf(g, m, now);
    const o = -g.side;
    const gone = m.left > 0;
    const turn = TOWARD * (1 - Math.max(out, 0.6 * winds));
    doll.rest();
    root.position.set(g.x, g.y, 0);
    root.rotation.set(0, o > 0 ? -turn : -Math.PI + turn, m.left * 5 * g.side);
    doll.part("step").visible = !gone;

    // Up and back while he winds; over as far as he goes; and then very upright indeed.
    const tut = folded > 0.55 && folded < 1 ? Math.sin(((folded - 0.55) / 0.45) * Math.PI) : 0;
    const lean = 0.09 * winds - 0.3 * out + 0.06 * tut + 0.17 * m.awe - 0.62 * m.bow + m.rock.at * 0.03;
    const body = doll.part("body");
    body.rotation.z = lean;
    body.position.y += 0.12 * winds + 0.08 * tut - 0.14 * out + Math.sin(m.clock * 1.1) * 0.008;
    // Up his sleeves there is a great deal more arm; his gloves are only gloves.
    const longer = far > 1 && out === 1 ? Math.max(1, (far * WHOLE - GLOVE) / WRIST) : 1;
    SIDES.forEach((side, i) => {
      const s = i * 2 - 1;
      // His feet stay where they were.
      for (const n of [0, 1]) {
        doll.part(`thigh${n}${side}`).rotation.z = -lean * 1.3 + (gone ? Math.sin(m.clock * 18 + n + s) * 0.6 : 0);
        doll.part(`shin${n}${side}`).rotation.z = lean * 0.3;
      }
      // The near one goes first, both ways.
      const mine = out * (i ? 1 : clamp01(out * 1.15));
      const arm = doll.part(`arm${side}`);
      const shake = Math.sin(m.clock * 70 + s) * 0.03 * winds;
      arm.rotation.z = lerp(0.55 * winds + 0.12 * tut * s + 0.7 * m.awe + (i ? 0.25 : -0.5) * m.bow, aim - lean - FOLDS.arm + s * 0.05, mine) + shake;
      doll.part(`fore${side}`).rotation.z = lerp(0.35 * winds, FOLDS.arm - FOLDS.fore, mine);
      doll.part(`claw${side}`).rotation.z = lerp(0.7 * winds, FOLDS.fore - FOLDS.claw, mine) + (gone ? Math.sin(m.clock * 21 + s) : 0);
      drawOut(arm, FOLDS.arm, longer);
      drawOut(doll.part(`claw${side}`), FOLDS.claw, 1 / longer);
      doll.part(`tail${side}`).rotation.set(0, 0, -0.5 * out + 0.12 * winds + 0.02 * Math.sin(m.clock * 1.1));
      doll.part(`hem${side}`).rotation.z = -0.4 * out * Math.cos(m.clock * 14) + 0.2 * tut;
      doll.part(`wing${side}`).rotation.set(s * -(0.55 * winds + 0.9 * out), 0, -0.35 * winds - 0.7 * out);
    });
    doll.parts("rear", 3).forEach((rear, i) => {
      rear.rotation.z += -0.16 * winds + 0.12 * out + 0.015 * Math.sin(m.clock * 1.1 - i * 0.7);
    });
    this.napkin(m, folded, out, winds, longer);
    this.face(g, m, now, o, { folded, out, tut, winds });
  }

  /** It is flung out with the arm it is on, hangs crooked, and is given one good shake before it is straight. */
  private napkin(m: GuestMind, folded: number, out: number, winds: number, longer: number): void {
    const { doll } = this;
    const shake = folded > 0.5 && folded < 0.78 ? Math.sin(((folded - 0.5) / 0.28) * Math.PI) : 0;
    const flap = Math.sin(m.clock * 24) * shake;
    const napkin = doll.part("napkin");
    napkin.rotation.set(0.5 * shake, 0, -1.2 * out + 0.5 * flap - 0.25 * winds);
    napkin.scale.setScalar(1 + 0.18 * shake);
    drawOut(napkin, FOLDS.arm - napkin.rotation.z, 1 / longer);
    doll.part("fold").rotation.set(0.7 * shake, 0, 0.7 * out * Math.sin(m.clock * 13) - 0.8 * Math.sin(m.clock * 24 - 1) * shake + 0.015 * Math.sin(m.clock * 1.4));
  }

  private face(g: Maitre, m: GuestMind, now: Senses, o: number, f: { folded: number; out: number; tut: number; winds: number }): void {
    const { doll } = this;
    const gu = clamp((now.youX - g.x) * o * 0.09, -1, 1);
    // On the third beat there is nobody in the room but the big light. To the Colonel he shows his parting.
    const gv = lerp(lerp(clamp((now.youY - g.y) / 7, -1, 1), 1, m.awe), -1, m.bow);
    const calm = 1 - Math.max(f.winds, f.out);
    // Turned a little out into the room, and tilted when something has caught his eye.
    doll.part("head").rotation.set(0, o * (-0.35 * calm + 0.15 * gu * m.alert), 0.12 * gv * m.alert + 0.16 * f.winds - 0.2 * f.out + 0.22 * f.tut + 0.72 * m.awe - 0.35 * m.bow);
    doll.part("neck").rotation.z = 0.1 * f.winds - 0.15 * f.out;
    // While he is putting himself away he cannot bear to look.
    const lids = f.folded < 1 ? smooth(clamp01((f.folded - 0.08) / 0.1)) * (f.folded > 0.9 ? 0.4 : 0.8) : f.winds > 0 ? 0 : (0.26 + blink(m.clock, 6.3)) * (1 - m.awe) + 0.6 * m.bow;
    SIDES.forEach((side, i) => {
      const s = i * 2 - 1;
      doll.look(side, gu, gv, Math.min(1, lids));
      const feel = Math.sin(m.clock * 0.9 + i) * 0.04;
      doll.part(`feeler${side}`).rotation.set(s * 0.2 * f.winds, 0, feel + 0.5 * f.winds - 0.7 * f.out);
      doll.part(`whisk${side}`).rotation.z = feel * 1.6 + 0.3 * f.winds - 0.8 * f.out;
      doll.part(`jaw${side}`).rotation.x = s * -0.4 * Math.max(f.winds, f.out, 1.3 * m.awe);
    });
  }
}
