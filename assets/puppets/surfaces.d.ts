import type { Material, Texture } from "three";

/** `make` gives one painted square as a material, and `eyes` are the glass ones. */
export interface Paints {
  make: (key: string, options?: Record<string, unknown>) => Material;
  eyes: Record<string, Material>;
}
export const SHEETS: Record<string, Record<string, readonly [string, string]>>;
export const READY: readonly string[];
export function surfaces(sheets: readonly string[], where?: (set: string, square: string, kind: string) => string | Promise<Texture>): Promise<Paints>;
