// The noise and the curves of workshop.js, to the last digit, several times as fast: a puppet asks about the same few places over and over, and this remembers them.
const { floor, sin } = Math, SIZE = 4096, KEY = new Float64Array(SIZE * 3).fill(NaN), CORNER = new Float64Array(SIZE * 8);
const hash = (x, y, z) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
/** Smooth 3D noise, about -1 to 1. */
export function noise(x, y = 0, z = 0) {
  const a = floor(x), b = floor(y), c = floor(z), n = (a * 73 + b * 179 + c * 283) & (SIZE - 1), k = n * 3, i = n * 8;
  if (KEY[k] !== a || KEY[k + 1] !== b || KEY[k + 2] !== c) {
    KEY[k] = a; KEY[k + 1] = b; KEY[k + 2] = c;
    for (let j = 0; j < 8; j++) CORNER[i + j] = hash(a + (j & 1), b + (j >> 1 & 1), c + (j >> 2));
  }
  let u = x - a, v = y - b, w = z - c; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const p = CORNER[i] + (CORNER[i + 1] - CORNER[i]) * u, q = CORNER[i + 2] + (CORNER[i + 3] - CORNER[i + 2]) * u, r = CORNER[i + 4] + (CORNER[i + 5] - CORNER[i + 4]) * u, s = CORNER[i + 6] + (CORNER[i + 7] - CORNER[i + 6]) * u;
  const e = p + (q - p) * v, f = r + (s - r) * v; return (e + (f - e) * w) * 2 - 1;
}
/** And its smooth curve through [x, y, y2, …] rows, with the slopes worked out once: at(x) gives the other columns. */
export function table(rows) {
  const n = rows[0].length - 1, m = rows.length, X = rows.map(r => r[0]), last = m - 1, near = j => j < 0 ? 0 : j > last ? last : j;
  const slope = Array.from({ length: n }, (_, k) => X.map((_, j) => { const y = i => rows[near(i)][k + 1], x = i => X[near(i)], a = x(j) - x(j - 1), b = x(j + 1) - x(j), da = a ? (y(j) - y(j - 1)) / a : 0, db = b ? (y(j + 1) - y(j)) / b : 0; return !a ? db : !b ? da : da * db <= 0 ? 0 : 2 * da * db / (da + db); }));
  return x => {
    let i = 0; while (i < m - 2 && x > X[i + 1]) i++;
    const h = X[i + 1] - X[i], t = Math.min(1, Math.max(0, (x - X[i]) / h)), t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, c = 3 * t2 - 2 * t3, d = t3 - t2, from = rows[i], to = rows[i + 1];
    const at = k => a * from[k + 1] + b * (slope[k][i] * h) + c * to[k + 1] + d * (slope[k][i + 1] * h);
    if (n === 1) return at(0);
    const out = new Array(n); for (let k = 0; k < n; k++) out[k] = at(k); return out;
  };
}
