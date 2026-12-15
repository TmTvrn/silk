/**
 * Where the most recent blow landed on the Weaver's carapace, and what dealt it.
 *
 * Purely cosmetic bookkeeping shared by the impact effects: the health-bug system marks the
 * contact before it requests the damage, the juice system marks fling contacts, and the death
 * shatter reads the killing-blow point so its core burst erupts exactly where the last hit
 * landed. Nothing in gameplay reads it.
 */
export interface WeaverHitPoint {
  x: number;
  y: number;
  /** Outward carapace normal at the contact (Weaver centre -> hit). */
  nx: number;
  ny: number;
  source: string;
  valid: boolean;
}

export const weaverHitPoint: WeaverHitPoint = {
  x: 0,
  y: 0,
  nx: 0,
  ny: -1,
  source: "",
  valid: false
};

export function markWeaverHit(x: number, y: number, nx: number, ny: number, source: string): void {
  weaverHitPoint.x = x;
  weaverHitPoint.y = y;
  weaverHitPoint.nx = nx;
  weaverHitPoint.ny = ny;
  weaverHitPoint.source = source;
  weaverHitPoint.valid = true;
}

export function clearWeaverHit(): void {
  weaverHitPoint.valid = false;
  weaverHitPoint.source = "";
}

/** Health bugs that rupture or pinball into the Weaver deal their own (green-gold) damage. */
export function isHealthBugSource(source: string): boolean {
  return source.startsWith("HEALTH_BUG");
}
