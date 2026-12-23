/** Things on a string. A point remembers where it was, and that is all the speed it has. */
export interface Bead {
  x: number;
  y: number;
  px: number;
  py: number;
}

export const beadAt = (x: number, y: number): Bead => ({ x, y, px: x, py: y });

/** One step of carrying on as it was going: `keep` is what is left of its speed, `fall` what the step adds to it downward. Returns its speed across. */
export function coast(b: Bead, keep: number, fall: number): number {
  const vx = (b.x - b.px) * keep;
  const vy = (b.y - b.py) * keep;
  b.px = b.x;
  b.py = b.y;
  b.x += vx;
  b.y += vy - fall;
  return vx;
}
