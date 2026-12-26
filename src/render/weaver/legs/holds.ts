/**
 * What there is to hold on each floor. Nothing is in here that is not painted
 * (hotel/): if a ledge or a rail is moved there, move it here.
 *
 * Each is a straight stretch, x from the middle of the shaft, y down from the
 * top of the tile it is painted on. The back wall repeats every three storeys,
 * the rails every 40.
 */
export type Bar = readonly [x0: number, y0: number, x1: number, y1: number];

const STOREY = 13;
export const BACK_TILE = STOREY * 3;
export const RAILS_TILE = 40;

const up = (x: number, y0 = 0, y1 = STOREY): Bar => [x, y0, x, y1];
const across = (y: number, half = 11): Bar => [-half, y, half, y];
/** The same on both sides. */
const both = (bar: Bar): Bar[] => [bar, [-bar[0], bar[1], -bar[2], bar[3]]];
/** A round thing, or the part of it between two angles (0 is to the right, a quarter turn is up). */
function ring(x: number, y: number, r: number, from = 0, to = Math.PI * 2): Bar[] {
  const n = Math.ceil((to - from) / 0.7);
  const at = (i: number): [number, number] => {
    const a = from + ((to - from) * i) / n;
    return [x + Math.cos(a) * r, y - Math.sin(a) * r];
  };
  return Array.from({ length: n }, (_, i) => [...at(i), ...at(i + 1)] as const);
}
const arch = (x: number, y: number, r: number): Bar[] => ring(x, y, r, 0.1, Math.PI - 0.1);

/** Three storeys, from the top one down: what they share, and what is only on that one. */
const wall = (every: readonly Bar[], ...each: readonly (readonly Bar[])[]): Bar[] =>
  [0, 1, 2].flatMap((f) => [...every, ...(each[f] ?? [])].map(([a, b, c, d]) => [a, b + f * STOREY, c, d + f * STOREY] as const));

/** Every floor has the lift's two guide rails; most still have its cables down one side. */
const RAILS = both(up(8.55, 0, RAILS_TILE));
const CABLE = up(7.27, 0, RAILS_TILE);

/** The lip of a stone ledge. */
const LEDGE = across(-0.8);
/** A washing line sags in the middle. */
const washing = (y: number): Bar[] => [[-11, y - 0.4, 0, y + 0.35], [0, y + 0.35, 11, y - 0.24]];

export interface Holds {
  back: readonly Bar[];
  rails: readonly Bar[];
}

export const HOLDS: readonly Holds[] = [
  // Lobby: pilasters, and a door surround on every storey.
  {
    back: wall([LEDGE, ...both(up(5.85, 1, 12)), ...both(up(4.5, 4.6, 12.2)), across(2.5, 2.6)]),
    rails: [...RAILS, CABLE, [-8.6, 5, 8.6, 5.5], [-8.6, 15, -3.1, 17.4]]
  },
  // Linen: her own washing lines.
  {
    back: wall([across(-0.35)], [...washing(1.7), ...washing(7.4)], [...washing(2.2), ...washing(7.9)], [...washing(1.6), ...washing(6.9)]),
    rails: [...RAILS, CABLE, [-8.6, 2.2, 0, 3.6], [0, 3.6, 8.6, 2.6], [-8.6, 12.4, 1, 14.2], [1, 14.2, 8.6, 12.8]]
  },
  // Kitchens: pipes, the flue, the rims of the fans.
  {
    back: wall([across(-0.5), across(1.1, 10), up(-7, 2), up(8.2)], ring(-1.6, 6.6, 3.4), ring(1.8, 6.6, 2.8), ring(-2.4, 6.6, 3.4)),
    rails: [...RAILS, CABLE, [-8.8, 6.1, 1.4, 4.5], across(13, 8.6)]
  },
  // Ballroom: gilt frames.
  {
    back: wall([LEDGE, ...both(up(3.85, 5.3, 11.8)), ...arch(0, 5.3, 3.85), across(11.75, 3.9), ...both(up(6, 5, 11.8))]),
    rails: [...RAILS, CABLE, [-8.6, 14.6, -4.6, 13.8]]
  },
  // Winter Garden: every glazing bar.
  {
    back: wall([across(-0.13), across(3.25), across(6.5), across(9.75), up(0), ...[2, 4, 6].flatMap((x) => both(up(x)))]),
    rails: [...RAILS, CABLE]
  },
  // Cellar: the arches the whole hotel stands on.
  {
    back: wall([LEDGE, ...both(up(5.85, 1, 12)), ...both(up(4.5, 4.6, 12.2)), across(2.5, 2.6)]),
    rails: [...RAILS, CABLE, [-8.6, 5, 8.6, 5.5], [-8.6, 15, -3.1, 17.4]]
  },
  // Nursery: round the niches, not in them.
  {
    back: wall([LEDGE, across(9.45), ...both(up(3.45, 4.4, 9.4)), ...both(up(7.75, 4.4, 9.4)), ...[-5.6, 0, 5.6].flatMap((x) => arch(x, 4.4, 2.15))]),
    rails: [...RAILS, CABLE]
  },
  // Loom: two beams to a storey, and the warp between them.
  {
    back: wall([across(1.2), across(2), across(12), ...[1.3, 2.6, 3.9, 5.2, 6.5].flatMap((x) => both(up(x, 2, 12)))]),
    rails: [...RAILS, CABLE, across(5.8, 8.8), across(9.1, 8.8)]
  },
  // Roof: girders and wheels.
  {
    back: wall([across(-0.3), ...both(up(6.8))], ring(-2.8, 6.8, 3.7), [[-7, 9.6, 7, 4], [-7, 3.2, -0.6, 7]], ring(2.6, 6.8, 3)),
    rails: [...RAILS, up(-7.2, 0, RAILS_TILE), up(6.2, 0, RAILS_TILE), [-8.8, 3, 8.8, 9], [1, 6, 8.8, 2.6], [-8.8, 17, -2.2, 14.6]]
  }
];

/** Round a lift door, measured the same way from its sill: so these are all above it. It hides the wall behind it. */
export const LANDING_TOP = 17.6;
export const DOORWAY: readonly Bar[] = [across(-1.5), ...both([2.3, -15.5, 4.8, -15.5]), ...both([4.8, -15.5, 7.4, -13]), ...both(up(7.4, -13, -1.5)), ...arch(0, -14.6, 2)];
