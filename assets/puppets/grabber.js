// A Grabber: one of her young, dressed for the evening in somebody else's gloves, and wound about with whatever thread it has had off people.
import * as THREE from 'three';
import * as spiderling from './spiderling.js';
import { V, PI, UNIT, sin, cos, step, tube, turned, ball, rnd, puppet, reseed } from './workshop.js';
import { bead, facing } from './tailoring.js';

export { setState, states, flex } from './spiderling.js';
export const sheet = { sets: [...new Set([...spiderling.sheet.sets, 'gentleman', 'guests'])] };
export const surfacesFor = paints => {
  const { make } = paints, own = spiderling.surfacesFor(paints);
  return {
    ...own, satin: make('gentleman.linen', { color: '#ffffff', bump: .4, roughness: .7, sheen: .8, sheenRoughness: .3, sheenColor: '#ffffff', clearcoat: .3 }), pearl: make('silkworm.polished', { color: '#fff8f0', roughness: .25, clearcoat: 1 }), wool: make('silkworm.thread', { color: '#fff0d8' }), bow: make('guests.crimson', { color: '#ffb0b8' }),
    // only those on duty have red ones
    red: new THREE.MeshPhysicalMaterial({ color: '#e0a030', emissive: '#ff9a20', emissiveIntensity: .22, roughness: .08, clearcoat: 1, clearcoatRoughness: .03, vertexColors: true, name: 'amber' }),
  };
};

/** The front two pairs, in the model's numbers: ankle, foot, and which way the claw goes from there. */
const HANDS = [[3, [1.06, -4.27, .52], [.17, -5.20, -.12], [-.12, -1, .1]], [2, [2.43, -2.72, -.40], [1.79, -3.62, -.92], [-.18, -1, 0]]];

const finger = (a, b, r) => { const d = b.clone().sub(a); return facing(bead(V(), [r, r, d.length() * .5 + r * .7], 80, 50), d).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };

export function build(mats, detail = 1) {
  const root = spiderling.build(mats, detail), { bones } = root.userData; reseed(19);
  // They do not hang by it, and nobody will see the down on them in the dark.
  for (const n of ['thread', 'cage']) for (const mesh of [...bones[n].children]) if (mesh.isMesh && (n === 'thread' || mesh.name.endsWith('fuzz'))) mesh.removeFromParent();
  const p = puppet('gloves', 0, 0, mats), { add, bone } = p, on = [];
  const to = (name, at) => { bone(name, 'root', at); on.push(name); };
  for (const s of [-1, 1]) for (const [i, a, f, c] of HANDS) {
    const q = v => V(v[0] * s, v[1], v[2]).multiplyScalar(UNIT), ankle = q(a), foot = q(f), d = V(c[0] * s, c[1], c[2]).normalize(), out = V(d.y, -d.x, .3).normalize(), S = s < 0 ? 'L' : 'R', far = ankle.clone().sub(foot).multiplyScalar(.82).add(foot);
    to(`foot${i}${S}`, ankle); add('satin', tube([far, far.clone().lerp(foot, .5).add(V(s * 6, 0, 4)), foot], turned([[0, 21], [.12, 17], [.6, 13], [1, 14]]), { seg: 90, sides: 90 }), tube([far.clone().lerp(foot, -.05), far.clone().lerp(foot, .05)], 22, { seg: 1, sides: 90 })); add('pearl', ball(far.clone().lerp(foot, .3).add(V(s * 13, 0, 9)), 6, { nu: 60, nv: 40 }));
    to(`claw${i}${S}`, foot); const palm = foot.clone().addScaledVector(d, 16); add('satin', ball(palm, [21, 22, 16], { nu: 110, nv: 80 }));
    for (let k = 0; k < 4; k++) { const w = (k - 1.4) * .42, b = palm.clone().addScaledVector(d, 13).addScaledVector(out, w * 26), e = b.clone().addScaledVector(d, 30 - 5 * Math.abs(k - 1.4)).addScaledVector(out, w * 20).add(V(0, 0, 7)); if (k < 3) add('satin', finger(b, e, 9)); }
    add('satin', finger(palm.clone().addScaledVector(out, -s * 14), palm.clone().addScaledVector(out, -s * 34).addScaledVector(d, 16), 9));
  }
  // turns of thread that used to be yours, and a bow, for it is dressed
  const C = V(0, (796 - 577), 0); to('cage', V(0, 70, -6)); for (let i = 0; i < 4; i++) { const t = rnd(-.5, .5), h = rnd(-40, 40), r = 132 + i * 4; add('wool', tube(Array.from({ length: 14 }, (_, k) => { const a = k / 7 * PI; return C.clone().add(V(sin(a) * r, h + sin(a + i) * 46 * t - 14 * step(.6, 1, cos(a)), cos(a) * r)); }), 8, { ring: true, seg: 220, sides: 50, tile: 60 })); }
  to('head', V(3, -76, 10)); for (const s of [-1, 1]) add('bow', ball(V(4 + s * 25, -34, 80), [25, 16, 9], { nu: 100, nv: 70, turn: [0, 0, s * .25], bend: q => { q.y *= .5 + .5 * Math.min(1, Math.abs(q.x) / 14 + (q.x * s > 0 ? .5 : 0)); } })); add('bow', ball(V(4, -34, 87), 10, { nu: 70, nv: 50 }));
  const made = p.finish(); root.userData.triangles += made.userData.triangles;
  for (const name of new Set(on)) for (const mesh of [...made.userData.bones[name].children]) if (mesh.isMesh) bones[name].add(mesh);
  spiderling.setState(root, 'hang'); return root;
}
