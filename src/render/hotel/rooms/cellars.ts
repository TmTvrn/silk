/** Under the stairs: what it all burns, what it all drinks, and what it all forgot. */
import { habit } from "../life/life.ts";
import { coals, fallen, pipe, wine } from "../paint/cellarage.ts";
import { horn, slipper, umbrella } from "../paint/lost.ts";
import type { Pad } from "../paint/pad.ts";
import { COPPER, IRON, OAK, RUST, SHELL, SLATE, SOOT, TERRACOTTA, WALNUT } from "../paint/pigments.ts";
import { hatbox, suitcase } from "../paint/traces.ts";
import { eyes, lamplight, passer } from "./company.ts";
import type { Room } from "./room.ts";
import { EDGE, METAL, WOOD, farEnd } from "./room.ts";

/** Nobody ever papered these. */
function bare(p: Pad, x0: number, ceil: number, floor: number): void {
  p.rect(x0, ceil, 19, floor - ceil, { h: 0.2, a: 0.07, e: 0, t: SOOT });
  for (let r = 0; r * 0.62 < floor - ceil; r++) for (let c = 0; c < 15; c++) p.rect(x0 + c * 1.3 - (r % 2) * 0.65, ceil + r * 0.62, 1.22, 0.55, { h: 0.4, a: 0.1 + p.rng.next() * 0.05, t: p.rng.next() < 0.3 ? TERRACOTTA : SOOT });
  p.fade("C", x0, ceil, 19, 5, 0, 0.6, 0);
  p.rect(x0, floor - 1.2, 19, 1.2, { h: 0.5, a: 0.13, t: SLATE });
}

/** As much as there has ever been. Something has made itself comfortable in it. */
export const coalHole: Room = {
  paint: (p, x0, ceil, floor) => {
    bare(p, x0, ceil, floor);
    pipe(p, [[x0, ceil + 1.6], [x0 + 18, ceil + 1.6]], 0.6, RUST, 0.2);
    // A lid in the pavement, up there, and a little of the street through it.
    p.poly([[x0 + 9, ceil], [x0 + 12.6, ceil], [x0 + 11.4, ceil + 4.4], [x0 + 8.4, ceil + 4]], { h: 0.8, a: 0.16, t: IRON });
    coals(p, x0 + 7.2, floor - 1.1, 5.4, 5.6, 130);
    p.line([[x0 + 1.4, floor - 1.2], [x0 + 2.4, floor - 5.6]], 0.17, { ...EDGE, t: OAK });
    p.poly([[x0 + 0.8, floor - 1.2], [x0 + 1.5, floor - 2.4], [x0 + 2.1, floor - 2.1], [x0 + 1.9, floor - 1.1]], { h: 1, a: 0.26, t: IRON });
    farEnd(p, x0, ceil, floor);
  },
  stir: (b) => eyes(b, 6.4, 4.2, 0.24, 0.1, 5, 1 - b.night)
};

/** The good years are at the back. */
export const bins: Room = {
  paint: (p, x0, ceil, floor) => {
    bare(p, x0, ceil, floor);
    for (const [x, w] of [[0.9, 5], [6.8, 5], [12.9, 3.2]] as const) wine(p, x0 + x, ceil + 2.6, w, floor - ceil - 4);
    p.rect(x0 + 6.05, floor - 3, 0.2, 1.9, WOOD);
    fallen(p, x0 + 6.4, floor - 1.1, 1.1, 0.9);
    farEnd(p, x0, ceil, floor);
  },
  stir: (b) => passer(b, 8)
};

/** Everything has a number, and is on a hook, and somebody comes round to see that it still is. */
export const lostProperty: Room = {
  paint: (p, x0, ceil, floor) => {
    bare(p, x0, ceil, floor);
    p.line([[x0 + 0.6, ceil + 2.6], [x0 + 12, ceil + 2.6]], 0.12, METAL);
    for (let i = 0; i < 8; i++) umbrella(p, x0 + 1.4 + i * 1.32, ceil + 2.6, 1.3 + ((i * 5) % 3) * 0.16, [SLATE, WALNUT, SHELL, SOOT, COPPER][i % 5] ?? SOOT, 0.22);
    p.rect(x0 + 0.8, floor - 4, 11, 0.2, EDGE);
    for (const x of [0.9, 6.2, 11.6]) p.rect(x0 + x, floor - 4, 0.18, 2.9, WOOD);
    for (let i = 0; i < 7; i++) slipper(p, x0 + 1.8 + i * 1.5, floor - 4.02, 0.5, i % 2 ? SHELL : WALNUT, 0.26);
    suitcase(p, x0 + 2.2, floor - 1.1, 2, 1.4, WALNUT, 0.24);
    hatbox(p, x0 + 4.4, floor - 1.1, 0.7, SHELL, 0.26);
    horn(p, x0 + 8.6, floor - 1.1, 1.3);
    farEnd(p, x0, ceil, floor);
  },
  stir: (b) => {
    lamplight(b, 6, 5.2);
    // One of the umbrellas drips. It has not been out.
    const u = habit(b.t, 5, 0.6, b.id * 0.3);
    if (u >= 0) b.s.ball(b.x(4), b.foot + 6 - u * u * 4.8, 0.05, [0.3, 0.34, 0.36], 0.8, 1.4);
  }
};
