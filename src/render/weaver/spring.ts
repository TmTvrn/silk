/**
 * Something heavy on the end of something springy. Solved exactly rather than
 * stepped, so it settles the same way at fifteen frames a second as at a
 * hundred and forty-four, and can never run away.
 */
export interface Spring {
  x: number;
  v: number;
}

export const springAt = (x = 0): Spring => ({ x, v: 0 });

/** `rate` is how quick it is; `damping` how soon it is still: 1 never overshoots, 0.3 swings a good while. */
export function pull(s: Spring, to: number, rate: number, damping: number, dt: number): number {
  if (dt <= 0) return s.x;
  const z = Math.min(damping, 0.999);
  const w = rate * Math.sqrt(1 - z * z);
  const fade = Math.exp(-z * rate * dt);
  const c = Math.cos(w * dt);
  const k = Math.sin(w * dt);
  const a = s.x - to;
  const b = (s.v + z * rate * a) / w;
  const off = fade * (a * c + b * k);
  s.v = fade * w * (b * c - a * k) - z * rate * off;
  s.x = to + off;
  return s.x;
}
