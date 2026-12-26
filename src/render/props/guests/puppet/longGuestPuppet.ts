/** The Long Guest, going by. There are only so many lengths of him: each goes in at the far door and comes round again to the near one. */
import type * as THREE from "three";
import { clamp01 } from "../../../../shared/math.ts";
import { ARENA, GUESTS } from "../../../../sim/tuning.ts";
import type { LongGuest } from "../../../../sim/types.ts";
import { comeOut, doorOf, placeOf, stepOf } from "../draw/longGuest.ts";
import type { GuestMind } from "../mind.ts";
import { blink, Doll, LIFE } from "./doll.ts";
import type { GuestPuppet } from "./guestPuppets.ts";

const SIDES = ["L", "R"] as const;
const W = ARENA.HALF_WIDTH;
const { BODY, WARN } = GUESTS.LONG;
/** How far behind his nose his face is, and the first of his feet. */
const FACE = 0.4;
const FIRST = 1.45;

/** One length of him, and the feet under it. */
interface Length {
  readonly body: THREE.Object3D;
  readonly legs: readonly THREE.Object3D[];
  readonly feet: readonly THREE.Object3D[];
}

export class LongGuestPuppet implements GuestPuppet<"longGuest"> {
  readonly root: THREE.Group;
  private readonly doll: Doll;
  private readonly lengths: readonly Length[];
  private readonly apart: number;
  private readonly floor: number;

  constructor(root: THREE.Group, lengths: number, apart: number) {
    this.root = root;
    this.apart = apart / 100;
    const doll = (this.doll = new Doll(root));
    this.lengths = Array.from({ length: lengths }, (_, i) => ({
      body: doll.part(`seg${i}`), legs: SIDES.map((s) => doll.part(`leg${i}${s}`)), feet: SIDES.map((s) => doll.part(`foot${i}${s}`))
    }));
    this.floor = doll.part("seg0").position.y;
  }

  pose(g: LongGuest, m: GuestMind): void {
    const { apart, doll, floor, lengths, root } = this;
    const o = -g.side;
    doll.rest();
    // The way he is going is always his own +x, turned a little out of the wall so that you see who it is.
    root.position.set(0, g.y, 0);
    root.rotation.y = o > 0 ? 0 : Math.PI;
    const out = comeOut(g);

    for (const l of lengths) l.body.visible = false;
    const last = BODY - 1;
    // Those that are between the walls now, each played by the same length all the way across.
    const from = Math.max(0, Math.ceil((out - 2 * W - FIRST) / apart));
    for (let n = from; FIRST + n * apart < last && n < from + lengths.length; n++) {
      const behind = FIRST + n * apart;
      const { body, feet, legs } = lengths[n % lengths.length] as Length;
      const k = this.at(body, g, behind);
      if (k <= 0) continue;
      const p = stepOf(g, m, behind);
      body.position.y = floor + Math.sin(p) * 0.055;
      body.rotation.z = Math.cos(p) * 0.06;
      body.rotation.y = -Math.cos(p * 0.5) * 0.05;
      legs.forEach((leg, i) => {
        // The far one is half a step behind. They come up quickly and go down flat.
        const q = p + (i ? 0 : 2.4);
        leg.rotation.z = Math.cos(q) * 0.42;
        leg.position.y += Math.max(0, Math.sin(q)) * 0.16;
        // Loose at the heel, so that it slaps.
        (feet[i] as THREE.Object3D).rotation.z = -Math.cos(q) * 0.3 + Math.max(0, Math.sin(q + 0.9)) * 0.55;
      });
    }
    const tail = doll.part("tail");
    this.at(tail, g, last);
    const wag = Math.sin(stepOf(g, m, last));
    tail.rotation.z = wag * 0.06;
    doll.part("sign").rotation.z = wag * 0.35 - 0.2;

    this.head(g, m, o);
    this.doors(g, m, o);
  }

  /** Puts a piece of him where it goes, and shows it if that is between the walls. Returns how much of it is out. */
  private at(piece: THREE.Object3D, g: LongGuest, behind: number): number {
    const x = placeOf(g, behind);
    const k = comeOut(g) > 0 ? clamp01((W + 0.35 - Math.abs(x)) / 0.7) : 0;
    piece.visible = k > 0;
    piece.position.x = (x * -g.side) / LIFE;
    // He draws himself in to get through the door.
    piece.scale.set(0.6 + 0.4 * k, 0.72 + 0.28 * k, 0.72 + 0.28 * k);
    return k;
  }

  private head(g: LongGuest, m: GuestMind, o: number): void {
    const { doll } = this;
    const head = doll.part("head");
    if (this.at(head, g, FACE) <= 0) return;
    const p = stepOf(g, m, FACE);
    head.position.x -= 0.34 / LIFE;
    head.position.y += Math.sin(p) * 0.05;
    head.rotation.set(0, -0.6 * o, Math.sin(p * 0.5) * 0.07);
    // More asleep than not. He has just remembered something, and now he has forgotten it.
    const yawn = Math.max(0, Math.sin(m.clock * 1.3)) ** 4;
    doll.part("mouth").scale.set(1 + 0.3 * yawn, 0.45 + 1.5 * yawn, 0.7 + 0.5 * yawn);
    for (const [i, side] of SIDES.entries()) {
      doll.look(side, 0.6, 0.1 - 0.4 * m.alert, Math.min(1, 0.42 + 0.5 * yawn + blink(m.clock, 2.9)));
      doll.part(`feeler${side}`).rotation.z = 0.12 * Math.sin(p + i) - 0.1;
      doll.part(`whisk${side}`).rotation.z = 0.25 * Math.sin(p + i - 0.9);
    }
    doll.part("cap").rotation.z = 0.05 * Math.sin(p);
    for (let i = 1; i < 4; i++) doll.part(`cap${i}`).rotation.z = 0.14 * Math.sin(p - i * 0.9);
    // The candle is kept level, whatever else is not.
    doll.part("armR").rotation.z = 0.1 * Math.sin(p - 0.5);
    doll.part("hand").rotation.z = -0.1 * Math.sin(p - 0.5) - head.rotation.z;
    doll.part("armL").rotation.z = 0.3 * Math.sin(p);
    const flame = doll.part("flame");
    flame.scale.set(1, 1 + 0.25 * Math.sin(m.clock * 21), 1);
    flame.rotation.z = 0.45 + 0.12 * Math.sin(m.clock * 13);
  }

  private doors(g: LongGuest, m: GuestMind, o: number): void {
    const { doll } = this;
    for (const [i, side] of SIDES.entries()) {
      const s = i * 2 - 1;
      // His own is behind him, on the left of the model whichever way he goes.
      const own = s < 0;
      const k = doorOf(g, own);
      const door = doll.part(`door${side}`);
      door.visible = k > 0;
      door.position.x = (s * (W - 0.12)) / LIFE;
      door.scale.setScalar(0.4 + 0.6 * k);
      doll.part(`leaf${side}`).rotation.y = -1.9 * k * (o > 0 ? 1 : -1) * -s;
      const out = own ? clamp01(g.clock * 6) * clamp01((WARN + 0.06 - g.clock) * 9) : 0;
      for (const n of [0, 1]) {
        // Tapping, one and then the other, while he looks for his candle.
        const peep = doll.part(`peep${n}${side}`);
        peep.visible = out > 0;
        peep.position.x += s * 0.42 * (1 - out);
        peep.rotation.z = Math.max(0, Math.sin(m.clock * 14 + n * Math.PI)) * 0.55 * -s;
      }
    }
  }
}
