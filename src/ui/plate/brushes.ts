/** The strokes the plate is painted with. */
export type Brush = CanvasRenderingContext2D;
export type Pt = readonly [number, number];
export type Tone = string | CanvasGradient;

export function within(c: Brush, shape: Path2D, draw: () => void): void {
  c.save();
  c.clip(shape);
  draw();
  c.restore();
}
/** A colour that changes from one place to another. */
export function blend(c: Brush, [x0, y0]: Pt, [x1, y1]: Pt, stops: readonly (readonly [number, string])[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [at, tone] of stops) g.addColorStop(at, tone);
  return g;
}
export function stroke(c: Brush, shape: Path2D, width: number, tone: Tone, down = 0): void {
  c.save();
  c.translate(0, down);
  c.lineWidth = width;
  c.strokeStyle = tone;
  c.stroke(shape);
  c.restore();
}
export function line(c: Brush, from: Pt, to: Pt, width: number, tone: Tone): void {
  c.beginPath();
  c.moveTo(...from);
  c.lineTo(...to);
  c.lineWidth = width;
  c.strokeStyle = tone;
  c.stroke();
}
export function disc(c: Brush, x: number, y: number, r: number, tone: Tone): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = tone;
  c.fill();
}
/** Something soft: `tone` in the middle, and nothing at the edge. */
export function blot(c: Brush, x: number, y: number, r: number, tone: string): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, tone);
  g.addColorStop(1, `${tone.slice(0, 7)}00`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

/** A line through some points, that changes in width as it goes. */
export function curve(c: Brush, pts: readonly Pt[], from: number, to: number, tone: Tone): void {
  const at = (n: number): Pt => pts[Math.max(0, Math.min(pts.length - 1, n))] as Pt;
  let last = at(0);
  for (let i = 0; i < pts.length - 1; i++) {
    const [p, q, r, s] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 1; k <= 10; k++) {
      const t = k / 10;
      const go = (n: 0 | 1): number =>
        0.5 * (2 * q[n] + (r[n] - p[n]) * t + (2 * p[n] - 5 * q[n] + 4 * r[n] - s[n]) * t * t + (3 * q[n] - p[n] - 3 * r[n] + s[n]) * t * t * t);
      const next: Pt = [go(0), go(1)];
      line(c, last, next, from + (to - from) * ((i + t) / (pts.length - 1)), tone);
      last = next;
    }
  }
}
