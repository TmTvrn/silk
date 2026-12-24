// You, once you have learned to bite: the same silkworm with jaws of dark horn and a row of breathing holes down each side.
import { SHAPE, worm, surfacesFor as wool, flex as swing } from './silkworm.js';
import { mix, step } from './workshop.js';

export const sheet = { file: 'silkworm-2-biter', cx: 443, cy: 810, three: 1177, turn: 30, back: 1916, strips: [835, 1555], sets: ['silkworm'] };
export const surfacesFor = wool;
export const JAWS = {
  x: 54, y: 621, curve: [[56, 630, 186], [51, 645, 192], [35, 656, 189]], r: [[0, 10.5], [.3, 11.5], [.55, 9], [.85, 4.6], [1, 2.4]],
  color: (t, n) => { const k = step(.35, 1, t); return [mix(.026, .085, k) + .02 * n, mix(.013, .032, k) + .008 * n, mix(.009, .018, k)]; },
};
export const shape = { ...SHAPE, name: 'biter', seed: 31, jaws: JAWS, holes: { rings: [1, 2, 3, 4, 5, 6], r: 10, bound: true } };
export const build = (mats, detail = 1, who) => worm(shape, mats, detail, who === 'supple');
export const flex = [...swing, ['jawL', 'z', .18, 3], ['jawR', 'z', -.18, 3]];
