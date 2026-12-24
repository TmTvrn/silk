// Keeps the puppet's legs out of one another, and out of her silk, thimble and hood.
// Inverse kinematics puts a foot where the game wants it, and knows nothing of what is in the way. So here each leg is a chain of
// sticks with thickness: it is drawn toward that pose a little at a time, and whatever it runs into pushes it off.
// A leg remembers where it was, so it slides round things and never appears on the far side of them.

const { min, max, sqrt, hypot, ceil } = Math;
const clamp = x => (x < 0 ? 0 : x > 1 ? 1 : x);

/** How thick the sticks are: upper leg, lower leg, and the two halves of the last joint; then a hair's breadth between. */
const THICK = [.14, .125, .08, .09], HAIR = .02;
/** Each stick's ends, as shares of the knee, ankle and foot (the hip is fixed). The claws reach past the foot. */
const ENDS = [[[0, 0, 0], [1, 0, 0]], [[1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, .48, .52]], [[0, .48, .52], [0, -.14, 1.14]]];
/** Which legs pass in front where they cross: hands, second pair, third, and the ones on her line. */
const LAYER = [3, 1, 0, 2];
const STEP = .11;

export function solidLegs(count) {
  // knee, ankle and foot of each leg, on her body between frames and in the world during one
  const at = new Float64Array(count * 9), kept = new Float64Array(count * 9), known = new Array(count).fill(false);
  const a = new Float64Array(count * 4 * 3), b = new Float64Array(count * 4 * 3);      // the sticks' ends

  /** Where a stick is now. */
  function place(legs, i) {
    const l = legs[i], o = i * 9, h = l.at, w = l.bow;
    const put = (to, q, s, bow) => {
      const [k, n, f] = s, r = 1 - k - n - f;
      to[q] = h.x * r + at[o] * k + at[o + 3] * n + at[o + 6] * f + w.x * bow; to[q + 1] = h.y * r + at[o + 1] * k + at[o + 4] * n + at[o + 7] * f + w.y * bow; to[q + 2] = h.z * r + at[o + 2] * k + at[o + 5] * n + at[o + 8] * f + w.z * bow;
    };
    for (let j = 0; j < 4; j++) { const q = (i * 4 + j) * 3; put(a, q, ENDS[j][0], j === 3 ? 1 : 0); put(b, q, ENDS[j][1], j === 2 ? 1 : 0); }
  }
  /** Moves the place `t` along stick j of leg i by this much, by moving the joints it hangs from. */
  function push(i, j, t, x, y, z) {
    const [p, q] = ENDS[j], o = i * 9; let sum = 0;
    const s = [0, 1, 2].map(c => p[c] + (q[c] - p[c]) * t); for (const c of s) sum += c * c;
    if (sum < .02) return; pushed++;
    for (let c = 0; c < 3; c++) { const k = s[c] / max(sum, .04); at[o + c * 3] += x * k; at[o + c * 3 + 1] += y * k; at[o + c * 3 + 2] += z * k; }
  }
  /** Bone lengths, from the hip out. A foot that has hold of something draws the rest of its leg after it first. */
  function lengths(l, i, last) {
    const o = i * 9, h = l.at;
    if (l.grip && !last) {
      const g = l.goal[2];
      for (let c = 0; c < 3; c++) at[o + 6 + c] += ((c ? c > 1 ? g.z : g.y : g.x) - at[o + 6 + c]) * .6;
      const p = at[o + 3] - at[o + 6], q = at[o + 4] - at[o + 7], r = at[o + 5] - at[o + 8], k = (l.s / (hypot(p, q, r) || 1) - 1) * .9;
      at[o + 3] += p * k; at[o + 4] += q * k; at[o + 5] += r * k;
    }
    // not quite straight, nor folded shut
    let x = at[o + 3] - h.x, y = at[o + 4] - h.y, z = at[o + 5] - h.z, d = hypot(x, y, z) || 1; const far = min(max(d, .55), (l.f + l.t) * .992) / d;
    at[o + 3] = h.x + x * far; at[o + 4] = h.y + y * far; at[o + 5] = h.z + z * far;
    for (let n = 0; n < 2; n++) {
      x = at[o] - h.x; y = at[o + 1] - h.y; z = at[o + 2] - h.z; d = hypot(x, y, z) || 1; let k = l.f / d;
      at[o] = h.x + x * k; at[o + 1] = h.y + y * k; at[o + 2] = h.z + z * k;
      x = at[o + 3] - at[o]; y = at[o + 4] - at[o + 1]; z = at[o + 5] - at[o + 2]; d = hypot(x, y, z) || 1; k = n ? l.t / d - 1 : (l.t / d - 1) / 2;
      if (!n) { at[o] -= x * k; at[o + 1] -= y * k; at[o + 2] -= z * k; }
      at[o + 3] += x * k; at[o + 4] += y * k; at[o + 5] += z * k;
    }
    x = at[o + 6] - at[o + 3]; y = at[o + 7] - at[o + 4]; z = at[o + 8] - at[o + 5]; d = l.s / (hypot(x, y, z) || 1);
    at[o + 6] = at[o + 3] + x * d; at[o + 7] = at[o + 4] + y * d; at[o + 8] = at[o + 5] + z * d;
  }

  // nearest places on two sticks: s along the first, t along the second
  let pushed = 0, s = 0, t = 0, nx = 0, ny = 0, nz = 0, gap = 0;
  function nearest(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = dx - cx, vy = dy - cy, vz = dz - cz, wx = ax - cx, wy = ay - cy, wz = az - cz;
    const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, den = A * C - B * B;
    s = den > 1e-9 ? clamp((B * E - C * D) / den) : .5; t = clamp((B * s + E) / C); s = clamp((B * t - D) / A);
    nx = wx + ux * s - vx * t; ny = wy + uy * s - vy * t; nz = wz + uz * s - vz * t; gap = hypot(nx, ny, nz);
  }

  function legsApart(legs, share) {
    for (let i = 0; i < count; i++) for (let k = i + 1; k < count; k++) {
      const l = legs[i], m = legs[k]; if (l.cut || m.cut) continue;
      for (let j = 0; j < 4; j++) for (let n = 0; n < 4; n++) {
        const p = (i * 4 + j) * 3, q = (k * 4 + n) * 3, want = THICK[j] + THICK[n] + HAIR;
        if (max(min(a[p], b[p]) - max(a[q], b[q]), min(a[q], b[q]) - max(a[p], b[p])) > want || max(min(a[p + 1], b[p + 1]) - max(a[q + 1], b[q + 1]), min(a[q + 1], b[q + 1]) - max(a[p + 1], b[p + 1])) > want) continue;
        nearest(a[p], a[p + 1], a[p + 2], b[p], b[p + 1], b[p + 2], a[q], a[q + 1], a[q + 2], b[q], b[q + 1], b[q + 2]);
        if (gap >= want) continue;
        const deep = (want - gap) * share, g = gap || 1; nx /= g; ny /= g; nz /= g;
        // leaning the way they are meant to pass, so that they do slide by
        if (l.side === m.side) { nz += (LAYER[l.pair] > LAYER[m.pair] ? .3 : -.3); const r = hypot(nx, ny, nz) || 1; nx /= r; ny /= r; nz /= r; }
        // a stick gives less near its hip, and a foot with something in its grip gives least
        const wl = (j ? 1 : max(.05, s)) * (l.grip && j > 1 ? .15 : 1), wm = (n ? 1 : max(.05, t)) * (m.grip && n > 1 ? .15 : 1), mine = deep * wl / (wl + wm), yours = deep * wm / (wl + wm), was = t;
        push(i, j, s, nx * mine, ny * mine, nz * mine); push(k, n, was, -nx * yours, -ny * yours, -nz * yours);
        place(legs, i); place(legs, k);
      }
    }
  }

  /** Out of a round thing: `m` takes the world to it, `back` returns; it is a ball once each axis is divided by its reach. */
  function clear(legs, i, j, solid, share) {
    const p = (i * 4 + j) * 3, l = legs[i], e = solid.into, r = THICK[j] + HAIR, [X, Y, Z] = solid.reach, sx = 1 / (X + r), sy = 1 / (Y + r), sz = 1 / (Z + r);
    const ax = (e[0] * a[p] + e[4] * a[p + 1] + e[8] * a[p + 2] + e[12]) * sx, ay = (e[1] * a[p] + e[5] * a[p + 1] + e[9] * a[p + 2] + e[13]) * sy, az = (e[2] * a[p] + e[6] * a[p + 1] + e[10] * a[p + 2] + e[14]) * sz;
    const bx = (e[0] * b[p] + e[4] * b[p + 1] + e[8] * b[p + 2] + e[12]) * sx, by = (e[1] * b[p] + e[5] * b[p + 1] + e[9] * b[p + 2] + e[13]) * sy, bz = (e[2] * b[p] + e[6] * b[p + 1] + e[10] * b[p + 2] + e[14]) * sz;
    const ux = bx - ax, uy = by - ay, uz = bz - az, from = j ? 0 : solid.from, k = max(from, clamp(-(ax * ux + ay * uy + az * uz) / (ux * ux + uy * uy + uz * uz || 1)));
    const x = ax + ux * k, y = ay + uy * k, z = az + uz * k, d = hypot(x, y, z);
    if (d >= 1) return;
    const f = (1 / (d || 1) - 1) * share, gx = x * f / sx, gy = y * f / sy, gz = z * f / sz, o = solid.out;
    push(i, j, k, o[0] * gx + o[4] * gy + o[8] * gz, o[1] * gx + o[5] * gy + o[9] * gz, o[2] * gx + o[6] * gy + o[10] * gz);
    place(legs, i);
  }

  /** Off a thin fixed stick: her line, or a pin. */
  function off(legs, i, j, rod, share) {
    const p = (i * 4 + j) * 3, want = THICK[j] + rod.r + HAIR, c = rod.a, d = rod.b;
    nearest(a[p], a[p + 1], a[p + 2], b[p], b[p + 1], b[p + 2], c.x, c.y, c.z, d.x, d.y, d.z);
    if (gap >= want) return;
    const f = (want - gap) / (gap || 1) * share; push(i, j, s, nx * f, ny * f, nz * f); place(legs, i);
  }

  function sort(legs, solids, rods, share, last) {
    legsApart(legs, share);
    for (let i = 0; i < count; i++) {
      const l = legs[i]; if (l.cut) continue;
      for (const solid of solids) for (let j = 0; j < (solid.touch ? 3 : 4); j++) clear(legs, i, j, solid, share);
      for (const rod of rods) for (let j = 0; j < 4; j++) if (!(rod.held && l.pair === 3 && j > 1)) off(legs, i, j, rod, share);
      lengths(l, i, last); place(legs, i);
    }
  }

  return {
    forget() { known.fill(false); },
    /**
     * legs: { at: hip, goal: [knee, ankle, foot], bow, f, t, s, side, pair, grip, cut }. The answer is left in each one's `goal`.
     * solids: { into, out, reach, from, touch } with `from` the share of an upper leg that is let off, being joined on there.
     */
    solve(legs, body, solids, rods) {
      const e = body.elements; let most = 0;
      legs.forEach((l, i) => {
        const o = i * 9; if (l.cut) { known[i] = false; return; }
        for (let c = 0; c < 3; c++) {
          const g = l.goal[c], q = o + c * 3;
          if (known[i]) { const x = kept[q], y = kept[q + 1], z = kept[q + 2]; at[q] = e[0] * x + e[4] * y + e[8] * z + e[12]; at[q + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; at[q + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; }
          else { at[q] = g.x; at[q + 1] = g.y; at[q + 2] = g.z; }
          most = max(most, hypot(g.x - at[q], g.y - at[q + 1], g.z - at[q + 2]));
        }
        place(legs, i);
      });
      // toward the pose in steps too short to pass through anything
      const steps = min(5, max(1, ceil(most / STEP)));
      for (let n = 0; n < steps; n++) {
        legs.forEach((l, i) => {
          if (l.cut) return;
          for (let c = 0; c < 3; c++) {
            const g = l.goal[c], q = i * 9 + c * 3, x = g.x - at[q], y = g.y - at[q + 1], z = g.z - at[q + 2], k = min(1, STEP / (hypot(x, y, z) || 1));
            at[q] += x * k; at[q + 1] += y * k; at[q + 2] += z * k;
          }
          lengths(l, i); place(legs, i);
        });
        for (let k = 0; k < 3; k++) sort(legs, solids, rods, .8);
      }
      // as many times as it takes, and three more for the lengths of the bones
      for (let k = 0; k < 7; k++) { pushed = 0; sort(legs, solids, rods, 1, false); if (!pushed) break; }
      for (let k = 0; k < 3; k++) sort(legs, solids, rods, 1, true);
      const [x0, y0, z0] = [e[12], e[13], e[14]];
      legs.forEach((l, i) => {
        if (l.cut) return; known[i] = true;
        for (let c = 0; c < 3; c++) {
          const q = i * 9 + c * 3, x = at[q] - x0, y = at[q + 1] - y0, z = at[q + 2] - z0;
          l.goal[c].set(at[q], at[q + 1], at[q + 2]);
          kept[q] = e[0] * x + e[1] * y + e[2] * z; kept[q + 1] = e[4] * x + e[5] * y + e[6] * z; kept[q + 2] = e[8] * x + e[9] * y + e[10] * z;
        }
      });
    },
  };
}
