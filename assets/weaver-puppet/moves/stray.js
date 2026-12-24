// The loose end of silk on her spool: a cord with weight, that swings after her and brushes over whatever it meets.
// It is a row of beads a fixed way apart. The first two are fast in the silk; the rest fall, and are kept out of her legs and her body.
// Its bones carry it (see `cord` in model.js), so with nothing moving it hangs as it was modelled.
import * as THREE from 'three';

const { min, max, ceil, exp, hypot, sqrt } = Math;
const V = () => new THREE.Vector3();
const WEIGHT = 17, AIR = 1.9, HALF = .034, STEP = 1 / 240, FAST = 2;

/** rest: where each bead was modelled. bones: one for each. */
export function strayEnd(rest, bones) {
  const N = rest.length, at = rest.map(p => p.clone()), was = rest.map(p => p.clone()), root = [V(), V()], from = [V(), V()];
  const gap = rest.slice(1).map((p, i) => p.distanceTo(rest[i])), two = rest.slice(2).map((p, i) => p.distanceTo(rest[i]));
  const along = (row, i) => row[min(N - 1, i + 1)].clone().sub(row[max(0, i - 1)]).normalize(), lay = rest.map((_, i) => along(rest, i));
  let old = [], fresh = true;

  /** Bead `i` out of a stick with round ends, and slowed a little by rubbing on it. */
  function offStick(i, s, o, k) {
    const p = at[i], ax = o.a.x + (s.a.x - o.a.x) * k, ay = o.a.y + (s.a.y - o.a.y) * k, az = o.a.z + (s.a.z - o.a.z) * k;
    const ux = o.b.x + (s.b.x - o.b.x) * k - ax, uy = o.b.y + (s.b.y - o.b.y) * k - ay, uz = o.b.z + (s.b.z - o.b.z) * k - az, wx = p.x - ax, wy = p.y - ay, wz = p.z - az;
    const t = max(0, min(1, (wx * ux + wy * uy + wz * uz) / (ux * ux + uy * uy + uz * uz || 1))), x = wx - ux * t, y = wy - uy * t, z = wz - uz * t, d = hypot(x, y, z), r = s.r + HALF;
    if (d >= r) return;
    const f = r / (d || 1) - 1; p.x += x * f; p.y += y * f; p.z += z * f; was[i].lerp(p, .06);
  }
  /** Out of a round thing, which is a ball once each axis is divided by its reach. */
  function offBall(i, b) {
    const p = at[i], e = b.into, [X, Y, Z] = b.reach, x = (e[0] * p.x + e[4] * p.y + e[8] * p.z + e[12]) / (X + HALF), y = (e[1] * p.x + e[5] * p.y + e[9] * p.z + e[13]) / (Y + HALF), z = (e[2] * p.x + e[6] * p.y + e[10] * p.z + e[14]) / (Z + HALF), d = sqrt(x * x + y * y + z * z);
    if (d >= 1) return;
    const f = 1 / (d || 1) - 1, o = b.out, gx = x * f * (X + HALF), gy = y * f * (Y + HALF), gz = z * f * (Z + HALF);
    p.x += o[0] * gx + o[4] * gy + o[8] * gz; p.y += o[1] * gx + o[5] * gy + o[9] * gz; p.z += o[2] * gx + o[6] * gy + o[10] * gz; was[i].lerp(p, .06);
  }
  function link(i, j, long, stiff) {
    const p = at[i], q = at[j], x = q.x - p.x, y = q.y - p.y, z = q.z - p.z, d = hypot(x, y, z) || 1, f = (long / d - 1) * stiff, k = i < FAST ? 0 : .5;
    p.x -= x * f * k; p.y -= y * f * k; p.z -= z * f * k; q.x += x * f * (1 - k); q.y += y * f * (1 - k); q.z += z * f * (1 - k);
  }
  function move(h, k, sticks, balls) {
    const drag = exp(-AIR * h);
    for (let i = 0; i < FAST; i++) { was[i].copy(at[i]); at[i].lerpVectors(from[i], root[i], k); }
    for (let i = FAST; i < N; i++) { const p = at[i], w = was[i], x = p.x, y = p.y, z = p.z; p.set(x + (x - w.x) * drag, y + (y - w.y) * drag - WEIGHT * h * h, z + (z - w.z) * drag); w.set(x, y, z); }
    for (let n = 0; n < 6; n++) {
      for (let i = 0; i < N - 2; i++) link(i, i + 2, two[i], i < FAST ? .12 : .05);         // it would rather keep the curl it was wound with
      for (let i = 1; i < N - 1; i++) link(i, i + 1, gap[i], 1);
      for (let i = FAST; i < N; i++) { for (const b of balls) offBall(i, b); sticks.forEach((s, j) => offStick(i, s, old[j], k)); }
    }
    for (let i = FAST; i < N; i++) { const p = at[i], q = at[i - 1], d = p.distanceTo(q), most = gap[i - 1] * 1.2; if (d > most) p.sub(q).multiplyScalar(most / d).add(q); }   // it is silk, not elastic
  }

  return {
    at,
    /** It has been carried somewhere else: let it settle there before it is seen. */
    forget() { fresh = true; },
    /** spool: her silk's matrix. sticks: { a, b, r }, always the same ones in the same order. balls: as `solids` in solid.js. */
    update(dt, spool, sticks, balls) {
      root.forEach((p, i) => p.copy(rest[i]).applyMatrix4(spool));
      if (fresh || old.length !== sticks.length || root[0].distanceTo(at[0]) > 4) {
        fresh = false; old = sticks.map(s => ({ a: s.a.clone(), b: s.b.clone() })); from.forEach((p, i) => p.copy(root[i]));
        rest.forEach((p, i) => was[i].copy(at[i].copy(p).applyMatrix4(spool)));
        for (let i = 0; i < 300; i++) move(STEP, 1, sticks, balls);
      } else {
        sticks.forEach((s, j) => { if (s.a.distanceTo(old[j].a) > 4) { old[j].a.copy(s.a); old[j].b.copy(s.b); } });
        const n = max(1, ceil(dt / STEP - .01)); for (let i = 1; i <= n; i++) move(dt / n, i / n, sticks, balls);
      }
      from.forEach((p, i) => p.copy(root[i])); sticks.forEach((s, j) => { old[j].a.copy(s.a); old[j].b.copy(s.b); });
      // each bone turns with its stretch of cord, and no more than it has to
      const q = new THREE.Quaternion().setFromRotationMatrix(spool), m = new THREE.Matrix4();
      for (let i = 0; i < N; i++) {
        q.premultiply(new THREE.Quaternion().setFromUnitVectors(lay[i].clone().applyQuaternion(q), along(at, i)));
        bones[i].matrix.makeRotationFromQuaternion(q).setPosition(at[i]).multiply(m.makeTranslation(-rest[i].x, -rest[i].y, -rest[i].z));
      }
    },
  };
}
