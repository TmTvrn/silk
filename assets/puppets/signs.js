// How the letters on the roof are made: the strokes of each, as [x, y] from 0 to 1, y from the foot up. No three.js here, for whoever only draws them.
const round = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * 2 * Math.PI; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
export const STROKES = {
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, .5], [1, .5]]],
  O: [round(.5, .5, .52, .5, .25, 1.25, 16)],
  T: [[[0, 1], [1, 1]], [[.5, 1], [.5, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, .5], [.78, .5]]],
  L: [[[0, 1], [0, 0], [1, 0]]],
  M: [[[0, 0], [0, 1], [.5, .38], [1, 1], [1, 0]]],
  R: [[[0, 0], [0, 1], ...round(.55, .74, .43, .26, .25, -.25, 7), [0, .48]], [[.42, .48], [1, 0]]],
  I: [[[.5, 0], [.5, 1]], [[.12, 1], [.88, 1]], [[.12, 0], [.88, 0]]],
};
export const WORD = 'HOTELMORI';
