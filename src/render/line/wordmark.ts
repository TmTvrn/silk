/**
 * The title is the line itself: one unbroken thread that leaves her palps,
 * writes the word, and ends at you. Pulling on it unravels the word.
 */
type Pt = readonly [number, number];

const WORD: readonly Pt[] = [
  // s
  [-5.35, 0.12], [-4.85, 0.75], [-4.38, 1.62], [-4.12, 1.2], [-3.92, 0.55], [-4.18, 0.04], [-4.72, 0.02], [-4.98, 0.34],
  [-4.55, 0.16], [-3.7, 0.05], [-3.12, 0.55],
  // i
  [-2.76, 1.42], [-2.84, 0.8], [-2.8, 0.2], [-2.45, 0.0], [-1.98, 0.35],
  // l
  [-1.5, 1.3], [-1.02, 2.65], [-0.98, 3.42], [-1.32, 3.5], [-1.56, 2.7], [-1.58, 1.3], [-1.44, 0.28], [-1.02, 0.0], [-0.5, 0.34],
  // k
  [0.02, 1.3], [0.5, 2.65], [0.54, 3.42], [0.2, 3.5], [-0.04, 2.7], [-0.08, 1.3], [-0.09, 0.03], [0.1, 0.72], [0.58, 1.42],
  [1.06, 1.42], [1.1, 0.96], [0.58, 0.74], [0.98, 0.46], [1.38, 0.06], [1.86, 0.0], [2.6, 0.42]
];
const SCALE = 1.34;
const OX = 1.78;
export const BASELINE = -2.75;
export const DOT: Pt = [(-2.72 + OX) * SCALE, 2.2 * SCALE + BASELINE];

const catmull = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Resamples the word, from her mouth to the larva, into `n` evenly spaced points. */
export function writeWord(mx: number, my: number, lx: number, ly: number, n: number): Float32Array {
  // Written from its last stroke to its first, so she holds the k and you hang from the s.
  const word = WORD.map(([x, y]): Pt => [(x + OX) * SCALE, y * SCALE + BASELINE]).reverse();
  const pts: Pt[] = [
    [mx - 0.4, my + 0.9], [mx, my], [mx + 1.9, my - 0.42], [mx + 4.7, my - 1.0], [7.1, 0.35], [7.55, -1.5], [6.95, BASELINE + 0.42],
    ...word,
    [-5.65, BASELINE - 0.5], [-5.75, BASELINE - 1.05], [-4.7, BASELINE - 1.35], [-2.4, BASELINE - 1.12], [-0.7, BASELINE - 1.18],
    [lx - 0.06, ly + 0.8], [lx, ly], [lx, ly - 0.6]
  ];
  const dense: number[] = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const [a, b, c, d] = [pts[i - 1], pts[i], pts[i + 1], pts[i + 2]] as [Pt, Pt, Pt, Pt];
    for (let k = 0; k < 18; k++) dense.push(catmull(a[0], b[0], c[0], d[0], k / 18), catmull(a[1], b[1], c[1], d[1], k / 18));
  }
  dense.push(lx, ly);
  const m = dense.length / 2;
  const dist = new Float32Array(m);
  for (let i = 1; i < m; i++) {
    dist[i] = (dist[i - 1] as number) + Math.hypot(
      (dense[i * 2] as number) - (dense[i * 2 - 2] as number), (dense[i * 2 + 1] as number) - (dense[i * 2 - 1] as number)
    );
  }
  const out = new Float32Array(n * 2);
  const total = dist[m - 1] as number;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const want = (total * i) / (n - 1);
    while (j < m - 2 && (dist[j + 1] as number) < want) j++;
    const span = (dist[j + 1] as number) - (dist[j] as number) || 1;
    const k = Math.max(0, Math.min(1, (want - (dist[j] as number)) / span));
    out[i * 2] = (dense[j * 2] as number) * (1 - k) + (dense[j * 2 + 2] as number) * k;
    out[i * 2 + 1] = (dense[j * 2 + 1] as number) * (1 - k) + (dense[j * 2 + 3] as number) * k;
  }
  return out;
}
